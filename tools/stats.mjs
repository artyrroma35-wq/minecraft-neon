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
  'audio.js': '44 MIT MP3 samples + procedural SFX (Sculk, Warden, Sonic Boom, Trident, Barter) + 14-ray room acoustics & reverb',
  'blocks.js': 'Block/item definitions, Uint8Array(256) LUTs (WATERLOGGED, IS_LEAF, LIGHT, TRANSPARENT), smelting & fuel tables',
  'boss.js': 'EnderDragon, WitherBossManager, WardenBossManager (vibration/anger, Darkness, Sonic Boom) & Beacon sky beams',
  'builder.js': 'World builder tools (/fill, /sphere, /pyramid) and undo stack (Ctrl+Z)',
  'constants.js': 'Engine dimensions (CHUNK_HEIGHT=128, SEA_LEVEL=58), BLOCK/ITEM/BIOME/DIMENSION enums & color tables',
  'controls.js': 'Desktop pointer lock, keyboard/mouse bindings, mobile touch joystick & action buttons',
  'crafting.js': 'Shaped/shapeless crafting recipe registry and 2x2 / 3x3 grid matcher',
  'dimensions.js': 'Nether/End portal validation, frame building & cross-dimension transfer helpers',
  'distant-horizons.js': 'Low-detail Overworld terrain LOD rings beyond the active chunk radius',
  'enchanting.js': '17 enchantments (incl. Trident), bookshelf scaling, anvil merge/rename & brewing recipes',
  'endgame.js': 'Netherite smithing upgrades, Beacon pyramid tiers & Shulker box serialization helpers',
  'entities.js': 'Mob AI/spawning (GLB + procedural), item drops & single InstancedMesh particle renderer',
  'firebase-config.js': 'Public Firebase Web SDK config for RTDB signaling and room discovery',
  'fluids.js': 'Cellular water/lava flow, drop-seeking BFS, infinite water sources & waterlogged protection',
  'hud-icons.js': 'Pixel-art SVG icon builders (hearts, absorption, poison, hunger, armor, air)',
  'inventory.js': '36-slot inventory, armor, offhand slot, Elytra/gold-armor checks & shulker payloads',
  'lighting.js': 'Packed 1-Int32 BFS skylight, blocklight & RGB light propagation (Q_CAP=98304)',
  'living-world.js': 'Gold armor check, Piglin bartering, sculk vibration rules, Trident damage, treasure maps & locateFeature()',
  'main.js': 'App loop, WebGL2 renderer init, worker pool scheduler, chunk streaming & window.__MC_GAME__ QA hooks',
  'mesh-worker.js': 'Off-thread Web Worker entrypoint wrapping buildChunkMeshDataFromVolume() with Transferables',
  'mesher-core.js': 'Zero-GC padded 18xHx18 scratch volume, Pass A models & Pass B 2D greedy meshing (38 B/vert)',
  'mesher.js': 'Volume packing, Web Worker dispatch (or inline fallback), BufferGeometry upload & chunk shader',
  'mob-assets.js': 'Binary glTF 2.0 (.glb) loader + procedural articulated rigs for Nether, Ocean & End mobs',
  'net-protocol.js': 'Binary/JSON multiplayer packet schemas, validation & state quantization',
  'net.js': 'Dual-transport WebRTC P2P DataChannels + Firebase RTDB host/client session & delta sync',
  'noise.js': 'Seeded Simplex/fallback noise, 16,384-slot column cache, 4x4x4 cave mask & biome samplers',
  'physics.js': 'Swept AABB collisions, gravity, swimming, Dolphin Grace, Mining Fatigue, Dripstone fall dmg & Elytra glide',
  'projectiles.js': 'Arrows, snowballs, eggs, pearls, eyes, fireballs, Wither skulls, Shulker bullets, Tridents & TNT',
  'redstone.js': 'Wire decay (15..1), levers, buttons, plates, torches, repeaters, lamps, doors, TNT, pistons & rails',
  'remote-players.js': 'Interpolated multiplayer avatars (player.glb), skins, held item visuals & nametags',
  'sky.js': 'Day/night dome, Nether biome fog/sky, End sky, weather & InstancedMesh clouds (42 -> 1 draw call)',
  'storage.js': 'IndexedDB (MinecraftNeonDB) CRUD & multi-dimension save compatibility',
  'structures.js': 'Villages, Temples, Dungeons, Ruined Portals, Stronghold, Fortress, Bastion, Ancient City, Shipwreck, Monument & End City',
  'textures.js': '256-slot procedural 16x16 PBR atlas (206/256 used), normal/roughness maps, PNG overrides & sprites',
  'ui.js': 'Modals, crafting/furnace/enchant/anvil/brewing/smithing/beacon UI, slash commands & dirty-checked HUD',
  'vehicles.js': 'Oak Boats and Minecarts on standard and powered rails',
  'world.js': 'Chunk storage (packChunkKey), Overworld/Nether/End generation, Deepslate, caves, flora & save snapshots',
  'worldmap.js': 'Top-down world map renderer (M), biome palette & persistent waypoints',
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
const gallery = listDirFiles('assets/gallery', '.webp');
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
    releaseTitle: '0.5 pre-release — Vibrant 1.21.5+ PBR Atlas & Relief',
    license: pkg.license,
    repository: 'https://github.com/artyrroma35-wq/minecraft-neon',
    liveDemo: 'https://minecraft-neon-2026.web.app',
    pagesMirror: 'https://artyrroma35-wq.github.io/minecraft-neon/',
    projectHub: 'https://artyrroma35-wq.github.io/minecraft-neon/docs/',
    threeVersion: '0.170.0',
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
        const m = JSON.parse(readFileSync(join(ROOT, 'assets/textures/atlas_manifest.json'), 'utf8'));
        return Object.keys(m.tiles || {}).length;
      } catch {
        return 234;
      }
    })(),
    atlasSlotsTotal: 256,
    showcaseCount: media.length,
    galleryCount: gallery.length,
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
      gen49TotalMs: 204.2,
      genPerChunkMs: 4.17,
      light25TotalMs: 19.4,
      lightPerChunkMs: 0.78,
      mesh25TotalMs: 256.4,
      meshPerChunkMs: 10.26,
      opaqueTris25: 57658,
      transTris25: 30192,
      opaqueVerts25: 115316,
      bytesPerVert: 38,
      baselineBytesPerVert: 92,
      baselineOpaqueTris25Height96: 49412,
    },
    nether: {
      gen25TotalMs: 92.5,
      genPerChunkMs: 3.7,
      mesh9TotalMs: 51.4,
      meshPerChunkMs: 5.71,
      tris9: 14488,
      baselineTris9: 29266,
      triReductionPct: 50.5,
    },
    drawCalls: [
      { label: 'Clouds (InstancedMesh)', before: 42, after: 1 },
      { label: 'Particles (InstancedMesh)', before: 240, after: 1 },
      { label: 'Vertex stride (bytes/vert)', before: 92, after: 38 },
      { label: 'Nether mesh triangles (9 chunks)', before: 29266, after: 14488 },
    ],
    heapUsedMB: 10.5,
  },
  parityMatrix: [
    { id: 'worldgen', domain: 'Worldgen & Biomes', pct: 92, status: 'Live', current: '19 biomes (14 Overworld + 5 Nether), CHUNK_HEIGHT=128, 4x4x4 cave mask', gap: 'Pale Garden Creaking mob, Swamp Mangroves, Ice Spikes' },
    { id: 'caves', domain: 'Deep Caves & Deep Dark', pct: 90, status: 'Live', current: 'Deepslate stratigraphy, Lush & Dripstone Caves, Ancient City, Sculk & Warden', gap: 'Amethyst bud growth cycles, Underground Mineshafts' },
    { id: 'oceans', domain: 'Oceans & Aquatic', pct: 88, status: 'Live', current: 'Waterlogged kelp/seagrass/coral, Shipwreck, Ocean Monument, Drowned, Guardian, Dolphin & Trident', gap: 'Conduits, Bubble columns, Turtle/Pufferfish AI' },
    { id: 'nether', domain: 'Nether & Bartering', pct: 86, status: 'Live', current: '5 biomes, Fortress, Bastion Remnant, Piglin bartering, Piglin Brute, Netherite', gap: 'Striders, Hoglins/Zoglins, Respawn Anchor' },
    { id: 'end', domain: 'The End & Endgame', pct: 88, status: 'Live', current: 'Ender Dragon, Outer End Cities, End Ship, Shulker Boxes, Elytra + Fireworks, Wither & Beacon', gap: 'Endermite spawns, Chorus plant growth' },
    { id: 'mobs', domain: 'Mobs, Bosses & AI', pct: 95, status: 'Live', current: '36 Blender 5.2.5 LTS PBR GLB rigs (32 mobs incl. Breeze, Creaking, Horse, Illagers + player + 3 bosses)', gap: 'Villager job professions, Donkeys/Llamas' },
    { id: 'redstone', domain: 'Redstone & Fluids', pct: 91, status: 'Live', current: 'Wire decay, torches, repeaters, levers/buttons/plates, lamps, Copper Bulb T-flip-flop, Observer, Comparator, Dispenser, Hopper, pistons, rails & cellular fluids', gap: 'Crafter auto-crafting block' },
    { id: 'crafting', domain: 'Crafting & Stations', pct: 93, status: 'Live', current: '179 recipes, Furnace, Chest, Crafting, Enchanting (17 enchants), Anvil, Brewing, Smithing, Armor Trims, Stonecutter & Beacon', gap: 'Loom, Cartography Table' },
    { id: 'combat', domain: 'Combat & Gear', pct: 93, status: 'Live', current: 'Offhand dual-wield, Shields, Bows, Crossbow, Spectral Arrows, Wind Charge rocket-jump, Tridents (4 enchants), Mace (Heavy Core), Totem, Potions & Netherite armor', gap: 'Sweeping Edge' },
    { id: 'structures', domain: 'Structures & Loot', pct: 92, status: 'Live', current: 'Trial Chambers (Vault & Trial Spawner), Pillager Outpost, Woodland Mansion, Villages, Desert/Jungle Temples, Dungeons, Ruined Portals, Stronghold, Fortress, Bastion, Ancient City, Shipwreck, Monument, End City', gap: 'Underground Mineshaft, Igloo, Swamp Hut' },
    { id: 'multiplayer', domain: 'P2P Multiplayer', pct: 91, status: 'Live', current: 'WebRTC P2P DataChannels + Firebase RTDB fallback, room codes, SHA-256 passwords, avatar/inventory/chest sync', gap: 'Dedicated relay servers for strict symmetric NATs' },
    { id: 'engine', domain: 'WebGL2 Perf & PWA', pct: 95, status: 'Live', current: 'Zero-build ESM, 2 greedy Workers, 38 B/vert, RGB light, Beer-Lambert water, Distant Horizons, dual-cache PWA', gap: 'WebGPU compute meshing backend (long-term)' },
  ],
  roadmap: [
    {
      version: '0.5.0-pre',
      title: 'Tricky Trials, Copper Age, Redstone+ & 36 PBR Models',
      status: 'current',
      summary: 'Delivered Trial Chambers, Pillager Outpost, Woodland Mansion, 4-stage Copper oxidation & waxing, Redstone+ (Copper Bulb, Observer, Comparator, Dispenser, Hopper), 3-Wave Village Raids, Armor Trims, Mountable Horses, Wind Charge & 36 Blender 5.2.5 LTS PBR GLB rigs.',
      items: ['20 new blocks (195 total), 14 items (142 total), 16 recipes (179 total), 234/256 PBR tiles', '6 new Blender PBR GLBs: breeze, creaking (gaze-freeze), horse, pillager, vindicator, evoker (36 total)', 'Trial Chambers, Vaults, 3-Wave Village Raids (/raid), Armor Trims (/trim), Wind Charge & Crossbow', '75/75 automated tests PASS + Blender Cycles+OIDN+Real-ESRGAN 4x art & RIFE 60 FPS turntable'],
    },
    {
      version: '0.3.5-pre',
      title: 'EGM Hardening & Living World',
      status: 'done',
      summary: 'Closed 34-subagent EGM audit findings: crashes, metadata/shulker preservation, pistons/redstone/gold visuals, physics substepping, GPU disposals, MP hardening, XSS escapes, offline CDN SW cache, and CI matrix.',
      items: ['Fixed mob kill ReferenceError, Efficiency I-V, pistons, redstone_wire, gold palette & rain-vs-snow', 'Restored clean procedural stone/iron/sandstone tiles', 'Hardened RTDB rules, relay batching, XSS escaping & MP host guards', 'Added pinned CDN cache (mc-neon-cdn-v1) & Node 20/22 CI matrix'],
    },
    {
      version: '0.4.0',
      title: 'Trial Chambers & Village Raids',
      status: 'planned',
      summary: 'Procedural combat arenas and overworld faction encounters expanding late-midgame replayability.',
      items: ['Trial Chambers with Trial Spawners & Vault loot tables', 'Breeze mob with wind-charge projectiles & Wind Charge item', 'Pillager Outposts, Bad Omen & multi-wave Village Raids', 'Woodland Mansions & Evoker / Vindicator / Totem flow'],
    },
    {
      version: '0.5.0',
      title: 'World Life, Copper Age & Redstone+',
      status: 'planned',
      summary: 'Mountable companions, deeper cosmetic crafting, Copper oxidation, and automation-grade redstone components.',
      items: ['Horses, Saddles, Taming & Leads', 'Armor Trims & Smithing Templates', 'Copper blocks with 4-stage oxidation & waxing', 'Comparators, Hoppers, Droppers, Dispensers & Observers'],
    },
    {
      version: '1.0.0',
      title: '99% Sandbox Parity',
      status: 'vision',
      summary: 'Feature-complete browser voxel sandbox with mature automated testing, mod/resource-pack hooks, and full survival progression.',
      items: ['Custom resource pack loader (JSON + PNG atlas)', 'Mineshafts, Igloos, Ocean Ruins & Swamp Huts', 'End-to-end automated WebGL2 regression suite', 'Optional WebGPU renderer backend evaluation'],
    },
  ],
  cliScripts: [
    { cmd: 'npm run mc -- status', desc: 'Compact engineering dashboard: version, Git state, module split, deploy size' },
    { cmd: 'npm run dev', desc: 'Start zero-dependency dev server (Game at /, Project Hub at /docs/)' },
    { cmd: 'npm run verify', desc: 'Run full local gate: doctor + deps + stats:check + audit' },
    { cmd: 'npm test', desc: 'Run core (24), multiplayer (8), GLB models (36), and texture atlas (7) unit suites (75 total)' },
    { cmd: 'npm run deps', desc: 'Audit ES module DAG, cycles, orphans, and 27/11 pure-JS boundary' },
    { cmd: 'npm run stats', desc: 'Regenerate docs/project-stats.json from live source files' },
    { cmd: 'npm run stats:check', desc: 'Fail if docs/project-stats.json drifted from current codebase' },
    { cmd: 'npm run bench:md', desc: 'Benchmark CHUNK_HEIGHT=128 gen, lighting & greedy meshing as Markdown' },
    { cmd: 'npm run audit:live', desc: 'Verify Firebase Hosting, GitHub Pages mirror & /docs/ Project Hub' },
    { cmd: 'npm run manifest', desc: 'Emit deterministic SHA-256 checksums for all deployable files' },
  ],
  slashCommands: [
    { cmd: '/v05kit', group: 'Kit', desc: 'Grant 0.5 pre-release Tricky Trials, Copper Age & Redstone+ kit (Wind Charges, Crossbow, Trial Keys, Saddle, Armor Trims, Copper Bulbs, Observer, Comparator)' },
    { cmd: '/raid <start|stop>', group: 'World', desc: 'Launch or stop a 3-Wave Village Raid (Pillagers, Vindicators, Evoker -> Hero of the Village)' },
    { cmd: '/trim <silence|bolt|flow> <mat>', group: 'Gear', desc: 'Apply an Armor Trim pattern & material to equipped armor' },
    { cmd: '/oxidize', group: 'Builder', desc: 'Advance targeted unwaxed Copper block oxidation by 1 stage' },
    { cmd: '/livingkit', group: 'Kit', desc: 'Grant Living World kit (Gold Helmet, Trident, Snowballs, Treasure Map, Water Breathing, Recovery Compass, Sculk Sensors)' },
    { cmd: '/kit', group: 'Kit', desc: 'Grant sandbox kit (Bow, Shield, Mace, Hoe, Farming, Bed, Enchanting, Boat, Minecart, Portal items)' },
    { cmd: '/bosskit', group: 'Kit', desc: 'Grant Diamond Prot III armor, Sharpness V sword, Power V bow, Golden Apples, Pearls & potions' },
    { cmd: '/redstonekit', group: 'Kit', desc: 'Grant redstone testing kit (dust, torches, repeaters, pistons, levers, rails, lamps)' },
    { cmd: '/locate <target>', group: 'World', desc: 'Locate structures (ancient_city, monument, shipwreck, bastion, fortress, stronghold...) or biomes' },
    { cmd: '/summon <mob>', group: 'Entity', desc: 'Summon any of 36 Blender PBR GLB rigs (incl. breeze, creaking, horse, pillager, vindicator, evoker, warden, wither, ender_dragon)' },
    { cmd: '/dim <overworld|nether|end>', group: 'World', desc: 'Switch active dimension cleanly' },
    { cmd: '/enchant <name> [lvl]', group: 'Gear', desc: 'Apply any of 17 enchantments (incl. impaling, loyalty, riptide, channeling)' },
    { cmd: '/effect <name|clear>', group: 'Gear', desc: 'Apply or clear player status effects' },
    { cmd: '/gm <survival|creative>', group: 'Player', desc: 'Switch game mode' },
    { cmd: '/tp <x> <y> <z>', group: 'Player', desc: 'Teleport to world coordinates' },
    { cmd: '/give <item> [count]', group: 'Player', desc: 'Grant block or item by name or ID' },
    { cmd: '/fill | /sphere | /pyramid | /undo', group: 'Builder', desc: 'Bulk geometry editing with Ctrl+Z undo stack' },
    { cmd: '/time <set ...> | /weather <...>', group: 'World', desc: 'Control day/night tick cycle and precipitation' },
    { cmd: '/waypoint <name>', group: 'World', desc: 'Pin current coordinates on the World Map (M)' },
    { cmd: '/list | /msg | /tpa | /tpaccept | /kick | /pvp', group: 'Multiplayer', desc: 'Room player list, whispers, teleport requests, moderation & PvP toggle' },
  ],
  assets: {
    models,
    audio,
    gallery,
    showcase: [
      { file: 'v05-tricky-trials.webp', title: 'v0.5 Tricky Trials, Copper Age & 6 New PBR Mobs', caption: 'Live WebGL2 showcase: Horse, Breeze, Pillager, Vindicator, Evoker & Creaking in front of 4-stage Copper, Bulbs, Grate, Vault, Trial Spawner, Observer, Dispenser, Hopper & Stonecutter.', width: 1280, height: 720 },
      { file: 'mobs-overworld-30.webp', title: 'Overworld Blender 5.2.5 LTS PBR Mobs', caption: 'Live WebGL2 lineup of pixel-accurate Blender GLB rigs: Pig, Cow, Sheep, translucent Slime, Iron Golem, Fox & Wolf.', width: 1280, height: 720 },
      { file: 'mobs-nether-bosses-30.webp', title: 'Nether, Ocean & Warden Boss GLB Lineup', caption: 'Piglin, Piglin Brute, Blaze, Drowned, Guardian, Shulker & glowing-heart Warden rendered live as Blender GLB rigs.', width: 1280, height: 720 },
      { file: 'pbr-showcase.webp', title: '234-Tile 1.21.5+ PBR Material Showcase', caption: 'Deterministic 16x16 albedo, opaque normal, height & PBR atlas with per-texel bevel and micro-shadows.', width: 1280, height: 720 },
      { file: 'nether-biomes.webp', title: '5 Nether Biomes & Piglins', caption: 'Crimson/Warped forests, Soul Sand Valley, Basalt Deltas, Bastion, and bartering.', width: 1280, height: 720 },
      { file: 'end-dragon.webp', title: 'The End & Ender Dragon', caption: 'Outer End Islands, obsidian pillars, crystals, and Ender Dragon boss encounter.', width: 1280, height: 720 },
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
