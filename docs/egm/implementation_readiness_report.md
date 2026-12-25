# Stage 9 — Implementation Readiness, Test Infrastructure & Ops Style Report

**Targets:** `ROADMAP.md`, `docs/DEVELOPMENT.md`, `docs/DEPLOY.md`, `docs/BENCHMARKS.md`, `docs/ARCHITECTURE.md`, `tests/*.test.mjs`  
**Reviewers:** `egm-implementation-readiness` (9A), `egm-codebase-details` (9B), `egm-style` (9C)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-implementation-readiness` (Stage 9A) | `completed` |
| `egm-codebase-details` (Stage 9B) | `completed` |
| `egm-style` (Stage 9C) | `completed` |

---

## Stage 9A — Implementation Readiness (`implementation-readiness-standard.md`)

**Verdict: FAIL** (5 Blockers, 7 Majors, 2 Nits)

### Blockers
1. **Milestones `0.3.0–1.0.0` lack file allowlists, schemas, IDs, phase checkpoints & test plans** — `ROADMAP.md`. Specifically: `0.3.0` omits seam seed/coords, HUD breakpoints, and coordinated `displayVer` version edits (`package.json` -> `index.html` -> `manifest.webmanifest` -> `README.md` -> `tools/stats.mjs` -> `sw.js`); `0.4.0` omits Trial Chambers/Vault schema, Breeze, Raid FSM, Mansion, rig/MP decisions; `0.5.0` omits Horse/Armor Trim/Copper encoding/Lightning Rod/Redstone+ specs; `1.0.0` omits resource-pack schema, E2E runner under `0` npm deps, and WebGPU exit criteria.
2. **Only 24 free block IDs remain (`176–199`)** — `constants.js` (`BLOCK.SOUL_LANTERN=175`, `ITEM.STICK=200`), `blocks.js` (`isBlock: id < 200`), `world.js`, `mesher-core.js` (`Uint8Array(256)` LUTs & 8-bit `id` in `MASK_K1`).
3. **Only 50 atlas tile slots remain (`206/256`)** — `textures.js` (`ATLAS_GRID=16`, `ATLAS_PX=256`); `tools/stats.mjs` hardcodes `atlasSlotsUsed: 206` so `stats:check` never catches overflow.
4. **`DEVELOPMENT.md` "Adding a New Block" recipe is incomplete** — omits `BLOCK_DEFS`/`ITEM_DEFS`, manual `IS_LEAF_LUT`/`LEAF_DIM_LUT`, `HIDDEN_CATALOG`, `FUEL_VALUES`, `TileSurface` buffers & override schema, `RECIPES` schema, `sw.js` `SHELL_CACHE` bump, and concrete `tests/core.test.mjs` assertions.
5. **`DEVELOPMENT.md` "Adding a New Mob" recipe produces broken/untested mobs** — omits `MOB_MODEL_TYPES` in `mob-assets.js`, hardcoded `EXPECTED` in `tests/models.test.mjs`, pivot/grounding/`NEAREST (9728)` rules, `MOB_SPECS` & `animateMobRig` schemas, `AQUATIC_MOBS` in `living-world.js`, unexported `MOB_SPECS` trap, and `MEDIA_CACHE` note.

### Majors
6. `database.rules.json` drift unscheduled in `ROADMAP.md` (`worldType`, auth, `passHash`, `players <= maxPlayers`, `sig`/`relay` keys).
7. `ROADMAP.md` deterministic verification claim fails (`mobSpecCount: 0`, hardcoded `bosses`/`atlasSlotsUsed`/`pct`).
8. At least 19 listed "Remaining Gaps to 99%" are unassigned to any milestone (`0.3.0–1.0.0`).
9. `DEVELOPMENT.md` omits `tools/deps.mjs` exact `27/11` & `PURE_CORE_MODULES` traps, `ENTRY_ROOTS`, `MEDIA_CACHE` rules, and recipes for adding modules/structures/RTDB rules/releases.
10. `DEVELOPMENT.md` "Adding a New Biome" omits `BIOME_COLORS`, `BIOME_LABELS`, `noise.js` order/smoothstep, Nether sky/fog, `OVERWORLD_BIOME_QUERIES`/`NETHER_BIOME_QUERIES` Sets, and test/verify commands.
11. `DEVELOPMENT.md` "Adding a Slash Command" omits dispatcher symbol, parser, MP sync, `slashCommands` object shape, `palette-modal`, tests, and `npm run verify`.
12. `DEVELOPMENT.md` omits Python 3 (+ Pillow) prerequisite and 11 of 18 `package.json` scripts.

### Nits
13. Clarify `npm run verify` already runs `npm test` (via `tools/audit.mjs`).
14. Clarify `v0.3.0-pre -> v0.3.0` promotion steps and fix stale `mesher-core.js` height comments (`31104 -> 41472`, `1536 -> 2048`).

---

## Stage 9B — Codebase Details & Test Infrastructure (`egm-codebase-details`)

**Summary:** 5 Blockers, 10 Majors, 6 Nits (all verified by direct file reads).

### Blockers
1. **`isValidBlockCoord()` hardcodes `y < 96` vs `CHUNK_HEIGHT = 128`** — `net-protocol.js:268-278`, `main.js:714-725, 835-845`, `multiplayer.test.mjs:110-120` (test asserts `isValidBlockCoord(0, 96, 0) === false`, locking in the bug!).
2. **`database.rules.json` allows only `worldType` `'default' | 'superflat'`** — lines `19, 38` vs 5 `WORLD_PRESETS` (`constants.js:472`). No automated check exists.
3. **`tools/stats.mjs` regex misses unexported `MOB_SPECS`** — `stats.mjs:180-195` vs `entities.js:7-116`, emitting `mobSpecCount: 0`, `proceduralMobsCount: 0`, `mobTypes: []`, `proceduralMobs: []`.
4. **`tests/core.test.mjs:2` breaks declared `Node >= 20.0.0` compatibility** — imports `registerHooks` from `node:module` (added Node 22.15+/23.5+) despite `package.json:27` and `doctor.mjs:68-70` claiming `>=20`. Entire Three.js stub is dead code (`core.test.mjs` imports `mesher-core.js`, not `mesher.js`).
5. **Live mining bug: `Efficiency I–V` NEVER works in gameplay** — `main.js:2715-2735` calls `getBreakTime(blockId, sel?.id, ...)` passing numeric ID instead of stack object `sel`; `_unpackTool()` only reads `.enchants` from objects. `core.test.mjs:375-386` masks this by passing `{ id, enchants }`.

### Majors
6. **Worker pipeline doc drift + stuck-chunk bug** — `main.js:1174-1177` `w.onerror` drops failed worker without clearing pending keys from `this._inFlightMeshes` (chunks stay stuck forever). Plus `ARCHITECTURE.md` worker/payload/transferable drift.
7. **Doc-vs-code & MP sync gaps** — JSON-only protocol (not binary); `physics.js` uses discrete `collidesAt` (vulnerable to tunneling at `vy=-42` / Elytra `32 m/s`, not swept AABB) and `mining_fatigue` is in `main.js`; waypoints live in `localStorage`, not `IndexedDB`; MP snapshot (`main.js:684, 760-791`) exports active dimension only and drops `metaDeltas`, `brewingStands`, `beacons`, `dragonDefeated`; `encodeArmorMask` omits Gold/Netherite/Elytra; `loadAndStartWorld` (`main.js:1386-1430`) uses `worldMeta.id` instead of `${worldMeta.id}-${dim}` for waypoints (mismatching `enterDimension()`).
8. **Untested block-interaction invariant breaks** — `world.js:1590-1605` `explode()` ignores `blastProof` and omits `REINFORCED_DEEPSLATE` & `NETHER_PORTAL`; `redstone.js:13-18` `IMMOVABLE` omits `REINFORCED_DEEPSLATE`, `BEACON`, `SHULKER_BOX`, `BREWING_STAND`; `tryPistonAct()` (`redstone.js:70-82`) caps push at `11` instead of `12`.
9. **Non-deterministic worldgen in `placeRuinedPortal()`** — `structures.js:172-195` calls `Math.random()`; `core.test.mjs` only tests chunk `(0,0)` where ruined portals never spawn.
10. **Mesher test blind spots** — `core.test.mjs` passes `mockUV` without `.idx` in 3 tests (silently bypassing greedy meshing); Test 20 skips typed-array equality & `Uint32Array` promotion; kelp culling test (`< 18` quads) cannot catch a culling regression (even unculled max is 14 quads).
11. **Test names overstate coverage** — crafting `"mirrored"` tests no asymmetric mirrored recipes; preset `"islands"` never instantiates `'islands'`; builder skips `fillSphere`/`fillPyramid`/`MAX_UNDO`; fluids `"decay"` never removes a feeder source; `simplex-noise@4.0.3` is never executed (always `null` fallback).
12. **Zero automated tests across major surfaces** — 0 unit/mock tests for `net.js`, `storage.js`, `mesh-worker.js`, `relightBordersAfterGen`/`Q_CAP`, 10 of 12 structures, all 11 Three.js modules, `ui.js`, `controls.js`, `audio.js`, `worldmap.js`, `hud-icons.js`, `sw.js`, `database.rules.json`. Custom test runners fail-fast instead of `node:test`.
13. **GLB test (`tests/models.test.mjs`) blind spots** — CWD-dependent `path.resolve('assets/models')`, hardcoded `EXPECTED` with no reverse directory/MOB_MODEL_TYPES check, ignores `node.scale`/`node.matrix`, skips `jsonLen % 4` / `bin` bounds / `indices`/`NORMAL`/`TEXCOORD_0`/`emissiveTexture` checks.
14. **Tooling & CI blind spots** — `audit.mjs` skips `sw.js` syntax, MP3 `SAMPLE_LIST` validation, `.env`/`.sh`/`.toml`/`.svg`/`.webmanifest`/`.firebaserc` secret scan (while printing total `scanFiles.length`), `twitter:title`/H1/splash/CHANGELOG/sw.js version checks, and live `sw.js`/manifest/worker/audio checks. `deps.mjs` misses dynamic `import()` and `new Worker(...)`. `bench.mjs` compares `H=128` against `H=96` baseline (`-16.7%`). `ci.yml` tests only Node `22`.
15. **`ROADMAP.md` fails `implementation-readiness-standard.md`** (same as 9A #1).

### Nits
16. Line count drift (`storage.js` `118` vs `158`, `main.js` `2888` vs `2922`) & `+1` trailing-newline inflation.
17. `mesher-core.js` stale `// 31104` comment, `"flat-lava"` comment vs `!isTrans`, redundant `(!isLava || !topLiquidAir)`.
18. Dead `myId === BLOCK.LAVA` branch in `fluids.js:54-69` (`reactFluids`).
19. `npm run verify` runs boundary + cycle checks 3x (`doctor.mjs`, `deps.mjs`, `audit.mjs`).
20. `15 .glb` conflates `player.glb` with 14 mob GLBs.
21. `audit.mjs` markdown link checker skips `.github/PULL_REQUEST_TEMPLATE.md`, `.github/ISSUE_TEMPLATE/*.yml`, and `#anchor` fragments.

