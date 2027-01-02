export const CHUNK_SIZE = 16;
export const CHUNK_HEIGHT = 256;
export const SUBCHUNK_HEIGHT = 16;
export const SUBCHUNK_COUNT = CHUNK_HEIGHT / SUBCHUNK_HEIGHT; // 16 vertical sections
export const SEA_LEVEL = 96;
export const MAX_LIGHT = 15;
export const MAX_BLOCK_ID = 1023;
export const ATLAS_GRID = 32;
export const WORLD_SCHEMA_VERSION = 2;
export const LEGACY_Y_OFFSET = 38; // 96 - 58 for v0.5.x -> v1.0 save migration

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
  DARKNESS: 'darkness',
  MINING_FATIGUE: 'mining_fatigue',
  DOLPHINS_GRACE: 'dolphins_grace',
  WATER_BREATHING: 'water_breathing',
  BAD_OMEN: 'bad_omen',
  HERO_OF_THE_VILLAGE: 'hero_of_the_village',
  CONDUIT_POWER: 'conduit_power',
  INVISIBILITY: 'invisibility',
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
  // Endgame & Progression
  ANCIENT_DEBRIS: 115,
  NETHERITE_BLOCK: 116,
  EMERALD_BLOCK: 117,
  SMITHING_TABLE: 118,
  SHULKER_BOX: 119,
  BEACON: 120,
  END_GATEWAY: 121,
  END_ROD: 122,
  WITHER_SKULL: 123,
  // 0.3 pre-release Living World 1.18-1.21 (Deep Caves, Deep Dark, Oceans, Nether & Overworld Biomes)
  DEEPSLATE: 124,
  DEEPSLATE_BRICKS: 125,
  DEEPSLATE_COAL_ORE: 126,
  DEEPSLATE_IRON_ORE: 127,
  DEEPSLATE_GOLD_ORE: 128,
  DEEPSLATE_DIAMOND_ORE: 129,
  DEEPSLATE_REDSTONE_ORE: 130,
  DEEPSLATE_LAPIS_ORE: 131,
  MOSS_BLOCK: 132,
  GLOW_BERRIES_VINE: 133,
  DRIPSTONE_BLOCK: 134,
  POINTED_DRIPSTONE: 135,
  SCULK: 136,
  SCULK_VEIN: 137,
  SCULK_SENSOR: 138,
  SCULK_SHRIEKER: 139,
  REINFORCED_DEEPSLATE: 140,
  KELP: 141,
  SEAGRASS: 142,
  CORAL_PINK: 143,
  CORAL_BLUE: 144,
  CORAL_YELLOW: 145,
  CORAL_RED: 146,
  CORAL_FAN: 147,
  PRISMARINE: 148,
  DARK_PRISMARINE: 149,
  SPONGE: 150,
  CRIMSON_NYLIUM: 151,
  WARPED_NYLIUM: 152,
  CRIMSON_STEM: 153,
  WARPED_STEM: 154,
  WARPED_WART_BLOCK: 155,
  SHROOMLIGHT: 156,
  SOUL_SOIL: 157,
  BLACKSTONE: 158,
  GILDED_BLACKSTONE: 159,
  BONE_BLOCK: 160,
  JUNGLE_LOG: 161,
  JUNGLE_LEAVES: 162,
  BAMBOO: 163,
  ACACIA_LOG: 164,
  ACACIA_LEAVES: 165,
  RED_SAND: 166,
  TERRACOTTA: 167,
  ORANGE_TERRACOTTA: 168,
  YELLOW_TERRACOTTA: 169,
  RED_TERRACOTTA: 170,
  CHERRY_LOG: 171,
  CHERRY_LEAVES: 172,
  CHERRY_PLANKS: 173,
  PINK_PETALS: 174,
  SOUL_LANTERN: 175,
  // 0.5 pre-release: Tricky Trials, Copper Age & Redstone+
  COPPER_ORE: 176,
  DEEPSLATE_COPPER_ORE: 177,
  COPPER_BLOCK: 178,
  EXPOSED_COPPER: 179,
  WEATHERED_COPPER: 180,
  OXIDIZED_COPPER: 181,
  CUT_COPPER: 182,
  COPPER_BULB: 183,
  COPPER_BULB_LIT: 184,
  COPPER_GRATE: 185,
  TUFF: 186,
  TUFF_BRICKS: 187,
  TRIAL_SPAWNER: 188,
  VAULT: 189,
  LIGHTNING_ROD: 190,
  OBSERVER: 191,
  COMPARATOR: 192,
  DISPENSER: 193,
  HOPPER: 194,
  STONECUTTER: 195,
  // Extended Uint16 blocks (IDs 400..999 keep ITEM 200..372 range disjoint)
  MANGROVE_LOG: 400,
  MANGROVE_LEAVES: 401,
  MANGROVE_PLANKS: 402,
  MANGROVE_ROOTS: 403,
  MUD: 404,
  PACKED_MUD: 405,
  MUD_BRICKS: 406,
  PACKED_ICE: 407,
  BLUE_ICE: 408,
  SMOOTH_BASALT: 409,
  CALCITE: 410,
  BUDDING_AMETHYST: 411,
  SMALL_AMETHYST_BUD: 412,
  MEDIUM_AMETHYST_BUD: 413,
  LARGE_AMETHYST_BUD: 414,
  AMETHYST_CLUSTER: 415,
  CRAFTER: 416,
  CONDUIT: 417,
  RESPAWN_ANCHOR: 418,
  SOUL_CAMPFIRE: 419,
  LOOM: 420,
  CARTOGRAPHY_TABLE: 421,
  BELL: 422,
  CAULDRON: 423,
  COMPOSTER: 424,
  LECTERN: 425,
  FLETCHING_TABLE: 426,
  BLAST_FURNACE: 427,
  SMOKER: 428,
  JUKEBOX: 429,
  NOTE_BLOCK: 430,
  FIRE: 431,
  CONCRETE_POWDER_WHITE: 432,
  CONCRETE_WHITE: 433,
  CONCRETE_POWDER_CYAN: 434,
  CONCRETE_CYAN: 435,
  SIGN_OAK: 436,
  ITEM_FRAME: 437,
  ARMOR_STAND: 438,
  BUBBLE_COLUMN_UP: 439,
  BUBBLE_COLUMN_DOWN: 440,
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

  // Farming, Combat, Enchanting, Brewing & Transport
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
  // Endgame & Vertical Progression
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
  // 0.3 pre-release Living World Items
  GLOW_BERRIES: 343,
  TRIDENT: 344,
  PRISMARINE_SHARD: 345,
  PRISMARINE_CRYSTALS: 346,
  HEART_OF_THE_SEA: 347,
  TREASURE_MAP: 348,
  KELP: 349,
  DRIED_KELP: 350,
  INK_SAC: 351,
  ECHO_SHARD: 352,
  RECOVERY_COMPASS: 353,
  GOLD_HELMET: 354,
  GOLD_CHESTPLATE: 355,
  GOLD_LEGGINGS: 356,
  GOLD_BOOTS: 357,
  POTION_WATER_BREATHING: 358,
  // 0.5 pre-release: Tricky Trials, Copper Age, Horses & Armor Trims
  RAW_COPPER: 359,
  COPPER_INGOT: 360,
  WIND_CHARGE: 361,
  BREEZE_ROD: 362,
  TRIAL_KEY: 363,
  HEAVY_CORE: 364,
  HONEYCOMB: 365,
  SADDLE: 366,
  CROSSBOW: 367,
  SPECTRAL_ARROW: 368,
  OMINOUS_BOTTLE: 369,
  TRIM_SILENCE: 370,
  TRIM_BOLT: 371,
  TRIM_FLOW: 372,
  // Extended items (IDs 1000..1999)
  AMETHYST_SHARD: 1000,
  NAUTILUS_SHELL: 1001,
  WOLF_ARMOR: 1002,
  ARMADILLO_SCUTE: 1003,
  WARPED_FUNGUS_ON_STICK: 1004,
  CARROT_ON_STICK: 1005,
  SHEARS: 1006,
  GLOW_INK_SAC: 1007,
  RAW_MUTTON: 1008,
  COOKED_MUTTON: 1009,
  RAW_COD: 1010,
  COOKED_COD: 1011,
  RAW_SALMON: 1012,
  COOKED_SALMON: 1013,
  FISHING_ROD: 1014,
  BOOK_AND_QUILL: 1015,
  WRITTEN_BOOK: 1016,
  LEAD: 1017,
  NAME_TAG: 1018,
  PHANTOM_MEMBRANE: 1019,
  TURTLE_SCUTE: 1020,
  TURTLE_HELMET: 1021,
  PUFFERFISH: 1022,
  CHEST_BOAT: 1023,
  CHEST_MINECART: 1024,
  TNT_MINECART: 1025,
  DISC_NEON_DAWN: 1026,
  DISC_DEEP_ECHO: 1027,
  DISC_NETHER_PULSE: 1028,
  DISC_PALE_WALTZ: 1029,
  DISC_OCEAN_DRIFT: 1030,
  DISC_END_HORIZON: 1031,
  CARROT: 1032,
  // Spawn Eggs (IDs 1100..1123)
  SPAWN_EGG_PIG: 1100,
  SPAWN_EGG_COW: 1101,
  SPAWN_EGG_SHEEP: 1102,
  SPAWN_EGG_CHICKEN: 1103,
  SPAWN_EGG_WOLF: 1104,
  SPAWN_EGG_FOX: 1105,
  SPAWN_EGG_CAT: 1106,
  SPAWN_EGG_HORSE: 1107,
  SPAWN_EGG_AXOLOTL: 1108,
  SPAWN_EGG_VILLAGER: 1109,
  SPAWN_EGG_IRON_GOLEM: 1110,
  SPAWN_EGG_ZOMBIE: 1111,
  SPAWN_EGG_SKELETON: 1112,
  SPAWN_EGG_CREEPER: 1113,
  SPAWN_EGG_SPIDER: 1114,
  SPAWN_EGG_ENDERMAN: 1115,
  SPAWN_EGG_SLIME: 1116,
  SPAWN_EGG_BLAZE: 1117,
  SPAWN_EGG_GHAST: 1118,
  SPAWN_EGG_PIGLIN: 1119,
  SPAWN_EGG_DROWNED: 1120,
  SPAWN_EGG_GUARDIAN: 1121,
  SPAWN_EGG_BREEZE: 1122,
  SPAWN_EGG_WARDEN: 1123,
});

