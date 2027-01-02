# Changelog

All notable changes to **Minecraft Neon Edition** are documented in this file.
Versioning tracks development stages: **Alpha (`0.0.1`–`0.0.5`)** -> **Beta (`0.1.0`–`0.2.5`)** -> **Pre-Release (`0.3`–`0.5.2 pre-release`)** -> **v1.0 (`1.0.0`–`1.0.3`)** -> **WebGPU (`1.1.0+`)**.

## [Unreleased]

- **Real-Device Fleet Optimization Pass #3 (`js/mesher.js`, `js/constants.js`, `js/main.js`, `sw.js`, `tests/textures.test.mjs`):**
  - Removed unnecessary `alphaTest = 0.5` (`discard`) and dead wind-sway vertex math (`positionNode`) from the solid opaque terrain material (`OPAQUE_BUILDER` emits 100% solid cubes only; leaves/plants/torches/water/lava are routed to `TRANS_BUILDER`), unlocking **hardware Early-Z / Adreno LRZ / Mali FPK** across all presets.
  - Added compile-time **fast mobile shader pair** (`fastOpaqueMat` / `fastTransMat`, swapped automatically via `setFastMode(!p.shaderDetail)` for `potato`/`balanced` presets): eliminates `heightTexture` & `pbrTexture` fetches (5 -> 2 texture reads), `macroNoise` (8 -> 0 `hash21`), and `pow()` (11 -> 0 on opaque) while preserving biome tints, directional/hemisphere/RGB block lighting, dynamic held torch light, fog, and ACES tone mapping.
  - Eliminated surface double-meshing thrashing on `low` tier (`caveCullDist2: 0` while `player.pos.y > 78`, auto-revealing full `Y = 0..255` caves at `Y <= 78`), fixed per-frame `renderer.info.reset()` + `drawCalls` / `triangles` / `cpuTickMsAvg` / `cpuRenderMsAvg` benchmark telemetry, and bumped `sw.js` to `mc-neon-shell-v39`.
- **Real-Device Fleet Optimization Pass #2 (`js/constants.js`, `js/mesher-core.js`, `js/mesh-worker.js`, `js/main.js`, `js/ui.js`, `css/style.css`, `index.html`, `sw.js`, `tools/testingbot-bench.mjs`, `tests/core.test.mjs`):**
  - Added **surface deep-cave culling** (`yStart = 58` on outer Overworld chunks while player is above `Y > 74`, with automatic full `Y = 0..255` remesh on approach/descent) + **flat greedy meshing (`smoothAO: false`) & `RD = 5`** on `low` tier — cutting opaque chunk triangles by **~62%** (`5,838 -> 2,208` tris/chunk) and accelerating chunk meshing by **~5.8×** (`58.2 -> 10.1 ms` on ARM64).
  - Updated `detectHardwareProfile()` for real **WebGPU `adapterInfo` strings** observed on 10 physical devices (`adreno-6xx` & `arm valhall` -> `low`, `Samsung Xclipse 960` / `adreno-7xx` / `adreno-8xx` / `arm gen-5` / `img-tec d-series` -> `high` even on WebGL2).
  - Fixed per-frame `drawCalls`/`triangles` delta tracking on `WebGPURenderer`, discarded stale out-of-range worker chunks, fixed portrait `#compass-bar` / `F5` overlap on `<= 520px` screens, added `es-module-shims@1.10.1` for Safari iOS 14–16.3 `importmap` compatibility, raised TestingBot `POST /session` timeout to `150s`, and bumped `sw.js` to `mc-neon-shell-v38`.
- **Real-Device Cloud Benchmark Automation (`tools/testingbot-bench.mjs`, `.github/workflows/real-device-bench.yml`, `docs/DEVELOPMENT.md`):**
  - Added zero-dependency Node.js TestingBot real-device benchmark runner (`W3C WebDriver` + `/v1/devices` auto-picker for `budget-android`, `mid-android`, `ios`, `custom`, always closing sessions in `finally`, saving `bench-report.json`, Markdown summary, and PNG screenshot).
  - Added manual-only GitHub Actions workflow (`workflow_dispatch`) using `TESTINGBOT_KEY` / `TESTINGBOT_SECRET` secrets so device minutes are never spent automatically on regular commits.
- **Budget-Mobile Performance Optimization & Reproducible Benchmark (`js/constants.js`, `js/mesher-core.js`, `js/mesh-worker.js`, `js/mesher.js`, `js/mob-assets.js`, `js/entities.js`, `js/remote-players.js`, `js/boss.js`, `js/postfx.js`, `js/storage.js`, `js/main.js`, `js/ui.js`, `js/i18n.js`, `index.html`, `css/style.css`, `sw.js`, `tests/core.test.mjs`):**
  - Added pure-JS **hardware auto-tiering** (`detectHardwareProfile` in `js/constants.js`) with GPU renderer string & backend refinement (`low` / `mid` / `high` / `ultra`, plus `?tier=`, `?rd=`, `?gfx=` overrides): budget phones (e.g. Adreno 610 / Mali-G52 / `<= 4 GB` RAM) automatically launch with `balanced` (direct single-pass, no Bloom), `renderDistance: 6` (~58 MB chunk RAM vs ~412 MB at RD=16), `r + 1` eviction buffer, `1+2` worker pool (instead of `4+4`), `maxMobs: 14`, and DPR cap `0.65–1.0`.
  - Moved **GPU Float32 vertex packing and bounding-sphere calculation off the main thread** (`packAccForGPU` in `js/mesher-core.js` -> transferred zero-copy from `js/mesh-worker.js`), removing per-vertex loops from main-thread chunk uploads.
  - Stripped **Water Vibrant 2.0** fragment shader evaluation from the opaque terrain material (`if (isTransparentPass)` in `js/mesher.js`) and gated optional micro-shadow/macro-noise detail via `uShaderDetail` / `uHasHeight` on `potato`/`balanced` tiers (zero visual loss on `vibrant`/`ultra`).
  - Converted **48 GLB models to lazy on-demand loading** (`ensureModelLoaded` in `js/mob-assets.js`): startup fetches only `player.glb` (~18 KB) instead of all 48 GLBs (~1 MB), hot-swapping mob & boss rigs cleanly as they spawn.
  - Added **30 FPS title-screen cap, modal/background `document.hidden` render pause, 3×3 sync title boot**, zero-alloc hot-loop reuses, `AdaptiveDPR` sustained-low-FPS emergency Bloom shutoff, and `navigator.storage.persist()` on save.
  - Added **built-in reproducible mobile benchmark** (`?bench=1` / `?bench=20` and Settings -> Run Benchmark): deterministic 20s flyover on seed `1337` publishing `window.__MC_BENCH_RESULT__` and a copyable JSON report modal (`fpsAvg`, `fps1Low`, `frameMsP95`, `coldBootMs`, `worldReadyMs`, `chunkGenAvgMs`, `chunkMeshAvgMs`, `jsHeapMB`, `glbLoadedCount`, `backend`, `gpuRenderer`, `tier`). Bumped `sw.js` to `mc-neon-shell-v37` and added unit test #31 (`97/97` tests PASS).
