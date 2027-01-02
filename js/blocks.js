import { BLOCK, ITEM, MAX_BLOCK_ID, MAX_STACK, SPAWN_EGG_SPECS, TOOL_TIER } from './constants.js';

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
    hardness: 0.25, tool: 'none', minTier: 0, drop: { id: ITEM.APPLE, chance: 0.08, bonusId: BLOCK.OAK_SAPLING, bonusChance: 0.09 }, light: 0,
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
    hardness: 0.25, tool: 'none', minTier: 0, drop: { id: ITEM.APPLE, chance: 0.06, bonusId: BLOCK.BIRCH_SAPLING, bonusChance: 0.09 }, light: 0,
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
    hardness: 0.25, tool: 'none', minTier: 0, drop: { id: BLOCK.SPRUCE_SAPLING, chance: 0.09 }, light: 0,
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
    name: 'Block of Iron', solid: true, transparent: false, liquid: false, cross: false, beaconBase: true,
    hardness: 4.0, tool: 'pickaxe', minTier: TOOL_TIER.STONE, drop: BLOCK.IRON_BLOCK, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'iron_block' }, sound: 'stone',
  },
  [BLOCK.GOLD_BLOCK]: {
    name: 'Block of Gold', solid: true, transparent: false, liquid: false, cross: false, beaconBase: true,
    hardness: 3.0, tool: 'pickaxe', minTier: TOOL_TIER.IRON, drop: BLOCK.GOLD_BLOCK, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'gold_block' }, sound: 'stone',
  },
  [BLOCK.DIAMOND_BLOCK]: {
    name: 'Block of Diamond', solid: true, transparent: false, liquid: false, cross: false, beaconBase: true,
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
    hardness: 0.05, tool: 'none', minTier: 0, drop: { id: ITEM.WHEAT_SEEDS, chance: 0.28 }, light: 0,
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
  // Farming
  [BLOCK.WHEAT_0]: {
    name: 'Wheat Crops (Stage 0)', solid: false, transparent: true, liquid: false, cross: true,
    hardness: 0.05, tool: 'none', minTier: 0, drop: ITEM.WHEAT_SEEDS, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'wheat_0' }, sound: 'grass',
  },
  [BLOCK.WHEAT_1]: {
    name: 'Wheat Crops (Stage 1)', solid: false, transparent: true, liquid: false, cross: true,
    hardness: 0.05, tool: 'none', minTier: 0, drop: ITEM.WHEAT_SEEDS, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'wheat_1' }, sound: 'grass',
  },
  [BLOCK.WHEAT_2]: {
    name: 'Wheat Crops (Stage 2)', solid: false, transparent: true, liquid: false, cross: true,
    hardness: 0.05, tool: 'none', minTier: 0, drop: ITEM.WHEAT_SEEDS, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'wheat_2' }, sound: 'grass',
  },
  [BLOCK.WHEAT_3]: {
    name: 'Wheat Crops (Mature)', solid: false, transparent: true, liquid: false, cross: true,
    hardness: 0.05, tool: 'none', minTier: 0,
    drop: { id: ITEM.WHEAT, count: 1, bonusId: ITEM.WHEAT_SEEDS, bonusMin: 1, bonusMax: 3 },
    light: 0, flammable: true, gravity: false, interactive: false, textures: { all: 'wheat_3' }, sound: 'grass',
  },
  [BLOCK.OAK_SAPLING]: {
    name: 'Oak Sapling', solid: false, transparent: true, liquid: false, cross: true,
    hardness: 0.05, tool: 'none', minTier: 0, drop: BLOCK.OAK_SAPLING, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'oak_sapling' }, sound: 'grass',
  },
  [BLOCK.BIRCH_SAPLING]: {
    name: 'Birch Sapling', solid: false, transparent: true, liquid: false, cross: true,
    hardness: 0.05, tool: 'none', minTier: 0, drop: BLOCK.BIRCH_SAPLING, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'birch_sapling' }, sound: 'grass',
  },
  [BLOCK.SPRUCE_SAPLING]: {
    name: 'Spruce Sapling', solid: false, transparent: true, liquid: false, cross: true,
    hardness: 0.05, tool: 'none', minTier: 0, drop: BLOCK.SPRUCE_SAPLING, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'spruce_sapling' }, sound: 'grass',
  },
  [BLOCK.FARMLAND_WET]: {
    name: 'Hydrated Farmland', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.65, tool: 'shovel', minTier: 0, drop: BLOCK.DIRT, light: 0,
    flammable: false, gravity: false, interactive: false,
    textures: { top: 'farmland_wet', bottom: 'dirt', side: 'dirt' }, sound: 'dirt',
  },
  // Survival Stations & Dungeon
  [BLOCK.BED]: {
    name: 'Red Bed', solid: true, transparent: true, liquid: false, cross: false, model: 'bed', halfHeight: 0.56,
    hardness: 0.4, tool: 'none', minTier: 0, drop: BLOCK.BED, light: 0,
    flammable: true, gravity: false, interactive: true,
    textures: { top: 'bed_top', bottom: 'oak_planks', side: 'bed_side' }, sound: 'wood',
  },
  [BLOCK.ENCHANTING_TABLE]: {
    name: 'Enchanting Table', solid: true, transparent: true, liquid: false, cross: false, model: 'enchant_table', halfHeight: 0.75,
    hardness: 5.0, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.ENCHANTING_TABLE, light: 7, lightRGB: [10, 5, 14],
    flammable: false, gravity: false, interactive: true,
    textures: { top: 'enchant_top', bottom: 'enchant_bottom', side: 'enchant_side' }, sound: 'stone',
  },
  [BLOCK.ANVIL]: {
    name: 'Anvil', solid: true, transparent: true, liquid: false, cross: false, model: 'anvil',
    hardness: 5.0, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.ANVIL, light: 0,
    flammable: false, gravity: true, interactive: true,
    textures: { all: 'anvil' }, sound: 'stone',
  },
  [BLOCK.BREWING_STAND]: {
    name: 'Brewing Stand', solid: false, transparent: true, liquid: false, cross: false, model: 'brewing_stand',
    hardness: 0.6, tool: 'pickaxe', minTier: 0, drop: BLOCK.BREWING_STAND, light: 2, lightRGB: [10, 7, 3],
    flammable: false, gravity: false, interactive: true,
    textures: { all: 'brewing_stand' }, sound: 'stone',
  },
  [BLOCK.LAPIS_ORE]: {
    name: 'Lapis Lazuli Ore', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 3.0, tool: 'pickaxe', minTier: TOOL_TIER.STONE, drop: { id: ITEM.LAPIS_LAZULI, min: 4, max: 7 }, xp: 3, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'lapis_ore' }, sound: 'stone',
  },
  [BLOCK.MOSSY_COBBLESTONE]: {
    name: 'Mossy Cobblestone', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.0, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.MOSSY_COBBLESTONE, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'mossy_cobblestone' }, sound: 'stone',
  },
  [BLOCK.SPAWNER]: {
    name: 'Monster Spawner', solid: true, transparent: true, liquid: false, cross: false, model: 'spawner',
    hardness: 4.5, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: null, xp: 15, light: 4, lightRGB: [10, 5, 2],
    flammable: false, gravity: false, interactive: false, textures: { all: 'spawner' }, sound: 'stone',
  },
  // Redstone & Rails
  [BLOCK.REDSTONE_WIRE]: {
    name: 'Redstone Dust', solid: false, transparent: true, liquid: false, cross: false, model: 'redstone_wire', redstone: true,
    hardness: 0.05, tool: 'none', minTier: 0, drop: ITEM.REDSTONE, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'redstone_wire' }, sound: 'stone',
  },
  [BLOCK.REDSTONE_TORCH]: {
    name: 'Redstone Torch', solid: false, transparent: true, liquid: false, cross: false, model: 'redstone_torch', redstone: true,
    hardness: 0.05, tool: 'none', minTier: 0, drop: BLOCK.REDSTONE_TORCH, light: 7, lightRGB: [12, 2, 2],
    flammable: false, gravity: false, interactive: false, textures: { all: 'redstone_torch' }, sound: 'wood',
  },
  [BLOCK.REDSTONE_TORCH_OFF]: {
    name: 'Redstone Torch (Off)', solid: false, transparent: true, liquid: false, cross: false, model: 'redstone_torch_off', redstone: true,
    hardness: 0.05, tool: 'none', minTier: 0, drop: BLOCK.REDSTONE_TORCH, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'redstone_torch_off' }, sound: 'wood',
  },
  [BLOCK.LEVER]: {
    name: 'Lever', solid: false, transparent: true, liquid: false, cross: false, model: 'lever', redstone: true,
    hardness: 0.5, tool: 'none', minTier: 0, drop: BLOCK.LEVER, light: 0,
    flammable: false, gravity: false, interactive: true, textures: { all: 'lever' }, sound: 'wood',
  },
  [BLOCK.STONE_BUTTON]: {
    name: 'Stone Button', solid: false, transparent: true, liquid: false, cross: false, model: 'button', redstone: true,
    hardness: 0.5, tool: 'none', minTier: 0, drop: BLOCK.STONE_BUTTON, light: 0,
    flammable: false, gravity: false, interactive: true, textures: { all: 'stone' }, sound: 'stone',
  },
  [BLOCK.PRESSURE_PLATE]: {
    name: 'Pressure Plate', solid: false, transparent: true, liquid: false, cross: false, model: 'pressure_plate', redstone: true,
    hardness: 0.5, tool: 'pickaxe', minTier: 0, drop: BLOCK.PRESSURE_PLATE, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'stone' }, sound: 'stone',
  },
  [BLOCK.REPEATER]: {
    name: 'Redstone Repeater', solid: false, transparent: true, liquid: false, cross: false, model: 'repeater', redstone: true,
    hardness: 0.1, tool: 'none', minTier: 0, drop: BLOCK.REPEATER, light: 0,
    flammable: false, gravity: false, interactive: true, textures: { all: 'repeater' }, sound: 'stone',
  },
  [BLOCK.REDSTONE_LAMP]: {
    name: 'Redstone Lamp', solid: true, transparent: false, liquid: false, cross: false, redstone: true,
    hardness: 0.5, tool: 'none', minTier: 0, drop: BLOCK.REDSTONE_LAMP, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'redstone_lamp' }, sound: 'glass',
  },
  [BLOCK.REDSTONE_LAMP_LIT]: {
    name: 'Redstone Lamp (Lit)', solid: true, transparent: false, liquid: false, cross: false, redstone: true,
    hardness: 0.5, tool: 'none', minTier: 0, drop: BLOCK.REDSTONE_LAMP, light: 15, lightRGB: [15, 11, 5],
    flammable: false, gravity: false, interactive: false, textures: { all: 'redstone_lamp_lit' }, sound: 'glass',
  },
  [BLOCK.PISTON]: {
    name: 'Piston', solid: true, transparent: false, liquid: false, cross: false, redstone: true,
    hardness: 1.5, tool: 'pickaxe', minTier: 0, drop: BLOCK.PISTON, light: 0,
    flammable: false, gravity: false, interactive: false,
    textures: { top: 'piston_top', bottom: 'piston_bottom', side: 'piston_side' }, sound: 'stone',
  },
  [BLOCK.STICKY_PISTON]: {
    name: 'Sticky Piston', solid: true, transparent: false, liquid: false, cross: false, redstone: true, sticky: true,
    hardness: 1.5, tool: 'pickaxe', minTier: 0, drop: BLOCK.STICKY_PISTON, light: 0,
    flammable: false, gravity: false, interactive: false,
    textures: { top: 'piston_sticky_top', bottom: 'piston_bottom', side: 'piston_side' }, sound: 'stone',
  },
  [BLOCK.PISTON_HEAD]: {
    name: 'Piston Head', solid: true, transparent: true, liquid: false, cross: false, model: 'piston_head',
    hardness: 1.5, tool: 'none', minTier: 0, drop: null, light: 0,
    flammable: false, gravity: false, interactive: false,
    textures: { top: 'piston_top', bottom: 'piston_bottom', side: 'piston_side' }, sound: 'wood',
  },
  [BLOCK.RAIL]: {
    name: 'Rail', solid: false, transparent: true, liquid: false, cross: false, model: 'rail', rail: true,
    hardness: 0.7, tool: 'pickaxe', minTier: 0, drop: BLOCK.RAIL, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'rail' }, sound: 'stone',
  },
  [BLOCK.POWERED_RAIL]: {
    name: 'Powered Rail', solid: false, transparent: true, liquid: false, cross: false, model: 'rail', rail: true, poweredRail: true,
    hardness: 0.7, tool: 'pickaxe', minTier: 0, drop: BLOCK.POWERED_RAIL, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'powered_rail' }, sound: 'stone',
  },
  // Nether, End & Desert Temple
  [BLOCK.NETHER_PORTAL]: {
    name: 'Nether Portal', solid: false, transparent: true, liquid: false, cross: false, model: 'portal',
    hardness: Infinity, tool: 'none', minTier: 99, drop: null, light: 11, lightRGB: [12, 3, 15],
    flammable: false, gravity: false, interactive: false, textures: { all: 'nether_portal' }, sound: 'glass',
  },
  [BLOCK.NETHER_BRICKS]: {
    name: 'Nether Bricks', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.2, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.NETHER_BRICKS, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'nether_bricks' }, sound: 'stone',
  },
  [BLOCK.NETHER_QUARTZ_ORE]: {
    name: 'Nether Quartz Ore', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.4, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: ITEM.QUARTZ, xp: 3, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'nether_quartz_ore' }, sound: 'stone',
  },
  [BLOCK.QUARTZ_BLOCK]: {
    name: 'Block of Quartz', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.4, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.QUARTZ_BLOCK, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'quartz_block' }, sound: 'stone',
  },
  [BLOCK.BASALT]: {
    name: 'Basalt', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.8, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.BASALT, light: 0,
    flammable: false, gravity: false, interactive: false,
    textures: { top: 'basalt_top', bottom: 'basalt_top', side: 'basalt_side' }, sound: 'stone',
  },
  [BLOCK.NETHER_WART_BLOCK]: {
    name: 'Nether Wart Block', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.0, tool: 'none', minTier: 0, drop: { id: ITEM.NETHER_WART, min: 2, max: 4 }, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'nether_wart_block' }, sound: 'grass',
  },
  [BLOCK.END_PORTAL_FRAME]: {
    name: 'End Portal Frame', solid: true, transparent: true, liquid: false, cross: false, model: 'end_frame', halfHeight: 0.8125,
    hardness: Infinity, tool: 'none', minTier: 99, drop: null, light: 0,
    flammable: false, gravity: false, interactive: true,
    textures: { top: 'end_frame_top', bottom: 'end_stone', side: 'end_frame_side' }, sound: 'glass',
  },
  [BLOCK.END_PORTAL_FRAME_EYE]: {
    name: 'End Portal Frame (Eye)', solid: true, transparent: true, liquid: false, cross: false, model: 'end_frame_eye', halfHeight: 0.8125,
    hardness: Infinity, tool: 'none', minTier: 99, drop: null, light: 4, lightRGB: [4, 12, 10],
    flammable: false, gravity: false, interactive: false,
    textures: { top: 'end_frame_top', bottom: 'end_stone', side: 'end_frame_side' }, sound: 'glass',
  },
  [BLOCK.END_PORTAL]: {
    name: 'End Portal', solid: false, transparent: true, liquid: false, cross: false, model: 'end_portal',
    hardness: Infinity, tool: 'none', minTier: 99, drop: null, light: 15, lightRGB: [4, 10, 14],
    flammable: false, gravity: false, interactive: false, textures: { all: 'end_portal' }, sound: 'glass',
  },
  [BLOCK.END_STONE]: {
    name: 'End Stone', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 3.0, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.END_STONE, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'end_stone' }, sound: 'stone',
  },
  [BLOCK.END_STONE_BRICKS]: {
    name: 'End Stone Bricks', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 3.0, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.END_STONE_BRICKS, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'end_stone_bricks' }, sound: 'stone',
  },
  [BLOCK.PURPUR_BLOCK]: {
    name: 'Purpur Block', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.8, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.PURPUR_BLOCK, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'purpur_block' }, sound: 'stone',
  },
  [BLOCK.DRAGON_EGG]: {
    name: 'Dragon Egg', solid: true, transparent: true, liquid: false, cross: false, model: 'dragon_egg',
    hardness: 3.0, tool: 'none', minTier: 0, drop: BLOCK.DRAGON_EGG, light: 6, lightRGB: [11, 3, 14],
    flammable: false, gravity: true, interactive: true, textures: { all: 'dragon_egg' }, sound: 'stone',
  },
  [BLOCK.WOOL_ORANGE]: {
    name: 'Orange Wool', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.75, tool: 'none', minTier: 0, drop: BLOCK.WOOL_ORANGE, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'wool_orange' }, sound: 'grass',
  },
  [BLOCK.CHISELED_SANDSTONE]: {
    name: 'Chiseled Sandstone', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.2, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.CHISELED_SANDSTONE, light: 0,
    flammable: false, gravity: false, interactive: false,
    textures: { top: 'sandstone_top', bottom: 'sandstone_top', side: 'chiseled_sandstone' }, sound: 'stone',
  },
  // Endgame & Vertical Progression Blocks
  [BLOCK.ANCIENT_DEBRIS]: {
    name: 'Ancient Debris', solid: true, transparent: false, liquid: false, cross: false, blastProof: true,
    hardness: 10.0, tool: 'pickaxe', minTier: TOOL_TIER.DIAMOND, drop: BLOCK.ANCIENT_DEBRIS, light: 0,
    flammable: false, gravity: false, interactive: false,
    textures: { top: 'ancient_debris_top', bottom: 'ancient_debris_top', side: 'ancient_debris_side' }, sound: 'stone',
  },
  [BLOCK.NETHERITE_BLOCK]: {
    name: 'Block of Netherite', solid: true, transparent: false, liquid: false, cross: false, blastProof: true, beaconBase: true,
    hardness: 12.0, tool: 'pickaxe', minTier: TOOL_TIER.DIAMOND, drop: BLOCK.NETHERITE_BLOCK, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'netherite_block' }, sound: 'stone',
  },
  [BLOCK.EMERALD_BLOCK]: {
    name: 'Block of Emerald', solid: true, transparent: false, liquid: false, cross: false, beaconBase: true,
    hardness: 5.0, tool: 'pickaxe', minTier: TOOL_TIER.IRON, drop: BLOCK.EMERALD_BLOCK, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'emerald_block' }, sound: 'stone',
  },
  [BLOCK.SMITHING_TABLE]: {
    name: 'Smithing Table', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.5, tool: 'axe', minTier: 0, drop: BLOCK.SMITHING_TABLE, light: 0,
    flammable: false, gravity: false, interactive: true,
    textures: { top: 'smithing_table_top', bottom: 'oak_planks', front: 'smithing_table_front', side: 'smithing_table_side' }, sound: 'wood',
  },
  [BLOCK.SHULKER_BOX]: {
    name: 'Shulker Box', solid: true, transparent: false, liquid: false, cross: false, isShulkerBox: true, stack: 1,
    hardness: 2.0, tool: 'pickaxe', minTier: 0, drop: BLOCK.SHULKER_BOX, light: 0,
    flammable: false, gravity: false, interactive: true,
    textures: { top: 'shulker_box_top', bottom: 'shulker_box_top', side: 'shulker_box_side' }, sound: 'stone',
  },
  [BLOCK.BEACON]: {
    name: 'Beacon', solid: true, transparent: true, liquid: false, cross: false, model: 'beacon',
    hardness: 3.0, tool: 'none', minTier: 0, drop: BLOCK.BEACON, light: 15, lightRGB: [12, 15, 15],
    flammable: false, gravity: false, interactive: true, textures: { all: 'beacon' }, sound: 'glass',
  },
  [BLOCK.END_GATEWAY]: {
    name: 'End Gateway', solid: false, transparent: true, liquid: false, cross: false, model: 'end_gateway', blastProof: true,
    hardness: Infinity, tool: 'none', minTier: 99, drop: null, light: 15, lightRGB: [11, 4, 15],
    flammable: false, gravity: false, interactive: false, textures: { all: 'end_portal' }, sound: 'glass',
  },
  [BLOCK.END_ROD]: {
    name: 'End Rod', solid: false, transparent: true, liquid: false, cross: false, model: 'end_rod',
    hardness: 0.2, tool: 'none', minTier: 0, drop: BLOCK.END_ROD, light: 14, lightRGB: [15, 14, 13],
    flammable: false, gravity: false, interactive: false, textures: { all: 'end_rod' }, sound: 'glass',
  },
  [BLOCK.WITHER_SKULL]: {
    name: 'Wither Skeleton Skull', solid: false, transparent: true, liquid: false, cross: false, model: 'wither_skull',
    hardness: 1.0, tool: 'none', minTier: 0, drop: BLOCK.WITHER_SKULL, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'wither_skull' }, sound: 'stone',
  },
  // 0.3 pre-release Living World 1.18-1.21 Blocks
  [BLOCK.DEEPSLATE]: {
    name: 'Deepslate', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 3.0, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.DEEPSLATE, light: 0,
    flammable: false, gravity: false, interactive: false,
    textures: { top: 'deepslate_top', bottom: 'deepslate_top', side: 'deepslate_side' }, sound: 'stone',
  },
  [BLOCK.DEEPSLATE_BRICKS]: {
    name: 'Deepslate Bricks', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 3.2, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.DEEPSLATE_BRICKS, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'deepslate_bricks' }, sound: 'stone',
  },
  [BLOCK.DEEPSLATE_COAL_ORE]: {
    name: 'Deepslate Coal Ore', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 3.5, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: ITEM.COAL, xp: 1, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'deepslate_coal_ore' }, sound: 'stone',
  },
  [BLOCK.DEEPSLATE_IRON_ORE]: {
    name: 'Deepslate Iron Ore', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 4.0, tool: 'pickaxe', minTier: TOOL_TIER.STONE, drop: BLOCK.DEEPSLATE_IRON_ORE, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'deepslate_iron_ore' }, sound: 'stone',
  },
  [BLOCK.DEEPSLATE_GOLD_ORE]: {
    name: 'Deepslate Gold Ore', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 4.2, tool: 'pickaxe', minTier: TOOL_TIER.IRON, drop: BLOCK.DEEPSLATE_GOLD_ORE, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'deepslate_gold_ore' }, sound: 'stone',
  },
  [BLOCK.DEEPSLATE_DIAMOND_ORE]: {
    name: 'Deepslate Diamond Ore', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 4.6, tool: 'pickaxe', minTier: TOOL_TIER.IRON, drop: ITEM.DIAMOND, xp: 5, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'deepslate_diamond_ore' }, sound: 'stone',
  },
  [BLOCK.DEEPSLATE_REDSTONE_ORE]: {
    name: 'Deepslate Redstone Ore', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 4.0, tool: 'pickaxe', minTier: TOOL_TIER.IRON, drop: { id: ITEM.REDSTONE, min: 4, max: 5 }, xp: 2, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'deepslate_redstone_ore' }, sound: 'stone',
  },
  [BLOCK.DEEPSLATE_LAPIS_ORE]: {
    name: 'Deepslate Lapis Ore', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 4.0, tool: 'pickaxe', minTier: TOOL_TIER.STONE, drop: { id: ITEM.LAPIS_LAZULI, min: 4, max: 8 }, xp: 3, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'deepslate_lapis_ore' }, sound: 'stone',
  },
  [BLOCK.MOSS_BLOCK]: {
    name: 'Moss Block', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.2, tool: 'hoe', minTier: 0, drop: BLOCK.MOSS_BLOCK, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'moss_block' }, sound: 'grass',
  },
  [BLOCK.GLOW_BERRIES_VINE]: {
    name: 'Glow Berries Vine', solid: false, transparent: true, liquid: false, cross: true,
    hardness: 0.1, tool: 'none', minTier: 0, drop: ITEM.GLOW_BERRIES, light: 14, lightRGB: [15, 12, 5],
    flammable: true, gravity: false, interactive: false, textures: { all: 'glow_berries_vine' }, sound: 'grass',
  },
  [BLOCK.DRIPSTONE_BLOCK]: {
    name: 'Dripstone Block', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.8, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.DRIPSTONE_BLOCK, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'dripstone_block' }, sound: 'stone',
  },
  [BLOCK.POINTED_DRIPSTONE]: {
    name: 'Pointed Dripstone', solid: true, transparent: true, liquid: false, cross: false, model: 'dripstone',
    hardness: 1.5, tool: 'pickaxe', minTier: 0, drop: BLOCK.POINTED_DRIPSTONE, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'pointed_dripstone' }, sound: 'stone',
  },
  [BLOCK.SCULK]: {
    name: 'Sculk', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.6, tool: 'hoe', minTier: 0, drop: BLOCK.SCULK, xp: 1, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'sculk' }, sound: 'grass',
  },
  [BLOCK.SCULK_VEIN]: {
    name: 'Sculk Vein', solid: false, transparent: true, liquid: false, cross: true,
    hardness: 0.2, tool: 'hoe', minTier: 0, drop: null, light: 2, lightRGB: [2, 8, 10],
    flammable: false, gravity: false, interactive: false, textures: { all: 'sculk_vein' }, sound: 'grass',
  },
  [BLOCK.SCULK_SENSOR]: {
    name: 'Sculk Sensor', solid: true, transparent: true, liquid: false, cross: false, model: 'sculk_sensor', halfHeight: 0.5, redstone: true,
    hardness: 1.5, tool: 'hoe', minTier: 0, drop: BLOCK.SCULK_SENSOR, xp: 5, light: 4, lightRGB: [2, 11, 13],
    flammable: false, gravity: false, interactive: false, textures: { all: 'sculk_sensor' }, sound: 'glass',
  },
  [BLOCK.SCULK_SHRIEKER]: {
    name: 'Sculk Shrieker', solid: true, transparent: true, liquid: false, cross: false, model: 'sculk_shrieker', halfHeight: 0.5,
    hardness: 3.0, tool: 'hoe', minTier: 0, drop: BLOCK.SCULK_SHRIEKER, xp: 5, light: 3, lightRGB: [2, 13, 14],
    flammable: false, gravity: false, interactive: false, textures: { all: 'sculk_shrieker' }, sound: 'glass',
  },
  [BLOCK.REINFORCED_DEEPSLATE]: {
    name: 'Reinforced Deepslate', solid: true, transparent: false, liquid: false, cross: false, blastProof: true,
    hardness: 55.0, tool: 'pickaxe', minTier: TOOL_TIER.NETHERITE, drop: null, light: 0,
    flammable: false, gravity: false, interactive: false,
    textures: { top: 'reinforced_deepslate_top', bottom: 'reinforced_deepslate_top', side: 'reinforced_deepslate_side' }, sound: 'stone',
  },
  [BLOCK.KELP]: {
    name: 'Kelp', solid: false, transparent: true, liquid: false, cross: true, underwaterPlant: true,
    hardness: 0.05, tool: 'none', minTier: 0, drop: ITEM.KELP, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'kelp' }, sound: 'grass',
  },
  [BLOCK.SEAGRASS]: {
    name: 'Seagrass', solid: false, transparent: true, liquid: false, cross: true, underwaterPlant: true,
    hardness: 0.05, tool: 'none', minTier: 0, drop: null, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'seagrass' }, sound: 'grass',
  },
  [BLOCK.CORAL_PINK]: {
    name: 'Brain Coral Block', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.5, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.CORAL_PINK, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'coral_pink' }, sound: 'stone',
  },
  [BLOCK.CORAL_BLUE]: {
    name: 'Tube Coral Block', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.5, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.CORAL_BLUE, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'coral_blue' }, sound: 'stone',
  },
  [BLOCK.CORAL_YELLOW]: {
    name: 'Horn Coral Block', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.5, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.CORAL_YELLOW, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'coral_yellow' }, sound: 'stone',
  },
  [BLOCK.CORAL_RED]: {
    name: 'Fire Coral Block', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.5, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.CORAL_RED, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'coral_red' }, sound: 'stone',
  },
  [BLOCK.CORAL_FAN]: {
    name: 'Coral Fan', solid: false, transparent: true, liquid: false, cross: true, underwaterPlant: true,
    hardness: 0.1, tool: 'none', minTier: 0, drop: null, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'coral_fan' }, sound: 'grass',
  },
  [BLOCK.PRISMARINE]: {
    name: 'Prismarine', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.0, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: { id: ITEM.PRISMARINE_SHARD, min: 1, max: 3 }, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'prismarine' }, sound: 'stone',
  },
  [BLOCK.DARK_PRISMARINE]: {
    name: 'Dark Prismarine', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.2, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.DARK_PRISMARINE, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'dark_prismarine' }, sound: 'stone',
  },
  [BLOCK.SPONGE]: {
    name: 'Sponge', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.6, tool: 'hoe', minTier: 0, drop: BLOCK.SPONGE, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'sponge' }, sound: 'grass',
  },
  [BLOCK.CRIMSON_NYLIUM]: {
    name: 'Crimson Nylium', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.8, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.NETHERRACK, light: 0,
    flammable: false, gravity: false, interactive: false,
    textures: { top: 'crimson_nylium_top', bottom: 'netherrack', side: 'crimson_nylium_side' }, sound: 'stone',
  },
  [BLOCK.WARPED_NYLIUM]: {
    name: 'Warped Nylium', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.8, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.NETHERRACK, light: 0,
    flammable: false, gravity: false, interactive: false,
    textures: { top: 'warped_nylium_top', bottom: 'netherrack', side: 'warped_nylium_side' }, sound: 'stone',
  },
  [BLOCK.CRIMSON_STEM]: {
    name: 'Crimson Stem', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.0, tool: 'axe', minTier: 0, drop: BLOCK.CRIMSON_STEM, light: 0,
    flammable: false, gravity: false, interactive: false,
    textures: { top: 'crimson_stem_top', bottom: 'crimson_stem_top', side: 'crimson_stem_side' }, sound: 'wood',
  },
  [BLOCK.WARPED_STEM]: {
    name: 'Warped Stem', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.0, tool: 'axe', minTier: 0, drop: BLOCK.WARPED_STEM, light: 0,
    flammable: false, gravity: false, interactive: false,
    textures: { top: 'warped_stem_top', bottom: 'warped_stem_top', side: 'warped_stem_side' }, sound: 'wood',
  },
  [BLOCK.WARPED_WART_BLOCK]: {
    name: 'Warped Wart Block', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.0, tool: 'hoe', minTier: 0, drop: BLOCK.WARPED_WART_BLOCK, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'warped_wart_block' }, sound: 'grass',
  },
  [BLOCK.SHROOMLIGHT]: {
    name: 'Shroomlight', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.0, tool: 'hoe', minTier: 0, drop: BLOCK.SHROOMLIGHT, light: 15, lightRGB: [15, 11, 4],
    flammable: false, gravity: false, interactive: false, textures: { all: 'shroomlight' }, sound: 'grass',
  },
  [BLOCK.SOUL_SOIL]: {
    name: 'Soul Soil', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.6, tool: 'shovel', minTier: 0, drop: BLOCK.SOUL_SOIL, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'soul_soil' }, sound: 'sand',
  },
  [BLOCK.BLACKSTONE]: {
    name: 'Blackstone', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.0, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.BLACKSTONE, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'blackstone' }, sound: 'stone',
  },
  [BLOCK.GILDED_BLACKSTONE]: {
    name: 'Gilded Blackstone', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.4, tool: 'pickaxe', minTier: TOOL_TIER.STONE, drop: { id: BLOCK.GILDED_BLACKSTONE, alt: ITEM.GOLD_INGOT, altChance: 0.28 }, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'gilded_blackstone' }, sound: 'stone',
  },
  [BLOCK.BONE_BLOCK]: {
    name: 'Bone Block', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.0, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.BONE_BLOCK, light: 0,
    flammable: false, gravity: false, interactive: false,
    textures: { top: 'bone_block_top', bottom: 'bone_block_top', side: 'bone_block_side' }, sound: 'stone',
  },
  [BLOCK.JUNGLE_LOG]: {
    name: 'Jungle Log', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.0, tool: 'axe', minTier: 0, drop: BLOCK.JUNGLE_LOG, light: 0,
    flammable: true, gravity: false, interactive: false,
    textures: { top: 'jungle_log_top', bottom: 'jungle_log_top', side: 'jungle_log_side' }, sound: 'wood',
  },
  [BLOCK.JUNGLE_LEAVES]: {
    name: 'Jungle Leaves', solid: true, transparent: true, liquid: false, cross: false,
    hardness: 0.25, tool: 'none', minTier: 0, drop: { id: ITEM.APPLE, chance: 0.05 }, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'jungle_leaves' },
    biomeTint: 'foliage', sound: 'grass',
  },
  [BLOCK.BAMBOO]: {
    name: 'Bamboo', solid: false, transparent: true, liquid: false, cross: false, model: 'bamboo',
    hardness: 0.6, tool: 'axe', minTier: 0, drop: BLOCK.BAMBOO, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'bamboo' }, sound: 'wood',
  },
  [BLOCK.ACACIA_LOG]: {
    name: 'Acacia Log', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.0, tool: 'axe', minTier: 0, drop: BLOCK.ACACIA_LOG, light: 0,
    flammable: true, gravity: false, interactive: false,
    textures: { top: 'acacia_log_top', bottom: 'acacia_log_top', side: 'acacia_log_side' }, sound: 'wood',
  },
  [BLOCK.ACACIA_LEAVES]: {
    name: 'Acacia Leaves', solid: true, transparent: true, liquid: false, cross: false,
    hardness: 0.25, tool: 'none', minTier: 0, drop: null, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'acacia_leaves' },
    biomeTint: 'foliage', sound: 'grass',
  },
  [BLOCK.RED_SAND]: {
    name: 'Red Sand', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.6, tool: 'shovel', minTier: 0, drop: BLOCK.RED_SAND, light: 0,
    flammable: false, gravity: true, interactive: false, textures: { all: 'red_sand' }, sound: 'sand',
  },
  [BLOCK.TERRACOTTA]: {
    name: 'Terracotta', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.5, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.TERRACOTTA, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'terracotta' }, sound: 'stone',
  },
  [BLOCK.ORANGE_TERRACOTTA]: {
    name: 'Orange Terracotta', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.5, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.ORANGE_TERRACOTTA, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'orange_terracotta' }, sound: 'stone',
  },
  [BLOCK.YELLOW_TERRACOTTA]: {
    name: 'Yellow Terracotta', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.5, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.YELLOW_TERRACOTTA, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'yellow_terracotta' }, sound: 'stone',
  },
  [BLOCK.RED_TERRACOTTA]: {
    name: 'Red Terracotta', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.5, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.RED_TERRACOTTA, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'red_terracotta' }, sound: 'stone',
  },
  [BLOCK.CHERRY_LOG]: {
    name: 'Cherry Log', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.0, tool: 'axe', minTier: 0, drop: BLOCK.CHERRY_LOG, light: 0,
    flammable: true, gravity: false, interactive: false,
    textures: { top: 'cherry_log_top', bottom: 'cherry_log_top', side: 'cherry_log_side' }, sound: 'wood',
  },
  [BLOCK.CHERRY_LEAVES]: {
    name: 'Cherry Leaves', solid: true, transparent: true, liquid: false, cross: false,
    hardness: 0.25, tool: 'none', minTier: 0, drop: null, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'cherry_leaves' }, sound: 'grass',
  },
  [BLOCK.CHERRY_PLANKS]: {
    name: 'Cherry Planks', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.5, tool: 'axe', minTier: 0, drop: BLOCK.CHERRY_PLANKS, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'cherry_planks' }, sound: 'wood',
  },
  [BLOCK.PINK_PETALS]: {
    name: 'Pink Petals', solid: false, transparent: true, liquid: false, cross: true,
    hardness: 0.05, tool: 'none', minTier: 0, drop: BLOCK.PINK_PETALS, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'pink_petals' }, sound: 'grass',
  },
  [BLOCK.SOUL_LANTERN]: {
    name: 'Soul Lantern', solid: false, transparent: true, liquid: false, cross: false, model: 'lantern',
    hardness: 0.8, tool: 'pickaxe', minTier: 0, drop: BLOCK.SOUL_LANTERN, light: 12, lightRGB: [4, 13, 15],
    flammable: false, gravity: false, interactive: false, textures: { all: 'soul_lantern' }, sound: 'stone',
  },
  // 0.5 pre-release: Tricky Trials, Copper Age & Redstone+ Blocks
  [BLOCK.COPPER_ORE]: {
    name: 'Copper Ore', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 3.0, tool: 'pickaxe', minTier: TOOL_TIER.STONE, drop: { id: ITEM.RAW_COPPER, min: 2, max: 5 }, xp: 1, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'copper_ore' }, sound: 'stone',
  },
  [BLOCK.DEEPSLATE_COPPER_ORE]: {
    name: 'Deepslate Copper Ore', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 4.0, tool: 'pickaxe', minTier: TOOL_TIER.STONE, drop: { id: ITEM.RAW_COPPER, min: 2, max: 5 }, xp: 1, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'deepslate_copper_ore' }, sound: 'stone',
  },
  [BLOCK.COPPER_BLOCK]: {
    name: 'Block of Copper', solid: true, transparent: false, liquid: false, cross: false, copperStage: 0,
    hardness: 3.0, tool: 'pickaxe', minTier: TOOL_TIER.STONE, drop: BLOCK.COPPER_BLOCK, light: 0,
    flammable: false, gravity: false, interactive: true, textures: { all: 'copper_block' }, sound: 'stone',
  },
  [BLOCK.EXPOSED_COPPER]: {
    name: 'Exposed Copper', solid: true, transparent: false, liquid: false, cross: false, copperStage: 1,
    hardness: 3.0, tool: 'pickaxe', minTier: TOOL_TIER.STONE, drop: BLOCK.EXPOSED_COPPER, light: 0,
    flammable: false, gravity: false, interactive: true, textures: { all: 'exposed_copper' }, sound: 'stone',
  },
  [BLOCK.WEATHERED_COPPER]: {
    name: 'Weathered Copper', solid: true, transparent: false, liquid: false, cross: false, copperStage: 2,
    hardness: 3.0, tool: 'pickaxe', minTier: TOOL_TIER.STONE, drop: BLOCK.WEATHERED_COPPER, light: 0,
    flammable: false, gravity: false, interactive: true, textures: { all: 'weathered_copper' }, sound: 'stone',
  },
  [BLOCK.OXIDIZED_COPPER]: {
    name: 'Oxidized Copper', solid: true, transparent: false, liquid: false, cross: false, copperStage: 3,
    hardness: 3.0, tool: 'pickaxe', minTier: TOOL_TIER.STONE, drop: BLOCK.OXIDIZED_COPPER, light: 0,
    flammable: false, gravity: false, interactive: true, textures: { all: 'oxidized_copper' }, sound: 'stone',
  },
  [BLOCK.CUT_COPPER]: {
    name: 'Cut Copper', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 3.0, tool: 'pickaxe', minTier: TOOL_TIER.STONE, drop: BLOCK.CUT_COPPER, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'cut_copper' }, sound: 'stone',
  },
  [BLOCK.COPPER_BULB]: {
    name: 'Copper Bulb', solid: true, transparent: false, liquid: false, cross: false, redstone: true,
    hardness: 3.0, tool: 'pickaxe', minTier: TOOL_TIER.STONE, drop: BLOCK.COPPER_BULB, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'copper_bulb' }, sound: 'stone',
  },
  [BLOCK.COPPER_BULB_LIT]: {
    name: 'Lit Copper Bulb', solid: true, transparent: false, liquid: false, cross: false, redstone: true,
    hardness: 3.0, tool: 'pickaxe', minTier: TOOL_TIER.STONE, drop: BLOCK.COPPER_BULB, light: 15, lightRGB: [15, 11, 5],
    flammable: false, gravity: false, interactive: false, textures: { all: 'copper_bulb_lit' }, sound: 'stone',
  },
  [BLOCK.COPPER_GRATE]: {
    name: 'Copper Grate', solid: true, transparent: true, liquid: false, cross: false,
    hardness: 2.5, tool: 'pickaxe', minTier: TOOL_TIER.STONE, drop: BLOCK.COPPER_GRATE, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'copper_grate' }, sound: 'stone',
  },
  [BLOCK.TUFF]: {
    name: 'Tuff', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.5, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.TUFF, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'tuff' }, sound: 'stone',
  },
  [BLOCK.TUFF_BRICKS]: {
    name: 'Tuff Bricks', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.8, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.TUFF_BRICKS, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'tuff_bricks' }, sound: 'stone',
  },
  [BLOCK.TRIAL_SPAWNER]: {
    name: 'Trial Spawner', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 50.0, tool: 'pickaxe', minTier: TOOL_TIER.NETHERITE, drop: null, light: 8, lightRGB: [15, 9, 3],
    flammable: false, gravity: false, interactive: true,
    textures: { top: 'trial_spawner_top', bottom: 'trial_spawner_top', side: 'trial_spawner_side' }, sound: 'stone',
  },
  [BLOCK.VAULT]: {
    name: 'Trial Vault', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 50.0, tool: 'pickaxe', minTier: TOOL_TIER.NETHERITE, drop: null, light: 10, lightRGB: [15, 10, 4],
    flammable: false, gravity: false, interactive: true,
    textures: { top: 'vault_top', bottom: 'vault_top', front: 'vault_front', side: 'vault_side' }, sound: 'stone',
  },
  [BLOCK.LIGHTNING_ROD]: {
    name: 'Lightning Rod', solid: false, transparent: true, liquid: false, cross: false, model: 'end_rod', redstone: true,
    hardness: 2.0, tool: 'pickaxe', minTier: TOOL_TIER.STONE, drop: BLOCK.LIGHTNING_ROD, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'lightning_rod' }, sound: 'stone',
  },
  [BLOCK.OBSERVER]: {
    name: 'Observer', solid: true, transparent: false, liquid: false, cross: false, redstone: true,
    hardness: 3.0, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.OBSERVER, light: 0,
    flammable: false, gravity: false, interactive: false,
    textures: { top: 'observer_side', bottom: 'observer_side', front: 'observer_front', back: 'observer_back', side: 'observer_side' }, sound: 'stone',
  },
  [BLOCK.COMPARATOR]: {
    name: 'Redstone Comparator', solid: false, transparent: true, liquid: false, cross: false, model: 'repeater', redstone: true,
    hardness: 0.2, tool: 'none', minTier: 0, drop: BLOCK.COMPARATOR, light: 0,
    flammable: false, gravity: false, interactive: true, textures: { all: 'comparator' }, sound: 'stone',
  },
  [BLOCK.DISPENSER]: {
    name: 'Dispenser', solid: true, transparent: false, liquid: false, cross: false, redstone: true,
    hardness: 3.5, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.DISPENSER, light: 0,
    flammable: false, gravity: false, interactive: true,
    textures: { top: 'furnace_top', bottom: 'furnace_top', front: 'dispenser_front', side: 'furnace_side' }, sound: 'stone',
  },
  [BLOCK.HOPPER]: {
    name: 'Hopper', solid: true, transparent: false, liquid: false, cross: false, redstone: true,
    hardness: 3.0, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.HOPPER, light: 0,
    flammable: false, gravity: false, interactive: true,
    textures: { top: 'hopper_top', bottom: 'hopper_side', side: 'hopper_side' }, sound: 'stone',
  },
  [BLOCK.STONECUTTER]: {
    name: 'Stonecutter', solid: true, transparent: false, liquid: false, cross: false, halfHeight: 0.56,
    hardness: 3.0, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.STONECUTTER, light: 0,
    flammable: false, gravity: false, interactive: true,
    textures: { top: 'stonecutter_top', bottom: 'stone', side: 'stonecutter_side' }, sound: 'stone',
  },
  // Extended Uint16 block definitions (IDs 400..440)
  [BLOCK.MANGROVE_LOG]: {
    name: 'Mangrove Log', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.0, tool: 'axe', minTier: 0, drop: BLOCK.MANGROVE_LOG, light: 0,
    flammable: true, gravity: false, interactive: false,
    textures: { top: 'mangrove_log_top', bottom: 'mangrove_log_top', side: 'mangrove_log_side' }, sound: 'wood',
  },
  [BLOCK.MANGROVE_LEAVES]: {
    name: 'Mangrove Leaves', solid: true, transparent: true, liquid: false, cross: false,
    hardness: 0.25, tool: 'none', minTier: 0, drop: { id: BLOCK.OAK_SAPLING, chance: 0.08 }, light: 0,
    flammable: true, gravity: false, interactive: false,
    textures: { all: 'mangrove_leaves' }, biomeTint: 'foliage', sound: 'grass',
  },
  [BLOCK.MANGROVE_PLANKS]: {
    name: 'Mangrove Planks', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.5, tool: 'axe', minTier: 0, drop: BLOCK.MANGROVE_PLANKS, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'mangrove_planks' }, sound: 'wood',
  },
  [BLOCK.MANGROVE_ROOTS]: {
    name: 'Mangrove Roots', solid: true, transparent: true, liquid: false, cross: false,
    hardness: 0.8, tool: 'axe', minTier: 0, drop: BLOCK.MANGROVE_ROOTS, light: 0,
    flammable: true, gravity: false, interactive: false, textures: { all: 'mangrove_roots' }, sound: 'wood',
  },
  [BLOCK.MUD]: {
    name: 'Mud', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.6, tool: 'shovel', minTier: 0, drop: BLOCK.MUD, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'mud' }, sound: 'dirt',
  },
  [BLOCK.PACKED_MUD]: {
    name: 'Packed Mud', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.2, tool: 'pickaxe', minTier: 0, drop: BLOCK.PACKED_MUD, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'packed_mud' }, sound: 'stone',
  },
  [BLOCK.MUD_BRICKS]: {
    name: 'Mud Bricks', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.8, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.MUD_BRICKS, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'mud_bricks' }, sound: 'stone',
  },
  [BLOCK.PACKED_ICE]: {
    name: 'Packed Ice', solid: true, transparent: false, liquid: false, cross: false, slippery: 0.98,
    hardness: 0.65, tool: 'pickaxe', minTier: 0, drop: BLOCK.PACKED_ICE, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'packed_ice' }, sound: 'glass',
  },
  [BLOCK.BLUE_ICE]: {
    name: 'Blue Ice', solid: true, transparent: false, liquid: false, cross: false, slippery: 0.992,
    hardness: 2.2, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.BLUE_ICE, light: 2, lightRGB: [3, 8, 12],
    flammable: false, gravity: false, interactive: false, textures: { all: 'blue_ice' }, sound: 'glass',
  },
  [BLOCK.SMOOTH_BASALT]: {
    name: 'Smooth Basalt', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.5, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.SMOOTH_BASALT, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'smooth_basalt' }, sound: 'stone',
  },
  [BLOCK.CALCITE]: {
    name: 'Calcite', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.9, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.CALCITE, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'calcite' }, sound: 'stone',
  },
  [BLOCK.BUDDING_AMETHYST]: {
    name: 'Budding Amethyst', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.2, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: null, light: 2, lightRGB: [8, 3, 12],
    flammable: false, gravity: false, interactive: false, textures: { all: 'budding_amethyst' }, sound: 'glass',
  },
  [BLOCK.SMALL_AMETHYST_BUD]: {
    name: 'Small Amethyst Bud', solid: false, transparent: true, liquid: false, cross: true,
    hardness: 1.2, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: { id: ITEM.AMETHYST_SHARD, count: 1 }, light: 2, lightRGB: [8, 3, 12],
    flammable: false, gravity: false, interactive: false, textures: { all: 'small_amethyst_bud' }, sound: 'glass',
  },
  [BLOCK.MEDIUM_AMETHYST_BUD]: {
    name: 'Medium Amethyst Bud', solid: false, transparent: true, liquid: false, cross: true,
    hardness: 1.3, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: { id: ITEM.AMETHYST_SHARD, count: 2 }, light: 3, lightRGB: [10, 4, 14],
    flammable: false, gravity: false, interactive: false, textures: { all: 'medium_amethyst_bud' }, sound: 'glass',
  },
  [BLOCK.LARGE_AMETHYST_BUD]: {
    name: 'Large Amethyst Bud', solid: false, transparent: true, liquid: false, cross: true,
    hardness: 1.4, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: { id: ITEM.AMETHYST_SHARD, count: 3 }, light: 4, lightRGB: [12, 5, 15],
    flammable: false, gravity: false, interactive: false, textures: { all: 'large_amethyst_bud' }, sound: 'glass',
  },
  [BLOCK.AMETHYST_CLUSTER]: {
    name: 'Amethyst Cluster', solid: false, transparent: true, liquid: false, cross: true,
    hardness: 1.5, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: { id: ITEM.AMETHYST_SHARD, min: 4, max: 4 }, light: 6, lightRGB: [14, 6, 15],
    flammable: false, gravity: false, interactive: false, textures: { all: 'amethyst_cluster' }, sound: 'glass',
  },
  [BLOCK.CRAFTER]: {
    name: 'Crafter', solid: true, transparent: false, liquid: false, cross: false, redstone: true,
    hardness: 2.0, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.CRAFTER, light: 0,
    flammable: false, gravity: false, interactive: true,
    textures: { top: 'crafter_top', bottom: 'furnace_top', front: 'crafter_front', side: 'crafter_side' }, sound: 'stone',
  },
  [BLOCK.CONDUIT]: {
    name: 'Conduit', solid: true, transparent: true, liquid: false, cross: false,
    hardness: 3.0, tool: 'pickaxe', minTier: 0, drop: BLOCK.CONDUIT, light: 15, lightRGB: [4, 15, 15],
    flammable: false, gravity: false, interactive: true, textures: { all: 'conduit' }, sound: 'glass',
  },
  [BLOCK.RESPAWN_ANCHOR]: {
    name: 'Respawn Anchor', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 10.0, tool: 'pickaxe', minTier: TOOL_TIER.DIAMOND, drop: BLOCK.RESPAWN_ANCHOR, light: 7, lightRGB: [11, 5, 15],
    flammable: false, gravity: false, interactive: true,
    textures: { top: 'respawn_anchor_top', bottom: 'obsidian', side: 'respawn_anchor_side' }, sound: 'stone',
  },
  [BLOCK.SOUL_CAMPFIRE]: {
    name: 'Soul Campfire', solid: false, transparent: true, liquid: false, cross: false, halfHeight: 0.45,
    hardness: 1.5, tool: 'axe', minTier: 0, drop: BLOCK.SOUL_SOIL, light: 11, lightRGB: [4, 13, 15],
    flammable: false, gravity: false, interactive: true,
    textures: { top: 'soul_campfire_top', bottom: 'oak_log_top', side: 'campfire_side' }, sound: 'wood',
  },
  [BLOCK.LOOM]: {
    name: 'Loom', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.0, tool: 'axe', minTier: 0, drop: BLOCK.LOOM, light: 0,
    flammable: true, gravity: false, interactive: true,
    textures: { top: 'loom_top', bottom: 'oak_planks', front: 'loom_front', side: 'loom_side' }, sound: 'wood',
  },
  [BLOCK.CARTOGRAPHY_TABLE]: {
    name: 'Cartography Table', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.0, tool: 'axe', minTier: 0, drop: BLOCK.CARTOGRAPHY_TABLE, light: 0,
    flammable: true, gravity: false, interactive: true,
    textures: { top: 'cartography_top', bottom: 'spruce_planks', side: 'cartography_side' }, sound: 'wood',
  },
  [BLOCK.BELL]: {
    name: 'Bell', solid: true, transparent: true, liquid: false, cross: false,
    hardness: 3.0, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.BELL, light: 0,
    flammable: false, gravity: false, interactive: true, textures: { all: 'bell' }, sound: 'stone',
  },
  [BLOCK.CAULDRON]: {
    name: 'Cauldron', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.0, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.CAULDRON, light: 0,
    flammable: false, gravity: false, interactive: true,
    textures: { top: 'cauldron_top', bottom: 'cauldron_side', side: 'cauldron_side' }, sound: 'stone',
  },
  [BLOCK.COMPOSTER]: {
    name: 'Composter', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.9, tool: 'axe', minTier: 0, drop: BLOCK.COMPOSTER, light: 0,
    flammable: true, gravity: false, interactive: true,
    textures: { top: 'composter_top', bottom: 'oak_planks', side: 'composter_side' }, sound: 'wood',
  },
  [BLOCK.LECTERN]: {
    name: 'Lectern', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.0, tool: 'axe', minTier: 0, drop: BLOCK.LECTERN, light: 0,
    flammable: true, gravity: false, interactive: true,
    textures: { top: 'lectern_top', bottom: 'oak_planks', side: 'lectern_side' }, sound: 'wood',
  },
  [BLOCK.FLETCHING_TABLE]: {
    name: 'Fletching Table', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.0, tool: 'axe', minTier: 0, drop: BLOCK.FLETCHING_TABLE, light: 0,
    flammable: true, gravity: false, interactive: true,
    textures: { top: 'fletching_top', bottom: 'birch_planks', side: 'fletching_side' }, sound: 'wood',
  },
  [BLOCK.BLAST_FURNACE]: {
    name: 'Blast Furnace', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 3.5, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.BLAST_FURNACE, light: 0,
    flammable: false, gravity: false, interactive: true,
    textures: { top: 'blast_furnace_top', bottom: 'furnace_top', front: 'blast_furnace_front', side: 'blast_furnace_side' }, sound: 'stone',
  },
  [BLOCK.SMOKER]: {
    name: 'Smoker', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 3.5, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.SMOKER, light: 0,
    flammable: false, gravity: false, interactive: true,
    textures: { top: 'smoker_top', bottom: 'furnace_top', front: 'smoker_front', side: 'smoker_side' }, sound: 'stone',
  },
  [BLOCK.JUKEBOX]: {
    name: 'Jukebox', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 2.0, tool: 'axe', minTier: 0, drop: BLOCK.JUKEBOX, light: 0,
    flammable: true, gravity: false, interactive: true,
    textures: { top: 'jukebox_top', bottom: 'note_block', side: 'note_block' }, sound: 'wood',
  },
  [BLOCK.NOTE_BLOCK]: {
    name: 'Note Block', solid: true, transparent: false, liquid: false, cross: false, redstone: true,
    hardness: 0.9, tool: 'axe', minTier: 0, drop: BLOCK.NOTE_BLOCK, light: 0,
    flammable: true, gravity: false, interactive: true, textures: { all: 'note_block' }, sound: 'wood',
  },
  [BLOCK.FIRE]: {
    name: 'Fire', solid: false, transparent: true, liquid: false, cross: true,
    hardness: 0.05, tool: 'none', minTier: 0, drop: null, light: 15, lightRGB: [15, 9, 2],
    flammable: false, gravity: false, interactive: false, textures: { all: 'fire' }, sound: 'wood',
  },
  [BLOCK.CONCRETE_POWDER_WHITE]: {
    name: 'White Concrete Powder', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.6, tool: 'shovel', minTier: 0, drop: BLOCK.CONCRETE_POWDER_WHITE, light: 0,
    flammable: false, gravity: true, interactive: false, textures: { all: 'concrete_powder_white' }, sound: 'sand',
  },
  [BLOCK.CONCRETE_WHITE]: {
    name: 'White Concrete', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.8, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.CONCRETE_WHITE, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'concrete_white' }, sound: 'stone',
  },
  [BLOCK.CONCRETE_POWDER_CYAN]: {
    name: 'Cyan Concrete Powder', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 0.6, tool: 'shovel', minTier: 0, drop: BLOCK.CONCRETE_POWDER_CYAN, light: 0,
    flammable: false, gravity: true, interactive: false, textures: { all: 'concrete_powder_cyan' }, sound: 'sand',
  },
  [BLOCK.CONCRETE_CYAN]: {
    name: 'Cyan Concrete', solid: true, transparent: false, liquid: false, cross: false,
    hardness: 1.8, tool: 'pickaxe', minTier: TOOL_TIER.WOOD, drop: BLOCK.CONCRETE_CYAN, light: 0,
    flammable: false, gravity: false, interactive: false, textures: { all: 'concrete_cyan' }, sound: 'stone',
  },
  [BLOCK.SIGN_OAK]: {
    name: 'Oak Sign', solid: false, transparent: true, liquid: false, cross: false, halfHeight: 0.6,
    hardness: 0.8, tool: 'axe', minTier: 0, drop: BLOCK.SIGN_OAK, light: 0,
    flammable: true, gravity: false, interactive: true, textures: { all: 'sign_oak' }, sound: 'wood',
  },
  [BLOCK.ITEM_FRAME]: {
    name: 'Item Frame', solid: false, transparent: true, liquid: false, cross: false, halfHeight: 0.3,
    hardness: 0.4, tool: 'none', minTier: 0, drop: BLOCK.ITEM_FRAME, light: 0,
    flammable: false, gravity: false, interactive: true, textures: { all: 'item_frame' }, sound: 'wood',
  },
  [BLOCK.ARMOR_STAND]: {
    name: 'Armor Stand', solid: false, transparent: true, liquid: false, cross: true,
    hardness: 0.6, tool: 'none', minTier: 0, drop: BLOCK.ARMOR_STAND, light: 0,
    flammable: false, gravity: true, interactive: true, textures: { all: 'armor_stand' }, sound: 'wood',
  },
  [BLOCK.BUBBLE_COLUMN_UP]: {
    name: 'Soul Bubble Column', solid: false, transparent: true, liquid: true, cross: false,
    hardness: Infinity, tool: 'none', minTier: 99, drop: null, light: 2, lightRGB: [4, 10, 14],
    flammable: false, gravity: false, interactive: false, textures: { all: 'bubble_up' }, biomeTint: 'water', sound: 'water',
  },
  [BLOCK.BUBBLE_COLUMN_DOWN]: {
    name: 'Magma Bubble Column', solid: false, transparent: true, liquid: true, cross: false,
    hardness: Infinity, tool: 'none', minTier: 99, drop: null, light: 2, lightRGB: [10, 6, 4],
    flammable: false, gravity: false, interactive: false, textures: { all: 'bubble_down' }, biomeTint: 'water', sound: 'water',
  },
};

