/**
 * Pure Villager Professions, Trading Leveling, Wandering Trader & Pillager Raids (ZERO `three` import).
 * Villager Professions, Trading Economy & Village Raid Manager.
 */
import { BLOCK, ITEM } from './constants.js';

export const WORKSTATION_TO_PROFESSION = Object.freeze({
  [BLOCK.LECTERN]: 'librarian',
  [BLOCK.COMPOSTER]: 'farmer',
  [BLOCK.BLAST_FURNACE]: 'armorer',
  [BLOCK.FLETCHING_TABLE]: 'fletcher',
  [BLOCK.BREWING_STAND]: 'cleric',
  [BLOCK.SMOKER]: 'butcher',
});

export const VILLAGER_LEVEL_XP = Object.freeze([0, 10, 70, 150, 250]); // Novice..Master
export const VILLAGER_LEVEL_NAMES = Object.freeze(['Novice', 'Apprentice', 'Journeyman', 'Expert', 'Master']);

const TRADE_POOLS = {
  librarian: [
    // Level 1 (Novice)
    [{ buy: { id: ITEM.PAPER, count: 24 }, sell: { id: ITEM.EMERALD, count: 1 }, xp: 2, maxUses: 16 },
     { buy: { id: ITEM.EMERALD, count: 9 }, sell: { id: BLOCK.BOOKSHELF, count: 1 }, xp: 2, maxUses: 12 }],
    // Level 2 (Apprentice)
    [{ buy: { id: ITEM.BOOK, count: 4 }, sell: { id: ITEM.EMERALD, count: 1 }, xp: 5, maxUses: 12 },
     { buy: { id: ITEM.EMERALD, count: 12 }, sell: { id: ITEM.BOOK, count: 1, enchants: { unbreaking: 3 }, customName: 'Enchanted Book (Unbreaking III)' }, xp: 10, maxUses: 6 }],
    // Level 3 (Journeyman)
    [{ buy: { id: ITEM.INK_SAC, count: 5 }, sell: { id: ITEM.EMERALD, count: 1 }, xp: 10, maxUses: 12 },
     { buy: { id: ITEM.EMERALD, count: 18 }, sell: { id: ITEM.BOOK, count: 1, enchants: { fortune: 3 }, customName: 'Enchanted Book (Fortune III)' }, xp: 15, maxUses: 4 }],
    // Level 4 (Expert)
    [{ buy: { id: ITEM.EMERALD, count: 5 }, sell: { id: ITEM.SPYGLASS, count: 1 }, xp: 15, maxUses: 6 }],
    // Level 5 (Master)
    [{ buy: { id: ITEM.EMERALD, count: 22 }, sell: { id: ITEM.BOOK, count: 1, enchants: { mending: 1 }, customName: 'Enchanted Book (Mending)' }, xp: 30, maxUses: 4 },
     { buy: { id: ITEM.EMERALD, count: 20 }, sell: { id: ITEM.NAME_TAG, count: 1 }, xp: 25, maxUses: 6 }],
  ],
  farmer: [
    [{ buy: { id: ITEM.WHEAT, count: 20 }, sell: { id: ITEM.EMERALD, count: 1 }, xp: 2, maxUses: 16 },
     { buy: { id: ITEM.EMERALD, count: 1 }, sell: { id: ITEM.BREAD, count: 6 }, xp: 2, maxUses: 16 }],
    [{ buy: { id: ITEM.CARROT, count: 22 }, sell: { id: ITEM.EMERALD, count: 1 }, xp: 5, maxUses: 16 }],
    [{ buy: { id: ITEM.EMERALD, count: 1 }, sell: { id: ITEM.APPLE, count: 4 }, xp: 10, maxUses: 12 }],
    [{ buy: { id: ITEM.EMERALD, count: 3 }, sell: { id: ITEM.GOLDEN_APPLE, count: 1 }, xp: 18, maxUses: 6 }],
    [{ buy: { id: ITEM.EMERALD, count: 4 }, sell: { id: ITEM.HONEYCOMB, count: 4 }, xp: 25, maxUses: 8 }],
  ],
  armorer: [
    [{ buy: { id: ITEM.COAL, count: 15 }, sell: { id: ITEM.EMERALD, count: 1 }, xp: 2, maxUses: 16 },
     { buy: { id: ITEM.EMERALD, count: 5 }, sell: { id: ITEM.IRON_HELMET, count: 1 }, xp: 3, maxUses: 10 }],
    [{ buy: { id: ITEM.IRON_INGOT, count: 4 }, sell: { id: ITEM.EMERALD, count: 1 }, xp: 8, maxUses: 12 },
     { buy: { id: ITEM.EMERALD, count: 9 }, sell: { id: ITEM.IRON_CHESTPLATE, count: 1 }, xp: 8, maxUses: 8 }],
    [{ buy: { id: ITEM.EMERALD, count: 14 }, sell: { id: ITEM.SHIELD, count: 1 }, xp: 12, maxUses: 8 }],
    [{ buy: { id: ITEM.EMERALD, count: 16 }, sell: { id: ITEM.DIAMOND_BOOTS, count: 1, enchants: { protection: 2 } }, xp: 20, maxUses: 4 }],
    [{ buy: { id: ITEM.EMERALD, count: 26 }, sell: { id: ITEM.DIAMOND_CHESTPLATE, count: 1, enchants: { protection: 3 } }, xp: 30, maxUses: 3 }],
  ],
  fletcher: [
    [{ buy: { id: ITEM.STICK, count: 32 }, sell: { id: ITEM.EMERALD, count: 1 }, xp: 2, maxUses: 16 },
     { buy: { id: ITEM.EMERALD, count: 1 }, sell: { id: ITEM.ARROW, count: 16 }, xp: 2, maxUses: 16 }],
    [{ buy: { id: ITEM.FLINT, count: 24 }, sell: { id: ITEM.EMERALD, count: 1 }, xp: 6, maxUses: 12 },
     { buy: { id: ITEM.EMERALD, count: 3 }, sell: { id: ITEM.BOW, count: 1 }, xp: 6, maxUses: 8 }],
    [{ buy: { id: ITEM.STRING, count: 14 }, sell: { id: ITEM.EMERALD, count: 1 }, xp: 10, maxUses: 12 }],
    [{ buy: { id: ITEM.EMERALD, count: 7 }, sell: { id: ITEM.CROSSBOW, count: 1 }, xp: 16, maxUses: 6 }],
    [{ buy: { id: ITEM.EMERALD, count: 6 }, sell: { id: ITEM.SPECTRAL_ARROW, count: 8 }, xp: 25, maxUses: 8 }],
  ],
  cleric: [
    [{ buy: { id: ITEM.ROTTEN_FLESH, count: 32 }, sell: { id: ITEM.EMERALD, count: 1 }, xp: 2, maxUses: 16 },
     { buy: { id: ITEM.EMERALD, count: 1 }, sell: { id: ITEM.REDSTONE, count: 4 }, xp: 2, maxUses: 12 }],
    [{ buy: { id: ITEM.GOLD_INGOT, count: 3 }, sell: { id: ITEM.EMERALD, count: 1 }, xp: 8, maxUses: 12 },
     { buy: { id: ITEM.EMERALD, count: 1 }, sell: { id: ITEM.LAPIS_LAZULI, count: 3 }, xp: 6, maxUses: 12 }],
    [{ buy: { id: ITEM.EMERALD, count: 4 }, sell: { id: BLOCK.GLOWSTONE, count: 2 }, xp: 12, maxUses: 10 }],
    [{ buy: { id: ITEM.EMERALD, count: 5 }, sell: { id: ITEM.ENDER_PEARL, count: 1 }, xp: 18, maxUses: 8 }],
    [{ buy: { id: ITEM.EMERALD, count: 6 }, sell: { id: ITEM.POTION_HEALING, count: 1 }, xp: 25, maxUses: 6 }],
  ],
  butcher: [
    [{ buy: { id: ITEM.RAW_PORK, count: 7 }, sell: { id: ITEM.EMERALD, count: 1 }, xp: 2, maxUses: 16 },
     { buy: { id: ITEM.EMERALD, count: 1 }, sell: { id: ITEM.COOKED_BEEF, count: 4 }, xp: 2, maxUses: 16 }],
    [{ buy: { id: ITEM.COAL, count: 15 }, sell: { id: ITEM.EMERALD, count: 1 }, xp: 6, maxUses: 16 }],
    [{ buy: { id: ITEM.RAW_MUTTON, count: 7 }, sell: { id: ITEM.EMERALD, count: 1 }, xp: 10, maxUses: 12 }],
    [{ buy: { id: ITEM.EMERALD, count: 2 }, sell: { id: ITEM.COOKED_SALMON, count: 5 }, xp: 16, maxUses: 10 }],
    [{ buy: { id: ITEM.EMERALD, count: 3 }, sell: { id: ITEM.COOKED_PORK, count: 6 }, xp: 25, maxUses: 10 }],
  ],
};

