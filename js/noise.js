import { BIOME, BIOME_LIST, BIOME_TO_IDX, SEA_LEVEL } from './constants.js';

const CACHE_SIZE = 16384;
const CACHE_MASK = CACHE_SIZE - 1;
const HEIGHT_UNSET = -32768;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(input) {
  if (typeof input === 'number' && Number.isFinite(input)) return input | 0;
  const str = String(input || 'minecraft-neon');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h | 0;
}

function hash2(ix, iz, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296 * 2 - 1;
}

function hash3(ix, iy, iz, seed) {
  let h =
    Math.imul(ix, 374761393) ^
    Math.imul(iy, 668265263) ^
    Math.imul(iz, 2147483647) ^
    Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296 * 2 - 1;
}

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

function fallbackNoise2D(seed) {
  return (x, z) => {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = smoothstep(x - ix);
    const fz = smoothstep(z - iz);
    const a = hash2(ix, iz, seed);
    const b = hash2(ix + 1, iz, seed);
    const c = hash2(ix, iz + 1, seed);
    const d = hash2(ix + 1, iz + 1, seed);
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  };
}

function fallbackNoise3D(seed) {
  return (x, y, z) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const fx = smoothstep(x - ix);
    const fy = smoothstep(y - iy);
    const fz = smoothstep(z - iz);
    const n000 = hash3(ix, iy, iz, seed);
    const n100 = hash3(ix + 1, iy, iz, seed);
    const n010 = hash3(ix, iy + 1, iz, seed);
    const n110 = hash3(ix + 1, iy + 1, iz, seed);
    const n001 = hash3(ix, iy, iz + 1, seed);
    const n101 = hash3(ix + 1, iy, iz + 1, seed);
    const n011 = hash3(ix, iy + 1, iz + 1, seed);
    const n111 = hash3(ix + 1, iy + 1, iz + 1, seed);
    const nx00 = n000 + (n100 - n000) * fx;
    const nx10 = n010 + (n110 - n010) * fx;
    const nx01 = n001 + (n101 - n001) * fx;
    const nx11 = n011 + (n111 - n011) * fx;
    const nxy0 = nx00 + (nx10 - nx00) * fy;
    const nxy1 = nx01 + (nx11 - nx01) * fy;
    return nxy0 + (nxy1 - nxy0) * fz;
  };
}

export class WorldNoise {
  constructor(seed, createNoise2D = null, createNoise3D = null, worldType = 'default') {
    this.seed = hashSeed(seed);
    this.worldType = worldType;
    const make2D = (offset) =>
      createNoise2D ? createNoise2D(mulberry32(this.seed + offset)) : fallbackNoise2D(this.seed + offset);
    const make3D = (offset) =>
      createNoise3D ? createNoise3D(mulberry32(this.seed + offset)) : fallbackNoise3D(this.seed + offset);

    this.terrain = make2D(101);
    this.detail = make2D(202);
    this.temp = make2D(303);
    this.humid = make2D(404);
    this.continental = make2D(505);
    this.caveA = make3D(606);
    this.caveB = make3D(707);
    this.caveBiome = make2D(808);
    this.deepDark = make2D(909);
    this.netherBiome = make2D(1010);

    // Fixed-size zero-GC open-addressed column cache (power-of-two ring table)
    this._cacheX = new Int32Array(CACHE_SIZE);
    this._cacheZ = new Int32Array(CACHE_SIZE);
    this._cacheStamp = new Uint32Array(CACHE_SIZE);
    this._cacheBiomeIdx = new Uint8Array(CACHE_SIZE);
    this._cacheC = new Float32Array(CACHE_SIZE);
    this._cacheT = new Float32Array(CACHE_SIZE);
    this._cacheH = new Float32Array(CACHE_SIZE);
    this._cacheHeight = new Int16Array(CACHE_SIZE);
    this._stamp = 1;
    this._colOut = { biome: BIOME.PLAINS, biomeIdx: 0, height: SEA_LEVEL };
  }

