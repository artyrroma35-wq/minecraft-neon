import { BLOCK, ITEM } from './constants.js';
import { getArmorInfo, getDef } from './blocks.js';

// ---------------------------------------------------------------------------
// 1. Copper Age — 4-Stage Oxidation, Honeycomb Waxing & Axe Scraping
// ---------------------------------------------------------------------------

export const COPPER_CHAIN = Object.freeze([
  BLOCK.COPPER_BLOCK,
  BLOCK.EXPOSED_COPPER,
  BLOCK.WEATHERED_COPPER,
  BLOCK.OXIDIZED_COPPER,
]);

export function getCopperStage(blockId) {
  return COPPER_CHAIN.indexOf(blockId);
}

export function isWaxedCopper(meta) {
  return Boolean(meta & 1);
}

/**
 * Wax a copper block with Honeycomb (locks oxidation via meta bit 0).
 * Returns true if wax was applied.
 */
export function tryWaxCopper(world, x, y, z) {
  const id = world.getBlock(x, y, z);
  if (getCopperStage(id) < 0) return false;
  const meta = world.getMeta(x, y, z);
  if (meta & 1) return false;
  world.setMeta(x, y, z, meta | 1, true);
  world.markDirty?.(Math.floor(x / 16), Math.floor(z / 16));
  return true;
}

/**
 * Scrape a copper block with an Axe: removes wax first, otherwise de-oxidizes 1 stage.
 * Returns 'unwaxed' | 'scraped' | null.
 */
export function tryScrapeCopper(world, x, y, z) {
  const id = world.getBlock(x, y, z);
  const stage = getCopperStage(id);
  if (stage < 0) return null;
  const meta = world.getMeta(x, y, z);
  if (meta & 1) {
    world.setMeta(x, y, z, meta & ~1, true);
    world.markDirty?.(Math.floor(x / 16), Math.floor(z / 16));
    return 'unwaxed';
  }
  if (stage > 0) {
    world.setBlockWithMeta(x, y, z, COPPER_CHAIN[stage - 1], 0, true, false);
    return 'scraped';
  }
  return null;
}

/**
 * Advance an unwaxed copper block by 1 oxidation stage. Returns true if oxidized.
 */
export function oxidizeCopperBlock(world, x, y, z) {
  const id = world.getBlock(x, y, z);
  const stage = getCopperStage(id);
  if (stage < 0 || stage >= COPPER_CHAIN.length - 1) return false;
  const meta = world.getMeta(x, y, z);
  if (meta & 1) return false; // waxed
  world.setBlockWithMeta(x, y, z, COPPER_CHAIN[stage + 1], 0, true, false);
  return true;
}

// ---------------------------------------------------------------------------
// 2. Trial Chambers — Trial Spawner Waves & Trial Vault Loot
// ---------------------------------------------------------------------------

export function getTrialSpawnerWave(ominous = false) {
  if (ominous) {
    return {
      mobs: ['breeze', 'breeze', 'vindicator', 'skeleton'],
      reward: [
        { id: ITEM.TRIAL_KEY, count: 2 },
        { id: ITEM.WIND_CHARGE, count: 8 },
        { id: ITEM.EMERALD, count: 4 },
      ],
    };
  }
  return {
    mobs: ['breeze', 'skeleton', 'zombie'],
    reward: [
      { id: ITEM.TRIAL_KEY, count: 1 },
      { id: ITEM.WIND_CHARGE, count: 4 },
      { id: ITEM.EMERALD, count: 2 },
    ],
  };
}

