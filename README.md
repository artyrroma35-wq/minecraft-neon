# Minecraft Neon Edition 1.1.0

[Русский](README.ru.md) | [Play in Browser](https://minecraft-neon-2026.web.app) | [Android APK](https://github.com/artyrroma35-wq/minecraft-neon/releases/download/v1.1.0/Minecraft-Neon-1.1.0.apk) | [Technical Docs](https://artyrroma35-wq.github.io/minecraft-neon/docs/)

[![CI](https://github.com/artyrroma35-wq/minecraft-neon/actions/workflows/ci.yml/badge.svg)](https://github.com/artyrroma35-wq/minecraft-neon/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/artyrroma35-wq/minecraft-neon?style=flat-square)](https://github.com/artyrroma35-wq/minecraft-neon/releases)
[![License: MIT](https://img.shields.io/github/license/artyrroma35-wq/minecraft-neon?style=flat-square)](LICENSE)

A zero-build 3D voxel engine and survival sandbox written in native ES modules on Three.js `0.178.0` (`WebGPURenderer` + TSL shaders with automatic WebGL2 fallback). Runs directly in modern desktop and mobile browsers without a bundler or `npm install`, and ships as a signed offline Android APK.

![Minecraft Neon Edition Twilight Diorama](assets/og-cover.jpg)

## Project Numbers

| Metric | Value |
| --- | --- |
| Runtime & bundle | Native ESM, `0` npm dependencies, `179` runtime files (`4,942.9 KB`) |
| Codebase | `48` modules (`36,168` LOC): `36` pure-JS / `12` Three.js, `0` cycles |
| World & dimensions | `CHUNK_HEIGHT = 256`, `SEA_LEVEL = 96`, `16×16×16` subchunks, `Uint16Array` blocks, `3` dimensions (`overworld`, `nether`, `end`) |
| Textures & PBR | `291/1024`-slot `32×32` (`512×512`) atlas (`albedo`, `normal`, `height`, `pbr`) + TSL height micro-shadows and `BloomNode` |
| Gameplay content | `236` blocks (excl. `AIR`), `199` items (incl. `24` Spawn Eggs), `21` biomes, `216` recipes, `17` enchantments, `52` advancements |
| Models & audio | `48` rigged PBR `.glb` models (`917.6 KB`, `44` mobs + `player` + `Warden`, `Wither`, `Ender Dragon`), `44` MIT audio clips (`993.0 KB`) + mob vocal synth |
| CPU baseline (ARM64) | `~9.1 ms/chunk` H=256 worker gen, `~1.19 ms/chunk` BFS light, `~3.54 ms` incremental `16³` subchunk remesh, `38 B/vert` |
| Verification | `npm run verify`: `doctor` + `deps` + `stats:check` + `audit` (`97/97` tests: `31` core, `9` multiplayer, `48` models, `9` textures/shaders) |

## Screenshots

| 16-Chunk Horizon (`H=256`, Zero LOD) | Rigged PBR Mob Models (`48` GLBs) |
| :---: | :---: |
| ![16-Chunk Voxel Horizon](docs/media/v10-vibrant-16chunks.webp) | ![Rigged PBR Mob Models](docs/media/v10-12mobs-cycles-ultra.webp) |
| **F5 Third-Person Camera (`player.glb`)** | **Tricky Trials, Copper & Redstone** |
| ![F5 Third-Person Camera](docs/media/v10-f5-thirdperson.webp) | ![Tricky Trials and Copper](docs/media/v05-tricky-trials.webp) |
| **Overworld Mobs** | **Nether, Ocean & Warden** |
| ![Overworld Mobs](docs/media/mobs-overworld-30.webp) | ![Nether, Ocean and Warden](docs/media/mobs-nether-bosses-30.webp) |

## Architecture

All voxel simulation, terrain generation, lighting, greedy meshing, and multiplayer protocol code stays free of `three` imports so Node.js tests, benchmarks, and Web Workers (`world-worker.js` + `mesh-worker.js`) run without DOM or GPU dependencies. Browse the full module dependency graph in the [interactive technical reference](https://artyrroma35-wq.github.io/minecraft-neon/docs/) or read [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

![Minecraft Neon Engine Pipeline](docs/assets/engine-pipeline.svg)

## Parity & Roadmap

![Parity Matrix Progress](docs/assets/parity-matrix.svg)

Estimated overall coverage is **~33%** against Vanilla Minecraft Java Edition `1.21.5` (from `55%` on the WebGPU/WebGL2 browser engine down to `20%` on Redstone & Fluids, grounded in verified counts: `236/1,070` blocks, `216/1,400` recipes, `21/64` biomes, `47/85` mob species). See [`ROADMAP.md`](ROADMAP.md) for the full 12-subsystem matrix, open gaps, and `1.2.0` work items.

## Recent Releases

### 1.1.0 — WebGPU / TSL Engine & WebGL2 Fallback

- **Unified Three.js `0.178.0` TSL Renderer:** Ported `mesher.js`, `sky.js`, `distant-horizons.js`, and `postfx.js` to Three.js Shading Language (TSL) node materials compiling to WGSL on WebGPU with automatic WebGL2 fallback (and `?renderer=webgl2` / Options override).
- **Post-Processing & Lighting:** Linear-space PBR shading (no double sRGB decode/encode), height-map micro-shadows, smooth vertex AO, RGB block light, held-torch light, underwater caustics, water Fresnel/Beer-Lambert/foam, Aurora Borealis, and `THREE.PostProcessing` + `BloomNode` (`threshold: 0.86` so desert sand never clips).
- **Startup Crash Fix (`js/textures.js`):** Fixed an undefined `px()` call in `ITEM.FLINT_AND_STEEL` that broke `createTextureAtlas()` in `1.0.3`, and added regression tests in `tests/textures.test.mjs`.
- **Android APK (`4.6 MB`):** Updated signed offline APK bundling `three@0.178.0` WebGPU/TSL and `simplex-noise@4.0.3`.

### 1.0.0–1.0.3 — H=256 Worlds, 48 PBR Models & Strict RTDB Auth

- **World & Meshing:** `CHUNK_HEIGHT = 256` (`SEA_LEVEL = 96`), `Uint16Array` chunks, `16×16×16` incremental subchunk remeshing (`~3.54 ms`), `4+4` zero-copy workers, `16`-chunk circular render distance, v0.5 save auto-migration (`Y + 38` + backup), and gzip `.mcneon` export/import.
- **Content & Mobs:** `48` rigged `.glb` models (`0` procedural stubs), `21` biomes, `236` blocks, `175` items, `216` recipes, `52` advancements, 6-profession Villagers, 5-wave Raids, Fishing, Signs, Item Frames, Armor Stands, Jukebox, Note Blocks, Conduit, Respawn Anchor, Crafter, and Creative WorldEdit (`//pos1..//undo`).
- **Multiplayer & Security:** Protocol `v2`, WebRTC P2P + Firebase RTDB relay, automatic host migration, opt-in 3D Proximity Voice (`PannerNode`), `?join=CODE` + QR invite modal, and strict `auth.uid`-bound Firebase RTDB rules (`database.rules.strict-auth.json`).

<details>
<summary>Earlier history (0.5.2 pre-release through Alpha 0.0.1)</summary>

- **0.5.0–0.5.2 pre-release:** Tricky Trials (`Trial Spawner`, `Vault`, `Wind Charge`, `Breeze`), Copper 4-stage oxidation ticks, Hoppers, mountable Horses, Creaking Heart, Armor Trims, `36` PBR GLB models, and full `webglcontextrestored` reload.
- **0.3.0–0.4.5 pre-release:** `CHUNK_HEIGHT = 128`, Deep Dark & Warden, Oceans & Trident, 5 Nether biomes, 30 Blender PBR GLB models, `1.21.5+` PBR texture atlas, and full engine/security hardening pass.
- **Beta 0.1.0–0.2.5:** Nether & End dimensions, Ender Dragon, Wither, Beacons, Netherite, Elytra, Offhand, 2D greedy meshing (`38 B/vert`), Web Workers, RGB light, water optics, World Map, and dual-cache PWA.
- **Alpha 0.0.1–0.0.5:** Initial WebGL2 sandbox, WebRTC P2P + RTDB multiplayer, procedural PBR textures, and first articulated `.glb` rigs.

Full version history is in [`CHANGELOG.md`](CHANGELOG.md).

</details>

## Quick Start

Requires **Node.js `>= 20.0.0`** (no `npm install` needed):

```bash
npm run dev           # Serve game (http://127.0.0.1:8080/) and docs (/docs/)
npm run verify        # Run doctor + deps + stats:check + audit
npm test              # Run all 97 unit and asset tests
npm run deps          # Check ES module DAG, cycles, and 36/12 boundary
npm run stats         # Regenerate docs/project-stats.json
npm run bench:md      # Run CHUNK_HEIGHT=256 CPU and meshing benchmark
npm run mc -- status  # Repo, git, module count, and deploy footprint summary
npm run audit:live    # Verify live Firebase Hosting and GitHub Pages endpoints
```

Editor type checking works without `node_modules` via [`jsconfig.json`](jsconfig.json) and [`types/`](types/).

## Documentation

| Document | Contents |
| --- | --- |
| [Technical Reference (`docs/`)](https://artyrroma35-wq.github.io/minecraft-neon/docs/) | Searchable 48-module explorer, parity table, benchmarks, asset inventory, and CLI reference |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | 48-module inventory, WebGPU/WebGL2 pipeline, Workers, PWA caching, and IndexedDB layout |
| [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) | Workspace setup and step-by-step recipes for adding blocks, biomes, mobs, and commands |
| [`docs/COMMANDS.md`](docs/COMMANDS.md) | Controls, slash commands, `/locate` & `/summon` tables, and `window.__MC_GAME__` hooks |
| [`docs/BENCHMARKS.md`](docs/BENCHMARKS.md) | Reproducible `CHUNK_HEIGHT = 256` benchmarks and optimization notes |
| [`docs/DEPLOY.md`](docs/DEPLOY.md) | Local server, Firebase Hosting/RTDB, GitHub Pages, and CI workflows |
| [`docs/DESIGN.md`](docs/DESIGN.md) | UI tokens, typography, elevation, and motion conventions |
| [`ROADMAP.md`](ROADMAP.md) | 12-subsystem parity matrix and `1.2.0` roadmap |
| [`CHANGELOG.md`](CHANGELOG.md) | Complete release history (`0.0.1` through `1.1.0`) |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Architecture boundaries, formatting, and pre-PR checks |
| [`SECURITY.md`](SECURITY.md) | Vulnerability reporting and Firebase RTDB security model |
| [`LICENSE`](LICENSE) | MIT License |

## Third-Party Libraries & Assets

- [Three.js](https://threejs.org/) `0.178.0` (MIT) — WebGPU/TSL and WebGL2 rendering via browser `importmap`.
- [simplex-noise](https://www.npmjs.com/package/simplex-noise) `4.0.3` (MIT) — seeded procedural noise.
- Audio: `44` MIT-licensed MP3 clips in `assets/audio/` (see [`assets/audio/LICENSE-MIT.txt`](assets/audio/LICENSE-MIT.txt)).
