import { BLOCK, CHUNK_HEIGHT, GRAVITY, ITEM } from './constants.js';
import { getArmorInfo, getDef, getMaxStack, isSolid } from './blocks.js';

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

// ---------------------------------------------------------------------------
// 7. Hopper Item Transfer Engine (Vertical & Horizontal Container Chains)
// ---------------------------------------------------------------------------

const HOPPER_COOLDOWN = 0.4; // 8 game ticks = 2.5 items/sec
const HORIZ_DIRS = Object.freeze([
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
]);

export function isContainerBlock(id) {
  return id === BLOCK.CHEST || id === BLOCK.FURNACE || id === BLOCK.FURNACE_LIT || id === BLOCK.HOPPER;
}

function getContainerSlots(world, x, y, z) {
  const b = world.getBlock(x, y, z);
  if (b === BLOCK.CHEST) return { kind: 'chest', slots: world.getOrCreateChest(x, y, z) };
  if (b === BLOCK.HOPPER) return { kind: 'hopper', slots: world.getOrCreateHopper(x, y, z).slots };
  if (b === BLOCK.FURNACE || b === BLOCK.FURNACE_LIT) return { kind: 'furnace', furnace: world.getOrCreateFurnace(x, y, z) };
  return null;
}

function canAcceptItem(slots, itemId) {
  const maxS = getMaxStack(itemId);
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    if (!s) return true;
    if (s.id === itemId && s.count < maxS) return true;
  }
  return false;
}

function insertOneIntoSlots(slots, item) {
  const maxS = getMaxStack(item.id);
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    if (s && s.id === item.id && s.count < maxS && !s.enchants && !item.enchants && !s.trim && !item.trim) {
      s.count += 1;
      return true;
    }
  }
  for (let i = 0; i < slots.length; i++) {
    if (!slots[i]) {
      slots[i] = { ...item, count: 1 };
      return true;
    }
  }
  return false;
}

function extractOneFromContainer(world, x, y, z, destCheck = null) {
  const c = getContainerSlots(world, x, y, z);
  if (!c) return null;
  if (c.kind === 'furnace') {
    const out = c.furnace.output;
    if (!out || out.count <= 0) return null;
    if (destCheck && !destCheck(out.id)) return null;
    const item = { ...out, count: 1 };
    out.count -= 1;
    if (out.count <= 0) c.furnace.output = null;
    return item;
  }
  for (let i = 0; i < c.slots.length; i++) {
    const s = c.slots[i];
    if (!s || s.count <= 0) continue;
    if (destCheck && !destCheck(s.id)) continue;
    const item = { ...s, count: 1 };
    s.count -= 1;
    if (s.count <= 0) c.slots[i] = null;
    return item;
  }
  return null;
}

function insertOneIntoContainer(world, x, y, z, item) {
  const c = getContainerSlots(world, x, y, z);
  if (!c) return false;
  if (c.kind === 'furnace') {
    const f = c.furnace;
    const maxS = getMaxStack(item.id);
    if (!f.input) {
      f.input = { ...item, count: 1 };
      return true;
    }
    if (f.input.id === item.id && f.input.count < maxS) {
      f.input.count += 1;
      return true;
    }
    return false;
  }
  return insertOneIntoSlots(c.slots, item);
}

function containerHasAnyItem(world, x, y, z) {
  const c = getContainerSlots(world, x, y, z);
  if (!c) return false;
  if (c.kind === 'furnace') return Boolean(c.furnace.output && c.furnace.output.count > 0);
  return c.slots.some((s) => s && s.count > 0);
}

function isHopperRedstoneLocked(world, x, y, z) {
  if (world.getPower(x, y, z) > 0) return true;
  const offs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (const [dx, dy, dz] of offs) {
    const nb = world.getBlock(x + dx, y + dy, z + dz);
    if (nb === BLOCK.REDSTONE_TORCH) return true;
    if ((nb === BLOCK.LEVER || nb === BLOCK.STONE_BUTTON || nb === BLOCK.PRESSURE_PLATE) && (world.getMeta(x + dx, y + dy, z + dz) & 1)) {
      return true;
    }
  }
  return false;
}

