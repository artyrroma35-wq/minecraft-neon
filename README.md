<div align="center">

**English** · [Русский](README.ru.md)

<img src="assets/logo.webp" alt="Minecraft Neon Edition 0.3.5 pre-release" width="460" />

# Minecraft Neon Edition 0.3.5 pre-release — Living World & EGM Hardening

**Zero-build 3D WebGL2 voxel engine & survival sandbox powered by Three.js, greedy Web Worker meshing, 3 dimensions, P2P multiplayer, and dual-cache PWA.**

[![CI](https://github.com/artyrroma35-wq/minecraft-neon/actions/workflows/ci.yml/badge.svg)](https://github.com/artyrroma35-wq/minecraft-neon/actions/workflows/ci.yml)
[![GitHub Pages](https://github.com/artyrroma35-wq/minecraft-neon/actions/workflows/pages/pages-build-deployment/badge.svg)](https://artyrroma35-wq.github.io/minecraft-neon/)
[![Project Hub](https://img.shields.io/badge/Project_Hub-Interactive_Docs-14b8a6?style=flat-square)](https://artyrroma35-wq.github.io/minecraft-neon/docs/)
[![Pre-Release](https://img.shields.io/github/v/release/artyrroma35-wq/minecraft-neon?include_prereleases&style=flat-square&color=00d4ff)](https://github.com/artyrroma35-wq/minecraft-neon/releases)
[![Zero Dependencies](https://img.shields.io/badge/npm_deps-0-2ea043?style=flat-square)](#quick-start)
[![License: MIT](https://img.shields.io/github/license/artyrroma35-wq/minecraft-neon?style=flat-square)](LICENSE)
[![Live Demo](https://img.shields.io/badge/Live_Demo-Firebase_Hosting-ffca28?style=flat-square&logo=firebase&logoColor=000)](https://minecraft-neon-2026.web.app)
[![Engine](https://img.shields.io/badge/Three.js-0.170.0_WebGL2-049ef4?style=flat-square&logo=three.js&logoColor=fff)](#architecture)

[Play Live](https://minecraft-neon-2026.web.app) · [Interactive Project Hub](https://artyrroma35-wq.github.io/minecraft-neon/docs/) · [GitHub Pages Mirror](https://artyrroma35-wq.github.io/minecraft-neon/) · [Roadmap](ROADMAP.md) · [Showcase](#03-pre-release--beta-025-showcase) · [Architecture](#architecture) · [Benchmarks](docs/BENCHMARKS.md) · [Dev Guide](docs/DEVELOPMENT.md)

<br />

<img src="assets/og-cover.jpg" alt="Minecraft Neon Edition Key Art" width="100%" />

</div>

---

## Quick Stats (Verified)

| Metric | Value |
| --- | --- |
| Bundle & runtime | **Zero-build ESM** · `132` deployable files (`3,456.9 KB`) · `0` npm dependencies |
| Codebase | `38` ES modules (`26,353` LOC) — **`27` pure-JS** / **`11` Three.js** (`0` cycles) |
| World & dimensions | `CHUNK_HEIGHT = 128` · `SEA_LEVEL = 58` · `3` dimensions (`overworld`, `nether`, `end`) |
| Content | `175` blocks (excl. `AIR`) · `128` items · `19` biomes · `163` recipes · `17` enchantments |
| Entities & bosses | `15` `.glb` rigs (`226.9 KB`) + `12` procedural mobs + **Warden**, **Wither** & **Ender Dragon** |
| Studio audio (MIT) | `44` MP3 clips (`993.0 KB`) + 14-ray room acoustics & reverb |
| Engine perf (ARM64) | `~4.17 ms/chunk` gen · `~0.78 ms/chunk` light · `~10.26 ms/chunk` greedy mesh · `38 B/vert` |
| Automated checks | `doctor` + `deps` + `stats:check` + `audit` (`38/38` JS · `22/22` core · `8/8` MP · `15/15` models · `0` leaks) |

## 0.3.5 pre-release / Beta 0.2.5 Showcase

| Ancient City & Warden | Overworld Biomes (Cherry Grove & Badlands) |
| :---: | :---: |
| ![Ancient City and Warden](docs/media/ancient-city-warden.webp) | ![Cherry Grove and Badlands](docs/media/overworld-biomes.webp) |
| **Ocean World & Trident** | **5 Nether Biomes & Piglins** |
| ![Ocean World and Trident](docs/media/ocean-world.webp) | ![Nether Biomes and Piglins](docs/media/nether-biomes.webp) |
| **Wither Boss & Beacon Pyramid** | **The End & Ender Dragon** |
| ![Wither Boss and Beacon](docs/media/wither-beacon.webp) | ![Ender Dragon Boss Fight](docs/media/end-dragon.webp) |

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

Pure voxel simulation runs completely free of `three` imports so test suites, benchmarks, and Web Workers execute cleanly without a DOM or GPU. Explore all 38 modules interactively in the **[Project Hub](https://artyrroma35-wq.github.io/minecraft-neon/docs/)** or read [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

![Minecraft Neon Engine Pipeline](docs/assets/engine-pipeline.svg)

## 99% Minecraft Parity Roadmap

![Parity Matrix Progress](docs/assets/parity-matrix.svg)

Full 12-subsystem matrix, `0.3.0 / 0.4.0 / 0.5.0 / 1.0.0` milestones, and open gaps: [`ROADMAP.md`](ROADMAP.md) · [Interactive Roadmap Tab](https://artyrroma35-wq.github.io/minecraft-neon/docs/?tab=roadmap).

## What's New in 0.3.5 pre-release — EGM Hardening & Living World

- **Deep Caves & Deep Dark ([`js/living-world.js`](js/living-world.js), `js/noise.js`, `js/world.js`, `js/structures.js`, `js/boss.js`):** Expanded world height (`128` blocks, `SEA_LEVEL = 58`) with Deepslate stratigraphy (`y <= 23`) and deepslate ores, **Lush Caves** (moss, glow berry vines, axolotls), **Dripstone Caves** (stalactites/stalagmites with `2.0x` fall damage), and **Deep Dark** (Sculk, sensors, shriekers, **Ancient City**, Reinforced Deepslate, Recovery Compass, Echo Shards). Vibrations (dampened by wool/sneaking) summon the **`Warden`** (`500 HP`, Darkness pulse, heartbeat, decoy snowballs, wall-piercing Sonic Boom).
- **True Underwater World (`js/blocks.js`, [`js/mesher-core.js`](js/mesher-core.js), `js/fluids.js`, `js/projectiles.js`):** Waterlogged `Kelp`, `Seagrass`, and coral reefs (zero air-pocket face culling via `WATERLOGGED_LUT`), **Shipwrecks** with Buried Treasure Maps, **Ocean Monuments** with **Guardians** & **Elder Guardians** (`Mining Fatigue` + laser), **Drowned**, **Squids**, **Dolphins** (`Dolphin's Grace`), Water Breathing potions, and throwable **Tridents** (`Impaling`, `Loyalty`, `Riptide`, `Channeling`).
- **5 Nether Biomes & Piglin Bartering (`js/world.js`, `js/sky.js`, `js/structures.js`):** `Nether Wastes`, `Crimson Forest`, `Warped Forest`, `Soul Sand Valley`, and `Basalt Deltas` with biome fog/sky tints, **Bastion Remnants**, `piglin_brute`, and Piglin bartering with gold ingots (gold armor keeps Piglins neutral).
- **4 New Overworld Biomes (`js/noise.js`, `js/world.js`, `js/textures.js`):** `Jungle` (bamboo + **Jungle Temple**), `Savanna` (acacia), `Badlands` (terracotta canyons + red sand), and `Cherry Grove` (blossom-pink untinted cherry leaves, pink petals, falling petal particles).
- **Engine, Audio & HUD ([`sw.js`](sw.js), `js/ui.js`, `js/audio.js`):** `4×4×4` trilinear `fillChunkCaveMask()`, hoisted zero-GC AO scratch arrays, auto-growing lighting queue with `inQueue` dedup, `206/256` atlas slots used, 5 new SFX, `#darkness-overlay`, `.warden-boss` bar, live-coordinate `#compass-bar`, `/livingkit`, expanded `/locate`, `mc-neon-shell-v13`, `mc-neon-media-v3`, and `mc-neon-cdn-v1`.

<details>
<summary><strong>Previous Releases (Beta 0.1–0.2.5 & Alpha 0.0.1–0.0.5)</strong></summary>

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
npm test              # Run core (22), multiplayer (8), and models (15) suites
npm run deps          # Inspect ES module DAG, cycles & 27/11 pure-JS boundary
npm run stats         # Regenerate deterministic docs/project-stats.json
npm run bench:md      # Benchmark CHUNK_HEIGHT=128 gen, lighting & greedy meshing
npm run audit:live    # Verify Firebase Hosting, GitHub Pages & /docs/ Project Hub
npm run manifest      # Print deterministic SHA-256 checksums for deployable files
```

Editor support works without `node_modules` via [`jsconfig.json`](jsconfig.json), [`types/`](types/), and [`minecraft-neon.code-workspace`](minecraft-neon.code-workspace). Full contributor recipes: [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md).

## Documentation Hub

| Document | Contents |
| --- | --- |
| [Interactive Project Hub](https://artyrroma35-wq.github.io/minecraft-neon/docs/) | Searchable 38-module explorer, parity matrix, benchmark charts, lightbox gallery & CLI copy buttons |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | System overview, 38-module table, Worker lifecycle, PWA & IndexedDB |
| [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) | Local workspace setup, IDE config, and recipes to add blocks, biomes, mobs & commands |
| [`docs/COMMANDS.md`](docs/COMMANDS.md) | Desktop & mobile controls, slash commands, `/locate` & `/summon` tables, QA hooks |
| [`docs/BENCHMARKS.md`](docs/BENCHMARKS.md) | Reproducible 0.3 pre-release `CHUNK_HEIGHT = 128` benchmarks & optimization breakdown |
| [`docs/DEPLOY.md`](docs/DEPLOY.md) | Local dev server, Firebase Hosting/RTDB, GitHub Pages, GitHub Actions CI, releases |
| [`ROADMAP.md`](ROADMAP.md) | 12-subsystem 99% parity matrix and `0.3.0 / 0.4.0 / 0.5.0 / 1.0.0` milestones |
| [`CHANGELOG.md`](CHANGELOG.md) | Versioned release history (`Alpha 0.0.1` through `0.3.5 pre-release`) |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Contribution workflow, pure-JS boundary rules, pre-PR checklist |
| [`.github/SUPPORT.md`](.github/SUPPORT.md) | Troubleshooting WebGL2, PWA caches, mobile audio, and multiplayer |
| [`SECURITY.md`](SECURITY.md) | Vulnerability reporting, Firebase RTDB security model, secret scanning |
| [`CITATION.cff`](CITATION.cff) | Machine-readable software citation metadata (CFF 1.2.0) |
| [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) | Contributor Covenant v2.1 |
| [`LICENSE`](LICENSE) | MIT License |

## Credits & Audio Attribution

- **3D Rendering:** [Three.js](https://threejs.org/) `0.170.0` (MIT License) loaded via native ES `importmap`.
- **Procedural Noise:** [simplex-noise](https://www.npmjs.com/package/simplex-noise) `4.0.3` (MIT License).
- **Audio Assets:** `44` MIT-licensed MP3 clips (`993.0 KB`) in `assets/audio/` — see [`assets/audio/LICENSE-MIT.txt`](assets/audio/LICENSE-MIT.txt) for full attribution.
