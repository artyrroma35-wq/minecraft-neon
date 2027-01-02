import * as THREE from 'three';
import {
  uniform,
  attribute,
  texture,
  uv,
  positionLocal,
  positionWorld,
  normalLocal,
  cameraPosition,
  vec2,
  vec3,
  vec4,
  float,
  mix,
  clamp,
  smoothstep,
  max,
  abs,
  sin,
  cos,
  pow,
  exp,
  floor,
  fract,
  mod,
  dot,
  normalize,
  length,
  reflect,
  step,
} from 'three/tsl';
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

/**
 * Unified WebGPU (WGSL) + WebGL2 (GLSL 3.00) TSL Chunk Materials.
 * PBR chunk pipeline with grass overlays, RGB light,
 * held-torch dynamic light, foliage wind sway, water Fresnel/Beer-Lambert/foam,
 * lava glow, torch flicker, underwater caustics, horizon fog, and ACES tone mapping.
 */
export function createChunkMaterials(atlasTexture, normalTexture = null, pbrTexture = null, grassOverlayUV = null, heightTexture = null) {
  const defaultSpan = (1.0 / ATLAS_GRID) - 0.0008;
  const ovRect = grassOverlayUV
    ? new THREE.Vector4(grassOverlayUV.u0, grassOverlayUV.v0, grassOverlayUV.u1 - grassOverlayUV.u0, grassOverlayUV.v1 - grassOverlayUV.v0)
    : new THREE.Vector4(0, 0, defaultSpan, defaultSpan);

  const uAtlasGrid = uniform(float(ATLAS_GRID));
  const uHasPbr = uniform(normalTexture && pbrTexture ? 1.0 : 0.0);
  const uHasHeight = uniform(heightTexture ? 1.0 : 0.0);
  const uTime = uniform(0.0);
  const uSunDir = uniform(new THREE.Vector3(0.55, 0.72, -0.38).normalize());
  const uSunColor = uniform(new THREE.Color(1.0, 0.95, 0.84));
  const uSkyLightColor = uniform(new THREE.Color(1.0, 0.97, 0.90));
  const uZenithColor = uniform(new THREE.Color(0.24, 0.54, 0.94));
  const uHorizonColor = uniform(new THREE.Color(0.70, 0.85, 0.99));
  const uFogColor = uniform(new THREE.Color(0.70, 0.85, 0.99));
  const uFogNear = uniform(48.0);
  const uFogFar = uniform(108.0);
  const uSkyIntensity = uniform(1.0);
  const uHeldLightPos = uniform(new THREE.Vector3(0, -999, 0));
  const uHeldLightColor = uniform(new THREE.Vector3(0, 0, 0));
  const uWetness = uniform(0.0);
  const uUnderwater = uniform(0.0);
  const uUseRGB = uniform(1.0);
  const uGrassOverlayRect = uniform(ovRect);
  const uPomEnabled = uniform(1.0);
  const uShadowEnabled = uniform(0.0);
  const uShaderDetail = uniform(1.0);

  const sharedUniforms = {
    uAtlas: { value: atlasTexture },
    uNormalAtlas: { value: normalTexture || atlasTexture },
    uPbrAtlas: { value: pbrTexture || atlasTexture },
    uHeightAtlas: { value: heightTexture || atlasTexture },
    uAtlasGrid,
    uHasPbr,
    uHasHeight,
    uTime,
    uSunDir,
    uSunColor,
    uSkyLightColor,
    uZenithColor,
    uHorizonColor,
    uFogColor,
    uFogNear,
    uFogFar,
    uSkyIntensity,
    uHeldLightPos,
    uHeldLightColor,
    uWetness,
    uUnderwater,
    uUseRGB,
    uGrassOverlayRect,
    uPomEnabled,
    uShadowEnabled,
    uShaderDetail,
  };

  const hash21 = (p) => {
    const q = fract(p.mul(vec2(123.34, 456.21)));
    const q2 = q.add(dot(q, q.add(45.32)));
    return fract(q2.x.mul(q2.y));
  };

  const macroNoise = (p) => {
    const i = floor(p);
    const f = fract(p);
    const u = f.mul(f).mul(vec2(3.0).sub(f.mul(2.0)));
    const a = hash21(i);
    const b = hash21(i.add(vec2(1.0, 0.0)));
    const c = hash21(i.add(vec2(0.0, 1.0)));
    const d = hash21(i.add(vec2(1.0, 1.0)));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  };

  const buildNodeMaterial = (isTransparentPass, isFast = false) => {
    const mat = new THREE.MeshBasicNodeMaterial({
      side: isTransparentPass ? THREE.DoubleSide : THREE.FrontSide,
      transparent: isTransparentPass,
      depthWrite: true,
      toneMapped: false,
    });

    const aMeta = attribute('aMeta', 'vec4');
    const aLight = aMeta.xy;
    const aLightRGB = attribute('aLightRGB', 'vec3');
    const aWaterDepth = aMeta.z;
    const aFlag = aMeta.w;
    const aTileIdx = attribute('aTileIdx', 'float');
    const aOvTint = attribute('aOvTint', 'vec3');
    const vColAttr = attribute('color', 'vec3');

    const isGrassSide = step(4.5, aFlag).mul(step(aFlag, 5.5));
    const isWater = isTransparentPass ? step(0.5, aFlag).mul(step(aFlag, 1.5)) : float(0.0);
    const isLava = isTransparentPass ? step(1.5, aFlag).mul(step(aFlag, 2.5)) : float(0.0);
    const isPlant = isTransparentPass ? step(2.5, aFlag).mul(step(aFlag, 3.5)) : float(0.0);
    const isLeaves = isTransparentPass ? step(3.5, aFlag).mul(step(aFlag, 4.5)) : float(0.0);
    const isTorch = isTransparentPass ? step(5.5, aFlag).mul(step(aFlag, 6.5)) : float(0.0);

    // Wind sway & water ripple compiled ONLY into transparent pass (zero vertex trig on opaque terrain!)
    let topWeight = float(0.0);
    if (isTransparentPass) {
      const p = positionLocal;
      topWeight = step(0.3, fract(p.y));
      const pWave = sin(uTime.mul(1.9).add(p.x.mul(0.72)).add(p.z.mul(0.56)));
      const pFlut = cos(uTime.mul(3.1).add(p.z.mul(1.2)).sub(p.x.mul(0.4))).mul(0.35);
      const plantDx = pWave.add(pFlut).mul(0.045).mul(topWeight).mul(isPlant);
      const plantDz = pWave.mul(0.018).mul(topWeight).mul(isPlant);
      const leafSway = sin(uTime.mul(1.25).add(p.x.mul(0.45)).add(p.z.mul(0.4)).add(p.y.mul(0.35))).mul(0.016).mul(isLeaves);
      const leafDy = cos(uTime.mul(1.6).add(p.x.mul(0.6))).mul(0.008).mul(isLeaves);
      const waterRip = sin(uTime.mul(1.6).add(p.x.mul(0.9)).add(p.z.mul(0.7))).mul(0.018).mul(isWater).mul(step(0.5, abs(normalLocal.y)));
      mat.positionNode = p.add(vec3(plantDx.add(leafSway), leafDy.add(waterRip), plantDz));
    }

    // Greedy-tile-safe UV clamping inside atlas cell padding
    const cellSize = float(1.0).div(uAtlasGrid);
    const cellPad = float(0.0004);
    const cellSpan = cellSize.sub(cellPad.mul(2.0));
    const vUv = uv();
    const isTiled = step(float(-0.5), aTileIdx);
    const ti = floor(aTileIdx.add(0.5));
    const tCol = mod(ti, uAtlasGrid);
    const tRow = floor(ti.div(uAtlasGrid));
    const tMin = vec2(tCol.mul(cellSize).add(cellPad), float(1.0).sub(tRow.add(1.0).mul(cellSize)).add(cellPad));
    const baseLocalTiled = fract(vUv);
    const tiledUv = tMin.add(baseLocalTiled.mul(cellSpan));
    const sCell = floor(vUv.mul(uAtlasGrid));
    const sMin = sCell.mul(cellSize).add(vec2(cellPad));
    const baseLocalDirect = clamp(vUv.sub(sMin).div(cellSpan), vec2(0.0), vec2(1.0));
    const sampleUv = mix(vUv, tiledUv, isTiled);
    const baseLocal = mix(baseLocalDirect, baseLocalTiled, isTiled);

    // Sample primary albedo + grass side tint overlay
    const baseTex = texture(atlasTexture, sampleUv);
    const ovUv = uGrassOverlayRect.xy.add(baseLocal.mul(uGrassOverlayRect.zw));
    const ovTex = texture(atlasTexture, ovUv);
    const useOv = isGrassSide.mul(step(0.5, ovTex.a));
    const texRgb = mix(baseTex.rgb, ovTex.rgb, useOv);
    const texAlpha = mix(baseTex.a, float(1.0), useOv);
    const matUv = mix(sampleUv, ovUv, useOv);

    // Solid opaque terrain has ZERO alpha-cutout blocks -> omit alphaTest/discard so Adreno LRZ & Mali Early-Z work at 100% speed!
    if (isTransparentPass) {
      mat.alphaTest = 0.02;
    }

    const viewVec = cameraPosition.sub(positionWorld);
    const dist = length(viewVec);
    const viewDir = viewVec.div(max(dist, float(0.0001)));
    const N = normalize(normalLocal);
    const sunDir = normalize(uSunDir);
    const sky = aLight.x.mul(uSkyIntensity);
    const blk = aLight.y;

    const ndotl = max(dot(N, sunDir), 0.0);
    const wrapNdotL = clamp(dot(N, sunDir).add(0.44).div(1.44), 0.0, 1.0);
    const daySun = smoothstep(-0.08, 0.25, sunDir.y).mul(uSkyIntensity);
    const coolShadow = mix(vec3(0.36, 0.42, 0.54), uHorizonColor.mul(0.54).add(vec3(0.14)), 0.28);
    const hemiTerm = mix(coolShadow, vec3(0.68, 0.75, 0.86), N.y.mul(0.5).add(0.5)).mul(sky.mul(0.52).add(0.12));

    // Fast compile-time mobile shader (potato / balanced presets): 0 height/pbr fetches, 0 macroNoise, 0 pow() on opaque!
    if (isFast) {
      const vc = max(vColAttr, vec3(0.0));
      const ovc = max(aOvTint, vec3(0.0));
      const plantBoost = isTransparentPass ? mix(float(1.0), float(1.1103), isPlant.mul(topWeight)) : float(1.0);
      const vColLin = vc.mul(vc).mul(plantBoost).mul(mix(vec3(1.0), ovc.mul(ovc), useOv));
      const albedoBase = max(texRgb, vec3(0.0));
      const sunTerm = uSunColor.mul(mix(wrapNdotL.mul(0.46), ndotl.mul(1.10), 0.68)).mul(daySun);

      const blkSq = blk.mul(blk);
      const blkWarm = vec3(1.0, 0.74, 0.38).mul(blk.mul(0.65).add(blkSq.mul(0.35))).mul(1.42);
      const rgbPeak = max(max(aLightRGB.r, aLightRGB.g), aLightRGB.b);
      const blkCol = aLightRGB.mul(1.48).mul(step(0.001, rgbPeak));
      let blkTerm = mix(blkWarm, max(blkCol, blkWarm.mul(0.25)), uUseRGB);

      const heldDist = length(positionWorld.sub(uHeldLightPos));
      const heldAtten = float(1.0).sub(smoothstep(0.0, 9.5, heldDist));
      blkTerm = blkTerm.add(uHeldLightColor.mul(heldAtten).mul(heldAtten).mul(1.15));

      const ambientFloor = vec3(0.055, 0.072, 0.11);
      const finalLight = max(max(sunTerm.add(hemiTerm), blkTerm), ambientFloor);
      let col = albedoBase.mul(vColLin).mul(finalLight);

      let waterAlpha = float(1.0);
      if (isTransparentPass) {
        const ndotv = max(dot(N, viewDir), 0.0);
        const f1 = max(float(1.0).sub(ndotv), 0.0);
        const f2 = f1.mul(f1);
        const fresnel = f2.mul(f2).mul(0.95).add(0.05);
        const depthBlocks = max(float(0.7), aWaterDepth.mul(8.0));
        const beer = exp(vec3(0.48, 0.19, 0.09).mul(depthBlocks.negate()));
        const shallow = mix(vec3(0.05, 0.38, 0.52), vColLin, 0.46);
        const waterBody = mix(vec3(0.010, 0.095, 0.34), shallow, beer).mul(sky.mul(0.90).add(0.10));
        const skyRefl = mix(uHorizonColor, uZenithColor, float(0.45)).mul(vec3(0.68, 0.84, 1.0));
        const reflMix = clamp(fresnel.mul(0.46).add(0.08), 0.0, 0.52).mul(uSkyIntensity.mul(0.75).add(0.25));
        const waterCol = mix(waterBody, skyRefl.mul(uSkyIntensity.mul(0.76).add(0.24)), reflMix);
        waterAlpha = clamp(mix(float(0.46), float(0.88), clamp(aWaterDepth.mul(1.12), 0.0, 1.0)).add(fresnel.mul(0.14)), 0.44, 0.92);
        col = mix(col, waterCol, isWater);

        const lavaCol = mix(albedoBase.mul(1.15), vec3(1.0, 0.55, 0.08).mul(1.25), 0.25);
        col = mix(col, lavaCol, isLava);

        const flameMask = isTorch.mul(step(0.68, texRgb.r)).mul(step(0.28, texRgb.g));
        col = mix(col, albedoBase.mul(1.75), flameMask);
      }

      const uwFog = smoothstep(2.0, 26.0, dist);
      const airFog = smoothstep(uFogNear, uFogFar, dist);
      col = mix(mix(col, uFogColor, airFog), mix(col, vec3(0.03, 0.19, 0.34), uwFog), uUnderwater);

      const acesIn = col.mul(1.12);
      mat.colorNode = clamp(acesIn.mul(acesIn.mul(2.51).add(0.03)).div(acesIn.mul(acesIn.mul(2.43).add(0.59)).add(0.14)), 0.0, 1.0);
      if (isTransparentPass) {
        const cutAlpha = step(float(0.18), texAlpha).mul(texAlpha);
        mat.opacityNode = mix(mix(cutAlpha, waterAlpha, isWater), float(1.0), isLava);
      }
      return mat;
    }

    // Subtle tip lift on plants for crisp meadow contrast (exact 1.05^2.2 linear boost)
    const plantTipBoost = isTransparentPass ? mix(float(1.0), float(1.1103), isPlant.mul(topWeight)) : float(1.0);
    const vColLin = pow(max(vColAttr, vec3(0.0)), vec3(2.2))
      .mul(plantTipBoost)
      .mul(mix(vec3(1.0), pow(max(aOvTint, vec3(0.0)), vec3(2.2)), useOv));

    const pbrTex = pbrTexture ? texture(pbrTexture, matUv) : vec4(0.82, 0.0, 0.0, 1.0);
    const pbr = mix(vec4(0.82, 0.0, 0.0, 1.0), pbrTex, uHasPbr);

    // Subtle macro-noise breakup for natural terrain variety (scaled by uShaderDetail)
    const m1 = macroNoise(positionWorld.xz.mul(0.14).add(positionWorld.y.mul(0.12)));
    const m2 = macroNoise(positionWorld.xz.mul(0.05).sub(positionWorld.y.mul(0.04)));
    const macroMask = float(1.0).sub(clamp(isWater.add(isLava).add(isTorch), 0.0, 1.0)).mul(float(1.0).sub(smoothstep(48.0, 72.0, dist))).mul(uShaderDetail);
    const macroMul = mix(float(1.0), m1.mul(0.6).add(m2.mul(0.4)).mul(0.05).add(0.975), macroMask);
    // atlasTexture uses THREE.SRGBColorSpace (rgba8unorm-srgb), so texRgb is already linear.
    const albedoBase = max(texRgb, vec3(0.0)).mul(macroMul);

    // Height-derived micro-shadow relief on close solid surfaces (disabled on budget mobile tiers via uHasHeight=0)
    let microShadow = float(1.0);
    if (heightTexture) {
      const bumpFade = float(1.0).sub(smoothstep(18.0, 34.0, dist)).mul(uHasHeight).mul(uShaderDetail);
      const tStep = cellSpan.div(16.0);
      const h0 = texture(heightTexture, matUv).r;
      const hR = texture(heightTexture, matUv.add(vec2(tStep, 0.0))).r;
      const occ = smoothstep(0.06, 0.28, hR.sub(h0));
      const dayGate = smoothstep(-0.08, 0.22, sunDir.y).mul(uSkyIntensity).mul(smoothstep(0.0, 0.16, max(dot(N, sunDir), 0.0)));
      microShadow = float(1.0).sub(occ.mul(0.20).mul(dayGate).mul(bumpFade));
    }

    const rough = clamp(pbr.r.mul(mix(float(1.0), float(0.45), uWetness.mul(step(0.72, aLight.x)))), 0.08, 1.0);
    const emissive = pbr.g;
    const special = pbr.b;
    const microAO = mix(float(0.58), float(1.0), pbr.a);
    const isSSS = smoothstep(0.68, 0.90, special);
    const isMetal = smoothstep(0.32, 0.72, special).mul(float(1.0).sub(isSSS));

    const sunTerm = uSunColor.mul(mix(wrapNdotL.mul(0.46), ndotl.mul(1.10), 0.68)).mul(daySun).mul(microShadow);

    // RGB colored block light + dynamic held torch light
    const rgbPeak = max(max(aLightRGB.r, aLightRGB.g), aLightRGB.b);
    const blkWarm = vec3(1.0, 0.74, 0.38).mul(pow(max(blk, 0.0), 1.32)).mul(1.42);
    const blkCol = aLightRGB.mul(pow(max(rgbPeak, 0.001), 0.32)).mul(1.52).mul(step(0.001, rgbPeak));
    let blkTerm = mix(blkWarm, max(blkCol, blkWarm.mul(0.25)), uUseRGB);

    const heldDist = length(positionWorld.sub(uHeldLightPos));
    const heldAtten = float(1.0).sub(smoothstep(0.0, 9.5, heldDist));
    blkTerm = blkTerm.add(uHeldLightColor.mul(heldAtten).mul(heldAtten).mul(1.15));

    // Underwater caustics
    const cp = floor(positionWorld.xz.add(sunDir.xz.mul(0.6)).mul(6.0)).div(6.0);
    const c1 = sin(cp.x.mul(2.1).add(uTime.mul(1.9)).add(cp.y.mul(0.7))).mul(0.5).add(0.5);
    const c2 = cos(cp.y.mul(2.4).sub(uTime.mul(1.6)).add(cp.x.mul(0.9))).mul(0.5).add(0.5);
    const cVal = smoothstep(0.45, 0.95, c1.mul(c2)).mul(uUnderwater).mul(step(0.5, N.y)).mul(aLight.x);
    const albedo = albedoBase.mul(float(1.0).sub(uWetness.mul(0.14).mul(step(0.72, aLight.x)))).add(vec3(0.08, 0.24, 0.30).mul(cVal).mul(0.55));

    const ambientFloor = vec3(0.055, 0.072, 0.11);
    const sssAmt = pow(max(dot(viewDir.negate(), sunDir), 0.0), 3.4).mul(isSSS).mul(daySun).mul(aLight.x.mul(0.65).add(0.18));
    const sssCol = vec3(0.55, 0.86, 0.24).mul(sssAmt).mul(0.16);

    const hSum = sunDir.add(viewDir);
    const hLen = length(hSum);
    const H = mix(vec3(0.0, 1.0, 0.0), hSum.div(max(hLen, float(0.0001))), step(float(0.01), hLen));
    const shininess = mix(float(14.0), float(96.0), float(1.0).sub(rough));
    const specPow = pow(max(dot(N, H), 0.0), shininess);
    const specCol = mix(uSunColor, albedo.mul(uSunColor), isMetal).mul(specPow).mul(float(1.0).sub(rough)).mul(isMetal.mul(0.58).add(0.24)).mul(daySun).mul(aLight.x.mul(0.75).add(0.25));

    const finalLight = max(max(sunTerm.add(hemiTerm), blkTerm), ambientFloor);
    const emitCol = albedo.mul(emissive.mul(1.75));
    let col = albedo.mul(vColLin).mul(finalLight).mul(microAO).add(sssCol).add(specCol).add(emitCol);

    // Water Vibrant 2.0 + Animated Lava + Flickering Torch (only compiled into transparent pass!)
    let waterAlpha = float(1.0);
    if (isTransparentPass) {
      const wp = positionWorld.xz;
      const w1 = sin(wp.x.mul(1.15).add(wp.y.mul(0.42)).add(uTime.mul(1.15)));
      const w2 = sin(wp.x.mul(-0.78).add(wp.y.mul(1.37)).sub(uTime.mul(0.92)));
      const w3 = sin(wp.x.mul(2.13).sub(wp.y.mul(1.61)).add(uTime.mul(1.48)));
      const waterN = normalize(vec3(w1.mul(0.55).add(w3.mul(0.25)).mul(0.09), 1.0, w2.mul(0.55).sub(w3.mul(0.25)).mul(0.09)));
      const ndotv = max(dot(waterN, viewDir), 0.0);
      const fresnel = pow(max(float(1.0).sub(ndotv), 0.0), 4.5).mul(0.98).add(0.02);
      const reflDir = reflect(viewDir.negate(), waterN);
      const skyGrad = clamp(reflDir.y.mul(1.2).add(0.1), 0.0, 1.0);
      const cloudRefl = smoothstep(0.52, 0.82, macroNoise(reflDir.xz.mul(3.8).add(vec2(uTime.mul(0.05), 0.0)))).mul(smoothstep(0.05, 0.45, reflDir.y));
      const skyRefl = mix(mix(uHorizonColor, uZenithColor, skyGrad).mul(vec3(0.68, 0.84, 1.0)), uSunColor.mul(0.9).add(vec3(0.15)), cloudRefl.mul(0.26).mul(daySun));
      const glint = pow(max(dot(waterN, H), 0.0), 120.0).mul(daySun).mul(0.95);
      const depthBlocks = max(float(0.7), aWaterDepth.mul(8.0));
      const beer = exp(vec3(0.48, 0.19, 0.09).mul(depthBlocks.negate()));
      const shallow = mix(vec3(0.05, 0.38, 0.52), vColLin, 0.46);
      const waterBody = mix(vec3(0.010, 0.095, 0.34), shallow, beer).mul(sky.mul(0.90).add(0.10));
      const foamNoise = macroNoise(wp.mul(1.8).add(vec2(uTime.mul(0.45), uTime.mul(-0.3))));
      const coastalFoam = float(1.0).sub(smoothstep(0.08, 0.22, aWaterDepth)).mul(smoothstep(0.42, 0.72, foamNoise)).mul(0.45).mul(uSkyIntensity.mul(0.65).add(0.35));
      const reflMix = clamp(fresnel.mul(0.48).add(0.07), 0.0, 0.54).mul(uSkyIntensity.mul(0.75).add(0.25));
      const waterCol = mix(waterBody, skyRefl.mul(uSkyIntensity.mul(0.76).add(0.24)), reflMix).add(uSunColor.mul(glint)).add(vec3(0.86, 0.95, 1.0).mul(coastalFoam));
      waterAlpha = clamp(mix(float(0.46), float(0.88), clamp(aWaterDepth.mul(1.12), 0.0, 1.0)).add(fresnel.mul(0.16)).add(coastalFoam.mul(0.25)), 0.44, 0.93);
      col = mix(col, waterCol, isWater);

      const lp = positionWorld.xz.add(vec2(positionWorld.y.mul(0.37), positionWorld.y.mul(-0.23)));
      const pulse = sin(uTime.mul(1.15).add(lp.x.mul(0.72)).add(lp.y.mul(0.58))).mul(0.5).add(0.5);
      const lavaCol = mix(albedoBase.mul(1.15), vec3(1.0, 0.55, 0.08).mul(1.25), 0.25).mul(pulse.mul(0.16).add(0.94));
      col = mix(col, lavaCol, isLava);

      const flameMask = isTorch.mul(step(0.68, texRgb.r)).mul(step(0.28, texRgb.g));
      const flicker = sin(uTime.mul(14.0).add(positionWorld.x.mul(7.0))).mul(0.08).add(0.92);
      col = mix(col, albedoBase.mul(1.75).mul(flicker), flameMask);
    }

    // Fog (underwater vs horizon + sun haze)
    const uwFog = smoothstep(2.0, 26.0, dist);
    const airFog = smoothstep(uFogNear, uFogFar, dist);
    const sunHaze = pow(max(dot(viewDir.negate(), sunDir), 0.0), 7.0).mul(daySun).mul(0.28);
    const fogTint = mix(uFogColor, uSunColor, sunHaze);
    col = mix(mix(col, fogTint, airFog), mix(col, vec3(0.03, 0.19, 0.34), uwFog), uUnderwater);

    // ACES filmic tone map in linear space (WebGPURenderer/PostProcessing apply sRGB output transform automatically)
    const acesIn = col.mul(1.12);
    const aces = clamp(acesIn.mul(acesIn.mul(2.51).add(0.03)).div(acesIn.mul(acesIn.mul(2.43).add(0.59)).add(0.14)), 0.0, 1.0);
    mat.colorNode = aces;
    if (isTransparentPass) {
      const cutAlpha = step(float(0.18), texAlpha).mul(texAlpha);
      mat.opacityNode = mix(mix(cutAlpha, waterAlpha, isWater), float(1.0), isLava);
    }
    return mat;
  };

  const opaqueMat = buildNodeMaterial(false, false);
  const transMat = buildNodeMaterial(true, false);
  const fastOpaqueMat = buildNodeMaterial(false, true);
  const fastTransMat = buildNodeMaterial(true, true);

  const bundle = {
    opaqueMat,
    transMat,
    fastOpaqueMat,
    fastTransMat,
    activeOpaqueMat: opaqueMat,
    activeTransMat: transMat,
    fastMode: false,
    setFastMode(enabled) {
      bundle.fastMode = Boolean(enabled);
      bundle.activeOpaqueMat = bundle.fastMode ? fastOpaqueMat : opaqueMat;
      bundle.activeTransMat = bundle.fastMode ? fastTransMat : transMat;
    },
    uniforms: sharedUniforms,
  };
  return bundle;
}

