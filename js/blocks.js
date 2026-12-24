import { BLOCK, ITEM, MAX_STACK, TOOL_TIER } from './constants.js';

export const BLOCK_DEFS = {
  [BLOCK.AIR]: {
    name: 'Air', solid: false, transparent: true, liquid: false, cross: false,
    hardness: 0, tool: 'none', minTier: 0, drop: null, light: 0, flammable: false,
    gravity: false, interactive: false, textures: null, sound: 'stone',
  },
  [BLOCK.BEDROCK]: {
    name: 'Bedrock', solid: true, transparent: false, liquid: false, cross: false,
    hardness: Infinity, tool: 'none', minTier: 99, drop: null, light: 0, flammable: false,
    gravity: false, interactive: false, textures: { all: 'bedrock' }, sound: 'stone',
  },
  [BLOCK.STONE]: {
    name: 'Stone', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.8, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.COBBLESTONE, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'stone' }, sound: 'stone',
  },
  [BLOCK.COBBLESTONE]: {
    name: 'Cobblestone', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.0, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.COBBLESTONE, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'cobblestone' }, sound: 'stone',
  },
  [BLOCK.DIRT]: {
    name: 'Dirt', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.65, tool: 'shovel', minTier: 0, drop: BLOCK.DIRT, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'dirt' }, sound: 'dirt',
  },
  [BLOCK.GRASS]: {
    name: 'Grass Block', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.75, tool: 'shovel', minTier: 0, drop: BLOCK.DIRT, light: 0,
    flammable: false, gravity: false, interactive: false,
    textures: { top: 'grass_top', bottom: 'dirt', side: 'grass_side' },
    biomeTint: 'grass', sound: 'grass',
  },
  [BLOCK.SAND]: {
    name: 'Sand', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.6, tool: 'shovel', minTier: 0, drop: BLOCK.SAND, light: 0,
    flammable: false, gravity: true, interactive: false, textures: { all: 'sand' }, sound: 'sand',
  },
  [BLOCK.SANDSTONE]: {
    name: 'Sandstone', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.2, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.SANDSTONE, light: 0,
    flammable: false, gravity: false, interactive: false,
    textures: { top: 'sandstone_top', bottom: 'sandstone_top', side: 'sandstone_side' }, sound: 'stone',
  },
  [BLOCK.GRAVEL]: {
    name: 'Gravel', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.7, tool: 'shovel', minTier: 0, drop: { id: BLOCK.GRAVEL, alt: ITEM.FLINT, altChance: 0.12 },
    light: 0, flammable: false, gravity: true, interactive: false, textures: { all: 'gravel' }, sound: 'sand',
  },
  [BLOCK.WATER]: {
    name: 'Water', solid: false, transparent: true, liquid: true, cross: false,
    hardness: Infinity, tool: 'none', minTier: 99, drop: null, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'water' },
    biomeTint: 'water', sound: 'water',
  },
  [BLOCK.LAVA]: {
    name: 'Lava', solid: false, transparent: true, liquid: true, cross: false,
    hardness: Infinity, tool: 'none', minTier: 99, drop: null, light: 15, lightRGB: [15, 6, 1],
    flammable: false, gravity: false, interactive: false, textures: { all: 'lava' }, sound: 'water',
  },
  [BLOCK.OAK_LOG]: {
    name: 'Oak Log', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.0, tool: 'axe', minTier: 0, drop: BLOCK.OAK_LOG, light: 0,
    flammable: true, gravity: false, interactive: false,
    textures: { top: 'oak_log_top', bottom: 'oak_log_top', side: 'oak_log_side' }, sound: 'wood',
  },
  [BLOCK.OAK_PLANKS]: {
    name: 'Oak Planks', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.5, tool: 'axe', minTier: 0, drop: BLOCK.OAK_PLANKS, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'oak_planks' }, sound: 'wood',
  },
  [BLOCK.OAK_LEAVES]: {
    name: 'Oak Leaves', solid: true, transparent: true, liquid: false, cross: false,
    hardness: 0.25, tool: 'none', minTier: 0, drop: { id: ITEM.APPLE, chance: 0.08 }, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'oak_leaves' },
    biomeTint: 'foliage', sound: 'grass',
  },
  [BLOCK.BIRCH_LOG]: {
    name: 'Birch Log', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.0, tool: 'axe', minTier: 0, drop: BLOCK.BIRCH_LOG, light: 0,
    flammable: true, gravity: false, interactive: false,
    textures: { top: 'birch_log_top', bottom: 'birch_log_top', side: 'birch_log_side' }, sound: 'wood',
  },
  [BLOCK.BIRCH_PLANKS]: {
    name: 'Birch Planks', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.5, tool: 'axe', minTier: 0, drop: BLOCK.BIRCH_PLANKS, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'birch_planks' }, sound: 'wood',
  },
  [BLOCK.BIRCH_LEAVES]: {
    name: 'Birch Leaves', solid: true, transparent: true, liquid: false, cross: false,
    hardness: 0.25, tool: 'none', minTier: 0, drop: { id: ITEM.APPLE, chance: 0.06 }, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'birch_leaves' },
    biomeTint: 'foliage', sound: 'grass',
  },
  [BLOCK.SPRUCE_LOG]: {
    name: 'Spruce Log', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.0, tool: 'axe', minTier: 0, drop: BLOCK.SPRUCE_LOG, light: 0,
    flammable: true, gravity: false, interactive: false,
    textures: { top: 'spruce_log_top', bottom: 'spruce_log_top', side: 'spruce_log_side' }, sound: 'wood',
  },
  [BLOCK.SPRUCE_PLANKS]: {
    name: 'Spruce Planks', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.5, tool: 'axe', minTier: 0, drop: BLOCK.SPRUCE_PLANKS, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'spruce_planks' }, sound: 'wood',
  },
  [BLOCK.SPRUCE_LEAVES]: {
    name: 'Spruce Leaves', solid: true, transparent: true, liquid: false, cross: false,
    hardness: 0.25, tool: 'none', minTier: 0, drop: null, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'spruce_leaves' },
    biomeTint: 'foliage', sound: 'grass',
  },
  [BLOCK.GLASS]: {
    name: 'Glass', solid: true, transparent: true, liquid: false, cross: false,
    hardness: 0.35, tool: 'none', minTier: 0, drop: null, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'glass' }, sound: 'glass',
  },
  [BLOCK.BRICKS]: {
    name: 'Bricks', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.0, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.BRICKS, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'bricks' }, sound: 'stone',
  },
  [BLOCK.COAL_ORE]: {
    name: 'Coal Ore', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.6, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: ITEM.COAL, xp: 1, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'coal_ore' }, sound: 'stone',
  },
  [BLOCK.IRON_ORE]: {
    name: 'Iron Ore', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 3.0, tool: 'pickaxe', minTier: TOOL_TIER.STONE, drop: BLOCK.IRON_ORE, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'iron_ore' }, sound: 'stone',
  },
  [BLOCK.GOLD_ORE]: {
    name: 'Gold Ore', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 3.2, tool: 'pickaxe', minTier: TOOL_TIER.IRON, drop: BLOCK.GOLD_ORE, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'gold_ore' }, sound: 'stone',
  },
  [BLOCK.DIAMOND_ORE]: {
    name: 'Diamond Ore', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 3.6, tool: 'pickaxe', minTier: TOOL_TIER.IRON, drop: ITEM.DIAMOND, xp: 4, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'diamond_ore' }, sound: 'stone',
  },
  [BLOCK.REDSTONE_ORE]: {
    name: 'Redstone Ore', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 3.0, tool: 'pickaxe', minTier: TOOL_TIER.IRON, drop: { id: ITEM.REDSTONE, min: 3, max: 5 }, xp: 2, light: 4, lightRGB: [10, 2, 2],
    flammable: false, gravity: false, interactive: false, textures: { all: 'redstone_ore' }, sound: 'stone',
  },
  [BLOCK.EMERALD_ORE]: {
    name: 'Emerald Ore', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 3.6, tool: 'pickaxe', minTier: TOOL_TIER.IRON, drop: ITEM.EMERALD, xp: 5, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'emerald_ore' }, sound: 'stone',
  },
  [BLOCK.COAL_BLOCK]: {
    name: 'Block of Coal', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 3.2, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.COAL_BLOCK, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'coal_block' }, sound: 'stone',
  },
  [BLOCK.IRON_BLOCK]: {
    name: 'Block of Iron', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 4.0, tool: 'pickaxe', minTier: TOOL_TIER.STONE, drop: BLOCK.IRON_BLOCK, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'iron_block' }, sound: 'stone',
  },
  [BLOCK.GOLD_BLOCK]: {
    name: 'Block of Gold', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 3.0, tool: 'pickaxe', minTier: TOOL_TIER.IRON, drop: BLOCK.GOLD_BLOCK, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'gold_block' }, sound: 'stone',
  },
  [BLOCK.DIAMOND_BLOCK]: {
    name: 'Block of Diamond', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 4.5, tool: 'pickaxe', minTier: TOOL_TIER.IRON, drop: BLOCK.DIAMOND_BLOCK, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'diamond_block' }, sound: 'stone',
  },
  [BLOCK.CRAFTING_TABLE]: {
    name: 'Crafting Table', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.0, tool: 'axe', minTier: 0, drop: BLOCK.CRAFTING_TABLE, light: 0,
    flammable: true, gravity: false, interactive: true,
    textures: { top: 'crafting_top', bottom: 'oak_planks', side: 'crafting_side', front: 'crafting_front' }, sound: 'wood',
  },
  [BLOCK.FURNACE]: {
    name: 'Furnace', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.8, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.FURNACE, light: 0,
    flammable: false, gravity: false, interactive: true,
    textures: { top: 'furnace_top', bottom: 'furnace_top', side: 'furnace_side', front: 'furnace_front' }, sound: 'stone',
  },
  [BLOCK.FURNACE_LIT]: {
    name: 'Lit Furnace', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.8, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.FURNACE, light: 13, lightRGB: [14, 9, 4],
    flammable: false, gravity: false, interactive: true,
    textures: { top: 'furnace_top', bottom: 'furnace_top', side: 'furnace_side', front: 'furnace_front_lit' }, sound: 'stone',
  },
  [BLOCK.CHEST]: {
    name: 'Chest', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.2, tool: 'axe', minTier: 0, drop: BLOCK.CHEST, light: 0,
    flammable: true, gravity: false, interactive: true,
    textures: { top: 'chest_top', bottom: 'chest_top', side: 'chest_side', front: 'chest_front' }, sound: 'wood',
  },
  [BLOCK.TORCH]: {
    name: 'Torch', solid: false, transparent: true, liquid: false, cross: false, model: 'torch',
    hardness: 0.05, tool: 'none', minTier: 0, drop: BLOCK.TORCH, light: 14, lightRGB: [15, 11, 5],
    flammable: false, gravity: false, interactive: false, textures: { all: 'torch' }, sound: 'wood',
  },
  [BLOCK.TNT]: {
    name: 'TNT', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.1, tool: 'none', minTier: 0, drop: BLOCK.TNT, light: 0,
    flammable: true, gravity: false, interactive: true,
    textures: { top: 'tnt_top', bottom: 'tnt_bottom', side: 'tnt_side' }, sound: 'grass',
  },
  [BLOCK.OBSIDIAN]: {
    name: 'Obsidian', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 14.0, tool: 'pickaxe', minTier: TOOL_TIER.DIAMOND, drop: BLOCK.OBSIDIAN, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'obsidian' }, sound: 'stone',
  },
  [BLOCK.NETHERRACK]: {
    name: 'Netherrack', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.7, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.NETHERRACK, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'netherrack' }, sound: 'stone',
  },
  [BLOCK.GLOWSTONE]: {
    name: 'Glowstone', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.5, tool: 'none', minTier: 0, drop: { id: ITEM.GLOWSTONE_DUST, min: 2, max: 4 }, light: 15, lightRGB: [15, 13, 8],
    flammable: false, gravity: false, interactive: false, textures: { all: 'glowstone' }, sound: 'glass',
  },
  [BLOCK.SNOW_BLOCK]: {
    name: 'Snow Block', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.4, tool: 'shovel', minTier: 0, drop: BLOCK.SNOW_BLOCK, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'snow' }, sound: 'snow',
  },
  [BLOCK.ICE]: {
    name: 'Ice', solid: true, transparent: true, liquid: false, cross: false, friction: 0.14,
    hardness: 0.5, tool: 'pickaxe', minTier: 0, drop: null, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'ice' }, sound: 'glass',
  },
  [BLOCK.CLAY]: {
    name: 'Clay Block', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.7, tool: 'shovel', minTier: 0, drop: { id: ITEM.CLAY_BALL, count: 4 }, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'clay' }, sound: 'dirt',
  },
  [BLOCK.CACTUS]: {
    name: 'Cactus', solid: true, transparent: true, liquid: false, cross: false,
    hardness: 0.45, tool: 'none', minTier: 0, drop: BLOCK.CACTUS, light: 0,
    flammable: true, gravity: false, interactive: false,
    textures: { top: 'cactus_top', bottom: 'cactus_top', side: 'cactus_side' }, sound: 'grass',
  },
  [BLOCK.SUGAR_CANE]: {
    name: 'Sugar Cane', solid: false, transparent: true, liquid: false, cross: true,
    hardness: 0.05, tool: 'none', minTier: 0, drop: BLOCK.SUGAR_CANE, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'sugar_cane' }, sound: 'grass',
  },
  [BLOCK.TALL_GRASS]: {
    name: 'Tall Grass', solid: false, transparent: true, liquid: false, cross: true,
    hardness: 0.05, tool: 'none', minTier: 0, drop: { id: ITEM.WHEAT, chance: 0.25 }, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'tall_grass' },
    biomeTint: 'grass', sound: 'grass',
  },
  [BLOCK.POPPY]: {
    name: 'Poppy', solid: false, transparent: true, liquid: false, cross: true,
    hardness: 0.05, tool: 'none', minTier: 0, drop: BLOCK.POPPY, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'poppy' }, sound: 'grass',
  },
  [BLOCK.DANDELION]: {
    name: 'Dandelion', solid: false, transparent: true, liquid: false, cross: true,
    hardness: 0.05, tool: 'none', minTier: 0, drop: BLOCK.DANDELION, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'dandelion' }, sound: 'grass',
  },
  [BLOCK.BOOKSHELF]: {
    name: 'Bookshelf', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.5, tool: 'axe', minTier: 0, drop: { id: ITEM.BOOK, count: 3 }, light: 0,
    flammable: true, gravity: false, interactive: false,
    textures: { top: 'oak_planks', bottom: 'oak_planks', side: 'bookshelf' }, sound: 'wood',
  },
  [BLOCK.WOOL_WHITE]: {
    name: 'White Wool', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.75, tool: 'none', minTier: 0, drop: BLOCK.WOOL_WHITE, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'wool_white' }, sound: 'grass',
  },
  [BLOCK.WOOL_RED]: {
    name: 'Red Wool', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.75, tool: 'none', minTier: 0, drop: BLOCK.WOOL_RED, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'wool_red' }, sound: 'grass',
  },
  [BLOCK.WOOL_BLUE]: {
    name: 'Blue Wool', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.75, tool: 'none', minTier: 0, drop: BLOCK.WOOL_BLUE, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'wool_blue' }, sound: 'grass',
  },
  [BLOCK.FARMLAND]: {
    name: 'Farmland', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.65, tool: 'shovel', minTier: 0, drop: BLOCK.DIRT, light: 0,
    flammable: false, gravity: false, interactive: false,
    textures: { top: 'farmland_top', bottom: 'dirt', side: 'dirt' }, sound: 'dirt',
  },
  [BLOCK.LADDER]: {
    name: 'Ladder', solid: false, transparent: true, liquid: false, cross: false, model: 'ladder',
    hardness: 0.4, tool: 'axe', minTier: 0, drop: BLOCK.LADDER, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'ladder' }, sound: 'wood',
  },
  [BLOCK.SEA_LANTERN]: {
    name: 'Sea Lantern', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.6, tool: 'pickaxe', minTier: 0, drop: BLOCK.SEA_LANTERN, light: 15, lightRGB: [7, 15, 15],
    flammable: false, gravity: false, interactive: false, textures: { all: 'sea_lantern' }, sound: 'glass',
  },
  [BLOCK.AMETHYST_BLOCK]: {
    name: 'Amethyst Block', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.5, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.AMETHYST_BLOCK, light: 11, lightRGB: [11, 4, 15],
    flammable: false, gravity: false, interactive: false, textures: { all: 'amethyst_block' }, sound: 'glass',
  },
  [BLOCK.HAY_BALE]: {
    name: 'Hay Bale', solid: true, transparent: false, liquid: false, cross: false, fallMult: 0.2,
    hardness: 0.6, tool: 'none', minTier: 0, drop: BLOCK.HAY_BALE, light: 0,
    flammable: true, gravity: false, interactive: false,
    textures: { top: 'hay_top', bottom: 'hay_top', side: 'hay_side' }, sound: 'grass',
  },
  [BLOCK.COBWEB]: {
    name: 'Cobweb', solid: false, transparent: true, liquid: false, cross: true, cobweb: true,
    hardness: 2.0, tool: 'sword', minTier: 0, drop: ITEM.STRING, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'cobweb' }, sound: 'grass',
  },
  [BLOCK.SOUL_SAND]: {
    name: 'Soul Sand', solid: true, transparent: false, liquid: false, cross: false, walkMult: 0.55,
    hardness: 0.6, tool: 'shovel', minTier: 0, drop: BLOCK.SOUL_SAND, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'soul_sand' }, sound: 'sand',
  },
  [BLOCK.MAGMA_BLOCK]: {
    name: 'Magma Block', solid: true, transparent: false, liquid: false, cross: false, hotFloor: true,
    hardness: 1.2, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.MAGMA_BLOCK, light: 9, lightRGB: [12, 4, 1],
    flammable: false, gravity: false, interactive: false, textures: { all: 'magma_block' }, sound: 'stone',
  },
  [BLOCK.CAMPFIRE]: {
    name: 'Campfire', solid: true, transparent: true, liquid: false, cross: false, model: 'campfire',
    hardness: 1.5, tool: 'axe', minTier: 0, drop: BLOCK.CAMPFIRE, light: 15, lightRGB: [15, 9, 3],
    flammable: false, gravity: false, interactive: false,
    textures: { all: 'campfire_log', side: 'campfire_log', top: 'campfire_fire' }, sound: 'wood',
  },
  [BLOCK.OAK_SLAB]: {
    name: 'Oak Slab', solid: true, transparent: true, liquid: false, cross: false, model: 'slab', halfHeight: 0.5,
    hardness: 1.4, tool: 'axe', minTier: 0, drop: BLOCK.OAK_SLAB, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'oak_planks' }, sound: 'wood',
  },
  [BLOCK.STONE_SLAB]: {
    name: 'Stone Slab', solid: true, transparent: true, liquid: false, cross: false, model: 'slab', halfHeight: 0.5,
    hardness: 1.8, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.STONE_SLAB, light: 0,
    flammable: false, gravity: false, interactive: false,
    textures: { top: 'stone_slab_top', bottom: 'stone_slab_top', side: 'stone_slab_side' }, sound: 'stone',
  },
  [BLOCK.OAK_DOOR_CLOSED]: {
    name: 'Oak Door', solid: true, transparent: true, liquid: false, cross: false, model: 'door_closed',
    hardness: 1.8, tool: 'axe', minTier: 0, drop: BLOCK.OAK_DOOR_CLOSED, light: 0,
    flammable: true, gravity: false, interactive: true, textures: { all: 'oak_door' }, sound: 'wood',
  },
  [BLOCK.OAK_DOOR_OPEN]: {
    name: 'Oak Door (Open)', solid: false, transparent: true, liquid: false, cross: false, model: 'door_open',
    hardness: 1.8, tool: 'axe', minTier: 0, drop: BLOCK.OAK_DOOR_CLOSED, light: 0,
    flammable: true, gravity: false, interactive: true, textures: { all: 'oak_door' }, sound: 'wood',
  },
  [BLOCK.OAK_FENCE]: {
    name: 'Oak Fence', solid: true, transparent: true, liquid: false, cross: false, model: 'fence',
    hardness: 1.6, tool: 'axe', minTier: 0, drop: BLOCK.OAK_FENCE, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'oak_planks' }, sound: 'wood',
  },
  [BLOCK.LANTERN]: {
    name: 'Lantern', solid: false, transparent: true, liquid: false, cross: false, model: 'lantern',
    hardness: 0.8, tool: 'pickaxe', minTier: 0, drop: BLOCK.LANTERN, light: 15, lightRGB: [15, 12, 6],
    flammable: false, gravity: false, interactive: false, textures: { all: 'lantern' }, sound: 'stone',
  },
  [BLOCK.PALE_OAK_LOG]: {
    name: 'Pale Oak Log', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.0, tool: 'axe', minTier: 0, drop: BLOCK.PALE_OAK_LOG, light: 0,
    flammable: true, gravity: false, interactive: false,
    textures: { top: 'pale_oak_log_top', bottom: 'pale_oak_log_top', side: 'pale_oak_log_side' }, sound: 'wood',
  },
  [BLOCK.PALE_OAK_LEAVES]: {
    name: 'Pale Oak Leaves', solid: true, transparent: true, liquid: false, cross: false,
    hardness: 0.25, tool: 'none', minTier: 0, drop: null, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'pale_oak_leaves' },
    biomeTint: 'foliage', sound: 'grass',
  },
  [BLOCK.SLIME_BLOCK]: {
    name: 'Slime Block', solid: true, transparent: true, liquid: false, cross: false, bouncy: true,
    hardness: 0.15, tool: 'none', minTier: 0, drop: BLOCK.SLIME_BLOCK, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'slime_block' }, sound: 'grass',
  },
};

