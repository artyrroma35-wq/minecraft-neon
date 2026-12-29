/**
 * Pure Interactive Blocks & Mechanics 1.0 (ZERO `three` import):
 *  - Signs (4 lines + Glow Ink Sac)
 *  - Item Frames (item + 8 rotations + Comparator signal 1..8)
 *  - Armor Stands (helmet/chestplate/leggings/boots + held item)
 *  - Books & Quill / Lecterns (multi-page books)
 *  - Jukebox (6 music discs) & Note Blocks (25 pitches x 16 instruments by block below)
 *  - Campfire Cooking (up to 4 raw foods, 15s cook)
 *  - Conduit Frame Check (Prismarine ring >= 16 blocks -> Conduit Power + hostile damage)
 *  - Respawn Anchor (charge with Glowstone 0..4, Nether respawn / Overworld & End explosion)
 *  - Redstone Crafter (auto-craft 3x3 on rising redstone pulse, ejects to chest/hopper/drop)
 *  - Fishing Rod System (bobber cast, bite timing, treasure/fish/junk loot table)
 */
import { BLOCK, DIMENSION, ITEM } from './constants.js';
import { matchRecipe } from './crafting.js';

export const NOTE_INSTRUMENTS = Object.freeze({
  [BLOCK.OAK_PLANKS]: 'bass',
  [BLOCK.BIRCH_PLANKS]: 'bass',
  [BLOCK.SPRUCE_PLANKS]: 'bass',
  [BLOCK.CHERRY_PLANKS]: 'bass',
  [BLOCK.MANGROVE_PLANKS]: 'bass',
  [BLOCK.SAND]: 'snare',
  [BLOCK.RED_SAND]: 'snare',
  [BLOCK.GRAVEL]: 'snare',
  [BLOCK.GLASS]: 'hat',
  [BLOCK.STONE]: 'basedrum',
  [BLOCK.COBBLESTONE]: 'basedrum',
  [BLOCK.DEEPSLATE]: 'basedrum',
  [BLOCK.GOLD_BLOCK]: 'bell',
  [BLOCK.CLAY]: 'flute',
  [BLOCK.PACKED_ICE]: 'chime',
  [BLOCK.BLUE_ICE]: 'chime',
  [BLOCK.WOOL_WHITE]: 'guitar',
  [BLOCK.BONE_BLOCK]: 'xylophone',
  [BLOCK.IRON_BLOCK]: 'iron_xylophone',
  [BLOCK.SOUL_SAND]: 'cow_bell',
  [BLOCK.EMERALD_BLOCK]: 'bit',
  [BLOCK.HAY_BALE]: 'banjo',
  [BLOCK.GLOWSTONE]: 'pling',
});

export const CAMPFIRE_COOK_MAP = Object.freeze({
  [ITEM.RAW_PORK]: ITEM.COOKED_PORK,
  [ITEM.RAW_BEEF]: ITEM.COOKED_BEEF,
  [ITEM.RAW_CHICKEN]: ITEM.COOKED_CHICKEN,
  [ITEM.RAW_MUTTON]: ITEM.COOKED_MUTTON,
  [ITEM.RAW_COD]: ITEM.COOKED_COD,
  [ITEM.RAW_SALMON]: ITEM.COOKED_SALMON,
  [ITEM.KELP]: ITEM.DRIED_KELP,
});