  _hashSlot(x, z) {
    return (Math.imul(x, 374761393) ^ Math.imul(z, 668265263)) & CACHE_MASK;
  }

  _fillClimateSlot(slot, x, z) {
    const c = this.getContinentalness(x, z);
    const t = this.fbm2D(this.temp, x * 0.0038, z * 0.0038, 2, 2.0, 0.5);
    const h = this.fbm2D(this.humid, x * 0.0038, z * 0.0038, 2, 2.0, 0.5);

    let biome;
    if (c < -0.34) {
      biome = BIOME.OCEAN;
    } else if (c < -0.22) {
      biome = t > 0.2 ? BIOME.BEACH : (h > 0.25 ? (t > 0.05 ? BIOME.MANGROVE_SWAMP : BIOME.SWAMP) : BIOME.BEACH);
    } else if (c > 0.42) {
      biome = BIOME.MOUNTAINS;
    } else if (c > 0.22 && t >= -0.14 && t <= 0.24 && h > -0.12) {
      biome = BIOME.CHERRY_GROVE;
    } else if (t > 0.36 && h < -0.26) {
      biome = BIOME.BADLANDS;
    } else if (t > 0.28 && h < -0.04) {
      biome = BIOME.DESERT;
    } else if (t > 0.22 && h >= -0.04 && h < 0.16) {
      biome = BIOME.SAVANNA;
    } else if (t > 0.14 && h >= 0.22) {
      biome = BIOME.JUNGLE;
    } else if (t < -0.44 && h > 0.04) {
      biome = BIOME.ICE_SPIKES;
    } else if (t < -0.25) {
      biome = BIOME.TAIGA;
    } else if (h > 0.36 && t <= -0.04 && t >= -0.25) {
      biome = BIOME.PALE_GARDEN;
    } else if (h > 0.32 && t > -0.1) {
      biome = t > 0.12 ? BIOME.FOREST : BIOME.BIRCH_FOREST;
    } else if (h > 0.14 && t < 0.1) {
      biome = BIOME.BIRCH_FOREST;
    } else if (h > 0.24 && c < -0.02) {
      biome = t > 0.08 ? BIOME.MANGROVE_SWAMP : BIOME.SWAMP;
    } else if (t > 0.02 && h > -0.18) {
      biome = BIOME.FOREST;
    } else {
      biome = BIOME.PLAINS;
    }

    this._cacheX[slot] = x;
    this._cacheZ[slot] = z;
    this._cacheStamp[slot] = this._stamp;
    this._cacheC[slot] = c;
    this._cacheT[slot] = t;
    this._cacheH[slot] = h;
    this._cacheBiomeIdx[slot] = BIOME_TO_IDX[biome] ?? 0;
    this._cacheHeight[slot] = HEIGHT_UNSET;
    return slot;
  }

