# Architecture Overview

Minecraft Neon Edition uses a **zero-build ES module architecture**: browsers load native ESM scripts directly with an `importmap` pinned to CDN packages (`three@0.178.0` WebGPU/TSL with WebGL2 fallback, `simplex-noise@4.0.3`, plus Firebase Web SDK `11.1.0`), while voxel simulation, world generation, lighting, greedy meshing, and protocol logic live in pure JavaScript modules with zero `three` imports.

## System Dataflow

```mermaid
flowchart LR
  subgraph Shell["Client Shell & PWA"]
    HTML["index.html + css/style.css"]
    SW["sw.js (mc-neon-shell-v37 / media-v14 / cdn-v1)"]
    IDB["IndexedDB (MinecraftNeonDB)"]
  end

  subgraph Core["Engine Core (Main Thread)"]
    MAIN["js/main.js"]
    UI["js/ui.js + js/controls.js"]
    THREE_R["Three.js 0.178 WebGPURenderer (WebGL2 fallback)"]
    MESH_M["js/mesher.js + js/sky.js + js/postfx.js + js/distant-horizons.js"]
    ENT["js/entities.js + js/boss.js + js/mob-assets.js"]
  end

  subgraph Pure["Pure-JS Voxel Pipeline (Zero Three.js)"]
    DATA["constants.js + blocks.js + crafting.js + enchanting.js"]
    GEN["noise.js + world.js + structures.js + dimensions.js"]
    SIM["lighting.js + fluids.js + redstone.js + living-world.js + endgame.js"]
    CORE_M["mesher-core.js"]
  end

  subgraph Workers["Off-Thread Worker Pools (4 Gen + 4 Mesh)"]
    WWRK["js/world-worker.js"]
    MWRK["js/mesh-worker.js"]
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
  MAIN --> WWRK
  WWRK --> GEN
  GEN --> SIM
  SIM --> CORE_M
  CORE_M -->|"mesh {vol, version, epoch, smoothAO}"| MWRK
  MWRK -->|"Zero-copy Float32/Uint32"| MESH_M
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
- **12 Three.js modules** handle `WebGPURenderer` (with WebGL2 fallback) TSL node materials, `THREE.PostProcessing` + `BloomNode` (`postfx.js`), skies, rigged `.glb` models, particles, projectiles, and remote avatars.

Interactive explorer: [Technical Reference — Architecture Tab](https://artyrroma35-wq.github.io/minecraft-neon/docs/?tab=architecture). Vector pipeline diagram: [`assets/engine-pipeline.svg`](assets/engine-pipeline.svg).

This separation guarantees that `tests/*.test.mjs`, `tools/bench.mjs`, `js/mesh-worker.js`, and `js/world-worker.js` execute cleanly without DOM or GPU dependencies.

## Complete 48-Module Inventory (`v1.1.0`)

### Pure-JS Core & Simulation (Enforced Gate: 24 modules)

| Module | Lines | Responsibility |
| --- | ---: | --- |
| `js/advancements.js` | 125 | 52 survival/adventure advancements across 5 tabs with XP & toasts |
| `js/blocks.js` | 1,752 | Block/item definitions (236+ blocks, 175+ items), `Uint8Array(1024)` LUTs, gravity/flammable tables, smelting & fuel |
| `js/constants.js` | 620 | Engine dimensions (`CHUNK_HEIGHT=256`, `SUBCHUNK=16`, `SEA_LEVEL=96`, `ATLAS_GRID=32`), `BLOCK`/`ITEM`/`BIOME`/`DIMENSION` enums |
| `js/crafting.js` | 1,434 | Shaped/shapeless crafting recipe registry (216 recipes) and 2×2 / 3×3 grid matcher |
| `js/dimensions.js` | 171 | Nether/End portal validation, frame building & cross-dimension transfer helpers |
| `js/enchanting.js` | 242 | 17 enchantments (incl. Trident), bookshelf scaling, anvil merge/rename & brewing recipes |
| `js/endgame.js` | 136 | Netherite smithing upgrades, Beacon pyramid tiers & Shulker box serialization helpers |
| `js/fluids.js` | 254 | Cellular water/lava flow, drop-seeking BFS, infinite water sources & waterlogged protection |
| `js/i18n.js` | 430 | Russian / English live localization with auto-detection and DOM `data-i18n` binding |
| `js/interactive-blocks.js` | 408 | Signs + Glow Ink, Item Frames, Armor Stands, Books/Lecterns, Jukebox, Note Blocks, Campfire, Conduit, Respawn Anchor, Crafter & Fishing |
| `js/inventory.js` | 309 | 36-slot inventory, armor, offhand slot, Elytra/gold-armor checks & shulker payloads |
| `js/lighting.js` | 397 | Packed 1-`Int32` BFS skylight, blocklight & RGB light propagation scaled for `H=256` (`Q_CAP=65536`) |
| `js/living-world.js` | 332 | Gold armor check, Piglin bartering, sculk vibration rules, Trident damage, treasure maps & `locateFeature()` |
| `js/mesher-core.js` | 1,340 | Zero-GC `Uint16Array` `18×256×18` scratch volume, Pass A models & Pass B 2D greedy meshing (`38 B/vert`) + `16³` subchunk slice |
| `js/net-protocol.js` | 625 | Protocol `v2` schemas, `?join=CODE` URL parser, pure-JS QR matrix encoder, Host Migration election & rate limiting |
| `js/noise.js` | 403 | Seeded Simplex/fallback noise, 16,384-slot column cache, `4×4×4` cave mask & 21-biome samplers |
| `js/redstone.js` | 429 | Wire decay (`15..1`), Copper Bulb T-flip-flop, Observer, Comparator, Dispenser, Hopper, Crafter, pistons & rails |
| `js/skin-studio.js` | 71 | 8 preset skins + custom hex palette editor with compact multiplayer serialization |
| `js/structures.js` | 1,007 | Villages, Mineshafts, Igloos, Swamp Huts, Amethyst Geodes, Trial Chambers, Outpost, Mansion, Temples, Stronghold, Fortress, Bastion, Ancient City, Monument & End City |
| `js/trails-trials.js` | 871 | Copper 4-stage oxidation/waxing, Trial Spawner combat waves, Vault loot tables, Armor Trims & Creaking Heart |
| `js/villagers-raids.js` | 284 | 6 Villager job professions, 5-tier trading, Wandering Trader offers & 3–5 wave Village Raids with Ravager |
| `js/world-physics.js` | 147 | Falling Anvil/Dripstone damage, Concrete Powder hydration, Dripstone Cauldron filling & dynamic Fire Spread |
| `js/world.js` | 1,990 | `Uint16Array` `H=256` chunk storage, 16-bit `dirtySubchunks` mask, Overworld/Nether/End gen, Amethyst growth & snapshots |
| `js/worldedit.js` | 211 | Creative WorldEdit suite (`//pos1..//undo`) |

### Pure-JS Shell, Audio, Input, Persistence & Workers (12 modules)

| Module | Lines | Responsibility |
| --- | ---: | --- |
| `js/audio.js` | 706 | 44 MIT MP3 samples + 3D HRTF `PannerNode` spatializer, 16-instrument Note Block, 3D thunder & 6 procedural music discs |
| `js/builder.js` | 97 | World builder tools (`/fill`, `/sphere`, `/pyramid`) and undo stack (`Ctrl+Z`) |
| `js/controls.js` | 402 | Desktop pointer lock, F5 3rd-person camera, F2 photo mode, keyboard/mouse bindings & mobile touch HUD |
| `js/firebase-config.js` | 17 | Public Firebase Web SDK config for RTDB signaling, Anonymous Auth & room discovery |
| `js/hud-icons.js` | 53 | Pixel-art SVG icon builders (hearts, absorption, poison, hunger, armor, air) |
| `js/mesh-worker.js` | 64 | Off-thread Web Worker wrapping `buildChunkMeshDataFromVolume()` & incremental `16³` subchunk meshing |
| `js/net.js` | 1,700 | WebRTC P2P DataChannels + RTDB relay, Automatic Host Migration, opt-in 3D Proximity Voice Chat & Firebase Anonymous Auth |
| `js/physics.js` | 579 | Swept AABB collisions, gravity, swimming, bubble columns, Dolphin Grace, Dripstone fall dmg & Elytra glide |
| `js/storage.js` | 429 | `IndexedDB` (`MinecraftNeonDB`) cached connection, `v0.5.x->v1.0` `Y+38` migration & gzip `.mcneon` export/import |
| `js/ui.js` | 3,011 | Modals, Advancements, Skin Studio, QR Share, Controls dialog, HUD settings, `.mcneon` IO & slash/WorldEdit commands |
| `js/world-worker.js` | 123 | Off-thread Web Worker for zero-Three.js `H=256` chunk terrain generation & RGB skylight propagation |
| `js/worldmap.js` | 196 | Top-down world map renderer (`M`), 21-biome palette & persistent waypoints |

### Three.js WebGPU / WebGL2 Renderer & Scene Modules (12 modules)

| Module | Lines | Responsibility |
| --- | ---: | --- |
| `js/boss.js` | 842 | `EnderDragon`, `WitherBossManager`, `WardenBossManager` (vibration/anger, Darkness, Sonic Boom) & Beacon sky beams |
| `js/distant-horizons.js` | 218 | Optional Distant Horizons LOD rings up to 32 chunks across 21 biomes (TSL node material) |
| `js/entities.js` | 1,431 | Mob AI/spawning across 44 mob specs + 3 bosses (`48` rigged PBR `.glb` models), item drops & `InstancedMesh` particles |
| `js/main.js` | 3,992 | App loop, `WebGPURenderer` (WebGL2 fallback) boot, worker pools, chunk streaming & GPU device-lost recovery |
| `js/mesher.js` | 417 | Volume packing, worker dispatch, TSL node material chunk shaders, height micro-shadows & water shading |
| `js/mob-assets.js` | 643 | Binary glTF 2.0 (`.glb`) loader & articulated rig system for all 48 PBR models |
| `js/postfx.js` | 324 | `THREE.PostProcessing` + TSL `BloomNode`, 4 presets (`potato`/`balanced`/`vibrant`/`ultra`), screen overlays & Adaptive DPR |
| `js/projectiles.js` | 528 | Arrows, snowballs, eggs, pearls, eyes, fireballs, Wither skulls, Shulker bullets, Tridents, Wind Charges & TNT |
| `js/remote-players.js` | 669 | Interpolated multiplayer avatars (`player.glb`), Skin Studio palettes, held items & nametags |
| `js/sky.js` | 620 | TSL day/night dome, Aurora Borealis curtains, 3D jagged lightning bolts, Nether/End skies & `InstancedMesh` clouds |
| `js/textures.js` | 3,382 | `32×32` (`1024`-slot, `291` used) `512×512` PBR atlas (`albedo`, `normal`, `height`, `pbr`) & item icons |
| `js/vehicles.js` | 192 | Oak Boats, Minecarts, and rideable Saddled Horses with jump charge |

## Known Trade-Offs & Limits (`v1.1.0`)

| Area | Current Design | Rationale / Next Step |
| --- | --- | --- |
| Block IDs & Atlas | `Uint16Array` (`236/1024` IDs) & `32×32` (`512×512`) PBR atlas (`291/1024` used, `733` free) | Headroom for new blocks & resource packs while keeping chunk RAM lean |
| WebGPU / TSL Pipeline | `THREE.WebGPURenderer` (`three@0.178.0`) with automatic WebGL2 fallback, height micro-shadows, smooth AO & `BloomNode` | Single TSL shader graph runs on both WGSL WebGPU and WebGL2 fallback (replaces legacy WebGL2 `overrideMaterial` shadow cascades) |
| RTDB Auth Rules | Strict `auth.uid`-bound rules active (`firebase.json` -> `database.rules.strict-auth.json`) with Firebase Anonymous Auth | Blocks unauthenticated access, spoofed `from`, foreign `relay`/`sig` reads, and foreign `meta`/`state` tampering |
| Offline PWA | `mc-neon-shell-v37` + `mc-neon-media-v14` + `mc-neon-cdn-v1` | Pinned CDN libs (`three@0.178.0`, `simplex-noise`, `firebasejs`) cached on first visit |
| Worldgen & Meshing | Off-thread `world-worker.js` (`H=256` gen) + `mesh-worker.js` (`16×16×16` subchunks, `3.54 ms`) | Smooth frame pacing on mobile ARM64 without stalling the render loop |

## Web Worker Transferable Lifecycle

1. `js/world-worker.js` (up to 4 threads) generates `H=256` terrain and initial skylight off the main thread.
2. Main thread (`js/mesher.js`) packs a chunk + 1-block neighbor border (`18×volH×18`) into typed arrays (`blocks`, `meta`, `power`, `light`, `lightRGB`, `biomeIdx`).
3. Up to 4 `js/mesh-worker.js` workers run `buildChunkMeshDataFromVolume()` or incremental `16³` subchunk slices using zero-copy Transferables and a compact `38 B/vert` opaque vertex layout.
4. Each request carries `{ cx, cz, version, dimEpoch }`. On arrival, `js/main.js` drops stale results if the chunk was edited or the player changed dimensions before meshing completed.

## Dual-Cache PWA & Persistence

- **`mc-neon-shell-v37`** (`sw.js`): network-first strategy for `/`, `.html`, `.js`, `.css`, `.json`, `.glb`, `.webmanifest` so updates land immediately while preserving offline launch.
- **`mc-neon-media-v14`** (`sw.js`): cache-first with background refresh for `.mp3`, `.png`, `.webp`, `.jpg`.
- **Save Storage (`js/storage.js`)**: `IndexedDB` database `MinecraftNeonDB`, object store `worlds` keyed by `id`, plus gzip `.mcneon` export/import and `v0.5.x` -> `v1.0` `Y+38` auto-migration.
