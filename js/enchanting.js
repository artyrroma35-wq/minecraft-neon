import { BLOCK, ITEM } from './constants.js';
import { getDef } from './blocks.js';

export const ENCHANTS = {
  sharpness: { name: 'Sharpness', max: 5, cat: ['sword', 'mace'] },
  knockback: { name: 'Knockback', max: 2, cat: ['sword'] },
  fire_aspect: { name: 'Fire Aspect', max: 2, cat: ['sword'] },
  looting: { name: 'Looting', max: 3, cat: ['sword'] },
  efficiency: { name: 'Efficiency', max: 5, cat: ['tool'] },
  unbreaking: { name: 'Unbreaking', max: 3, cat: ['sword', 'tool', 'bow', 'armor', 'mace', 'shield', 'elytra', 'trident'] },
  fortune: { name: 'Fortune', max: 3, cat: ['tool'] },
  power: { name: 'Power', max: 5, cat: ['bow'] },
  flame: { name: 'Flame', max: 1, cat: ['bow'] },
  infinity: { name: 'Infinity', max: 1, cat: ['bow'] },
  protection: { name: 'Protection', max: 4, cat: ['armor'] },
  feather_falling: { name: 'Feather Falling', max: 4, cat: ['boots'] },
  thorns: { name: 'Thorns', max: 3, cat: ['armor'] },
  impaling: { name: 'Impaling', max: 5, cat: ['trident'] },
  loyalty: { name: 'Loyalty', max: 3, cat: ['trident'] },
  riptide: { name: 'Riptide', max: 3, cat: ['trident'] },
  channeling: { name: 'Channeling', max: 1, cat: ['trident'] },
};

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];

export function getEnchantCategory(itemId) {
  const def = getDef(itemId);
  if (!def) return null;
  if (def.toolType === 'sword') return 'sword';
  if (def.toolType === 'mace') return 'mace';
  if (def.toolType === 'bow') return 'bow';
  if (def.toolType === 'trident') return 'trident';
  if (def.toolType === 'shield') return 'shield';
  if (def.isElytra) return 'elytra';
  if (def.toolType === 'pickaxe' || def.toolType === 'axe' || def.toolType === 'shovel' || def.toolType === 'hoe') return 'tool';
  if (def.armorSlot === 'boots') return 'boots';
  if (def.armorSlot) return 'armor';
  return null;
}

export function countNearbyBookshelves(world, x, y, z) {
  let count = 0;
  for (let dy = 0; dy <= 1; dy++) {
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (Math.abs(dx) !== 2 && Math.abs(dz) !== 2) continue;
        if (world.getBlock(x + dx, y + dy, z + dz) !== BLOCK.BOOKSHELF) continue;
        const midX = x + Math.sign(dx);
        const midZ = z + Math.sign(dz);
        if (world.getBlock(midX, y + dy, midZ) === BLOCK.AIR) {
          count++;
          if (count >= 15) return 15;
        }
      }
    }
  }
  return count;
}

export function generateEnchantOffers(itemId, bookshelfCount = 0, seed = 1) {
  const cat = getEnchantCategory(itemId);
  if (!cat) return [];
  const pool = Object.entries(ENCHANTS).filter(([, e]) =>
    e.cat.includes(cat) || (cat === 'boots' && e.cat.includes('armor'))
  );
  if (pool.length === 0) return [];
  const bs = Math.max(0, Math.min(15, bookshelfCount));

  const pick = (offset) => {
    const idx = Math.abs((seed * 17 + itemId * 31 + offset * 13) | 0) % pool.length;
    return pool[idx];
  };

  const tiers = [
    { tier: 1, xpCost: 1, lapisCost: 1, power: Math.max(1, Math.min(2, 1 + Math.floor(bs / 10))) },
    { tier: 2, xpCost: 2, lapisCost: 2, power: Math.max(1, Math.min(3, 1 + Math.floor(bs / 5))) },
    { tier: 3, xpCost: 3, lapisCost: 3, power: Math.max(2, Math.min(5, 2 + Math.floor(bs / 4))) },
  ];

  return tiers.map((t, i) => {
    const [eId, eDef] = pick(i);
    const lvl = Math.min(eDef.max, t.power);
    const enchants = { [eId]: lvl };
    if (i === 2 && bs >= 10 && pool.length > 1) {
      const [e2Id, e2Def] = pick(i + 5);
      if (e2Id !== eId) enchants[e2Id] = Math.min(e2Def.max, Math.max(1, lvl - 1));
    }
    return {
      tier: t.tier,
      xpCost: t.xpCost,
      lapisCost: t.lapisCost,
      previewName: `${eDef.name} ${ROMAN[lvl] || lvl}`,
      enchants,
    };
  });
}

