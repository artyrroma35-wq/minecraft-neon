import * as THREE from 'three';
import { BIOME, BIOME_COLORS, CHUNK_SIZE, SEA_LEVEL } from './constants.js';

/**
 * Lightweight concentric LOD heightmap rings drawn beyond loaded chunk radius.
 * Uses pure procedural noise (zero chunk allocation) for vast scenic horizons.
 */
export class DistantHorizons {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.renderOrder = -5;
    scene.add(this.group);

    this.enabled = true;
    this.lastCx = 1e9;
    this.lastCz = 1e9;
    this.lastRenderDist = -1;
    this.world = null;

    this.uniforms = {
      uSunDir: { value: new THREE.Vector3(0.55, 0.72, -0.38).normalize() },
      uSunColor: { value: new THREE.Color(1.0, 0.95, 0.84) },
      uHorizonColor: { value: new THREE.Color(0.68, 0.84, 0.98) },
      uSkyIntensity: { value: 1.0 },
      uFogNear: { value: 84.0 },
      uFogFar: { value: 296.0 },
    };

    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexColors: true,
      side: THREE.FrontSide,
      vertexShader: `
        varying vec3 vColor;
        varying vec3 vNormal;
        varying float vDist;
        void main() {
          vColor = color;
          vNormal = normal;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vDist = -mv.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uHorizonColor;
        uniform float uSkyIntensity;
        uniform float uFogNear;
        uniform float uFogFar;
        varying vec3 vColor;
        varying vec3 vNormal;
        varying float vDist;
        void main() {
          vec3 N = normalize(vNormal);
          float ndotl = max(dot(N, normalize(uSunDir)), 0.0);
          float daySun = smoothstep(-0.08, 0.25, uSunDir.y) * uSkyIntensity;
          vec3 col = pow(max(vColor, 0.0), vec3(2.2));
          vec3 light = (vec3(0.46, 0.52, 0.62) * (0.35 + 0.65 * uSkyIntensity)) + uSunColor * ndotl * 0.78 * daySun;
          col *= light;
          float f = smoothstep(uFogNear, uFogFar, vDist);
          col = mix(col, uHorizonColor, f);
          col = clamp((col * 1.12 * (2.51 * col * 1.12 + 0.03)) / (col * 1.12 * (2.43 * col * 1.12 + 0.59) + 0.14), 0.0, 1.0);
          col = pow(max(col, 0.0), vec3(1.0 / 2.2));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
  }

  _clearMeshes() {
    while (this.group.children.length > 0) {
      const m = this.group.children.pop();
      m.geometry?.dispose();
    }
  }

  dispose() {
    this._clearMeshes();
    this.lastCx = 1e9;
    this.lastCz = 1e9;
    this._pendingRing2 = null;
    this._pendingRing3 = null;
  }

  _surfaceColor(wx, wz, h, biome) {
    if (h < SEA_LEVEL) {
      const bc = BIOME_COLORS[biome] || BIOME_COLORS.ocean;
      return [bc.water[0] * 0.62, bc.water[1] * 0.74, bc.water[2] * 0.94];
    }
    if (biome === BIOME.DESERT || biome === BIOME.BEACH) return [0.76, 0.70, 0.48];
    if (biome === BIOME.BADLANDS) return [0.74, 0.42, 0.24];
    if (biome === BIOME.CHERRY_GROVE) return [0.88, 0.66, 0.76];
    if (biome === BIOME.MANGROVE_SWAMP) return [0.34, 0.44, 0.24];
    if (biome === BIOME.ICE_SPIKES) return [0.74, 0.88, 0.98];
    if (biome === BIOME.SAVANNA) return [0.68, 0.64, 0.30];
    if (biome === BIOME.JUNGLE) return [0.28, 0.68, 0.22];
    if (biome === BIOME.MOUNTAINS && h >= SEA_LEVEL + 48) return [0.92, 0.95, 0.98];
    if (biome === BIOME.MOUNTAINS && h >= SEA_LEVEL + 32) return [0.48, 0.50, 0.54];
    const bc = BIOME_COLORS[biome] || BIOME_COLORS.plains;
    return [bc.grass[0] * 0.88, bc.grass[1] * 0.90, bc.grass[2] * 0.84];
  }

  _buildRing(centerX, centerZ, innerR, outerR, step) {
    const pos = [];
    const col = [];
    const idx = [];
    const half = Math.ceil(outerR / step) * step;
    const x0 = Math.floor(centerX / step) * step;
    const z0 = Math.floor(centerZ / step) * step;

    for (let dz = -half; dz < half; dz += step) {
      for (let dx = -half; dx < half; dx += step) {
        const cx = x0 + dx + step * 0.5;
        const cz = z0 + dz + step * 0.5;
        const maxDist = Math.max(Math.abs(cx - centerX), Math.abs(cz - centerZ));
        if (maxDist < innerR || maxDist > outerR) continue;

        const wx = x0 + dx;
        const wz = z0 + dz;
        const colSample = this.world.noise.sampleColumn(wx, wz);
        const b = colSample.biome;
        const hRaw = colSample.height;
        const h = hRaw < SEA_LEVEL ? SEA_LEVEL - 0.14 : hRaw + 1.0;
        const rgb = this._surfaceColor(wx, wz, hRaw, b);

        // Solid top plateau + 4 vertical side skirts so distant hills never float as thin planes
        const base = pos.length / 3;
        const skirtBot = hRaw < SEA_LEVEL ? h - 2 : Math.max(10, h - 18);
        const sR = rgb[0] * 0.74;
        const sG = rgb[1] * 0.74;
        const sB = rgb[2] * 0.74;
        // Top
        pos.push(wx, h, wz + step, wx + step, h, wz + step, wx + step, h, wz, wx, h, wz);
        for (let k = 0; k < 4; k++) col.push(rgb[0], rgb[1], rgb[2]);
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        if (hRaw >= SEA_LEVEL) {
          const addSkirt = (x0, z0, x1, z1) => {
            const b = pos.length / 3;
            pos.push(x0, skirtBot, z0, x1, skirtBot, z1, x1, h, z1, x0, h, z0);
            for (let k = 0; k < 4; k++) col.push(sR, sG, sB);
            idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
          };
          addSkirt(wx, wz + step, wx + step, wz + step);
          addSkirt(wx + step, wz, wx, wz);
          addSkirt(wx + step, wz + step, wx + step, wz);
          addSkirt(wx, wz, wx, wz + step);
        }
      }
    }

    if (idx.length === 0) return null;
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geom.setIndex(idx);
    geom.computeVertexNormals();
    const mesh = new THREE.Mesh(geom, this.material);
    mesh.frustumCulled = true;
    return mesh;
  }

  update(world, playerPos, renderDistChunks, sky) {
    this.world = world;
    const unsupported = !world || world.dimension !== 'overworld' || world.worldType === 'superflat' || world.worldType === 'skyblock';
    this.group.visible = this.enabled && !unsupported;
    if (!this.group.visible) return;

    if (sky) {
      this.uniforms.uSunDir.value.copy(sky.sunDir);
      this.uniforms.uSunColor.value.copy(sky.sunColor);
      this.uniforms.uHorizonColor.value.copy(sky.horizonColor);
      this.uniforms.uSkyIntensity.value = sky.skyIntensity;
      this.uniforms.uFogNear.value = Math.max(64, renderDistChunks * 16 * 0.78);
      this.uniforms.uFogFar.value = 480;
    }

    // Distant Horizons 2.0: staggered 3-ring LOD up to 32 chunks (512 blocks)
    if (this._pendingRing2) {
      const p = this._pendingRing2;
      this._pendingRing2 = null;
      const outer2 = Math.max((p.inner2 ?? 168) + 128, 320);
      const r2 = this._buildRing(p.cxW, p.czW, p.inner2 ?? 168, outer2, 16);
      if (r2) this.group.add(r2);
      this._pendingRing3 = { cxW: p.cxW, czW: p.czW, inner3: outer2 };
    } else if (this._pendingRing3) {
      const p = this._pendingRing3;
      this._pendingRing3 = null;
      const r3 = this._buildRing(p.cxW, p.czW, p.inner3 ?? 320, 512, 32);
      if (r3) this.group.add(r3);
    }

    const pcx = Math.floor(playerPos.x / CHUNK_SIZE);
    const pcz = Math.floor(playerPos.z / CHUNK_SIZE);
    if (Math.abs(pcx - this.lastCx) < 2 && Math.abs(pcz - this.lastCz) < 2 && renderDistChunks === this.lastRenderDist) {
      return;
    }

    this.lastCx = pcx;
    this.lastCz = pcz;
    this.lastRenderDist = renderDistChunks;
    this._clearMeshes();

    const cxW = pcx * CHUNK_SIZE;
    const czW = pcz * CHUNK_SIZE;
    const inner = Math.max(40, renderDistChunks * CHUNK_SIZE + 2);
    const outer1 = Math.max(inner + 48, 168);
    const r1 = this._buildRing(cxW, czW, inner, outer1, 8);
    if (r1) this.group.add(r1);
    this._pendingRing2 = { cxW, czW, inner2: outer1 };
  }
}
