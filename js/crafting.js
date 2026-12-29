import { BLOCK, ITEM } from './constants.js';
import { getDef } from './blocks.js';

const ANY_PLANKS = [BLOCK.OAK_PLANKS, BLOCK.BIRCH_PLANKS, BLOCK.SPRUCE_PLANKS, BLOCK.CHERRY_PLANKS];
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

  // v4.0 Complete Sandbox Recipes (Farming, Combat, Enchanting, Brewing, Redstone, Transport, Nether, End)
  { id: 'wood_hoe', pattern: [[ANY_PLANKS, ANY_PLANKS], [null, ITEM.STICK], [null, ITEM.STICK]], output: { id: ITEM.WOOD_HOE, count: 1 } },
  { id: 'stone_hoe', pattern: [[BLOCK.COBBLESTONE, BLOCK.COBBLESTONE], [null, ITEM.STICK], [null, ITEM.STICK]], output: { id: ITEM.STONE_HOE, count: 1 } },
  { id: 'iron_hoe', pattern: [[ITEM.IRON_INGOT, ITEM.IRON_INGOT], [null, ITEM.STICK], [null, ITEM.STICK]], output: { id: ITEM.IRON_HOE, count: 1 } },
  { id: 'diamond_hoe', pattern: [[ITEM.DIAMOND, ITEM.DIAMOND], [null, ITEM.STICK], [null, ITEM.STICK]], output: { id: ITEM.DIAMOND_HOE, count: 1 } },
  { id: 'bone_meal', shapeless: [ITEM.BONE], output: { id: ITEM.BONE_MEAL, count: 3 } },
  { id: 'sugar', shapeless: [BLOCK.SUGAR_CANE], output: { id: ITEM.SUGAR, count: 1 } },
  {
    id: 'bed',
    pattern: [
      [[BLOCK.WOOL_WHITE, BLOCK.WOOL_RED, BLOCK.WOOL_BLUE, BLOCK.WOOL_ORANGE], [BLOCK.WOOL_WHITE, BLOCK.WOOL_RED, BLOCK.WOOL_BLUE, BLOCK.WOOL_ORANGE], [BLOCK.WOOL_WHITE, BLOCK.WOOL_RED, BLOCK.WOOL_BLUE, BLOCK.WOOL_ORANGE]],
      [ANY_PLANKS, ANY_PLANKS, ANY_PLANKS],
    ],
    output: { id: BLOCK.BED, count: 1 },
  },
  {
    id: 'bow',
    pattern: [
      [null, ITEM.STICK, ITEM.STRING],
      [ITEM.STICK, null, ITEM.STRING],
      [null, ITEM.STICK, ITEM.STRING],
    ],
    output: { id: ITEM.BOW, count: 1 },
  },
  {
    id: 'arrow',
    pattern: [[ITEM.FLINT], [ITEM.STICK], [ITEM.FEATHER]],
    output: { id: ITEM.ARROW, count: 4 },
  },
  {
    id: 'shield',
    pattern: [
      [ANY_PLANKS, ITEM.IRON_INGOT, ANY_PLANKS],
      [ANY_PLANKS, ANY_PLANKS, ANY_PLANKS],
      [null, ANY_PLANKS, null],
    ],
    output: { id: ITEM.SHIELD, count: 1 },
  },
  {
    id: 'enchanting_table',
    pattern: [
      [null, ITEM.BOOK, null],
      [ITEM.DIAMOND, BLOCK.OBSIDIAN, ITEM.DIAMOND],
      [BLOCK.OBSIDIAN, BLOCK.OBSIDIAN, BLOCK.OBSIDIAN],
    ],
    output: { id: BLOCK.ENCHANTING_TABLE, count: 1 },
  },
  {
    id: 'anvil',
    pattern: [
      [BLOCK.IRON_BLOCK, BLOCK.IRON_BLOCK, BLOCK.IRON_BLOCK],
      [null, ITEM.IRON_INGOT, null],
      [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT],
    ],
    output: { id: BLOCK.ANVIL, count: 1 },
  },
  {
    id: 'brewing_stand',
    pattern: [
      [null, ITEM.BLAZE_ROD, null],
      [BLOCK.COBBLESTONE, BLOCK.COBBLESTONE, BLOCK.COBBLESTONE],
    ],
    output: { id: BLOCK.BREWING_STAND, count: 1 },
  },
  {
    id: 'glass_bottle',
    pattern: [
      [BLOCK.GLASS, null, BLOCK.GLASS],
      [null, BLOCK.GLASS, null],
    ],
    output: { id: ITEM.GLASS_BOTTLE, count: 3 },
  },
  { id: 'blaze_powder', shapeless: [ITEM.BLAZE_ROD], output: { id: ITEM.BLAZE_POWDER, count: 2 } },
  { id: 'magma_cream', shapeless: [ITEM.BLAZE_POWDER, ITEM.SLIME_BALL], output: { id: ITEM.MAGMA_CREAM, count: 1 } },
  { id: 'eye_of_ender', shapeless: [ITEM.ENDER_PEARL, ITEM.BLAZE_POWDER], output: { id: ITEM.EYE_OF_ENDER, count: 1 } },
  // Redstone Circuits
  { id: 'redstone_torch', pattern: [[ITEM.REDSTONE], [ITEM.STICK]], output: { id: BLOCK.REDSTONE_TORCH, count: 1 } },
  { id: 'lever', pattern: [[ITEM.STICK], [BLOCK.COBBLESTONE]], output: { id: BLOCK.LEVER, count: 1 } },
  { id: 'stone_button', shapeless: [BLOCK.STONE], output: { id: BLOCK.STONE_BUTTON, count: 1 } },
  { id: 'pressure_plate', pattern: [[BLOCK.STONE, BLOCK.STONE]], output: { id: BLOCK.PRESSURE_PLATE, count: 1 } },
  {
    id: 'repeater',
    pattern: [
      [BLOCK.REDSTONE_TORCH, ITEM.REDSTONE, BLOCK.REDSTONE_TORCH],
      [BLOCK.STONE, BLOCK.STONE, BLOCK.STONE],
    ],
    output: { id: BLOCK.REPEATER, count: 1 },
  },
  {
    id: 'redstone_lamp',
    pattern: [
      [null, ITEM.REDSTONE, null],
      [ITEM.REDSTONE, BLOCK.GLOWSTONE, ITEM.REDSTONE],
      [null, ITEM.REDSTONE, null],
    ],
    output: { id: BLOCK.REDSTONE_LAMP, count: 1 },
  },
  {
    id: 'piston',
    pattern: [
      [ANY_PLANKS, ANY_PLANKS, ANY_PLANKS],
      [BLOCK.COBBLESTONE, ITEM.IRON_INGOT, BLOCK.COBBLESTONE],
      [BLOCK.COBBLESTONE, ITEM.REDSTONE, BLOCK.COBBLESTONE],
    ],
    output: { id: BLOCK.PISTON, count: 1 },
  },
  { id: 'sticky_piston', pattern: [[ITEM.SLIME_BALL], [BLOCK.PISTON]], output: { id: BLOCK.STICKY_PISTON, count: 1 } },
  { id: 'redstone_wire_block', shapeless: [ITEM.REDSTONE], output: { id: BLOCK.REDSTONE_WIRE, count: 1 } },
  // Transport
  {
    id: 'rail',
    pattern: [
      [ITEM.IRON_INGOT, null, ITEM.IRON_INGOT],
      [ITEM.IRON_INGOT, ITEM.STICK, ITEM.IRON_INGOT],
      [ITEM.IRON_INGOT, null, ITEM.IRON_INGOT],
    ],
    output: { id: BLOCK.RAIL, count: 16 },
  },
  {
    id: 'powered_rail',
    pattern: [
      [ITEM.GOLD_INGOT, null, ITEM.GOLD_INGOT],
      [ITEM.GOLD_INGOT, ITEM.STICK, ITEM.GOLD_INGOT],
      [ITEM.GOLD_INGOT, ITEM.REDSTONE, ITEM.GOLD_INGOT],
    ],
    output: { id: BLOCK.POWERED_RAIL, count: 6 },
  },
  {
    id: 'minecart',
    pattern: [
      [ITEM.IRON_INGOT, null, ITEM.IRON_INGOT],
      [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT],
    ],
    output: { id: ITEM.MINECART, count: 1 },
  },
  {
    id: 'oak_boat',
    pattern: [
      [ANY_PLANKS, null, ANY_PLANKS],
      [ANY_PLANKS, ANY_PLANKS, ANY_PLANKS],
    ],
    output: { id: ITEM.OAK_BOAT, count: 1 },
  },
  // Nether / End / Decorative
  { id: 'quartz_block', pattern: [[ITEM.QUARTZ, ITEM.QUARTZ], [ITEM.QUARTZ, ITEM.QUARTZ]], output: { id: BLOCK.QUARTZ_BLOCK, count: 1 } },
  { id: 'nether_bricks', pattern: [[BLOCK.NETHERRACK, BLOCK.NETHERRACK], [BLOCK.NETHERRACK, BLOCK.NETHERRACK]], output: { id: BLOCK.NETHER_BRICKS, count: 4 } },
  { id: 'end_stone_bricks', pattern: [[BLOCK.END_STONE, BLOCK.END_STONE], [BLOCK.END_STONE, BLOCK.END_STONE]], output: { id: BLOCK.END_STONE_BRICKS, count: 4 } },
  { id: 'purpur_block', pattern: [[BLOCK.END_STONE, BLOCK.AMETHYST_BLOCK], [BLOCK.AMETHYST_BLOCK, BLOCK.END_STONE]], output: { id: BLOCK.PURPUR_BLOCK, count: 4 } },
  { id: 'snow_block_craft', pattern: [[ITEM.SNOWBALL, ITEM.SNOWBALL], [ITEM.SNOWBALL, ITEM.SNOWBALL]], output: { id: BLOCK.SNOW_BLOCK, count: 1 } },
  { id: 'chiseled_sandstone', pattern: [[BLOCK.SANDSTONE], [BLOCK.SANDSTONE]], output: { id: BLOCK.CHISELED_SANDSTONE, count: 2 } },

  // v5.0 Endgame & Vertical Progression Recipes
  {
    id: 'netherite_ingot',
    shapeless: [
      ITEM.NETHERITE_SCRAP, ITEM.NETHERITE_SCRAP, ITEM.NETHERITE_SCRAP, ITEM.NETHERITE_SCRAP,
      ITEM.GOLD_INGOT, ITEM.GOLD_INGOT, ITEM.GOLD_INGOT, ITEM.GOLD_INGOT,
    ],
    output: { id: ITEM.NETHERITE_INGOT, count: 1 },
  },
  {
    id: 'netherite_block',
    pattern: [
      [ITEM.NETHERITE_INGOT, ITEM.NETHERITE_INGOT, ITEM.NETHERITE_INGOT],
      [ITEM.NETHERITE_INGOT, ITEM.NETHERITE_INGOT, ITEM.NETHERITE_INGOT],
      [ITEM.NETHERITE_INGOT, ITEM.NETHERITE_INGOT, ITEM.NETHERITE_INGOT],
    ],
    output: { id: BLOCK.NETHERITE_BLOCK, count: 1 },
  },
  { id: 'netherite_ingots_from_block', shapeless: [BLOCK.NETHERITE_BLOCK], output: { id: ITEM.NETHERITE_INGOT, count: 9 } },
  {
    id: 'emerald_block',
    pattern: [
      [ITEM.EMERALD, ITEM.EMERALD, ITEM.EMERALD],
      [ITEM.EMERALD, ITEM.EMERALD, ITEM.EMERALD],
      [ITEM.EMERALD, ITEM.EMERALD, ITEM.EMERALD],
    ],
    output: { id: BLOCK.EMERALD_BLOCK, count: 1 },
  },
  { id: 'emeralds_from_block', shapeless: [BLOCK.EMERALD_BLOCK], output: { id: ITEM.EMERALD, count: 9 } },
  {
    id: 'smithing_table',
    pattern: [
      [ITEM.IRON_INGOT, ITEM.IRON_INGOT],
      [ANY_PLANKS, ANY_PLANKS],
      [ANY_PLANKS, ANY_PLANKS],
    ],
    output: { id: BLOCK.SMITHING_TABLE, count: 1 },
  },
  {
    id: 'netherite_upgrade_dup',
    pattern: [
      [ITEM.DIAMOND, ITEM.NETHERITE_UPGRADE, ITEM.DIAMOND],
      [ITEM.DIAMOND, BLOCK.NETHERRACK, ITEM.DIAMOND],
      [ITEM.DIAMOND, ITEM.DIAMOND, ITEM.DIAMOND],
    ],
    output: { id: ITEM.NETHERITE_UPGRADE, count: 2 },
  },
  {
    id: 'netherite_upgrade_forge',
    pattern: [
      [ITEM.DIAMOND, ITEM.GOLD_INGOT, ITEM.DIAMOND],
      [ITEM.DIAMOND, BLOCK.NETHERRACK, ITEM.DIAMOND],
      [ITEM.DIAMOND, ITEM.DIAMOND, ITEM.DIAMOND],
    ],
    output: { id: ITEM.NETHERITE_UPGRADE, count: 1 },
  },
  {
    id: 'shulker_box',
    pattern: [
      [ITEM.SHULKER_SHELL],
      [BLOCK.CHEST],
      [ITEM.SHULKER_SHELL],
    ],
    output: { id: BLOCK.SHULKER_BOX, count: 1 },
  },
  {
    id: 'beacon',
    pattern: [
      [BLOCK.GLASS, BLOCK.GLASS, BLOCK.GLASS],
      [BLOCK.GLASS, ITEM.NETHER_STAR, BLOCK.GLASS],
      [BLOCK.OBSIDIAN, BLOCK.OBSIDIAN, BLOCK.OBSIDIAN],
    ],
    output: { id: BLOCK.BEACON, count: 1 },
  },
  {
    id: 'firework_rocket',
    shapeless: [ITEM.PAPER, ITEM.GUNPOWDER],
    output: { id: ITEM.FIREWORK_ROCKET, count: 3 },
  },
  {
    id: 'end_rod',
    pattern: [
      [ITEM.BLAZE_ROD],
      [BLOCK.END_STONE],
    ],
    output: { id: BLOCK.END_ROD, count: 4 },
  },
  { id: 'wool_orange', shapeless: [BLOCK.WOOL_WHITE, ITEM.DYE_RED, BLOCK.DANDELION], output: { id: BLOCK.WOOL_ORANGE, count: 1 } },
  { id: 'oak_planks_from_sap', shapeless: [BLOCK.OAK_SAPLING, BLOCK.OAK_SAPLING], output: { id: ITEM.STICK, count: 1 } },
  { id: 'birch_planks_from_sap', shapeless: [BLOCK.BIRCH_SAPLING, BLOCK.BIRCH_SAPLING], output: { id: ITEM.STICK, count: 1 } },
  { id: 'spruce_planks_from_sap', shapeless: [BLOCK.SPRUCE_SAPLING, BLOCK.SPRUCE_SAPLING], output: { id: ITEM.STICK, count: 1 } },
  { id: 'nether_wart_block', pattern: [[ITEM.NETHER_WART, ITEM.NETHER_WART, ITEM.NETHER_WART], [ITEM.NETHER_WART, ITEM.NETHER_WART, ITEM.NETHER_WART], [ITEM.NETHER_WART, ITEM.NETHER_WART, ITEM.NETHER_WART]], output: { id: BLOCK.NETHER_WART_BLOCK, count: 1 } },
  { id: 'lapis_dye_blue', shapeless: [ITEM.LAPIS_LAZULI], output: { id: ITEM.DYE_BLUE, count: 2 } },
  { id: 'mossy_cobble', shapeless: [BLOCK.COBBLESTONE, BLOCK.TALL_GRASS], output: { id: BLOCK.MOSSY_COBBLESTONE, count: 1 } },
  { id: 'golden_apple_regen', shapeless: [BLOCK.GOLD_BLOCK, ITEM.GOLDEN_APPLE], output: { id: ITEM.POTION_REGEN, count: 1 } },
  { id: 'obsidian_from_lava_water', shapeless: [ITEM.WATER_BUCKET, ITEM.LAVA_BUCKET], output: { id: BLOCK.OBSIDIAN, count: 1 } },
  { id: 'basalt_craft', pattern: [[BLOCK.COBBLESTONE, BLOCK.COAL_BLOCK]], output: { id: BLOCK.BASALT, count: 2 } },
  { id: 'quartz_slab_alt', shapeless: [BLOCK.QUARTZ_BLOCK], output: { id: ITEM.QUARTZ, count: 4 } },
  { id: 'bone_meal_bread', shapeless: [ITEM.WHEAT, ITEM.WHEAT], output: { id: ITEM.WHEAT_SEEDS, count: 2 } },
  { id: 'egg_cookie', shapeless: [ITEM.WHEAT, ITEM.SUGAR, ITEM.EGG], output: { id: ITEM.BREAD, count: 3 } },
  { id: 'arrow_from_bone', pattern: [[ITEM.BONE], [ITEM.STICK], [ITEM.FEATHER]], output: { id: ITEM.ARROW, count: 4 } },
  { id: 'redstone_from_torch', shapeless: [BLOCK.REDSTONE_TORCH], output: { id: ITEM.REDSTONE, count: 1 } },
  { id: 'rail_curve_iron', pattern: [[ITEM.IRON_INGOT, ITEM.STICK, ITEM.IRON_INGOT]], output: { id: BLOCK.RAIL, count: 4 } },
  { id: 'glowstone_from_torch', pattern: [[BLOCK.TORCH, BLOCK.TORCH], [BLOCK.TORCH, BLOCK.TORCH]], output: { id: ITEM.GLOWSTONE_DUST, count: 2 } },
  { id: 'end_pearl_from_eye', shapeless: [ITEM.EYE_OF_ENDER], output: { id: ITEM.ENDER_PEARL, count: 1 } },
  { id: 'water_bottle_craft', shapeless: [ITEM.GLASS_BOTTLE, ITEM.WATER_BUCKET], output: { id: ITEM.WATER_BOTTLE, count: 1 } },
  { id: 'awkward_quick', shapeless: [ITEM.WATER_BOTTLE, ITEM.NETHER_WART], output: { id: ITEM.AWKWARD_POTION, count: 1 } },
  { id: 'sandstone_from_chiseled', shapeless: [BLOCK.CHISELED_SANDSTONE], output: { id: BLOCK.SANDSTONE, count: 1 } },
  { id: 'fire_res_cream', shapeless: [ITEM.MAGMA_CREAM, ITEM.IRON_INGOT], output: { id: BLOCK.MAGMA_BLOCK, count: 1 } },
  { id: 'spawner_deco_note', shapeless: [BLOCK.MOSSY_COBBLESTONE, ITEM.IRON_INGOT], output: { id: BLOCK.LANTERN, count: 1 } },
  // 0.3 pre-release Living World Recipes
  { id: 'cherry_planks', shapeless: [BLOCK.CHERRY_LOG], output: { id: BLOCK.CHERRY_PLANKS, count: 4 } },
  { id: 'jungle_planks', shapeless: [BLOCK.JUNGLE_LOG], output: { id: BLOCK.OAK_PLANKS, count: 4 } },
  { id: 'acacia_planks', shapeless: [BLOCK.ACACIA_LOG], output: { id: BLOCK.OAK_PLANKS, count: 4 } },
  { id: 'crimson_planks', shapeless: [BLOCK.CRIMSON_STEM], output: { id: BLOCK.OAK_PLANKS, count: 4 } },
  { id: 'warped_planks', shapeless: [BLOCK.WARPED_STEM], output: { id: BLOCK.OAK_PLANKS, count: 4 } },
  { id: 'bamboo_sticks', pattern: [[BLOCK.BAMBOO], [BLOCK.BAMBOO]], output: { id: ITEM.STICK, count: 1 } },
  {
    id: 'deepslate_bricks',
    pattern: [
      [BLOCK.DEEPSLATE, BLOCK.DEEPSLATE],
      [BLOCK.DEEPSLATE, BLOCK.DEEPSLATE],
    ],
    output: { id: BLOCK.DEEPSLATE_BRICKS, count: 4 },
  },
  {
    id: 'prismarine',
    pattern: [
      [ITEM.PRISMARINE_SHARD, ITEM.PRISMARINE_SHARD],
      [ITEM.PRISMARINE_SHARD, ITEM.PRISMARINE_SHARD],
    ],
    output: { id: BLOCK.PRISMARINE, count: 1 },
  },
  {
    id: 'dark_prismarine',
    pattern: [
      [ITEM.PRISMARINE_SHARD, ITEM.PRISMARINE_SHARD, ITEM.PRISMARINE_SHARD],
      [ITEM.PRISMARINE_SHARD, ITEM.INK_SAC, ITEM.PRISMARINE_SHARD],
      [ITEM.PRISMARINE_SHARD, ITEM.PRISMARINE_SHARD, ITEM.PRISMARINE_SHARD],
    ],
    output: { id: BLOCK.DARK_PRISMARINE, count: 1 },
  },
  {
    id: 'sea_lantern_craft',
    pattern: [
      [ITEM.PRISMARINE_SHARD, ITEM.PRISMARINE_CRYSTALS, ITEM.PRISMARINE_SHARD],
      [ITEM.PRISMARINE_CRYSTALS, ITEM.PRISMARINE_CRYSTALS, ITEM.PRISMARINE_CRYSTALS],
      [ITEM.PRISMARINE_SHARD, ITEM.PRISMARINE_CRYSTALS, ITEM.PRISMARINE_SHARD],
    ],
    output: { id: BLOCK.SEA_LANTERN, count: 1 },
  },
  {
    id: 'soul_lantern',
    pattern: [
      [null, ITEM.IRON_INGOT, null],
      [ITEM.IRON_INGOT, BLOCK.TORCH, ITEM.IRON_INGOT],
      [null, BLOCK.SOUL_SAND, null],
    ],
    output: { id: BLOCK.SOUL_LANTERN, count: 1 },
  },
  {
    id: 'recovery_compass',
    pattern: [
      [ITEM.ECHO_SHARD, ITEM.ECHO_SHARD, ITEM.ECHO_SHARD],
      [ITEM.ECHO_SHARD, ITEM.GOLD_INGOT, ITEM.ECHO_SHARD],
      [ITEM.ECHO_SHARD, ITEM.ECHO_SHARD, ITEM.ECHO_SHARD],
    ],
    output: { id: ITEM.RECOVERY_COMPASS, count: 1 },
  },
  {
    id: 'terracotta_craft',
    pattern: [
      [ITEM.CLAY_BALL, ITEM.CLAY_BALL],
      [ITEM.CLAY_BALL, ITEM.CLAY_BALL],
    ],
    output: { id: BLOCK.TERRACOTTA, count: 1 },
  },
  {
    id: 'bone_block',
    pattern: [
      [ITEM.BONE, ITEM.BONE, ITEM.BONE],
      [ITEM.BONE, ITEM.BONE, ITEM.BONE],
      [ITEM.BONE, ITEM.BONE, ITEM.BONE],
    ],
    output: { id: BLOCK.BONE_BLOCK, count: 1 },
  },
  { id: 'bones_from_block', shapeless: [BLOCK.BONE_BLOCK], output: { id: ITEM.BONE, count: 9 } },
  {
    id: 'gold_helmet',
    pattern: [
      [ITEM.GOLD_INGOT, ITEM.GOLD_INGOT, ITEM.GOLD_INGOT],
      [ITEM.GOLD_INGOT, null, ITEM.GOLD_INGOT],
    ],
    output: { id: ITEM.GOLD_HELMET, count: 1 },
  },
  {
    id: 'gold_chestplate',
    pattern: [
      [ITEM.GOLD_INGOT, null, ITEM.GOLD_INGOT],
      [ITEM.GOLD_INGOT, ITEM.GOLD_INGOT, ITEM.GOLD_INGOT],
      [ITEM.GOLD_INGOT, ITEM.GOLD_INGOT, ITEM.GOLD_INGOT],
    ],
    output: { id: ITEM.GOLD_CHESTPLATE, count: 1 },
  },
  {
    id: 'gold_leggings',
    pattern: [
      [ITEM.GOLD_INGOT, ITEM.GOLD_INGOT, ITEM.GOLD_INGOT],
      [ITEM.GOLD_INGOT, null, ITEM.GOLD_INGOT],
      [ITEM.GOLD_INGOT, null, ITEM.GOLD_INGOT],
    ],
    output: { id: ITEM.GOLD_LEGGINGS, count: 1 },
  },
  {
    id: 'gold_boots',
    pattern: [
      [ITEM.GOLD_INGOT, null, ITEM.GOLD_INGOT],
      [ITEM.GOLD_INGOT, null, ITEM.GOLD_INGOT],
    ],
    output: { id: ITEM.GOLD_BOOTS, count: 1 },
  },
  // 0.5 pre-release: Tricky Trials, Copper Age & Redstone+ Recipes
  {
    id: 'copper_block',
    pattern: [
      [ITEM.COPPER_INGOT, ITEM.COPPER_INGOT, ITEM.COPPER_INGOT],
      [ITEM.COPPER_INGOT, ITEM.COPPER_INGOT, ITEM.COPPER_INGOT],
      [ITEM.COPPER_INGOT, ITEM.COPPER_INGOT, ITEM.COPPER_INGOT],
    ],
    output: { id: BLOCK.COPPER_BLOCK, count: 1 },
  },
  { id: 'copper_ingots_from_block', shapeless: [BLOCK.COPPER_BLOCK], output: { id: ITEM.COPPER_INGOT, count: 9 } },
  {
    id: 'cut_copper',
    pattern: [
      [BLOCK.COPPER_BLOCK, BLOCK.COPPER_BLOCK],
      [BLOCK.COPPER_BLOCK, BLOCK.COPPER_BLOCK],
    ],
    output: { id: BLOCK.CUT_COPPER, count: 4 },
  },
  {
    id: 'copper_grate',
    pattern: [
      [null, BLOCK.COPPER_BLOCK, null],
      [BLOCK.COPPER_BLOCK, null, BLOCK.COPPER_BLOCK],
      [null, BLOCK.COPPER_BLOCK, null],
    ],
    output: { id: BLOCK.COPPER_GRATE, count: 4 },
  },
  {
    id: 'copper_bulb',
    pattern: [
      [null, BLOCK.COPPER_BLOCK, null],
      [BLOCK.COPPER_BLOCK, ITEM.BLAZE_ROD, BLOCK.COPPER_BLOCK],
      [null, ITEM.REDSTONE, null],
    ],
    output: { id: BLOCK.COPPER_BULB, count: 4 },
  },
  {
    id: 'lightning_rod',
    pattern: [[ITEM.COPPER_INGOT], [ITEM.COPPER_INGOT], [ITEM.COPPER_INGOT]],
    output: { id: BLOCK.LIGHTNING_ROD, count: 1 },
  },
  {
    id: 'tuff_bricks',
    pattern: [
      [BLOCK.TUFF, BLOCK.TUFF],
      [BLOCK.TUFF, BLOCK.TUFF],
    ],
    output: { id: BLOCK.TUFF_BRICKS, count: 4 },
  },
  { id: 'wind_charge_from_rod', shapeless: [ITEM.BREEZE_ROD], output: { id: ITEM.WIND_CHARGE, count: 4 } },
  {
    id: 'mace_heavy_core',
    pattern: [[ITEM.HEAVY_CORE], [ITEM.BREEZE_ROD]],
    output: { id: ITEM.MACE, count: 1 },
  },
  {
    id: 'crossbow',
    pattern: [
      [ITEM.STICK, ITEM.IRON_INGOT, ITEM.STICK],
      [ITEM.STRING, ITEM.STICK, ITEM.STRING],
      [null, ITEM.STICK, null],
    ],
    output: { id: ITEM.CROSSBOW, count: 1 },
  },
  {
    id: 'spectral_arrow',
    pattern: [
      [null, ITEM.GLOWSTONE_DUST, null],
      [ITEM.GLOWSTONE_DUST, ITEM.ARROW, ITEM.GLOWSTONE_DUST],
      [null, ITEM.GLOWSTONE_DUST, null],
    ],
    output: { id: ITEM.SPECTRAL_ARROW, count: 2 },
  },
  {
    id: 'observer',
    pattern: [
      [BLOCK.COBBLESTONE, BLOCK.COBBLESTONE, BLOCK.COBBLESTONE],
      [ITEM.REDSTONE, ITEM.REDSTONE, ITEM.QUARTZ],
      [BLOCK.COBBLESTONE, BLOCK.COBBLESTONE, BLOCK.COBBLESTONE],
    ],
    output: { id: BLOCK.OBSERVER, count: 1 },
  },
  {
    id: 'comparator',
    pattern: [
      [null, BLOCK.REDSTONE_TORCH, null],
      [BLOCK.REDSTONE_TORCH, ITEM.QUARTZ, BLOCK.REDSTONE_TORCH],
      [BLOCK.STONE, BLOCK.STONE, BLOCK.STONE],
    ],
    output: { id: BLOCK.COMPARATOR, count: 1 },
  },
  {
    id: 'dispenser',
    pattern: [
      [BLOCK.COBBLESTONE, BLOCK.COBBLESTONE, BLOCK.COBBLESTONE],
      [BLOCK.COBBLESTONE, ITEM.BOW, BLOCK.COBBLESTONE],
      [BLOCK.COBBLESTONE, ITEM.REDSTONE, BLOCK.COBBLESTONE],
    ],
    output: { id: BLOCK.DISPENSER, count: 1 },
  },
  {
    id: 'hopper',
    pattern: [
      [ITEM.IRON_INGOT, null, ITEM.IRON_INGOT],
      [ITEM.IRON_INGOT, BLOCK.CHEST, ITEM.IRON_INGOT],
      [null, ITEM.IRON_INGOT, null],
    ],
    output: { id: BLOCK.HOPPER, count: 1 },
  },
  {
    id: 'stonecutter',
    pattern: [
      [null, ITEM.IRON_INGOT, null],
      [BLOCK.STONE, BLOCK.STONE, BLOCK.STONE],
    ],
    output: { id: BLOCK.STONECUTTER, count: 1 },
  },
  // --- 1.0 Flagship Recipes (225+ total) ---
  { id: 'mangrove_planks', shapeless: [BLOCK.MANGROVE_LOG], output: { id: BLOCK.MANGROVE_PLANKS, count: 4 } },
  { id: 'packed_mud', shapeless: [BLOCK.MUD, ITEM.WHEAT], output: { id: BLOCK.PACKED_MUD, count: 1 } },
  {
    id: 'mud_bricks',
    pattern: [
      [BLOCK.PACKED_MUD, BLOCK.PACKED_MUD],
      [BLOCK.PACKED_MUD, BLOCK.PACKED_MUD],
    ],
    output: { id: BLOCK.MUD_BRICKS, count: 4 },
  },
  {
    id: 'packed_ice',
    pattern: [
      [BLOCK.ICE, BLOCK.ICE, BLOCK.ICE],
      [BLOCK.ICE, BLOCK.ICE, BLOCK.ICE],
      [BLOCK.ICE, BLOCK.ICE, BLOCK.ICE],
    ],
    output: { id: BLOCK.PACKED_ICE, count: 1 },
  },
  {
    id: 'blue_ice',
    pattern: [
      [BLOCK.PACKED_ICE, BLOCK.PACKED_ICE, BLOCK.PACKED_ICE],
      [BLOCK.PACKED_ICE, BLOCK.PACKED_ICE, BLOCK.PACKED_ICE],
      [BLOCK.PACKED_ICE, BLOCK.PACKED_ICE, BLOCK.PACKED_ICE],
    ],
    output: { id: BLOCK.BLUE_ICE, count: 1 },
  },
  {
    id: 'amethyst_block_from_shards',
    pattern: [
      [ITEM.AMETHYST_SHARD, ITEM.AMETHYST_SHARD],
      [ITEM.AMETHYST_SHARD, ITEM.AMETHYST_SHARD],
    ],
    output: { id: BLOCK.AMETHYST_BLOCK, count: 1 },
  },
  {
    id: 'crafter',
    pattern: [
      [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT],
      [ITEM.IRON_INGOT, BLOCK.CRAFTING_TABLE, ITEM.IRON_INGOT],
      [ITEM.REDSTONE, BLOCK.DISPENSER, ITEM.REDSTONE],
    ],
    output: { id: BLOCK.CRAFTER, count: 1 },
  },
  {
    id: 'conduit',
    pattern: [
      [ITEM.NAUTILUS_SHELL, ITEM.NAUTILUS_SHELL, ITEM.NAUTILUS_SHELL],
      [ITEM.NAUTILUS_SHELL, ITEM.HEART_OF_THE_SEA, ITEM.NAUTILUS_SHELL],
      [ITEM.NAUTILUS_SHELL, ITEM.NAUTILUS_SHELL, ITEM.NAUTILUS_SHELL],
    ],
    output: { id: BLOCK.CONDUIT, count: 1 },
  },
  {
    id: 'respawn_anchor',
    pattern: [
      [BLOCK.OBSIDIAN, BLOCK.OBSIDIAN, BLOCK.OBSIDIAN],
      [BLOCK.GLOWSTONE, BLOCK.GLOWSTONE, BLOCK.GLOWSTONE],
      [BLOCK.OBSIDIAN, BLOCK.OBSIDIAN, BLOCK.OBSIDIAN],
    ],
    output: { id: BLOCK.RESPAWN_ANCHOR, count: 1 },
  },
  {
    id: 'soul_campfire',
    pattern: [
      [null, ITEM.STICK, null],
      [ITEM.STICK, BLOCK.SOUL_SAND, ITEM.STICK],
      [BLOCK.OAK_LOG, BLOCK.OAK_LOG, BLOCK.OAK_LOG],
    ],
    output: { id: BLOCK.SOUL_CAMPFIRE, count: 1 },
  },
  {
    id: 'shears',
    pattern: [
      [null, ITEM.IRON_INGOT],
      [ITEM.IRON_INGOT, null],
    ],
    output: { id: ITEM.SHEARS, count: 1 },
  },
  {
    id: 'fishing_rod',
    pattern: [
      [null, null, ITEM.STICK],
      [null, ITEM.STICK, ITEM.STRING],
      [ITEM.STICK, null, ITEM.STRING],
    ],
    output: { id: ITEM.FISHING_ROD, count: 1 },
  },
  {
    id: 'carrot_on_stick',
    pattern: [
      [ITEM.FISHING_ROD, null],
      [null, ITEM.CARROT],
    ],
    output: { id: ITEM.CARROT_ON_STICK, count: 1 },
  },
  {
    id: 'warped_fungus_on_stick',
    pattern: [
      [ITEM.FISHING_ROD, null],
      [null, BLOCK.WARPED_WART_BLOCK],
    ],
    output: { id: ITEM.WARPED_FUNGUS_ON_STICK, count: 1 },
  },
  {
    id: 'wolf_armor',
    pattern: [
      [ITEM.ARMADILLO_SCUTE, null, null],
      [ITEM.ARMADILLO_SCUTE, ITEM.ARMADILLO_SCUTE, ITEM.ARMADILLO_SCUTE],
      [ITEM.ARMADILLO_SCUTE, null, ITEM.ARMADILLO_SCUTE],
    ],
    output: { id: ITEM.WOLF_ARMOR, count: 1 },
  },
  {
    id: 'turtle_helmet',
    pattern: [
      [ITEM.TURTLE_SCUTE, ITEM.TURTLE_SCUTE, ITEM.TURTLE_SCUTE],
      [ITEM.TURTLE_SCUTE, null, ITEM.TURTLE_SCUTE],
    ],
    output: { id: ITEM.TURTLE_HELMET, count: 1 },
  },
  {
    id: 'jukebox',
    pattern: [
      [BLOCK.OAK_PLANKS, BLOCK.OAK_PLANKS, BLOCK.OAK_PLANKS],
      [BLOCK.OAK_PLANKS, ITEM.DIAMOND, BLOCK.OAK_PLANKS],
      [BLOCK.OAK_PLANKS, BLOCK.OAK_PLANKS, BLOCK.OAK_PLANKS],
    ],
    output: { id: BLOCK.JUKEBOX, count: 1 },
  },
  {
    id: 'note_block',
    pattern: [
      [BLOCK.OAK_PLANKS, BLOCK.OAK_PLANKS, BLOCK.OAK_PLANKS],
      [BLOCK.OAK_PLANKS, ITEM.REDSTONE, BLOCK.OAK_PLANKS],
      [BLOCK.OAK_PLANKS, BLOCK.OAK_PLANKS, BLOCK.OAK_PLANKS],
    ],
    output: { id: BLOCK.NOTE_BLOCK, count: 1 },
  },
  {
    id: 'loom',
    pattern: [
      [ITEM.STRING, ITEM.STRING],
      [BLOCK.OAK_PLANKS, BLOCK.OAK_PLANKS],
    ],
    output: { id: BLOCK.LOOM, count: 1 },
  },
  {
    id: 'cartography_table',
    pattern: [
      [ITEM.PAPER, ITEM.PAPER],
      [BLOCK.OAK_PLANKS, BLOCK.OAK_PLANKS],
      [BLOCK.OAK_PLANKS, BLOCK.OAK_PLANKS],
    ],
    output: { id: BLOCK.CARTOGRAPHY_TABLE, count: 1 },
  },
  {
    id: 'lectern',
    pattern: [
      [BLOCK.OAK_SLAB, BLOCK.OAK_SLAB, BLOCK.OAK_SLAB],
      [null, BLOCK.BOOKSHELF, null],
      [null, BLOCK.OAK_SLAB, null],
    ],
    output: { id: BLOCK.LECTERN, count: 1 },
  },
  {
    id: 'composter',
    pattern: [
      [BLOCK.OAK_SLAB, null, BLOCK.OAK_SLAB],
      [BLOCK.OAK_SLAB, null, BLOCK.OAK_SLAB],
      [BLOCK.OAK_SLAB, BLOCK.OAK_SLAB, BLOCK.OAK_SLAB],
    ],
    output: { id: BLOCK.COMPOSTER, count: 1 },
  },
  {
    id: 'fletching_table',
    pattern: [
      [ITEM.FLINT, ITEM.FLINT],
      [BLOCK.BIRCH_PLANKS, BLOCK.BIRCH_PLANKS],
      [BLOCK.BIRCH_PLANKS, BLOCK.BIRCH_PLANKS],
    ],
    output: { id: BLOCK.FLETCHING_TABLE, count: 1 },
  },
  {
    id: 'blast_furnace',
    pattern: [
      [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT],
      [ITEM.IRON_INGOT, BLOCK.FURNACE, ITEM.IRON_INGOT],
      [BLOCK.STONE, BLOCK.STONE, BLOCK.STONE],
    ],
    output: { id: BLOCK.BLAST_FURNACE, count: 1 },
  },
  {
    id: 'smoker',
    pattern: [
      [null, BLOCK.OAK_LOG, null],
      [BLOCK.OAK_LOG, BLOCK.FURNACE, BLOCK.OAK_LOG],
      [null, BLOCK.OAK_LOG, null],
    ],
    output: { id: BLOCK.SMOKER, count: 1 },
  },
  {
    id: 'cauldron',
    pattern: [
      [ITEM.IRON_INGOT, null, ITEM.IRON_INGOT],
      [ITEM.IRON_INGOT, null, ITEM.IRON_INGOT],
      [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT],
    ],
    output: { id: BLOCK.CAULDRON, count: 1 },
  },
  {
    id: 'bell',
    pattern: [
      [ITEM.STICK, ITEM.STICK, ITEM.STICK],
      [BLOCK.STONE, ITEM.GOLD_INGOT, BLOCK.STONE],
      [BLOCK.STONE, null, BLOCK.STONE],
    ],
    output: { id: BLOCK.BELL, count: 1 },
  },
  {
    id: 'sign_oak',
    pattern: [
      [BLOCK.OAK_PLANKS, BLOCK.OAK_PLANKS, BLOCK.OAK_PLANKS],
      [BLOCK.OAK_PLANKS, BLOCK.OAK_PLANKS, BLOCK.OAK_PLANKS],
      [null, ITEM.STICK, null],
    ],
    output: { id: BLOCK.SIGN_OAK, count: 3 },
  },
  {
    id: 'item_frame',
    pattern: [
      [ITEM.STICK, ITEM.STICK, ITEM.STICK],
      [ITEM.STICK, ITEM.PAPER, ITEM.STICK],
      [ITEM.STICK, ITEM.STICK, ITEM.STICK],
    ],
    output: { id: BLOCK.ITEM_FRAME, count: 1 },
  },
  {
    id: 'armor_stand',
    pattern: [
      [ITEM.STICK, ITEM.STICK, ITEM.STICK],
      [null, ITEM.STICK, null],
      [ITEM.STICK, BLOCK.STONE_SLAB, ITEM.STICK],
    ],
    output: { id: BLOCK.ARMOR_STAND, count: 1 },
  },
  {
    id: 'book_and_quill',
    shapeless: [ITEM.BOOK, ITEM.INK_SAC, ITEM.FEATHER],
    output: { id: ITEM.BOOK_AND_QUILL, count: 1 },
  },
  {
    id: 'lead',
    pattern: [
      [ITEM.STRING, ITEM.STRING, null],
      [ITEM.STRING, ITEM.SLIME_BALL, null],
      [null, null, ITEM.STRING],
    ],
    output: { id: ITEM.LEAD, count: 2 },
  },
  {
    id: 'concrete_powder_white',
    shapeless: [BLOCK.SAND, BLOCK.SAND, BLOCK.GRAVEL, BLOCK.GRAVEL],
    output: { id: BLOCK.CONCRETE_POWDER_WHITE, count: 8 },
  },
  {
    id: 'concrete_powder_cyan',
    shapeless: [BLOCK.SAND, BLOCK.SAND, BLOCK.GRAVEL, ITEM.DYE_BLUE],
    output: { id: BLOCK.CONCRETE_POWDER_CYAN, count: 8 },
  },
  {
    id: 'chest_boat',
    shapeless: [ITEM.OAK_BOAT, BLOCK.CHEST],
    output: { id: ITEM.CHEST_BOAT, count: 1 },
  },
  {
    id: 'chest_minecart',
    shapeless: [ITEM.MINECART, BLOCK.CHEST],
    output: { id: ITEM.CHEST_MINECART, count: 1 },
  },
  {
    id: 'tnt_minecart',
    shapeless: [ITEM.MINECART, BLOCK.TNT],
    output: { id: ITEM.TNT_MINECART, count: 1 },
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
