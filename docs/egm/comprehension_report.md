# Stage 6 — Comprehension Test Report

**Targets:** `docs/ARCHITECTURE.md`, `ROADMAP.md`  
**Reviewer:** `egm-comprehension` (strict isolation — zero `GoldfishContext`, zero document standard)  
**Status:** `completed`

## What this proposes
Together, these two documents lay out the architecture of Minecraft Neon Edition (`ARCHITECTURE.md`, descriptive rather than proposing major architectural changes) and a four-stage roadmap (`ROADMAP.md`) taking the game from `0.3 pre-release` toward 99% gameplay parity with modern Minecraft (`1.18–1.21+`). `0.3.0` focuses on stabilizing the current release by fixing Deepslate/Sandstone cavern seams, improving narrow-portrait mobile touch HUD ergonomics, maintaining GitHub Actions CI, and promoting `v0.3.0-pre`. `0.4.0` plans Trial Chambers, the Breeze mob/Wind Charge, Pillager Outposts/Village Raids, and Woodland Mansions; `0.5.0` plans Horses, Armor Trims, Copper oxidation/lightning rods, and automation redstone; and `1.0.0` plans a resource-pack loader, remaining structures, headless Chromium WebGL2 regression tests, and optional WebGPU evaluation.

## How the existing system works, per this document
Minecraft Neon Edition is a browser-based, zero-build native ES-module WebGL2 voxel sandbox pinning `three@0.170.0` and `simplex-noise@4.0.3` via an HTML `importmap` while claiming `0` npm dependencies. Its 38 modules under `js/` are split into 27 pure-JS modules without `three` imports (16 core simulation/data/protocol modules enforced by `npm run doctor` and `npm run audit`, plus 11 shell/audio/input/persistence/worker modules) and 11 Three.js rendering/scene/entity modules, with zero cycles enforced by `npm run deps`. Terrain meshing packs chunk data plus a 1-block neighbor border (`18×volH×18`) in `js/mesher.js` and dispatches Transferable typed arrays to up to 2 `js/mesh-worker.js` workers executing `buildChunkMeshDataFromVolume()` (or an inline fallback), which return zero-copy `38 B/vert` buffers tagged with `{ cx, cz, version, dimEpoch }` so stale results are dropped. Multiplayer uses WebRTC P2P DataChannels alongside Firebase RTDB (described variously as signaling/room discovery, dual-transport, and fallback) with room codes and SHA-256 passwords, while offline support and persistence rely on a dual-cache service worker (`mc-neon-shell-v11` network-first, `mc-neon-media-v3` cache-first) and `IndexedDB` (`MinecraftNeonDB`, store `worlds`).

---

## Findings

### Blockers

1. **Severity**: Blocker
   **Affected Scope**: [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L44-L48), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L122-L127) (`System Dataflow` vs `Web Worker Transferable Lifecycle`)
   **Discrepancy Description & Rationale**: The Mermaid diagram directly contradicts the prose lifecycle and misrepresents dataflow. Line 47 draws `CORE_M` (`mesher-core.js`, a pure module with zero worker orchestration) sending `Transferable ArrayBuffers` to `WRK` (`mesh-worker.js`), and line 48 draws `WRK` sending geometry to `MESH_M` (`js/mesher.js`), with no edge from `MESH_M` to `WRK`. The prose (line 124) says the main thread `js/mesher.js` packs and dispatches volumes to `js/mesh-worker.js`, which wraps `buildChunkMeshDataFromVolume()` from `mesher-core.js` (line 99). Lines 44–46 also depict a linear pipeline `MAIN --> GEN --> SIM --> CORE_M`, mixing module dependencies with runtime flow, and the diagram omits 11 of 38 modules—including `js/textures.js` (3,205 lines, largest file), `js/physics.js`, `js/inventory.js`, `js/audio.js`, `js/builder.js`, `js/worldmap.js`, `js/hud-icons.js`, `js/firebase-config.js`, `js/projectiles.js`, and `js/vehicles.js`.

