export const CHUNK_SIZE = 16;
export const CHUNK_HEIGHT = 96;
export const SEA_LEVEL = 34;
export const MAX_LIGHT = 15;

export const GRAVITY = 28.0;
export const JUMP_VELOCITY = 9.2;
export const WALK_SPEED = 4.6;
export const SPRINT_SPEED = 6.5;
export const SNEAK_SPEED = 2.0;
export const FLY_SPEED = 11.0;
export const SWIM_SPEED = 3.2;
export const PLAYER_WIDTH = 0.6;
export const PLAYER_HEIGHT = 1.8;
export const PLAYER_EYE_HEIGHT = 1.62;
export const REACH_DISTANCE = 5.2;

export const MAX_STACK = 64;
export const DAY_TICKS = 24000;
export const TICKS_PER_SECOND = 40; // Full day = 600 real seconds (10 minutes)

export const DIMENSION = Object.freeze({
  OVERWORLD: 'overworld',
  NETHER: 'nether',
  END: 'end',
});

export const STATUS_EFFECT = Object.freeze({
  REGEN: 'regen',
  ABSORPTION: 'absorption',
  SPEED: 'speed',
  FIRE_RES: 'fire_res',
  STRENGTH: 'strength',
  NIGHT_VISION: 'night_vision',
  HUNGER: 'hunger',
  POISON: 'poison',
  WITHER: 'wither',
  LEVITATION: 'levitation',
  HASTE: 'haste',
  RESISTANCE: 'resistance',
  JUMP_BOOST: 'jump_boost',
});

export const BLOCK = Object.freeze({
  AIR: 0,
  BEDROCK: 1,
  STONE: 2,
  COBBLESTONE: 3,
  DIRT: 4,
  GRASS: 5,
  SAND: 6,
  SANDSTONE: 7,
  GRAVEL: 8,
  WATER: 9,
  LAVA: 10,
  OAK_LOG: 11,
  OAK_PLANKS: 12,
  OAK_LEAVES: 13,
  BIRCH_LOG: 14,
  BIRCH_PLANKS: 15,
  BIRCH_LEAVES: 16,
  SPRUCE_LOG: 17,
  SPRUCE_PLANKS: 18,
  SPRUCE_LEAVES: 19,
  GLASS: 20,
  BRICKS: 21,
  COAL_ORE: 22,
  IRON_ORE: 23,
  GOLD_ORE: 24,
  DIAMOND_ORE: 25,
  REDSTONE_ORE: 26,
  EMERALD_ORE: 27,
  COAL_BLOCK: 28,
  IRON_BLOCK: 29,
  GOLD_BLOCK: 30,
  DIAMOND_BLOCK: 31,
  CRAFTING_TABLE: 32,
  FURNACE: 33,
  FURNACE_LIT: 34,
  CHEST: 35,
  TORCH: 36,
  TNT: 37,
  OBSIDIAN: 38,
  NETHERRACK: 39,
  GLOWSTONE: 40,
  SNOW_BLOCK: 41,
  ICE: 42,
  CLAY: 43,
  CACTUS: 44,
  SUGAR_CANE: 45,
  TALL_GRASS: 46,
  POPPY: 47,
  DANDELION: 48,
  BOOKSHELF: 49,
  WOOL_WHITE: 50,
  WOOL_RED: 51,
  WOOL_BLUE: 52,
  FARMLAND: 53,
  LADDER: 54,
  SEA_LANTERN: 55,
  AMETHYST_BLOCK: 56,
  HAY_BALE: 57,
  COBWEB: 58,
  SOUL_SAND: 59,
  MAGMA_BLOCK: 60,
  CAMPFIRE: 61,
  OAK_SLAB: 62,
  STONE_SLAB: 63,
  OAK_DOOR_CLOSED: 64,
  OAK_DOOR_OPEN: 65,
  OAK_FENCE: 66,
  LANTERN: 67,
  PALE_OAK_LOG: 68,
  PALE_OAK_LEAVES: 69,
  SLIME_BLOCK: 70,
  // Farming
  WHEAT_0: 71,
  WHEAT_1: 72,
  WHEAT_2: 73,
  WHEAT_3: 74,
  OAK_SAPLING: 75,
  BIRCH_SAPLING: 76,
  SPRUCE_SAPLING: 77,
  FARMLAND_WET: 78,
  // Survival stations & dungeon
  BED: 79,
  ENCHANTING_TABLE: 80,
  ANVIL: 81,
  BREWING_STAND: 82,
  LAPIS_ORE: 83,
  MOSSY_COBBLESTONE: 84,
  SPAWNER: 85,
  // Redstone & rails
  REDSTONE_WIRE: 86,
  REDSTONE_TORCH: 87,
  REDSTONE_TORCH_OFF: 88,
  LEVER: 89,
  STONE_BUTTON: 90,
  PRESSURE_PLATE: 91,
  REPEATER: 92,
  REDSTONE_LAMP: 93,
  REDSTONE_LAMP_LIT: 94,
  PISTON: 95,
  STICKY_PISTON: 96,
  PISTON_HEAD: 97,
  RAIL: 98,
  POWERED_RAIL: 99,
  // Nether, End & Desert Temple
  NETHER_PORTAL: 100,
  NETHER_BRICKS: 101,
  NETHER_QUARTZ_ORE: 102,
  QUARTZ_BLOCK: 103,
  BASALT: 104,
  NETHER_WART_BLOCK: 105,
  END_PORTAL_FRAME: 106,
  END_PORTAL_FRAME_EYE: 107,
  END_PORTAL: 108,
  END_STONE: 109,
  END_STONE_BRICKS: 110,
  PURPUR_BLOCK: 111,
  DRAGON_EGG: 112,
  WOOL_ORANGE: 113,
  CHISELED_SANDSTONE: 114,
  // v5.0 Endgame & Progression
  ANCIENT_DEBRIS: 115,
  NETHERITE_BLOCK: 116,
  EMERALD_BLOCK: 117,
  SMITHING_TABLE: 118,
  SHULKER_BOX: 119,
  BEACON: 120,
  END_GATEWAY: 121,
  END_ROD: 122,
  WITHER_SKULL: 123,
});

