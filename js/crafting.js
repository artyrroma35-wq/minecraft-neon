import { BLOCK, ITEM } from './constants.js';
import { getDef } from './blocks.js';

const ANY_PLANKS = [BLOCK.OAK_PLANKS, BLOCK.BIRCH_PLANKS, BLOCK.SPRUCE_PLANKS];
const ANY_FUEL_COAL = [ITEM.COAL, ITEM.CHARCOAL];

function matchesCell(expected, actual) {
  if (expected == null) return actual == null;
  if (actual == null) return false;
  if (Array.isArray(expected)) return expected.includes(actual);
  return expected === actual;
}

export const RECIPES = [
  // Wood -> Planks (shapeless)
  { id: 'oak_planks', shapeless: [BLOCK.OAK_LOG], output: { id: BLOCK.OAK_PLANKS, count: 4 } },
  { id: 'birch_planks', shapeless: [BLOCK.BIRCH_LOG], output: { id: BLOCK.BIRCH_PLANKS, count: 4 } },
  { id: 'spruce_planks', shapeless: [BLOCK.SPRUCE_LOG], output: { id: BLOCK.SPRUCE_PLANKS, count: 4 } },

  // Sticks & Core Stations
  { id: 'sticks', pattern: [[ANY_PLANKS], [ANY_PLANKS]], output: { id: ITEM.STICK, count: 4 } },
  {
    id: 'crafting_table',
    pattern: [
      [ANY_PLANKS, ANY_PLANKS],
      [ANY_PLANKS, ANY_PLANKS],
    ],
    output: { id: BLOCK.CRAFTING_TABLE, count: 1 },
  },
  {
    id: 'torch',
    pattern: [[ANY_FUEL_COAL], [ITEM.STICK]],
    output: { id: BLOCK.TORCH, count: 4 },
  },
  {
    id: 'furnace',
    pattern: [
      [BLOCK.COBBLESTONE, BLOCK.COBBLESTONE, BLOCK.COBBLESTONE],
      [BLOCK.COBBLESTONE, null, BLOCK.COBBLESTONE],
      [BLOCK.COBBLESTONE, BLOCK.COBBLESTONE, BLOCK.COBBLESTONE],
    ],
    output: { id: BLOCK.FURNACE, count: 1 },
  },
  {
    id: 'chest',
    pattern: [
      [ANY_PLANKS, ANY_PLANKS, ANY_PLANKS],
      [ANY_PLANKS, null, ANY_PLANKS],
      [ANY_PLANKS, ANY_PLANKS, ANY_PLANKS],
    ],
    output: { id: BLOCK.CHEST, count: 1 },
  },
  {
    id: 'ladder',
    pattern: [
      [ITEM.STICK, null, ITEM.STICK],
      [ITEM.STICK, ITEM.STICK, ITEM.STICK],
      [ITEM.STICK, null, ITEM.STICK],
    ],
    output: { id: BLOCK.LADDER, count: 3 },
  },

  // Wooden tools
  {
    id: 'wood_pickaxe',
    pattern: [
      [ANY_PLANKS, ANY_PLANKS, ANY_PLANKS],
      [null, ITEM.STICK, null],
      [null, ITEM.STICK, null],
    ],
    output: { id: ITEM.WOOD_PICKAXE, count: 1 },
  },
  {
    id: 'wood_axe',
    pattern: [
      [ANY_PLANKS, ANY_PLANKS],
      [ANY_PLANKS, ITEM.STICK],
      [null, ITEM.STICK],
    ],
    output: { id: ITEM.WOOD_AXE, count: 1 },
  },
  {
    id: 'wood_shovel',
    pattern: [[ANY_PLANKS], [ITEM.STICK], [ITEM.STICK]],
    output: { id: ITEM.WOOD_SHOVEL, count: 1 },
  },
  {
    id: 'wood_sword',
    pattern: [[ANY_PLANKS], [ANY_PLANKS], [ITEM.STICK]],
    output: { id: ITEM.WOOD_SWORD, count: 1 },
  },

  // Stone tools
  {
    id: 'stone_pickaxe',
    pattern: [
      [BLOCK.COBBLESTONE, BLOCK.COBBLESTONE, BLOCK.COBBLESTONE],
      [null, ITEM.STICK, null],
      [null, ITEM.STICK, null],
    ],
    output: { id: ITEM.STONE_PICKAXE, count: 1 },
  },
  {
    id: 'stone_axe',
    pattern: [
      [BLOCK.COBBLESTONE, BLOCK.COBBLESTONE],
      [BLOCK.COBBLESTONE, ITEM.STICK],
      [null, ITEM.STICK],
    ],
    output: { id: ITEM.STONE_AXE, count: 1 },
  },
  {
    id: 'stone_shovel',
    pattern: [[BLOCK.COBBLESTONE], [ITEM.STICK], [ITEM.STICK]],
    output: { id: ITEM.STONE_SHOVEL, count: 1 },
  },
  {
    id: 'stone_sword',
    pattern: [[BLOCK.COBBLESTONE], [BLOCK.COBBLESTONE], [ITEM.STICK]],
    output: { id: ITEM.STONE_SWORD, count: 1 },
  },

  // Iron tools
  {
    id: 'iron_pickaxe',
    pattern: [
      [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT],
      [null, ITEM.STICK, null],
      [null, ITEM.STICK, null],
    ],
    output: { id: ITEM.IRON_PICKAXE, count: 1 },
  },
  {
    id: 'iron_axe',
    pattern: [
      [ITEM.IRON_INGOT, ITEM.IRON_INGOT],
      [ITEM.IRON_INGOT, ITEM.STICK],
      [null, ITEM.STICK],
    ],
    output: { id: ITEM.IRON_AXE, count: 1 },
  },
  {
    id: 'iron_shovel',
    pattern: [[ITEM.IRON_INGOT], [ITEM.STICK], [ITEM.STICK]],
    output: { id: ITEM.IRON_SHOVEL, count: 1 },
  },
  {
    id: 'iron_sword',
    pattern: [[ITEM.IRON_INGOT], [ITEM.IRON_INGOT], [ITEM.STICK]],
    output: { id: ITEM.IRON_SWORD, count: 1 },
  },

  // Diamond tools
  {
    id: 'diamond_pickaxe',
    pattern: [
      [ITEM.DIAMOND, ITEM.DIAMOND, ITEM.DIAMOND],
      [null, ITEM.STICK, null],
      [null, ITEM.STICK, null],
    ],
    output: { id: ITEM.DIAMOND_PICKAXE, count: 1 },
  },
  {
    id: 'diamond_axe',
    pattern: [
      [ITEM.DIAMOND, ITEM.DIAMOND],
      [ITEM.DIAMOND, ITEM.STICK],
      [null, ITEM.STICK],
    ],
    output: { id: ITEM.DIAMOND_AXE, count: 1 },
  },
  {
    id: 'diamond_shovel',
    pattern: [[ITEM.DIAMOND], [ITEM.STICK], [ITEM.STICK]],
    output: { id: ITEM.DIAMOND_SHOVEL, count: 1 },
  },
  {
    id: 'diamond_sword',
    pattern: [[ITEM.DIAMOND], [ITEM.DIAMOND], [ITEM.STICK]],
    output: { id: ITEM.DIAMOND_SWORD, count: 1 },
  },

  // Iron Armor
  {
    id: 'iron_helmet',
    pattern: [
      [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT],
      [ITEM.IRON_INGOT, null, ITEM.IRON_INGOT],
    ],
    output: { id: ITEM.IRON_HELMET, count: 1 },
  },
  {
    id: 'iron_chestplate',
    pattern: [
      [ITEM.IRON_INGOT, null, ITEM.IRON_INGOT],
      [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT],
      [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT],
    ],
    output: { id: ITEM.IRON_CHESTPLATE, count: 1 },
  },
  {
    id: 'iron_leggings',
    pattern: [
      [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT],
      [ITEM.IRON_INGOT, null, ITEM.IRON_INGOT],
      [ITEM.IRON_INGOT, null, ITEM.IRON_INGOT],
    ],
    output: { id: ITEM.IRON_LEGGINGS, count: 1 },
  },
  {
    id: 'iron_boots',
    pattern: [
      [ITEM.IRON_INGOT, null, ITEM.IRON_INGOT],
      [ITEM.IRON_INGOT, null, ITEM.IRON_INGOT],
    ],
    output: { id: ITEM.IRON_BOOTS, count: 1 },
  },

  // Diamond Armor
  {
    id: 'diamond_helmet',
    pattern: [
      [ITEM.DIAMOND, ITEM.DIAMOND, ITEM.DIAMOND],
      [ITEM.DIAMOND, null, ITEM.DIAMOND],
    ],
    output: { id: ITEM.DIAMOND_HELMET, count: 1 },
  },
  {
    id: 'diamond_chestplate',
    pattern: [
      [ITEM.DIAMOND, null, ITEM.DIAMOND],
      [ITEM.DIAMOND, ITEM.DIAMOND, ITEM.DIAMOND],
      [ITEM.DIAMOND, ITEM.DIAMOND, ITEM.DIAMOND],
    ],
    output: { id: ITEM.DIAMOND_CHESTPLATE, count: 1 },
  },
  {
    id: 'diamond_leggings',
    pattern: [
      [ITEM.DIAMOND, ITEM.DIAMOND, ITEM.DIAMOND],
      [ITEM.DIAMOND, null, ITEM.DIAMOND],
      [ITEM.DIAMOND, null, ITEM.DIAMOND],
    ],
    output: { id: ITEM.DIAMOND_LEGGINGS, count: 1 },
  },
  {
    id: 'diamond_boots',
    pattern: [
      [ITEM.DIAMOND, null, ITEM.DIAMOND],
      [ITEM.DIAMOND, null, ITEM.DIAMOND],
    ],
    output: { id: ITEM.DIAMOND_BOOTS, count: 1 },
  },

  // Utility & Building
  {
    id: 'bucket',
    pattern: [
      [ITEM.IRON_INGOT, null, ITEM.IRON_INGOT],
      [null, ITEM.IRON_INGOT, null],
    ],
    output: { id: ITEM.BUCKET, count: 1 },
  },
  { id: 'flint_and_steel', shapeless: [ITEM.IRON_INGOT, ITEM.FLINT], output: { id: ITEM.FLINT_AND_STEEL, count: 1 } },
  {
    id: 'tnt',
    pattern: [
      [ITEM.GUNPOWDER, BLOCK.SAND, ITEM.GUNPOWDER],
      [BLOCK.SAND, ITEM.GUNPOWDER, BLOCK.SAND],
      [ITEM.GUNPOWDER, BLOCK.SAND, ITEM.GUNPOWDER],
    ],
    output: { id: BLOCK.TNT, count: 1 },
  },
  {
    id: 'bread',
    pattern: [[ITEM.WHEAT, ITEM.WHEAT, ITEM.WHEAT]],
    output: { id: ITEM.BREAD, count: 1 },
  },
  {
    id: 'sandstone',
    pattern: [
      [BLOCK.SAND, BLOCK.SAND],
      [BLOCK.SAND, BLOCK.SAND],
    ],
    output: { id: BLOCK.SANDSTONE, count: 1 },
  },
  {
    id: 'bricks',
    pattern: [
      [ITEM.BRICK, ITEM.BRICK],
      [ITEM.BRICK, ITEM.BRICK],
    ],
    output: { id: BLOCK.BRICKS, count: 1 },
  },
  {
    id: 'clay_block',
    pattern: [
      [ITEM.CLAY_BALL, ITEM.CLAY_BALL],
      [ITEM.CLAY_BALL, ITEM.CLAY_BALL],
    ],
    output: { id: BLOCK.CLAY, count: 1 },
  },
  {
    id: 'glowstone',
    pattern: [
      [ITEM.GLOWSTONE_DUST, ITEM.GLOWSTONE_DUST],
      [ITEM.GLOWSTONE_DUST, ITEM.GLOWSTONE_DUST],
    ],
    output: { id: BLOCK.GLOWSTONE, count: 1 },
  },
  {
    id: 'paper',
    pattern: [[BLOCK.SUGAR_CANE, BLOCK.SUGAR_CANE, BLOCK.SUGAR_CANE]],
    output: { id: ITEM.PAPER, count: 3 },
  },
  { id: 'book', shapeless: [ITEM.PAPER, ITEM.PAPER, ITEM.PAPER], output: { id: ITEM.BOOK, count: 1 } },
  {
    id: 'bookshelf',
    pattern: [
      [ANY_PLANKS, ANY_PLANKS, ANY_PLANKS],
      [ITEM.BOOK, ITEM.BOOK, ITEM.BOOK],
      [ANY_PLANKS, ANY_PLANKS, ANY_PLANKS],
    ],
    output: { id: BLOCK.BOOKSHELF, count: 1 },
  },
  {
    id: 'wool_white',
    pattern: [
      [ITEM.STRING, ITEM.STRING],
      [ITEM.STRING, ITEM.STRING],
    ],
    output: { id: BLOCK.WOOL_WHITE, count: 1 },
  },
  { id: 'dye_red', shapeless: [BLOCK.POPPY], output: { id: ITEM.DYE_RED, count: 1 } },
  { id: 'dye_blue', shapeless: [BLOCK.DANDELION], output: { id: ITEM.DYE_BLUE, count: 1 } },
  { id: 'wool_red', shapeless: [BLOCK.WOOL_WHITE, ITEM.DYE_RED], output: { id: BLOCK.WOOL_RED, count: 1 } },
  { id: 'wool_blue', shapeless: [BLOCK.WOOL_WHITE, ITEM.DYE_BLUE], output: { id: BLOCK.WOOL_BLUE, count: 1 } },

  // Storage blocks & reverse
  {
    id: 'coal_block',
    pattern: [
      [ITEM.COAL, ITEM.COAL, ITEM.COAL],
      [ITEM.COAL, ITEM.COAL, ITEM.COAL],
      [ITEM.COAL, ITEM.COAL, ITEM.COAL],
    ],
    output: { id: BLOCK.COAL_BLOCK, count: 1 },
  },
  { id: 'coal_unblock', shapeless: [BLOCK.COAL_BLOCK], output: { id: ITEM.COAL, count: 9 } },
  {
    id: 'iron_block',
    pattern: [
      [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT],
      [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT],
      [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT],
    ],
    output: { id: BLOCK.IRON_BLOCK, count: 1 },
  },
  { id: 'iron_unblock', shapeless: [BLOCK.IRON_BLOCK], output: { id: ITEM.IRON_INGOT, count: 9 } },
  {
    id: 'gold_block',
    pattern: [
      [ITEM.GOLD_INGOT, ITEM.GOLD_INGOT, ITEM.GOLD_INGOT],
      [ITEM.GOLD_INGOT, ITEM.GOLD_INGOT, ITEM.GOLD_INGOT],
      [ITEM.GOLD_INGOT, ITEM.GOLD_INGOT, ITEM.GOLD_INGOT],
    ],
    output: { id: BLOCK.GOLD_BLOCK, count: 1 },
  },
  { id: 'gold_unblock', shapeless: [BLOCK.GOLD_BLOCK], output: { id: ITEM.GOLD_INGOT, count: 9 } },
  {
    id: 'diamond_block',
    pattern: [
      [ITEM.DIAMOND, ITEM.DIAMOND, ITEM.DIAMOND],
      [ITEM.DIAMOND, ITEM.DIAMOND, ITEM.DIAMOND],
      [ITEM.DIAMOND, ITEM.DIAMOND, ITEM.DIAMOND],
    ],
    output: { id: BLOCK.DIAMOND_BLOCK, count: 1 },
  },
  { id: 'diamond_unblock', shapeless: [BLOCK.DIAMOND_BLOCK], output: { id: ITEM.DIAMOND, count: 9 } },

  // v3.0 Overworld Evolved recipes
  {
    id: 'sea_lantern',
    pattern: [
      [BLOCK.GLASS, ITEM.GLOWSTONE_DUST, BLOCK.GLASS],
      [ITEM.GLOWSTONE_DUST, ITEM.DIAMOND, ITEM.GLOWSTONE_DUST],
      [BLOCK.GLASS, ITEM.GLOWSTONE_DUST, BLOCK.GLASS],
    ],
    output: { id: BLOCK.SEA_LANTERN, count: 4 },
  },
  {
    id: 'amethyst_block',
    pattern: [
      [ITEM.REDSTONE, BLOCK.GLASS],
      [BLOCK.GLASS, ITEM.DYE_BLUE],
    ],
    output: { id: BLOCK.AMETHYST_BLOCK, count: 2 },
  },
  {
    id: 'hay_bale',
    pattern: [
      [ITEM.WHEAT, ITEM.WHEAT, ITEM.WHEAT],
      [ITEM.WHEAT, ITEM.WHEAT, ITEM.WHEAT],
      [ITEM.WHEAT, ITEM.WHEAT, ITEM.WHEAT],
    ],
    output: { id: BLOCK.HAY_BALE, count: 1 },
  },
  { id: 'wheat_from_hay', shapeless: [BLOCK.HAY_BALE], output: { id: ITEM.WHEAT, count: 9 } },
  {
    id: 'cobweb',
    pattern: [
      [ITEM.STRING, null, ITEM.STRING],
      [null, ITEM.STRING, null],
      [ITEM.STRING, null, ITEM.STRING],
    ],
    output: { id: BLOCK.COBWEB, count: 2 },
  },
  {
    id: 'campfire',
    pattern: [
      [null, ITEM.STICK, null],
      [ITEM.STICK, ANY_FUEL_COAL, ITEM.STICK],
      [BLOCK.OAK_LOG, BLOCK.OAK_LOG, BLOCK.OAK_LOG],
    ],
    output: { id: BLOCK.CAMPFIRE, count: 1 },
  },
  {
    id: 'oak_slab',
    pattern: [[ANY_PLANKS, ANY_PLANKS, ANY_PLANKS]],
    output: { id: BLOCK.OAK_SLAB, count: 6 },
  },
  {
    id: 'stone_slab',
    pattern: [[BLOCK.STONE, BLOCK.STONE, BLOCK.STONE]],
    output: { id: BLOCK.STONE_SLAB, count: 6 },
  },
  {
    id: 'oak_door',
    pattern: [
      [ANY_PLANKS, ANY_PLANKS],
      [ANY_PLANKS, ANY_PLANKS],
      [ANY_PLANKS, ANY_PLANKS],
    ],
    output: { id: BLOCK.OAK_DOOR_CLOSED, count: 3 },
  },
  {
    id: 'oak_fence',
    pattern: [
      [ANY_PLANKS, ITEM.STICK, ANY_PLANKS],
      [ANY_PLANKS, ITEM.STICK, ANY_PLANKS],
    ],
    output: { id: BLOCK.OAK_FENCE, count: 3 },
  },
  {
    id: 'lantern',
    pattern: [
      [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT],
      [ITEM.IRON_INGOT, BLOCK.TORCH, ITEM.IRON_INGOT],
      [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT],
    ],
    output: { id: BLOCK.LANTERN, count: 2 },
  },
  {
    id: 'slime_block',
    pattern: [
      [ITEM.SLIME_BALL, ITEM.SLIME_BALL, ITEM.SLIME_BALL],
      [ITEM.SLIME_BALL, ITEM.SLIME_BALL, ITEM.SLIME_BALL],
      [ITEM.SLIME_BALL, ITEM.SLIME_BALL, ITEM.SLIME_BALL],
    ],
    output: { id: BLOCK.SLIME_BLOCK, count: 1 },
  },
  { id: 'slime_balls_from_block', shapeless: [BLOCK.SLIME_BLOCK], output: { id: ITEM.SLIME_BALL, count: 9 } },
  {
    id: 'golden_apple',
    pattern: [
      [ITEM.GOLD_INGOT, ITEM.GOLD_INGOT, ITEM.GOLD_INGOT],
      [ITEM.GOLD_INGOT, ITEM.APPLE, ITEM.GOLD_INGOT],
      [ITEM.GOLD_INGOT, ITEM.GOLD_INGOT, ITEM.GOLD_INGOT],
    ],
    output: { id: ITEM.GOLDEN_APPLE, count: 1 },
  },
  {
    id: 'spyglass',
    pattern: [
      [BLOCK.GLASS],
      [ITEM.GOLD_INGOT],
      [ITEM.GOLD_INGOT],
    ],
    output: { id: ITEM.SPYGLASS, count: 1 },
  },
  {
    id: 'mace',
    pattern: [
      [BLOCK.IRON_BLOCK],
      [ITEM.DIAMOND],
      [ITEM.STICK],
    ],
    output: { id: ITEM.MACE, count: 1 },
  },
];