function resolveHopperEndpoints(world, x, y, z, hopper = null) {
  const meta = world.getMeta(x, y, z) & 7;
  let pull = null;
  let push = null;

  // Explicit facing in meta: 1:+X, 2:-X, 3:+Z, 4:-Z, 0:down
  const facingPush =
    meta === 1 ? [x + 1, y, z]
      : meta === 2 ? [x - 1, y, z]
        : meta === 3 ? [x, y, z + 1]
          : meta === 4 ? [x, y, z - 1]
            : [x, y - 1, z];

  if (isContainerBlock(world.getBlock(facingPush[0], facingPush[1], facingPush[2]))) {
    push = facingPush;
  }
  if (isContainerBlock(world.getBlock(x, y + 1, z))) {
    pull = [x, y + 1, z];
  }

  // Horizontal chain fallback: if placed between two containers on the same Y level
  if (!pull || !push) {
    const horiz = [];
    for (const [dx, dz] of HORIZ_DIRS) {
      const nx = x + dx;
      const nz = z + dz;
      if (isContainerBlock(world.getBlock(nx, y, nz))) {
        horiz.push([nx, y, nz]);
      }
    }
    // Preserve established flow direction so items never ping-pong between two chests
    if (!pull && hopper?.flowPull && isContainerBlock(world.getBlock(hopper.flowPull[0], hopper.flowPull[1], hopper.flowPull[2]))) {
      const fp = hopper.flowPull;
      if (!push || fp[0] !== push[0] || fp[1] !== push[1] || fp[2] !== push[2]) {
        pull = fp;
      }
    }
    if (!push && hopper?.flowPush && isContainerBlock(world.getBlock(hopper.flowPush[0], hopper.flowPush[1], hopper.flowPush[2]))) {
      const fd = hopper.flowPush;
      if (!pull || fd[0] !== pull[0] || fd[1] !== pull[1] || fd[2] !== pull[2]) {
        push = fd;
      }
    }
    if (!pull) {
      const withItems = horiz.find(
        ([nx, ny, nz]) => (!push || nx !== push[0] || ny !== push[1] || nz !== push[2]) && containerHasAnyItem(world, nx, ny, nz)
      );
      if (withItems) pull = withItems;
      else if (horiz.length > 0) {
        pull = horiz.find(([nx, ny, nz]) => !push || nx !== push[0] || ny !== push[1] || nz !== push[2]) || null;
      }
    }
    if (!push && horiz.length > 0) {
      if (pull && pull[1] === y) {
        const ox = x + (x - pull[0]);
        const oz = z + (z - pull[2]);
        if (isContainerBlock(world.getBlock(ox, y, oz))) {
          push = [ox, y, oz];
        }
      }
      if (!push) {
        push = horiz.find(([nx, ny, nz]) => !pull || nx !== pull[0] || ny !== pull[1] || nz !== pull[2]) || null;
      }
    }
    if (hopper) {
      if (pull) hopper.flowPull = pull;
      if (push) hopper.flowPush = push;
    }
  }

  return { pull, push };
}

/**
 * Step all registered hoppers in the world (2.5 items/sec = 0.4s cooldown).
 * Returns total number of item moves performed this tick.
 */
export function tickHoppers(world, dt) {
  if (!world.hoppers || world.hoppers.size === 0) return 0;
  let movedTotal = 0;
  for (const h of world.hoppers.values()) {
    if (world.getBlock(h.x, h.y, h.z) !== BLOCK.HOPPER) continue;
    if (isHopperRedstoneLocked(world, h.x, h.y, h.z)) continue;
    h.cooldown = (h.cooldown || 0) - dt;
    while (h.cooldown <= 0) {
      h.cooldown += HOPPER_COOLDOWN;
      const { pull, push } = resolveHopperEndpoints(world, h.x, h.y, h.z, h);
      let didMove = false;

      // 1. Push from hopper internal buffer to destination container
      if (push) {
        for (let i = 0; i < h.slots.length; i++) {
          const s = h.slots[i];
          if (!s || s.count <= 0) continue;
          if (insertOneIntoContainer(world, push[0], push[1], push[2], s)) {
            s.count -= 1;
            if (s.count <= 0) h.slots[i] = null;
            movedTotal++;
            didMove = true;
            break;
          }
        }
      }

      // 2. Pull from source container into hopper internal buffer
      if (pull) {
        const pulled = extractOneFromContainer(world, pull[0], pull[1], pull[2], (id) => canAcceptItem(h.slots, id));
        if (pulled && insertOneIntoSlots(h.slots, pulled)) {
          movedTotal++;
          didMove = true;
        }
      }

      if (!didMove) {
        h.cooldown = HOPPER_COOLDOWN;
        break;
      }
    }
  }
  return movedTotal;
}

