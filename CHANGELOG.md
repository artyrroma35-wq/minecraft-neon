# Changelog

All notable changes to **Minecraft Neon Edition** are documented in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and tags follow [Semantic Versioning](https://semver.org/).

## [0.3 pre-release] — 2026-12-25 — Living World 1.18–1.21

### Added
- **Project & GitHub Overhaul (`chore(repo)`):**
  - Open-source governance suite: `LICENSE` (MIT), `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CHANGELOG.md`, `.editorconfig`, `.gitattributes`, `.github/CODEOWNERS`, YAML Issue Forms, and PR template.
  - Zero-dependency developer tooling: `package.json`, `tools/dev.mjs`, `tools/doctor.mjs`, `tools/release-manifest.mjs`, plus `bench.mjs --markdown` and expanded `audit.mjs` (`15` local + `6` live checks).
  - Complete `docs/` knowledge base (`ARCHITECTURE.md`, `COMMANDS.md`, `BENCHMARKS.md`, `DEPLOY.md`, `ci-workflow.yml`) and 6 optimized WebP showcase captures in `docs/media/`.
- **Deep Caves & Deep Dark (`ce5120d`):**
  - Expanded world height to `CHUNK_HEIGHT = 128` and `SEA_LEVEL = 58` with Deepslate stratigraphy (`y <= 23`) and deepslate ores.
  - Cave biomes: **Lush Caves** (moss, glow berry vines, axolotls), **Dripstone Caves** (pointed stalactites/stalagmites with `2.0x` fall damage), and **Deep Dark** (Sculk, sensors, shriekers, **Ancient City**, Reinforced Deepslate, Echo Shards, Recovery Compass).
  - **Warden** boss (`500 HP`) with vibration/anger tracking, decoy snowballs, Darkness pulse, heartbeat audio, and wall-piercing Sonic Boom.
- **True Underwater World:** Waterlogged `Kelp`, `Seagrass`, coral reefs (`WATERLOGGED_LUT`), **Shipwrecks** with Buried Treasure Maps, **Ocean Monuments** with **Guardians** & **Elder Guardians** (`Mining Fatigue` + laser), **Drowned**, **Squids**, **Dolphins** (`Dolphin's Grace`), Water Breathing potions, and throwable **Tridents** (`Impaling`, `Loyalty`, `Riptide`, `Channeling`).
- **5 Nether Biomes & Piglin Bartering:** `Nether Wastes`, `Crimson Forest`, `Warped Forest`, `Soul Sand Valley`, and `Basalt Deltas` with biome fog/sky tints, **Bastion Remnants**, `piglin_brute`, and Piglin bartering for gold ingots (neutral in gold armor).
- **4 New Overworld Biomes:** `Jungle` (bamboo + **Jungle Temple**), `Savanna` (acacia), `Badlands` (terracotta canyons + red sand), and `Cherry Grove` (blossom-pink untinted leaves, pink petals, falling petal particles).
- **New Pure Module & Commands:** `js/living-world.js`, `/livingkit`, expanded `/locate`, new `/summon` targets, `#darkness-overlay`, `.warden-boss` bar, 5 0.3 pre-release SFX, `mc-neon-shell-v9`.

### Fixed
- Guarded foliage biome tinting in `js/mesher-core.js` with `if (tintKind === 2)` so `CHERRY_LEAVES` remains blossom pink across biome borders while preserving leaf wind sway.
- Included player integer coordinates (`pxI, pzI`) in `#compass-bar` dirty hash (`js/ui.js`) so coordinates update live.
- Added `4×4×4` trilinear `fillChunkCaveMask()` (`js/noise.js`) and hoisted zero-GC AO scratch arrays (`js/mesher-core.js`).

## [5.0.0] — 2026-12-25 — Endgame & Vertical Progression (`80ea1ca`)
- Dedicated `#offhand-slot` and 3D left-hand dual-wielding (`Shield`, light sources, `Totem of Undying`, `Firework Rocket`, arrows, block placement).
- **Netherite** progression (`ANCIENT_DEBRIS`, **Smithing Table** modal preserving enchants/durability/names, armor toughness & knockback resistance).
- **Outer End Cities**, floating **End Ship**, **Shulker** turrets, **Shulker Boxes** preserving 27 slots, and aerodynamic **Elytra** flight with firework boost.
- **Wither** boss (`300 HP`, invulnerable charge, Phase 2 Wither Armor) and **Beacon** pyramids (1–4 tiers, stained sky beams, buffs).
- New module `js/endgame.js` and `mc-neon-shell-v7`.

## [4.1.0] — 2026-12-25 — Performance Engine (`cfaafcd`)
- Lossless 2D greedy meshing (`js/mesher-core.js`) packing vertices down to `38 B/vert` (from `92 B/vert`).
- Off-thread Web Worker chunk meshing pool (`js/mesh-worker.js`) with zero-copy Transferables and stale-mesh epoch guards.
- `Uint8Array(256)` block LUTs, 16,384-slot `sampleColumn` noise cache, packed integer chunk keys, and 1-`Int32` BFS lighting queue.
- Single `InstancedMesh` rendering for clouds (`42 -> 1` draw call) and particles (`240 -> 1` draw call), dirty-checked HUD overlays, and throttled F3 metrics.

## [4.0.0] — 2026-12-25 — The Complete Sandbox Update (`71740f3`)
- 3 full dimensions (`overworld`, `nether`, `end`) with Obsidian Nether Portals, Stronghold End Portals, and **Ender Dragon** boss fight.
- Cross-chunk smooth vertex sky/block/RGB lighting, flowing water & lava (`js/fluids.js`), Redstone circuits & pistons (`js/redstone.js`).
- Enchanting Table, Anvil, Brewing Stand (`js/enchanting.js`), projectiles, vehicles (boats/minecarts), farming, breeding, bed sleep/respawn, and procedural structures (Villages, Desert Temples, Dungeons, Ruined Portals, Stronghold, Nether Fortresses).
- Pixel-art SVG status HUD and mobile chat/joystick spacing fixes.

## [3.0.0] — 2026-12-24 — Overworld Evolved (`a8fe209`)
- Colored RGB lighting, Beer-Lambert water optics, Schlick Fresnel, underwater caustics, Snell's Window (`48.6°`), and Distant Horizons LOD rings.
- `15` articulated `.glb` rigs (`assets/models/`), `44` MIT audio samples (`assets/audio/`) with 14-ray room acoustics & reverb.
- World Map (`M`) with waypoints, Compass, WAILA, Command Palette (`K`), Builder tools (`/fill`, `/sphere`, `/pyramid`, `Ctrl+Z`), and dual-cache PWA (`sw.js`, `manifest.webmanifest`).
- Replaced branding, title art, gallery images, and key block/item textures (`8a69e8e`).

## [2.0.0] — 2026-12-24 — Multiplayer, PBR Textures & GLB Models
- Dual-transport P2P multiplayer via WebRTC + Firebase RTDB (`aede1c8`).
- Procedural PBR normal/roughness shader, sky dome, water upgrade, and 3D held items (`d02f158`).
- Upgraded mobs and player avatar to articulated glTF 2.0 `.glb` assets (`9e10233`).
- Terrain cliff smoothing, tiling fixes, and mobile HUD overlap fix (`343cc4d`).
- Added `tools/audit.mjs` and `archives-vault/` isolation (`aa52f3b`).

## [1.0.0] — 2026-12-23 — Initial Release (`5e7ecf4`)
- Initial WebGL2 voxel clone built with Three.js and Simplex Noise, Survival & Creative modes, desktop and Android touch controls.