2. **Severity**: Blocker
   **Affected Scope**: [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L3), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L97), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L129-L132) (`Dual-Cache PWA & Persistence`)
   **Discrepancy Description & Rationale**: Offline PWA launch is unexplained and appears broken from the text. `mc-neon-shell-v11` covers `/`, `.html`, `.js`, `.css`, and `.webmanifest`, and `mc-neon-media-v3` covers `.glb`, `.mp3`, `.png`, `.webp`, and `.jpg`, while line 3 states runtime dependencies (`three@0.170.0`, `simplex-noise@4.0.3`) load from CDN via `importmap`, and line 97 introduces Firebase Web SDK (absent from the `importmap` list). Neither doc explains whether CDN scripts are cached by `sw.js` for offline use, how Firebase SDK loads, or what happens offline without cached CDN origins.

3. **Severity**: Blocker
   **Affected Scope**: [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L36), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L88), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L97), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L100), [ROADMAP.md](file:///storage/emulated/0/Documents/minecraft-neon/ROADMAP.md#L15) (`P2P Multiplayer & RTDB`)
   **Discrepancy Description & Rationale**: Firebase RTDB's architectural role is contradictory across the two documents: `js/firebase-config.js` says "RTDB signaling and room discovery," `js/net.js` says "Dual-transport WebRTC P2P + Firebase RTDB multiplayer session host/client & delta sync," and `ROADMAP.md` says "Firebase RTDB fallback" while simultaneously listing "Dedicated relay servers for strict symmetric NATs" as a remaining gap (unclear if RTDB relays gameplay traffic or not). Core multiplayer mechanics referenced—host/client authority, delta sync conflict handling, room code format, SHA-256 password verification flow (client-side vs RTDB rules), and binary vs JSON message split/state quantization in `net-protocol.js`—are completely undefined.

---

### Majors

4. **Severity**: Major
   **Affected Scope**: [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L57-L65), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L69-L104) (`Module Boundary Rule`)
   **Discrepancy Description & Rationale**: Line 65 conflates "zero `from 'three'` imports" with "no DOM or GPU dependencies." Of the 27 pure-JS modules, at least `js/ui.js`, `js/controls.js`, `js/storage.js`, `js/audio.js`, and `js/worldmap.js` inherently rely on browser/DOM/Web APIs (IndexedDB, Canvas, Web Audio, input events); a fresh reader cannot tell which modules are truly Node/Worker-safe. Moreover, the document never explains why only 16 of the 27 pure-JS modules are in the "Enforced Gate" for `npm run doctor`/`audit` (e.g., `js/net-protocol.js` is gated while `js/physics.js` is not) or what happens if an ungated module imports `three`.