// ---------------------------------------------------------------------------
// 8. Trial Spawner State Machine (Active Wave -> Reward on Clear -> Cooldown)
// ---------------------------------------------------------------------------

export const TRIAL_SPAWNER_COOLDOWN_MS = 300_000; // 5 minutes

export class TrialSpawnerManager {
  constructor(cooldownMs = TRIAL_SPAWNER_COOLDOWN_MS) {
    this.cooldownMs = cooldownMs;
    this.spawners = new Map(); // "x,y,z" -> { x, y, z, state, remaining, pendingRewards, cooldownUntil, ominous }
  }

  static key(x, y, z) {
    return `${x},${y},${z}`;
  }

  getState(x, y, z, nowMs = Date.now()) {
    const k = TrialSpawnerManager.key(x, y, z);
    const s = this.spawners.get(k);
    if (!s) return { state: 'idle', remaining: 0, cooldownLeftSec: 0 };
    if (s.state === 'cooldown' && nowMs >= s.cooldownUntil) {
      s.state = 'idle';
      s.cooldownUntil = 0;
    }
    return {
      state: s.state,
      remaining: s.remaining,
      cooldownLeftSec: s.state === 'cooldown' ? Math.max(0, Math.ceil((s.cooldownUntil - nowMs) / 1000)) : 0,
    };
  }

  activate(x, y, z, ominous = false, nowMs = Date.now()) {
    const k = TrialSpawnerManager.key(x, y, z);
    const cur = this.getState(x, y, z, nowMs);
    if (cur.state === 'active') {
      return { status: 'already_active', spawnerKey: k, remaining: cur.remaining };
    }
    if (cur.state === 'cooldown') {
      return { status: 'cooldown', spawnerKey: k, cooldownLeftSec: cur.cooldownLeftSec };
    }
    const wave = getTrialSpawnerWave(ominous);
    this.spawners.set(k, {
      x,
      y,
      z,
      state: 'active',
      ominous: Boolean(ominous),
      remaining: wave.mobs.length,
      pendingRewards: wave.reward.map((r) => ({ ...r })),
      cooldownUntil: 0,
    });
    return {
      status: 'started',
      spawnerKey: k,
      ominous: Boolean(ominous),
      mobs: wave.mobs.slice(),
      remaining: wave.mobs.length,
    };
  }

  onMobKilled(spawnerKey, nowMs = Date.now()) {
    const s = this.spawners.get(spawnerKey);
    if (!s || s.state !== 'active') return { status: 'inactive' };
    s.remaining = Math.max(0, s.remaining - 1);
    if (s.remaining > 0) {
      return { status: 'ongoing', spawnerKey, remaining: s.remaining };
    }
    const rewards = s.pendingRewards.map((r) => ({ ...r }));
    s.pendingRewards = [];
    s.state = 'cooldown';
    s.cooldownUntil = nowMs + this.cooldownMs;
    return {
      status: 'completed',
      spawnerKey,
      x: s.x,
      y: s.y,
      z: s.z,
      rewards,
      cooldownSec: Math.ceil(this.cooldownMs / 1000),
    };
  }

  exportState(nowMs = Date.now()) {
    const out = [];
    for (const [k, s] of this.spawners.entries()) {
      if (s.state === 'cooldown' && s.cooldownUntil > nowMs) {
        out.push([
          k,
          {
            x: s.x,
            y: s.y,
            z: s.z,
            state: 'cooldown',
            ominous: Boolean(s.ominous),
            cooldownUntil: s.cooldownUntil,
          },
        ]);
      }
    }
    return out;
  }