const TOOL_SPECS = [
  ['WOOD', TOOL_TIER.WOOD, 59, 2.0, 0],
  ['STONE', TOOL_TIER.STONE, 131, 4.0, 1],
  ['IRON', TOOL_TIER.IRON, 250, 6.0, 2],
  ['DIAMOND', TOOL_TIER.DIAMOND, 1561, 8.0, 3],
];

export const ITEM_DEFS = {
  [ITEM.STICK]: { name: 'Stick', stack: MAX_STACK },
  [ITEM.COAL]: { name: 'Coal', stack: MAX_STACK },
  [ITEM.CHARCOAL]: { name: 'Charcoal', stack: MAX_STACK },
  [ITEM.IRON_INGOT]: { name: 'Iron Ingot', stack: MAX_STACK },
  [ITEM.GOLD_INGOT]: { name: 'Gold Ingot', stack: MAX_STACK },
  [ITEM.DIAMOND]: { name: 'Diamond', stack: MAX_STACK },
  [ITEM.EMERALD]: { name: 'Emerald', stack: MAX_STACK },
  [ITEM.REDSTONE]: { name: 'Redstone Dust', stack: MAX_STACK },
  [ITEM.CLAY_BALL]: { name: 'Clay Ball', stack: MAX_STACK },
  [ITEM.BRICK]: { name: 'Brick', stack: MAX_STACK },
  [ITEM.WHEAT]: { name: 'Wheat', stack: MAX_STACK },
  [ITEM.BREAD]: { name: 'Bread', stack: MAX_STACK, food: 5, saturation: 6 },
  [ITEM.APPLE]: { name: 'Apple', stack: MAX_STACK, food: 4, saturation: 2.4 },
  [ITEM.RAW_PORK]: { name: 'Raw Porkchop', stack: MAX_STACK, food: 3, saturation: 1.8 },
  [ITEM.COOKED_PORK]: { name: 'Cooked Porkchop', stack: MAX_STACK, food: 8, saturation: 12.8 },
  [ITEM.RAW_BEEF]: { name: 'Raw Beef', stack: MAX_STACK, food: 3, saturation: 1.8 },
  [ITEM.COOKED_BEEF]: { name: 'Steak', stack: MAX_STACK, food: 8, saturation: 12.8 },
  [ITEM.RAW_CHICKEN]: { name: 'Raw Chicken', stack: MAX_STACK, food: 2, saturation: 1.2 },
  [ITEM.COOKED_CHICKEN]: { name: 'Cooked Chicken', stack: MAX_STACK, food: 6, saturation: 7.2 },
  [ITEM.ROTTEN_FLESH]: { name: 'Rotten Flesh', stack: MAX_STACK, food: 4, saturation: 0.8 },
  [ITEM.GUNPOWDER]: { name: 'Gunpowder', stack: MAX_STACK },
  [ITEM.BONE]: { name: 'Bone', stack: MAX_STACK },
  [ITEM.STRING]: { name: 'String', stack: MAX_STACK },
  [ITEM.FEATHER]: { name: 'Feather', stack: MAX_STACK },
  [ITEM.FLINT]: { name: 'Flint', stack: MAX_STACK },
  [ITEM.FLINT_AND_STEEL]: { name: 'Flint and Steel', stack: 1, maxDurability: 64 },
  [ITEM.BUCKET]: { name: 'Bucket', stack: 16 },
  [ITEM.WATER_BUCKET]: { name: 'Water Bucket', stack: 1 },
  [ITEM.LAVA_BUCKET]: { name: 'Lava Bucket', stack: 1 },
  [ITEM.BOOK]: { name: 'Book', stack: MAX_STACK },
  [ITEM.GLOWSTONE_DUST]: { name: 'Glowstone Dust', stack: MAX_STACK },
  [ITEM.PAPER]: { name: 'Paper', stack: MAX_STACK },
  [ITEM.DYE_RED]: { name: 'Red Dye', stack: MAX_STACK },
  [ITEM.DYE_BLUE]: { name: 'Blue Dye', stack: MAX_STACK },
  [ITEM.MACE]: { name: 'Mace', stack: 1, toolType: 'mace', maxDurability: 500, speedMult: 1.5, attackDamage: 6, smashBonus: true },
  [ITEM.SPYGLASS]: { name: 'Spyglass', stack: 1, zoom: true },
  [ITEM.GOLDEN_APPLE]: { name: 'Golden Apple', stack: MAX_STACK, food: 8, saturation: 12, heal: 6 },
  [ITEM.ENDER_PEARL]: { name: 'Ender Pearl', stack: 16, enderPearl: true },
  [ITEM.SLIME_BALL]: { name: 'Slime Ball', stack: MAX_STACK },
};

