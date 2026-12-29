import * as THREE from 'three';
import { ATLAS_GRID } from './constants.js';
import {
  buildChunkMeshData,
  buildChunkMeshDataFromVolume,
  buildSubchunkMeshData,
  buildSubchunkMeshDataFromVolume,
  packChunkVolume,
} from './mesher-core.js';

export {
  buildChunkMeshData,
  buildChunkMeshDataFromVolume,
  buildSubchunkMeshData,
  buildSubchunkMeshDataFromVolume,
  packChunkVolume,
};

export function createChunkMaterials(atlasTexture, normalTexture = null, pbrTexture = null, grassOverlayUV = null, heightTexture = null) {
  const defaultSpan = (1.0 / ATLAS_GRID) - 0.0008;
  const ovRect = grassOverlayUV
    ? new THREE.Vector4(grassOverlayUV.u0, grassOverlayUV.v0, grassOverlayUV.u1 - grassOverlayUV.u0, grassOverlayUV.v1 - grassOverlayUV.v0)
    : new THREE.Vector4(0, 0, defaultSpan, defaultSpan);

  const vertexShader = `
    attribute vec2 aLight;
    attribute vec3 aLightRGB;
    attribute float aWaterDepth;
    attribute vec3 aOvTint;
    attribute float aFlag;
    attribute float aTileIdx;
    uniform float uTime;
    varying vec2 vUv;
    varying vec3 vOvTint;
    varying vec3 vColorLin;
    varying vec2 vLight;
    varying vec3 vLightRGB;
    varying float vWaterDepth;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying float vFogDist;
    varying float vFlag;
    varying float vTileIdx;
    void main() {
      vec3 p = position;
      // Subtle Vibrant Visuals wind sway on plants (flag=3) and foliage (flag=4)
      if (aFlag > 2.5 && aFlag < 3.5) {
        float topWeight = step(0.3, fract(p.y));
        float wave = sin(uTime * 1.9 + p.x * 0.72 + p.z * 0.56);
        float flutter = cos(uTime * 3.1 + p.z * 1.2 - p.x * 0.4) * 0.35;
        p.x += (wave + flutter) * 0.045 * topWeight;
        p.z += (wave * 0.6) * 0.03 * topWeight;
      } else if (aFlag > 3.5 && aFlag < 4.5) {
        float sway = sin(uTime * 1.25 + p.x * 0.45 + p.z * 0.4 + p.y * 0.35);
        p.x += sway * 0.016;
        p.y += cos(uTime * 1.6 + p.x * 0.6) * 0.008;
      } else if (aFlag > 0.5 && aFlag < 1.5) {
        float ripple = sin(uTime * 1.6 + p.x * 0.9 + p.z * 0.7) * 0.018;
        if (abs(normal.y) > 0.5) p.y += ripple;
      }

      // Linearize vertex color in vertex shader (saves 3 pow() calls per fragment!)
      vec3 linCol = pow(max(color, 0.0), vec3(2.2));
      if (aFlag > 2.5 && aFlag < 3.5 && fract(position.y) > 0.3) {
        linCol *= 1.1103; // exact 1.05^2.2 plant tip boost
      }

      vUv = uv;
      vOvTint = aOvTint;
      vColorLin = linCol;
      vLight = aLight;
      vLightRGB = aLightRGB;
      vWaterDepth = aWaterDepth;
      vNormal = normal;
      vWorldPos = p;
      vFlag = aFlag;
      vTileIdx = aTileIdx;
      vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
      vFogDist = -mvPos.z;
      gl_Position = projectionMatrix * mvPos;
    }
  `;

  const makeFragment = (isTransparentPass) => `
    uniform sampler2D uAtlas;
    uniform sampler2D uNormalAtlas;
    uniform sampler2D uPbrAtlas;
    uniform sampler2D uHeightAtlas;
    uniform float uAtlasGrid;
    uniform float uHasPbr;
    uniform float uHasHeight;
    uniform float uTime;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    uniform vec3 uSkyLightColor;
    uniform vec3 uZenithColor;
    uniform vec3 uHorizonColor;
    uniform vec3 uFogColor;
    uniform float uFogNear;
    uniform float uFogFar;
    uniform float uSkyIntensity;
    uniform vec3 uHeldLightPos;
    uniform vec3 uHeldLightColor;
    uniform float uWetness;
    uniform float uUnderwater;
    uniform float uUseRGB;
    uniform vec4 uGrassOverlayRect;
    uniform float uPomEnabled;
    uniform float uShadowEnabled;
    uniform sampler2D uShadowMapNear;
    uniform sampler2D uShadowMapFar;
    uniform mat4 uShadowMatNear;
    uniform mat4 uShadowMatFar;
    uniform float uShadowTexelNear;
    uniform float uShadowTexelFar;

    varying vec2 vUv;
    varying vec3 vOvTint;
    varying vec3 vColorLin;
    varying vec2 vLight;
    varying vec3 vLightRGB;
    varying float vWaterDepth;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying float vFogDist;
    varying float vFlag;
    varying float vTileIdx;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float macroNoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    vec3 acesFilm(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    float unpackRGBA(vec4 v) {
      return dot(v, vec4(1.0 / 16777216.0, 1.0 / 65536.0, 1.0 / 256.0, 1.0));
    }

    float sampleShadowPCF(sampler2D map, vec3 sc, float bias, float texel) {
      if (sc.x < 0.01 || sc.x > 0.99 || sc.y < 0.01 || sc.y > 0.99 || sc.z > 0.999) return 1.0;
      float cur = sc.z - bias;
      float lit = 0.0;
      lit += step(cur, unpackRGBA(texture2D(map, sc.xy + vec2(-0.70, -0.35) * texel)));
      lit += step(cur, unpackRGBA(texture2D(map, sc.xy + vec2( 0.70, -0.35) * texel)));
      lit += step(cur, unpackRGBA(texture2D(map, sc.xy + vec2(-0.35,  0.70) * texel)));
      lit += step(cur, unpackRGBA(texture2D(map, sc.xy + vec2( 0.35,  0.70) * texel)));
      return lit * 0.25;
    }

    float computeCSMShadow(vec3 worldPos, vec3 N, vec3 sunDir, float dist) {
      if (uShadowEnabled < 0.01) return 1.0;
      float ndl = max(dot(N, sunDir), 0.0);
      if (ndl <= 0.001) return 0.28;
      vec3 sp = worldPos + N * (0.045 + 0.035 * (1.0 - ndl));
      float bias = max(0.0016, 0.0042 * (1.0 - ndl));
      if (dist < 22.0) {
        vec4 pNear = uShadowMatNear * vec4(sp, 1.0);
        vec3 scN = pNear.xyz / max(pNear.w, 1e-5);
        float sN = sampleShadowPCF(uShadowMapNear, scN, bias, uShadowTexelNear * 1.45);
        if (dist > 17.5) {
          vec4 pFar = uShadowMatFar * vec4(sp, 1.0);
          vec3 scF = pFar.xyz / max(pFar.w, 1e-5);
          float sF = sampleShadowPCF(uShadowMapFar, scF, bias * 1.5, uShadowTexelFar * 1.5);
          return mix(sN, sF, smoothstep(17.5, 22.0, dist));
        }
        return sN;
      } else if (dist < 84.0) {
        vec4 pFar = uShadowMatFar * vec4(sp, 1.0);
        vec3 scF = pFar.xyz / max(pFar.w, 1e-5);
        float sF = sampleShadowPCF(uShadowMapFar, scF, bias * 1.6, uShadowTexelFar * 1.5);
        return mix(sF, 1.0, smoothstep(70.0, 84.0, dist));
      }
      return 1.0;
    }

    void main() {
      bool isWater = vFlag > 0.5 && vFlag < 1.5;
      bool isLava = vFlag > 1.5 && vFlag < 2.5;
      bool isPlant = vFlag > 2.5 && vFlag < 3.5;
      bool isGrassSide = vFlag > 4.5 && vFlag < 5.5;
      bool isTorch = vFlag > 5.5 && vFlag < 6.5;

      vec2 sampleUv = vUv;
      vec2 baseLocal;
      float cellSize = 1.0 / uAtlasGrid;
      float cellPad = 0.0004;
      float cellSpan = cellSize - cellPad * 2.0;
      if (vTileIdx >= -0.5) {
        baseLocal = fract(vUv);
        float ti = floor(vTileIdx + 0.5);
        float col = mod(ti, uAtlasGrid);
        float row = floor(ti / uAtlasGrid);
        vec2 tMin = vec2(col * cellSize + cellPad, 1.0 - (row + 1.0) * cellSize + cellPad);
        sampleUv = tMin + baseLocal * cellSpan;
      } else {
        vec2 sCell = floor(sampleUv * uAtlasGrid);
        vec2 sMin = sCell * cellSize + vec2(cellPad);
        baseLocal = clamp((sampleUv - sMin) / cellSpan, 0.0, 1.0);
      }

      // Parallax Occlusion Mapping (POM) on close solid surfaces (Vibrant / Ultra)
      vec3 viewDir = normalize(cameraPosition - vWorldPos);
      vec3 N = normalize(vNormal);
      vec3 T = vec3(1.0, 0.0, 0.0);
      vec3 B = vec3(0.0, 1.0, 0.0);
      if (abs(N.y) > 0.5) {
        T = vec3(1.0, 0.0, 0.0);
        B = vec3(0.0, 0.0, N.y > 0.0 ? -1.0 : 1.0);
      } else if (abs(N.x) > 0.5) {
        T = vec3(0.0, 0.0, N.x > 0.0 ? -1.0 : 1.0);
        B = vec3(0.0, 1.0, 0.0);
      } else {
        T = vec3(N.z > 0.0 ? 1.0 : -1.0, 0.0, 0.0);
        B = vec3(0.0, 1.0, 0.0);
      }

      if (uPomEnabled > 0.5 && uHasHeight > 0.5 && !isWater && !isLava && !isPlant && !isTorch && vFogDist < 18.0) {
        vec2 pomCell = floor(sampleUv * uAtlasGrid);
        vec2 pomMin = pomCell * cellSize + vec2(cellPad);
        vec2 pomMax = pomMin + vec2(cellSpan);
        vec3 viewTS = vec3(dot(viewDir, T), dot(viewDir, B), max(abs(dot(viewDir, N)), 0.25));
        float pomFade = (1.0 - smoothstep(10.0, 18.0, vFogDist)) * 0.022 * cellSpan;
        vec2 pStep = (viewTS.xy / viewTS.z) * pomFade;
        vec2 curUv = sampleUv;
        float layerDepth = 0.0;
        for (int pi = 0; pi < 4; pi++) {
          float hSample = 1.0 - texture2D(uHeightAtlas, curUv).r;
          if (layerDepth >= hSample) break;
          curUv = clamp(curUv - pStep * 0.25, pomMin, pomMax);
          layerDepth += 0.25;
        }
        sampleUv = curUv;
        baseLocal = clamp((sampleUv - pomMin) / cellSpan, 0.0, 1.0);
      }

      // Resolve grass side overlay BEFORE fetching PBR/normal/height maps so they are sampled ONCE!
      vec3 vColLin = vColorLin;
      vec2 matUv = sampleUv;
      vec4 tex = texture2D(uAtlas, sampleUv);
      if (isGrassSide) {
        vec2 ovUv = uGrassOverlayRect.xy + baseLocal * uGrassOverlayRect.zw;
        vec4 ov = texture2D(uAtlas, ovUv);
        if (ov.a > 0.5) {
          tex = vec4(ov.rgb, 1.0);
          matUv = ovUv;
          vColLin *= pow(max(vOvTint, 0.0), vec3(2.2));
        }
      }

      ${isTransparentPass ? 'if (!isWater && tex.a < 0.18) discard;' : 'if (tex.a < 0.5) discard;'}

      vec4 pbr = (uHasPbr > 0.5 && vFogDist < 96.0) ? texture2D(uPbrAtlas, matUv) : vec4(0.82, 0.0, 0.0, 1.0);
      vec3 albedo = tex.rgb;

      if (!isWater && !isLava && !isTorch && vFogDist < 72.0) {
        float m1 = macroNoise(vWorldPos.xz * 0.14 + vWorldPos.y * 0.12);
        float m2 = macroNoise(vWorldPos.xz * 0.05 - vWorldPos.y * 0.04);
        albedo *= 0.975 + (m1 * 0.6 + m2 * 0.4) * 0.05;
      }

      vec3 worldN = N;
      vec3 sunDir = uSunDir; // normalized on CPU
      float microShadow = 1.0;

      if (uHasPbr > 0.5 && vFogDist < 56.0 && !isWater && !isLava) {
        float bumpFade = 1.0 - smoothstep(10.0, 56.0, vFogDist);
        vec3 tn = texture2D(uNormalAtlas, matUv).xyz * 2.0 - 1.0;
        vec2 nXY = tn.xy;

        // Per-texel pixel-aligned 3D micro-bevel & directional tangent-space sun self-shadowing
        if (uHasHeight > 0.5 && !isPlant && vFogDist < 48.0) {
          vec2 tileCell = floor(matUv * uAtlasGrid);
          vec2 tileMin = tileCell * cellSize + vec2(cellPad);
          vec2 tileMax = tileMin + vec2(cellSpan);
          vec2 tileLocal = clamp((matUv - tileMin) / cellSpan, 0.0, 1.0);
          float texelStep = cellSpan / 16.0;
          float h0 = texture2D(uHeightAtlas, matUv).r;
          float hR = texture2D(uHeightAtlas, clamp(matUv + vec2(texelStep, 0.0), tileMin, tileMax)).r;
          float hL = texture2D(uHeightAtlas, clamp(matUv - vec2(texelStep, 0.0), tileMin, tileMax)).r;
          float hU = texture2D(uHeightAtlas, clamp(matUv + vec2(0.0, texelStep), tileMin, tileMax)).r;
          float hD = texture2D(uHeightAtlas, clamp(matUv - vec2(0.0, texelStep), tileMin, tileMax)).r;

          vec2 sub = fract(tileLocal * 16.0);
          float bevR = smoothstep(0.80, 1.0, sub.x) * (h0 - hR);
          float bevL = (1.0 - smoothstep(0.0, 0.20, sub.x)) * (hL - h0);
          float bevU = smoothstep(0.80, 1.0, sub.y) * (h0 - hU);
          float bevD = (1.0 - smoothstep(0.0, 0.20, sub.y)) * (hD - h0);
          float edgeMask = step(0.06, abs(hR - h0) + abs(hL - h0) + abs(hU - h0) + abs(hD - h0));
          nXY += vec2(bevR + bevL, bevU + bevD) * (1.85 * edgeMask);

          float sunT = dot(sunDir, T);
          float sunB = dot(sunDir, B);
          vec2 sunStepUv = vec2(sign(sunT) * step(0.2, abs(sunT)), sign(sunB) * step(0.2, abs(sunB))) * texelStep;
          float hSun = texture2D(uHeightAtlas, clamp(matUv + sunStepUv, tileMin, tileMax)).r;
          float occ = smoothstep(0.06, 0.28, hSun - h0);
          float dayGate = smoothstep(-0.08, 0.22, sunDir.y) * uSkyIntensity * smoothstep(0.0, 0.16, max(dot(N, sunDir), 0.0));
          microShadow = 1.0 - occ * 0.26 * dayGate * bumpFade;
        }

        float bumpStrength = isPlant ? 0.30 : 0.86 * bumpFade;
        worldN = normalize(T * (nXY.x * bumpStrength) + B * (nXY.y * bumpStrength) + N);
      }

      float sky = vLight.x * uSkyIntensity;
      float blk = vLight.y;

      float rough = clamp(pbr.r, 0.08, 1.0);
      float emissive = pbr.g;
      float special = pbr.b;
      float microAO = mix(0.58, 1.0, pbr.a);
      float isSSS = smoothstep(0.68, 0.90, special);
      float isMetal = smoothstep(0.32, 0.72, special) * (1.0 - isSSS);

      float csmVis = (!isLava && !isTorch && vLight.x > 0.08)
        ? mix(1.0, computeCSMShadow(vWorldPos, N, sunDir, vFogDist), uShadowEnabled * smoothstep(0.08, 0.55, vLight.x))
        : 1.0;

      float ndotl = max(dot(worldN, sunDir), 0.0);
      float wrapNdotL = clamp((dot(worldN, sunDir) + 0.44) / 1.44, 0.0, 1.0);
      float daySun = smoothstep(-0.08, 0.25, sunDir.y) * uSkyIntensity;
      vec3 coolShadow = mix(vec3(0.36, 0.42, 0.54), uHorizonColor * 0.54 + vec3(0.14), 0.28);
      vec3 sunTerm = uSunColor * mix(wrapNdotL * 0.46, ndotl * 1.18, 0.68) * daySun * microShadow * mix(0.24, 1.0, csmVis);
      vec3 hemiTerm = mix(coolShadow, vec3(0.68, 0.75, 0.86), 0.5 + 0.5 * worldN.y) * (0.52 * sky + 0.12);

      float rgbPeak = max(max(vLightRGB.r, vLightRGB.g), vLightRGB.b);
      vec3 blkWarm = vec3(1.0, 0.74, 0.38) * pow(max(blk, 0.0), 1.32) * 1.42;
      vec3 blkCol = rgbPeak > 0.001 ? vLightRGB * pow(max(rgbPeak, 0.001), 0.32) * 1.52 : vec3(0.0);
      vec3 blkTerm = mix(blkWarm, max(blkCol, blkWarm * 0.25), uUseRGB);

      if (dot(uHeldLightColor, uHeldLightColor) > 0.0001) {
        float heldDist = length(vWorldPos - uHeldLightPos);
        float heldAtten = (1.0 - smoothstep(0.0, 9.5, heldDist));
        blkTerm += uHeldLightColor * (heldAtten * heldAtten) * 1.15;
      }

      if (uWetness > 0.01 && !isWater && !isLava && !isTorch && vLight.x > 0.72) {
        albedo *= (1.0 - 0.14 * uWetness);
        rough *= (1.0 - 0.55 * uWetness);
      }

      if (uUnderwater > 0.5 && !isWater && worldN.y > 0.5 && vLight.x > 0.3) {
        vec2 cp = floor((vWorldPos.xz + uSunDir.xz * 0.6) * 6.0) / 6.0;
        float c1 = sin(cp.x * 2.1 + uTime * 1.9 + cp.y * 0.7);
        float c2 = cos(cp.y * 2.4 - uTime * 1.6 + cp.x * 0.9);
        float cVal = smoothstep(0.45, 0.95, (c1 * 0.5 + 0.5) * (c2 * 0.5 + 0.5));
        albedo += vec3(0.08, 0.24, 0.30) * cVal * vLight.x * 0.55;
      }

      vec3 ambientFloor = vec3(0.055, 0.072, 0.11);
      float sssAmt = pow(max(dot(-viewDir, sunDir), 0.0), 3.4) * isSSS * daySun * (0.18 + 0.65 * vLight.x);
      vec3 sssCol = vec3(0.55, 0.86, 0.24) * sssAmt * 0.16;

      vec3 hSum = sunDir + viewDir;
      vec3 H = dot(hSum, hSum) > 0.0001 ? normalize(hSum) : vec3(0.0, 1.0, 0.0);
      float shininess = mix(14.0, 96.0, 1.0 - rough);
      float specPow = pow(max(dot(worldN, H), 0.0), shininess);
      vec3 specCol = mix(uSunColor, albedo * uSunColor, isMetal) * specPow * (1.0 - rough) * (0.24 + 0.58 * isMetal) * daySun * (0.25 + 0.75 * vLight.x);

      vec3 finalLight = max(max(sunTerm + hemiTerm, blkTerm), ambientFloor);
      vec3 emitCol = albedo * (emissive * 1.75);

      vec3 col = albedo * vColLin * finalLight * microAO + sssCol + specCol + emitCol;
      float alpha = ${isTransparentPass ? 'tex.a' : '1.0'};

      if (isWater) {
        vec2 wp = vWorldPos.xz;
        float w1 = sin(wp.x * 1.15 + wp.y * 0.42 + uTime * 1.15);
        float w2 = sin(wp.x * -0.78 + wp.y * 1.37 - uTime * 0.92);
        float w3 = sin(wp.x * 2.13 - wp.y * 1.61 + uTime * 1.48);
        vec3 waterN = normalize(vec3((w1 * 0.55 + w3 * 0.25) * 0.09, 1.0, (w2 * 0.55 - w3 * 0.25) * 0.09));
        float ndotv = max(dot(waterN, viewDir), 0.0);
        float fresnel = 0.02 + 0.98 * pow(max(1.0 - ndotv, 0.0), 4.5);
        vec3 reflDir = reflect(-viewDir, waterN);
        float skyGrad = clamp(reflDir.y * 1.2 + 0.1, 0.0, 1.0);
        vec3 skyRefl = mix(uHorizonColor, uZenithColor, skyGrad) * vec3(0.68, 0.84, 1.0);
        float glint = pow(max(dot(waterN, H), 0.0), 120.0) * daySun * 0.95 * mix(0.2, 1.0, csmVis);
        // Analytical cloud + terrain horizon reflection band on water
        float cloudRefl = smoothstep(0.52, 0.82, macroNoise(reflDir.xz * 3.8 + vec2(uTime * 0.05, 0.0))) * smoothstep(0.05, 0.45, reflDir.y);
        skyRefl = mix(skyRefl, uSunColor * 0.9 + vec3(0.15), cloudRefl * 0.26 * daySun);
        vec3 biomeWater = vColLin;
        float depthBlocks = max(0.7, vWaterDepth * 8.0);
        vec3 beer = exp(-depthBlocks * vec3(0.48, 0.19, 0.09));
        vec3 shallow = mix(vec3(0.05, 0.38, 0.52), biomeWater, 0.46);
        vec3 deep = vec3(0.010, 0.095, 0.34);
        vec3 waterBody = mix(deep, shallow, beer) * (0.10 + 0.90 * sky);
        // Shoreline foam on very shallow water
        float foamNoise = macroNoise(wp * 1.8 + vec2(uTime * 0.45, -uTime * 0.3));
        float coastalFoam = (1.0 - smoothstep(0.08, 0.22, vWaterDepth)) * smoothstep(0.42, 0.72, foamNoise) * 0.45 * (0.35 + 0.65 * uSkyIntensity);
        float reflMix = clamp(0.07 + fresnel * 0.48, 0.0, 0.54) * (0.25 + 0.75 * uSkyIntensity);
        col = mix(waterBody, skyRefl * (0.24 + 0.76 * uSkyIntensity), reflMix) + uSunColor * glint + vec3(0.86, 0.95, 1.0) * coastalFoam;
        alpha = clamp(mix(0.46, 0.88, clamp(vWaterDepth * 1.12, 0.0, 1.0)) + fresnel * 0.16 + coastalFoam * 0.25, 0.44, 0.93);
      }

      if (isLava) {
        vec2 lp = vWorldPos.xz + vec2(vWorldPos.y * 0.37, -vWorldPos.y * 0.23);
        float pulse = sin(uTime * 1.15 + lp.x * 0.72 + lp.y * 0.58) * 0.5 + 0.5;
        vec3 magma = mix(albedo * 0.72, vec3(0.95, 0.36, 0.05), pulse * 0.25);
        col = magma * (0.94 + pulse * 0.16);
        alpha = 1.0;
      }

      if (isTorch && tex.r > 0.85 && tex.g > 0.55) {
        float flicker = 0.92 + sin(uTime * 14.0 + vWorldPos.x * 7.0) * 0.08;
        col = albedo * 1.75 * flicker;
      }

      if (uUnderwater > 0.5) {
        float uwFog = smoothstep(2.0, 26.0, vFogDist);
        col = mix(col, vec3(0.03, 0.19, 0.34), uwFog);
      } else {
        float fogFactor = smoothstep(uFogNear, uFogFar, vFogDist);
        float sunHaze = pow(max(dot(-viewDir, sunDir), 0.0), 7.0) * daySun * 0.28;
        vec3 fogTint = mix(uFogColor, uSunColor, sunHaze);
        col = mix(col, fogTint, fogFactor);
      }

      col = acesFilm(col * 1.12);
      col = pow(max(col, 0.0), vec3(1.0 / 2.2));
      gl_FragColor = vec4(col, alpha);
    }
  `;

  const sharedUniforms = {
    uAtlas: { value: atlasTexture },
    uNormalAtlas: { value: normalTexture || atlasTexture },
    uPbrAtlas: { value: pbrTexture || atlasTexture },
    uHeightAtlas: { value: heightTexture || atlasTexture },
    uAtlasGrid: { value: ATLAS_GRID },
    uHasPbr: { value: normalTexture && pbrTexture ? 1.0 : 0.0 },
    uHasHeight: { value: heightTexture ? 1.0 : 0.0 },
    uTime: { value: 0.0 },
    uSunDir: { value: new THREE.Vector3(0.55, 0.72, -0.38).normalize() },
    uSunColor: { value: new THREE.Color(1.0, 0.95, 0.84) },
    uSkyLightColor: { value: new THREE.Color(1.0, 0.97, 0.90) },
    uZenithColor: { value: new THREE.Color(0.24, 0.54, 0.94) },
    uHorizonColor: { value: new THREE.Color(0.70, 0.85, 0.99) },
    uFogColor: { value: new THREE.Color(0.70, 0.85, 0.99) },
    uFogNear: { value: 48.0 },
    uFogFar: { value: 108.0 },
    uSkyIntensity: { value: 1.0 },
    uHeldLightPos: { value: new THREE.Vector3(0, -999, 0) },
    uHeldLightColor: { value: new THREE.Vector3(0, 0, 0) },
    uWetness: { value: 0.0 },
    uUnderwater: { value: 0.0 },
    uUseRGB: { value: 1.0 },
    uGrassOverlayRect: { value: ovRect },
    uPomEnabled: { value: 1.0 },
    uShadowEnabled: { value: 0.0 },
    uShadowMapNear: { value: atlasTexture },
    uShadowMapFar: { value: atlasTexture },
    uShadowMatNear: { value: new THREE.Matrix4() },
    uShadowMatFar: { value: new THREE.Matrix4() },
    uShadowTexelNear: { value: 1.0 / 1536.0 },
    uShadowTexelFar: { value: 1.0 / 1024.0 },
  };

  const opaqueMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    vertexShader,
    fragmentShader: makeFragment(false),
    vertexColors: true,
    side: THREE.FrontSide,
  });

  const transMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    vertexShader,
    fragmentShader: makeFragment(true),
    vertexColors: true,
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
  });

  return { opaqueMat, transMat, uniforms: sharedUniforms };
}