function accToGeometry(acc) {
  if (!acc || !acc.idx || acc.idx.length === 0) return null;
  const geom = new THREE.BufferGeometry();

  // Zero-loop fast path: worker already packed GPU-ready Float32 buffers + bounding sphere
  if (acc.gpuPacked) {
    geom.setAttribute('position', new THREE.BufferAttribute(acc.pos, 3));
    geom.setAttribute('normal', new THREE.BufferAttribute(acc.normF, 3));
    geom.setAttribute('uv', new THREE.BufferAttribute(acc.uv, 2));
    geom.setAttribute('aOvTint', new THREE.BufferAttribute(acc.ovF, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(acc.colF, 3));
    geom.setAttribute('aLightRGB', new THREE.BufferAttribute(acc.lrgbF, 3));
    geom.setAttribute('aMeta', new THREE.BufferAttribute(acc.metaF, 4));
    geom.setAttribute('aTileIdx', new THREE.BufferAttribute(acc.tileF, 1));
    geom.setIndex(new THREE.BufferAttribute(acc.idx, 1));
    if (acc.sphere) {
      geom.boundingSphere = new THREE.Sphere(
        new THREE.Vector3(acc.sphere[0], acc.sphere[1], acc.sphere[2]),
        acc.sphere[3]
      );
    } else {
      geom.computeBoundingSphere();
    }
    return geom;
  }

  const vCount = acc.pos.length / 3;
  // Pack into 8 pure Float32 vertex buffers (WebGPU baseline maxVertexBuffers=8,
  // zero unsupported uint8/int8/int16 vertex formats on Adreno/Mali/Metal/Vulkan).
  const normF = new Float32Array(vCount * 3);
  const ovF = new Float32Array(vCount * 3);
  const colF = new Float32Array(vCount * 3);
  const lrgbF = new Float32Array(vCount * 3);
  const metaF = new Float32Array(vCount * 4);
  const tileF = new Float32Array(vCount);
  const inv127 = 1 / 127;
  const inv255 = 1 / 255;
  for (let i = 0; i < vCount; i++) {
    const i2 = i * 2;
    const i3 = i * 3;
    const i4 = i * 4;
    normF[i3] = acc.norm[i3] * inv127;
    normF[i3 + 1] = acc.norm[i3 + 1] * inv127;
    normF[i3 + 2] = acc.norm[i3 + 2] * inv127;
    ovF[i3] = acc.ovTint[i3] * inv255;
    ovF[i3 + 1] = acc.ovTint[i3 + 1] * inv255;
    ovF[i3 + 2] = acc.ovTint[i3 + 2] * inv255;
    colF[i3] = acc.col[i3] * inv255;
    colF[i3 + 1] = acc.col[i3 + 1] * inv255;
    colF[i3 + 2] = acc.col[i3 + 2] * inv255;
    lrgbF[i3] = acc.lightRgb[i3] * inv255;
    lrgbF[i3 + 1] = acc.lightRgb[i3 + 1] * inv255;
    lrgbF[i3 + 2] = acc.lightRgb[i3 + 2] * inv255;
    metaF[i4] = acc.light[i2] * inv255;
    metaF[i4 + 1] = acc.light[i2 + 1] * inv255;
    metaF[i4 + 2] = acc.waterDepth[i] * inv255;
    metaF[i4 + 3] = acc.flags[i];
    tileF[i] = acc.tileIdx[i];
  }
  geom.setAttribute('position', new THREE.BufferAttribute(acc.pos, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(normF, 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(acc.uv, 2));
  geom.setAttribute('aOvTint', new THREE.BufferAttribute(ovF, 3));
  geom.setAttribute('color', new THREE.BufferAttribute(colF, 3));
  geom.setAttribute('aLightRGB', new THREE.BufferAttribute(lrgbF, 3));
  geom.setAttribute('aMeta', new THREE.BufferAttribute(metaF, 4));
  geom.setAttribute('aTileIdx', new THREE.BufferAttribute(tileF, 1));
  geom.setIndex(new THREE.BufferAttribute(acc.idx, 1));
  geom.computeBoundingSphere();
  return geom;
}

export function buffersToMeshes(data, materials, cx = 0, cz = 0) {
  const opaqueGeom = accToGeometry(data.opaque);
  const transGeom = accToGeometry(data.trans);
  const opMat = materials.activeOpaqueMat || materials.opaqueMat;
  const trMat = materials.activeTransMat || materials.transMat;
  const opaqueMesh = opaqueGeom ? new THREE.Mesh(opaqueGeom, opMat) : null;
  const transparentMesh = transGeom ? new THREE.Mesh(transGeom, trMat) : null;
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