- **Playability, Spawn Eggs, Bedrock Touch & Full RU Experience (`js/constants.js`, `js/blocks.js`, `js/textures.js`, `js/physics.js`, `js/controls.js`, `js/entities.js`, `js/audio.js`, `js/i18n.js`, `js/ui.js`, `js/main.js`, `index.html`, `css/style.css`, `sw.js`, `tests/core.test.mjs`):**
  - Added **24 classic spotted Spawn Eggs** (`ITEM.SPAWN_EGG_PIG..WARDEN`) with procedural 16×16 two-tone egg sprites, real 3D GLB mob spawning on block click/tap, and **6 Creative Inventory category tabs** (`All / Blocks / Combat / Nature / Redstone / Mobs`) with touch one-tap hotbar add and bilingual RU/EN search.
  - Added **Bedrock/PE-style mobile touch playability**: **Auto-Jump** over 1-block steps (with headroom & sneak guards, toggleable in Settings), direct-canvas tap to place/use (`<250ms`) and press-and-hold to mine (`>=260ms`) alongside `MINE`/`USE` buttons.
  - Added **authentic combat & living world feel**: classic `0.45s` red-tinted 90° mob death tilt + white smoke puff before loot/XP drops, critical-hit audio sting, procedural WebAudio mob vocal cues (pig, cow, sheep, chicken, wolf, cat, horse, villager, zombie, skeleton, creeper hiss, enderman, slime, blaze/ghast), and welcoming passive animals spawned around fresh Overworld clearings.
  - Completed **Russian localization** for all remaining workstation modals (`Crafting Table`, `Furnace`, `Enchanting Table`, `Anvil`, `Brewing Stand`, `Smithing Table`, `Beacon`, `Villager Trader`, `Command Palette`, `End Victory`), Boss Bars, WAILA, Recipe Book, and localized item/block/mob names (`getLocalizedItemName`, `getLocalizedMobName`).
  - Added **Keep Inventory on Death** (default ON, persisted in world saves & toggleable in Create World / Settings), **Starter Bonus Chest** (Chest + 4 Torches stocked with starter gear & Bed next to spawn), and a dismissible 4-step **Survival Guide** toast (`#tutorial-toast`). Bumped `sw.js` to `mc-neon-shell-v36` and added unit test #30 (`96/96` tests PASS).
- **Game UI & Visual Polish (`index.html`, `css/style.css`, `js/ui.js`, `js/i18n.js`, `assets/logo.webp`, `assets/gallery/`):** Replaced neon glow halos, dingbat arrows, and pill-styled HUD overlays with grounded stone-beveled Minecraft UI controls, rebuilt `assets/logo.webp` without the glowing cyan-purple outline or stale `1.0` badge, replaced legacy concept renders in `assets/gallery/` with real in-engine and Blender captures, added rotating short splash texts, localized Worlds, Multiplayer, Skins, Gallery, Death, QR, Settings, Pause MP, and Graphics Context Lost modals (including dynamic status strings and default inputs) in EN/RU, moved desktop/mobile controls into a localized modal dialog, fixed landscape phone title-screen and inventory-grid scaling (`max-height: 520px`), added `100dvh` canvas sizing, `:focus-visible` outlines, and `prefers-reduced-motion` support. Bumped `sw.js` caches to `mc-neon-shell-v35` / `mc-neon-media-v14` and rebuilt the offline Android APK with matching stone-charcoal splash styling.
- **Recalibrated Parity Matrix & Single-Source 12-Row SVG (`tools/stats.mjs`, `docs/assets/parity-matrix.svg`, `docs/project-stats.json`, `ROADMAP.md`, `docs/index.html`, `docs/hub.js`, `docs/hub.css`, `README.md`, `README.ru.md`):** Replaced inflated `95%–99%` subsystem numbers with source-grounded estimates against Vanilla Minecraft Java Edition `1.21.5` (`~33%` unweighted mean across all 12 subsystems, `20%–55%`, anchored to verified block/recipe/biome/mob/advancement ratios and audited open gaps), switched `docs/assets/parity-matrix.svg` to render all 12 subsystems deterministically from `tools/stats.mjs` (validated by `npm run stats:check`), aligned progress-bar thresholds (`>=50%` / `>=30%`) in `docs/hub.js`, and added mobile table column min-widths in `docs/hub.css`.
- **Technical Reference & Docs Sync (`docs/`, `README.md`, `README.ru.md`, `ROADMAP.md`, `CONTRIBUTING.md`, `tools/stats.mjs`):** Redesigned `docs/` with a compact spec bar, structured parity and benchmark tables, removed the duplicate legacy gallery section from `README.md` and `docs/`, updated v1.1.0 SVG pipeline/parity diagrams, fixed mobile APK button icon, removed obsolete internal audit drafts, and synchronized all documentation to the 48-module `H=256` WebGPU codebase.