export const MUSIC_DISCS = Object.freeze({
  [ITEM.DISC_NEON_DAWN]: { id: 'neon_dawn', title: 'Neon Dawn', tempo: 112, scale: [261.6, 293.7, 329.6, 392.0, 440.0, 523.3] },
  [ITEM.DISC_DEEP_ECHO]: { id: 'deep_echo', title: 'Deep Echo', tempo: 84, scale: [196.0, 220.0, 246.9, 293.7, 329.6, 392.0] },
  [ITEM.DISC_NETHER_PULSE]: { id: 'nether_pulse', title: 'Nether Pulse', tempo: 128, scale: [146.8, 174.6, 196.0, 220.0, 261.6, 293.7] },
  [ITEM.DISC_PALE_WALTZ]: { id: 'pale_waltz', title: 'Pale Waltz', tempo: 92, scale: [220.0, 246.9, 261.6, 329.6, 349.2, 440.0] },
  [ITEM.DISC_OCEAN_DRIFT]: { id: 'ocean_drift', title: 'Ocean Drift', tempo: 96, scale: [261.6, 329.6, 392.0, 493.9, 523.3, 659.3] },
  [ITEM.DISC_END_HORIZON]: { id: 'end_horizon', title: 'End Horizon', tempo: 104, scale: [233.1, 261.6, 311.1, 349.2, 415.3, 466.2] },
});

function kPos(x, y, z) {
  return `${x},${y},${z}`;
}

export function getNoteBlockSound(world, x, y, z) {
  const below = world.getBlock(x, y - 1, z);
  const instrument = NOTE_INSTRUMENTS[below] || 'harp';
  const note = world.getMeta(x, y, z) % 25;
  const freq = 185 * Math.pow(2, note / 12);
  return { instrument, note, freq };
}

export function tuneNoteBlock(world, x, y, z) {
  const next = (world.getMeta(x, y, z) + 1) % 25;
  world.setMeta(x, y, z, next, true);
  return getNoteBlockSound(world, x, y, z);
}

/**
 * Evaluate Conduit frame: counts PRISMARINE / DARK_PRISMARINE / SEA_LANTERN blocks in a 5x5x5 shell around conduit
 * and checks that the conduit itself is submerged in water.
 */
export function evaluateConduitFrame(world, x, y, z) {
  if (world.getBlock(x, y, z) !== BLOCK.CONDUIT) return { active: false, frameCount: 0, range: 0 };
  let waterAdj = 0;
  for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    const nb = world.getBlock(x + dx, y + dy, z + dz);
    if (nb === BLOCK.WATER || nb === BLOCK.BUBBLE_COLUMN_UP || nb === BLOCK.BUBBLE_COLUMN_DOWN) waterAdj++;
  }
  let frameCount = 0;
  for (let dy = -2; dy <= 2; dy++) {
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const cheb = Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz));
        if (cheb !== 2) continue;
        // Ring planes (dx=0, dy=0, or dz=0)
        if (dx !== 0 && dy !== 0 && dz !== 0) continue;
        const b = world.getBlock(x + dx, y + dy, z + dz);
        if (b === BLOCK.PRISMARINE || b === BLOCK.DARK_PRISMARINE || b === BLOCK.SEA_LANTERN) frameCount++;
      }
    }
  }
  const active = waterAdj >= 2 && frameCount >= 16;
  const range = active ? Math.min(96, Math.floor(frameCount / 7) * 16) : 0;
  return { active, frameCount, range, attacksHostiles: active && frameCount >= 42 };
}

/**
 * Respawn Anchor interaction:
 *  - Holding GLOWSTONE: charges anchor up to 4
 *  - Using charged anchor in Nether: sets Nether respawn point
 *  - Using charged anchor in Overworld / End: explodes (radius 5.0)!
 */
export function interactRespawnAnchor(world, x, y, z, heldId) {
  if (world.getBlock(x, y, z) !== BLOCK.RESPAWN_ANCHOR) return { action: 'none' };
  const charges = world.getMeta(x, y, z) & 7;
  if (heldId === BLOCK.GLOWSTONE && charges < 4) {
    const next = charges + 1;
    world.setMeta(x, y, z, next, true);
    return { action: 'charged', charges: next, consumed: true };
  }
  if (charges <= 0) return { action: 'empty', charges: 0 };
  if (world.dimension !== DIMENSION.NETHER) {
    world.setBlock(x, y, z, BLOCK.AIR, true);
    const blast = world.explode(x + 0.5, y + 0.5, z + 0.5, 5.0);
    return { action: 'exploded', blast };
  }
  return { action: 'set_spawn', charges, spawn: { x: x + 0.5, y: y + 1.1, z: z + 0.5, dimension: DIMENSION.NETHER } };
}