for (const [mat, tier, durability, speedMult, dmgBonus] of TOOL_SPECS) {
  const label = mat.charAt(0) + mat.slice(1).toLowerCase();
  ITEM_DEFS[ITEM[`${mat}_PICKAXE`]] = {
    name: `${label} Pickaxe`, stack: 1, toolType: 'pickaxe', tier,
    maxDurability: durability, speedMult, attackDamage: 2 + dmgBonus,
  };
  ITEM_DEFS[ITEM[`${mat}_AXE`]] = {
    name: `${label} Axe`, stack: 1, toolType: 'axe', tier,
    maxDurability: durability, speedMult, attackDamage: 3 + dmgBonus,
  };
  ITEM_DEFS[ITEM[`${mat}_SHOVEL`]] = {
    name: `${label} Shovel`, stack: 1, toolType: 'shovel', tier,
    maxDurability: durability, speedMult, attackDamage: 1.5 + dmgBonus,
  };
  ITEM_DEFS[ITEM[`${mat}_SWORD`]] = {
    name: `${label} Sword`, stack: 1, toolType: 'sword', tier,
    maxDurability: durability, speedMult: 1.5, attackDamage: 4 + dmgBonus,
  };
}

// Armor
ITEM_DEFS[ITEM.IRON_HELMET] = { name: 'Iron Helmet', stack: 1, armorSlot: 'helmet', defense: 2, maxDurability: 165 };
ITEM_DEFS[ITEM.IRON_CHESTPLATE] = { name: 'Iron Chestplate', stack: 1, armorSlot: 'chestplate', defense: 6, maxDurability: 240 };
ITEM_DEFS[ITEM.IRON_LEGGINGS] = { name: 'Iron Leggings', stack: 1, armorSlot: 'leggings', defense: 5, maxDurability: 225 };
ITEM_DEFS[ITEM.IRON_BOOTS] = { name: 'Iron Boots', stack: 1, armorSlot: 'boots', defense: 2, maxDurability: 195 };
ITEM_DEFS[ITEM.DIAMOND_HELMET] = { name: 'Diamond Helmet', stack: 1, armorSlot: 'helmet', defense: 3, maxDurability: 363 };
ITEM_DEFS[ITEM.DIAMOND_CHESTPLATE] = { name: 'Diamond Chestplate', stack: 1, armorSlot: 'chestplate', defense: 8, maxDurability: 528 };
ITEM_DEFS[ITEM.DIAMOND_LEGGINGS] = { name: 'Diamond Leggings', stack: 1, armorSlot: 'leggings', defense: 6, maxDurability: 495 };
ITEM_DEFS[ITEM.DIAMOND_BOOTS] = { name: 'Diamond Boots', stack: 1, armorSlot: 'boots', defense: 3, maxDurability: 429 };