function accToGeometry(acc) {
  if (!acc || !acc.idx || acc.idx.length === 0) return null;
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(acc.pos, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(acc.norm, 3, true));
  geom.setAttribute('uv', new THREE.BufferAttribute(acc.uv, 2));
  geom.setAttribute('aOvTint', new THREE.BufferAttribute(acc.ovTint, 3, true));
  geom.setAttribute('color', new THREE.BufferAttribute(acc.col, 3, true));
  geom.setAttribute('aLight', new THREE.BufferAttribute(acc.light, 2, true));
  geom.setAttribute('aLightRGB', new THREE.BufferAttribute(acc.lightRgb, 3, true));
  geom.setAttribute('aWaterDepth', new THREE.BufferAttribute(acc.waterDepth, 1, true));
  geom.setAttribute('aFlag', new THREE.BufferAttribute(acc.flags, 1, false));
  geom.setAttribute('aTileIdx', new THREE.BufferAttribute(acc.tileIdx, 1, false));
  geom.setIndex(new THREE.BufferAttribute(acc.idx, 1));
  geom.computeBoundingSphere();
  return geom;
}

export function buffersToMeshes(data, materials, cx = 0, cz = 0) {
  const opaqueGeom = accToGeometry(data.opaque);
  const transGeom = accToGeometry(data.trans);
  const opaqueMesh = opaqueGeom ? new THREE.Mesh(opaqueGeom, materials.opaqueMat) : null;
  const transparentMesh = transGeom ? new THREE.Mesh(transGeom, materials.transMat) : null;
  if (opaqueMesh) {
    opaqueMesh.matrixAutoUpdate = false;
    opaqueMesh.updateMatrix();
    opaqueMesh.userData.cx = cx;
    opaqueMesh.userData.cz = cz;
  }
  if (transparentMesh) {
    transparentMesh.renderOrder = 2;
    transparentMesh.matrixAutoUpdate = false;
    transparentMesh.updateMatrix();
    transparentMesh.userData.cx = cx;
    transparentMesh.userData.cz = cz;
  }
  return { opaqueMesh, transparentMesh, cx, cz };
}

export function buildChunkMeshes(world, cx, cz, tileUV, materials, options = {}) {
  const data = buildChunkMeshData(world, cx, cz, tileUV, options);
  return buffersToMeshes(data, materials, cx, cz);
}