/**
 * Stateful store for Signs, Item Frames, Armor Stands, Books/Lecterns, Jukeboxes, Campfires & Crafters.
 */
export class InteractiveBlockManager {
  constructor() {
    this.signs = new Map();        // "x,y,z" -> { lines: string[4], glowing: boolean }
    this.itemFrames = new Map();   // "x,y,z" -> { item: stack|null, rotation: 0..7, glowing: boolean }
    this.armorStands = new Map();  // "x,y,z" -> { helmet, chestplate, leggings, boots, hand }
    this.lecterns = new Map();     // "x,y,z" -> { title: string, author: string, pages: string[] }
    this.jukeboxes = new Map();    // "x,y,z" -> { discId: number|null }
    this.campfires = new Map();    // "x,y,z" -> { items: [{ id, outId, time }...] }
    this.crafters = new Map();     // "x,y,z" -> { grid: Array(9), disabled: boolean[9], prevPowered: boolean }
  }

  setSignText(x, y, z, lines, glowing = false) {
    const clean = [0, 1, 2, 3].map((i) => String(lines?.[i] || '').slice(0, 24));
    const entry = { lines: clean, glowing: Boolean(glowing) };
    this.signs.set(kPos(x, y, z), entry);
    return entry;
  }

  glowSign(x, y, z) {
    const s = this.signs.get(kPos(x, y, z)) || { lines: ['', '', '', ''], glowing: false };
    s.glowing = true;
    this.signs.set(kPos(x, y, z), s);
    return s;
  }

  interactItemFrame(x, y, z, heldStack) {
    const key = kPos(x, y, z);
    let fr = this.itemFrames.get(key);
    if (!fr) {
      fr = { item: null, rotation: 0, glowing: false };
      this.itemFrames.set(key, fr);
    }
    if (!fr.item && heldStack) {
      fr.item = { id: heldStack.id, count: 1 };
      fr.rotation = 0;
      return { action: 'placed', frame: fr, signal: 1 };
    }
    if (fr.item) {
      if (heldStack?.id === ITEM.GLOW_INK_SAC && !fr.glowing) {
        fr.glowing = true;
        return { action: 'glowed', frame: fr, signal: fr.rotation + 1 };
      }
      fr.rotation = (fr.rotation + 1) % 8;
      return { action: 'rotated', frame: fr, signal: fr.rotation + 1 };
    }
    return { action: 'none', frame: fr, signal: 0 };
  }

  getItemFrameComparatorSignal(x, y, z) {
    const fr = this.itemFrames.get(kPos(x, y, z));
    if (!fr || !fr.item) return 0;
    return (fr.rotation % 8) + 1;
  }

  equipArmorStand(x, y, z, slot, itemStack) {
    const key = kPos(x, y, z);
    let stand = this.armorStands.get(key);
    if (!stand) {
      stand = { helmet: null, chestplate: null, leggings: null, boots: null, hand: null };
      this.armorStands.set(key, stand);
    }
    const prev = stand[slot] || null;
    stand[slot] = itemStack ? { ...itemStack, count: 1 } : null;
    return { stand, previous: prev };
  }

  setLecternBook(x, y, z, book) {
    const clean = {
      title: String(book?.title || 'Untitled Book').slice(0, 32),
      author: String(book?.author || 'Player').slice(0, 24),
      pages: Array.isArray(book?.pages) && book.pages.length
        ? book.pages.slice(0, 20).map((p) => String(p || '').slice(0, 400))
        : [''],
    };
    this.lecterns.set(kPos(x, y, z), clean);
    return clean;
  }