export function applyEnchantOffer(stack, offer) {
  if (!stack || !offer?.enchants) return stack;
  stack.enchants = { ...(stack.enchants || {}), ...offer.enchants };
  return stack;
}

function getRepairMaterial(itemId) {
  const name = getDef(itemId)?.name || '';
  if (name.startsWith('Wood') || name === 'Shield') return BLOCK.OAK_PLANKS;
  if (name.startsWith('Stone')) return BLOCK.COBBLESTONE;
  if (name.startsWith('Iron')) return ITEM.IRON_INGOT;
  if (name.startsWith('Diamond')) return ITEM.DIAMOND;
  if (name.startsWith('Gold')) return ITEM.GOLD_INGOT;
  if (name.startsWith('Netherite')) return ITEM.NETHERITE_INGOT;
  if (itemId === ITEM.TRIDENT) return ITEM.PRISMARINE_SHARD;
  if (itemId === ITEM.ELYTRA) return ITEM.SHULKER_SHELL;
  if (itemId === ITEM.BOW) return ITEM.STRING;
  if (itemId === ITEM.MACE) return ITEM.IRON_INGOT;
  return null;
}

export function computeAnvilResult(left, right, customName = '') {
  if (!left) return null;
  const def = getDef(left.id);
  if (!def) return null;
  const cleanName = String(customName || '').trim().slice(0, 28);
  const out = {
    id: left.id,
    count: left.count,
    ...(left.durability != null ? { durability: left.durability } : {}),
    ...(left.enchants ? { enchants: { ...left.enchants } } : {}),
    ...(left.customName ? { customName: left.customName } : {}),
    ...(left.shulkerItems ? { shulkerItems: left.shulkerItems.map((s) => (s ? { ...s } : null)) } : {}),
  };
  let xpCost = 0;

  if (right && right.id === left.id && def.maxDurability != null) {
    // Combine durability + merge enchantments (same lvl N + N -> N+1!)
    const curD = left.durability ?? def.maxDurability;
    const addD = right.durability ?? def.maxDurability;
    out.durability = Math.min(def.maxDurability, curD + addD + Math.floor(def.maxDurability * 0.12));
    xpCost += 2;
    if (right.enchants) {
      out.enchants = out.enchants || {};
      for (const [eId, rLvl] of Object.entries(right.enchants)) {
        const lLvl = out.enchants[eId] || 0;
        const maxLvl = ENCHANTS[eId]?.max || 5;
        out.enchants[eId] = lLvl === rLvl ? Math.min(maxLvl, lLvl + 1) : Math.max(lLvl, rLvl);
        xpCost += 2;
      }
    }
  } else if (
    right &&
    (right.id === getRepairMaterial(left.id) || (left.id === ITEM.ELYTRA && right.id === ITEM.FEATHER)) &&
    def.maxDurability != null &&
    (left.durability ?? def.maxDurability) < def.maxDurability
  ) {
    out.durability = Math.min(def.maxDurability, (left.durability ?? 0) + Math.ceil(def.maxDurability * 0.35));
    xpCost += 1;
  } else if (right) {
    return null;
  }

  if (cleanName && cleanName !== (left.customName || def.name)) {
    out.customName = cleanName;
    xpCost += 1;
  }
  if (xpCost === 0) return null;
  return { output: out, xpCost };
}