5. **Severity**: Major
   **Affected Scope**: [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L3), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L60), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L65), [ROADMAP.md](file:///storage/emulated/0/Documents/minecraft-neon/ROADMAP.md#L3), [ROADMAP.md](file:///storage/emulated/0/Documents/minecraft-neon/ROADMAP.md#L9), [ROADMAP.md](file:///storage/emulated/0/Documents/minecraft-neon/ROADMAP.md#L31)
   **Discrepancy Description & Rationale**: Zero-build/`0` npm dependencies phrasing clashes with undefined `npm run` tooling and missing prerequisites. `ARCHITECTURE.md` references `npm run doctor`, `npm run audit`, `npm run deps`, `tests/*.test.mjs`, and `tools/bench.mjs`; `ROADMAP.md` references `npm run stats` (`docs/project-stats.json`) and `.github/workflows/ci.yml`—none are defined or explained inline, and no Node version, local HTTP server requirement (ES modules, Workers, and Service Workers fail on `file://`), or Firebase project setup prerequisite is stated. Clarify that `0` npm dependencies refers to `node_modules`/runtime bundles (versus CDN `importmap` packages and Node built-in dev scripts).

6. **Severity**: Major
   **Affected Scope**: [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L48), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L78), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L124-L127), [ROADMAP.md](file:///storage/emulated/0/Documents/minecraft-neon/ROADMAP.md#L13) (`Web Worker Transferable Lifecycle`)
   **Discrepancy Description & Rationale**: The meshing binary contract is underspecified and internally murky:
   - `38 B/vert` is highlighted three times, yet `38` is not divisible by 4, conflicting with a naive reading of line 48's `Zero-copy Float32/Uint8/Uint32`. Per-attribute layout and how transparent/water/cutout meshes and index buffers are returned are omitted.
   - `Pass A custom models` and `Pass B lossless 2D greedy meshing` (line 78) do not define what "custom models" or "lossless" mean (which vertex attributes/lighting must match for quads to merge).
   - Typed array schemas (`blocks`, `meta`, `power`, `light`, `lightRGB`, `biomeIdx`, line 124), `dimEpoch` and `version` invalidation semantics (line 126), the worker pool cap rationale ("up to 2"), and inline fallback trigger/error-recovery conditions (line 111 vs lines 124–127) are undefined.

7. **Severity**: Major
   **Affected Scope**: [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L73), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L77-L78), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L124), [ROADMAP.md](file:///storage/emulated/0/Documents/minecraft-neon/ROADMAP.md#L14), [ROADMAP.md](file:///storage/emulated/0/Documents/minecraft-neon/ROADMAP.md#L16)
   **Discrepancy Description & Rationale**: Core world/voxel coordinates and lighting representations are undefined or inconsistent:
   - Chunk height uses three labels without relating them: `CHUNK_HEIGHT` (`128`), `H` (`18×H×18`, line 78), and `volH` (`18×volH×18`, line 124). Horizontal chunk size (`16×16`) and Y coordinate bounds (implied `0..127` from `SEA_LEVEL = 58` and `y <= 23`) are never stated explicitly, nor why height is `128` while targeting parity with Minecraft `1.18–1.21+` (`384`).
   - `js/lighting.js` (line 77) says "Packed 1-`Int32` BFS skylight/blocklight/RGB light (`Q_CAP = 98304`)," while line 124 transfers `light` and `lightRGB` as separate arrays; it is unclear whether `1-Int32` refers to queue entries or voxel values, and `Q_CAP = 98304` overflow behavior is unspecified.
   - `4×4×4` `fillChunkCaveMask()` / `4×4×4 cave mask` does not specify whether `4×4×4` denotes voxel cell resolution or grid dimensions per chunk.

8. **Severity**: Major
   **Affected Scope**: [ROADMAP.md](file:///storage/emulated/0/Documents/minecraft-neon/ROADMAP.md#L9-L24) (`12-Subsystem Parity Matrix`)
   **Discrepancy Description & Rationale**: Line 9 claims "Counts below are verified deterministically from source via `npm run stats` (`docs/project-stats.json`)," directly above subjective-looking parity percentages (`95%` down to `80%`) with no stated formula, rubric, or source for those percentages. Readers cannot tell what is deterministically computed versus manually estimated, or what separates e.g. `88%` from `99%`.

9. **Severity**: Major
   **Affected Scope**: [ROADMAP.md](file:///storage/emulated/0/Documents/minecraft-neon/ROADMAP.md#L13-L24), [ROADMAP.md](file:///storage/emulated/0/Documents/minecraft-neon/ROADMAP.md#L26-L50) (`12-Subsystem Parity Matrix` vs `Upcoming Milestones`)
   **Discrepancy Description & Rationale**: The "Remaining Gaps to 99%" column is disconnected from `Upcoming Milestones`. Numerous listed gaps—Pale Garden Creaking, Swamp Mangroves, Ice Spikes, Amethyst bud growth, Stonecutter, Loom, Cartography Table, Conduits, Bubble columns, Turtle/Pufferfish AI, Endermite spawns, Chorus plant growth, Crossbows, Sweeping Edge, Spectral Arrows, Striders, Hoglins/Zoglins, Respawn Anchor, Donkeys/Llamas, Villager professions, and TURN/dedicated relay servers—are not assigned to any milestone (`0.3.0`–`1.0.0`). Conversely, `1.0.0` lists Igloos, Ocean Ruins, and Swamp Huts, which do not appear in the matrix's remaining-gaps column, and there are no milestone exit criteria, timelines, or effort estimates.

10. **Severity**: Major
    **Affected Scope**: [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L76), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L102), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L104), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L133) (`Dual-Cache PWA & Persistence`)
    **Discrepancy Description & Rationale**: Persistence semantics are ambiguous: `world.js` mentions "save snapshots" and `storage.js` mentions "multi-dimension block edits... while remaining backwards-compatible with earlier save snapshots," without clarifying whether worlds persist sparse edit deltas over deterministic worldgen (and what happens when terrain generation changes across releases) versus full chunks, nor how "earlier save snapshots" are migrated. `worldmap.js` mentions "waypoint persistence" without specifying whether it uses `MinecraftNeonDB` (line 133) or a separate store (e.g., `localStorage`), and multiplayer save ownership is unaddressed.

