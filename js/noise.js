import { BIOME, SEA_LEVEL } from './constants.js';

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
  constructor(seed, createNoise2D = null, createNoise3D = null) {
    this.seed = hashSeed(seed);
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
    this.biomeCache = new Map();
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
    return this.fbm2D(this.continental, x * 0.0028, z * 0.0028, 3, 2.0, 0.5);
  }

  getBiome(x, z) {
    const key = `${x},${z}`;
    const cached = this.biomeCache.get(key);
    if (cached) return cached;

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

    if (this.biomeCache.size > 20000) this.biomeCache.clear();
    this.biomeCache.set(key, biome);
    return biome;
  }

  getHeight(x, z, biome = this.getBiome(x, z)) {
    const c = this.getContinentalness(x, z);
    const base = this.fbm2D(this.terrain, x * 0.0085, z * 0.0085, 4, 2.0, 0.5);
    const fine = this.detail(x * 0.035, z * 0.035);

    let target;
    switch (biome) {
      case BIOME.OCEAN:
        target = SEA_LEVEL - 10 + base * 6 + fine * 1.5;
        break;
      case BIOME.BEACH:
        target = SEA_LEVEL + 0.5 + base * 2.4 + fine * 0.8;
        break;
      case BIOME.SWAMP:
        target = SEA_LEVEL + 1.2 + base * 3.0 + fine * 0.7;
        break;
      case BIOME.DESERT:
        target = SEA_LEVEL + 5 + Math.abs(base) * 8 + fine * 1.2;
        break;
      case BIOME.MOUNTAINS:
        target = SEA_LEVEL + 16 + Math.pow(Math.max(0, base * 0.5 + 0.5), 1.45) * 34 + fine * 3.0;
        break;
      case BIOME.TAIGA:
        target = SEA_LEVEL + 7 + base * 10 + fine * 1.8;
        break;
      case BIOME.FOREST:
      case BIOME.BIRCH_FOREST:
        target = SEA_LEVEL + 6 + base * 9 + fine * 1.6;
        break;
      case BIOME.PLAINS:
      default:
        target = SEA_LEVEL + 4.5 + base * 5.5 + fine * 1.0;
        break;
    }

    // Smooth coastal transition near continental threshold
    const hillBoost = Math.max(0, c - 0.15) * 10;
    return Math.max(10, Math.min(82, Math.round(target + hillBoost)));
  }

  isCave(x, y, z, surfaceY) {
    if (y <= 2 || y >= surfaceY - 2) return false;
    // Worm-style intersecting 3D noise tunnels
    const a = this.caveA(x * 0.048, y * 0.068, z * 0.048);
    const b = this.caveB(x * 0.048, y * 0.068, z * 0.048);
    const worm = a * a + b * b;
    if (worm < 0.0155) return true;
    // Occasional wider underground caverns
    if (y < 26 && a > 0.62 && b > -0.2) return true;
    return false;
  }
}
