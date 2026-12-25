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
      biome = t > 0.2 ? BIOME.BEACH : (h > 0.25 ? BIOME.SWAMP : BIOME.BEACH);
    } else if (c > 0.42) {
      biome = BIOME.MOUNTAINS;
    } else if (t > 0.30 && h < -0.05) {
      biome = BIOME.DESERT;
    } else if (t < -0.25) {
      biome = BIOME.TAIGA;
    } else if (h > 0.36 && t <= -0.04 && t >= -0.25) {
      biome = BIOME.PALE_GARDEN;
    } else if (h > 0.32 && t > -0.1) {
      biome = t > 0.12 ? BIOME.FOREST : BIOME.BIRCH_FOREST;
    } else if (h > 0.14 && t < 0.1) {
      biome = BIOME.BIRCH_FOREST;
    } else if (h > 0.24 && c < -0.02) {
      biome = BIOME.SWAMP;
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

    const oceanH = SEA_LEVEL - 9.5 + base * 5.0 + fine * 1.2;
    const beachH = SEA_LEVEL + 0.6 + base * 2.0 + fine * 0.7;
    const plainsH = SEA_LEVEL + 4.5 + base * 5.2 + fine * 1.0;
    const forestH = SEA_LEVEL + 6.0 + base * 7.8 + fine * 1.4;
    const desertH = SEA_LEVEL + 4.8 + Math.sqrt(base * base + 0.08) * 6.2 + fine * 1.0;
    const swampH = SEA_LEVEL + 1.4 + base * 2.6 + fine * 0.6;
    const taigaH = SEA_LEVEL + 6.5 + base * 8.5 + fine * 1.5;
    const mountH = SEA_LEVEL + 15.0 + Math.pow(Math.max(0, base * 0.5 + 0.5), 1.38) * 30.0 + fine * 2.5;

    let landH = plainsH;
    const wForest = sstep(-0.08, 0.22, h) * sstep(-0.18, 0.16, t);
    landH = lerp(landH, forestH, wForest * 0.85);
    const wDesert = sstep(0.16, 0.42, t) * (1 - sstep(-0.20, 0.10, h));
    landH = lerp(landH, desertH, wDesert);
    const wTaiga = 1 - sstep(-0.40, -0.10, t);
    landH = lerp(landH, taigaH, wTaiga);
    const wSwamp = sstep(0.12, 0.36, h) * (1 - sstep(-0.14, 0.10, c));
    landH = lerp(landH, swampH, wSwamp * 0.75);

    let target = lerp(oceanH, beachH, sstep(-0.42, -0.26, c));
    target = lerp(target, landH, sstep(-0.26, -0.10, c));
    target = lerp(target, mountH, sstep(0.28, 0.54, c));

    const hillBoost = Math.max(0, c - 0.15) * 6.5;
    let finalH = target + hillBoost;
    if (this.worldType === 'amplified') {
      finalH = SEA_LEVEL + (finalH - SEA_LEVEL) * 1.72;
    } else if (this.worldType === 'islands') {
      finalH = SEA_LEVEL + (finalH - SEA_LEVEL) * 1.18;
    }
    return Math.max(10, Math.min(this.worldType === 'amplified' ? 86 : 82, Math.round(finalH)));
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

  isCave(x, y, z, surfaceY) {
    if (y <= 2 || y >= surfaceY - 5) return false;
    // Worm-style intersecting 3D noise tunnels (steeply tapered near surface to prevent flat overhangs under sand)
    const depthFade = Math.min(1, (surfaceY - 5 - y) / 5);
    const a = this.caveA(x * 0.048, y * 0.068, z * 0.048);
    const b = this.caveB(x * 0.048, y * 0.068, z * 0.048);
    const worm = a * a + b * b;
    if (worm < 0.015 * depthFade) return true;
    // Occasional wider underground caverns well below the surface
    if (y < 24 && a > 0.62 && b > -0.2) return true;
    return false;
  }
}