## [1.1.0] — 2026-12-29 — Full WebGPU Engine (WebGL2 Fallback) & Startup Crash Hotfix

- **Critical Fix (`js/textures.js:2417`):** Fixed `ReferenceError: px is not defined` inside `ITEM.FLINT_AND_STEEL` that aborted `createTextureAtlas()` and prevented title buttons from binding in `1.0.3`. Added test #8 in `tests/textures.test.mjs` catching any future undefined bare `px()` calls.
- **Migrated Engine to `three@0.178.0` `WebGPURenderer` + TSL (`three/tsl`):**
  - `js/mesher.js`: Full TSL `MeshBasicNodeMaterial` (PBR atlas in true linear space — removed double sRGB decode `pow(texRgb, 2.2)` and double sRGB encode `pow(aces, 1/2.2)` since `rgba8unorm-srgb` + `WebGPURenderer`/`PostProcessing` already convert sRGB automatically — grass-side overlay, native `alphaTest`/`opacityNode` alpha cutouts replacing top-level `Discard()`, foliage/water vertex animation + plant tip lift, height micro-shadows, RGB colored light, held-torch light, underwater caustics, SSS/specular/emissive with zero-length `H`/`viewDir` guards, Water Fresnel/Beer-Lambert/foam, lava glow, linear-calibrated flickering torch flames, fog + sun haze, ACES tone map). Packed chunk geometry into 8 pure Float32 vertex buffers (`position`, `normal`, `uv`, `aOvTint`, `color`, `aLightRGB`, `aMeta` [vec4: sky, blk, waterDepth, flag], `aTileIdx`) and removed dead shadow/alpha bindings.
  - `js/sky.js`: Full TSL sky dome outputting linear ACES (no double sRGB encode), Mie sun glow, Aurora Borealis, lightning flash, Snell's window.
  - `js/distant-horizons.js`: Full TSL LOD horizon material outputting linear ACES (no double sRGB encode).
  - `js/postfx.js`: `THREE.PostProcessing` + `BloomNode` (linear `threshold: 0.86`), vignette, underwater tint, darkness, low-HP pulse, spyglass mask, composited `handPass` inside `PostProcessing`, and accurate preset labels (`Potato`, `Balanced (Fast)`, `Vibrant Visuals (PBR + Bloom)`, `Ultra (Max DPR + High Bloom)` — no longer claiming disabled CSM/SSAO/God Rays/POM in WebGPU v1.1.0).
  - `js/main.js`, `js/controls.js`, `js/ui.js`, `js/i18n.js`, `css/style.css`, `index.html`: Moved `<script type="importmap">` before `<link rel="modulepreload">` (fixing `TypeError: Failed to resolve module specifier "three/webgpu"`), async `_bootRenderer()` with fresh-canvas replacement on WebGPU→WebGL2 fallback (and `GameControls.rebindCanvas()`), unified `renderer.onDeviceLost` recovery for both WebGPU & WebGL2, double-failure modal handling, `_onResize()` pre-ready guard, title-screen `autoClear` save/restore, `openWorldsModal()` `try/catch`, inline `#set-renderer-note` feedback in Settings, portrait `#adv-toast` repositioned below `#chat-log`, `?renderer=webgl2` override, F3 active backend readout, `window.__MC_GAME__.getState().rendererBackend`.
- **Verified:** Check `tests/textures.test.mjs` test #9 (no double-gamma decode/encode), fixed test #8 to catch leading bare `px()` calls.
- **Bumped `sw.js` cache to `mc-neon-shell-v30` and rebuilt offline Android APK `1.1.0` with vendored `three@0.178.0` WebGPU/TSL/Core/BloomNode.**

## [1.0.3] — 2026-12-29 — Real-Device Recording Bugfix Pass (10 Fixes)

- **Fixed Advancements wipe on dimension travel (`js/main.js`):** Removed `this.advancements?.importState([])` from `switchDimension()` so advancements persist across Overworld / Nether / End portals (keeping reset strictly in `_resetSceneForWorld()`).
- **Fixed Advancement toast overlap & duplicate/overwriting display (`css/style.css`, `js/ui.js`):** Moved `#adv-toast` to top-center safe zone below top touch buttons and added sequential queue + per-ID dedup set (`resetAdvancementToast()`).
- **Fixed stray Nether basalt pillars (`js/world.js`):** Removed random `1×1` floor-to-ceiling `BASALT` pillars outside `BASALT_DELTAS` and removed random `MAGMA_BLOCK` stripes inside basalt columns.
- **Fixed Nether Fortress oak fence & Blaze spawn (`js/structures.js`):** Replaced `BLOCK.OAK_FENCE` with crenellated `BLOCK.NETHER_BRICKS` parapets and added a 2nd `blaze` spawn near the spawner.
- **Fixed Sand blowout & Bloom threshold (`js/postfx.js`, `js/textures.js`):** Raised Bloom bright-pass `uThreshold` (`0.78 -> 0.94`), lowered `uBloomStrength` (`0.34 -> 0.22`), and calibrated Sand/Sandstone albedo so desert terrain never blooms into white.
- **Fixed black crack overlay & dashed selection wireframe (`js/textures.js`, `js/main.js`):** Replaced random black dots in `crackTextures` with crisp radial fracture lines (`rgba(12,12,14,0.58)` + subtle bevel highlight) and raised `highlightBox` scale (`1.006 -> 1.0085`, `renderOrder: 2`).
- **Redesigned Flint & Steel + brightened held item (`js/textures.js`, `js/main.js`):** Redrew `ITEM.FLINT_AND_STEEL` as shaded flint + curved steel striker + spark; raised `handGroup` (`y: -0.29`) and brightened `handAmbient` (`0.95 -> 1.32`).
- **Fixed landscape phone modal clipping (`css/style.css`):** Added `@media (max-height: 520px)` compact spacing/slot sizes so `Game Menu`, `Settings`, `Chest`, `Inventory`, `Advancements`, and `Map` fit without cutting off buttons/hotbar.
- **Expanded RU/EN localization & renamed preset (`js/i18n.js`, `index.html`, `js/postfx.js`):** Translated 20+ menu, settings, chest, inventory, and map strings; renamed `Ultra Iris` -> `Ultra`.
- **Bumped `sw.js` cache to `mc-neon-shell-v28` and updated offline Android APK to `1.0.3`.**