  _computeHeightFromClimate(x, z, c, t, h) {
    const base = this.fbm2D(this.terrain, x * 0.0085, z * 0.0085, 4, 2.0, 0.5);
    const fine = this.detail(x * 0.035, z * 0.035);

    const sstep = (edge0, edge1, val) => {
      const k = Math.max(0, Math.min(1, (val - edge0) / (edge1 - edge0)));
      return k * k * (3 - 2 * k);
    };
    const lerp = (a, b, k) => a + (b - a) * k;

    const oceanH = SEA_LEVEL - 22.0 + base * 8.5 + fine * 1.4;
    const beachH = SEA_LEVEL + 0.6 + base * 2.2 + fine * 0.7;
    const plainsH = SEA_LEVEL + 5.0 + base * 6.5 + fine * 1.1;
    const forestH = SEA_LEVEL + 7.0 + base * 9.5 + fine * 1.5;
    const desertH = SEA_LEVEL + 5.2 + Math.sqrt(base * base + 0.08) * 7.5 + fine * 1.0;
    const swampH = SEA_LEVEL + 1.4 + base * 2.6 + fine * 0.6;
    const taigaH = SEA_LEVEL + 8.0 + base * 10.5 + fine * 1.6;
    const savannaH = SEA_LEVEL + 7.5 + base * 5.8 + fine * 1.0;
    const jungleH = SEA_LEVEL + 9.0 + base * 10.5 + fine * 1.8;
    const badlandsRaw = SEA_LEVEL + 18.0 + base * 14.0 + fine * 1.3;
    const badlandsH = Math.round(badlandsRaw / 3) * 3; // Stepped mesa plateaus
    const cherryH = SEA_LEVEL + 20.0 + base * 10.0 + fine * 1.4;
    const mountH = SEA_LEVEL + 28.0 + Math.pow(Math.max(0, base * 0.5 + 0.5), 1.35) * 68.0 + fine * 3.2;

    let landH = plainsH;
    const wForest = sstep(-0.08, 0.22, h) * sstep(-0.18, 0.16, t);
    landH = lerp(landH, forestH, wForest * 0.85);
    const wDesert = sstep(0.16, 0.42, t) * (1 - sstep(-0.20, 0.10, h));
    landH = lerp(landH, desertH, wDesert);
    const wBadlands = sstep(0.32, 0.46, t) * (1 - sstep(-0.34, -0.18, h));
    landH = lerp(landH, badlandsH, wBadlands);
    const wSavanna = sstep(0.18, 0.32, t) * sstep(-0.08, 0.06, h) * (1 - sstep(0.10, 0.24, h));
    landH = lerp(landH, savannaH, wSavanna);
    const wJungle = sstep(0.10, 0.26, t) * sstep(0.16, 0.34, h);
    landH = lerp(landH, jungleH, wJungle);
    const wTaiga = 1 - sstep(-0.40, -0.10, t);
    landH = lerp(landH, taigaH, wTaiga);
    const wSwamp = sstep(0.12, 0.36, h) * (1 - sstep(-0.14, 0.10, c));
    landH = lerp(landH, swampH, wSwamp * 0.75);
    const wCherry = sstep(0.18, 0.30, c) * (1 - sstep(0.36, 0.48, c)) * sstep(-0.22, -0.05, t) * (1 - sstep(0.16, 0.32, t)) * sstep(-0.18, 0.02, h);
    landH = lerp(landH, cherryH, wCherry);

    let target = lerp(oceanH, beachH, sstep(-0.42, -0.26, c));
    target = lerp(target, landH, sstep(-0.26, -0.10, c));
    target = lerp(target, mountH, sstep(0.28, 0.54, c));

    const hillBoost = Math.max(0, c - 0.15) * 10.0;
    let finalH = target + hillBoost;
    if (this.worldType === 'amplified') {
      finalH = SEA_LEVEL + (finalH - SEA_LEVEL) * 1.85;
    } else if (this.worldType === 'islands') {
      finalH = SEA_LEVEL + (finalH - SEA_LEVEL) * 1.22;
    }
    return Math.max(52, Math.min(this.worldType === 'amplified' ? 242 : 224, Math.round(finalH)));
  }

  sampleColumn(x, z) {
    const slot = this._hashSlot(x, z);
    if (this._cacheStamp[slot] !== this._stamp || this._cacheX[slot] !== x || this._cacheZ[slot] !== z) {
      this._fillClimateSlot(slot, x, z);
    }
    let y = this._cacheHeight[slot];
    if (y === HEIGHT_UNSET) {
      y = this._computeHeightFromClimate(x, z, this._cacheC[slot], this._cacheT[slot], this._cacheH[slot]);
      this._cacheHeight[slot] = y;
    }
    const bIdx = this._cacheBiomeIdx[slot];
    const out = this._colOut;
    out.biome = BIOME_LIST[bIdx];
    out.biomeIdx = bIdx;
    out.height = y;
    return out;
  }