export const WANDERING_TRADER_OFFERS = Object.freeze([
  { buy: { id: ITEM.EMERALD, count: 5 }, sell: { id: ITEM.NAUTILUS_SHELL, count: 1 }, xp: 0, maxUses: 5 },
  { buy: { id: ITEM.EMERALD, count: 6 }, sell: { id: BLOCK.BLUE_ICE, count: 2 }, xp: 0, maxUses: 6 },
  { buy: { id: ITEM.EMERALD, count: 3 }, sell: { id: BLOCK.CORAL_PINK, count: 2 }, xp: 0, maxUses: 8 },
  { buy: { id: ITEM.EMERALD, count: 4 }, sell: { id: BLOCK.MANGROVE_LOG, count: 4 }, xp: 0, maxUses: 8 },
  { buy: { id: ITEM.EMERALD, count: 4 }, sell: { id: BLOCK.CHERRY_LOG, count: 4 }, xp: 0, maxUses: 8 },
  { buy: { id: ITEM.EMERALD, count: 3 }, sell: { id: ITEM.GLOW_INK_SAC, count: 2 }, xp: 0, maxUses: 8 },
  { buy: { id: ITEM.EMERALD, count: 5 }, sell: { id: ITEM.SLIME_BALL, count: 2 }, xp: 0, maxUses: 5 },
  { buy: { id: ITEM.EMERALD, count: 8 }, sell: { id: ITEM.LEAD, count: 2 }, xp: 0, maxUses: 4 },
]);