## [1.0.2] — 2026-12-29 — Dead Cache Cleanup, Migration `passHash` Removal & Gallery Caption Sync

- **Fixed dead `this.drops?.cubeMatCache` (`js/main.js`, `js/textures.js`):** Added `markCubeMaterialsDirty()` to `createTextureAtlas()` and called it on `webglcontextrestored`, removing the dead reference on `DropManager`.
- **Removed duplicate `passHash` transmission on Host Migration (`js/net.js`):** Removed `_lastJoinPassHash` retention and dropped `passHash` from `migrated: true` `hello` packets (accepting already-rostered peers without re-sending password hashes).
- **Updated stale gallery caption (`index.html`):** Changed `0.5.2 pre-release — Vibrant PBR & Living World Key Art` to `1.0.2 — Vibrant Visuals 2.0 & Living World Key Art`.
- **Strict Firebase RTDB Auth LIVE (`firebase.json` -> `database.rules.strict-auth.json`):** Anonymous Auth enabled on `minecraft-neon-2026`; deployed strict `auth.uid`-bound rules and verified **14/14 PASS** live with two real Anonymous Auth clients (`HTTP 401` on unauth read, spoofed `from`, foreign `relay` read, foreign `meta` write/delete, foreign `state` write; `HTTP 200` on legitimate ops and child-before-meta host teardown; temp test accounts & room cleaned up).
- **Bumped `sw.js` cache to `mc-neon-shell-v27`.**
- **Published Standalone Offline Android APK (`Minecraft-Neon-1.0.2.apk`, `4.0 MB`, `v2+v3` signed):** Added `com.minecraftneon.app` release asset + `.sha256` to GitHub Release `v1.0.2` (offline `three@0.170.0` + `GLTFLoader` + `simplex-noise@4.0.3` via `shouldInterceptRequest`, adaptive icons, branded splash, immersive fullscreen, persistent `IndexedDB`, `MediaStore` `.mcneon`/PNG export, native file picker, haptics, share sheet, predictive back, runtime mic permission, Survival/Creative shortcuts; cold start `359 ms` and `0` JS errors verified on vivo I2508 / Android 17).

## [1.0.1] — 2026-12-29 — Critical Migration Fix, Advancement Triggers, Trial Spawner Cooldown & `.mcneon` `seed=0`

- **Critical Save Migration Fix (`js/storage.js`, `js/main.js`):**
  - Updated `migrateWorldSave()` to migrate real `0.5.2` saves (`player.pos.y`, `spawnPoint.y`, `worldData.dimensions.overworld`, flat legacy v3 `worldData`, `worldData.current`, and `trialSpawners`), preserving `backup_<id>_v05` with its original `schemaVersion < 2` **before** writing migrated data.
  - Added `migrationApplied: true` guard and automatic self-heal in `loadWorld()` for worlds prematurely stamped `schemaVersion=2` in `1.0.0` when `backup_<id>_v05` is present; prevented shallow `Object.assign` aliasing on `player.pos` in `loadAndStartWorld()`.
- **Advancements Persistence & Coverage (`js/main.js`, `js/ui.js`):**
  - Connected `advancements.exportState()` / `importState()` to `saveCurrentWorld()` / `loadAndStartWorld()` and reset state on `_resetSceneForWorld()`.
  - Wired **`49` direct gameplay triggers** across Story, Nether, The End, Adventure, and Husbandry (`51/52` reachable with tab-root auto-unlock; `husb_crafter` remains untriggered until Crafter slot UI is wired).
- **Trial Spawner Cooldown Persistence (`js/trails-trials.js`, `js/main.js`, `js/storage.js`):**
  - Added `TrialSpawnerManager.exportState()` / `importState()` filtering expired cooldowns, wired into save/load/reset, and offset `+38` during Overworld migration.
- **`.mcneon` `seed=0` & Strict-Auth Teardown (`js/storage.js`, `js/net.js`):**
  - Fixed falsy `!world.seed` validation in `importWorldFromMcNeon()` so numeric `seed=0` imports cleanly (while `null`, `undefined`, `NaN`, and `''` still reject).
  - Updated host `leave()` in `js/net.js` to delete child nodes (`mp/public`, `members`, `sig`, `relay`, `state`) before removing `meta` so `database.rules.strict-auth.json` allows clean room teardown.
- **Tests (`tests/core.test.mjs`):** Added `1.0.1` integration tests covering real `0.5.2 -> 1.0.1` migration via `DimensionManager`, idempotency, Nether active-dim preservation, flat v3 layout, `seed=0` `.mcneon` round-trip, `TrialSpawnerManager` cooldown round-trip, and `AdvancementTracker` persistence + trigger coverage check (`93/93` total tests).

## [1.0.0] — 2026-12-29 — H=256 World Engine, 48 PBR Models & Multiplayer v2

- **World Engine, `CHUNK_HEIGHT = 256` & `32×32` PBR Atlas (`js/constants.js`, `js/blocks.js`, `js/world.js`, `js/mesher-core.js`, `js/world-worker.js`, `js/distant-horizons.js`, `js/storage.js`):**
  - Expanded world height to `CHUNK_HEIGHT = 256` (`SEA_LEVEL = 96`), migrated chunks to `Uint16Array` blocks (`236` blocks, max ID `440`; `175` items, max ID `1032`; `21` biomes incl. **Mangrove Swamp** & **Ice Spikes**).
  - Implemented `16×16×16` vertical subchunk incremental remeshing (`dirtySubchunks` 16-bit bitmask -> `3.54 ms` per subchunk vs `30.5 ms` full H=256 chunk) and zero-Three.js off-thread chunk generation (`js/world-worker.js`).
  - Upgraded PBR texture atlas to `32×32` (`512×512`, `291/1024` tiles used, `733` free, `?v=18`), unlocked **16-chunk real circular render distance without Distant Horizons LOD** (default `16`, slider `4–20`, LOD OFF by default; `4+4` zero-copy workers with bit-exact `simplex-noise@4.0.3`, skipAlloc `Chunk`, single-pass neighbor meshing gate, deduped Map GPU upload queue, `O(1)` distance-culled shadow passes, `matrixAutoUpdate = false`, far-fragment PBR/noise skip, dynamic `camera.far` & horizon fog), added automatic `v0.5.x -> v1.0` save migration (`Y + 38` with `backup_<id>_v05`), and gzip `.mcneon` world export/import.