export const ITEM = Object.freeze({
  STICK: 200,
  COAL: 201,
  CHARCOAL: 202,
  IRON_INGOT: 203,
  GOLD_INGOT: 204,
  DIAMOND: 205,
  EMERALD: 206,
  REDSTONE: 207,
  CLAY_BALL: 208,
  BRICK: 209,
  WHEAT: 210,
  BREAD: 211,
  APPLE: 212,
  RAW_PORK: 213,
  COOKED_PORK: 214,
  RAW_BEEF: 215,
  COOKED_BEEF: 216,
  RAW_CHICKEN: 217,
  COOKED_CHICKEN: 218,
  ROTTEN_FLESH: 219,
  GUNPOWDER: 220,
  BONE: 221,
  STRING: 222,
  FEATHER: 223,
  FLINT: 224,
  FLINT_AND_STEEL: 225,
  BUCKET: 226,
  WATER_BUCKET: 227,
  LAVA_BUCKET: 228,
  BOOK: 229,
  GLOWSTONE_DUST: 230,
  PAPER: 231,
  DYE_RED: 232,
  DYE_BLUE: 233,
  MACE: 234,
  SPYGLASS: 235,
  GOLDEN_APPLE: 236,
  ENDER_PEARL: 237,
  SLIME_BALL: 238,

  // Wooden tools
  WOOD_PICKAXE: 240,
  WOOD_AXE: 241,
  WOOD_SHOVEL: 242,
  WOOD_SWORD: 243,

  // Stone tools
  STONE_PICKAXE: 250,
  STONE_AXE: 251,
  STONE_SHOVEL: 252,
  STONE_SWORD: 253,

  // Iron tools
  IRON_PICKAXE: 260,
  IRON_AXE: 261,
  IRON_SHOVEL: 262,
  IRON_SWORD: 263,

  // Diamond tools
  DIAMOND_PICKAXE: 270,
  DIAMOND_AXE: 271,
  DIAMOND_SHOVEL: 272,
  DIAMOND_SWORD: 273,

  // Iron Armor
  IRON_HELMET: 280,
  IRON_CHESTPLATE: 281,
  IRON_LEGGINGS: 282,
  IRON_BOOTS: 283,

  // Diamond Armor
  DIAMOND_HELMET: 290,
  DIAMOND_CHESTPLATE: 291,
  DIAMOND_LEGGINGS: 292,
  DIAMOND_BOOTS: 293,

  // v4.0 Farming, Combat, Enchanting, Brewing & Transport
  WHEAT_SEEDS: 294,
  BONE_MEAL: 295,
  MILK_BUCKET: 296,
  WOOD_HOE: 297,
  STONE_HOE: 298,
  IRON_HOE: 299,
  DIAMOND_HOE: 300,
  BOW: 301,
  ARROW: 302,
  SHIELD: 303,
  SNOWBALL: 304,
  EGG: 305,
  LAPIS_LAZULI: 306,
  QUARTZ: 307,
  BLAZE_ROD: 308,
  BLAZE_POWDER: 309,
  GHAST_TEAR: 310,
  MAGMA_CREAM: 311,
  NETHER_WART: 312,
  SUGAR: 313,
  EYE_OF_ENDER: 314,
  GLASS_BOTTLE: 315,
  WATER_BOTTLE: 316,
  AWKWARD_POTION: 317,
  POTION_HEALING: 318,
  POTION_SWIFTNESS: 319,
  POTION_FIRE_RES: 320,
  POTION_STRENGTH: 321,
  POTION_REGEN: 322,
  POTION_NIGHT_VISION: 323,
  OAK_BOAT: 324,
  MINECART: 325,
  // v5.0 Endgame & Vertical Progression
  NETHERITE_SCRAP: 326,
  NETHERITE_INGOT: 327,
  NETHERITE_UPGRADE: 328,
  NETHERITE_PICKAXE: 329,
  NETHERITE_AXE: 330,
  NETHERITE_SHOVEL: 331,
  NETHERITE_SWORD: 332,
  NETHERITE_HOE: 333,
  NETHERITE_HELMET: 334,
  NETHERITE_CHESTPLATE: 335,
  NETHERITE_LEGGINGS: 336,
  NETHERITE_BOOTS: 337,
  ELYTRA: 338,
  FIREWORK_ROCKET: 339,
  SHULKER_SHELL: 340,
  NETHER_STAR: 341,
  TOTEM_OF_UNDYING: 342,
});