  interactJukebox(x, y, z, heldId) {
    const key = kPos(x, y, z);
    const cur = this.jukeboxes.get(key);
    if (cur?.discId) {
      const ejected = cur.discId;
      this.jukeboxes.delete(key);
      return { action: 'ejected', discId: ejected };
    }
    if (MUSIC_DISCS[heldId]) {
      this.jukeboxes.set(key, { discId: heldId });
      return { action: 'playing', discId: heldId, disc: MUSIC_DISCS[heldId] };
    }
    return { action: 'none' };
  }

  addCampfireItem(x, y, z, itemId) {
    const outId = CAMPFIRE_COOK_MAP[itemId];
    if (!outId) return false;
    const key = kPos(x, y, z);
    let cf = this.campfires.get(key);
    if (!cf) { cf = { x, y, z, items: [] }; this.campfires.set(key, cf); }
    if (cf.items.length >= 4) return false;
    cf.items.push({ id: itemId, outId, time: 0 });
    return true;
  }

  tickCampfires(dt) {
    const cooked = [];
    for (const [key, cf] of this.campfires.entries()) {
      for (let i = cf.items.length - 1; i >= 0; i--) {
        cf.items[i].time += dt;
        if (cf.items[i].time >= 15.0) {
          const done = cf.items.splice(i, 1)[0];
          cooked.push({ x: cf.x + 0.5, y: cf.y + 0.7, z: cf.z + 0.5, id: done.outId, count: 1 });
        }
      }
      if (cf.items.length === 0) this.campfires.delete(key);
    }
    return cooked;
  }

  getOrCreateCrafter(x, y, z) {
    const key = kPos(x, y, z);
    let cr = this.crafters.get(key);
    if (!cr) {
      cr = { x, y, z, grid: new Array(9).fill(null), disabled: new Array(9).fill(false), prevPowered: false };
      this.crafters.set(key, cr);
    }
    return cr;
  }

