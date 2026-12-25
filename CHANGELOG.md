# Changelog

All notable changes to **Minecraft Neon Edition** are documented in this file.
Versioning tracks the real development stages: **Alpha (`0.0.1`–`0.0.5`)** -> **Beta (`0.1.0`–`0.2.5`)** -> **Pre-Release (`0.3 pre-release`)**.

## [0.3 pre-release] — 2026-12-25 — Living World 1.18–1.21

### Added
- **Synchronized Branding & Media:** Replaced logo (`0.3 PRE-RELEASE`), hero key art (`assets/og-cover.jpg`), desktop & portrait title backgrounds (`assets/title-bg*.webp`), and re-captured showcase screenshots in `docs/media/`. Bumped `mc-neon-shell-v10` and `mc-neon-media-v3` (with stale media cache eviction in `sw.js`).
- **Project & GitHub Overhaul (`6dda87f`, `6d5781c`):**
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
- **New Pure Module & Commands:** `js/living-world.js`, `/livingkit`, expanded `/locate`, new `/summon` targets, `#darkness-overlay`, `.warden-boss` bar, 5 `0.3 pre-release` SFX, `mc-neon-shell-v10`, `mc-neon-media-v3`.

### Fixed
- Guarded foliage biome tinting in `js/mesher-core.js` with `if (tintKind === 2)` so `CHERRY_LEAVES` remains blossom pink across biome borders while preserving leaf wind sway.
- Included player integer coordinates (`pxI, pzI`) in `#compass-bar` dirty hash (`js/ui.js`) so coordinates update live.
- Added `4×4×4` trilinear `fillChunkCaveMask()` (`js/noise.js`) and hoisted zero-GC AO scratch arrays (`js/mesher-core.js`).

## [Beta 0.2.5] — 2026-12-25 — Endgame & Vertical Progression (`80ea1ca`)
- Dedicated `#offhand-slot` and 3D left-hand dual-wielding (`Shield`, light sources, `Totem of Undying`, `Firework Rocket`, arrows, block placement).
- **Netherite** progression (`ANCIENT_DEBRIS`, **Smithing Table** modal preserving enchants/durability/names, armor toughness & knockback resistance).
- **Outer End Cities**, floating **End Ship**, **Shulker** turrets, **Shulker Boxes** preserving 27 slots, and aerodynamic **Elytra** flight with firework boost.
- **Wither** boss (`300 HP`, invulnerable charge, Phase 2 Wither Armor) and **Beacon** pyramids (1–4 tiers, stained sky beams, buffs).
- New pure module `js/endgame.js`.

## [Beta 0.2.1] — 2026-12-25 — Performance Engine (`cfaafcd`)
- Lossless 2D greedy meshing (`js/mesher-core.js`) packing vertices down to `38 B/vert` (from `92 B/vert`).
- Off-thread Web Worker chunk meshing pool (`js/mesh-worker.js`) with zero-copy Transferables and stale-mesh epoch guards.
- `Uint8Array(256)` block LUTs, 16,384-slot `sampleColumn` noise cache, packed integer chunk keys, and 1-`Int32` BFS lighting queue.
- Single `InstancedMesh` rendering for clouds (`42 -> 1` draw call) and particles (`240 -> 1` draw call), dirty-checked HUD overlays, and throttled F3 metrics.

## [Beta 0.2.0] — 2026-12-25 — The Complete Sandbox Update (`71740f3`)
- 3 full dimensions (`overworld`, `nether`, `end`) with Obsidian Nether Portals, Stronghold End Portals, and **Ender Dragon** boss fight.
- Cross-chunk smooth vertex sky/block/RGB lighting, flowing water & lava (`js/fluids.js`), Redstone circuits & pistons (`js/redstone.js`).
- Enchanting Table, Anvil, Brewing Stand (`js/enchanting.js`), projectiles, vehicles (boats/minecarts), farming, breeding, bed sleep/respawn, and procedural structures (Villages, Desert Temples, Dungeons, Ruined Portals, Stronghold, Nether Fortresses).
- Pixel-art SVG status HUD and mobile chat/joystick spacing fixes.

