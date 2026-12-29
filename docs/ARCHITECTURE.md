# Architecture Overview

Minecraft Neon Edition uses a **zero-build ES module architecture**: browsers load native ESM scripts directly with an `importmap` pinned to CDN packages (`three@0.178.0` WebGPU/TSL with WebGL2 fallback, `simplex-noise@4.0.3`, plus Firebase Web SDK `11.1.0`), while all voxel simulation, world generation, lighting, greedy meshing, and protocol logic live in **pure JavaScript modules** with zero `three` imports.

> [!NOTE]
> **Project Status (`1.1.0.1`):** Active development is paused on top of **`v1.1.0`**. See [`../FAREWELL.md`](../FAREWELL.md).

## System Dataflow

```mermaid
flowchart LR
  subgraph Shell["Client Shell & PWA"]
    HTML["index.html + css/style.css"]
    SW["sw.js (mc-neon-shell-v31 / media-v12 / cdn-v1)"]
    IDB["IndexedDB (MinecraftNeonDB)"]
  end

  subgraph Core["Engine Core (Main Thread)"]
    MAIN["js/main.js"]
    UI["js/ui.js + js/controls.js"]
    THREE_R["Three.js 0.178 WebGPURenderer (WebGL2 fallback)"]
    MESH_M["js/mesher.js + js/sky.js + js/distant-horizons.js"]
    ENT["js/entities.js + js/boss.js + js/mob-assets.js"]
  end

  subgraph Pure["Pure-JS Voxel Pipeline (Zero Three.js)"]
    DATA["constants.js + blocks.js + crafting.js + enchanting.js"]
    GEN["noise.js + world.js + structures.js + dimensions.js"]
    SIM["lighting.js + fluids.js + redstone.js + living-world.js + endgame.js"]
    CORE_M["mesher-core.js"]
  end

  subgraph Workers["Off-Thread Worker Pool (up to 2)"]
    WRK["js/mesh-worker.js"]
  end

  subgraph Net["P2P Multiplayer"]
    PROTO["js/net-protocol.js"]
    NET["js/net.js (WebRTC DataChannels + Firebase RTDB)"]
    REM["js/remote-players.js"]
  end

  HTML --> MAIN
  SW -.caches.-> HTML
  MAIN --> UI
  MAIN <--> IDB
  MAIN --> GEN
  GEN --> SIM
  SIM --> CORE_M
  CORE_M -->|"mesh {vol, version, epoch, smoothAO}"| WRK
  WRK -->|"Zero-copy Float32/Uint8/Uint32"| MESH_M
  MESH_M --> THREE_R
  ENT --> THREE_R
  MAIN <--> NET
  NET --> PROTO
  NET --> REM
  REM --> THREE_R
```

## Module Boundary Rule

Of the **48 ES modules** in `js/`:
- **36 pure-JS modules** have zero `from 'three'` imports (`24` core modules are strictly gated by `npm run doctor` and `npm run audit`, and all `36` + zero cycles are enforced by `npm run deps`).
- **12 Three.js modules** handle `WebGPURenderer` (with WebGL2 fallback) TSL node materials, `THREE.PostProcessing` + `BloomNode` (`postfx.js`), skies, articulated `.glb` rigs, particles, projectiles, and remote avatars.