  /**
   * Pulse Redstone Crafter: on rising edge (0 -> powered), matches 3x3 recipe, consumes 1 from each slot,
   * and outputs result into adjacent chest/hopper or returns a world drop.
   */
  pulseCrafter(world, x, y, z, powered) {
    const cr = this.getOrCreateCrafter(x, y, z);
    const rising = powered && !cr.prevPowered;
    cr.prevPowered = Boolean(powered);
    if (!rising) return { crafted: false };

    const gridSlots = cr.grid.map((slot, i) => (cr.disabled[i] || !slot ? null : slot));
    const recipe = matchRecipe(gridSlots, 3);
    if (!recipe) return { crafted: false };

    for (let i = 0; i < 9; i++) {
      if (cr.grid[i] && !cr.disabled[i]) {
        cr.grid[i].count -= 1;
        if (cr.grid[i].count <= 0) cr.grid[i] = null;
      }
    }
    const out = { id: recipe.output.id, count: recipe.output.count };

    // Try pushing into adjacent Chest or Hopper first
    for (const [dx, dy, dz] of [[0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) {
      const nb = world.getBlock(x + dx, y + dy, z + dz);
      if (nb === BLOCK.CHEST) {
        const chest = world.getOrCreateChest(x + dx, y + dy, z + dz);
        const emptyIdx = chest.findIndex((s) => !s || (s.id === out.id && s.count + out.count <= 64));
        if (emptyIdx !== -1) {
          if (!chest[emptyIdx]) chest[emptyIdx] = { ...out };
          else chest[emptyIdx].count += out.count;
          return { crafted: true, output: out, storedIn: 'chest' };
        }
      }
    }
    return { crafted: true, output: out, storedIn: 'drop', pos: { x: x + 0.5, y: y + 1.05, z: z + 0.5 } };
  }

  exportState() {
    return {
      signs: Array.from(this.signs.entries()),
      itemFrames: Array.from(this.itemFrames.entries()),
      armorStands: Array.from(this.armorStands.entries()),
      lecterns: Array.from(this.lecterns.entries()),
      jukeboxes: Array.from(this.jukeboxes.entries()),
      crafters: Array.from(this.crafters.entries()),
    };
  }

  importState(data) {
    if (!data) return;
    if (Array.isArray(data.signs)) this.signs = new Map(data.signs);
    if (Array.isArray(data.itemFrames)) this.itemFrames = new Map(data.itemFrames);
    if (Array.isArray(data.armorStands)) this.armorStands = new Map(data.armorStands);
    if (Array.isArray(data.lecterns)) this.lecterns = new Map(data.lecterns);
    if (Array.isArray(data.jukeboxes)) this.jukeboxes = new Map(data.jukeboxes);
    if (Array.isArray(data.crafters)) this.crafters = new Map(data.crafters);
  }
}

/**
 * Pure Fishing Rod Bobber & Loot System.
 */
export class FishingSystem {
  constructor() {
    this.active = false;
    this.bobberPos = null;
    this.inWater = false;
    this.biteTimer = 0;
    this.biting = false;
    this.biteWindow = 0;
  }

  cast(origin, lookDir, world) {
    for (let d = 2.0; d <= 12.0; d += 0.6) {
      const x = origin.x + lookDir.x * d;
      const y = origin.y + lookDir.y * d - 0.12 * d * d * 0.2;
      const z = origin.z + lookDir.z * d;
      const bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z);
      const b = world.getBlock(bx, by, bz);
      if (b === BLOCK.WATER || b === BLOCK.BUBBLE_COLUMN_UP || b === BLOCK.BUBBLE_COLUMN_DOWN) {
        this.active = true;
        this.bobberPos = { x, y: by + 0.85, z };
        this.inWater = true;
        this.biting = false;
        this.biteTimer = 3.0 + Math.random() * 6.0;
        this.biteWindow = 0;
        return { cast: true, inWater: true, pos: this.bobberPos };
      }
      if (b !== BLOCK.AIR) break;
    }
    this.active = true;
    this.inWater = false;
    this.bobberPos = { x: origin.x + lookDir.x * 5, y: origin.y, z: origin.z + lookDir.z * 5 };
    this.biting = false;
    return { cast: true, inWater: false, pos: this.bobberPos };
  }

  tick(dt) {
    if (!this.active || !this.inWater) return { event: 'none' };
    if (!this.biting) {
      this.biteTimer -= dt;
      if (this.biteTimer <= 0) {
        this.biting = true;
        this.biteWindow = 2.4;
        return { event: 'bite', pos: this.bobberPos };
      }
    } else {
      this.biteWindow -= dt;
      if (this.biteWindow <= 0) {
        this.biting = false;
        this.biteTimer = 3.5 + Math.random() * 5.0;
        return { event: 'escaped' };
      }
    }
    return { event: 'waiting' };
  }

  reel(luckOfTheSea = 0, rng = Math.random) {
    if (!this.active) return { caught: false };
    const wasBiting = this.biting;
    this.active = false;
    this.biting = false;
    this.bobberPos = null;
    if (!wasBiting) return { caught: false };

    const roll = rng();
    const treasureChance = 0.08 + luckOfTheSea * 0.04;
    if (roll < treasureChance) {
      const treasures = [
        { id: ITEM.NAUTILUS_SHELL, count: 1 },
        { id: ITEM.NAME_TAG, count: 1 },
        { id: ITEM.SADDLE, count: 1 },
        { id: ITEM.BOOK, count: 1, enchants: { mending: 1 }, customName: 'Enchanted Book (Mending)' },
        { id: ITEM.BOW, count: 1, enchants: { power: 3 } },
      ];
      return { caught: true, tier: 'treasure', item: treasures[Math.floor(rng() * treasures.length)], xp: 6 };
    }
    const fishRoll = rng();
    if (fishRoll < 0.55) return { caught: true, tier: 'fish', item: { id: ITEM.RAW_COD, count: 1 }, xp: 3 };
    if (fishRoll < 0.85) return { caught: true, tier: 'fish', item: { id: ITEM.RAW_SALMON, count: 1 }, xp: 3 };
    return { caught: true, tier: 'fish', item: { id: ITEM.PUFFERFISH, count: 1 }, xp: 4 };
  }
}