export function detectNearbyWorkstation(world, x, y, z, radius = 6) {
  const bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z);
  for (let dy = -2; dy <= 3; dy++) {
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const blk = world.getBlock(bx + dx, by + dy, bz + dz);
        const prof = WORKSTATION_TO_PROFESSION[blk];
        if (prof) return { profession: prof, x: bx + dx, y: by + dy, z: bz + dz };
      }
    }
  }
  return null;
}

export function initVillagerProfile(mob, world = null) {
  if (mob.type === 'wandering_trader') {
    mob.profession = 'wandering_trader';
    mob.tradeLevel = 1;
    mob.tradeXp = 0;
    mob.offers = WANDERING_TRADER_OFFERS.map((o) => ({ ...o, uses: 0 }));
    return mob;
  }
  if (!mob.profession || mob.profession === 'nitwit') {
    const found = world ? detectNearbyWorkstation(world, mob.pos.x, mob.pos.y, mob.pos.z) : null;
    if (found) {
      mob.profession = found.profession;
      mob.workstation = { x: found.x, y: found.y, z: found.z };
    } else {
      const profs = Object.keys(TRADE_POOLS);
      mob.profession = profs[Math.abs(mob.id || 0) % profs.length];
    }
  }
  mob.tradeLevel = mob.tradeLevel || 1;
  mob.tradeXp = mob.tradeXp || 0;
  if (!mob.offers) mob.offers = buildOffersForLevel(mob.profession, mob.tradeLevel);
  return mob;
}

export function buildOffersForLevel(profession, level) {
  const tiers = TRADE_POOLS[profession] || TRADE_POOLS.farmer;
  const out = [];
  const maxTier = Math.min(tiers.length, Math.max(1, level));
  for (let t = 0; t < maxTier; t++) {
    for (const offer of tiers[t]) {
      out.push({
        buy: { ...offer.buy },
        sell: { ...offer.sell },
        xp: offer.xp,
        maxUses: offer.maxUses,
        uses: 0,
      });
    }
  }
  return out;
}

export function getDiscountedCost(baseCount, hasHeroBuff = false) {
  if (!hasHeroBuff) return baseCount;
  return Math.max(1, Math.floor(baseCount * 0.6));
}