function trimGrid(grid, size) {
  let minR = size;
  let maxR = -1;
  let minC = size;
  let maxC = -1;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const slot = grid[r * size + c];
      if (slot && slot.id) {
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
        if (c < minC) minC = c;
        if (c > maxC) maxC = c;
      }
    }
  }
  if (maxR < minR) return null;
  const h = maxR - minR + 1;
  const w = maxC - minC + 1;
  const rows = [];
  for (let r = 0; r < h; r++) {
    const row = [];
    for (let c = 0; c < w; c++) {
      const slot = grid[(minR + r) * size + (minC + c)];
      row.push(slot ? slot.id : null);
    }
    rows.push(row);
  }
  return { rows, h, w };
}

function matchPattern(pattern, trimmed, mirror = false) {
  const ph = pattern.length;
  const pw = pattern[0].length;
  if (ph !== trimmed.h || pw !== trimmed.w) return false;
  for (let r = 0; r < ph; r++) {
    for (let c = 0; c < pw; c++) {
      const pc = mirror ? pw - 1 - c : c;
      if (!matchesCell(pattern[r][pc], trimmed.rows[r][c])) return false;
    }
  }
  return true;
}

export function matchRecipe(grid, gridSize) {
  const trimmed = trimGrid(grid, gridSize);
  if (!trimmed) return null;

  const flatIds = [];
  for (let i = 0; i < gridSize * gridSize; i++) {
    if (grid[i] && grid[i].id) flatIds.push(grid[i].id);
  }

  for (const recipe of RECIPES) {
    if (recipe.shapeless) {
      if (flatIds.length !== recipe.shapeless.length) continue;
      const pool = flatIds.slice();
      let ok = true;
      for (const req of recipe.shapeless) {
        const idx = pool.findIndex((id) => matchesCell(req, id));
        if (idx === -1) {
          ok = false;
          break;
        }
        pool.splice(idx, 1);
      }
      if (ok && pool.length === 0) {
        const def = getDef(recipe.output.id);
        return {
          recipe,
          output: {
            id: recipe.output.id,
            count: recipe.output.count,
            ...(def?.maxDurability != null ? { durability: def.maxDurability } : {}),
          },
        };
      }
    } else if (recipe.pattern) {
      if (matchPattern(recipe.pattern, trimmed, false) || matchPattern(recipe.pattern, trimmed, true)) {
        const def = getDef(recipe.output.id);
        return {
          recipe,
          output: {
            id: recipe.output.id,
            count: recipe.output.count,
            ...(def?.maxDurability != null ? { durability: def.maxDurability } : {}),
          },
        };
      }
    }
  }
  return null;
}

