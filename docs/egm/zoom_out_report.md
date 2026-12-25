# Stage 5 — Initial Zoom Out & Inventive Catalyst Report

**Targets:** `docs/ARCHITECTURE.md`, `ROADMAP.md`  
**Reviewers:** `egm-zoom-out` (Stage 5A), `egm-inventive-catalyst` (Stage 5B)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-zoom-out` (Stage 5A) | `completed` |
| `egm-inventive-catalyst` (Stage 5B) | `completed` |

---

## Part A — Zoom Out Review (`zoom-out-standard.md`)

**Verdict: FAIL** (2 Blockers, 5 Majors, 2 Nits)

### 1. Unverified & Broken "Deterministic" Metrics Presented as Source Facts — Severity: Blocker
- **Affected Scope:** `ROADMAP.md:9, 22`, `docs/project-stats.json`, `tools/stats.mjs`, `docs/assets/parity-matrix.svg`
- **Simplicity Rationale:** `js/entities.js:7` declares unexported `const MOB_SPECS = {`, while `tools/stats.mjs:204` matches `/export\s+const\s+MOB_SPECS\s*=/`, emitting `mobSpecCount: 0`, `proceduralMobsCount: 0`, `mobTypes: []`, and `proceduralMobs: []`. `15 .glb rigs` also counts `player.glb` (`14` mob GLBs). Parity percentages (`80%–95%`), `bosses: 3`, `atlasSlotsUsed: 206`, and benchmarks in `stats.mjs` are hardcoded literals, and `parity-matrix.svg` shows only 8 of 12 domains.

### 2. Missing Runtime Dependencies, Security Model, Storage Fallbacks & Broken Cross-Layer Invariants — Severity: Blocker
- **Affected Scope:** `docs/ARCHITECTURE.md` (intro, `System Dataflow`, `Module Boundary Rule`, `Dual-Cache PWA & Persistence`)
- **Simplicity Rationale:** Omits the third runtime CDN dependency (`gstatic.com/firebasejs/11.1.0/{firebase-app,firebase-database}.js`), Google STUN servers, `localStorage` fallback/settings/MP prefs, and `database.rules.json` (zero auth, public `passHash`, unvalidated `sig`/`relay` keys, missing `players <= maxPlayers`, and `worldType` rejecting `amplified`/`islands`/`skyblock`). Also omits `net-protocol.js:isValidBlockCoord` (`y < 96` vs `CHUNK_HEIGHT=128`) and conflates all 27 non-`three` modules as DOM/GPU-free (only 16 `pure-core` modules are).

### 3. Roadmap Prioritizes Speculative Feature Waves Over Broken Current Invariants — Severity: Major
- **Affected Scope:** `ROADMAP.md` (`Upcoming Milestones`: `0.3.0`–`1.0.0`)
- **Simplicity Rationale:** `0.3.0` omits active contract bugs (`database.rules.json` `worldType` + `passHash`, `isValidBlockCoord` `y < 96`, `stats.mjs` zeroed mobs) and four god modules (`textures.js` 3,205L, `main.js` 2,922L, `ui.js` 2,391L, `world.js` 1,738L — ~38.8% of JS LOC).

### 4. Speculative WebGPU Compute Meshing Backend (Premature Optimization / YAGNI) — Severity: Major
- **Affected Scope:** `ROADMAP.md:13, 50`
- **Simplicity Rationale:** CPU greedy meshing measures `10.26 ms/chunk` (`10.5 MB` heap per `project-stats.json`), while automated headless WebGL2 regression testing does not yet exist. Defer WebGPU until a concrete bottleneck justifies a second backend.

### 5. Duplicated Manual Sources of Truth & Brittle Exact-Count Architecture Gates — Severity: Major
- **Affected Scope:** `docs/ARCHITECTURE.md`, `ROADMAP.md`, `tools/{deps,doctor,stats,audit}.mjs`
- **Simplicity Rationale:** `ARCHITECTURE.md` manually duplicates 38 module LOCs (already drifted on `storage.js` and `main.js`) and `sw.js` cache tags. `PURE_CORE_MODULES` and deploy ignore lists are duplicated across 3–4 files. Hardcoding exact counts (`27`/`11`) breaks `doctor`/`deps`/`audit` whenever a god module is cleanly decomposed. Gate invariants, not raw file counts.

### 6. Altitude Drop into Implementation Weeds — Severity: Major
- **Affected Scope:** `docs/ARCHITECTURE.md` (`Complete 38-Module Inventory`)
- **Simplicity Rationale:** Internal queue caps (`Q_CAP=98304`), individual LUT names, SFX names, and helper symbols clutter the high-level architecture doc while omitting dependency layering rules, `main.js` orchestration, multiplayer authority, and recovery flows.

### 7. Release-Timeline Module Naming & Duplicated Domain Logic — Severity: Major
- **Affected Scope:** `docs/ARCHITECTURE.md:79-80`, `js/living-world.js`, `js/inventory.js`
- **Simplicity Rationale:** `"0.3 pre-release helpers"` and `"Beta 0.2.5 helpers"` create grab-bags rather than stable domain boundaries; `isWearingGoldArmor` is already duplicated between `living-world.js` (`GOLD_ARMOR_IDS`) and `inventory.js` (`isGoldArmor`).

### 8. Stale/Imprecise Gate Ownership & Worker Lifecycle — Severity: Nit
- **Affected Scope:** `docs/ARCHITECTURE.md` (`Module Boundary Rule`, `mesher.js`, `Web Worker Transferable Lifecycle`)
- **Simplicity Rationale:** `doctor.mjs` also checks `27/11` and cycles; `audit.mjs` runs `deps.mjs`. Worker pool lives in `js/main.js`, not `js/mesher.js`. Payload field is `epoch` (not `dimEpoch`) with `cx`/`cz` inside `vol`. Inline scratch pool applies to main thread, not worker transfers.

### 9. Unbounded "99% Gameplay Parity" Framing & `"0 npm dependencies"` Distinction — Severity: Nit
- **Affected Scope:** `ROADMAP.md:1, 3`
- **Simplicity Rationale:** Define acceptance criteria and distinguish `0` npm/build dependencies from the `3` pinned CDN runtime dependencies (`three`, `simplex-noise`, `firebasejs`).

---

## Part B — Inventive Catalyst Review (TRIZ)

**Findings:** 8 false compromises (5 Major, 3 Nit)

### 1. Off-Thread Meshing vs. Main-Thread Terrain Gen, Lighting & Buffer Churn — Severity: Major
- **Affected Scope:** `ARCHITECTURE.md` (*System Dataflow*, *Web Worker Transferable Lifecycle*); `main.js:1164-1225, 2314-2364`; `mesher-core.js:420-440`; `mesh-worker.js:19-47`
- **False Compromise:** Workers handle meshing only (capped at `2`), while generation (`4.17 ms`) + lighting (`0.78 ms`) = `4.95 ms/chunk` stays synchronous on the main thread (exceeding the `4.5 ms` frame budget), and `packChunkVolume()` allocates ~`283.8 KB` one-way per chunk without buffer recycling or a wall-clock cap on the worker dispatch loop (`main.js:2356-2358`).
- **Proposed Resolution:** **Segmentation + Inversion + Preliminary Action + Dynamics** — Move pure-JS worldgen + lighting into workers with main-thread delta overlay; return input `vol` buffers in `meshed` replies for reuse; size worker pool dynamically with mobile thermal caps.
- **Secondary Liabilities:** Cross-worker structure/relight coordination, higher idle worker heap + pooled RAM, async edit reconciliation.

### 2. 8-Bit Block ID (`< 200`) & 256-Slot Atlas Ceiling vs. `0.4.0–1.0.0` Roadmap — Severity: Major
- **Affected Scope:** `constants.js:229-232`, `blocks.js:1150-1198`, `textures.js:6`, `mesher.js:126-130`, `ROADMAP.md`
- **False Compromise:** Only `24` block IDs remain below `ITEM.STICK=200` (`isBlock` checks `id < 200`, `Uint8Array(256)` LUTs, `id & 0xff` in `MASK_K1`) and `50` atlas slots remain (`206/256`, GLSL hardcodes `mod(ti, 16.0)`, `0.0625`, `0.0609`). Copper oxidation, Trial Chambers, Woodland Mansions, and automation redstone exceed this headroom.
- **Proposed Resolution:** **Segmentation + Extraction** — Separate block IDs/states from item IDs (or widen chunk/LUT storage with palette compression) and move to `TEXTURE_2D_ARRAY` or uniform-driven atlas grid dimensions.
- **Secondary Liabilities:** `Uint16Array` doubles raw chunk block memory (`32 KB -> 64 KB`) unless palette-compressed; `TEXTURE_2D_ARRAY` requires shader/UV refactor and mobile `MAX_ARRAY_TEXTURE_LAYERS` checks.

### 3. Unauthenticated Serverless RTDB vs. Room Security, Preset Parity & NAT Relay — Severity: Major
- **Affected Scope:** `database.rules.json:1-122`, `index.html:184-190`, `constants.js:469`, `ROADMAP.md`
- **False Compromise:** "Zero backend servers" treated as requiring unauthenticated rules, public `passHash`, `worldType` rejecting 3 of 5 presets, and future dedicated relay VPS servers.
- **Proposed Resolution:** **Beforehand Cushioning + Intermediary + Cheap Dispensables** — Firebase Anonymous Auth binding `auth.uid`, challenge/HMAC or tiny ephemeral function for password check, rules synced to `WORLD_PRESETS`, ephemeral managed TURN credentials instead of persistent relay servers.
- **Secondary Liabilities:** Extra async auth bootstrap step, password handshake latency, managed TURN bandwidth quota/cost.

### 4. Monolithic Whole-World Autosave & Silent `localStorage` Quota Loss — Severity: Major
- **Affected Scope:** `main.js:1505-1531, 2905-2911`, `world.js:1643-1673`, `storage.js:76-82, 116-128`
- **False Compromise:** Every 30s autosave exports and rewrites all 3 dimensions into one `IndexedDB` record (`O(total_lifetime_edits)`), and `localStorage` fallback swallows `QuotaExceededError` silently.
- **Proposed Resolution:** **Segmentation + Blessing in Disguise** — Split `IndexedDB` v2 into `worlds` metadata + incremental `chunkDeltas` store keyed by `[worldId, dim, chunkKey]`; surface quota failures as UI warning + one-click export backup.
- **Secondary Liabilities:** `v1 -> v2` migration, multi-store transaction coordination, snapshot assembly adapter for multiplayer joins.

### 5. Zero-Build Monoliths, Hardcoded `27/11` Count Gate & Triplicated Lists — Severity: Major
- **Affected Scope:** `deps.mjs:15-34`, `stats.mjs:23-40, 83-118`, `audit.mjs:142-177`, `firebase.json:5-35`
- **False Compromise:** God modules (`textures.js`, `main.js`, `ui.js`, `world.js` = ~38.8% LOC) are frozen in place by brittle `27/11` count checks and duplicated allow/ignore lists.
- **Proposed Resolution:** **Segmentation + Extraction** — Replace exact counts with invariant-based folder rules (`js/core/`, `js/shell/`, `js/render/`), read `firebase.json:hosting.ignore` as single source of truth, split god modules incrementally without a bundler.
- **Secondary Liabilities:** More unbundled ESM requests on cold uncached load (mitigate via `modulepreload`/manifest SW caching); one-time relative import sweep.

### 6. Dual-Cache PWA (`sw.js`) Header Conflict & Manual Version Bumps — Severity: Nit
- **Affected Scope:** `sw.js:1-65`, `firebase.json:37-74`
- **False Compromise:** `network-first` revalidates 38+ files per launch; `.glb` has `no-cache, must-revalidate` in `firebase.json` contradicting `sw.js` cache-first; `assets/**` `max-age=86400` causes background refresh to hit HTTP cache instead of origin.
- **Proposed Resolution:** **Preliminary Action + Beforehand Cushioning + Intermediary** — Use `tools/release-manifest.mjs` content-hash manifest so only manifest + `index.html` revalidate and hashed assets serve cache-first; align `.glb` header or fetch `{ cache: 'no-cache' }`.
- **Secondary Liabilities:** One extra CI/pre-deploy manifest artifact and tab revision pinning until reload.

### 7. Monolithic `docs/project-stats.json` Coupling & Silent Regex Drift — Severity: Nit
- **Affected Scope:** `tools/stats.mjs:212-215, 263`, `js/entities.js:7`, `docs/project-stats.json:33-34`
- **False Compromise:** Coupling volatile per-file LOC, regex-scraped metrics (silently `0`), hardcoded constants, and editorial roadmap prose under a strict byte-equality gate.
- **Proposed Resolution:** **Extraction + Self-Service** — Separate editorial JSON from machine-generated counters; assert dynamic counters `> 0`; exclude volatile LOC from strict commit-blocking checks.
- **Secondary Liabilities:** Hub fetches two JSON files (or merges at publish time) and requires explicit invariant assertions.

### 8. Raw WebGL2 GLSL Coupling vs. `1.0.0` WebGPU Backend Vision — Severity: Nit
- **Affected Scope:** `js/mesher.js:11-334`, `js/distant-horizons.js:30-70`, `ROADMAP.md`
- **False Compromise:** Planning WebGPU as a drop-in `1.0.0` feature while raw GLSL `ShaderMaterial` pipelines are tightly coupled to CPU vertex packing.
- **Proposed Resolution:** **Extraction + Inversion** — Isolate chunk material & buffer upload behind an adapter interface (evaluate TSL/`NodeMaterial` only when WebGPU is prioritized).
- **Secondary Liabilities:** Larger CDN bundle and mobile WebGPU driver fragmentation requiring WebGL2 fallback anyway.
