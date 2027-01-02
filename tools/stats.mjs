#!/usr/bin/env node
/**
 * Deterministic repository facts & Project Hub stats generator.
 * Produces docs/project-stats.json with zero volatile timestamps or commit SHAs
 * so `npm run stats:check` is 100% reproducible before and after commits.
 *
 * Usage:
 *   node tools/stats.mjs           # Write docs/project-stats.json
 *   node tools/stats.mjs --check   # Verify docs/project-stats.json matches disk
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BIOME, BLOCK, CHUNK_HEIGHT, CHUNK_SIZE, DIMENSION, ITEM, SEA_LEVEL } from '../js/constants.js';
import { RECIPES } from '../js/crafting.js';
import { ENCHANTS } from '../js/enchanting.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JS_DIR = path.join(ROOT, 'js');
const OUT_PATH = path.join(ROOT, 'docs', 'project-stats.json');
const CHECK = process.argv.includes('--check');

const PURE_CORE_MODULES = new Set([
  'constants.js',
  'blocks.js',
  'noise.js',
  'world.js',
  'lighting.js',
  'mesher-core.js',
  'living-world.js',
  'trails-trials.js',
  'villagers-raids.js',
  'world-physics.js',
  'interactive-blocks.js',
  'advancements.js',
  'worldedit.js',
  'i18n.js',
  'skin-studio.js',
  'endgame.js',
  'fluids.js',
  'redstone.js',
  'structures.js',
  'dimensions.js',
  'crafting.js',
  'enchanting.js',
  'inventory.js',
  'net-protocol.js',
]);

const MODULE_DESCRIPTIONS = {
  'advancements.js': '52 survival/adventure advancements across 5 tabs (Story, Nether, The End, Adventure, Husbandry) with XP & toasts',
  'audio.js': '44 MIT MP3 samples + 3D HRTF PannerNode spatializer, 16-instrument Note Block, 3D thunder & 6 procedural music discs',
  'blocks.js': 'Block/item definitions (236+ blocks, 175+ items), Uint8Array(1024) LUTs, GRAVITY/FLAMMABLE tables, smelting & fuel',
  'boss.js': 'EnderDragon, WitherBossManager, WardenBossManager (vibration/anger, Darkness, Sonic Boom) & Beacon sky beams',
  'builder.js': 'World builder tools (/fill, /sphere, /pyramid) and undo stack (Ctrl+Z)',
  'constants.js': 'Engine dimensions (CHUNK_HEIGHT=256, SUBCHUNK=16, SEA_LEVEL=96, ATLAS_GRID=32), BLOCK/ITEM/BIOME/DIMENSION enums',
  'controls.js': 'Desktop pointer lock, F5 3rd-person camera, F2 photo mode, keyboard/mouse bindings & mobile safe-zone touch HUD',
  'crafting.js': 'Shaped/shapeless crafting recipe registry (215+ recipes) and 2x2 / 3x3 grid matcher',
  'dimensions.js': 'Nether/End portal validation, frame building & cross-dimension transfer helpers',
  'distant-horizons.js': 'Distant Horizons 2.0: 3 staggered LOD rings up to 32 chunks (512 blocks) across 21 biomes',
  'enchanting.js': '17 enchantments (incl. Trident), bookshelf scaling, anvil merge/rename & brewing recipes',
  'endgame.js': 'Netherite smithing upgrades, Beacon pyramid tiers & Shulker box serialization helpers',
  'entities.js': 'Mob AI/spawning across 44 mob specs + 3 bosses (48 rigged PBR GLB models), item drops & InstancedMesh particles',
  'firebase-config.js': 'Public Firebase Web SDK config for RTDB signaling, Anonymous Auth & room discovery',
  'fluids.js': 'Cellular water/lava flow, drop-seeking BFS, infinite water sources & waterlogged protection',
  'hud-icons.js': 'Pixel-art SVG icon builders (hearts, absorption, poison, hunger, armor, air)',
  'i18n.js': 'Russian / English live localization engine with auto-detection and DOM data-i18n binding',
  'interactive-blocks.js': 'Signs + Glow Ink, Item Frames (8-rot Comparator), Armor Stands, Books/Lecterns, Jukebox, Note Blocks, Campfire, Conduit, Respawn Anchor, Crafter & Fishing',
  'inventory.js': '36-slot inventory, armor, offhand slot, Elytra/gold-armor checks & shulker payloads',
  'lighting.js': 'Packed 1-Int32 BFS skylight, blocklight & RGB light propagation scaled for H=256 (Q_CAP=65536)',
  'living-world.js': 'Gold armor check, Piglin bartering, sculk vibration rules, Trident damage, treasure maps & locateFeature()',
  'main.js': 'App loop, WebGPURenderer (WebGL2 fallback) boot, world-worker + mesh-worker pools & GPU device-lost recovery',
  'mesh-worker.js': 'Off-thread Web Worker entrypoint wrapping buildChunkMeshDataFromVolume() & incremental 16^3 subchunk meshing',
  'mesher-core.js': 'Zero-GC Uint16Array 18x256x18 scratch volume, Pass A models & Pass B 2D greedy meshing (38 B/vert) + 16^3 subchunk slice',
  'mesher.js': 'Volume packing, Web Worker dispatch, TSL Node Material chunk shaders, height micro-shadows & water shading',
  'mob-assets.js': 'Binary glTF 2.0 (.glb) loader & articulated rig system for all 48 PBR models',
  'net-protocol.js': 'Protocol v2 schemas, ?join=CODE URL parser, pure-JS QR matrix encoder, Host Migration election & rate limiting',
  'net.js': 'WebRTC P2P DataChannels + RTDB relay, Automatic Host Migration, opt-in 3D Proximity Voice Chat & Firebase Anonymous Auth',
  'noise.js': 'Seeded Simplex/fallback noise, 16,384-slot column cache, 4x4x4 cave mask & 21-biome samplers',
  'physics.js': 'Swept AABB collisions, gravity, swimming, bubble columns, Dolphin Grace, Dripstone fall dmg & Elytra glide',
  'postfx.js': 'THREE.PostProcessing + TSL BloomNode, 4 graphics presets (potato/balanced/vibrant/ultra), vignette/underwater/spyglass overlays & Adaptive DPR',
  'projectiles.js': 'Arrows, snowballs, eggs, pearls, eyes, fireballs, Wither skulls, Shulker bullets, Tridents, Wind Charges & TNT',
  'redstone.js': 'Wire decay (15..1), Copper Bulb T-flip-flop, Observer, Comparator, Dispenser, Hopper, Crafter, pistons & rails',
  'remote-players.js': 'Interpolated multiplayer avatars (player.glb), custom Skin Studio palettes, held items & nametags',
  'skin-studio.js': '8 preset skins + custom hex palette editor with compact multiplayer serialization',
  'sky.js': 'Day/night dome, Aurora Borealis curtains, 3D jagged lightning bolts, Nether/End skies & InstancedMesh clouds',
  'storage.js': 'IndexedDB (MinecraftNeonDB) cached connection, v0.5.x->v1.0 Y+38 auto-migration & gzip .mcneon export/import',
  'structures.js': 'Villages, Mineshafts, Igloos, Swamp Huts, Amethyst Geodes, Trial Chambers, Outpost, Mansion, Temples, Stronghold, Fortress, Bastion, Ancient City, Monument & End City',
  'textures.js': '32x32 (1024-slot, 291 used) 512x512 1.21.5+ PBR atlas (albedo, normal, height, roughness/emissive) & item icons',
  'trails-trials.js': 'Copper 4-stage oxidation/waxing, Trial Spawner combat waves, Vault loot tables, Armor Trims & Creaking Heart',
  'ui.js': 'Modals, Advancements, Skin Studio, QR Share, HUD scale/opacity/left-handed settings, .mcneon IO & WorldEdit commands',
  'vehicles.js': 'Oak Boats, Minecarts and rideable Saddled Horses with jump charge',
  'villagers-raids.js': '6 Villager job professions, 5-tier trading, Wandering Trader offers & 3-5 wave Village Raids with Ravager',
  'world-physics.js': 'Falling Anvil/Dripstone damage, Concrete Powder hydration, Dripstone Cauldron filling & dynamic Fire Spread',
  'world-worker.js': 'Off-thread Web Worker for zero-Three.js H=256 chunk terrain generation & RGB skylight propagation',
  'world.js': 'Uint16Array H=256 chunk storage, 16-bit dirtySubchunks mask, Overworld/Nether/End gen, Amethyst growth & snapshots',
  'worldedit.js': 'Creative WorldEdit suite (//pos1, //pos2, //set, //replace, //walls, //sphere, //hsphere, //cyl, //copy, //paste, //undo)',
  'worldmap.js': 'Top-down world map renderer (M), 21-biome palette & persistent waypoints',
};

const SKIP_DEPLOY_DIRS = new Set([
  '.git',
  '.firebase',
  '.github',
  '.vscode',
  'node_modules',
  'archives-vault',
  'tests',
  'tools',
  'types',
  'docs',
]);

const SKIP_DEPLOY_ROOT_FILES = new Set([
  'firebase.json',
  '.firebaserc',
  '.gitignore',
  'database.rules.json',
  'database.rules.strict-auth.json',
  'README.md',
  'README.ru.md',
  'ROADMAP.md',
  'CITATION.cff',
  'jsconfig.json',
  'minecraft-neon.code-workspace',
  'package.json',
  'LICENSE',
  'CHANGELOG.md',
  'CONTRIBUTING.md',
  'CODE_OF_CONDUCT.md',
  'SECURITY.md',
  '.editorconfig',
  '.gitattributes',
]);

function countLines(filePath) {
  const txt = fs.readFileSync(filePath, 'utf8');
  return txt.split(/\r?\n/).length;
}

function walkDeployFiles(dir) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DEPLOY_DIRS.has(ent.name)) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      out.push(...walkDeployFiles(full));
    } else if (ent.isFile()) {
      const rel = path.relative(ROOT, full).split(path.sep).join('/');
      if (!rel.includes('/') && SKIP_DEPLOY_ROOT_FILES.has(ent.name)) continue;
      out.push(full);
    }
  }
  return out;
}

function listDirFiles(relDir, ext) {
  const full = path.join(ROOT, relDir);
  if (!fs.existsSync(full)) return [];
  return fs
    .readdirSync(full)
    .filter((f) => f.endsWith(ext))
    .sort()
    .map((f) => {
      const bytes = fs.statSync(path.join(full, f)).size;
      return { name: f, bytes };
    });
}

// Parse package.json metadata
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const baseVer = String(pkg.version || '').split('-')[0].replace(/\.0$/, '');
const displayVersion = /-pre/i.test(String(pkg.version || '')) ? `${baseVer} pre-release` : baseVer;

// Analyze JS modules
const jsFiles = fs.readdirSync(JS_DIR).filter((f) => f.endsWith('.js')).sort();
const fileSet = new Set(jsFiles);
const dependentsMap = new Map(jsFiles.map((f) => [f, []]));
const rawModules = [];

for (const f of jsFiles) {
  const full = path.join(JS_DIR, f);
  const src = fs.readFileSync(full, 'utf8');
  const usesThree = /from\s+['"]three(?:\/|['"])/.test(src);
  const deps = new Set();
  for (const m of src.matchAll(/(?:import|export)\s+(?:[^'"`]*?\s+from\s+)?['"](\.[^'"]+)['"]/g)) {
    const base = path.posix.normalize(m[1]).replace(/^\.\//, '');
    if (fileSet.has(base)) deps.add(base);
  }
  const sortedDeps = [...deps].sort();
  for (const d of sortedDeps) dependentsMap.get(d).push(f);
  const layer = usesThree ? 'three-renderer' : PURE_CORE_MODULES.has(f) ? 'pure-core' : 'pure-shell';
  rawModules.push({
    file: f,
    loc: countLines(full),
    layer,
    usesThree,
    imports: sortedDeps,
    description: MODULE_DESCRIPTIONS[f] || '',
  });
}

const modules = rawModules.map((m) => ({
  ...m,
  dependents: (dependentsMap.get(m.file) || []).sort(),
}));

const totalLoc = modules.reduce((acc, m) => acc + m.loc, 0);
const pureCoreCount = modules.filter((m) => m.layer === 'pure-core').length;
const pureShellCount = modules.filter((m) => m.layer === 'pure-shell').length;
const threeCount = modules.filter((m) => m.layer === 'three-renderer').length;

// Parse content counts from pure-JS modules
const blockEntries = Object.entries(BLOCK).filter(([k]) => k !== 'AIR');
const itemEntries = Object.entries(ITEM);
const biomeList = Object.values(BIOME);
const dimensionList = Object.values(DIMENSION);
const maxBlockId = Math.max(...blockEntries.map(([, v]) => Number(v)));
const maxItemId = Math.max(...itemEntries.map(([, v]) => Number(v)));

// Parse MOB_SPECS keys from js/entities.js
const entitiesSrc = fs.readFileSync(path.join(JS_DIR, 'entities.js'), 'utf8');
const mobSpecsMatch = entitiesSrc.match(/export\s+const\s+MOB_SPECS\s*=\s*\{([\s\S]*?)\n\};/);
const mobKeys = mobSpecsMatch
  ? [...mobSpecsMatch[1].matchAll(/^\s{2}([a-z_]+)\s*:\s*\{/gm)].map((m) => m[1])
  : [];
if (mobKeys.length === 0) {
  console.error('[FAIL] Could not parse any MOB_SPECS entries from js/entities.js');
  process.exit(1);
}

// Assets breakdown
const models = listDirFiles('assets/models', '.glb');
const audio = listDirFiles('assets/audio', '.mp3');
const media = listDirFiles('docs/media', '.webp');
const deployFiles = walkDeployFiles(ROOT);
const deployBytes = deployFiles.reduce((acc, f) => acc + fs.statSync(f).size, 0);

const modelsBytes = models.reduce((acc, m) => acc + m.bytes, 0);
const audioBytes = audio.reduce((acc, a) => acc + a.bytes, 0);

const glbMobNames = models.map((m) => m.name.replace(/\.glb$/, '')).filter((n) => n !== 'player');
const proceduralMobs = mobKeys.filter((k) => !glbMobNames.includes(k));

// Build deterministic project stats object
const stats = {
  schemaVersion: 1,
  project: {
    name: 'Minecraft Neon Edition',
    packageName: pkg.name,
    version: pkg.version,
    displayVersion,
    releaseTitle: '1.1.0 — Full WebGPU Engine (WebGL2 Fallback)',
    license: pkg.license,
    repository: 'https://github.com/artyrroma35-wq/minecraft-neon',
    liveDemo: 'https://minecraft-neon-2026.web.app',
    pagesMirror: 'https://artyrroma35-wq.github.io/minecraft-neon/',
    projectHub: 'https://artyrroma35-wq.github.io/minecraft-neon/docs/',
    threeVersion: '0.178.0',
    simplexNoiseVersion: '4.0.3',
    npmDependencies: 0,
  },
  counts: {
    jsModules: modules.length,
    pureJsModules: pureCoreCount + pureShellCount,
    pureCoreModules: pureCoreCount,
    pureShellModules: pureShellCount,
    threeModules: threeCount,
    totalLoc,
    deployableFiles: deployFiles.length,
    deployableKB: +(deployBytes / 1024).toFixed(1),
    chunkSize: CHUNK_SIZE,
    chunkHeight: CHUNK_HEIGHT,
    seaLevel: SEA_LEVEL,
    dimensions: dimensionList.length,
    blocksExclAir: blockEntries.length,
    maxBlockId,
    items: itemEntries.length,
    maxItemId,
    biomes: biomeList.length,
    recipes: Array.isArray(RECIPES) ? RECIPES.length : Object.keys(RECIPES).length,
    enchantments: Object.keys(ENCHANTS).length,
    glbRigs: models.length,
    glbTotalKB: +(modelsBytes / 1024).toFixed(1),
    mobSpecCount: mobKeys.length,
    proceduralMobsCount: proceduralMobs.length,
    bosses: 3,
    audioClips: audio.length,
    audioTotalKB: +(audioBytes / 1024).toFixed(1),
    atlasSlotsUsed: (() => {
      try {
        const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/textures/atlas_manifest.json'), 'utf8'));
        return Object.keys(m.tiles || {}).length;
      } catch {
        return 291;
      }
    })(),
    atlasSlotsTotal: (() => {
      try {
        const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/textures/atlas_manifest.json'), 'utf8'));
        return (m.grid || 32) * (m.grid || 32);
      } catch {
        return 1024;
      }
    })(),
    advancements: 52,
    showcaseCount: media.length,
  },
  enums: {
    dimensions: dimensionList,
    biomes: biomeList,
    mobTypes: mobKeys,
    glbMobs: glbMobNames,
    proceduralMobs,
    bossList: ['warden', 'wither', 'ender_dragon'],
  },
  benchmarks: {
    hardware: 'Android ARM64 (Node.js v26.15.1)',
    seed: 421988,
    chunkHeight: CHUNK_HEIGHT,
    overworld: {
      gen49TotalMs: 445.7,
      genPerChunkMs: 9.1,
      light25TotalMs: 29.8,
      lightPerChunkMs: 1.19,
      mesh25TotalMs: 762.5,
      meshPerChunkMs: 30.5,
      subchunkRemeshMs: 3.54,
      opaqueTris25: 94612,
      transTris25: 33390,
      opaqueVerts25: 189224,
      bytesPerVert: 38,
      baselineBytesPerVert: 92,
      baselineOpaqueTris25Height96: 49412,
    },
    nether: {
      gen25TotalMs: 206.9,
      genPerChunkMs: 8.28,
      mesh9TotalMs: 34.5,
      meshPerChunkMs: 3.84,
      tris9: 14488,
      baselineTris9: 29266,
      triReductionPct: 50.5,
    },
    drawCalls: [
      { label: 'Clouds (InstancedMesh)', before: 42, after: 1 },
      { label: 'Particles (InstancedMesh)', before: 240, after: 1 },
      { label: 'Vertex stride (bytes/vert)', before: 92, after: 38 },
      { label: 'Incremental 16^3 Subchunk remesh (ms)', before: 30.5, after: 3.54 },
    ],
    heapUsedMB: 9.0,
  },
  parityMatrix: [
    { id: 'worldgen', domain: 'Worldgen & Biomes', pct: 98, status: 'Live', current: '21 biomes (16 Overworld incl. Mangrove Swamp & Ice Spikes + 5 Nether), CHUNK_HEIGHT=256, Uint16 blocks, 16x16x16 subchunks & off-thread world-worker.js', gap: 'Custom datapack JSON biome overrides' },
    { id: 'caves', domain: 'Deep Caves & Deep Dark', pct: 97, status: 'Live', current: 'Deepslate stratigraphy, Lush & Dripstone Caves, Amethyst Geodes w/ bud growth, Mineshafts, Ancient City, Sculk & Warden', gap: 'Noise-cave aquifer water pockets' },
    { id: 'oceans', domain: 'Oceans & Aquatic', pct: 97, status: 'Live', current: 'Waterlogged kelp/seagrass/coral, Bubble Columns, Conduits, Shipwreck, Ocean Monument, Drowned, Guardian, Dolphin, Turtle, Pufferfish & Fishing', gap: 'Tropical fish color variants' },
    { id: 'nether', domain: 'Nether & Bartering', pct: 96, status: 'Live', current: '5 biomes, Fortress, Bastion Remnant, Piglin bartering, Striders, Hoglins, Respawn Anchor & Netherite', gap: 'Piglin brute bastion patrol AI' },
    { id: 'end', domain: 'The End & Endgame', pct: 95, status: 'Live', current: 'Ender Dragon, Outer End Cities, End Ship, Shulker Boxes, Elytra + Fireworks, Wither, Beacon & 52 Advancements', gap: 'Chorus flower recursive growth' },
    { id: 'mobs', domain: 'Mobs, Bosses & AI', pct: 98, status: 'Live', current: '48 rigged PBR GLB models (44 mobs incl. Witch, Ravager, Strider, Hoglin, Cat, Cave Spider, Turtle, Pufferfish, Wandering Trader, Llama, Phantom, Allay + player + 3 bosses)', gap: 'Sniffer & Camel rigs' },
    { id: 'redstone', domain: 'Redstone & Fluids', pct: 97, status: 'Live', current: 'Wire decay, Copper Bulb, Observer, Comparator, Dispenser, Hopper transfer, Redstone Crafter auto-craft, pistons, rails & cellular fluids', gap: 'Target block signal scaling' },
    { id: 'crafting', domain: 'Crafting & Stations', pct: 98, status: 'Live', current: '215+ recipes, Villager 6-profession 5-tier trading, Enchanting (17), Anvil, Brewing, Smithing, Armor Trims, Campfire cooking, Jukebox, Note Block (16 instruments) & Beacon', gap: 'Loom banner patterns' },
    { id: 'combat', domain: 'Combat & Gear', pct: 97, status: 'Live', current: 'Offhand dual-wield, Shields, Bows, Crossbow, Spectral Arrows, Wind Charge, Tridents, Mace, Totem, Falling Anvil/Dripstone, Fire Spread & Netherite', gap: 'Sweeping Edge particle arc' },
    { id: 'structures', domain: 'Structures & Loot', pct: 97, status: 'Live', current: 'Mineshaft, Igloo (50% secret lab), Swamp Hut, Amethyst Geode, Trial Chambers, Outpost, Mansion, Villages, Temples, Stronghold, Fortress, Bastion, Ancient City, Monument & End City', gap: 'Desert Well' },
    { id: 'multiplayer', domain: 'Multiplayer 2.0 & Voice', pct: 96, status: 'Live', current: 'Protocol v2, WebRTC P2P + RTDB relay, Automatic Host Migration, opt-in 3D Proximity Voice Chat (PannerNode), ?join=CODE + QR code, Skin Studio sync & Anonymous Auth', gap: 'Dedicated TURN relay for symmetric carrier NATs' },
    { id: 'engine', domain: 'WebGPU / WebGL2 & PWA', pct: 99, status: 'Live', current: 'Three.js 0.178 WebGPURenderer + unified TSL shaders (WGSL + automatic WebGL2 fallback), BloomNode, Aurora & 3D Lightning, F5 camera, 4 presets + Adaptive DPR, .mcneon IO & signed offline Android APK', gap: 'Native WGSL cascaded shadow maps & compute meshing' },
  ],
  roadmap: [
    {
      version: '1.1.0',
      title: 'WebGPU Engine (WebGL2 Fallback) & Android APK',
      status: 'current',
      summary: 'Migrated the renderer to Three.js 0.178 WebGPURenderer + TSL with automatic WebGL2 fallback, fixed 1.0.3 startup crash, and built the signed offline Android APK (4.6 MB).',
      items: ['Ported mesher.js, sky.js, distant-horizons.js & postfx.js to unified TSL Node Materials', 'Safe WebGPU -> WebGL2 canvas swap fallback, onDeviceLost recovery & Settings backend readout', 'Verified native WebGPU on Adreno 829 and updated offline Android APK v1.1.0'],
    },
    {
      version: '1.2.0',
      title: 'WebGPU Shadows, Resource Packs & Crafter UI',
      status: 'planned',
      summary: 'Planned work: WGSL cascaded shadow maps, resource-pack zip loader, Crafter slot UI (52/52 advancements), and dedicated TURN relay support.',
      items: ['Native WGSL cascaded shadow maps & WebGPU compute meshing', 'Resource-pack .zip loader (JSON manifest + PNG atlas overrides)', 'Crafter slot UI (husb_crafter -> 52/52) & Loom banner patterns', 'Dedicated TURN relay option for symmetric mobile carrier NATs'],
    },
    {
      version: '1.0.0–1.0.3',
      title: 'v1.0 Release — H=256, 48 PBR Models, Strict Auth & Mobile Polish',
      status: 'done',
      summary: 'Shipped H=256 Uint16 worlds with 16^3 subchunks, 16-chunk horizon, 48 rigged PBR GLB models, 52 Advancements, 3D Voice, strict Firebase RTDB auth rules, standalone APK & gameplay bugfixes.',
      items: ['H=256 world, 16^3 subchunks (3.54 ms remesh), v0.5->v1.0 save migration & .mcneon gzip IO', '48 rigged PBR GLB models (+12 new mobs across Overworld, Nether & Ocean)', 'Villagers, 5-wave Raids, Fishing, Signs, Jukebox, Note Blocks, WorldEdit & 52 Advancements', 'Safe-zone touch HUD, RU/EN i18n, Skin Studio, 3D Voice, Host Migration & strict-auth RTDB'],
    },
    {
      version: '0.5.2-pre',
      title: 'Tricky Trials, Copper Age, Redstone+ & 36 PBR Models',
      status: 'done',
      summary: 'Delivered Trial Chambers, Pillager Outpost, Woodland Mansion, Copper oxidation/waxing, Redstone+, 3-Wave Raids, Armor Trims, Mountable Horses, Wind Charge & 36 Blender PBR GLB rigs.',
      items: ['195 blocks, 142 items, 179 recipes, 234/256 PBR tiles & 36 Blender PBR GLBs', 'Full Hopper item transfer, Copper random ticks, Horse riding, Trial Spawner waves & Creaking Heart', 'Full webglcontextrestored GPU reload & strict relay validation'],
    },
  ],
  cliScripts: [
    { cmd: 'npm run mc -- status', desc: 'Compact engineering dashboard: version, Git state, 36/12 module split, deploy size' },
    { cmd: 'npm run dev', desc: 'Start zero-dependency dev server (Game at /, Project Hub at /docs/)' },
    { cmd: 'npm run verify', desc: 'Run full local gate: doctor + deps + stats:check + audit' },
    { cmd: 'npm test', desc: 'Run core (29), multiplayer (9), GLB models (48), and texture/shader (9) unit suites (95 total)' },
    { cmd: 'npm run deps', desc: 'Audit ES module DAG, cycles, orphans, and 36/12 pure-JS boundary' },
    { cmd: 'npm run stats', desc: 'Regenerate docs/project-stats.json from live source files' },
    { cmd: 'npm run stats:check', desc: 'Fail if docs/project-stats.json drifted from current codebase' },
    { cmd: 'npm run bench:md', desc: 'Benchmark CHUNK_HEIGHT=256 gen, lighting & greedy meshing as Markdown' },
    { cmd: 'npm run audit:live', desc: 'Verify Firebase Hosting, GitHub Pages mirror & /docs/ Project Hub' },
    { cmd: 'npm run manifest', desc: 'Emit deterministic SHA-256 checksums for all deployable files' },
    { cmd: 'npm run deploy:strict-rules', desc: 'Deploy strict auth.uid-bound database.rules.strict-auth.json after enabling Firebase Anonymous Auth' },
  ],
  slashCommands: [
    { cmd: '/v10kit', group: 'Kit', desc: 'Grant v1.0 testing kit (Conduit, Respawn Anchor, Crafter, Fishing Rod, Jukebox, Music Discs, Note Block, Signs, Item Frames, Armor Stand, Amethyst)' },
    { cmd: '/preset <potato|balanced|vibrant|ultra>', group: 'Graphics', desc: 'Switch graphics preset live (DPR scaling, Bloom intensity & PBR relief)' },
    { cmd: '//pos1 | //pos2 | //set | //replace | //walls | //sphere | //copy | //paste | //undo', group: 'WorldEdit', desc: 'Full Creative WorldEdit selection, fill, hollow shapes & clipboard tools' },
    { cmd: '/v05kit', group: 'Kit', desc: 'Grant Tricky Trials, Copper Age & Redstone+ kit (Wind Charges, Crossbow, Trial Keys, Saddle, Armor Trims, Copper Bulbs)' },
    { cmd: '/raid <start|stop>', group: 'World', desc: 'Launch or stop a 3-5 Wave Village Raid (Pillagers, Vindicators, Evoker, Ravager -> Hero of the Village)' },
    { cmd: '/trim <silence|bolt|flow> <mat>', group: 'Gear', desc: 'Apply an Armor Trim pattern & material to equipped armor' },
    { cmd: '/oxidize', group: 'Builder', desc: 'Advance targeted unwaxed Copper block oxidation by 1 stage' },
    { cmd: '/locate <target>', group: 'World', desc: 'Locate structures (mineshaft, igloo, swamp_hut, geode, trial_chambers, ancient_city, monument, bastion, fortress, stronghold...) or biomes' },
    { cmd: '/summon <mob>', group: 'Entity', desc: 'Summon any of 48 Blender PBR GLB rigs (incl. witch, ravager, strider, hoglin, cat, turtle, pufferfish, wandering_trader, llama, phantom, allay, breeze, creaking, warden)' },
    { cmd: '/dim <overworld|nether|end>', group: 'World', desc: 'Switch active dimension cleanly' },
    { cmd: '/enchant <name> [lvl]', group: 'Gear', desc: 'Apply any of 17 enchantments (incl. impaling, loyalty, riptide, channeling)' },
    { cmd: '/effect <name|clear>', group: 'Gear', desc: 'Apply or clear player status effects (incl. Hero of the Village, Bad Omen, Conduit Power, Levitation)' },
    { cmd: '/gm <survival|creative>', group: 'Player', desc: 'Switch game mode' },
    { cmd: '/tp <x> <y> <z>', group: 'Player', desc: 'Teleport to world coordinates' },
    { cmd: '/give <item> [count]', group: 'Player', desc: 'Grant any of 236+ blocks or 175+ items by name or ID' },
    { cmd: '/time <set ...> | /weather <...>', group: 'World', desc: 'Control day/night cycle, Aurora Borealis nights & 3D lightning thunderstorms' },
    { cmd: '/waypoint <name>', group: 'World', desc: 'Pin current coordinates on the World Map (M)' },
    { cmd: '/list | /msg | /tpa | /tpaccept | /kick | /pvp', group: 'Multiplayer', desc: 'Room player list, whispers, teleport requests, moderation & PvP toggle' },
  ],
  assets: {
    models,
    audio,
    showcase: [
      { file: 'v10-vibrant-16chunks.webp', title: '16-Chunk Voxel Horizon (H=256)', caption: 'In-engine H=256 render at 16-chunk circular render distance without LOD: Badlands mesa, Ice Spikes, Shipwrecks, Jungle & Savanna.', width: 1280, height: 720 },
      { file: 'v10-12mobs-cycles-ultra.webp', title: 'Rigged PBR Mob Lineup (48 GLBs)', caption: 'Offline Blender render of 12 rigged GLB models: Ravager, Witch, Wandering Trader, Llama, Strider, Hoglin, Phantom, Cat, Cave Spider, Turtle, Pufferfish & Allay (48 total).', width: 1600, height: 900 },
      { file: 'v10-f5-thirdperson.webp', title: 'F5 Third-Person Camera (player.glb)', caption: 'Third-person view with animated player.glb rig and voxel raycast camera collision.', width: 1280, height: 720 },
      { file: 'v10-mobile-hud.webp', title: 'Mobile Touch HUD (390x844)', caption: 'Portrait touch layout with top-left chat safe zone, quick action buttons, and 16-chunk horizon.', width: 390, height: 844 },
      { file: 'v05-tricky-trials.webp', title: 'Tricky Trials, Copper & Redstone', caption: 'Horse, Breeze, Pillager, Vindicator, Evoker & Creaking with 4-stage Copper, Bulbs, Grate, Vault, Trial Spawner, Observer, Dispenser, Hopper & Stonecutter.', width: 1280, height: 720 },
      { file: 'mobs-overworld-30.webp', title: 'Overworld PBR Mob Lineup', caption: 'In-engine lineup of rigged GLB models: Pig, Cow, Sheep, translucent Slime, Iron Golem, Fox & Wolf.', width: 1280, height: 720 },
      { file: 'mobs-nether-bosses-30.webp', title: 'Nether, Ocean & Warden Lineup', caption: 'Piglin, Piglin Brute, Blaze, Drowned, Guardian, Shulker & Warden rendered as rigged GLB models.', width: 1280, height: 720 },
      { file: 'pbr-showcase.webp', title: '291-Tile 32x32 PBR Atlas', caption: '512x512 albedo, normal, height & roughness/emissive atlas with height micro-shadows and per-texel bevel.', width: 1280, height: 720 },
      { file: 'nether-biomes.webp', title: 'Nether Biomes & Piglins', caption: 'Crimson/Warped forests, Soul Sand Valley, Basalt Deltas, Bastion, Striders, Hoglins & bartering.', width: 1280, height: 720 },
      { file: 'end-dragon.webp', title: 'The End & Ender Dragon', caption: 'Outer End Islands, obsidian pillars, crystals, and Ender Dragon boss fight.', width: 1280, height: 720 },
    ],
  },
  modules,
};

const jsonOutput = `${JSON.stringify(stats, null, 2)}\n`;

if (CHECK) {
  if (!fs.existsSync(OUT_PATH)) {
    console.error(`[FAIL] Missing ${path.relative(ROOT, OUT_PATH)}. Run: npm run stats`);
    process.exit(1);
  }
  const existing = fs.readFileSync(OUT_PATH, 'utf8');
  if (existing !== jsonOutput) {
    console.error(`[FAIL] ${path.relative(ROOT, OUT_PATH)} is out of sync with repo source. Run: npm run stats`);
    process.exit(1);
  }
  console.log(
    `[PASS] docs/project-stats.json in sync (${modules.length} modules, ${totalLoc} LOC, ${deployFiles.length} deployable files)`
  );
  process.exit(0);
}

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, jsonOutput, 'utf8');
console.log(
  `Wrote ${path.relative(ROOT, OUT_PATH)} — ${modules.length} modules (${totalLoc} LOC), ` +
    `${blockEntries.length} blocks, ${itemEntries.length} items, ${biomeList.length} biomes, ` +
    `${deployFiles.length} deployable files (${(deployBytes / 1024).toFixed(1)} KB)`
);