export const SPAWN_EGG_SPECS = Object.freeze({
  [ITEM.SPAWN_EGG_PIG]: { mob: 'pig', name: 'Pig Spawn Egg', nameRu: 'Яйцо призыва свиньи', base: '#f0a5a2', spot: '#db635f' },
  [ITEM.SPAWN_EGG_COW]: { mob: 'cow', name: 'Cow Spawn Egg', nameRu: 'Яйцо призыва коровы', base: '#443626', spot: '#a1a1a1' },
  [ITEM.SPAWN_EGG_SHEEP]: { mob: 'sheep', name: 'Sheep Spawn Egg', nameRu: 'Яйцо призыва овцы', base: '#e7e7e7', spot: '#ffb5b5' },
  [ITEM.SPAWN_EGG_CHICKEN]: { mob: 'chicken', name: 'Chicken Spawn Egg', nameRu: 'Яйцо призыва курицы', base: '#a1a1a1', spot: '#ff0000' },
  [ITEM.SPAWN_EGG_WOLF]: { mob: 'wolf', name: 'Wolf Spawn Egg', nameRu: 'Яйцо призыва волка', base: '#d7d3d3', spot: '#ceaf96' },
  [ITEM.SPAWN_EGG_FOX]: { mob: 'fox', name: 'Fox Spawn Egg', nameRu: 'Яйцо призыва лисы', base: '#d5b69f', spot: '#cc6920' },
  [ITEM.SPAWN_EGG_CAT]: { mob: 'cat', name: 'Cat Spawn Egg', nameRu: 'Яйцо призыва кошки', base: '#efc88e', spot: '#957256' },
  [ITEM.SPAWN_EGG_HORSE]: { mob: 'horse', name: 'Horse Spawn Egg', nameRu: 'Яйцо призыва лошади', base: '#c09e7d', spot: '#eee500' },
  [ITEM.SPAWN_EGG_AXOLOTL]: { mob: 'axolotl', name: 'Axolotl Spawn Egg', nameRu: 'Яйцо призыва аксолотля', base: '#fbc1e3', spot: '#a62d74' },
  [ITEM.SPAWN_EGG_VILLAGER]: { mob: 'villager', name: 'Villager Spawn Egg', nameRu: 'Яйцо призыва жителя', base: '#563c33', spot: '#bd8b72' },
  [ITEM.SPAWN_EGG_IRON_GOLEM]: { mob: 'iron_golem', name: 'Iron Golem Spawn Egg', nameRu: 'Яйцо призыва железного голема', base: '#dbcdc2', spot: '#74a332' },
  [ITEM.SPAWN_EGG_ZOMBIE]: { mob: 'zombie', name: 'Zombie Spawn Egg', nameRu: 'Яйцо призыва зомби', base: '#00afaf', spot: '#799c65' },
  [ITEM.SPAWN_EGG_SKELETON]: { mob: 'skeleton', name: 'Skeleton Spawn Egg', nameRu: 'Яйцо призыва скелета', base: '#c1c1c1', spot: '#494949' },
  [ITEM.SPAWN_EGG_CREEPER]: { mob: 'creeper', name: 'Creeper Spawn Egg', nameRu: 'Яйцо призыва крипера', base: '#0da70b', spot: '#141414' },
  [ITEM.SPAWN_EGG_SPIDER]: { mob: 'spider', name: 'Spider Spawn Egg', nameRu: 'Яйцо призыва паука', base: '#342d27', spot: '#a80e0e' },
  [ITEM.SPAWN_EGG_ENDERMAN]: { mob: 'enderman', name: 'Enderman Spawn Egg', nameRu: 'Яйцо призыва эндермена', base: '#161616', spot: '#cc00fa' },
  [ITEM.SPAWN_EGG_SLIME]: { mob: 'slime', name: 'Slime Spawn Egg', nameRu: 'Яйцо призыва слизня', base: '#51a03e', spot: '#7ebf6e' },
  [ITEM.SPAWN_EGG_BLAZE]: { mob: 'blaze', name: 'Blaze Spawn Egg', nameRu: 'Яйцо призыва ифрита', base: '#f6b201', spot: '#fff87e' },
  [ITEM.SPAWN_EGG_GHAST]: { mob: 'ghast', name: 'Ghast Spawn Egg', nameRu: 'Яйцо призыва гаста', base: '#f9f9f9', spot: '#bcbcbc' },
  [ITEM.SPAWN_EGG_PIGLIN]: { mob: 'piglin', name: 'Piglin Spawn Egg', nameRu: 'Яйцо призыва пиглина', base: '#995f40', spot: '#f9f3a4' },
  [ITEM.SPAWN_EGG_DROWNED]: { mob: 'drowned', name: 'Drowned Spawn Egg', nameRu: 'Яйцо призыва утопленника', base: '#8ff1d7', spot: '#799c65' },
  [ITEM.SPAWN_EGG_GUARDIAN]: { mob: 'guardian', name: 'Guardian Spawn Egg', nameRu: 'Яйцо призыва стража', base: '#5a8272', spot: '#f17d30' },
  [ITEM.SPAWN_EGG_BREEZE]: { mob: 'breeze', name: 'Breeze Spawn Egg', nameRu: 'Яйцо призыва вихря', base: '#af94df', spot: '#9166df' },
  [ITEM.SPAWN_EGG_WARDEN]: { mob: 'warden', name: 'Warden Spawn Egg', nameRu: 'Яйцо призыва хранителя', base: '#0f4649', spot: '#39d6e0' },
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
  JUNGLE: 'jungle',
  SAVANNA: 'savanna',
  BADLANDS: 'badlands',
  CHERRY_GROVE: 'cherry_grove',
  MANGROVE_SWAMP: 'mangrove_swamp',
  ICE_SPIKES: 'ice_spikes',
  NETHER_WASTES: 'nether_wastes',
  CRIMSON_FOREST: 'crimson_forest',
  WARPED_FOREST: 'warped_forest',
  SOUL_SAND_VALLEY: 'soul_sand_valley',
  BASALT_DELTAS: 'basalt_deltas',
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
  BIOME.JUNGLE,
  BIOME.SAVANNA,
  BIOME.BADLANDS,
  BIOME.CHERRY_GROVE,
  BIOME.MANGROVE_SWAMP,
  BIOME.ICE_SPIKES,
  BIOME.NETHER_WASTES,
  BIOME.CRIMSON_FOREST,
  BIOME.WARPED_FOREST,
  BIOME.SOUL_SAND_VALLEY,
  BIOME.BASALT_DELTAS,
]);

