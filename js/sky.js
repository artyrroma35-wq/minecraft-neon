import * as THREE from 'three';
import { DAY_TICKS, SEA_LEVEL } from './constants.js';

const WHITE_COLOR = new THREE.Color(1, 1, 1);

function lerpRGB(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

function makeSunTexture() {
  const c = document.createElement('canvas');
  c.width = 16; c.height = 16;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff3b8';
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(2, 2, 12, 12);
  ctx.fillStyle = '#ffdf88';
  ctx.fillRect(0, 0, 16, 1); ctx.fillRect(0, 15, 16, 1);
  ctx.fillRect(0, 0, 1, 16); ctx.fillRect(15, 0, 1, 16);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeMoonTexture() {
  const c = document.createElement('canvas');
  c.width = 16; c.height = 16;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#dce6ff';
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = '#f5f8ff';
  ctx.fillRect(1, 1, 14, 14);
  // Subtle craters
  const craters = [[3, 4, 3, 2], [9, 3, 3, 3], [5, 9, 4, 3], [11, 10, 2, 2]];
  ctx.fillStyle = '#b6c4e6';
  for (const [x, y, w, h] of craters) ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#9aa8cc';
  ctx.fillRect(4, 5, 1, 1); ctx.fillRect(10, 4, 1, 1); ctx.fillRect(6, 10, 2, 1);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeSoftGlowTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(255, 244, 196, 0.85)');
  g.addColorStop(0.32, 'rgba(255, 210, 128, 0.35)');
  g.addColorStop(0.7, 'rgba(255, 168, 92, 0.08)');
  g.addColorStop(1, 'rgba(255, 160, 80, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class SkySystem {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.dayTime = 3600; // bright golden morning
    this.weather = 'clear'; // 'clear' | 'rain'
    this.dimension = 'overworld'; // 'overworld' | 'nether' | 'end'
    this.sunDir = new THREE.Vector3(0.55, 0.72, -0.42).normalize();
    this.zenithColor = new THREE.Color(0.28, 0.56, 0.94);
    this.horizonColor = new THREE.Color(0.68, 0.84, 0.98);
    this.sunColor = new THREE.Color(1.0, 0.95, 0.84);
    this.lightColor = new THREE.Color(1.0, 0.97, 0.90);
    this.skyColor = new THREE.Color(0.62, 0.80, 0.98);
    this.skyIntensity = 1.0;

    // Gradient GLSL Sky Dome with atmospheric Mie glow, Snell's Window underwater & anti-banding dither
    this.domeUniforms = {
      uZenithColor: { value: this.zenithColor.clone() },
      uHorizonColor: { value: this.horizonColor.clone() },
      uSunDir: { value: this.sunDir.clone() },
      uSunColor: { value: this.sunColor.clone() },
      uGlowStrength: { value: 0.45 },
      uUnderwater: { value: 0.0 },
      uTime: { value: 0.0 },
      uAurora: { value: 0.0 },
      uLightningFlash: { value: 0.0 },
    };
    const domeMat = new THREE.ShaderMaterial({
      uniforms: this.domeUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenithColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uGlowStrength;
        uniform float uUnderwater;
        uniform float uTime;
        uniform float uAurora;
        uniform float uLightningFlash;
        varying vec3 vDir;
        float hash12(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * 0.1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }
        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y * 0.95 + 0.05, 0.0, 1.0);
          float curve = pow(h, 0.58);
          vec3 sky = mix(uHorizonColor, uZenithColor, curve);
          float band = exp(-abs(d.y) * 5.2);
          float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
          sky += uSunColor * (pow(sunAmt, 7.0) * 0.28 + pow(sunAmt, 42.0) * 0.45) * uGlowStrength;
          sky = mix(sky, mix(uHorizonColor, uSunColor, 0.35), band * sunAmt * 0.35 * uGlowStrength);
          // Aurora Borealis curtains in cold biomes at night
          if (uAurora > 0.01 && d.y > 0.08 && uUnderwater < 0.5) {
            float ang = atan(d.z, d.x);
            float w1 = sin(ang * 3.0 + uTime * 0.35 + sin(d.y * 7.0 - uTime * 0.45)) * 0.5 + 0.5;
            float w2 = cos(ang * 5.0 - uTime * 0.22 + d.y * 10.0) * 0.5 + 0.5;
            float curtain = pow(w1 * w2, 2.2) * smoothstep(0.08, 0.35, d.y) * (1.0 - smoothstep(0.55, 0.92, d.y));
            vec3 auroraCol = mix(vec3(0.08, 0.95, 0.58), vec3(0.45, 0.22, 0.98), clamp((d.y - 0.18) * 2.2, 0.0, 1.0));
            sky += auroraCol * curtain * uAurora * 0.95;
          }
          // Thunderstorm sky flash
          if (uLightningFlash > 0.01) {
            sky += vec3(0.75, 0.86, 1.0) * uLightningFlash * 0.85;
          }
          // Snell's Window (48.6° critical cone) when submerged underwater
          if (uUnderwater > 0.5) {
            float cone = smoothstep(0.60, 0.72, d.y);
            float rim = exp(-pow((d.y - 0.661) * 14.0, 2.0));
            vec3 deepSea = vec3(0.012, 0.095, 0.21);
            vec3 refractedSky = sky * vec3(0.55, 0.88, 1.0) + uSunColor * pow(sunAmt, 16.0) * 0.35;
            sky = mix(deepSea, refractedSky, cone) + vec3(0.14, 0.52, 0.66) * rim * 0.65;
          }
          sky = clamp((sky * 1.12 * (2.51 * sky * 1.12 + 0.03)) / (sky * 1.12 * (2.43 * sky * 1.12 + 0.59) + 0.14), 0.0, 1.0);
          sky = pow(max(sky, 0.0), vec3(1.0 / 2.2));
          // Triangular anti-banding dither (eliminates OLED twilight stripes)
          sky += (hash12(gl_FragCoord.xy) - 0.5) / 255.0;
          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(180, 24, 16), domeMat);
    this.skyDome.renderOrder = -10;
    this.group.add(this.skyDome);

    // Crisp pixelated sun + soft radial halo
    const sunMat = new THREE.MeshBasicMaterial({ map: makeSunTexture(), side: THREE.DoubleSide, fog: false, depthWrite: false });
    this.sun = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), sunMat);
    this.group.add(this.sun);

    this.sunGlowMat = new THREE.MeshBasicMaterial({
      map: makeSoftGlowTexture(),
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
      depthWrite: false,
    });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(48, 48), this.sunGlowMat);
    glow.position.z = -0.3;
    this.sun.add(glow);

    // Cratered pixelated moon
    const moonMat = new THREE.MeshBasicMaterial({ map: makeMoonTexture(), side: THREE.DoubleSide, fog: false, depthWrite: false });
    this.moon = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), moonMat);
    this.group.add(this.moon);

    // Crisp starfield with subtle twinkle
    const starCount = 520;
    const starPos = new Float32Array(starCount * 3);
    const rngS = seededRand(404);
    for (let i = 0; i < starCount; i++) {
      const theta = rngS() * Math.PI * 2;
      const phi = Math.acos(rngS() * 0.90 + 0.08);
      const r = 152;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeom = new THREE.BufferGeometry();
    starGeom.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({ color: 0xeaf0ff, size: 1.5, sizeAttenuation: false, transparent: true, opacity: 0, fog: false });
    this.stars = new THREE.Points(starGeom, this.starMat);
    this.group.add(this.stars);

    // Multi-layered Vibrant Visuals style drifting clouds (top bright, underside cool-shaded)
    this.cloudGroup = new THREE.Group();
    const cloudMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.84,
      emissive: 0x3b4454,
      emissiveIntensity: 0.35,
    });
    this.cloudMat = cloudMat;
    this.cloudAmbient = new THREE.AmbientLight(0xdce6ff, 0.72);
    this.cloudDir = new THREE.DirectionalLight(0xfff4dd, 0.85);
    this.cloudGroup.add(this.cloudAmbient, this.cloudDir);
    const CLOUD_COUNT = 42;
    this.cloudCount = CLOUD_COUNT;
    this.cloudData = new Float32Array(CLOUD_COUNT * 7); // x, y, z, w, h, d, speed
    this._cloudDummy = new THREE.Object3D();

    const rng = seededRand(2026);
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    this.cloudMesh = new THREE.InstancedMesh(unitBox, cloudMat, CLOUD_COUNT);
    this.cloudMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.cloudMesh.frustumCulled = false;
    for (let i = 0; i < CLOUD_COUNT; i++) {
      const w = 10 + Math.floor(rng() * 14);
      const d = 8 + Math.floor(rng() * 12);
      const h = rng() > 0.75 ? 2.6 : 1.7;
      const x = (rng() - 0.5) * 260;
      const y = 46 + (rng() > 0.65 ? 14 : 0) + (rng() - 0.5) * 1.5;
      const z = (rng() - 0.5) * 260;
      const speed = i % 3 === 0 ? 1.85 : 1.15;
      const o = i * 7;
      this.cloudData[o] = x; this.cloudData[o + 1] = y; this.cloudData[o + 2] = z;
      this.cloudData[o + 3] = w; this.cloudData[o + 4] = h; this.cloudData[o + 5] = d;
      this.cloudData[o + 6] = speed;
      this._cloudDummy.position.set(x, y, z);
      this._cloudDummy.scale.set(w, h, d);
      this._cloudDummy.updateMatrix();
      this.cloudMesh.setMatrixAt(i, this._cloudDummy.matrix);
    }
    this.cloudMesh.instanceMatrix.needsUpdate = true;
    this.cloudGroup.add(this.cloudMesh);
    this.group.add(this.cloudGroup);

    // Roof-aware Rain / Snow streaks (32x32 height cache centered on player)
    const rainCount = 480;
    this.rainPositions = new Float32Array(rainCount * 3);
    this.rainOffsets = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 30;
      const ry = Math.random() * 24 - 6;
      const rz = (Math.random() - 0.5) * 30;
      this.rainOffsets[i * 3] = rx;
      this.rainOffsets[i * 3 + 1] = ry;
      this.rainOffsets[i * 3 + 2] = rz;
      this.rainPositions[i * 3] = rx;
      this.rainPositions[i * 3 + 1] = ry;
      this.rainPositions[i * 3 + 2] = rz;
    }
    const rainGeom = new THREE.BufferGeometry();
    rainGeom.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainMat = new THREE.PointsMaterial({ color: 0x99ccff, size: 2.5, sizeAttenuation: false, transparent: true, opacity: 0.72 });
    this.rainPoints = new THREE.Points(rainGeom, this.rainMat);
    this.rainPoints.visible = false;
    scene.add(this.rainPoints);

    // 3D Lightning Bolt mesh (jagged emissive sky-to-ground strike during rainstorms)
    this.lightningTimer = 14;
    this.lightningFlash = 0;
    const boltPts = new Float32Array(9 * 3);
    const boltGeom = new THREE.BufferGeometry();
    boltGeom.setAttribute('position', new THREE.BufferAttribute(boltPts, 3));
    this.lightningMat = new THREE.LineBasicMaterial({ color: 0xe6f4ff, transparent: true, opacity: 0.95 });
    this.lightningBolt = new THREE.Line(boltGeom, this.lightningMat);
    this.lightningBolt.visible = false;
    this.lightningBolt.frustumCulled = false;
    scene.add(this.lightningBolt);
    this.onThunder = null;

    this.roofCache = new Int16Array(32 * 32);
    this.roofOriginX = 1e9;
    this.roofOriginZ = 1e9;
    this.roofRefreshAccum = 0;
    this.wetness = 0;

    this.fog = new THREE.Fog(0xa6d2fa, 48, 108);
    scene.fog = this.fog;
    this._elapsed = 0;
  }

  getDayFactor() {
    const angle = (this.dayTime / DAY_TICKS) * Math.PI * 2;
    return Math.sin(angle);
  }

  isNight() {
    return this.dimension === 'overworld' && this.getDayFactor() < -0.1;
  }

  setDimension(dim) {
    this.dimension = dim || 'overworld';
    this.wetness = 0;
    this.roofOriginX = 1e9;
    this.roofOriginZ = 1e9;
    if (this.domeUniforms?.uGlowStrength && this.dimension !== 'overworld') {
      this.domeUniforms.uGlowStrength.value = 0.08;
    }
    if (this.rainPoints && this.dimension !== 'overworld') {
      this.rainPoints.visible = false;
    }
  }

  update(dt, playerPos, chunkUniforms, renderDistanceChunks, isSnowBiome = false, opts = null) {
    this._elapsed += dt;
    const isDesert = Boolean(opts?.isDesert);
    const isUnderwater = Boolean(opts?.isUnderwater);
    const nightVision = Boolean(opts?.nightVision);
    const world = opts?.world || null;
    const biome = opts?.biome || null;

    if (this.dimension === 'nether' || this.dimension === 'end') {
      const isEnd = this.dimension === 'end';
      this.group.position.set(playerPos.x, Math.max(24, playerPos.y), playerPos.z);
      this.sun.visible = false;
      this.moon.visible = false;
      this.cloudGroup.visible = false;
      this.rainPoints.visible = false;
      this.starMat.opacity = isEnd ? 0.85 : 0;
      this.sunGlowMat.opacity = 0;
      if (isEnd) {
        this.zenithColor.setRGB(0.015, 0.008, 0.032);
        this.horizonColor.setRGB(0.055, 0.024, 0.095);
        this.sunColor.setRGB(0.65, 0.48, 0.92);
      } else if (biome === 'crimson_forest') {
        this.zenithColor.setRGB(0.18, 0.018, 0.024);
        this.horizonColor.setRGB(0.36, 0.045, 0.055);
        this.sunColor.setRGB(1.0, 0.36, 0.26);
      } else if (biome === 'warped_forest') {
        this.zenithColor.setRGB(0.022, 0.08, 0.10);
        this.horizonColor.setRGB(0.055, 0.17, 0.19);
        this.sunColor.setRGB(0.35, 0.92, 0.88);
      } else if (biome === 'soul_sand_valley') {
        this.zenithColor.setRGB(0.035, 0.08, 0.11);
        this.horizonColor.setRGB(0.09, 0.18, 0.24);
        this.sunColor.setRGB(0.45, 0.84, 0.98);
      } else if (biome === 'basalt_deltas') {
        this.zenithColor.setRGB(0.09, 0.085, 0.10);
        this.horizonColor.setRGB(0.20, 0.18, 0.21);
        this.sunColor.setRGB(0.75, 0.65, 0.62);
      } else {
        this.zenithColor.setRGB(0.14, 0.025, 0.015);
        this.horizonColor.setRGB(0.28, 0.055, 0.025);
        this.sunColor.setRGB(1.0, 0.45, 0.2);
      }
      this.lightColor.copy(this.sunColor);
      this.skyColor.copy(this.horizonColor);
      this.skyIntensity = nightVision ? 0.92 : (isEnd ? 0.56 : 0.42);
      this.scene.background = this.horizonColor;
      const fogFar = isEnd
        ? Math.max(96, Math.min(260, renderDistanceChunks * 15))
        : Math.max(54, Math.min(200, renderDistanceChunks * 11));
      const fogNear = fogFar * 0.55;
      this.fog.color.copy(this.horizonColor);
      this.fog.near = fogNear;
      this.fog.far = fogFar;
      this.domeUniforms.uZenithColor.value.copy(this.zenithColor);
      this.domeUniforms.uHorizonColor.value.copy(this.horizonColor);
      this.domeUniforms.uGlowStrength.value = 0.08;
      this.domeUniforms.uUnderwater.value = 0.0;
      if (chunkUniforms) {
        chunkUniforms.uSkyLightColor.value.copy(this.lightColor);
        chunkUniforms.uFogColor.value.copy(this.horizonColor);
        chunkUniforms.uFogNear.value = fogNear;
        chunkUniforms.uFogFar.value = fogFar;
        chunkUniforms.uSkyIntensity.value = this.skyIntensity;
        if (chunkUniforms.uTime) chunkUniforms.uTime.value = this._elapsed;
        if (chunkUniforms.uSunDir) chunkUniforms.uSunDir.value.set(0.2, 0.9, 0.2).normalize();
        if (chunkUniforms.uZenithColor) chunkUniforms.uZenithColor.value.copy(this.zenithColor);
        if (chunkUniforms.uHorizonColor) chunkUniforms.uHorizonColor.value.copy(this.horizonColor);
        if (chunkUniforms.uSunColor) chunkUniforms.uSunColor.value.copy(this.sunColor);
        if (chunkUniforms.uWetness) chunkUniforms.uWetness.value = 0.0;
        if (chunkUniforms.uUnderwater) chunkUniforms.uUnderwater.value = 0.0;
      }
      return;
    }

    this.cloudGroup.visible = true;
    const targetWet = this.weather === 'rain' && !isDesert && !isSnowBiome ? 1.0 : 0.0;
    this.wetness += (targetWet - this.wetness) * Math.min(1, dt * 0.45);
    this.dayTime = (this.dayTime + dt * 40) % DAY_TICKS;
    const angle = (this.dayTime / DAY_TICKS) * Math.PI * 2;
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);

    // Slight Z tilt gives dramatic corner shadows while keeping +Z south faces cleanly lit
    this.sunDir.set(cosA * 0.78, sinA, 0.48).normalize();

    this.group.position.set(playerPos.x, Math.max(24, playerPos.y), playerPos.z);
    const orbitR = 140;
    this.sun.position.copy(this.sunDir).multiplyScalar(orbitR);
    this.sun.lookAt(this.group.position);
    this.moon.position.copy(this.sunDir).multiplyScalar(-orbitR);
    this.moon.lookAt(this.group.position);

    // Cloud drift (single InstancedMesh -> 42 draw calls reduced to 1!)
    const cd = this.cloudData;
    const dummy = this._cloudDummy;
    for (let i = 0; i < this.cloudCount; i++) {
      const o = i * 7;
      let x = cd[o] + dt * cd[o + 6];
      if (x > 135) x = -135;
      cd[o] = x;
      dummy.position.set(x, cd[o + 1], cd[o + 2]);
      dummy.scale.set(cd[o + 3], cd[o + 4], cd[o + 5]);
      dummy.updateMatrix();
      this.cloudMesh.setMatrixAt(i, dummy.matrix);
    }
    this.cloudMesh.instanceMatrix.needsUpdate = true;

    // Vibrant Visuals palette interpolation in TRUE LINEAR space (matched to ACES + sRGB^1/2.2!)
    const nightZenith = [0.008, 0.015, 0.052];
    const nightHorizon = [0.022, 0.036, 0.095];
    const dawnZenith = [0.050, 0.082, 0.24];
    const dawnHorizon = [0.95, 0.28, 0.07];
    const dayZenith = [0.068, 0.22, 0.72];
    const dayHorizon = [0.28, 0.55, 0.92];
    const rainDim = this.weather === 'rain' ? 0.58 : 1.0;

    let zRGB, hRGB, sRGB, glow;
    if (sinA > 0.22) {
      const t = Math.min(1, (sinA - 0.22) / 0.48);
      zRGB = lerpRGB(dawnZenith, dayZenith, t);
      hRGB = lerpRGB(dawnHorizon, dayHorizon, t);
      sRGB = lerpRGB([1.0, 0.66, 0.36], [1.0, 0.98, 0.94], t);
      glow = 0.65 - t * 0.25;
      this.skyIntensity = 0.88 + 0.12 * t;
      this.starMat.opacity = 0;
    } else if (sinA > -0.14) {
      const t = (sinA + 0.14) / 0.36;
      zRGB = lerpRGB(nightZenith, dawnZenith, t);
      hRGB = lerpRGB(nightHorizon, dawnHorizon, t);
      sRGB = lerpRGB([0.28, 0.36, 0.72], [1.0, 0.52, 0.18], t);
      glow = 0.35 + Math.sin(t * Math.PI) * 0.65;
      this.skyIntensity = 0.22 + 0.66 * t;
      this.starMat.opacity = Math.max(0, 1 - t * 1.45);
    } else {
      zRGB = nightZenith;
      hRGB = nightHorizon;
      sRGB = [0.22, 0.34, 0.68];
      glow = 0.16;
      this.skyIntensity = 0.21;
      this.starMat.opacity = Math.min(0.95, (-sinA - 0.08) * 1.9);
    }

    if (this.weather === 'rain') {
      zRGB = lerpRGB(zRGB, [0.16, 0.20, 0.26], 0.65);
      hRGB = lerpRGB(hRGB, [0.30, 0.36, 0.44], 0.72);
    }

    this.zenithColor.setRGB(zRGB[0] * rainDim, zRGB[1] * rainDim, zRGB[2] * rainDim);
    this.horizonColor.setRGB(hRGB[0] * rainDim, hRGB[1] * rainDim, hRGB[2] * rainDim);
    this.sunColor.setRGB(sRGB[0], sRGB[1], sRGB[2]);
    this.lightColor.copy(this.sunColor);
    this.skyColor.copy(this.horizonColor);
    this.skyIntensity *= this.weather === 'rain' ? 0.76 : 1.0;
    if (nightVision) this.skyIntensity = Math.max(this.skyIntensity, 0.92);

    // Update sky dome shader (including Aurora Borealis & Lightning flash)
    this.domeUniforms.uZenithColor.value.copy(this.zenithColor);
    this.domeUniforms.uHorizonColor.value.copy(this.horizonColor);
    this.domeUniforms.uSunDir.value.copy(this.sunDir);
    this.domeUniforms.uSunColor.value.copy(this.sunColor);
    this.domeUniforms.uGlowStrength.value = this.weather === 'rain' ? 0.12 : glow;
    this.domeUniforms.uTime.value = this._elapsed;
    const isColdAurora = biome === 'ice_spikes' || biome === 'taiga' || biome === 'mountains';
    const targetAurora = (isColdAurora && sinA < -0.06 && this.weather !== 'rain') ? Math.min(1, (-sinA - 0.06) * 2.4) : 0;
    this.domeUniforms.uAurora.value += (targetAurora - this.domeUniforms.uAurora.value) * Math.min(1, dt * 1.2);

    // Occasional 3D lightning bolts during storms
    if (this.weather === 'rain' && !isDesert && !isUnderwater) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 9 + Math.random() * 18;
        this.lightningFlash = 1.0;
        const bx = playerPos.x + (Math.random() - 0.5) * 90;
        const bz = playerPos.z + (Math.random() - 0.5) * 90;
        const arr = this.lightningBolt.geometry.attributes.position.array;
        const topY = playerPos.y + 72;
        const botY = playerPos.y - 4;
        for (let i = 0; i < 9; i++) {
          const f = i / 8;
          const jx = (i === 0 || i === 8) ? 0 : (Math.random() - 0.5) * 6.5;
          const jz = (i === 0 || i === 8) ? 0 : (Math.random() - 0.5) * 6.5;
          arr[i * 3] = bx + jx;
          arr[i * 3 + 1] = topY + (botY - topY) * f;
          arr[i * 3 + 2] = bz + jz;
        }
        this.lightningBolt.geometry.attributes.position.needsUpdate = true;
        this.lightningBolt.visible = true;
        if (this.onThunder) this.onThunder(bx, botY, bz);
      }
    }
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
      this.lightningMat.opacity = Math.min(1, this.lightningFlash * 1.4);
      if (this.lightningFlash <= 0.02) this.lightningBolt.visible = false;
    }
    this.domeUniforms.uLightningFlash.value = this.lightningFlash;
    this.sunGlowMat.opacity = this.weather === 'rain' ? 0.08 : Math.min(0.85, glow * 0.95);
    this.sun.visible = sinA > -0.25;
    this.moon.visible = sinA < 0.25;

    // Shade clouds cleanly (bright crisp white top, soft cool underside)
    this.cloudDir.position.copy(this.sunDir).multiplyScalar(60);
    this.cloudDir.color.copy(this.sunColor).lerp(WHITE_COLOR, 0.35);
    this.cloudDir.intensity = Math.max(0.20, this.skyIntensity * 1.15);
    this.cloudAmbient.color.setRGB(0.84, 0.90, 1.0);
    this.cloudAmbient.intensity = Math.max(0.24, this.skyIntensity * 0.82);
    this.cloudMat.emissive.copy(this.horizonColor).lerp(WHITE_COLOR, 0.45);
    this.cloudMat.emissiveIntensity = Math.max(0.14, this.skyIntensity * 0.42);
    this.cloudMat.opacity = 0.90;

    this.scene.background = this.horizonColor;

    const fogFar = Math.max(52, (renderDistanceChunks - 0.35) * 16);
    const fogNear = fogFar * 0.74;
    this.fog.color.copy(this.horizonColor);
    this.fog.near = fogNear;
    this.fog.far = fogFar;

    if (chunkUniforms) {
      chunkUniforms.uSkyLightColor.value.copy(this.lightColor);
      chunkUniforms.uFogColor.value.copy(this.horizonColor);
      chunkUniforms.uFogNear.value = fogNear;
      chunkUniforms.uFogFar.value = fogFar;
      chunkUniforms.uSkyIntensity.value = this.skyIntensity;
      if (chunkUniforms.uTime) chunkUniforms.uTime.value = this._elapsed;
      if (chunkUniforms.uSunDir) chunkUniforms.uSunDir.value.copy(this.sunDir);
      if (chunkUniforms.uZenithColor) chunkUniforms.uZenithColor.value.copy(this.zenithColor);
      if (chunkUniforms.uHorizonColor) chunkUniforms.uHorizonColor.value.copy(this.horizonColor);
      if (chunkUniforms.uSunColor) chunkUniforms.uSunColor.value.copy(this.sunColor);
      if (chunkUniforms.uWetness) chunkUniforms.uWetness.value = this.wetness;
      if (chunkUniforms.uUnderwater) chunkUniforms.uUnderwater.value = isUnderwater ? 1.0 : 0.0;
    }
    if (this.domeUniforms.uUnderwater) {
      this.domeUniforms.uUnderwater.value = isUnderwater ? 1.0 : 0.0;
    }

    // Roof-aware Weather particles (suppressed in dry deserts, snow in Taiga/high mountains)
    if (this.weather === 'rain' && !isDesert && !isUnderwater) {
      const snowNow = isSnowBiome || playerPos.y > SEA_LEVEL + 26;
      this.rainPoints.visible = true;
      this.rainMat.color.setHex(snowNow ? 0xffffff : 0x8cc2ff);
      this.rainPoints.position.set(0, 0, 0);

      const bx = Math.floor(playerPos.x);
      const bz = Math.floor(playerPos.z);
      this.roofRefreshAccum += dt;
      if (world && (Math.abs(bx - (this.roofOriginX + 16)) >= 1 || Math.abs(bz - (this.roofOriginZ + 16)) >= 1 || this.roofRefreshAccum > 0.5)) {
        this.roofOriginX = bx - 16;
        this.roofOriginZ = bz - 16;
        this.roofRefreshAccum = 0;
        for (let gz = 0; gz < 32; gz++) {
          for (let gx = 0; gx < 32; gx++) {
            this.roofCache[gz * 32 + gx] = world.getHighestOpaqueY
              ? world.getHighestOpaqueY(this.roofOriginX + gx, this.roofOriginZ + gz)
              : -1;
          }
        }
      }

      const fallSpeed = snowNow ? 3.5 : 19.0;
      const arr = this.rainPositions;
      const off = this.rainOffsets;
      for (let i = 0; i < arr.length; i += 3) {
        off[i + 1] -= fallSpeed * dt;
        const wx = playerPos.x + off[i];
        const wz = playerPos.z + off[i + 2];
        const rx = Math.floor(wx) - this.roofOriginX;
        const rz = Math.floor(wz) - this.roofOriginZ;
        let roofY = -1;
        if (rx >= 0 && rx < 32 && rz >= 0 && rz < 32) {
          roofY = this.roofCache[rz * 32 + rx];
        }
        const wy = playerPos.y + off[i + 1];
        if (off[i + 1] < -6 || (roofY > 0 && wy < roofY)) {
          off[i + 1] = 16 + Math.random() * 6;
        }
        arr[i] = wx;
        arr[i + 1] = Math.max(playerPos.y + off[i + 1], roofY > 0 ? roofY + 0.15 : -999);
        arr[i + 2] = wz;
      }
      this.rainPoints.geometry.attributes.position.needsUpdate = true;
    } else {
      this.rainPoints.visible = false;
    }
  }
}