export const SMELT_RECIPES = {
  [BLOCK.IRON_ORE]: { output: ITEM.IRON_INGOT, count: 1, xp: 0.7 },
  [BLOCK.GOLD_ORE]: { output: ITEM.GOLD_INGOT, count: 1, xp: 1.0 },
  [BLOCK.COBBLESTONE]: { output: BLOCK.STONE, count: 1, xp: 0.1 },
  [BLOCK.SAND]: { output: BLOCK.GLASS, count: 1, xp: 0.1 },
  [BLOCK.OAK_LOG]: { output: ITEM.CHARCOAL, count: 1, xp: 0.15 },
  [BLOCK.BIRCH_LOG]: { output: ITEM.CHARCOAL, count: 1, xp: 0.15 },
  [BLOCK.SPRUCE_LOG]: { output: ITEM.CHARCOAL, count: 1, xp: 0.15 },
  [ITEM.CLAY_BALL]: { output: ITEM.BRICK, count: 1, xp: 0.3 },
  [ITEM.RAW_PORK]: { output: ITEM.COOKED_PORK, count: 1, xp: 0.35 },
  [ITEM.RAW_BEEF]: { output: ITEM.COOKED_BEEF, count: 1, xp: 0.35 },
  [ITEM.RAW_CHICKEN]: { output: ITEM.COOKED_CHICKEN, count: 1, xp: 0.35 },
};