Interactive explorer: [Project Hub — Architecture Tab](https://artyrroma35-wq.github.io/minecraft-neon/docs/?tab=architecture). Vector pipeline diagram: [`assets/engine-pipeline.svg`](assets/engine-pipeline.svg).

This separation guarantees that `tests/*.test.mjs`, `tools/bench.mjs`, `js/mesh-worker.js`, and `js/world-worker.js` execute cleanly without DOM or GPU dependencies.

## Complete 38-Module Inventory

### Pure-JS Core & Simulation (Enforced Gate: 16 modules)

| Module | Lines | Responsibility |
| --- | ---: | --- |
| `js/constants.js` | 488 | `CHUNK_HEIGHT` (`128`), `SEA_LEVEL` (`58`), `BLOCK`, `ITEM`, `BIOME`, `DIMENSION`, `STATUS_EFFECT`, color tables |
| `js/blocks.js` | 1,359 | Block/item definitions, `Uint8Array(256)` LUTs (`WATERLOGGED_LUT`, `IS_LEAF_LUT`, `LIGHT_LUT`, `TRANSPARENT_LUT`), smelting/fuel |
| `js/noise.js` | 400 | Seeded Simplex/fallback noise, `sampleColumn` 16,384-slot cache, `4×4×4` `fillChunkCaveMask()`, cave & Nether biome queries |
| `js/world.js` | 1,738 | Chunk storage (`packChunkKey`), Overworld/Nether/End terrain gen, Deepslate, caves, trees, coral/kelp, sponge, save snapshots |
| `js/lighting.js` | 338 | Packed 1-`Int32` BFS skylight/blocklight/RGB light (`Q_CAP = 98304`), neighbor border seeding & relight |
| `js/mesher-core.js` | 1,311 | Zero-GC padded `18×H×18` scratch volume, Pass A custom models, Pass B lossless 2D greedy meshing (`38 B/vert`) |
| `js/living-world.js` | 314 | 0.3.5 pre-release helpers: gold armor check, Piglin bartering table, silent/sculk vibration rules, Trident damage, treasure maps, `locateFeature()` |
| `js/endgame.js` | 135 | Beta 0.2.5 helpers: Netherite smithing upgrades, Beacon pyramid tier calculation, Shulker box item helpers |
| `js/fluids.js` | 253 | Cellular water/lava flow, drop-seeking BFS, infinite water sources, waterlogged protection, stone/obsidian reactions |
| `js/redstone.js` | 346 | Wire `15..1` decay, levers, buttons, plates, NOT torches, repeaters, lamps, doors, TNT ignition, pistons, powered rails |
| `js/structures.js` | 718 | Villages, Desert/Jungle Temples, Dungeons, Ruined Portals, Stronghold, Nether Fortress, Bastion, Ancient City, Shipwreck, Monument, End City |
| `js/dimensions.js` | 159 | Nether/End portal validation, frame building, cross-dimension transfer helpers |
| `js/crafting.js` | 1,028 | `163` shaped/shapeless recipes and 2×2 / 3×3 grid matcher |
| `js/enchanting.js` | 240 | `17` enchantments (incl. Trident), bookshelf scaling, anvil merge/rename, brewing recipes |
| `js/inventory.js` | 306 | 36-slot inventory, armor, dedicated offhand slot, Elytra/gold-armor checks, shulker serialization |
| `js/net-protocol.js` | 343 | Binary/JSON multiplayer message schemas, validation, state quantization |

### Pure-JS Shell, Audio, Input, Persistence & Workers (11 modules)

| Module | Lines | Responsibility |
| --- | ---: | --- |
| `js/audio.js` | 557 | 44 MIT MP3 samples + procedural SFX (`playSculkShriek`, `playWardenHeartbeat`, `playSonicBoom`, `playTridentThrow`, `playBarter`) + 14-ray reverb |
| `js/builder.js` | 95 | `/fill`, `/sphere`, `/pyramid`, and undo stack (`Ctrl+Z`) |
| `js/controls.js` | 377 | Desktop pointer lock / keyboard / mouse bindings and mobile touch joystick & action buttons |
| `js/firebase-config.js` | 16 | Public Firebase Web SDK config for RTDB signaling and room discovery |
| `js/hud-icons.js` | 52 | Pixel-art SVG icon builders (hearts, absorption, poison, hunger, armor, air, status labels) |
| `js/mesh-worker.js` | 47 | Web Worker entrypoint wrapping `buildChunkMeshDataFromVolume()` with Transferable output |
| `js/net.js` | 1,315 | Dual-transport WebRTC P2P + Firebase RTDB multiplayer session host/client & delta sync |
| `js/physics.js` | 540 | Swept AABB collisions, gravity, water swimming/air, `Dolphin's Grace`, `Mining Fatigue`, Dripstone fall dmg, Elytra glide |
| `js/storage.js` | 118 | `IndexedDB` (`MinecraftNeonDB`, store `worlds`) CRUD + multi-dimension save compatibility |
| `js/ui.js` | 2,391 | Modals, inventory/crafting/furnace/enchant/anvil/brewing/smithing/beacon UI, chat commands, dirty-checked HUD |
| `js/worldmap.js` | 195 | Top-down world map renderer (`M`), biome palette, and waypoint persistence |

### Three.js WebGL2 Renderer & Scene Modules (11 modules)

| Module | Lines | Responsibility |
| --- | ---: | --- |
| `js/main.js` | 2,888 | Application loop, renderer init, worker pool scheduler, chunk streaming, vibration router, `window.__MC_GAME__` QA hooks |
| `js/mesher.js` | 418 | Builds chunk meshes, uploads `BufferGeometry`, custom chunk shader with per-texel pixel-edge bevel & directional sun self-shadowing |
| `js/textures.js` | 3,195 | `256`-tile PBR atlas (`207/256` used), atomic master-atlas loader (`albedo`/`normal`/`height`/`pbr`), item sprites |
| `js/entities.js` | 1,346 | Mob AI/spawning (`32` `.glb` mobs incl. Breeze, Creaking gaze-freeze, Horse, Illagers), item drops, `InstancedMesh` particles (`240 -> 1` draw call) |
| `js/mob-assets.js` | 599 | Preloads & instantiates all `36` Blender 5.2.5 LTS PBR `.glb` rigs (`32` mobs + `3` bosses + `player`) with baked Normal + Metallic-Roughness maps |
| `js/boss.js` | 838 | `EndBossManager`, `WitherBossManager`, and `WardenBossManager` (`.glb` boss rigs, vibration/anger, Darkness, Sonic Boom), Beacon sky beams |
| `js/projectiles.js` | 493 | Arrows, snowballs, eggs, ender pearls, eyes of ender, fireballs, Wither skulls, Shulker bullets, Tridents, TNT, falling blocks |
| `js/sky.js` | 536 | Day/night dome, Nether biome-tinted fog/sky, End sky, rain/snow particles, `InstancedMesh` clouds (`42 -> 1` draw call) |
| `js/distant-horizons.js` | 203 | Low-detail Overworld terrain LOD rings beyond active chunk radius |
| `js/remote-players.js` | 668 | Interpolated multiplayer avatars (`player.glb`), skin selection, held item visuals, nametags |
| `js/vehicles.js` | 176 | Oak Boats and Minecarts on powered/standard rails |

## Known Trade-Offs & Limits (`v1.1.0` / `1.1.0.1`)

| Area | Current Design | Rationale / Next Step |
| --- | --- | --- |
| Block IDs & Atlas | `Uint16Array` (`236/1024` IDs) & `32×32` (`512×512`) PBR atlas (`291/1024` used, `733` free) | Room for hundreds of future blocks & resource packs while keeping chunk RAM lean |
| WebGPU / TSL Pipeline | `THREE.WebGPURenderer` (`three@0.178.0`) with automatic WebGL2 fallback, height micro-shadows, smooth AO & `BloomNode` | Identical zero-crash TSL shader graph across WGSL WebGPU and WebGL2 fallback (replaces legacy WebGL2 `overrideMaterial` shadow cascades) |
| RTDB Auth Rules | **Strict `auth.uid`-bound rules active** (`firebase.json` -> `database.rules.strict-auth.json`) with Firebase Anonymous Auth | Blocks unauthenticated access, spoofed `from`, foreign `relay`/`sig` reads, and foreign `meta`/`state` tampering (`14/14` verified live) |
| Offline PWA | `mc-neon-shell-v31` + `mc-neon-media-v12` + `mc-neon-cdn-v1` | Pinned CDN libs (`three@0.178.0`, `simplex-noise`, `firebasejs`) cached on first visit; zero build step |
| Worldgen & Meshing | Off-thread `world-worker.js` (`H=256` gen) + `mesh-worker.js` (`16×16×16` subchunks, `3.54 ms`) | Smooth frame pacing on Android ARM64 without blocking the render loop |

## Web Worker Transferable Lifecycle

1. Main thread (`js/mesher.js`) packs a chunk + 1-block neighbor border (`18×volH×18`) into typed arrays (`blocks`, `meta`, `power`, `light`, `lightRGB`, `biomeIdx`).
2. Up to **2 workers** (`js/mesh-worker.js`) run `buildChunkMeshDataFromVolume()` off the main thread using **zero-copy Transferables** and a compact **38 B/vert** opaque vertex layout.
3. Each request carries `{ cx, cz, version, dimEpoch }`. On arrival, `js/main.js` drops stale results if the chunk was edited or the player changed dimensions before meshing completed.
4. Returned typed arrays are attached directly to `THREE.BufferGeometry` attributes with zero extra clones.

## Dual-Cache PWA & Persistence

- **`mc-neon-shell-v31`** (`sw.js`): network-first strategy for `/`, `.html`, `.js`, `.css`, `.json`, `.glb`, `.webmanifest` so new releases land immediately while preserving offline launch.
- **`mc-neon-media-v12`** (`sw.js`): cache-first with silent background refresh for `.mp3`, `.png`, `.webp`, `.jpg` (evicts older `mc-neon-media-*` caches on activate).
- **Save Storage (`js/storage.js`)**: `IndexedDB` database `MinecraftNeonDB`, object store `worlds` keyed by `id`. Stores multi-dimension block edits (`overworld`, `nether`, `end`), player inventory/offhand/armor, beacons, shulker contents, and waypoints while remaining backwards-compatible with earlier save snapshots.