---

## Stage 9C — Ops Docs Style & Claim Calibration (`egm-style`)

**Summary:** `1 Blocker`, `14 Major`, `12 Nit` (`27` total, corrected count).

- **Blocker #1 (`CALIBRATE`):** `ROADMAP.md:9` `"verified deterministically"` fails on `MOB_SPECS` (`0`) and hardcoded `parityMatrix`/`benchmarks`/`bosses`/`atlasSlotsUsed`.
- **Major #2–15 (`CALIBRATE`/`RELOCATE`):**
  - `ROADMAP.md:3,11-24,50`: unrubriced `99%`/`80–95%` parity; omit CDN deps vs `0` npm deps.
  - `ROADMAP.md:15`: `"SHA-256 passwords"` overstates public `passHash` / unauthenticated RTDB rules.
  - `DEVELOPMENT.md:7`, `DEPLOY.md:5`: `"Requires Node >= 20"` unverified (CI runs Node `22`; benches ran `v26.15.1`).
  - `DEVELOPMENT.md:28`: `npm run stats` mixes parsed counts and hardcoded metadata.
  - `DEVELOPMENT.md:29`, `BENCHMARKS.md:3`: `"reproducible"` timings swing `-48%` to `+79%` in same session; only seed/grid/geometry counts are reproducible.
  - `DEVELOPMENT.md:30`, `DEPLOY.md:52`: `audit:live` prints `cache-control` without asserting it.
  - `DEVELOPMENT.md:37`, `DEPLOY.md:65`: secret/syntax/link scanners have narrow allowlists not disclosed.
  - `DEVELOPMENT.md:54`: `test:models` skips new `.glb`s absent from hardcoded `EXPECTED`.
  - `DEPLOY.md:32`: omits 7 ignore rules (`README.md`, `firebase.json`, `.firebaserc`, `.gitignore`, `database.rules.json`, `.git/**`, `**/node_modules/**`).
  - `BENCHMARKS.md:12-16,28-37`: `"Fresh"` ephemeral filler; missing SoC/warmup/N-run stats; `"Mobile CPU Variance"` conflates run jitter with `--markdown`.
  - `BENCHMARKS.md:23,25,39`: un-cited hardcoded baselines (`92 B/vert`, `49412`, `29266`), flawed `"linearly"` volume-vs-area claim, `"pre-0.3 pre-release"` wording, `opaqueTriReductionPct: -16.7%` only in JSON (`RELOCATE`).
  - `BENCHMARKS.md:45`: `"Zero-GC"` hyperbole -> `"Pooled Scratch Volumes"`.
  - `BENCHMARKS.md:48`: `240 -> 1` unsubstantiated (`ParticleManager` default capacity `256`); cite commits or report current draw calls only.
- **Nit #16–27:** `14 mob .glb (+ player.glb)`, `0.3.0 (in progress)`, measurable portrait widths, drop `"organic"`, tighten filler (`"safely extending"`, `"Editor intelligence"`, `"ready-to-run"`, `"completely free"`, `"strict acyclic graph"`), note `206/256` hardcoded, dedupe `DEPLOY.md` vs `DEVELOPMENT.md` setup, `"mapped MIME types"`, `sw.js` network-first vs cache-first clarity, `assets/**` header scope, `38 B/vert` excludes index bytes, single `heapUsed` snapshot mislabeled `"RSS heap"` in `bench.mjs:111`, double hedging `"near ~4 ms/chunk"`, `lighting.js` flat `idx` packing.
