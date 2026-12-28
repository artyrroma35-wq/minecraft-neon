/**
 * Pure 0.3 pre-release Living World mechanics (ZERO `three` dependency — runs in Node tests & browser).
 * Covers:
 * - Piglin gold armor neutrality & bartering loot table
 * - Deep Dark wool/sneak vibration stealth & Sculk Sensor / Shrieker detection
 * - Trident Impaling damage & aquatic mob classification
 * - Buried Treasure map coordinate solver & chest builder
 * - Deterministic biome & structure locator (`/locate`)
 */
import { BIOME, BLOCK, DIMENSION, ITEM, SEA_LEVEL } from './constants.js';

export const GOLD_ARMOR_IDS = new Set([
  ITEM.GOLD_HELMET,
  ITEM.GOLD_CHESTPLATE,
  ITEM.GOLD_LEGGINGS,
  ITEM.GOLD_BOOTS,
]);

export function isWearingGoldArmor(inventory) {
  if (!inventory?.armor) return false;
  for (const slot of ['helmet', 'chestplate', 'leggings', 'boots']) {
    const s = inventory.armor[slot];
    if (s && GOLD_ARMOR_IDS.has(s.id)) return true;
  }
  return false;
}

export const PIGLIN_BARTER_TABLE = Object.freeze([
  { id: ITEM.ENDER_PEARL, min: 2, max: 4, weight: 10 },
  { id: BLOCK.OBSIDIAN, min: 1, max: 2, weight: 12 },
  { id: ITEM.POTION_FIRE_RES, min: 1, max: 1, weight: 8 },
  { id: ITEM.QUARTZ, min: 4, max: 8, weight: 14 },
  { id: BLOCK.SOUL_SAND, min: 2, max: 6, weight: 14 },
  { id: BLOCK.NETHER_BRICKS, min: 2, max: 6, weight: 12 },
  { id: ITEM.IRON_INGOT, min: 2, max: 5, weight: 12 },
  { id: ITEM.ARROW, min: 6, max: 12, weight: 10 },
  { id: ITEM.STRING, min: 3, max: 9, weight: 12 },
  { id: BLOCK.GRAVEL, min: 6, max: 14, weight: 14 },
  { id: BLOCK.BLACKSTONE, min: 6, max: 12, weight: 14 },
  { id: ITEM.GLOWSTONE_DUST, min: 3, max: 7, weight: 10 },
  { id: ITEM.FIREWORK_ROCKET, min: 2, max: 5, weight: 8 },
]);

const BARTER_TOTAL_WEIGHT = PIGLIN_BARTER_TABLE.reduce((acc, e) => acc + e.weight, 0);

export function rollPiglinBarter(rng = Math.random) {
  let r = rng() * BARTER_TOTAL_WEIGHT;
  for (const entry of PIGLIN_BARTER_TABLE) {
    r -= entry.weight;
    if (r <= 0) {
      const count = entry.min + Math.floor(rng() * (entry.max - entry.min + 1));
      return { id: entry.id, count };
    }
  }
  return { id: ITEM.ENDER_PEARL, count: 2 };
}

export const SILENT_BLOCKS = new Set([
  BLOCK.WOOL_WHITE,
  BLOCK.WOOL_RED,
  BLOCK.WOOL_BLUE,
  BLOCK.WOOL_ORANGE,
]);

export function isVibrationSilent(world, x, y, z, sneaking = false) {
  if (sneaking) return true;
  if (!world) return false;
  const bx = Math.floor(x);
  const by = Math.floor(y);
  const bz = Math.floor(z);
  const here = world.getBlock(bx, by, bz);
  const below = world.getBlock(bx, by - 1, bz);
  return SILENT_BLOCKS.has(here) || SILENT_BLOCKS.has(below);
}