export function getRecipeIngredients(recipe) {
  if (recipe.shapeless) return recipe.shapeless.slice();
  const list = [];
  for (const row of recipe.pattern) {
    for (const cell of row) {
      if (cell != null) list.push(cell);
    }
  }
  return list;
}

export function getRecipeDimensions(recipe) {
  if (recipe.shapeless) {
    const n = recipe.shapeless.length;
    return n <= 4 ? { w: Math.min(2, n), h: Math.ceil(n / 2) } : { w: 3, h: Math.ceil(n / 3) };
  }
  return { w: recipe.pattern[0].length, h: recipe.pattern.length };
}

export function canCraftRecipe(recipe, inventory, gridSize = 3) {
  const dims = getRecipeDimensions(recipe);
  if (dims.w > gridSize || dims.h > gridSize) return false;
  if (recipe.shapeless && recipe.shapeless.length > gridSize * gridSize) return false;

  // Build available item count map
  const counts = new Map();
  for (const s of inventory.slots) {
    if (s && s.id) counts.set(s.id, (counts.get(s.id) || 0) + s.count);
  }

  for (const ing of getRecipeIngredients(recipe)) {
    const options = Array.isArray(ing) ? ing : [ing];
    const picked = options.find((id) => (counts.get(id) || 0) > 0);
    if (!picked) return false;
    counts.set(picked, counts.get(picked) - 1);
  }
  return true;
}

export function getCraftableRecipes(inventory, gridSize = 3) {
  return RECIPES.filter((r) => canCraftRecipe(r, inventory, gridSize));
}

export function craftFromInventory(recipe, inventory, gridSize = 3) {
  if (!canCraftRecipe(recipe, inventory, gridSize)) return false;
  const ingredients = getRecipeIngredients(recipe);
  for (const ing of ingredients) {
    const options = Array.isArray(ing) ? ing : [ing];
    const picked = options.find((id) => inventory.countItem(id) > 0);
    if (!picked) return false;
    inventory.removeItem(picked, 1);
  }
  const def = getDef(recipe.output.id);
  const leftover = inventory.addItem(
    recipe.output.id,
    recipe.output.count,
    def?.maxDurability != null ? def.maxDurability : null
  );
  return leftover === 0;
}