export function unlockTrialVault(world, x, y, z, rng = Math.random) {
  if (world.getBlock(x, y, z) !== BLOCK.VAULT) return null;
  const meta = world.getMeta(x, y, z);
  if (meta & 1) return { alreadyOpened: true, loot: [] };
  world.setMeta(x, y, z, meta | 1, true);
  world.markDirty?.(Math.floor(x / 16), Math.floor(z / 16));

  const loot = [
    { id: ITEM.WIND_CHARGE, count: 4 + Math.floor(rng() * 5) },
    { id: ITEM.EMERALD, count: 2 + Math.floor(rng() * 4) },
  ];
  const r = rng();
  if (r < 0.25) {
    loot.push({ id: ITEM.HEAVY_CORE, count: 1 });
  } else if (r < 0.50) {
    loot.push({ id: ITEM.TRIM_BOLT, count: 1 });
  } else if (r < 0.72) {
    loot.push({ id: ITEM.TRIM_FLOW, count: 1 });
  } else {
    loot.push({ id: ITEM.DIAMOND, count: 2 + Math.floor(rng() * 3) });
  }
  if (rng() < 0.45) loot.push({ id: ITEM.BREEZE_ROD, count: 2 });
  if (rng() < 0.35) loot.push({ id: ITEM.GOLDEN_APPLE, count: 1 });
  return { alreadyOpened: false, loot };
}

// ---------------------------------------------------------------------------
// 3. Village Raids (3-Wave Illager Invasion -> Hero of the Village)
// ---------------------------------------------------------------------------

export const RAID_WAVES = Object.freeze([
  ['pillager', 'pillager', 'pillager', 'vindicator'],
  ['pillager', 'pillager', 'vindicator', 'vindicator', 'pillager'],
  ['pillager', 'pillager', 'vindicator', 'vindicator', 'evoker'],
]);

export class RaidManager {
  constructor() {
    this.active = false;
    this.wave = 0;
    this.maxWaves = RAID_WAVES.length;
    this.remaining = 0;
    this.origin = { x: 0, z: 0 };
    this.cooldown = 0;
    this.victory = false;
  }

  start(x, z) {
    this.active = true;
    this.victory = false;
    this.wave = 1;
    this.origin = { x: Math.floor(x), z: Math.floor(z) };
    const spawns = RAID_WAVES[0].slice();
    this.remaining = spawns.length;
    this.cooldown = 0;
    return { wave: this.wave, maxWaves: this.maxWaves, spawns };
  }

  onRaiderKilled() {
    if (!this.active) return { status: 'inactive' };
    this.remaining = Math.max(0, this.remaining - 1);
    if (this.remaining > 0) {
      return { status: 'ongoing', wave: this.wave, remaining: this.remaining };
    }
    if (this.wave >= this.maxWaves) {
      this.active = false;
      this.victory = true;
      return {
        status: 'victory',
        rewards: [
          { id: ITEM.EMERALD, count: 12 },
          { id: ITEM.TOTEM_OF_UNDYING, count: 1 },
          { id: ITEM.TRIM_SILENCE, count: 1 },
        ],
      };
    }
    this.wave++;
    const spawns = RAID_WAVES[this.wave - 1].slice();
    this.remaining = spawns.length;
    return { status: 'next_wave', wave: this.wave, maxWaves: this.maxWaves, spawns };
  }

  stop() {
    this.active = false;
    this.remaining = 0;
  }

  getSummary() {
    return {
      active: this.active,
      wave: this.wave,
      maxWaves: this.maxWaves,
      remaining: this.remaining,
      victory: this.victory,
    };
  }
}

// ---------------------------------------------------------------------------
// 4. Armor Trims & Smithing Patterns (1.20–1.21)
// ---------------------------------------------------------------------------

export const TRIM_PATTERNS = Object.freeze({
  silence: { id: 'silence', name: 'Silence', item: ITEM.TRIM_SILENCE },
  bolt:    { id: 'bolt',    name: 'Bolt',    item: ITEM.TRIM_BOLT },
  flow:    { id: 'flow',    name: 'Flow',    item: ITEM.TRIM_FLOW },
});

export const TRIM_MATERIALS = Object.freeze({
  gold:      { id: 'gold',      name: 'Gold',      color: '#ffd83d', item: ITEM.GOLD_INGOT },
  diamond:   { id: 'diamond',   name: 'Diamond',   color: '#4cf0f5', item: ITEM.DIAMOND },
  emerald:   { id: 'emerald',   name: 'Emerald',   color: '#2be06a', item: ITEM.EMERALD },
  copper:    { id: 'copper',    name: 'Copper',    color: '#e07a4c', item: ITEM.COPPER_INGOT },
  redstone:  { id: 'redstone',  name: 'Redstone',  color: '#ff3428', item: ITEM.REDSTONE },
  amethyst:  { id: 'amethyst',  name: 'Amethyst',  color: '#c26cff', item: BLOCK.AMETHYST_BLOCK },
  netherite: { id: 'netherite', name: 'Netherite', color: '#4c4652', item: ITEM.NETHERITE_INGOT },
});