  importState(entries, nowMs = Date.now()) {
    this.spawners.clear();
    if (!Array.isArray(entries)) return;
    for (const item of entries) {
      if (!Array.isArray(item) || item.length !== 2) continue;
      const [k, s] = item;
      if (!s || typeof s !== 'object') continue;
      if (s.state === 'cooldown' && Number.isFinite(s.cooldownUntil) && s.cooldownUntil > nowMs) {
        this.spawners.set(String(k), {
          x: Number(s.x) || 0,
          y: Number(s.y) || 0,
          z: Number(s.z) || 0,
          state: 'cooldown',
          ominous: Boolean(s.ominous),
          remaining: 0,
          pendingRewards: [],
          cooldownUntil: Number(s.cooldownUntil),
        });
      }
    }
  }

  clear() {
    this.spawners.clear();
  }
}

// ---------------------------------------------------------------------------
// 9. Mountable & Steerable Horse Physics (Gallop, 1-Block Step-Up, High Jump)
// ---------------------------------------------------------------------------

export function stepHorseMount(horse, player, input, world, dt) {
  if (!horse || !player || !world) return { jumped: false, moved: false };
  const clampedDt = Math.min(0.05, Math.max(0.001, dt));
  const speed = 9.5;
  const forward = Number(input?.forward) || 0;
  const strafe = Number(input?.strafe) || 0;

  // Align horse facing with rider's look direction
  const yaw = Number(player.yaw) || 0;
  horse.yaw = yaw;

  // Forward (-sin(yaw), -cos(yaw)), Right (cos(yaw), -sin(yaw))
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);

  let moveX = fx * forward + rx * strafe * 0.65;
  let moveZ = fz * forward + rz * strafe * 0.65;
  const mag = Math.hypot(moveX, moveZ);
  if (mag > 1) {
    moveX /= mag;
    moveZ /= mag;
  }

  const targetVx = moveX * speed;
  const targetVz = moveZ * speed;
  const accel = horse.onGround ? 12 : 4.5;
  horse.vel.x += (targetVx - horse.vel.x) * Math.min(1, clampedDt * accel);
  horse.vel.z += (targetVz - horse.vel.z) * Math.min(1, clampedDt * accel);

  let jumped = false;
  if (input?.jump && horse.onGround) {
    horse.vel.y = 12.2;
    horse.onGround = false;
    jumped = true;
  }

  horse.vel.y = Math.max(-32, (horse.vel.y || 0) - GRAVITY * clampedDt);

  const solidAt = (x, y, z) => isSolid(world.getBlock(Math.floor(x), Math.floor(y), Math.floor(z)));
  const blockedHoriz = (nx, ny, nz) =>
    solidAt(nx, ny + 0.2, nz) || solidAt(nx, ny + 1.1, nz) || solidAt(nx, ny + 1.9, nz);

  // Horizontal X with 1-block horse step-up
  const nextX = horse.pos.x + horse.vel.x * clampedDt;
  if (!blockedHoriz(nextX, horse.pos.y, horse.pos.z)) {
    horse.pos.x = nextX;
  } else if (horse.onGround && !blockedHoriz(nextX, horse.pos.y + 1.05, horse.pos.z)) {
    horse.pos.x = nextX;
    horse.pos.y = Math.floor(horse.pos.y) + 1.01;
  } else {
    horse.vel.x = 0;
  }

  // Horizontal Z with 1-block horse step-up
  const nextZ = horse.pos.z + horse.vel.z * clampedDt;
  if (!blockedHoriz(horse.pos.x, horse.pos.y, nextZ)) {
    horse.pos.z = nextZ;
  } else if (horse.onGround && !blockedHoriz(horse.pos.x, horse.pos.y + 1.05, nextZ)) {
    horse.pos.z = nextZ;
    horse.pos.y = Math.floor(horse.pos.y) + 1.01;
  } else {
    horse.vel.z = 0;
  }

  // Vertical motion + ground/ceiling snap
  const nextY = horse.pos.y + horse.vel.y * clampedDt;
  if (horse.vel.y <= 0) {
    const footY = Math.floor(nextY);
    if (solidAt(horse.pos.x, footY, horse.pos.z)) {
      horse.pos.y = footY + 1;
      horse.vel.y = 0;
      horse.onGround = true;
    } else {
      horse.pos.y = Math.max(1, nextY);
      horse.onGround = false;
    }
  } else {
    if (solidAt(horse.pos.x, nextY + 2.1, horse.pos.z)) {
      horse.vel.y = 0;
    } else {
      horse.pos.y = Math.min(CHUNK_HEIGHT - 3, nextY);
      horse.onGround = false;
    }
  }

  // Sync horse visual mesh & rider position on saddle
  if (horse.group) {
    horse.group.position.set(horse.pos.x, horse.pos.y, horse.pos.z);
    horse.group.rotation.y = horse.yaw + Math.PI;
  }
  const horizSpeed = Math.hypot(horse.vel.x, horse.vel.z);
  horse.walkPhase = (horse.walkPhase || 0) + horizSpeed * clampedDt * 2.2;

  player.pos.x = horse.pos.x;
  player.pos.y = horse.pos.y + 1.15;
  player.pos.z = horse.pos.z;
  player.vel.x = horse.vel.x;
  player.vel.y = 0;
  player.vel.z = horse.vel.z;
  player.onGround = horse.onGround;
  player.fallStartY = null;

  return { jumped, moved: horizSpeed > 0.25, speed: horizSpeed };
}