export function formatEnchantTooltip(stack) {
  if (!stack) return '';
  const def = getDef(stack.id);
  const lines = [stack.customName || def?.name || 'Item'];
  if (stack.enchants) {
    for (const [eId, lvl] of Object.entries(stack.enchants)) {
      const e = ENCHANTS[eId];
      if (e) lines.push(`${e.name} ${ROMAN[lvl] || lvl}`);
    }
  }
  if (Array.isArray(stack.shulkerItems)) {
    const filled = stack.shulkerItems.filter(Boolean);
    if (filled.length > 0) {
      lines.push(`Packed: ${filled.length} stack${filled.length === 1 ? '' : 's'}`);
      for (const item of filled.slice(0, 3)) {
        const n = item.customName || getDef(item.id)?.name || 'Item';
        lines.push(`- ${n} x${item.count}`);
      }
      if (filled.length > 3) lines.push(`...and ${filled.length - 3} more`);
    }
  }
  return lines.join('\n');
}

// ---------- BREWING STAND RECIPES & TICK ----------

export const BREW_RECIPES = [
  { ingredient: ITEM.NETHER_WART, from: ITEM.WATER_BOTTLE, to: ITEM.AWKWARD_POTION },
  { ingredient: ITEM.GOLDEN_APPLE, from: ITEM.AWKWARD_POTION, to: ITEM.POTION_HEALING },
  { ingredient: ITEM.SUGAR, from: ITEM.AWKWARD_POTION, to: ITEM.POTION_SWIFTNESS },
  { ingredient: ITEM.MAGMA_CREAM, from: ITEM.AWKWARD_POTION, to: ITEM.POTION_FIRE_RES },
  { ingredient: ITEM.BLAZE_POWDER, from: ITEM.AWKWARD_POTION, to: ITEM.POTION_STRENGTH },
  { ingredient: ITEM.GHAST_TEAR, from: ITEM.AWKWARD_POTION, to: ITEM.POTION_REGEN },
  { ingredient: ITEM.GLOWSTONE_DUST, from: ITEM.AWKWARD_POTION, to: ITEM.POTION_NIGHT_VISION },
  { ingredient: BLOCK.AMETHYST_BLOCK, from: ITEM.AWKWARD_POTION, to: ITEM.POTION_NIGHT_VISION },
  { ingredient: ITEM.KELP, from: ITEM.AWKWARD_POTION, to: ITEM.POTION_WATER_BREATHING },
  { ingredient: ITEM.PRISMARINE_CRYSTALS, from: ITEM.AWKWARD_POTION, to: ITEM.POTION_WATER_BREATHING },
];

export function tickBrewingStand(stand, dt) {
  if (!stand) return false;
  if (stand.fuelCharges <= 0 && stand.fuel?.id === ITEM.BLAZE_POWDER && stand.fuel.count > 0) {
    stand.fuelCharges = 20;
    stand.fuel.count -= 1;
    if (stand.fuel.count <= 0) stand.fuel = null;
  }
  if (!stand.ingredient || stand.fuelCharges <= 0) {
    stand.brewTime = 0;
    return false;
  }
  const match = stand.bottles.some((b) =>
    b && BREW_RECIPES.some((r) => r.ingredient === stand.ingredient.id && r.from === b.id)
  );
  if (!match) {
    stand.brewTime = 0;
    return false;
  }
  stand.brewTime += dt;
  if (stand.brewTime >= (stand.brewTotal || 4.0)) {
    stand.brewTime = 0;
    stand.fuelCharges -= 1;
    for (let i = 0; i < 3; i++) {
      const b = stand.bottles[i];
      if (!b) continue;
      const rec = BREW_RECIPES.find((r) => r.ingredient === stand.ingredient.id && r.from === b.id);
      if (rec) stand.bottles[i] = { id: rec.to, count: 1 };
    }
    stand.ingredient.count -= 1;
    if (stand.ingredient.count <= 0) stand.ingredient = null;
    return true; // finished brewing!
  }
  return false;
}
