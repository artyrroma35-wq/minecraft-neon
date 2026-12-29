<div align="center">

**English** · [Русский](README.ru.md)

<img src="assets/logo.webp" alt="Minecraft Neon Edition 1.1.0" width="460" />

# Minecraft Neon Edition 1.1.0.1 — Project On Hiatus (WebGPU Engine 1.1.0)

> [!NOTE]
> **Project Status: On Hiatus (`1.1.0.1`, 2026-12-29).** Active development is paused on top of the verified **`v1.1.0`** WebGPU release. The live web deployment, GitHub Pages mirror, interactive Project Hub, and signed offline Android APK remain online and open under the MIT License. Read the full chronicle in **[`FAREWELL.md`](FAREWELL.md)**.

**Zero-build 3D WebGPU (WebGL2 fallback) voxel engine & survival sandbox powered by Three.js 0.178 TSL, H=256 16×16×16 subchunks, PBR atlas + Bloom, 48 Blender PBR GLB models, 52 Advancements, 3D Voice P2P multiplayer, and dual-cache PWA.**

[![Status: On Hiatus](https://img.shields.io/badge/Status-On_Hiatus_(1.1.0.1)-f59e0b?style=flat-square)](FAREWELL.md)
[![CI](https://github.com/artyrroma35-wq/minecraft-neon/actions/workflows/ci.yml/badge.svg)](https://github.com/artyrroma35-wq/minecraft-neon/actions/workflows/ci.yml)
[![GitHub Pages](https://github.com/artyrroma35-wq/minecraft-neon/actions/workflows/pages.yml/badge.svg)](https://artyrroma35-wq.github.io/minecraft-neon/)
[![Project Hub](https://img.shields.io/badge/Project_Hub-Interactive_Docs-14b8a6?style=flat-square)](https://artyrroma35-wq.github.io/minecraft-neon/docs/)
[![Release](https://img.shields.io/github/v/release/artyrroma35-wq/minecraft-neon?style=flat-square&color=00d4ff)](https://github.com/artyrroma35-wq/minecraft-neon/releases)
[![Zero Dependencies](https://img.shields.io/badge/npm_deps-0-2ea043?style=flat-square)](#quick-start)
[![License: MIT](https://img.shields.io/github/license/artyrroma35-wq/minecraft-neon?style=flat-square)](LICENSE)
[![Live Demo](https://img.shields.io/badge/Live_Demo-Firebase_Hosting-ffca28?style=flat-square&logo=firebase&logoColor=000)](https://minecraft-neon-2026.web.app)
[![Android APK](https://img.shields.io/badge/Android_APK-1.1.0_(4.3_MB)-3ddc84?style=flat-square&logo=android&logoColor=000)](https://github.com/artyrroma35-wq/minecraft-neon/releases/download/v1.1.0/Minecraft-Neon-1.1.0.apk)
[![Engine](https://img.shields.io/badge/Three.js-0.178.0_WebGPU_/_WebGL2-049ef4?style=flat-square&logo=three.js&logoColor=fff)](#architecture)

[Farewell & Chronicle (`1.1.0.1`)](FAREWELL.md) · [Play Live](https://minecraft-neon-2026.web.app) · [Download Android APK](https://github.com/artyrroma35-wq/minecraft-neon/releases/download/v1.1.0/Minecraft-Neon-1.1.0.apk) · [Interactive Project Hub](https://artyrroma35-wq.github.io/minecraft-neon/docs/) · [GitHub Pages Mirror](https://artyrroma35-wq.github.io/minecraft-neon/) · [Roadmap](ROADMAP.md) · [Showcase](#10-flagship-showcase) · [Architecture](#architecture) · [Benchmarks](docs/BENCHMARKS.md) · [Dev Guide](docs/DEVELOPMENT.md)

<br />

<img src="assets/og-cover.jpg" alt="Minecraft Neon Edition Key Art" width="100%" />

</div>

---

## Quick Stats (Verified)

| Metric | Value |
| --- | --- |
| Bundle & runtime | **Zero-build ESM** · `180` deployable files (`4,563.9 KB`) · `0` npm dependencies |
| Codebase | `48` ES modules (`34,302` LOC) — **`36` pure-JS** / **`12` Three.js** (`0` cycles) |
| Textures & PBR | `291/1024`-slot `32×32` (`512×512`) Minecraft `1.21.5+` atlas (`albedo` + opaque `normal` + `height` + `pbr`) + TSL height micro-shadows |
| World & dimensions | `CHUNK_HEIGHT = 256` · `SEA_LEVEL = 96` · `16×16×16` subchunks · `Uint16Array` blocks · `3` dimensions (`overworld`, `nether`, `end`) |
| Content | `236` blocks (excl. `AIR`) · `175` items · `21` biomes · `216` recipes · `17` enchantments · `52` Advancements |
| Entities & bosses | **`48` Blender 5.2.5 LTS PBR `.glb` rigs (`917.6 KB`)** — `44` mob specs (`0` procedural stubs) + `player` + **Warden**, **Wither** & **Ender Dragon** |
| Studio audio (MIT) | `44` MP3 clips (`993.0 KB`) + 3D HRTF `PannerNode` + 16-instrument Note Block + 6 music discs |
| Engine perf (ARM64) | `~9.1 ms/chunk` H=256 off-thread gen · `~1.19 ms/chunk` light · `~3.54 ms` incremental `16³` subchunk remesh · `38 B/vert` |
| Automated checks | `doctor` + `deps` + `stats:check` + `audit` (`95/95` unit & asset tests: `29` core · `9` MP · `48` GLBs · `9` textures/shaders · `0` leaks) |

## 1.0 Flagship Showcase

| 16-Chunk Real Voxel Horizon (Zero LOD, Vibrant Visuals 2.0) | 12 New v1.0 Blender 5.2.5 Vulkan Cycles PBR Mobs (`48` Total) |
| :---: | :---: |
| ![v1.0 16-Chunk Real Voxel Horizon](docs/media/v10-vibrant-16chunks.webp) | ![v1.0 12 New Blender Cycles PBR Mobs](docs/media/v10-12mobs-cycles-ultra.webp) |
| **F5 Third-Person Camera (`player.glb`)** | **Tricky Trials, Copper Age & Redstone+** |
| ![v1.0 F5 Third-Person Camera](docs/media/v10-f5-thirdperson.webp) | ![v0.5 Tricky Trials & Copper Age Showcase](docs/media/v05-tricky-trials.webp) |
| **Overworld Blender PBR GLB Mobs** | **Nether, Ocean & Warden Boss GLB Lineup** |
| ![Overworld Blender GLB Mobs](docs/media/mobs-overworld-30.webp) | ![Nether, Ocean & Warden Blender GLB](docs/media/mobs-nether-bosses-30.webp) |

<details>
<summary><strong>Beta 0.1 Art Gallery & Articulated GLB Mob Lineup</strong></summary>

| Feature Scene | Preview |
| --- | --- |
| Amethyst Geode & RGB Light | ![Amethyst Geode](assets/gallery/amethyst_geode.webp) |
| Snell's Window & Water Optics | ![Underwater Optics](assets/gallery/underwater_optics.webp) |
| Pale Garden Twilight | ![Pale Garden](assets/gallery/pale_garden.webp) |
| Co-op P2P Multiplayer | ![Co-op Multiplayer](assets/gallery/multiplayer_coop.webp) |

| Enderman | Iron Golem | Slime | Villager | Wolf & Fox |
| :---: | :---: | :---: | :---: | :---: |
| ![Enderman](assets/gallery/enderman.webp) | ![Iron Golem](assets/gallery/iron_golem.webp) | ![Slime](assets/gallery/slime.webp) | ![Villager](assets/gallery/villager.webp) | ![Wolf and Fox](assets/gallery/wolf_fox.webp) |

</details>

## Architecture

Pure voxel simulation runs completely free of `three` imports so test suites, benchmarks, and Web Workers (`mesh-worker.js` + `world-worker.js`) execute cleanly without a DOM or GPU. Explore all 48 modules interactively in the **[Project Hub](https://artyrroma35-wq.github.io/minecraft-neon/docs/)** or read [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

![Minecraft Neon Engine Pipeline](docs/assets/engine-pipeline.svg)

## 99% Minecraft Parity Roadmap

![Parity Matrix Progress](docs/assets/parity-matrix.svg)

Full 12-subsystem matrix, `0.3.0 / 0.4.0 / 0.5.0 / 1.0.0` milestones, and open gaps: [`ROADMAP.md`](ROADMAP.md) · [Interactive Roadmap Tab](https://artyrroma35-wq.github.io/minecraft-neon/docs/?tab=roadmap).

## What's New in 1.1.0 — Full WebGPU Engine + WebGL2 Fallback & `px()` Startup Crash Fix

- **Full Migration to `THREE.WebGPURenderer` (`three@0.178.0`) + TSL (`three/tsl`):** All 4 custom GLSL shaders ported cleanly to unified **Three.js Shading Language (TSL)** Node Materials — compiling natively to **WGSL on WebGPU** (Vulkan/Metal/D3D12) AND automatically falling back to **WebGL2 (GLSL 3.00)** when WebGPU is unavailable or forced via `?renderer=webgl2` / Settings (`Renderer: Auto | WebGL2`):
  - `js/mesher.js`: PBR atlas, grass-side tint overlay, alpha `Discard()`, wind sway & water waves, macro noise, height micro-shadow relief, RGB colored light + held-torch dynamic light, underwater caustics, SSS/specular/emissive, Water Fresnel/Beer-Lambert/foam, animated lava, flickering torches, horizon fog + sun haze, ACES tone map.
  - `js/sky.js`: Sky gradient, Mie sun glow, Aurora Borealis curtains, lightning flash, Snell's window underwater, ACES tone map.
  - `js/distant-horizons.js`: TSL LOD horizon shell with sun/ambient/fog/ACES.
  - `js/postfx.js`: `THREE.PostProcessing` + `BloomNode` (linear threshold `0.86` so desert sand never blows out), vignette, underwater tint, darkness, low-HP pulse, and spyglass mask.
- **Fixed `1.0.3` Startup Crash (`js/textures.js:2417`):** Replaced undefined `px(...)` calls in `FLINT_AND_STEEL` with `set(...)` (regression check added as test #8 in `tests/textures.test.mjs`).
- **Honest Tradeoff / Scope Note:** On the unified TSL `WebGPURenderer` pipeline, raw WebGL2 `scene.overrideMaterial` shadow cascades and custom GLSL 12-tap god-rays/SSAO passes are replaced by height-map micro-shadows + smooth vertex AO + cool shadow hemisphere + native TSL `BloomNode`, ensuring identical zero-crash rendering on both WGSL WebGPU and WebGL2 fallback.

## What's New in 1.0.3 — Real-Device Recording Bugfix Pass (10 Fixes)

- **Fixed Advancements wipe on portal travel (`js/main.js`):** Removed erroneous `this.advancements?.importState([])` from `switchDimension()`, keeping all 52 advancements intact when entering/leaving the Nether & End; added toast queue + per-ID dedup set (`js/ui.js`).
- **Fixed Nether worldgen & Fortress (`js/world.js`, `js/structures.js`):** Removed stray `1×1` floor-to-ceiling black `BASALT` pillars outside `BASALT_DELTAS` (and magma stripes on pillars); replaced `OAK_FENCE` in Nether Fortresses with crenellated `NETHER_BRICKS` parapets and added a 2nd Blaze spawn near the Blaze Spawner.
- **Fixed Sand blowout & Black crack blobs (`js/textures.js`, `js/postfx.js`, `js/main.js`):** Raised Bloom `uThreshold` (`0.78 -> 0.94`) & tuned `uBloomStrength` (`0.34 -> 0.22`) plus warmer Sand/Sandstone albedo so deserts never clip to blinding white; replaced blobby black dots in `crackTextures` with crisp radial Minecraft fractures; fixed dashed selection outline (`1.0085`, `renderOrder: 2`).
- **Redesigned Flint & Steel & brightened 1st-person hand (`js/textures.js`, `js/main.js`):** Replaced two flat rectangles with a crisp 16×16 faceted flint + C-curved silver striker + spark glint; raised `handGroup` (`y: -0.29`) and brightened `handAmbient` (`1.32`).
- **Fixed Landscape phone modals, Toast overlap & RU/EN UI (`css/style.css`, `js/i18n.js`, `index.html`, `js/postfx.js`):** Moved `#adv-toast` to top-center safe zone below top buttons; added `@media (max-height: 520px)` compact modal/slot layout so `Game Menu`, `Settings`, `Chest`, `Inventory`, and `Map` never clip; renamed `Ultra Iris` -> `Ultra`; localized 20+ remaining modal/settings/map labels.
- **Updated Standalone Offline Android APK (`Minecraft-Neon-1.0.3.apk`).** [Download APK](https://github.com/artyrroma35-wq/minecraft-neon/releases/download/v1.0.3/Minecraft-Neon-1.0.3.apk) · [SHA-256](https://github.com/artyrroma35-wq/minecraft-neon/releases/download/v1.0.3/Minecraft-Neon-1.0.3.apk.sha256).

## What's New in 1.0.2 — Cleanup, Context Restore & Migration Password Hygiene

- **Replaced dead `this.drops?.cubeMatCache` (`js/main.js`, `js/textures.js`):** Exported `atlas.markCubeMaterialsDirty()` from `createTextureAtlas()` so `webglcontextrestored` refreshes cached block cube materials directly instead of referencing a nonexistent property on `DropManager`.
- **Removed duplicate `passHash` send on Host Migration (`js/net.js`):** Deleted `_lastJoinPassHash` storage and stopped re-transmitting `passHash` in `migrated: true` `hello` packets (peers already present in the room roster bypass password re-check during migration).
- **Updated gallery caption (`index.html`):** Fixed leftover `0.5.2 pre-release` caption to `1.0.2 — Vibrant Visuals 2.0 & Living World Key Art`.
- **Strict Firebase RTDB Auth LIVE (`firebase.json` -> `database.rules.strict-auth.json`):** Anonymous Auth is enabled on `minecraft-neon-2026` and strict `auth.uid`-bound rules are deployed and verified **14/14 PASS** against live RTDB (`HTTP 401` on unauth read, spoofed `from`, foreign `relay` read, foreign `meta` write/delete, and foreign `state` write; `HTTP 200` on valid ops and child-before-meta teardown).
- **Standalone Offline Android APK (`Minecraft-Neon-1.0.2.apk`, `4.0 MB`, v2+v3 signed):** Native `com.minecraftneon.app` (`minSdk 26` / `targetSdk 35`) bundling `three@0.170.0`, `GLTFLoader`, and `simplex-noise@4.0.3` for zero-network launch via `shouldInterceptRequest` (`https://localhost/`), adaptive launcher icon, branded splash screen (`359 ms` cold start on vivo I2508 / Android 17), edge-to-edge immersive fullscreen, persistent `IndexedDB`, `MediaStore` `.mcneon`/PNG export, native file picker, haptics, share sheet, predictive back, runtime mic permission for 3D Voice Chat, and working Survival/Creative app shortcuts. [Download APK](https://github.com/artyrroma35-wq/minecraft-neon/releases/download/v1.0.2/Minecraft-Neon-1.0.2.apk) · [SHA-256](https://github.com/artyrroma35-wq/minecraft-neon/releases/download/v1.0.2/Minecraft-Neon-1.0.2.apk.sha256).

## What's New in 1.0.1 — Audit Hotfix & Persistence Hardening

- **Critical Save Migration Fix (`js/storage.js`):** Fixed `migrateWorldSave()` to migrate real `0.5.2` runtime layout (`player.pos.y`, `spawnPoint.y`, `worldData.dimensions.overworld`, flat v3 `worldData`, `worldData.current`, and `trialSpawners`), await backup creation **before** overwriting the world, and auto-repair worlds prematurely stamped `schemaVersion=2` in `1.0.0` when `backup_<id>_v05` exists (guarded by `migrationApplied: true`).
- **Advancements Persistence & Real Triggers (`js/main.js`, `js/ui.js`, `js/advancements.js`):** Wired `advancements.exportState()`/`importState()` into world saves (and cleared on world switch), and connected **`49` direct gameplay triggers** (`51/52` reachable incl. auto-unlocked `adv_root`/`husb_root`; `husb_crafter` awaits Crafter UI wiring).
- **Trial Spawner Cooldown Persistence (`js/trails-trials.js`, `js/main.js`, `js/storage.js`):** Added `TrialSpawnerManager.exportState()`/`importState()` (saved/loaded with worlds & offset `+38` during migration) so cooldowns survive reloads.
- **`.mcneon` `seed=0` Fix & Strict-Auth Teardown Order (`js/storage.js`, `js/net.js`):** Fixed falsy `!world.seed` check rejecting numeric `seed=0`, and ordered host `leave()` cleanup to delete child nodes before `meta` so `database.rules.strict-auth.json` never denies host cleanup.

<details>
<summary><strong>1.0.0 — Flagship Full Release</strong></summary>

- **Engine 2.0 (`CHUNK_HEIGHT = 256`, `16`-Chunk Real Horizon Without LOD, `Uint16`, `16³` Subchunks, `32×32` PBR Atlas):** Doubled vertical world height (`SEA_LEVEL = 96`), migrated chunks to `Uint16Array` (`236` blocks, `175` items, `216` recipes, `21` biomes incl. **Mangrove Swamp** & **Ice Spikes**), default **`16`-chunk real circular render distance (slider `4–20`, Distant Horizons LOD OFF by default)** powered by up to `4` zero-copy `world-worker.js` + `4` `mesh-worker.js` threads (`simplex-noise@4.0.3` parity), single-pass neighbor meshing gate, deduped frame-paced GPU upload queue, `O(1)` distance-culled shadow passes, `matrixAutoUpdate = false`, `16×16×16` subchunk remeshing (`3.54 ms`), `32×32` (`512×512`, `291/1024`) PBR atlas, auto-migration of `v0.5.x` saves (`Y + 38` + backup), and gzip `.mcneon` export/import.
- **Vibrant Visuals 2.0 (`v1.0 WebGL2 historical` — `js/postfx.js`, `js/mesher.js`, `js/sky.js`):** 2-Cascade Shadow Maps (CSM), WebGL2 Depth SSAO, half-res Kawase Selective Emissive Bloom, Volumetric God Rays, 4-step Parallax Occlusion Mapping (POM) — migrated in `1.1.0` to unified WebGPU/TSL height micro-shadows + `BloomNode` (`Water Vibrant 2.0`, **Aurora Borealis**, 3D Lightning, **F5 3rd-person camera** `player.glb`, `F2` Photo Mode, 4 presets, and Adaptive DPR remain active).
- **48 Blender 5.2.5 LTS PBR `.glb` Models & Living World 1.21.5+:** Added `12` new Vulkan Cycles + OIDN 2.5.1 audited models (`witch`, `ravager`, `strider`, `hoglin`, `cat`, `cave_spider`, `turtle`, `pufferfish`, `wandering_trader`, `llama`, `phantom`, `allay` -> `48/48 PASS`, `0` procedural stubs), 6-profession 5-tier Villagers, 5-wave Raids, Fishing, Signs + Glow Ink, Item Frames, Armor Stands, Books/Lecterns, Jukebox (6 discs), Note Blocks (16 instruments), Conduit, Respawn Anchor, Redstone Crafter, Mineshafts, Igloos, Swamp Huts, Amethyst Geodes, **52 Advancements**, and Creative **WorldEdit** (`//pos1..//undo`).
- **Mobile UX 2.0, RU/EN i18n, Skin Studio & Multiplayer 2.0:** Safe-zone touch HUD (zero chat/joystick overlap, scale/opacity/left-handed settings), RU/EN localization (`js/i18n.js`), `Skin Studio` (`js/skin-studio.js`), Protocol `v2`, **Automatic Host Migration**, opt-in **WebRTC 3D Proximity Voice Chat** (`PannerNode`), `?join=CODE` + built-in scannable QR code modal, Firebase Anonymous Auth (with safe compat fallback + `database.rules.strict-auth.json`), and isolated GitHub Pages CI (`.github/workflows/pages.yml`).

<details>
<summary><strong>Previous Releases (0.5.2 pre-release through Alpha 0.0.1)</strong></summary>

- **0.5.2 pre-release (`8348b29`):** Real Hopper item transfer, Copper natural random-tick oxidation, mountable steerable Horses, Trial Spawner full wave lifecycle, Creaking Heart invulnerability link, full `webglcontextrestored` GPU reload, CSP headers, salted FIPS 180-4 SHA-256 fallback.
- **0.5 pre-release (`5901865`):** Tricky Trials, Copper Age, Redstone+, 3-Wave Raids, Armor Trims, Wind Charge & `36` Blender PBR GLBs.

- **0.3.5 pre-release — EGM Hardening (`54d1839`):** Closed 34-subagent EGM audit findings across entities, physics substepping, GPU disposals, RTDB rules, relay batching, XSS escaping, `mc-neon-cdn-v1` offline cache, and Node `20`/`22` CI matrix.
- **0.3 pre-release — Living World 1.18–1.21 (`ce5120d`):** `CHUNK_HEIGHT = 128`, Deepslate, Lush/Dripstone Caves, Deep Dark & **Warden**, waterlogged Kelp/Seagrass/Coral, Ocean Monument, **Trident**, 5 Nether biomes & Piglin bartering, Jungle/Savanna/Badlands/Cherry Grove.

- **Beta 0.2.5 — Endgame & Vertical Progression ([`js/endgame.js`](js/endgame.js)):** Dedicated `#offhand-slot` and 3D left-hand dual-wielding, Netherite + Smithing Table, Outer End Cities + End Ship + Shulker Boxes + Elytra flight with firework boosts, **Wither** boss (`300 HP`), and **Beacon** pyramids (1–4 tiers).
- **Beta 0.2.1 — Performance Engine ([`js/mesher-core.js`](js/mesher-core.js), [`js/mesh-worker.js`](js/mesh-worker.js)):** Lossless 2D greedy meshing (`38 B/vert`), up to 2 zero-copy Web Workers, `Uint8Array(256)` LUTs, 16,384-slot noise cache, packed `Int32` BFS lighting, `InstancedMesh` clouds (`42 -> 1`) and particles (`240 -> 1`).
- **Beta 0.2.0 — The Complete Sandbox Update:** 3 dimensions, smooth vertex sky/block/RGB lighting, flowing fluids, redstone & pistons, Enchanting/Anvil/Brewing, projectiles, boats/minecarts, farming, structures, and **Ender Dragon**.
- **Beta 0.1.0–0.1.1 — Overworld Evolved & Art Pass:** RGB light, Beer-Lambert water optics, Schlick Fresnel, Snell's Window (`48.6°`), Distant Horizons LOD, `15` `.glb` rigs, `44` MIT sounds + 14-ray reverb, World Map, Builder tools, dual-cache PWA, bespoke branding & 9-card gallery.
- **Alpha 0.0.5 — Fixes & Audit (`aa52f3b`, `343cc4d`):** Fixed sheer biome cliffs, stone/sand/ore tiling, mobile chat-over-joystick overlap, added `tools/audit.mjs` and `archives-vault/` isolation.
- **Alpha 0.0.4 — Articulated GLB Rigs (`9e10233`):** Replaced blocky mobs & player model with `9` binary `.glb` rigs via `tools/generate_mob_glbs.py`, `js/mob-assets.js`, and `tests/models.test.mjs`.
- **Alpha 0.0.3 — PBR Textures & Visual Overhaul (`d02f158`):** Procedural PBR normal/roughness shader, upgraded textures, sky dome, water, 3D held items, and mob skins.
- **Alpha 0.0.2 — Dual-Transport Multiplayer (`aede1c8`):** WebRTC P2P DataChannels + Firebase RTDB fallback, `database.rules.json`, public room browser, 6-char codes, passwords, shared world state, and `tests/multiplayer.test.mjs`.
- **Alpha 0.0.1 — Initial WebGL2 Sandbox (`5e7ecf4`):** `16×96×16` chunks, `SEA_LEVEL = 34`, `9` biomes, `54` blocks, `4` tool tiers, `45+` recipes, Furnace, Chests, TNT, `8` blocky mobs, 4-corner AO + BFS light, `IndexedDB` saves, and Android touch controls.

See the complete history in [`CHANGELOG.md`](CHANGELOG.md).

</details>

## Quick Start

Requires **Node.js `>= 20.0.0`** — no `npm install` needed.

```bash
npm run mc -- status  # Compact engineering dashboard (git, modules, deploy size)
npm run dev           # Serve Game (http://127.0.0.1:8080/) & Project Hub (/docs/)
npm run verify        # Run doctor + deps + stats:check + audit
npm test              # Run core (29), multiplayer (9), models (48), and textures (9) suites (95 total)
npm run deps          # Inspect ES module DAG, cycles & 36/12 pure-JS boundary
npm run stats         # Regenerate deterministic docs/project-stats.json
npm run bench:md      # Benchmark CHUNK_HEIGHT=256 gen, lighting & greedy meshing
npm run audit:live    # Verify Firebase Hosting, GitHub Pages & /docs/ Project Hub
npm run manifest      # Print deterministic SHA-256 checksums for deployable files
```

Editor support works without `node_modules` via [`jsconfig.json`](jsconfig.json), [`types/`](types/), and [`minecraft-neon.code-workspace`](minecraft-neon.code-workspace). Full contributor recipes: [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md).

## Documentation Hub

| Document | Contents |
| --- | --- |
| [`FAREWELL.md`](FAREWELL.md) | `1.1.0.1` Project Hiatus notice, full `Alpha 0.0.1 -> 1.1.0` chronicle & final verified snapshot |
| [Interactive Project Hub](https://artyrroma35-wq.github.io/minecraft-neon/docs/) | Searchable 48-module explorer, parity matrix, benchmark charts, lightbox gallery & CLI copy buttons |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | System overview, 48-module architecture, WebGPU/WebGL2 pipeline, Workers, PWA & IndexedDB |
| [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) | Local workspace setup, IDE config, and recipes to add blocks, biomes, mobs & commands |
| [`docs/COMMANDS.md`](docs/COMMANDS.md) | Desktop & mobile controls, slash commands, `/locate` & `/summon` tables, QA hooks |
| [`docs/BENCHMARKS.md`](docs/BENCHMARKS.md) | Reproducible 0.3 pre-release `CHUNK_HEIGHT = 128` benchmarks & optimization breakdown |
| [`docs/DEPLOY.md`](docs/DEPLOY.md) | Local dev server, Firebase Hosting/RTDB, GitHub Pages, GitHub Actions CI, releases |
| [`ROADMAP.md`](ROADMAP.md) | 12-subsystem 99% parity matrix and `0.3.0 / 0.4.0 / 0.5.0 / 1.0.0` milestones |
| [`CHANGELOG.md`](CHANGELOG.md) | Versioned release history (`Alpha 0.0.1` through `1.1.0.1`) |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Contribution workflow, pure-JS boundary rules, pre-PR checklist |
| [`.github/SUPPORT.md`](.github/SUPPORT.md) | Troubleshooting WebGL2, PWA caches, mobile audio, and multiplayer |
| [`SECURITY.md`](SECURITY.md) | Vulnerability reporting, Firebase RTDB security model, secret scanning |
| [`CITATION.cff`](CITATION.cff) | Machine-readable software citation metadata (CFF 1.2.0) |
| [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) | Contributor Covenant v2.1 |
| [`LICENSE`](LICENSE) | MIT License |

## Credits & Audio Attribution

- **3D Rendering:** [Three.js](https://threejs.org/) `0.178.0` WebGPU/TSL + WebGL2 fallback (MIT License) loaded via native ES `importmap`.
- **Procedural Noise:** [simplex-noise](https://www.npmjs.com/package/simplex-noise) `4.0.3` (MIT License).
- **Audio Assets:** `44` MIT-licensed MP3 clips (`993.0 KB`) in `assets/audio/` — see [`assets/audio/LICENSE-MIT.txt`](assets/audio/LICENSE-MIT.txt) for full attribution.