export function applyArmorTrim(armorSlot, patternKey, materialKey) {
  if (!armorSlot || !getArmorInfo(armorSlot.id)) return null;
  const pat = TRIM_PATTERNS[String(patternKey || '').toLowerCase()];
  const mat = TRIM_MATERIALS[String(materialKey || '').toLowerCase()];
  if (!pat || !mat) return null;
  return {
    ...armorSlot,
    trim: {
      pattern: pat.id,
      material: mat.id,
      color: mat.color,
      label: `${pat.name} (${mat.name})`,
    },
  };
}

// ---------------------------------------------------------------------------
// 5. Stonecutter 1-to-1 Instant Cuts
// ---------------------------------------------------------------------------

export const STONECUTTER_RECIPES = Object.freeze([
  { input: BLOCK.STONE,      output: BLOCK.STONE_BRICKS, count: 1 },
  { input: BLOCK.STONE,      output: BLOCK.STONE_SLAB,   count: 2 },
  { input: BLOCK.COBBLESTONE, output: BLOCK.COBBLE_SLAB, count: 2 },
  { input: BLOCK.TUFF,       output: BLOCK.TUFF_BRICKS,  count: 1 },
  { input: BLOCK.DEEPSLATE,  output: BLOCK.DEEPSLATE_BRICKS, count: 1 },
  { input: BLOCK.COPPER_BLOCK, output: BLOCK.CUT_COPPER, count: 4 },
  { input: BLOCK.COPPER_BLOCK, output: BLOCK.COPPER_GRATE, count: 4 },
  { input: BLOCK.SANDSTONE,  output: BLOCK.CHISELED_SANDSTONE, count: 1 },
  { input: BLOCK.END_STONE,  output: BLOCK.END_STONE_BRICKS, count: 1 },
]);

export function getStonecutterOutputs(inputId) {
  return STONECUTTER_RECIPES.filter((r) => r.input === inputId);
}

// ---------------------------------------------------------------------------
// 6. Creaking Gaze Freeze (Pale Garden 1.21.4) & Wind Charge Physics
// ---------------------------------------------------------------------------

export function isPlayerLookingAtMob(playerPos, lookDir, mobPos, maxDist = 28) {
  const dx = mobPos.x - playerPos.x;
  const dy = (mobPos.y + 1.4) - (playerPos.y + 1.6);
  const dz = mobPos.z - playerPos.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 0.01 || dist > maxDist) return false;
  const dot = (dx * lookDir.x + dy * lookDir.y + dz * lookDir.z) / dist;
  return dot > 0.72;
}

export function computeWindChargeImpulse(center, targetPos, isPlayer = false) {
  const dx = targetPos.x - center.x;
  const dy = (targetPos.y + 0.8) - center.y;
  const dz = targetPos.z - center.z;
  const dist = Math.hypot(dx, dy, dz);
  const radius = 4.2;
  if (dist > radius) return null;
  const falloff = Math.max(0.35, 1.0 - dist / radius);
  const nx = dist > 0.05 ? dx / dist : 0;
  const nz = dist > 0.05 ? dz / dist : 0;
  return {
    vx: nx * (isPlayer ? 7.5 : 10.5) * falloff,
    vy: (isPlayer ? 11.8 : 8.5) * falloff,
    vz: nz * (isPlayer ? 7.5 : 10.5) * falloff,
    falloff,
  };
}

export function getContainerFillSignal(slots) {
  if (!Array.isArray(slots) || slots.length === 0) return 0;
  let sum = 0;
  let nonEmpty = false;
  for (const s of slots) {
    if (!s || !s.id || !s.count) continue;
    nonEmpty = true;
    const def = getDef(s.id);
    const maxS = def?.stack || 64;
    sum += Math.min(1, s.count / maxS);
  }
  if (!nonEmpty) return 0;
  return Math.min(15, 1 + Math.floor((sum / slots.length) * 14));
}