// ---------------------------------------------------------------------------
// 10. Creaking Heart Mechanic (Pale Garden Invulnerability & Heart Link)
// ---------------------------------------------------------------------------

export class CreakingHeartManager {
  constructor() {
    this.mobToHeart = new Map(); // mobId -> { x, y, z, key }
    this.heartToMobs = new Map(); // "x,y,z" -> Set<mobId>
  }

  static key(x, y, z) {
    return `${x},${y},${z}`;
  }

  registerHeart(world, mobId, hx, hy, hz) {
    if (world.getBlock(hx, hy, hz) !== BLOCK.PALE_OAK_LOG) {
      world.setBlockWithMeta(hx, hy, hz, BLOCK.PALE_OAK_LOG, 1, true, false);
    } else {
      world.setMeta(hx, hy, hz, world.getMeta(hx, hy, hz) | 1, true);
    }
    const key = CreakingHeartManager.key(hx, hy, hz);
    this.mobToHeart.set(mobId, { x: hx, y: hy, z: hz, key });
    let set = this.heartToMobs.get(key);
    if (!set) {
      set = new Set();
      this.heartToMobs.set(key, set);
    }
    set.add(mobId);
    return { x: hx, y: hy, z: hz, key };
  }

  linkNearestHeart(world, mobId, mx, my, mz, radius = 12) {
    const cx = Math.floor(mx);
    const cy = Math.floor(my);
    const cz = Math.floor(mz);
    let best = null;
    let bestD2 = Infinity;
    for (let dy = -3; dy <= 5; dy++) {
      const y = cy + dy;
      if (y < 2 || y >= CHUNK_HEIGHT - 2) continue;
      for (let dz = -radius; dz <= radius; dz++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const x = cx + dx;
          const z = cz + dz;
          if (world.getBlock(x, y, z) === BLOCK.PALE_OAK_LOG) {
            const d2 = dx * dx + dy * dy + dz * dz;
            if (d2 < bestD2) {
              bestD2 = d2;
              best = { x, y, z };
            }
          }
        }
      }
    }
    if (!best) return null;
    return this.registerHeart(world, mobId, best.x, best.y, best.z);
  }

  isCreakingProtected(world, mobId) {
    const link = this.mobToHeart.get(mobId);
    if (!link) return { protected: false, heart: null };
    const alive =
      world.getBlock(link.x, link.y, link.z) === BLOCK.PALE_OAK_LOG &&
      Boolean(world.getMeta(link.x, link.y, link.z) & 1);
    if (!alive) {
      this.unlinkMob(mobId);
      return { protected: false, heart: null };
    }
    return { protected: true, heart: { x: link.x, y: link.y, z: link.z } };
  }

  onHeartBroken(x, y, z) {
    const key = CreakingHeartManager.key(x, y, z);
    const set = this.heartToMobs.get(key);
    if (!set) return [];
    const killedIds = Array.from(set);
    for (const id of killedIds) this.mobToHeart.delete(id);
    this.heartToMobs.delete(key);
    return killedIds;
  }

  unlinkMob(mobId) {
    const link = this.mobToHeart.get(mobId);
    if (!link) return;
    this.mobToHeart.delete(mobId);
    const set = this.heartToMobs.get(link.key);
    if (set) {
      set.delete(mobId);
      if (set.size === 0) this.heartToMobs.delete(link.key);
    }
  }

  clear() {
    this.mobToHeart.clear();
    this.heartToMobs.clear();
  }
}