- **Rendering, Post-Processing & F5 Camera (`js/postfx.js`, `js/mesher.js`, `js/sky.js`, `js/controls.js`, `js/main.js`):**
  - Added 2-Cascade texel-snapped Sun/Moon Shadow Maps (`ShadowCascadeSystem`), WebGL2 `DepthTexture` 8-tap SSAO, half-res Kawase Selective Emissive Bloom, 12-tap depth-occluded Volumetric God Rays, Spyglass mask, 4 presets (`potato / balanced / vibrant / ultra`), and 60 FPS EMA `AdaptiveDPR`.
  - Upgraded chunk shaders with 4-step tangent-space Parallax Occlusion Mapping (POM `< 18m`), analytical cloud reflections & coastal shoreline foam on water, Aurora Borealis night curtains, jagged 3D Lightning Bolts, F5 3rd-person camera (`player.glb` + voxel raycast collision), `F2` Photo Mode PNG capture, and full `shadows/postfx` recreation on `webglcontextrestored`.
- **12 New Blender 5.2.5 LTS PBR GLBs (`48` Total) & Gameplay Systems (`js/villagers-raids.js`, `js/world-physics.js`, `js/interactive-blocks.js`, `js/advancements.js`, `js/worldedit.js`, `tools/models_v10.py`):**
  - Built & audited 12 new PBR GLB models live in Blender 5.2.5 LTS Vulkan Cycles + Intel OIDN 2.5.1 + Adreno 2× CAS + RIFE v4.6 60 FPS turnaround (`witch`, `ravager`, `strider`, `hoglin`, `cat`, `cave_spider`, `turtle`, `pufferfish`, `wandering_trader`, `llama`, `phantom`, `allay` -> `48/48` GLB models PASS, `0` procedural stubs).
  - Added 6-profession 5-tier Villagers, Wandering Trader, 3–5 wave Village Raids with Ravager, Falling Anvil/Dripstone physics, Concrete Powder hydration, Dripstone Cauldron filling, dynamic Fire Spread, Signs + Glow Ink, Item Frames (8-rot Comparator), Armor Stands, Books/Lecterns, Jukebox (6 discs), Note Blocks (25 pitches × 16 instruments), Campfire 4-slot cooking, Conduit, Respawn Anchor, Redstone Crafter, Fishing, Mineshafts, Igloos (50% secret lab), Swamp Huts, Amethyst Geodes, `216` crafting recipes, **52 Advancements** across 5 tabs, and Creative **WorldEdit** (`//pos1..//undo`).
- **Mobile HUD, RU/EN i18n, Skin Studio & Spatial Audio (`js/i18n.js`, `js/skin-studio.js`, `js/audio.js`, `css/style.css`):**
  - Fixed mobile HUD overlap (chat moved to top-left safe zone, joystick & action buttons raised above hotbar), added HUD scale/opacity/left-handed settings, mobile `F5`/`ADV`/`CAM` quick buttons, RU/EN localization, Skin Studio, 3D HRTF `PannerNode` audio, 16-instrument Note Block synth, 3D thunder, and 6 procedural music discs.
- **Multiplayer v2, GitHub Pages CI & v1.0 Release (`js/net-protocol.js`, `js/net.js`, `database.rules.strict-auth.json`, `.github/workflows/pages.yml`, `sw.js`):**
  - Protocol `v2`, deterministic **Automatic Host Migration** (`electNextHost`), opt-in **WebRTC 3D Proximity Voice Chat** (`PannerNode`, `Permissions-Policy: microphone=(self)`), `?join=CODE` + built-in scannable QR code generator (`generateQrMatrix`), custom Skin Studio multiplayer sync, Firebase Anonymous Auth (with safe compat fallback + `database.rules.strict-auth.json` + `npm run deploy:strict-rules`), `sw.js` (`mc-neon-shell-v25`, `mc-neon-media-v12`), isolated GitHub Pages CI workflow (`.github/workflows/pages.yml`), new `1.0` logo (`assets/logo.webp`), and **`92/92` automated tests PASS**.

## [0.5.2 pre-release] — 2026-12-28 — Real Mechanics Completion, Full WebGL Restore, CSP & Integration Tests

- **Real Gameplay Mechanics Completed (`js/trails-trials.js`, `js/world.js`, `js/entities.js`, `js/main.js`):**
  - **Hopper Item Transfer (`tickHoppers`):** Real 2.5 items/sec (`0.4s` cooldown) item transfer between Chests, Furnaces, and Hoppers (vertical and horizontal chains with persistent flow direction so items never ping-pong), plus Redstone Torch/power locking and delta persistence.
  - **Natural Copper Oxidation in Random Ticks (`world.randomTickBlock`):** Wired unwaxed Copper oxidation directly into `world.tick(dt)` random ticks while preserving Honeycomb wax immunity.
  - **Mountable & Steerable Horses (`stepHorseMount`):** Saddling or right-clicking a saddled horse actually mounts the player (`player.riding = horse`), enabling WASD gallop steering (`9.5` blocks/s), smooth 1-block hill step-up, Space high jump (`vel.y = 12.2`), synced leg animation, and Sneak dismount (replaced the old 90s potion-effect shortcut).
  - **Trial Spawner Full Wave Lifecycle (`TrialSpawnerManager`):** Activation spawns mobs with **zero upfront loot**; rewards (`TRIAL_KEY`, `WIND_CHARGE`, `EMERALD`) eject only after defeating every spawned trial mob, then lock the spawner into a 5-minute cooldown.
  - **Creaking Heart Mechanic (`CreakingHeartManager`):** Spawned Creakings link to the nearest `PALE_OAK_LOG` marked as a Creaking Heart (`meta & 1`), becoming invulnerable with a particle trail pointing toward the Heart until the player shatters the Heart block to crumble all linked Creakings.
