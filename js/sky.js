import * as THREE from 'three';
import { DAY_TICKS } from './constants.js';

function lerpColor(c1, c2, t) {
  return new THREE.Color(
    c1[0] + (c2[0] - c1[0]) * t,
    c1[1] + (c2[1] - c1[1]) * t,
    c1[2] + (c2[2] - c1[2]) * t
  );
}

export class SkySystem {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.dayTime = 2400; // crisp morning start
    this.weather = 'clear'; // 'clear' | 'rain'

    // Sun plane
    const sunGeom = new THREE.PlaneGeometry(14, 14);
    const sunMat = new THREE.MeshBasicMaterial({ color: 0xfff7b8, side: THREE.DoubleSide, fog: false, depthWrite: false });
    this.sun = new THREE.Mesh(sunGeom, sunMat);
    this.group.add(this.sun);

    // Sun outer glow
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xffd268, transparent: true, opacity: 0.25, side: THREE.DoubleSide, fog: false, depthWrite: false });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), glowMat);
    glow.position.z = -0.2;
    this.sun.add(glow);

    // Moon plane
    const moonGeom = new THREE.PlaneGeometry(11, 11);
    const moonMat = new THREE.MeshBasicMaterial({ color: 0xd8e4ff, side: THREE.DoubleSide, fog: false, depthWrite: false });
    this.moon = new THREE.Mesh(moonGeom, moonMat);
    this.group.add(this.moon);

    // Starfield
    const starCount = 450;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 0.92 + 0.08);
      const r = 130;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeom = new THREE.BufferGeometry();
    starGeom.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0, fog: false });
    this.stars = new THREE.Points(starGeom, this.starMat);
    this.group.add(this.stars);

    // Layered drifting voxel clouds
    this.cloudGroup = new THREE.Group();
    const cloudGeom = new THREE.BoxGeometry(10, 1.8, 10);
    this.cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78 });
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(cloudGeom, this.cloudMat);
      m.position.set(
        (Math.random() - 0.5) * 180,
        84 + (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 180
      );
      m.scale.set(0.8 + Math.random() * 1.6, 1, 0.8 + Math.random() * 1.4);
      this.cloudGroup.add(m);
    }
    this.group.add(this.cloudGroup);

    // Rain / Snow streaks
    const rainCount = 320;
    this.rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * 32;
      this.rainPositions[i * 3 + 1] = Math.random() * 24 - 6;
      this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 32;
    }
    const rainGeom = new THREE.BufferGeometry();
    rainGeom.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainMat = new THREE.PointsMaterial({ color: 0x99ccff, size: 2.5, sizeAttenuation: false, transparent: true, opacity: 0.7 });
    this.rainPoints = new THREE.Points(rainGeom, this.rainMat);
    this.rainPoints.visible = false;
    scene.add(this.rainPoints);

    this.fog = new THREE.Fog(0x94c7fa, 42, 96);
    scene.fog = this.fog;
    this.skyColor = new THREE.Color(0x7cb8ff);
    this.lightColor = new THREE.Color(1, 0.99, 0.96);
    this.skyIntensity = 1.0;
  }

  getDayFactor() {
    // 0 = midnight, 1 = noon
    const angle = (this.dayTime / DAY_TICKS) * Math.PI * 2;
    return Math.sin(angle);
  }

  isNight() {
    return this.getDayFactor() < -0.1;
  }

  update(dt, playerPos, chunkUniforms, renderDistanceChunks, isSnowBiome = false) {
    this.dayTime = (this.dayTime + dt * 40) % DAY_TICKS;
    const angle = (this.dayTime / DAY_TICKS) * Math.PI * 2;
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);

    this.group.position.set(playerPos.x, Math.max(20, playerPos.y), playerPos.z);
    const orbitR = 115;
    this.sun.position.set(cosA * orbitR, sinA * orbitR, -18);
    this.sun.lookAt(this.group.position);
    this.moon.position.set(-cosA * orbitR, -sinA * orbitR, 18);
    this.moon.lookAt(this.group.position);

    // Cloud drift
    for (const c of this.cloudGroup.children) {
      c.position.x += dt * 1.4;
      if (c.position.x > 95) c.position.x = -95;
    }

    // Color interpolation
    const nightCol = [0.04, 0.06, 0.14];
    const dawnCol = [0.95, 0.56, 0.38];
    const dayCol = [0.46, 0.72, 0.98];
    const rainDim = this.weather === 'rain' ? 0.62 : 1.0;

    if (sinA > 0.2) {
      const t = Math.min(1, (sinA - 0.2) / 0.5);
      this.skyColor.copy(lerpColor(dawnCol, dayCol, t));
      this.lightColor.copy(lerpColor([1.0, 0.85, 0.72], [1.0, 0.99, 0.96], t));
      this.skyIntensity = 0.85 + 0.15 * t;
      this.starMat.opacity = 0;
    } else if (sinA > -0.15) {
      const t = (sinA + 0.15) / 0.35;
      this.skyColor.copy(lerpColor(nightCol, dawnCol, t));
      this.lightColor.copy(lerpColor([0.36, 0.44, 0.72], [1.0, 0.80, 0.62], t));
      this.skyIntensity = 0.26 + 0.59 * t;
      this.starMat.opacity = Math.max(0, 1 - t * 1.4);
    } else {
      this.skyColor.setRGB(nightCol[0], nightCol[1], nightCol[2]);
      this.lightColor.setRGB(0.32, 0.42, 0.72);
      this.skyIntensity = 0.24;
      this.starMat.opacity = Math.min(0.95, (-sinA - 0.1) * 1.8);
    }

    this.skyColor.multiplyScalar(rainDim);
    this.skyIntensity *= this.weather === 'rain' ? 0.76 : 1.0;
    this.scene.background = this.skyColor;
    this.cloudMat.color.setScalar(Math.max(0.25, this.skyIntensity * 0.98));

    const fogFar = Math.max(36, (renderDistanceChunks - 0.3) * 16);
    const fogNear = fogFar * 0.45;
    this.fog.color.copy(this.skyColor);
    this.fog.near = fogNear;
    this.fog.far = fogFar;

    if (chunkUniforms) {
      chunkUniforms.uSkyLightColor.value.copy(this.lightColor);
      chunkUniforms.uFogColor.value.copy(this.skyColor);
      chunkUniforms.uFogNear.value = fogNear;
      chunkUniforms.uFogFar.value = fogFar;
      chunkUniforms.uSkyIntensity.value = this.skyIntensity;
    }

    // Weather particles
    if (this.weather === 'rain') {
      this.rainPoints.visible = true;
      this.rainMat.color.setHex(isSnowBiome ? 0xffffff : 0x8cc2ff);
      this.rainPoints.position.set(playerPos.x, playerPos.y, playerPos.z);
      const fallSpeed = isSnowBiome ? 3.5 : 18.0;
      const arr = this.rainPositions;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] -= fallSpeed * dt;
        if (arr[i + 1] < -6) arr[i + 1] = 18;
      }
      this.rainPoints.geometry.attributes.position.needsUpdate = true;
    } else {
      this.rainPoints.visible = false;
    }
  }
}