export function executeVillagerTrade(mob, offerIndex, inventory, hasHeroBuff = false) {
  if (!mob.offers || offerIndex < 0 || offerIndex >= mob.offers.length) {
    return { ok: false, reason: 'invalid_offer' };
  }
  const offer = mob.offers[offerIndex];
  if (offer.uses >= offer.maxUses) return { ok: false, reason: 'sold_out' };

  const cost = getDiscountedCost(offer.buy.count, hasHeroBuff);
  if (inventory.countItem(offer.buy.id) < cost) {
    return { ok: false, reason: 'insufficient_items', needed: cost };
  }
  inventory.removeItem(offer.buy.id, cost);
  inventory.addItem(
    offer.sell.id,
    offer.sell.count,
    null,
    offer.sell.enchants || null,
    offer.sell.customName || null
  );
  offer.uses++;

  let leveledUp = false;
  if (mob.profession !== 'wandering_trader') {
    mob.tradeXp = (mob.tradeXp || 0) + (offer.xp || 2);
    const nextLvl = Math.min(5, (mob.tradeLevel || 1) + 1);
    if (nextLvl > (mob.tradeLevel || 1) && mob.tradeXp >= VILLAGER_LEVEL_XP[nextLvl - 1]) {
      mob.tradeLevel = nextLvl;
      leveledUp = true;
      const tiers = TRADE_POOLS[mob.profession] || [];
      const newTier = tiers[nextLvl - 1] || [];
      for (const o of newTier) {
        mob.offers.push({ buy: { ...o.buy }, sell: { ...o.sell }, xp: o.xp, maxUses: o.maxUses, uses: 0 });
      }
    }
  }
  return { ok: true, leveledUp, tradeLevel: mob.tradeLevel, sold: offer.sell };
}

export function restockVillagerOffers(mob) {
  if (!mob.offers) return;
  for (const o of mob.offers) o.uses = 0;
}

/**
 * Full Multi-Wave Pillager Raid Controller (Bad Omen -> 3..5 waves incl. Ravager -> Hero of the Village).
 */
export class VillageRaidSystem {
  constructor() {
    this.active = false;
    this.center = null;
    this.wave = 0;
    this.totalWaves = 3;
    this.remainingMobIds = new Set();
    this.waveTotal = 0;
    this.interWaveTimer = 0;
    this.victory = false;
    this.defeat = false;
  }

  startRaid(x, y, z, totalWaves = 4) {
    this.active = true;
    this.center = { x, y, z };
    this.wave = 1;
    this.totalWaves = Math.max(3, Math.min(5, totalWaves));
    this.remainingMobIds.clear();
    this.interWaveTimer = 0;
    this.victory = false;
    this.defeat = false;
    return this.getWaveSpecs(1);
  }

  getWaveSpecs(waveNum) {
    const specs = [];
    const pillagers = 2 + waveNum;
    for (let i = 0; i < pillagers; i++) specs.push('pillager');
    if (waveNum >= 2) {
      for (let i = 0; i < Math.min(3, waveNum - 1); i++) specs.push('vindicator');
    }
    if (waveNum >= 3) {
      specs.push('witch');
      specs.push('ravager');
    }
    if (waveNum >= 4) {
      specs.push('evoker');
      if (waveNum >= 5) specs.push('ravager');
    }
    return specs;
  }

  registerWaveMobs(mobIds) {
    this.remainingMobIds.clear();
    for (const id of mobIds) this.remainingMobIds.add(id);
    this.waveTotal = this.remainingMobIds.size;
  }

  onMobKilled(mobId) {
    if (!this.active || !this.remainingMobIds.has(mobId)) return { event: 'none' };
    this.remainingMobIds.delete(mobId);
    if (this.remainingMobIds.size === 0) {
      if (this.wave >= this.totalWaves) {
        this.active = false;
        this.victory = true;
        return { event: 'victory', rewardEffect: 'hero_of_the_village', duration: 600, xp: 60 };
      }
      this.interWaveTimer = 4.0;
      return { event: 'wave_cleared', wave: this.wave, nextWave: this.wave + 1 };
    }
    return { event: 'progress', remaining: this.remainingMobIds.size, total: this.waveTotal };
  }

  tick(dt) {
    if (!this.active || this.interWaveTimer <= 0) return null;
    this.interWaveTimer -= dt;
    if (this.interWaveTimer <= 0) {
      this.wave++;
      return { event: 'spawn_wave', wave: this.wave, specs: this.getWaveSpecs(this.wave) };
    }
    return null;
  }

  getHudState() {
    if (!this.active) return null;
    return {
      wave: this.wave,
      totalWaves: this.totalWaves,
      remaining: this.remainingMobIds.size,
      total: Math.max(1, this.waveTotal),
      progress: this.remainingMobIds.size / Math.max(1, this.waveTotal),
    };
  }
}