- **WebGL Recovery, Offline PWA, Security & CI Hardening (`js/main.js`, `js/mob-assets.js`, `js/net-protocol.js`, `sw.js`, `firebase.json`, `.github/workflows/ci.yml`):**
  - Upgraded `webglcontextrestored` to call `renderer.resetState()`, refresh all 36 cached GLB model textures (`refreshGlbCacheTextures()`), traverse the entire scene (`sky`, `remotePlayers`, `drops.cubeMatCache`, `heldItem`), and mark all loaded chunks dirty.
  - Added pure-JS FIPS 180-4 SHA-256 fallback in `sha256Hex(str, salt)` (per-room salted, works on HTTP and Node 18+ without `crypto.subtle`).
  - Added `Content-Security-Policy` and standard security headers in `firebase.json`; synced `sw.js` (`mc-neon-shell-v22`, `mc-neon-media-v11`) so `.json` (`atlas_manifest.json`) and `.glb` use network-first consistent with `firebase.json`.
  - Fixed `207 -> 234` PBR tile counts in `index.html` and dynamic `atlas_manifest.json` reading in `tools/stats.mjs`; added `npm test` step to `.github/workflows/ci.yml`; expanded automated tests to **`76/76 PASS`** (`25` core incl. full integration suite for Hopper, Copper ticks, Horse mount, Trial Spawner & Creaking Heart) and updated `assets/logo.webp` (`0.5.2 PRE-RELEASE`).

## [0.5 pre-release] — 2026-12-28 — Tricky Trials (1.21), Copper Age, Redstone+, Horses, Raids & Pale Garden Creaking

- **Tricky Trials (`1.21`), Copper Age & Redstone+ (`js/trails-trials.js`, `js/redstone.js`, `js/structures.js`, `js/world.js`):**
  - Added **20 new blocks** (`176..195` -> `195` blocks total): `COPPER_ORE`, `DEEPSLATE_COPPER_ORE`, 4-stage oxidation chain (`COPPER_BLOCK` -> `EXPOSED_COPPER` -> `WEATHERED_COPPER` -> `OXIDIZED_COPPER` with Honeycomb waxing & Axe scraping), `CUT_COPPER`, `COPPER_BULB`/`COPPER_BULB_LIT` (true rising-edge redstone T-flip-flop!), `COPPER_GRATE`, `TUFF`, `TUFF_BRICKS`, `TRIAL_SPAWNER`, `VAULT` (single-use Trial Key loot eruption), `LIGHTNING_ROD`, `OBSERVER` (block-change pulse emitter), `COMPARATOR` (Compare/Subtract + container fill signal), `DISPENSER` (fires Arrows on redstone pulse), `HOPPER`, and `STONECUTTER` (instant 1-to-1 cuts).
  - Added **14 new items** (`359..372` -> `142` items total): `RAW_COPPER`, `COPPER_INGOT`, `WIND_CHARGE` (rocket-jumping & mob knockback + flips levers/bulbs!), `BREEZE_ROD`, `TRIAL_KEY`, `HEAVY_CORE` (crafts Mace!), `HONEYCOMB`, `SADDLE`, `CROSSBOW`, `SPECTRAL_ARROW`, `OMINOUS_BOTTLE`, and 3 Armor Trims (`TRIM_SILENCE`, `TRIM_BOLT`, `TRIM_FLOW` across 7 trim materials via `/trim`), plus **16 new crafting recipes** (`179` recipes total) and **27 new PBR atlas tiles** (`234/256` tiles).
  - Added **3 new landmark structures** (`Trial Chamber`, `Pillager Outpost`, `Woodland Mansion`) with `/locate` support, plus a full **3-Wave Village Raid** system (`RaidManager`, `/raid start`, `Hero of the Village` + Emeralds + Totem + Silence Trim victory rewards) and `/v05kit` / `/oxidize`.
- **6 Brand-New Blender 5.2.5 LTS PBR `.glb` Models (`36` Total Models, `727 KB`):**
  - Added `tools/models_v05.py` building `breeze.glb` (translucent swirling wind vortex + glowing yellow eyes + Wind Charge shooter), `pillager.glb` (Crossbow illager), `vindicator.glb` (Iron Axe raider), `evoker.glb` (gold-trimmed robe, drops Totem of Undying), `horse.glb` (tameable & saddleable chestnut horse with Mounted Gallop boost), and `creaking.glb` (Pale Garden 1.21.4 horror with 3 glowing orange eyes that freezes completely whenever the player looks at it!).
- **Tests, Cinema Branding & Docs Sync:**
  - Expanded automated tests to **`75/75 PASS`** (`24` core incl. full `v0.5` suite + `8` multiplayer + `36` PBR models + `7` texture atlas), updated `0.5 PRE-RELEASE` emblem (`assets/logo.webp`), re-rendered Blender Cycles + Intel OIDN 2.5.1 + Real-ESRGAN 4× cinema key art & title backgrounds with the `v0.5` hero cast, synced all docs/Project Hub, and bumped `sw.js` to `mc-neon-shell-v20` / `mc-neon-media-v10`.

## [0.4.5 pre-release] — 2026-12-28 — Blender 5.2.5 LTS PBR Mob Baking, Cycles+OIDN+ESRGAN Cinema Art & RIFE 60 FPS Turntable