export const BIOME = Object.freeze({
  PLAINS: 'plains',
  FOREST: 'forest',
  BIRCH_FOREST: 'birch_forest',
  TAIGA: 'taiga',
  DESERT: 'desert',
  MOUNTAINS: 'mountains',
  SWAMP: 'swamp',
  OCEAN: 'ocean',
  BEACH: 'beach',
  PALE_GARDEN: 'pale_garden',
});

export const BIOME_LIST = Object.freeze([
  BIOME.PLAINS,
  BIOME.FOREST,
  BIOME.BIRCH_FOREST,
  BIOME.TAIGA,
  BIOME.DESERT,
  BIOME.MOUNTAINS,
  BIOME.SWAMP,
  BIOME.OCEAN,
  BIOME.BEACH,
  BIOME.PALE_GARDEN,
]);

export const BIOME_TO_IDX = Object.freeze(
  Object.fromEntries(BIOME_LIST.map((b, i) => [b, i]))
);

export const BIOME_COLORS = Object.freeze({
  [BIOME.PLAINS]: { grass: [0.56, 0.78, 0.34], foliage: [0.46, 0.72, 0.24], water: [0.22, 0.48, 0.88] },
  [BIOME.FOREST]: { grass: [0.47, 0.75, 0.29], foliage: [0.35, 0.65, 0.20], water: [0.20, 0.45, 0.84] },
  [BIOME.BIRCH_FOREST]: { grass: [0.54, 0.76, 0.36], foliage: [0.48, 0.71, 0.29], water: [0.22, 0.48, 0.86] },
  [BIOME.TAIGA]: { grass: [0.50, 0.66, 0.46], foliage: [0.36, 0.56, 0.38], water: [0.18, 0.40, 0.76] },
  [BIOME.DESERT]: { grass: [0.75, 0.72, 0.33], foliage: [0.68, 0.64, 0.22], water: [0.24, 0.56, 0.84] },
  [BIOME.MOUNTAINS]: { grass: [0.52, 0.70, 0.41], foliage: [0.40, 0.60, 0.31], water: [0.20, 0.45, 0.82] },
  [BIOME.SWAMP]: { grass: [0.41, 0.50, 0.25], foliage: [0.34, 0.44, 0.19], water: [0.28, 0.44, 0.38] },
  [BIOME.OCEAN]: { grass: [0.52, 0.74, 0.35], foliage: [0.42, 0.66, 0.24], water: [0.18, 0.42, 0.86] },
  [BIOME.BEACH]: { grass: [0.58, 0.78, 0.36], foliage: [0.46, 0.70, 0.26], water: [0.22, 0.54, 0.90] },
  [BIOME.PALE_GARDEN]: { grass: [0.47, 0.50, 0.46], foliage: [0.42, 0.45, 0.43], water: [0.30, 0.39, 0.45] },
});

export const BIOME_LABELS = Object.freeze({
  [BIOME.PLAINS]: 'Plains',
  [BIOME.FOREST]: 'Forest',
  [BIOME.BIRCH_FOREST]: 'Birch Forest',
  [BIOME.TAIGA]: 'Taiga',
  [BIOME.DESERT]: 'Desert',
  [BIOME.MOUNTAINS]: 'Mountains',
  [BIOME.SWAMP]: 'Swamp',
  [BIOME.OCEAN]: 'Ocean',
  [BIOME.BEACH]: 'Beach',
  [BIOME.PALE_GARDEN]: 'Pale Garden',
});

export const WORLD_PRESETS = Object.freeze(['default', 'amplified', 'islands', 'skyblock', 'superflat']);

export const TOOL_TIER = Object.freeze({
  NONE: 0,
  WOOD: 1,
  STONE: 2,
  IRON: 3,
  DIAMOND: 4,
  NETHERITE: 5,
});

export const NAME_TO_ID = Object.freeze(
  Object.fromEntries([
    ...Object.entries(BLOCK).map(([k, v]) => [k.toLowerCase(), v]),
    ...Object.entries(ITEM).map(([k, v]) => [k.toLowerCase(), v]),
  ])
);