  fbm2D(fn, x, z, octaves = 4, lacunarity = 2.0, gain = 0.5) {
    let sum = 0;
    let amp = 1.0;
    let freq = 1.0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += fn(x * freq, z * freq) * amp;
      norm += amp;
      amp *= gain;
      freq *= lacunarity;
    }
    return sum / norm;
  }

  getContinentalness(x, z) {
    const raw = this.fbm2D(this.continental, x * 0.0028, z * 0.0028, 3, 2.0, 0.5);
    return this.worldType === 'islands' ? raw - 0.24 : raw;
  }

  getBiome(x, z) {
    const slot = this._hashSlot(x, z);
    if (this._cacheStamp[slot] !== this._stamp || this._cacheX[slot] !== x || this._cacheZ[slot] !== z) {
      this._fillClimateSlot(slot, x, z);
    }
    return BIOME_LIST[this._cacheBiomeIdx[slot]];
  }

  getHeight(x, z) {
    return this.sampleColumn(x, z).height;
  }

  getCaveBiome(x, z) {
    const v = this.fbm2D(this.caveBiome, x * 0.0052, z * 0.0052, 2, 2.0, 0.5);
    if (v > 0.26) return 'lush_caves';
    if (v < -0.26) return 'dripstone_caves';
    return 'standard';
  }

  isDeepDarkColumn(x, z) {
    return this.fbm2D(this.deepDark, x * 0.0055, z * 0.0055, 2, 2.0, 0.5) > 0.34;
  }

  getNetherBiome(x, z) {
    const nb = this.fbm2D(this.netherBiome, x * 0.0058, z * 0.0058, 2, 2.0, 0.5);
    const nt = this.fbm2D(this.temp, x * 0.0052, z * 0.0052, 2, 2.0, 0.5);
    if (nb > 0.28 && nt > 0.0) return BIOME.CRIMSON_FOREST;
    if (nb > 0.28 && nt <= 0.0) return BIOME.WARPED_FOREST;
    if (nb < -0.28 && nt <= 0.05) return BIOME.SOUL_SAND_VALLEY;
    if (nb < -0.28 && nt > 0.05) return BIOME.BASALT_DELTAS;
    return BIOME.NETHER_WASTES;
  }

  isCave(x, y, z, surfaceY) {
    if (y <= 2 || y >= surfaceY - 6) return false;
    // Worm/spaghetti tunnels (steeply tapered near surface to prevent flat overhangs under sand)
    const depthFade = Math.min(1, (surfaceY - 6 - y) / 6);
    const a = this.caveA(x * 0.048, y * 0.068, z * 0.048);
    const b = this.caveB(x * 0.048, y * 0.068, z * 0.048);
    const worm = a * a + b * b;
    if (worm < 0.014 * depthFade) return true;
    // 1.18+ cheese caverns in lower stone/deepslate band (scaled for H=256)
    if (y >= 10 && y <= 76 && a > 0.60 && b > -0.15) return true;
    return false;
  }

  /**
   * Sample 3D cave noise on a coarse 4x4x4 lattice and trilinearly interpolate into outMask (1=cave).
   * Cuts per-chunk 3D noise evaluations from ~15,000 down to ~400 (~35x faster) with smooth organic tunnels.
   */
  fillChunkCaveMask(wx0, wz0, heights, deepFlags, outMask) {
    let maxH = 0;
    for (let i = 0; i < 256; i++) if (heights[i] > maxH) maxH = heights[i];
    const maxY = Math.max(4, maxH - 6);
    const yCells = Math.ceil(maxY / 4);
    const gStrideY = yCells + 1;
    const total = 5 * 5 * gStrideY;
    if (!this._caveGridA || this._caveGridA.length < total) {
      this._caveGridA = new Float32Array(total);
      this._caveGridB = new Float32Array(total);
    }
    const gA = this._caveGridA;
    const gB = this._caveGridB;
    for (let gz = 0; gz < 5; gz++) {
      const wz = wz0 + gz * 4;
      for (let gx = 0; gx < 5; gx++) {
        const wx = wx0 + gx * 4;
        const base = (gz * 5 + gx) * gStrideY;
        for (let gy = 0; gy <= yCells; gy++) {
          const wy = gy * 4;
          gA[base + gy] = this.caveA(wx * 0.048, wy * 0.068, wz * 0.048);
          gB[base + gy] = this.caveB(wx * 0.048, wy * 0.068, wz * 0.048);
        }
      }
    }

    outMask.fill(0, 0, Math.min(outMask.length, (maxH + 1) << 8));
    for (let cz = 0; cz < 4; cz++) {
      for (let cx = 0; cx < 4; cx++) {
        const b00 = (cz * 5 + cx) * gStrideY;
        const b10 = (cz * 5 + cx + 1) * gStrideY;
        const b01 = ((cz + 1) * 5 + cx) * gStrideY;
        const b11 = ((cz + 1) * 5 + cx + 1) * gStrideY;
        for (let cy = 0; cy < yCells; cy++) {
          const a000 = gA[b00 + cy], a100 = gA[b10 + cy], a010 = gA[b01 + cy], a110 = gA[b11 + cy];
          const a001 = gA[b00 + cy + 1], a101 = gA[b10 + cy + 1], a011 = gA[b01 + cy + 1], a111 = gA[b11 + cy + 1];
          const bv000 = gB[b00 + cy], bv100 = gB[b10 + cy], bv010 = gB[b01 + cy], bv110 = gB[b11 + cy];
          const bv001 = gB[b00 + cy + 1], bv101 = gB[b10 + cy + 1], bv011 = gB[b01 + cy + 1], bv111 = gB[b11 + cy + 1];
          const y0 = cy * 4;
          for (let dz = 0; dz < 4; dz++) {
            const fz = dz * 0.25;
            const lz = cz * 4 + dz;
            for (let dx = 0; dx < 4; dx++) {
              const fx = dx * 0.25;
              const lx = cx * 4 + dx;
              const ci = (lz << 4) | lx;
              const surfLimit = heights[ci] - 6;
              if (y0 >= surfLimit) continue;
              const isDD = deepFlags[ci] === 1;
              const aX00 = a000 + (a100 - a000) * fx;
              const aX10 = a010 + (a110 - a010) * fx;
              const aX01 = a001 + (a101 - a001) * fx;
              const aX11 = a011 + (a111 - a011) * fx;
              const aZ0 = aX00 + (aX10 - aX00) * fz;
              const aZ1 = aX01 + (aX11 - aX01) * fz;
              const bX00 = bv000 + (bv100 - bv000) * fx;
              const bX10 = bv010 + (bv110 - bv010) * fx;
              const bX01 = bv001 + (bv101 - bv001) * fx;
              const bX11 = bv011 + (bv111 - bv011) * fx;
              const bZ0 = bX00 + (bX10 - bX00) * fz;
              const bZ1 = bX01 + (bX11 - bX01) * fz;
              for (let dy = 0; dy < 4; dy++) {
                const y = y0 + dy;
                if (y <= 2 || y >= surfLimit) continue;
                const fy = dy * 0.25;
                const a = aZ0 + (aZ1 - aZ0) * fy;
                const b = bZ0 + (bZ1 - bZ0) * fy;
                const depthFade = (surfLimit - y) < 6 ? (surfLimit - y) / 6 : 1;
                if (
                  (a * a + b * b < 0.014 * depthFade) ||
                  (y >= 10 && y <= 76 && a > 0.60 && b > -0.15) ||
                  (isDD && y >= 8 && y <= 42 && a > 0.54 && b > -0.15)
                ) {
                  outMask[(y << 8) | ci] = 1;
                }
              }
            }
          }
        }
      }
    }
  }
}