// Burn time in seconds (smelting 1 item takes 5.0 seconds in this fast-paced clone)
export const FUEL_VALUES = {
  [ITEM.COAL]: 40,
  [ITEM.CHARCOAL]: 40,
  [BLOCK.COAL_BLOCK]: 360,
  [ITEM.LAVA_BUCKET]: 300,
  [BLOCK.OAK_PLANKS]: 7.5,
  [BLOCK.BIRCH_PLANKS]: 7.5,
  [BLOCK.SPRUCE_PLANKS]: 7.5,
  [BLOCK.OAK_LOG]: 10,
  [BLOCK.BIRCH_LOG]: 10,
  [BLOCK.SPRUCE_LOG]: 10,
  [ITEM.STICK]: 2.5,
  [BLOCK.CRAFTING_TABLE]: 7.5,
  [BLOCK.CHEST]: 7.5,
  [BLOCK.BOOKSHELF]: 7.5,
};

export function isBlock(id) {
  return id > 0 && id < 200 && Boolean(BLOCK_DEFS[id]);
}

export function getDef(id) {
  if (id === 0 || id == null) return BLOCK_DEFS[BLOCK.AIR];
  return BLOCK_DEFS[id] || ITEM_DEFS[id] || null;
}

export function isSolid(id) {
  const def = BLOCK_DEFS[id];
  return def ? def.solid : false;
}