- **Baked PBR Normal & Metallic-Roughness Maps Across All 30 `.glb` Models:**
  - Upgraded `tools/models_blender_core.py` to bake crisp per-texel tangent-space Normal Maps (`A=255`) and glTF `metallicRoughnessTexture` (`G=roughness`, `B=metalness` for gold weapons/armor, tridents, sculk cores & forged iron) into every single one of the `30` `.glb` rigs.
  - Updated `js/mob-assets.js` (`tuneLoadedScene` & `cloneTemplateWithInstanceMaterials`) to keep strict `THREE.NearestFilter` on `normalMap`/`roughnessMap`/`metalnessMap` and preserve GPU textures on instance disposal; updated `tests/models.test.mjs` (`30/30 PASS`, asserting embedded `normalTexture` + `metallicRoughnessTexture`).
- **Blender 5.2.5 LTS Cycles + Intel OIDN 2.5.1 + Real-ESRGAN 4× Cinema Branding:**
  - Added `tools/render_cinema_045.py` importing our live PBR `.glb` hero cast (`player`, `warden`, `iron_golem`, `piglin_brute`, `blaze`, `creeper`, `wolf`, `fox`, `slime`, `pig`, `axolotl`, `shulker`, `ender_dragon`, `wither`, `ghast`) into a twilight voxel diorama rendered with Cycles + Intel OIDN 2.5.1 (`RGB_ALBEDO_NORMAL`) + AgX and upscaled `4×` via Adreno 829 Vulkan `Real-ESRGAN` into `assets/og-cover.jpg` (`1200×675`), `assets/title-bg.webp` (`1440×810`), and `assets/title-bg-portrait.webp` (`810×1440`).
  - Rendered 360° diorama orbit via Cycles + OIDN 2.5.1 and interpolated to **60 FPS** via Adreno 829 Vulkan `RIFE v4.6` (`docs/media/showcase-turntable-60fps.mp4`).
  - Updated `assets/logo.webp` (`0.4.5 PRE-RELEASE`), synced all metadata/docs/Project Hub, and bumped `sw.js` to `mc-neon-shell-v19` / `mc-neon-media-v9`.

## [0.4 pre-release] — 2026-12-28 — Vibrant 1.21.5+ PBR Atlas & 30 Blender 5.2.5 LTS GLB Models

- **All 30 Articulated 3D Models Rebuilt in Blender 5.2.5 LTS (`993a6bb`):**
  - Added modular Blender `bpy`/`bmesh` pipeline (`tools/build_models_blender.py`, `tools/models_blender_core.py`, `tools/models_overworld.py`, `tools/models_extended.py`) with lossless sRGB PNG textures, strict `NEAREST (9728)` glTF samplers, and headless Cycles visual audit contact sheets.
  - Upgraded all `15` classic models (`pig`, `cow`, `sheep`, `chicken`, `zombie`, `skeleton`, `creeper`, `spider`, `wolf`, `villager`, `enderman`, `slime`, `fox`, `iron_golem`, `player`) and converted all `12` previously procedural mobs (`blaze`, `ghast`, `piglin`, `piglin_brute`, `wither_skeleton`, `shulker`, `axolotl`, `drowned`, `squid`, `dolphin`, `guardian`, `elder_guardian`) plus all `3` bosses (`ender_dragon`, `wither`, `warden`) into binary `.glb` rigs (`30` models, `463.2 KB` total).
  - Wired all `30` `.glb` rigs into `js/mob-assets.js` (`BOSS_MODEL_TYPES`, `instantiateBossRig()`, `LidPivot`, `Trident`, `Rod0..7`, `Tentacle0..8`) and `js/boss.js` (GLB hit-flash & Warden emissive soul heartbeat), expanded `tests/models.test.mjs` to `30/30 PASS` (`68/68` total tests), captured live WebGL2 showcase images (`docs/media/mobs-overworld-30.webp`, `mobs-nether-bosses-30.webp`, refreshed `ancient-city-warden.webp`), and bumped `sw.js` to `mc-neon-shell-v18` / `mc-neon-media-v8`.
- **207-Tile Minecraft 1.21.5–1.21.6+ PBR Texture Atlas:**
  - Added deterministic generator `tools/build_texture_atlas.py` producing `atlas_albedo.png` (`53.0 KB`), opaque `atlas_normal.png` (`97.7 KB`, `A=255`), `atlas_height.png` (`36.9 KB`), `atlas_pbr.png` (`29.6 KB`), and `atlas_manifest.json` (`15.8 KB`) tuned against Minecraft 1.21.5+ reference palettes.
  - Replaced legacy 3-file `blockOverrides` with atomic master-atlas loading (`js/textures.js`, `?v=16`), wired `heightTexture` (`js/main.js`, including `webglcontextrestored`), and added per-texel crisp pixel-edge bevel + tangent-space directional sun self-shadowing clamped strictly to `[tileMin, tileMax]` (`js/mesher.js`).
  - Fixed non-greedy `grass_side_overlay` UV projection (`js/mesher.js`), solid `nether_wart_block` mapping (`js/blocks.js`), `stone` horizontal stripes, water polka-dot grid, lava ACES white-out, `nether_portal` bullseyes, softened `cobblestone`/`dirt`/`planks`/`oak_log_side` contrast, ghostly pale Nether `ghast` shading (`js/mob-assets.js`), and calibrated `BIOME_COLORS` (`js/constants.js`).
- **Synchronized Branding, Media, Tests & PWA:**
  - Updated `0.4 PRE-RELEASE` emblem (`assets/logo.webp`), hero key art (`assets/og-cover.jpg`), desktop & mobile title backgrounds (`assets/title-bg*.webp`), `docs/media/` live PBR captures (incl. `pbr-showcase.webp`), SVG diagrams, Project Hub, README, ROADMAP, SECURITY, CITATION, and `sw.js` (`mc-neon-shell-v17` / `mc-neon-media-v7`).
  - Added automated atlas integrity suite `tests/textures.test.mjs` (`7/7 PASS`, wired into `package.json` & `tools/audit.mjs`).

## [0.3.5 pre-release] — 2026-12-25 — Engine Audit Hardening & Release Sync