export const BIOME_TO_IDX = Object.freeze(
  Object.fromEntries(BIOME_LIST.map((b, i) => [b, i]))
);

export const BIOME_COLORS = Object.freeze({
  // Calibrated to Minecraft 1.21.5-1.21.6 grass, foliage & water colormaps
  [BIOME.PLAINS]: { grass: [0.51, 0.69, 0.30], foliage: [0.43, 0.64, 0.23], water: [0.24, 0.46, 0.89] },
  [BIOME.FOREST]: { grass: [0.47, 0.71, 0.29], foliage: [0.35, 0.62, 0.20], water: [0.23, 0.45, 0.86] },
  [BIOME.BIRCH_FOREST]: { grass: [0.53, 0.72, 0.35], foliage: [0.45, 0.66, 0.27], water: [0.24, 0.47, 0.87] },
  [BIOME.TAIGA]: { grass: [0.52, 0.65, 0.45], foliage: [0.39, 0.56, 0.39], water: [0.16, 0.42, 0.74] },
  [BIOME.DESERT]: { grass: [0.75, 0.71, 0.33], foliage: [0.68, 0.64, 0.22], water: [0.20, 0.58, 0.84] },
  [BIOME.MOUNTAINS]: { grass: [0.54, 0.68, 0.42], foliage: [0.42, 0.58, 0.33], water: [0.21, 0.45, 0.84] },
  [BIOME.SWAMP]: { grass: [0.41, 0.49, 0.24], foliage: [0.35, 0.44, 0.19], water: [0.36, 0.46, 0.38] },
  [BIOME.OCEAN]: { grass: [0.52, 0.72, 0.36], foliage: [0.42, 0.64, 0.25], water: [0.18, 0.43, 0.86] },
  [BIOME.BEACH]: { grass: [0.58, 0.74, 0.36], foliage: [0.46, 0.68, 0.26], water: [0.22, 0.54, 0.90] },
  [BIOME.PALE_GARDEN]: { grass: [0.46, 0.49, 0.44], foliage: [0.41, 0.44, 0.40], water: [0.32, 0.41, 0.47] },
  [BIOME.JUNGLE]: { grass: [0.35, 0.76, 0.22], foliage: [0.22, 0.70, 0.14], water: [0.12, 0.55, 0.82] },
  [BIOME.SAVANNA]: { grass: [0.74, 0.69, 0.32], foliage: [0.68, 0.64, 0.24], water: [0.22, 0.54, 0.84] },
  [BIOME.BADLANDS]: { grass: [0.58, 0.50, 0.26], foliage: [0.62, 0.49, 0.22], water: [0.25, 0.51, 0.76] },
  [BIOME.CHERRY_GROVE]: { grass: [0.69, 0.80, 0.45], foliage: [0.96, 0.68, 0.80], water: [0.29, 0.58, 0.93] },
  [BIOME.MANGROVE_SWAMP]: { grass: [0.43, 0.53, 0.25], foliage: [0.36, 0.50, 0.20], water: [0.23, 0.48, 0.41] },
  [BIOME.ICE_SPIKES]: { grass: [0.48, 0.66, 0.64], foliage: [0.42, 0.58, 0.58], water: [0.16, 0.40, 0.78] },
  [BIOME.NETHER_WASTES]: { grass: [0.56, 0.32, 0.24], foliage: [0.56, 0.28, 0.22], water: [0.22, 0.44, 0.80] },
  [BIOME.CRIMSON_FOREST]: { grass: [0.64, 0.18, 0.22], foliage: [0.62, 0.16, 0.20], water: [0.24, 0.40, 0.78] },
  [BIOME.WARPED_FOREST]: { grass: [0.18, 0.60, 0.56], foliage: [0.16, 0.56, 0.52], water: [0.20, 0.48, 0.82] },
  [BIOME.SOUL_SAND_VALLEY]: { grass: [0.34, 0.42, 0.46], foliage: [0.32, 0.40, 0.44], water: [0.18, 0.42, 0.74] },
  [BIOME.BASALT_DELTAS]: { grass: [0.36, 0.36, 0.40], foliage: [0.34, 0.34, 0.38], water: [0.20, 0.38, 0.72] },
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
  [BIOME.JUNGLE]: 'Jungle',
  [BIOME.SAVANNA]: 'Savanna',
  [BIOME.BADLANDS]: 'Badlands',
  [BIOME.CHERRY_GROVE]: 'Cherry Grove',
  [BIOME.MANGROVE_SWAMP]: 'Mangrove Swamp',
  [BIOME.ICE_SPIKES]: 'Ice Spikes',
  [BIOME.NETHER_WASTES]: 'Nether Wastes',
  [BIOME.CRIMSON_FOREST]: 'Crimson Forest',
  [BIOME.WARPED_FOREST]: 'Warped Forest',
  [BIOME.SOUL_SAND_VALLEY]: 'Soul Sand Valley',
  [BIOME.BASALT_DELTAS]: 'Basalt Deltas',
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

export const HARDWARE_TIERS = Object.freeze({
  low: Object.freeze({
    id: 'low',
    label: 'Budget Mobile',
    graphicsPreset: 'balanced',
    renderDistance: 5,
    unloadPadding: 1,
    worldWorkers: 1,
    meshWorkers: 2,
    maxGenDispatched: 3,
    maxUploadBudgetMs: 2.0,
    maxUploadsPerFrame: 3,
    maxMobs: 12,
    minDpr: 0.65,
    maxDpr: 1.0,
    titleRing: 1,
    shaderDetail: 0,
    smoothAO: false,
    caveCullDist2: 2,
  }),
  mid: Object.freeze({
    id: 'mid',
    label: 'Mid-Range Mobile',
    graphicsPreset: 'balanced',
    renderDistance: 8,
    unloadPadding: 1,
    worldWorkers: 2,
    meshWorkers: 2,
    maxGenDispatched: 6,
    maxUploadBudgetMs: 3.5,
    maxUploadsPerFrame: 6,
    maxMobs: 20,
    minDpr: 0.75,
    maxDpr: 1.25,
    titleRing: 1,
    shaderDetail: 0,
    smoothAO: true,
    caveCullDist2: 5,
  }),
  high: Object.freeze({
    id: 'high',
    label: 'Flagship Mobile / Desktop',
    graphicsPreset: 'vibrant',
    renderDistance: 12,
    unloadPadding: 2,
    worldWorkers: 2,
    meshWorkers: 3,
    maxGenDispatched: 10,
    maxUploadBudgetMs: 4.5,
    maxUploadsPerFrame: 10,
    maxMobs: 24,
    minDpr: 0.85,
    maxDpr: 1.6,
    titleRing: 2,
    shaderDetail: 1,
    smoothAO: true,
    caveCullDist2: 5,
  }),
  ultra: Object.freeze({
    id: 'ultra',
    label: 'Desktop High',
    graphicsPreset: 'vibrant',
    renderDistance: 16,
    unloadPadding: 2,
    worldWorkers: 4,
    meshWorkers: 4,
    maxGenDispatched: 12,
    maxUploadBudgetMs: 5.0,
    maxUploadsPerFrame: 12,
    maxMobs: 26,
    minDpr: 0.9,
    maxDpr: 1.75,
    titleRing: 2,
    shaderDetail: 1,
    smoothAO: true,
    caveCullDist2: 8,
  }),
});

const LOW_GPU_RE = /\b(adreno[\s-]*(\(tm\)\s*)?[345]\d\d|adreno[\s-]*(\(tm\)\s*)?6(0[0-9]|1[0-9]|2[0-9]|xx)|adreno-6xx|adreno-5xx|mali-g(31|51|52|57|68|71|72|76)|mali-t\d+|arm\s+valhall|mali-valhall|powervr\s*(ge|sgx|rogue)|swiftshader|llvmpipe|softpipe|angle.*microsoft basic)\b/i;
const FLAGSHIP_MOBILE_GPU_RE = /\b(adreno[\s-]*(\(tm\)\s*)?(7[345x]\w|8\w\w)|adreno-7xx|adreno-8xx|immortalis-g\d+|arm\s+gen-5|mali-g7[12]5|mali-g720|xclipse\s*9[456]\d|img-tec\s*d-series|apple\s*(a1[6-9]|m[1-5]))\b/i;
const DESKTOP_GPU_RE = /\b(nvidia|geforce|rtx|gtx|radeon\s*rx|amd\s*radeon|intel.*(arc|iris|uhd)|apple\s*m[1-5])\b/i;

/**
 * Pure deterministic hardware tier classifier for budget Android, mid/flagship mobile, and desktop.
 * Recognizes both WebGL UNMASKED_RENDERER strings and WebGPU adapterInfo architectures (adreno-6xx, arm valhall, arm gen-5, xclipse 960).
 */
export function detectHardwareProfile(env = {}) {
  const override = typeof env.tierOverride === 'string' ? env.tierOverride.toLowerCase() : '';
  if (override && HARDWARE_TIERS[override]) {
    return { ...HARDWARE_TIERS[override], reason: `override:${override}` };
  }

  const isMobile = Boolean(env.isMobileUA || env.isCoarsePointer);
  const mem = Number.isFinite(env.deviceMemory) && env.deviceMemory > 0 ? env.deviceMemory : (isMobile ? 4 : 8);
  const cores = Number.isFinite(env.hardwareConcurrency) && env.hardwareConcurrency > 0 ? env.hardwareConcurrency : 4;
  const gpu = String(env.gpuRenderer || '');
  const backend = String(env.backend || '').toLowerCase();

  let tierId = 'high';
  let reason = 'default';

  if (LOW_GPU_RE.test(gpu)) {
    tierId = 'low';
    reason = 'low_gpu';
  } else if (isMobile) {
    if (FLAGSHIP_MOBILE_GPU_RE.test(gpu) && mem >= 6) {
      tierId = 'high';
      reason = 'flagship_mobile_gpu';
    } else if (mem <= 4 || cores <= 4 || (backend === 'webgl2' && !FLAGSHIP_MOBILE_GPU_RE.test(gpu))) {
      tierId = 'low';
      reason = mem <= 4 ? 'mobile_low_ram' : (backend === 'webgl2' ? 'mobile_webgl2' : 'mobile_low_cores');
    } else if (mem <= 8) {
      tierId = 'mid';
      reason = 'mobile_mid';
    } else {
      tierId = 'high';
      reason = 'mobile_high_ram';
    }
  } else {
    if (DESKTOP_GPU_RE.test(gpu) && mem >= 8 && cores >= 6) {
      tierId = 'ultra';
      reason = 'desktop_discrete';
    } else if (mem <= 4 || cores <= 4) {
      tierId = 'mid';
      reason = 'desktop_low_spec';
    } else {
      tierId = 'ultra';
      reason = 'desktop_default';
    }
  }

  const base = HARDWARE_TIERS[tierId];
  const worldWorkers = Math.min(base.worldWorkers, Math.max(1, Math.floor(cores / 4) || 1));
  const meshWorkers = Math.min(base.meshWorkers, Math.max(1, Math.floor(cores / 2) || 1));
  return {
    ...base,
    worldWorkers,
    meshWorkers,
    reason,
  };
}