11. **Severity**: Major
    **Affected Scope**: [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L110), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L79), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L81-L82), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L101), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L113), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L115), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L120)
    **Discrepancy Description & Rationale**: Runtime simulation orchestration is absent. `js/main.js` lists "Application loop" (line 110) without explaining fixed vs variable tick rates, update ordering, or who drives `fluids.js`, `redstone.js`, `physics.js`, `entities.js`, `boss.js`, and `vehicles.js` (e.g., whether boat/minecart physics lives in `vehicles.js` or `physics.js`). Similarly, the "vibration router" (`main.js:110`) has no explanation connecting `living-world.js`'s "silent/sculk vibration rules" (line 79) to `WardenBossManager` (`boss.js:115`) and `audio.js`'s sculk/Warden SFX (line 94).

12. **Severity**: Major
    **Affected Scope**: [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L110), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L111-L112), [ROADMAP.md](file:///storage/emulated/0/Documents/minecraft-neon/ROADMAP.md#L13), [ROADMAP.md](file:///storage/emulated/0/Documents/minecraft-neon/ROADMAP.md#L47)
    **Discrepancy Description & Rationale**: Multiple project-specific features are named without definition or cross-document alignment:
    - `Beer-Lambert water` (`ROADMAP.md:13`) is never defined or mentioned in `ARCHITECTURE.md` (not even under `js/mesher.js`'s "custom chunk shader").
    - `PNG overrides` (`ARCHITECTURE.md:112`) already exists in `js/textures.js`, yet `ROADMAP.md:47` lists "Custom resource-pack loader (JSON manifest + PNG atlas overrides)" as a `1.0.0` feature without explaining the difference or current override path/contract.
    - `window.__MC_GAME__` QA hooks (`ARCHITECTURE.md:110`) are unlinked and undocumented (no schema, consumer, or note on whether they remain exposed in production).

---

### Nits

13. **Severity**: Nit
    **Affected Scope**: [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L79-L80), [ROADMAP.md](file:///storage/emulated/0/Documents/minecraft-neon/ROADMAP.md#L7), [ROADMAP.md](file:///storage/emulated/0/Documents/minecraft-neon/ROADMAP.md#L28), [ROADMAP.md](file:///storage/emulated/0/Documents/minecraft-neon/ROADMAP.md#L31-L32)
    **Discrepancy Description & Rationale**: Version labels drift without explanation: `0.3 pre-release`, `v0.3.0-pre`, and `0.3.0 — Living World Stable *(current)*` all appear in `ROADMAP.md` (and `GitHub Actions CI active` sits inside an upcoming milestone list, making it unclear if `0.3.0` is live or pending). In `ARCHITECTURE.md`, `living-world.js` and `endgame.js` are tagged with unexplained historical milestones (`0.3 pre-release helpers`, `Beta 0.2.5 helpers`) while the other 36 modules carry no version tag.

14. **Severity**: Nit
    **Affected Scope**: [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L113-L114), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L119), [ROADMAP.md](file:///storage/emulated/0/Documents/minecraft-neon/ROADMAP.md#L22)
    **Discrepancy Description & Rationale**: Asset directory paths and mob/boss ownership are unclear: neither doc states where the `15` `.glb` rigs, `player.glb`, or `44` MP3 samples live; `mob-assets.js` (`.glb` loader with procedural rigs for Nether, Ocean & End mobs) overlaps vaguely with `entities.js` (`15` `.glb` + `12` procedural); and `ROADMAP.md:22` (`15 .glb rigs + 12 procedural ... + 3 bosses`) does not clarify whether the 3 bosses are additive (`30` total) or subsets of the `27`.

15. **Severity**: Nit
    **Affected Scope**: [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L113), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L117), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L118), [ROADMAP.md](file:///storage/emulated/0/Documents/minecraft-neon/ROADMAP.md#L13)
    **Discrepancy Description & Rationale**: Unexplained numeric/naming shorthands:
    - `240 -> 1 draw call` (`entities.js:113`) and `42 -> 1 draw call` (`sky.js:117`) omit what `240` and `42` count (presumably particle instances and cloud tiles/boxes).
    - `Distant Horizons` (`ROADMAP.md:13`) is capitalized without clarifying it refers to this repo's `js/distant-horizons.js` LOD rings (not the third-party Minecraft mod), and active chunk radius / LOD ring distances are omitted (`ARCHITECTURE.md:118`).

16. **Severity**: Nit
    **Affected Scope**: [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L76), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L81), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L94-L95), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L115), [ARCHITECTURE.md](file:///storage/emulated/0/Documents/minecraft-neon/docs/ARCHITECTURE.md#L131-L132)
    **Discrepancy Description & Rationale**: Terse module-row terms lacking brief inline context: `packChunkKey` format (`world.js:76`), `drop-seeking BFS` distance/rule and `waterlogged protection` (`fluids.js:81`), `44 MIT MP3 samples` (presumably MIT-licensed, not an acronym) and `14-ray reverb` (`audio.js:94`), `/fill`, `/sphere`, `/pyramid` chat/mode context (`builder.js:95`), why `Beacon sky beams` live in `boss.js:115` rather than alongside `endgame.js`'s Beacon helpers, and whether `mc-neon-shell-v11` evicts older `mc-neon-shell-*` caches like `mc-neon-media-v3` does (plus cache-version bump workflow).

17. **Severity**: Nit
    **Affected Scope**: [ROADMAP.md](file:///storage/emulated/0/Documents/minecraft-neon/ROADMAP.md#L14), [ROADMAP.md](file:///storage/emulated/0/Documents/minecraft-neon/ROADMAP.md#L16), [ROADMAP.md](file:///storage/emulated/0/Documents/minecraft-neon/ROADMAP.md#L20-L21), [ROADMAP.md](file:///storage/emulated/0/Documents/minecraft-neon/ROADMAP.md#L29-L30), [ROADMAP.md](file:///storage/emulated/0/Documents/minecraft-neon/ROADMAP.md#L38)
    **Discrepancy Description & Rationale**: Minor clarity/consistency items in `ROADMAP.md`:
    - `19` biomes (`14` Overworld + `5` Nether) does not say whether The End has biomes counted elsewhere or none.
    - `Amethyst bud growth cycles` (line 16) does not indicate whether amethyst geodes currently exist.
    - `Totem` is listed as live (line 20) while `0.4.0` plans "organic Totem of Undying progression" (line 38) without explaining how it is currently obtained.
    - `piglin_brute` (line 21) mixes a raw code ID with display names.
    - Lines 29–30 ("remaining Deepslate/Sandstone cavern seam edge cases", "narrow portrait viewports") lack concrete definitions, target widths, or linked issues.