## [Beta 0.1.1] — 2026-12-24 — Visual Art & Branding Pass (`8a69e8e`)
- Replaced game logo, desktop & portrait title scenes, 9-card Art Gallery (`assets/gallery/*.webp`), 6 key block textures, and 6 item icons.

## [Beta 0.1.0] — 2026-12-24 — Overworld Evolved (`a8fe209`)
- Colored RGB lighting, Beer-Lambert water optics, Schlick Fresnel, underwater caustics, Snell's Window (`48.6°`), and Distant Horizons LOD rings.
- `15` articulated `.glb` rigs (`assets/models/`), `44` MIT audio samples (`assets/audio/`) with 14-ray room acoustics & reverb.
- Pale Garden biome, Amethyst Geodes, World Map (`M`) with waypoints, Compass, WAILA, Command Palette (`K`), Builder tools (`/fill`, `/sphere`, `/pyramid`, `Ctrl+Z`), and dual-cache PWA (`sw.js`, `manifest.webmanifest`).

## [Alpha 0.0.5] — 2026-12-24 — Terrain/HUD Fixes & Repository Audit (`aa52f3b`, incl. `343cc4d`)
- Fixed sheer biome cliffs (`js/noise.js`), stone/sand/ore tiling artifacts (`js/textures.js`), and mobile chat-over-joystick overlap (`css/style.css`).
- Added automated `tools/audit.mjs` verification script and excluded `archives-vault/` from Git and Firebase Hosting deployments.

## [Alpha 0.0.4] — 2026-12-24 — Articulated GLB Rigs (`9e10233`)
- Replaced blocky procedural mobs and player model with `9` binary glTF 2.0 `.glb` rigs (`chicken`, `cow`, `creeper`, `pig`, `player`, `sheep`, `skeleton`, `spider`, `zombie`) generated by `tools/generate_mob_glbs.py`.
- Added `js/mob-assets.js` loader and `tests/models.test.mjs` (`17` files touched, `+2,529` / `-442` lines).

## [Alpha 0.0.3] — 2026-12-24 — PBR Textures & Visual Overhaul (`d02f158`)
- Ultra-upgraded procedural block textures (`js/textures.js`, `+2,040` lines), added PBR normal/roughness fragment shader (`js/mesher.js`), upgraded sky dome & water (`js/sky.js`), 3D held items, and mob skins.

## [Alpha 0.0.2] — 2026-12-24 — Dual-Transport P2P Multiplayer (`aede1c8`)
- Added real host-authoritative multiplayer (`16` files, `+3,888` lines): **WebRTC P2P DataChannels** primary + **Firebase RTDB relay** fallback (`js/net.js`, `js/net-protocol.js`, `js/remote-players.js`, `database.rules.json`).
- Public server browser, 6-char room codes, `?room=CODE` invite links, optional SHA-256 room passwords, 3D armor/held-item sync, shared chests/furnaces/mobs/drops/TNT, PvP toggle, TAB ping/transport player list, and `tests/multiplayer.test.mjs`.

## [Alpha 0.0.1] — 2026-12-24 — Initial WebGL2 Voxel Sandbox (`5e7ecf4`)
- First playable release (`23` files, `8,651` lines): `16×96×16` chunks, `SEA_LEVEL = 34`, `9` biomes (`plains`, `forest`, `birch_forest`, `taiga`, `desert`, `mountains`, `swamp`, `ocean`, `beach`), `54` blocks, `4` tool tiers, iron/diamond armor, `45+` crafting recipes + Recipe Book, Furnace (`FURNACE_LIT`), Chests, chain-reaction TNT.
- `8` blocky mob types with AI, dropped items with magnetic pickup, particles, 24,000-tick day/night sky dome, clouds, stars, rain/snow, procedural Web Audio SFX, 4-corner AO + BFS light propagation, `IndexedDB` saves, desktop + Android touch controls, and `tests/core.test.mjs`.