export function detectSculkTrigger(world, vx, vy, vz, radius = 8) {
  if (!world) return { sensor: null, shrieker: null };
  const bx = Math.floor(vx);
  const by = Math.floor(vy);
  const bz = Math.floor(vz);
  const r2 = radius * radius;
  let sensor = null;
  let bestSensorD2 = Infinity;
  let shrieker = null;
  let bestShriekerD2 = Infinity;

  for (let dy = -radius; dy <= radius; dy++) {
    const y = by + dy;
    if (y < 0 || y >= 128) continue;
    for (let dz = -radius; dz <= radius; dz++) {
      const z = bz + dz;
      const cz = Math.floor(z / 16);
      for (let dx = -radius; dx <= radius; dx++) {
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > r2) continue;
        const x = bx + dx;
        if (!world.getChunk(Math.floor(x / 16), cz)) continue;
        const b = world.getBlock(x, y, z);
        if (b === BLOCK.SCULK_SENSOR && d2 < bestSensorD2) {
          bestSensorD2 = d2;
          sensor = { x, y, z };
        } else if (b === BLOCK.SCULK_SHRIEKER && d2 < bestShriekerD2) {
          bestShriekerD2 = d2;
          shrieker = { x, y, z };
        }
      }
    }
  }

  // If a sensor fired but shrieker was just outside direct vibration radius, scan 8 blocks around sensor
  if (sensor && !shrieker) {
    for (let dy = -6; dy <= 6; dy++) {
      const y = sensor.y + dy;
      if (y < 0 || y >= 128) continue;
      for (let dz = -8; dz <= 8; dz++) {
        const z = sensor.z + dz;
        const cz = Math.floor(z / 16);
        for (let dx = -8; dx <= 8; dx++) {
          const x = sensor.x + dx;
          if (!world.getChunk(Math.floor(x / 16), cz)) continue;
          if (world.getBlock(x, y, z) === BLOCK.SCULK_SHRIEKER) {
            shrieker = { x, y, z };
            break;
          }
        }
        if (shrieker) break;
      }
      if (shrieker) break;
    }
  } else if (shrieker && !sensor && bestShriekerD2 > 16) {
    // Without a sensor, shrieker only hears very close vibrations (<=4m)
    shrieker = null;
  }

  return { sensor, shrieker };
}

export const AQUATIC_MOBS = new Set([
  'drowned',
  'squid',
  'dolphin',
  'guardian',
  'elder_guardian',
  'axolotl',
]);

export function getTridentDamage(enchants = null, isAquaticMob = false, thrown = false) {
  const base = thrown ? 10 : 9;
  const imp = enchants?.impaling || 0;
  return base + (isAquaticMob ? imp * 2.5 : 0);
}

export function getBuriedTreasureCoords(seed, wx, wz) {
  const h = Math.abs(Math.imul(Math.floor(seed) | 0, 73856093) ^ Math.imul(Math.floor(wx / 16), 19349663) ^ Math.imul(Math.floor(wz / 16), 83492791));
  const ang = ((h % 360) * Math.PI) / 180;
  const dist = 48 + (h % 40);
  return {
    x: Math.floor(wx + Math.cos(ang) * dist),
    z: Math.floor(wz + Math.sin(ang) * dist),
  };
}

export function ensureBuriedTreasureChest(world, tx, tz) {
  const cx = Math.floor(tx / 16);
  const cz = Math.floor(tz / 16);
  world.ensureChunk(cx, cz);
  const surf = world.getSurfaceY(tx, tz);
  const cy = Math.max(4, Math.min(SEA_LEVEL + 6, surf - 2));
  const existingKey = `${tx},${cy},${tz}`;
  if (world.chests.has(existingKey) || world.getBlock(tx, cy, tz) === BLOCK.CHEST) {
    return { x: tx, y: cy, z: tz };
  }
  world.setBlock(tx, cy, tz, BLOCK.CHEST, true);
  if (world.getBlock(tx, cy + 1, tz) === BLOCK.AIR) {
    world.setBlock(tx, cy + 1, tz, BLOCK.SAND, true);
  }
  const chest = world.getOrCreateChest(tx, cy, tz);
  chest[0] = { id: ITEM.HEART_OF_THE_SEA, count: 1 };
  chest[1] = { id: ITEM.DIAMOND, count: 2 };
  chest[2] = { id: ITEM.GOLD_INGOT, count: 5 };
  chest[3] = { id: ITEM.IRON_INGOT, count: 6 };
  chest[4] = { id: ITEM.PRISMARINE_CRYSTALS, count: 4 };
  chest[5] = { id: BLOCK.TNT, count: 1 };
  return { x: tx, y: cy, z: tz };
}