const TOOL_SPECS = [
  ['WOOD', TOOL_TIER.WOOD, 59, 2.0, 0],
  ['STONE', TOOL_TIER.STONE, 131, 4.0, 1],
  ['IRON', TOOL_TIER.IRON, 250, 6.0, 2],
  ['DIAMOND', TOOL_TIER.DIAMOND, 1561, 8.0, 3],
  ['NETHERITE', TOOL_TIER.NETHERITE, 2031, 9.5, 4],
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
  // Items
  [ITEM.WHEAT_SEEDS]: { name: 'Wheat Seeds', stack: MAX_STACK },
  [ITEM.BONE_MEAL]: { name: 'Bone Meal', stack: MAX_STACK },
  [ITEM.MILK_BUCKET]: { name: 'Milk Bucket', stack: 1, drinkable: true, clearsEffects: true },
  [ITEM.WOOD_HOE]: { name: 'Wood Hoe', stack: 1, toolType: 'hoe', tier: TOOL_TIER.WOOD, maxDurability: 59, speedMult: 1.0, attackDamage: 1 },
  [ITEM.STONE_HOE]: { name: 'Stone Hoe', stack: 1, toolType: 'hoe', tier: TOOL_TIER.STONE, maxDurability: 131, speedMult: 1.0, attackDamage: 1 },
  [ITEM.IRON_HOE]: { name: 'Iron Hoe', stack: 1, toolType: 'hoe', tier: TOOL_TIER.IRON, maxDurability: 250, speedMult: 1.0, attackDamage: 1 },
  [ITEM.DIAMOND_HOE]: { name: 'Diamond Hoe', stack: 1, toolType: 'hoe', tier: TOOL_TIER.DIAMOND, maxDurability: 1561, speedMult: 1.0, attackDamage: 1 },
  [ITEM.BOW]: { name: 'Bow', stack: 1, toolType: 'bow', maxDurability: 384, enchantCat: 'bow' },
  [ITEM.ARROW]: { name: 'Arrow', stack: MAX_STACK },
  [ITEM.SHIELD]: { name: 'Shield', stack: 1, toolType: 'shield', maxDurability: 336 },
  [ITEM.SNOWBALL]: { name: 'Snowball', stack: 16 },
  [ITEM.EGG]: { name: 'Egg', stack: 16 },
  [ITEM.LAPIS_LAZULI]: { name: 'Lapis Lazuli', stack: MAX_STACK },
  [ITEM.QUARTZ]: { name: 'Nether Quartz', stack: MAX_STACK },
  [ITEM.BLAZE_ROD]: { name: 'Blaze Rod', stack: MAX_STACK },
  [ITEM.BLAZE_POWDER]: { name: 'Blaze Powder', stack: MAX_STACK },
  [ITEM.GHAST_TEAR]: { name: 'Ghast Tear', stack: MAX_STACK },
  [ITEM.MAGMA_CREAM]: { name: 'Magma Cream', stack: MAX_STACK },
  [ITEM.NETHER_WART]: { name: 'Nether Wart', stack: MAX_STACK },
  [ITEM.SUGAR]: { name: 'Sugar', stack: MAX_STACK },
  [ITEM.EYE_OF_ENDER]: { name: 'Eye of Ender', stack: 16 },
  [ITEM.GLASS_BOTTLE]: { name: 'Glass Bottle', stack: MAX_STACK },
  [ITEM.WATER_BOTTLE]: { name: 'Water Bottle', stack: 1, drinkable: true },
  [ITEM.AWKWARD_POTION]: { name: 'Awkward Potion', stack: 1, drinkable: true },
  [ITEM.POTION_HEALING]: { name: 'Potion of Healing', stack: 1, drinkable: true, heal: 8 },
  [ITEM.POTION_SWIFTNESS]: { name: 'Potion of Swiftness', stack: 1, drinkable: true, effect: { id: 'speed', duration: 90 } },
  [ITEM.POTION_FIRE_RES]: { name: 'Potion of Fire Resistance', stack: 1, drinkable: true, effect: { id: 'fire_res', duration: 120 } },
  [ITEM.POTION_STRENGTH]: { name: 'Potion of Strength', stack: 1, drinkable: true, effect: { id: 'strength', duration: 90 } },
  [ITEM.POTION_REGEN]: { name: 'Potion of Regeneration', stack: 1, drinkable: true, effect: { id: 'regen', duration: 45 } },
  [ITEM.POTION_NIGHT_VISION]: { name: 'Potion of Night Vision', stack: 1, drinkable: true, effect: { id: 'night_vision', duration: 150 } },
  [ITEM.OAK_BOAT]: { name: 'Oak Boat', stack: 1 },
  [ITEM.MINECART]: { name: 'Minecart', stack: 1 },
  // Endgame & Vertical Progression Items
  [ITEM.NETHERITE_SCRAP]: { name: 'Netherite Scrap', stack: MAX_STACK, fireproof: true },
  [ITEM.NETHERITE_INGOT]: { name: 'Netherite Ingot', stack: MAX_STACK, fireproof: true },
  [ITEM.NETHERITE_UPGRADE]: { name: 'Netherite Upgrade', stack: MAX_STACK },
  [ITEM.NETHERITE_HOE]: { name: 'Netherite Hoe', stack: 1, toolType: 'hoe', tier: TOOL_TIER.NETHERITE, maxDurability: 2031, speedMult: 1.5, attackDamage: 1, fireproof: true },
  [ITEM.ELYTRA]: { name: 'Elytra', stack: 1, armorSlot: 'chestplate', defense: 0, maxDurability: 432, isElytra: true },
  [ITEM.FIREWORK_ROCKET]: { name: 'Firework Rocket', stack: MAX_STACK },
  [ITEM.SHULKER_SHELL]: { name: 'Shulker Shell', stack: MAX_STACK },
  [ITEM.NETHER_STAR]: { name: 'Nether Star', stack: MAX_STACK, fireproof: true },
  [ITEM.TOTEM_OF_UNDYING]: { name: 'Totem of Undying', stack: 1 },
  // 0.3 pre-release Living World Items
  [ITEM.GLOW_BERRIES]: { name: 'Glow Berries', stack: MAX_STACK, food: 2, saturation: 2 },
  [ITEM.TRIDENT]: { name: 'Trident', stack: 1, toolType: 'trident', tier: TOOL_TIER.DIAMOND, maxDurability: 250, speedMult: 1.5, attackDamage: 9 },
  [ITEM.PRISMARINE_SHARD]: { name: 'Prismarine Shard', stack: MAX_STACK },
  [ITEM.PRISMARINE_CRYSTALS]: { name: 'Prismarine Crystals', stack: MAX_STACK },
  [ITEM.HEART_OF_THE_SEA]: { name: 'Heart of the Sea', stack: MAX_STACK },
  [ITEM.TREASURE_MAP]: { name: 'Buried Treasure Map', stack: 1 },
  [ITEM.KELP]: { name: 'Kelp', stack: MAX_STACK },
  [ITEM.DRIED_KELP]: { name: 'Dried Kelp', stack: MAX_STACK, food: 2, saturation: 2 },
  [ITEM.INK_SAC]: { name: 'Ink Sac', stack: MAX_STACK },
  [ITEM.ECHO_SHARD]: { name: 'Echo Shard', stack: MAX_STACK },
  [ITEM.RECOVERY_COMPASS]: { name: 'Recovery Compass', stack: 1 },
  [ITEM.POTION_WATER_BREATHING]: { name: 'Potion of Water Breathing', stack: 1, drinkable: true, effect: { id: 'water_breathing', duration: 180 } },
  // 0.5 pre-release: Tricky Trials, Copper Age, Horses & Armor Trims Items
  [ITEM.RAW_COPPER]: { name: 'Raw Copper', stack: MAX_STACK },
  [ITEM.COPPER_INGOT]: { name: 'Copper Ingot', stack: MAX_STACK },
  [ITEM.WIND_CHARGE]: { name: 'Wind Charge', stack: MAX_STACK, windCharge: true },
  [ITEM.BREEZE_ROD]: { name: 'Breeze Rod', stack: MAX_STACK },
  [ITEM.TRIAL_KEY]: { name: 'Trial Key', stack: MAX_STACK },
  [ITEM.HEAVY_CORE]: { name: 'Heavy Core', stack: MAX_STACK },
  [ITEM.HONEYCOMB]: { name: 'Honeycomb', stack: MAX_STACK },
  [ITEM.SADDLE]: { name: 'Saddle', stack: 1 },
  [ITEM.CROSSBOW]: { name: 'Crossbow', stack: 1, toolType: 'crossbow', maxDurability: 465, enchantCat: 'bow' },
  [ITEM.SPECTRAL_ARROW]: { name: 'Spectral Arrow', stack: MAX_STACK },
  [ITEM.OMINOUS_BOTTLE]: { name: 'Ominous Bottle', stack: 16, drinkable: true, effect: { id: 'bad_omen', duration: 300 } },
  [ITEM.TRIM_SILENCE]: { name: 'Silence Armor Trim', stack: MAX_STACK, trimPattern: 'silence' },
  [ITEM.TRIM_BOLT]: { name: 'Bolt Armor Trim', stack: MAX_STACK, trimPattern: 'bolt' },
  [ITEM.TRIM_FLOW]: { name: 'Flow Armor Trim', stack: MAX_STACK, trimPattern: 'flow' },
  // Extended items (IDs 1000..1032)
  [ITEM.AMETHYST_SHARD]: { name: 'Amethyst Shard', stack: MAX_STACK },
  [ITEM.NAUTILUS_SHELL]: { name: 'Nautilus Shell', stack: MAX_STACK },
  [ITEM.WOLF_ARMOR]: { name: 'Wolf Armor', stack: 1, maxDurability: 64 },
  [ITEM.ARMADILLO_SCUTE]: { name: 'Armadillo Scute', stack: MAX_STACK },
  [ITEM.WARPED_FUNGUS_ON_STICK]: { name: 'Warped Fungus on a Stick', stack: 1, maxDurability: 100 },
  [ITEM.CARROT_ON_STICK]: { name: 'Carrot on a Stick', stack: 1, maxDurability: 25 },
  [ITEM.SHEARS]: { name: 'Shears', stack: 1, toolType: 'shears', tier: TOOL_TIER.IRON, maxDurability: 238, speedMult: 5.0 },
  [ITEM.GLOW_INK_SAC]: { name: 'Glow Ink Sac', stack: MAX_STACK },
  [ITEM.RAW_MUTTON]: { name: 'Raw Mutton', stack: MAX_STACK, food: 2, saturation: 1.2 },
  [ITEM.COOKED_MUTTON]: { name: 'Cooked Mutton', stack: MAX_STACK, food: 6, saturation: 9.6 },
  [ITEM.RAW_COD]: { name: 'Raw Cod', stack: MAX_STACK, food: 2, saturation: 0.4 },
  [ITEM.COOKED_COD]: { name: 'Cooked Cod', stack: MAX_STACK, food: 5, saturation: 6.0 },
  [ITEM.RAW_SALMON]: { name: 'Raw Salmon', stack: MAX_STACK, food: 2, saturation: 0.4 },
  [ITEM.COOKED_SALMON]: { name: 'Cooked Salmon', stack: MAX_STACK, food: 6, saturation: 9.6 },
  [ITEM.FISHING_ROD]: { name: 'Fishing Rod', stack: 1, toolType: 'fishing_rod', maxDurability: 64 },
  [ITEM.BOOK_AND_QUILL]: { name: 'Book and Quill', stack: 1 },
  [ITEM.WRITTEN_BOOK]: { name: 'Written Book', stack: 16 },
  [ITEM.LEAD]: { name: 'Lead', stack: MAX_STACK },
  [ITEM.NAME_TAG]: { name: 'Name Tag', stack: MAX_STACK },
  [ITEM.PHANTOM_MEMBRANE]: { name: 'Phantom Membrane', stack: MAX_STACK },
  [ITEM.TURTLE_SCUTE]: { name: 'Turtle Scute', stack: MAX_STACK },
  [ITEM.TURTLE_HELMET]: { name: 'Turtle Shell', stack: 1, armorSlot: 'helmet', defense: 2, maxDurability: 275, waterBreathing: true },
  [ITEM.PUFFERFISH]: { name: 'Pufferfish', stack: MAX_STACK, food: 1, saturation: 0.2 },
  [ITEM.CHEST_BOAT]: { name: 'Oak Boat with Chest', stack: 1 },
  [ITEM.CHEST_MINECART]: { name: 'Minecart with Chest', stack: 1 },
  [ITEM.TNT_MINECART]: { name: 'Minecart with TNT', stack: 1 },
  [ITEM.DISC_NEON_DAWN]: { name: 'Music Disc — Neon Dawn', stack: 1, discId: 'neon_dawn' },
  [ITEM.DISC_DEEP_ECHO]: { name: 'Music Disc — Deep Echo', stack: 1, discId: 'deep_echo' },
  [ITEM.DISC_NETHER_PULSE]: { name: 'Music Disc — Nether Pulse', stack: 1, discId: 'nether_pulse' },
  [ITEM.DISC_PALE_WALTZ]: { name: 'Music Disc — Pale Waltz', stack: 1, discId: 'pale_waltz' },
  [ITEM.DISC_OCEAN_DRIFT]: { name: 'Music Disc — Ocean Drift', stack: 1, discId: 'ocean_drift' },
  [ITEM.DISC_END_HORIZON]: { name: 'Music Disc — End Horizon', stack: 1, discId: 'end_horizon' },
  [ITEM.CARROT]: { name: 'Carrot', stack: MAX_STACK, food: 3, saturation: 3.6 },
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
ITEM_DEFS[ITEM.NETHERITE_HELMET] = { name: 'Netherite Helmet', stack: 1, armorSlot: 'helmet', defense: 3, maxDurability: 407, toughness: 3, knockbackRes: 0.1, fireproof: true };
ITEM_DEFS[ITEM.NETHERITE_CHESTPLATE] = { name: 'Netherite Chestplate', stack: 1, armorSlot: 'chestplate', defense: 8, maxDurability: 592, toughness: 3, knockbackRes: 0.1, fireproof: true };
ITEM_DEFS[ITEM.NETHERITE_LEGGINGS] = { name: 'Netherite Leggings', stack: 1, armorSlot: 'leggings', defense: 6, maxDurability: 555, toughness: 3, knockbackRes: 0.1, fireproof: true };
ITEM_DEFS[ITEM.NETHERITE_BOOTS] = { name: 'Netherite Boots', stack: 1, armorSlot: 'boots', defense: 3, maxDurability: 481, toughness: 3, knockbackRes: 0.1, fireproof: true };
ITEM_DEFS[ITEM.GOLD_HELMET] = { name: 'Golden Helmet', stack: 1, armorSlot: 'helmet', defense: 2, maxDurability: 77, isGoldArmor: true };
ITEM_DEFS[ITEM.GOLD_CHESTPLATE] = { name: 'Golden Chestplate', stack: 1, armorSlot: 'chestplate', defense: 5, maxDurability: 112, isGoldArmor: true };
ITEM_DEFS[ITEM.GOLD_LEGGINGS] = { name: 'Golden Leggings', stack: 1, armorSlot: 'leggings', defense: 3, maxDurability: 105, isGoldArmor: true };
ITEM_DEFS[ITEM.GOLD_BOOTS] = { name: 'Golden Boots', stack: 1, armorSlot: 'boots', defense: 1, maxDurability: 91, isGoldArmor: true };

for (const [eggIdStr, spec] of Object.entries(SPAWN_EGG_SPECS)) {
  const eggId = Number(eggIdStr);
  ITEM_DEFS[eggId] = { name: spec.name, stack: 64, spawnEgg: spec.mob };
}

export const SMELT_RECIPES = {
  [BLOCK.IRON_ORE]: { output: ITEM.IRON_INGOT, count: 1, xp: 0.7 },
  [BLOCK.GOLD_ORE]: { output: ITEM.GOLD_INGOT, count: 1, xp: 1.0 },
  [BLOCK.DEEPSLATE_IRON_ORE]: { output: ITEM.IRON_INGOT, count: 1, xp: 0.7 },
  [BLOCK.DEEPSLATE_GOLD_ORE]: { output: ITEM.GOLD_INGOT, count: 1, xp: 1.0 },
  [BLOCK.DEEPSLATE_LAPIS_ORE]: { output: ITEM.LAPIS_LAZULI, count: 1, xp: 0.5 },
  [BLOCK.COBBLESTONE]: { output: BLOCK.STONE, count: 1, xp: 0.1 },
  [BLOCK.SAND]: { output: BLOCK.GLASS, count: 1, xp: 0.1 },
  [BLOCK.CLAY]: { output: BLOCK.TERRACOTTA, count: 1, xp: 0.35 },
  [BLOCK.OAK_LOG]: { output: ITEM.CHARCOAL, count: 1, xp: 0.15 },
  [BLOCK.BIRCH_LOG]: { output: ITEM.CHARCOAL, count: 1, xp: 0.15 },
  [BLOCK.SPRUCE_LOG]: { output: ITEM.CHARCOAL, count: 1, xp: 0.15 },
  [BLOCK.JUNGLE_LOG]: { output: ITEM.CHARCOAL, count: 1, xp: 0.15 },
  [BLOCK.ACACIA_LOG]: { output: ITEM.CHARCOAL, count: 1, xp: 0.15 },
  [BLOCK.CHERRY_LOG]: { output: ITEM.CHARCOAL, count: 1, xp: 0.15 },
  [ITEM.CLAY_BALL]: { output: ITEM.BRICK, count: 1, xp: 0.3 },
  [ITEM.KELP]: { output: ITEM.DRIED_KELP, count: 1, xp: 0.1 },
  [ITEM.RAW_PORK]: { output: ITEM.COOKED_PORK, count: 1, xp: 0.35 },
  [ITEM.RAW_BEEF]: { output: ITEM.COOKED_BEEF, count: 1, xp: 0.35 },
  [ITEM.RAW_CHICKEN]: { output: ITEM.COOKED_CHICKEN, count: 1, xp: 0.35 },
  [BLOCK.NETHERRACK]: { output: BLOCK.NETHER_BRICKS, count: 1, xp: 0.1 },
  [BLOCK.NETHER_QUARTZ_ORE]: { output: ITEM.QUARTZ, count: 1, xp: 0.6 },
  [BLOCK.LAPIS_ORE]: { output: ITEM.LAPIS_LAZULI, count: 1, xp: 0.5 },
  [BLOCK.ANCIENT_DEBRIS]: { output: ITEM.NETHERITE_SCRAP, count: 1, xp: 2.0 },
  [ITEM.RAW_COPPER]: { output: ITEM.COPPER_INGOT, count: 1, xp: 0.7 },
  [BLOCK.COPPER_ORE]: { output: ITEM.COPPER_INGOT, count: 1, xp: 0.7 },
  [BLOCK.DEEPSLATE_COPPER_ORE]: { output: ITEM.COPPER_INGOT, count: 1, xp: 0.7 },
  [BLOCK.MANGROVE_LOG]: { output: ITEM.CHARCOAL, count: 1, xp: 0.15 },
  [ITEM.RAW_MUTTON]: { output: ITEM.COOKED_MUTTON, count: 1, xp: 0.35 },
  [ITEM.RAW_COD]: { output: ITEM.COOKED_COD, count: 1, xp: 0.35 },
  [ITEM.RAW_SALMON]: { output: ITEM.COOKED_SALMON, count: 1, xp: 0.35 },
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
  [BLOCK.JUNGLE_LOG]: 10,
  [BLOCK.ACACIA_LOG]: 10,
  [BLOCK.CHERRY_LOG]: 10,
  [BLOCK.CHERRY_PLANKS]: 7.5,
  [BLOCK.MANGROVE_LOG]: 10,
  [BLOCK.MANGROVE_PLANKS]: 7.5,
  [BLOCK.MANGROVE_ROOTS]: 7.5,
  [BLOCK.BAMBOO]: 2.5,
  [ITEM.STICK]: 2.5,
  [BLOCK.CRAFTING_TABLE]: 7.5,
  [BLOCK.CHEST]: 7.5,
  [BLOCK.BOOKSHELF]: 7.5,
  [ITEM.BLAZE_ROD]: 120,
};

const LUT_LEN = MAX_BLOCK_ID + 1; // 1024 slots for full Uint16 block IDs
export const SOLID_LUT = new Uint8Array(LUT_LEN);
export const TRANSPARENT_LUT = new Uint8Array(LUT_LEN);
TRANSPARENT_LUT.fill(1);
export const LIQUID_LUT = new Uint8Array(LUT_LEN);
export const WATERLOGGED_LUT = new Uint8Array(LUT_LEN);
export const OCCLUDES_AO_LUT = new Uint8Array(LUT_LEN);
export const LIGHT_LUT = new Uint8Array(LUT_LEN);
export const LIGHT_RGB_R = new Uint8Array(LUT_LEN);
export const LIGHT_RGB_G = new Uint8Array(LUT_LEN);
export const LIGHT_RGB_B = new Uint8Array(LUT_LEN);
export const LEAF_DIM_LUT = new Uint8Array(LUT_LEN);
export const IS_LEAF_LUT = new Uint8Array(LUT_LEN);
export const CUSTOM_MODEL_LUT = new Uint8Array(LUT_LEN);
export const BIOME_TINT_LUT = new Uint8Array(LUT_LEN); // 0=none, 1=grass, 2=foliage, 3=water
export const HAS_DROP_LUT = new Uint8Array(LUT_LEN);
export const GRAVITY_LUT = new Uint8Array(LUT_LEN);
export const FLAMMABLE_LUT = new Uint8Array(LUT_LEN);
const LIGHT_RGB_CACHE = new Array(LUT_LEN).fill(null);

for (const key of Object.keys(BLOCK_DEFS)) {
  const id = Number(key);
  if (id < 0 || id > MAX_BLOCK_ID) continue;
  const def = BLOCK_DEFS[id];
  if (!def) continue;
  def._id = id;
  if (def.solid) SOLID_LUT[id] = 1;
  TRANSPARENT_LUT[id] = def.transparent ? 1 : 0;
  if (def.liquid) LIQUID_LUT[id] = 1;
  if (def.underwaterPlant) WATERLOGGED_LUT[id] = 1;
  if (id !== BLOCK.AIR && def.solid && !def.transparent) OCCLUDES_AO_LUT[id] = 1;
  if (def.light > 0) LIGHT_LUT[id] = def.light;
  if (def.drop) HAS_DROP_LUT[id] = 1;
  if (def.gravity || id === BLOCK.ANVIL) GRAVITY_LUT[id] = 1;
  if (def.flammable) FLAMMABLE_LUT[id] = 1;
  if (def.cross || def.model || id === BLOCK.CACTUS) CUSTOM_MODEL_LUT[id] = 1;
  if (def.biomeTint === 'grass') BIOME_TINT_LUT[id] = 1;
  else if (def.biomeTint === 'foliage') BIOME_TINT_LUT[id] = 2;
  else if (def.biomeTint === 'water') BIOME_TINT_LUT[id] = 3;

  const isLeaf =
    id === BLOCK.OAK_LEAVES ||
    id === BLOCK.BIRCH_LEAVES ||
    id === BLOCK.SPRUCE_LEAVES ||
    id === BLOCK.PALE_OAK_LEAVES ||
    id === BLOCK.JUNGLE_LEAVES ||
    id === BLOCK.ACACIA_LEAVES ||
    id === BLOCK.CHERRY_LEAVES ||
    id === BLOCK.MANGROVE_LEAVES;
  if (isLeaf) IS_LEAF_LUT[id] = 1;
  if (isLeaf || id === BLOCK.WATER || id === BLOCK.ICE || id === BLOCK.BUBBLE_COLUMN_UP || id === BLOCK.BUBBLE_COLUMN_DOWN) LEAF_DIM_LUT[id] = 1;

  if (def.lightRGB) {
    const rgb = Object.freeze([def.lightRGB[0], def.lightRGB[1], def.lightRGB[2]]);
    LIGHT_RGB_CACHE[id] = rgb;
    LIGHT_RGB_R[id] = rgb[0];
    LIGHT_RGB_G[id] = rgb[1];
    LIGHT_RGB_B[id] = rgb[2];
  } else if (def.light > 0) {
    const rgb = Object.freeze([def.light, Math.max(0, def.light - 3), Math.max(0, def.light - 8)]);
    LIGHT_RGB_CACHE[id] = rgb;
    LIGHT_RGB_R[id] = rgb[0];
    LIGHT_RGB_G[id] = rgb[1];
    LIGHT_RGB_B[id] = rgb[2];
  }
}

export function isBlock(id) {
  return id > 0 && id <= MAX_BLOCK_ID && Boolean(BLOCK_DEFS[id]);
}

export function getDef(id) {
  if (id === 0 || id == null) return BLOCK_DEFS[BLOCK.AIR];
  return BLOCK_DEFS[id] || ITEM_DEFS[id] || null;
}

export function isSolid(id) {
  return (id & ~MAX_BLOCK_ID) === 0 && SOLID_LUT[id] === 1;
}

export function isTransparent(id) {
  return (id & ~MAX_BLOCK_ID) !== 0 || TRANSPARENT_LUT[id] === 1;
}

export function isLiquid(id) {
  return (id & ~MAX_BLOCK_ID) === 0 && LIQUID_LUT[id] === 1;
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

export function _unpackTool(toolOrId) {
  if (toolOrId && typeof toolOrId === 'object') {
    return { id: toolOrId.id || 0, enchants: toolOrId.enchants || null };
  }
  return { id: toolOrId || 0, enchants: null };
}

export function getAttackDamage(itemOrId) {
  const { id, enchants } = _unpackTool(itemOrId);
  let dmg = ITEM_DEFS[id]?.attackDamage || 1;
  const sharp = enchants?.sharpness || 0;
  if (sharp > 0) dmg += 0.5 + sharp * 0.75;
  return dmg;
}

export function getFoodInfo(id) {
  const def = ITEM_DEFS[id];
  if (!def || !def.food) return null;
  return { food: def.food, saturation: def.saturation || def.food, heal: def.heal || 0 };
}

export function getArmorInfo(id) {
  const def = ITEM_DEFS[id];
  if (!def || !def.armorSlot) return null;
  return { slot: def.armorSlot, defense: def.defense, maxDurability: def.maxDurability };
}

export function canHarvest(blockId, toolOrId) {
  const { id: toolId } = _unpackTool(toolOrId);
  const def = BLOCK_DEFS[blockId];
  if (!def || !def.drop) return false;
  if (def.minTier === 0) return true;
  const toolDef = ITEM_DEFS[toolId];
  if (!toolDef) return false;
  if (def.tool !== 'none' && toolDef.toolType !== def.tool) return false;
  return toolDef.tier >= def.minTier;
}

export function getBreakTime(blockId, toolOrId, creative = false) {
  if (creative) return 0.05;
  const { id: toolId, enchants } = _unpackTool(toolOrId);
  const def = BLOCK_DEFS[blockId];
  if (!def || def.hardness === Infinity) return Infinity;
  if (def.hardness <= 0.1) return Math.max(0.05, def.hardness);

  const toolDef = ITEM_DEFS[toolId];
  const isRightTool = toolDef && def.tool !== 'none' && toolDef.toolType === def.tool;
  let speed = isRightTool ? toolDef.speedMult : 1.0;
  const eff = enchants?.efficiency || 0;
  if (eff > 0 && isRightTool) speed *= (1 + eff * 0.45);
  const harvestable = canHarvest(blockId, toolId);
  const penalty = harvestable ? 1.0 : 2.6;
  return Math.max(0.08, (def.hardness * penalty) / speed);
}

export function getBlockDrop(blockId, toolOrId, rng = Math.random) {
  const { id: toolId, enchants } = _unpackTool(toolOrId);
  if (!canHarvest(blockId, toolId)) return null;
  const def = BLOCK_DEFS[blockId];
  if (!def || !def.drop) return null;
  const d = def.drop;
  const fortune = enchants?.fortune || 0;
  const fortuneMult = fortune > 0 && d !== blockId ? (1 + Math.floor(rng() * (fortune + 1))) : 1;
  if (typeof d === 'number') return { id: d, count: d === blockId ? 1 : fortuneMult };
  if (d.alt && rng() < (d.altChance || 0.1)) return { id: d.alt, count: 1 };
  if (d.chance != null) return rng() < d.chance ? { id: d.id, count: d.count || 1 } : null;
  if (d.min != null && d.max != null) {
    const base = d.min + Math.floor(rng() * (d.max - d.min + 1));
    return { id: d.id, count: base * fortuneMult };
  }
  return { id: d.id, count: (d.count || 1) * (d.id === blockId ? 1 : fortuneMult) };
}

export function getBlockDrops(blockId, toolOrId, rng = Math.random) {
  const primary = getBlockDrop(blockId, toolOrId, rng);
  const def = BLOCK_DEFS[blockId];
  const out = [];
  if (primary) out.push(primary);
  const d = def?.drop;
  if (d && typeof d === 'object' && d.bonusId) {
    if (d.bonusMin != null && d.bonusMax != null) {
      const cnt = d.bonusMin + Math.floor(rng() * (d.bonusMax - d.bonusMin + 1));
      if (cnt > 0) out.push({ id: d.bonusId, count: cnt });
    } else if (d.bonusChance != null && rng() < d.bonusChance) {
      out.push({ id: d.bonusId, count: 1 });
    }
  }
  return out;
}

export function getLightRGB(id) {
  return (id & ~MAX_BLOCK_ID) === 0 ? LIGHT_RGB_CACHE[id] : null;
}

export function isHalfBlock(id) {
  return Boolean(BLOCK_DEFS[id]?.halfHeight);
}

const HIDDEN_CATALOG = new Set([
  BLOCK.AIR, BLOCK.FURNACE_LIT, BLOCK.OAK_DOOR_OPEN,
  BLOCK.WHEAT_0, BLOCK.WHEAT_1, BLOCK.WHEAT_2, BLOCK.WHEAT_3, BLOCK.FARMLAND_WET,
  BLOCK.REDSTONE_TORCH_OFF, BLOCK.REDSTONE_LAMP_LIT, BLOCK.COPPER_BULB_LIT, BLOCK.PISTON_HEAD,
  BLOCK.NETHER_PORTAL, BLOCK.END_PORTAL, BLOCK.END_PORTAL_FRAME_EYE,
  BLOCK.END_GATEWAY, BLOCK.FIRE, BLOCK.BUBBLE_COLUMN_UP, BLOCK.BUBBLE_COLUMN_DOWN,
]);

export function getAllPlaceableAndItems() {
  const blocks = Object.keys(BLOCK_DEFS)
    .map(Number)
    .filter((id) => !HIDDEN_CATALOG.has(id))
    .sort((a, b) => a - b);
  const items = Object.keys(ITEM_DEFS)
    .map(Number)
    .sort((a, b) => a - b);
  return [...blocks, ...items];
}

export function isSpawnEgg(id) {
  return Boolean(SPAWN_EGG_SPECS[id]);
}

export function getSpawnEggMobType(id) {
  return SPAWN_EGG_SPECS[id]?.mob || null;
}

const REDSTONE_IDS = new Set([
  BLOCK.REDSTONE_WIRE, BLOCK.REDSTONE_TORCH, BLOCK.REDSTONE_LAMP, BLOCK.REDSTONE_LAMP_LIT,
  BLOCK.REDSTONE_BLOCK, BLOCK.LEVER, BLOCK.STONE_BUTTON, BLOCK.PRESSURE_PLATE,
  BLOCK.PISTON, BLOCK.STICKY_PISTON, BLOCK.OBSERVER, BLOCK.COMPARATOR, BLOCK.DISPENSER,
  BLOCK.HOPPER, BLOCK.CRAFTER, BLOCK.COPPER_BULB, BLOCK.COPPER_BULB_LIT, BLOCK.TNT,
  BLOCK.RAIL, BLOCK.POWERED_RAIL, BLOCK.NOTE_BLOCK, BLOCK.SCULK_SENSOR, BLOCK.OAK_DOOR_CLOSED,
  ITEM.REDSTONE, ITEM.MINECART, ITEM.CHEST_MINECART, ITEM.TNT_MINECART,
]);

export function getCreativeCategory(id) {
  if (SPAWN_EGG_SPECS[id]) return 'eggs';
  if (REDSTONE_IDS.has(id)) return 'redstone';
  const def = getDef(id);
  if (!def) return 'blocks';
  if (
    def.toolType || def.armorSlot || def.weaponDmg || def.isBow || def.isCrossbow ||
    def.isShield || def.isTrident || def.isMace || id === ITEM.ARROW || id === ITEM.SPECTRAL_ARROW ||
    id === ITEM.FLINT_AND_STEEL || id === ITEM.FISHING_ROD || id === ITEM.SHEARS ||
    id === ITEM.SPYGLASS || id === ITEM.WIND_CHARGE || id === ITEM.TOTEM_OF_UNDYING ||
    id === ITEM.ELYTRA || id === ITEM.FIREWORK_ROCKET || id === ITEM.WOLF_ARMOR
  ) return 'combat';
  if (
    def.food || def.potion || def.cross || def.isLeaf || def.sapling || def.underwaterPlant ||
    id === ITEM.BONE || id === ITEM.BONE_MEAL || id === ITEM.WHEAT || id === ITEM.WHEAT_SEEDS ||
    id === ITEM.EGG || id === ITEM.SADDLE || id === ITEM.LEAD || id === ITEM.NAME_TAG ||
    id === ITEM.CARROT_ON_STICK || id === ITEM.WARPED_FUNGUS_ON_STICK ||
    id === ITEM.BUCKET_EMPTY || id === ITEM.BUCKET_WATER || id === ITEM.BUCKET_LAVA
  ) return 'nature';
  return isBlock(id) ? 'blocks' : 'nature';
}