- **Critical Engine & Rendering Fixes (Full Engine & Security Audit):**
  - Fixed `ReferenceError` on every mob kill (`js/entities.js`), `mob.isGlb` hot-swap bug, immortal 0-HP burning/daylight mobs, and exported `MOB_SPECS`.
  - Restored `Efficiency I–V` mining speed (`js/main.js`), visible `PISTON`/`STICKY_PISTON` full cubes (`js/blocks.js`), `redstone_wire` texture lookup (`js/mesher-core.js`), Gold armor/tool palette (`js/textures.js`), and rain-vs-snow elevation (`SEA_LEVEL + 26` in `js/sky.js`).
  - Disabled dark slate-like `stone.png`, `iron_ore.png`, and `sandstone_side.png` overrides so surface stone, iron ore, and sandstone use clean procedural Minecraft-style tiles.
  - Fixed `CHUNK_CAVE_MASK` clearing (`js/noise.js`), lighting queue `inQueue` dedup & auto-growth + RGB border relight (`js/lighting.js`), safe Nether return portal placement (`js/dimensions.js`), Badlands chunk-seam shift & `beacons.delete()` & sapling `recordDelta` (`js/world.js`), `IMMOVABLE` redstone blocks (`js/redstone.js`), and deterministic `placeRuinedPortal` + grounded End Ship Brewing Stand (`js/structures.js`).
- **GPU Leaks, Physics, Vehicles, Audio & Builder:**
  - Added axis substepping (`<= 0.4` blocks/step) in `js/physics.js` to stop fall/Elytra tunneling through 1-block platforms.
  - Eliminated Trident 5x `BoxGeometry` leak (`js/projectiles.js`), Warden `LineBasicMaterial` leak + wall collision + `EndBossManager` Creative check + Beacon 3D radius (`js/boss.js`), Vehicle `remove()` disposal + Minecart X/Z collision (`js/vehicles.js`), `mob-assets.js` failed-load cache deletion, `cubeMatCache` `.dispose()`, GLSL `pow`/`normalize` NaN guards (`js/mesher.js`), and `DistantHorizons` `hRaw+1.0` & Ring 1 sizing.
  - Fixed `splitSlot()` metadata stripping & Elytra damage protection (`js/inventory.js`), `computeAnvilResult()` `shulkerItems` preservation (`js/enchanting.js`), buried treasure non-dupe & `locateFeature` `cr=0` (`js/living-world.js`), `audio.js` `setMuted()` & `_setLoop` timed stop, `builder.js` sphere cap & `meta` undo, `remote-players.js` 180° yaw flip, and `worldmap.js` `BLOCK.NETHER_BRICKS`.
- **Multiplayer, Storage, PWA, Security & UI:**
  - Aligned `isValidBlockCoord()` to `CHUNK_HEIGHT = 128` (`js/net-protocol.js`).
  - Allowed all 5 `worldType` presets, `players <= maxPlayers`, and `updatedAt <= now + 60000` in `database.rules.json`.
  - Enabled relay forwarding for `time`/`swing`/`mobs`, byte-bounded delta batching (`<= 28KB`), and explicit drop warnings (`js/net.js`).
  - Added `tx.onabort`, surfaced `QuotaExceededError`, and cursor-based `listWorlds()` (`js/storage.js`).
  - Added pinned CDN offline cache (`mc-neon-cdn-v1`), `event.waitUntil()` SWR, `{ ignoreSearch: true }` on `/`, and bumped `SHELL_CACHE` to `mc-neon-shell-v13` (`sw.js`).
  - Escaped `innerHTML` XSS sinks, gated MP client cheat slash commands, preserved metadata on modal close/right-click/shift-click, added shulker right-click `filterFn`, fixed `#hud` stacking context, and raised `#webgl-lost-modal` to `z-index: 100`.
- **Tooling, CI, Tests & Docs:**
  - Fixed `tools/stats.mjs` `MOB_SPECS` parsing with `>0` assertion, removed dead `registerHooks` stub in `tests/core.test.mjs` for Node `20` compatibility, added regression test suite (`23/23`), added Node `20`/`22` matrix in `.github/workflows/ci.yml`, and updated `SECURITY.md`, `docs/DEVELOPMENT.md`, `docs/ARCHITECTURE.md`, `docs/COMMANDS.md`, and `ROADMAP.md`.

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
- Expanded procedural block textures (`js/textures.js`, `+2,040` lines), added PBR normal/roughness fragment shader (`js/mesher.js`), upgraded sky dome & water (`js/sky.js`), 3D held items, and mob skins.

## [Alpha 0.0.2] — 2026-12-24 — Dual-Transport P2P Multiplayer (`aede1c8`)
- Added real host-authoritative multiplayer (`16` files, `+3,888` lines): **WebRTC P2P DataChannels** primary + **Firebase RTDB relay** fallback (`js/net.js`, `js/net-protocol.js`, `js/remote-players.js`, `database.rules.json`).
- Public server browser, 6-char room codes, `?room=CODE` invite links, optional SHA-256 room passwords, 3D armor/held-item sync, shared chests/furnaces/mobs/drops/TNT, PvP toggle, TAB ping/transport player list, and `tests/multiplayer.test.mjs`.

## [Alpha 0.0.1] — 2026-12-24 — Initial WebGL2 Voxel Sandbox (`5e7ecf4`)
- First playable release (`23` files, `8,651` lines): `16×96×16` chunks, `SEA_LEVEL = 34`, `9` biomes (`plains`, `forest`, `birch_forest`, `taiga`, `desert`, `mountains`, `swamp`, `ocean`, `beach`), `54` blocks, `4` tool tiers, iron/diamond armor, `45+` crafting recipes + Recipe Book, Furnace (`FURNACE_LIT`), Chests, chain-reaction TNT.
- `8` blocky mob types with AI, dropped items with magnetic pickup, particles, 24,000-tick day/night sky dome, clouds, stars, rain/snow, procedural Web Audio SFX, 4-corner AO + BFS light propagation, `IndexedDB` saves, desktop + Android touch controls, and `tests/core.test.mjs`.