const OVERWORLD_BIOME_QUERIES = new Set([
  BIOME.PLAINS, BIOME.FOREST, BIOME.BIRCH_FOREST, BIOME.TAIGA, BIOME.DESERT,
  BIOME.MOUNTAINS, BIOME.SWAMP, BIOME.OCEAN, BIOME.BEACH, BIOME.PALE_GARDEN,
  BIOME.JUNGLE, BIOME.SAVANNA, BIOME.BADLANDS, BIOME.CHERRY_GROVE,
]);

const NETHER_BIOME_QUERIES = new Set([
  BIOME.NETHER_WASTES, BIOME.CRIMSON_FOREST, BIOME.WARPED_FOREST,
  BIOME.SOUL_SAND_VALLEY, BIOME.BASALT_DELTAS,
]);

function chunkHash(seed, cx, cz) {
  let a = (Math.imul(seed | 0, 1) ^ Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663)) >>> 0;
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function locateFeature(world, rawQuery, fromX = 0, fromZ = 0) {
  const q = String(rawQuery || '').toLowerCase().trim();
  if (!world) return null;
  if (q === 'stronghold') {
    return { label: 'Stronghold Portal Room', ...world.strongholdPos };
  }
  if (q === 'ancient_city') {
    return { label: 'Ancient City (Deep Dark)', ...(world.ancientCityPos || { x: -72, y: 12, z: 104 }) };
  }
  if (q === 'trial_chamber') {
    return { label: 'Trial Chamber', ...(world.trialChamberPos || { x: 72, y: 26, z: 88 }) };
  }
  if (q === 'pillager_outpost') {
    const p = world.outpostPos || { x: -56, y: SEA_LEVEL + 6, z: -56 };
    const y = world.noise ? world.noise.getHeight(p.x, p.z) + 2 : p.y;
    return { label: 'Pillager Outpost', x: p.x, y, z: p.z };
  }
  if (q === 'woodland_mansion') {
    const p = world.mansionPos || { x: 120, y: SEA_LEVEL + 6, z: 120 };
    const y = world.noise ? world.noise.getHeight(p.x, p.z) + 2 : p.y;
    return { label: 'Woodland Mansion', x: p.x, y, z: p.z };
  }

  const maxR = 640;
  const step = 16;

  // Cave biomes (Overworld)
  if (q === 'lush_caves' || q === 'dripstone_caves' || q === 'deep_dark') {
    if (world.dimension !== DIMENSION.OVERWORLD) return null;
    for (let r = 0; r <= maxR; r += step) {
      const lim = r === 0 ? 0 : r;
      for (let dz = -lim; dz <= lim; dz += step) {
        for (let dx = -lim; dx <= lim; dx += step) {
          if (Math.abs(dx) !== lim && Math.abs(dz) !== lim) continue;
          const x = Math.floor(fromX + dx);
          const z = Math.floor(fromZ + dz);
          if (q === 'deep_dark' && world.noise.isDeepDarkColumn?.(x, z)) {
            return { label: 'Deep Dark Biome', x, y: 14, z };
          }
          if ((q === 'lush_caves' || q === 'dripstone_caves') && world.noise.getCaveBiome?.(x, z) === q) {
            return { label: q === 'lush_caves' ? 'Lush Caves' : 'Dripstone Caves', x, y: 34, z };
          }
        }
      }
    }
    return null;
  }

  // Surface / Nether biomes
  if (OVERWORLD_BIOME_QUERIES.has(q) || NETHER_BIOME_QUERIES.has(q)) {
    const isNetherQ = NETHER_BIOME_QUERIES.has(q);
    if (isNetherQ && world.dimension !== DIMENSION.NETHER) return null;
    if (!isNetherQ && world.dimension !== DIMENSION.OVERWORLD) return null;
    for (let r = 0; r <= maxR; r += step) {
      const lim = r === 0 ? 0 : r;
      for (let dz = -lim; dz <= lim; dz += step) {
        for (let dx = -lim; dx <= lim; dx += step) {
          if (Math.abs(dx) !== lim && Math.abs(dz) !== lim) continue;
          const x = Math.floor(fromX + dx);
          const z = Math.floor(fromZ + dz);
          const b = isNetherQ ? world.noise.getNetherBiome?.(x, z) : world.noise.getBiome(x, z);
          if (b === q) {
            const y = isNetherQ ? 38 : world.noise.getHeight(x, z) + 2;
            return { label: q.replace(/_/g, ' '), x, y, z };
          }
        }
      }
    }
    return null;
  }

  // Procedural chunk structures (deterministic scan around player)
  const cx0 = Math.floor(fromX / 16);
  const cz0 = Math.floor(fromZ / 16);
  for (let cr = 0; cr <= 36; cr++) {
    for (let dz = -cr; dz <= cr; dz++) {
      for (let dx = -cr; dx <= cr; dx++) {
        if (Math.abs(dx) !== cr && Math.abs(dz) !== cr) continue;
        const cx = cx0 + dx;
        const cz = cz0 + dz;
        const wx = cx * 16 + 8;
        const wz = cz * 16 + 8;
        if (q === 'monument' || q === 'shipwreck') {
          if (world.dimension !== DIMENSION.OVERWORLD) return null;
          if (world.noise.getBiome(wx, wz) !== BIOME.OCEAN) continue;
          const h = world.noise.getHeight(wx, wz);
          const r = chunkHash(world.seed, cx, cz);
          if (q === 'monument' && h <= SEA_LEVEL - 10 && r < 0.08) {
            return { label: 'Ocean Monument', x: wx, y: SEA_LEVEL + 2, z: wz };
          }
          if (q === 'shipwreck' && h <= SEA_LEVEL - 7 && r >= 0.08 && r < 0.22) {
            return { label: 'Shipwreck', x: wx, y: h + 3, z: wz };
          }
        } else if (q === 'jungle_temple') {
          if (world.dimension !== DIMENSION.OVERWORLD) return null;
          if (world.noise.getBiome(wx, wz) !== BIOME.JUNGLE) continue;
          const h = world.noise.getHeight(wx, wz);
          if (h >= SEA_LEVEL + 1 && h <= SEA_LEVEL + 24 && chunkHash(world.seed, cx, cz) < 0.14) {
            return { label: 'Jungle Temple', x: wx, y: h + 2, z: wz };
          }
        } else if (q === 'village') {
          if (world.dimension !== DIMENSION.OVERWORLD) return null;
          const b = world.noise.getBiome(wx, wz);
          const h = world.noise.getHeight(wx, wz);
          if ((b === BIOME.PLAINS || b === BIOME.DESERT) && h >= SEA_LEVEL + 2 && h <= SEA_LEVEL + 18 && chunkHash(world.seed, cx, cz) < 0.05) {
            return { label: 'Village', x: wx, y: h + 2, z: wz };
          }
        } else if (q === 'desert_temple') {
          if (world.dimension !== DIMENSION.OVERWORLD) return null;
          const b = world.noise.getBiome(wx, wz);
          const h = world.noise.getHeight(wx, wz);
          if (b === BIOME.DESERT && h >= SEA_LEVEL + 4 && h <= SEA_LEVEL + 18 && chunkHash(world.seed, cx, cz) < 0.08) {
            return { label: 'Desert Temple', x: wx, y: h + 2, z: wz };
          }
        } else if (q === 'bastion' || q === 'fortress') {
          if (world.dimension !== DIMENSION.NETHER) return null;
          const r = chunkHash(world.seed, cx, cz);
          if (q === 'bastion' && r < 0.09) return { label: 'Bastion Remnant', x: wx, y: 36, z: wz };
          if (q === 'fortress' && r >= 0.09 && r < 0.18) return { label: 'Nether Fortress', x: wx, y: 35, z: wz };
        }
      }
    }
  }
  return null;
}