export function isTransparent(id) {
  const def = BLOCK_DEFS[id];
  return def ? def.transparent : true;
}

export function isLiquid(id) {
  const def = BLOCK_DEFS[id];
  return def ? def.liquid : false;
}

export function isCross(id) {
  const def = BLOCK_DEFS[id];
  return def ? def.cross : false;
}

export function isInteractive(id) {
  const def = BLOCK_DEFS[id];
  return def ? def.interactive : false;
}

export function getMaxStack(id) {
  const def = getDef(id);
  if (!def) return MAX_STACK;
  return def.stack || MAX_STACK;
}

export function getToolType(id) {
  return ITEM_DEFS[id]?.toolType || 'none';
}

export function getToolTier(id) {
  return ITEM_DEFS[id]?.tier || TOOL_TIER.NONE;
}

export function getAttackDamage(id) {
  return ITEM_DEFS[id]?.attackDamage || 1;
}

export function getFoodInfo(id) {
  const def = ITEM_DEFS[id];
  if (!def || !def.food) return null;
  return { food: def.food, saturation: def.saturation || def.food };
}

export function getArmorInfo(id) {
  const def = ITEM_DEFS[id];
  if (!def || !def.armorSlot) return null;
  return { slot: def.armorSlot, defense: def.defense, maxDurability: def.maxDurability };
}

export function canHarvest(blockId, toolId) {
  const def = BLOCK_DEFS[blockId];
  if (!def || !def.drop) return false;
  if (def.minTier === 0) return true;
  const toolDef = ITEM_DEFS[toolId];
  if (!toolDef) return false;
  if (def.tool !== 'none' && toolDef.toolType !== def.tool) return false;
  return toolDef.tier >= def.minTier;
}

export function getBreakTime(blockId, toolId, creative = false) {
  if (creative) return 0.05;
  const def = BLOCK_DEFS[blockId];
  if (!def || def.hardness === Infinity) return Infinity;
  if (def.hardness <= 0.1) return Math.max(0.05, def.hardness);

  const toolDef = ITEM_DEFS[toolId];
  const isRightTool = toolDef && def.tool !== 'none' && toolDef.toolType === def.tool;
  const speed = isRightTool ? toolDef.speedMult : 1.0;
  const harvestable = canHarvest(blockId, toolId);
  const penalty = harvestable ? 1.0 : 2.6;
  return Math.max(0.08, (def.hardness * penalty) / speed);
}

export function getBlockDrop(blockId, toolId, rng = Math.random) {
  if (!canHarvest(blockId, toolId)) return null;
  const def = BLOCK_DEFS[blockId];
  if (!def || !def.drop) return null;
  const d = def.drop;
  if (typeof d === 'number') return { id: d, count: 1 };
  if (d.alt && rng() < (d.altChance || 0.1)) return { id: d.alt, count: 1 };
  if (d.chance != null) return rng() < d.chance ? { id: d.id, count: d.count || 1 } : null;
  if (d.min != null && d.max != null) {
    const count = d.min + Math.floor(rng() * (d.max - d.min + 1));
    return { id: d.id, count };
  }
  return { id: d.id, count: d.count || 1 };
}

export function getLightRGB(id) {
  const def = BLOCK_DEFS[id];
  if (!def) return null;
  if (def.lightRGB) return def.lightRGB;
  if (def.light > 0) return [def.light, Math.max(0, def.light - 3), Math.max(0, def.light - 8)];
  return null;
}

export function isHalfBlock(id) {
  return Boolean(BLOCK_DEFS[id]?.halfHeight);
}

export function getAllPlaceableAndItems() {
  const blocks = Object.keys(BLOCK_DEFS)
    .map(Number)
    .filter((id) => id !== BLOCK.AIR && id !== BLOCK.FURNACE_LIT && id !== BLOCK.OAK_DOOR_OPEN)
    .sort((a, b) => a - b);
  const items = Object.keys(ITEM_DEFS)
    .map(Number)
    .sort((a, b) => a - b);
  return [...blocks, ...items];
}
