# Consolidated EGM Review Report — Minecraft Neon Edition

**Repository:** `/storage/emulated/0/Documents/minecraft-neon` (`0.3.0-pre`, commit `9daeeb5`, clean working tree)  
**Scope:** Full project (docs, tooling, tests, CI, configs, Hub, types) + full game engine (`38` JS modules, `index.html`, `css/style.css`, `sw.js`, `database.rules.json`).  
**Date:** `2026-12-25`

## Full Reviewer Status (34/34 Completed)

| Wave | Skill / Stage | Reviewer Role | Subagent Type | Status |
| --- | --- | --- | --- | --- |
| 1 | `egm-bootstrap` (1A) | Scout JS Data (`constants.js`, `blocks.js`) | `goldfish-explorer` | `completed` |
| 1 | `egm-bootstrap` (1A) | Scout JS Recipes (`crafting`, `enchanting`, `inventory`, `endgame`) | `goldfish-explorer` | `completed` |
| 1 | `egm-bootstrap` (1A) | Scout JS World (`noise.js`, `world.js`) | `goldfish-explorer` | `completed` |
| 1 | `egm-bootstrap` (1A) | Scout JS Sim (`lighting`, `fluids`, `redstone`, `dimensions`, `living-world`, `structures`) | `goldfish-explorer` | `completed` |
| 1 | `egm-bootstrap` (1A) | Scout JS Mesher (`mesher-core`, `mesher`, `mesh-worker`, `distant-horizons`) | `goldfish-explorer` | `completed` |
| 1 | `egm-bootstrap` (1A) | Scout JS Textures (`textures.js`, 3,205L) | `goldfish-explorer` | `completed` |
| 1 | `egm-bootstrap` (1A) | Scout JS Entities (`entities`, `mob-assets`, `vehicles`) | `goldfish-explorer` | `completed` |
| 1 | `egm-bootstrap` (1A) | Scout JS Combat (`boss`, `projectiles`, `physics`, `sky`) | `goldfish-explorer` | `completed` |
| 1 | `egm-bootstrap` (1B) | Scout JS Main (`main.js`, 2,922L) | `goldfish-explorer` | `completed` |
| 1 | `egm-bootstrap` (1B) | Scout JS UI (`ui.js`, `controls`, `hud-icons`, `worldmap`) | `goldfish-explorer` | `completed` |
| 1 | `egm-bootstrap` (1B) | Scout JS Net (`net`, `net-protocol`, `remote-players`, `firebase-config`) | `goldfish-explorer` | `completed` |
| 1 | `egm-bootstrap` (1B) | Scout JS Audio Persist (`audio`, `storage`, `builder`, `sw.js`) | `goldfish-explorer` | `completed` |
| 1 | `egm-bootstrap` (1B) | Scout Tools JS (`tools/*.mjs`, 8 scripts) | `goldfish-explorer` | `completed` |
| 1 | `egm-bootstrap` (1B) | Scout Tools Py (`generate_mob_glbs.py`, 1,879L) | `goldfish-explorer` | `completed` |
| 1 | `egm-bootstrap` (1B) | Scout Hub & Types (`hub.js`, `types/*.d.ts`, root configs) | `goldfish-explorer` | `completed` |
| 2 | `egm-drift-report` | Drift Auditor Core Docs (`README`, `README.ru`, `ARCHITECTURE`, `ROADMAP`) | `egm-codebase-details` | `completed` |
| 2 | `egm-drift-report` | Drift Auditor Ops Docs (`COMMANDS`, `BENCHMARKS`, `DEPLOY`, `DEVELOPMENT`) | `egm-codebase-details` | `completed` |
| 2 | `egm-drift-report` | Drift Auditor Gov Docs (`CHANGELOG`, `CONTRIBUTING`, `SECURITY`, `SUPPORT`, `ROOT_BLUEPRINT`) | `egm-codebase-details` | `completed` |
| 3 | `egm-review` Stage 5A | Stage 5 Zoom Out | `egm-zoom-out` | `completed` |
| 3 | `egm-review` Stage 5B | Stage 5 Inventive Catalyst | `egm-inventive-catalyst` | `completed` |
| 3 | `egm-review` Stage 6 | Stage 6 Comprehension (strict isolation — zero context) | `egm-comprehension` | `completed` |
| 3 | `egm-review` Stage 7A | Stage 7 Design Critic | `egm-design` | `completed` |
| 3 | `egm-review` Stage 7B | Stage 7 Structural | `egm-structural` | `completed` |
| 3 | `egm-review` Stage 7C | Stage 7 Style | `egm-style` | `completed` |
| 3 | `egm-review` Stage 8 | Stage 8 Intermediate Zoom Out | `egm-zoom-out` | `completed` |
| 3 | `egm-review` Stage 9A | Stage 9 Impl Readiness | `egm-implementation-readiness` | `completed` |
| 3 | `egm-review` Stage 9B | Stage 9 Codebase Details | `egm-codebase-details` | `completed` |
| 3 | `egm-review` Stage 9C | Stage 9 Ops Style | `egm-style` | `completed` |
| 4 | Deep Game Audit | Game Worldgen Critic (`world`, `noise`, `structures`, `dimensions`, `lighting`, `fluids`, `redstone`) | `egm-design` | `completed` |
| 4 | Deep Game Audit | Game Render TRIZ (`mesher*`, `textures`, `sky`, `distant-horizons`, `mob-assets`, `main`) | `egm-inventive-catalyst` | `completed` |
| 4 | Deep Game Audit | Game Render Auditor (`main`, `mesher*`, `textures`, `sky`, `distant-horizons`, `mob-assets`) | `egm-codebase-details` | `completed` |
| 4 | Deep Game Audit | Game Gameplay Auditor (12 gameplay/entity/boss/crafting/audio modules) | `egm-codebase-details` | `completed` |
| 4 | Deep Game Audit | Game Net Security Critic (`net*`, `remote-players`, `database.rules.json`, `storage`, `sw.js`) | `egm-design` | `completed` |
| 4 | Deep Game Audit | Game UX & Mobile Critic (`index.html`, `style.css`, `ui`, `controls`, `worldmap`, `hud-icons`) | `egm-zoom-out` | `completed` |

**Result:** **`34/34`** isolated Goldfish subagents **`completed`** (`0` `not run`).

## Severity Summary (Deduplicated Consolidated Groups)

| Track | Blockers | Majors | Nits | Total |
| --- | ---: | ---: | ---: | ---: |
| **Part 1: Game Engine & Gameplay** | `21` | `18` | `8` | `47` |
| **Part 2: Project, Tooling, Tests, Docs & Roadmap** | `5` | `10` | `6` | `21` |
| **Grand Total** | **`26`** | **`28`** | **`14`** | **`68`** |

---

## Part 1 — Game Engine & Gameplay (see [game_engine_audit_report.md](./game_engine_audit_report.md))

### Blockers (`G-B1..G-B21`)
- **`G-B1`** `js/entities.js:546-559` — undeclared `m.spec.isWitherSkeleton` (`ReferenceError` on every mob kill).
- **`G-B2`** `js/main.js:2696` — `getBreakTime(blockId, sel?.id)` breaks `Efficiency I–V`.
- **`G-B3`** `js/net-protocol.js:262-278` — `isValidBlockCoord` `y < 96` vs `CHUNK_HEIGHT = 128`.
- **`G-B4`** `database.rules.json:19,37-38` — `worldType` rejects `amplified`, `islands`, `skyblock`.
- **`G-B5`** `database.rules.json:1-122`, `js/net.js:156-389,794-998`, `js/net-protocol.js:154-168` — zero Firebase Auth, public `passHash` replay, ephemeral `peerId` ban bypass.
- **`G-B6`** `js/noise.js:343`, `js/world.js:764-780` — unzeroed `y = maxH - 4` in `CHUNK_CAVE_MASK` (horizontal slit seam beneath surface cap).
- **`G-B7`** `js/entities.js:168-173` — `attachRigToMob` unconditionally forces `mob.isGlb = true`.
- **`G-B8`** `js/inventory.js:252-267` — `splitSlot` strips all stack metadata.
- **`G-B9`** `js/enchanting.js:121-128` — `computeAnvilResult` wipes packed `shulkerItems`.
- **`G-B10`** `js/physics.js:322-467` — discrete `collidesAt` tunneling (`vy = -42`, Elytra `32 m/s`).
- **`G-B11`** `js/blocks.js:659`, `js/mesher-core.js:868,996` — `PISTON`/`STICKY_PISTON` invisible (0 vertices).
- **`G-B12`** `js/mesher-core.js:840` — `redstone_wire` requests missing `'redstone_dust'` (renders as bedrock).
- **`G-B13`** `js/textures.js:2276,2296-2310` — Gold armor/tools render with diamond palette.
- **`G-B14`** `js/sky.js:489` — all rain on land renders as snow (`y > 55` vs `SEA_LEVEL = 58`).
- **`G-B15`** `js/main.js:1392-1435` — `loadAndStartWorld()` skips boss world rebind & `_bindWorldNetHooks()`.
- **`G-B16`** `js/lighting.js:14-17` — `Q_CAP = 98304` silent queue drop without `inQueue` dedup.
- **`G-B17`** `js/dimensions.js:69-97` — `buildReturnNetherPortal()` spawns above Nether roof (`y=87`), overwrites bedrock/chests, passes `emitNet=false`.
- **`G-B18`** `js/net.js:557-566,670-681,804-826` — `_sendRelay` silently drops `>48KB`; `_sendToPeer` drops `mobs`/`time`/`swing` on relay.
- **`G-B19`** `js/storage.js:79-85,114-130` — silent `QuotaExceededError` swallow, returns `true`.
- **`G-B20`** `sw.js:31` — PWA skips all 3 CDN origins (`three`, `simplex-noise`, `firebasejs`).
- **`G-B21`** `index.html:60-95`, `css/style.css:164-170,225-277`, `js/ui.js:520,673-685,756-1055,1135-1200,1401-1420,2145-2346` — metadata wipes, right-click shulker nesting, `#hud` stacking context trap, mobile HUD collisions, `innerHTML` XSS sinks (`seed` in `F3`, server list, player list, worlds modal), MP client slash-command bypass.

### Majors (`G-M1..G-M18`)
- `G-M1` Worldgen chunk seams (Badlands `wx>>4` shift, 2–4 block bare border bands), structure overlap & infinite chest/mob dupe on chunk reload (`world.js`, `structures.js`).
- `G-M2` `SPONGE` silent writes, `importDeltas` missing `recalcMaxNonAirY`/merge cleanup/`endCrystals`, `explode` ignoring `blastProof`/deleting container loot/carving fluids, `growSapling` `recordDelta=false` (`world.js`).
- `G-M3` `setBlock` leaking `beacons`, furnace resetting `meta`, `recomputeLocalLight` border cutoff (`3..12`), `scheduleFluid` `512` drop & `packChunkKey` aliasing, float coord shift, `getSurfaceY` missing End (`world.js`).
- `G-M4` `lighting.js` RGB omitted in `relightBordersAfterGen`, Nether `skyLight=11` in sealed tunnels, `-1` vs `-2` leaf/water attenuation.
- `G-M5` `fluids.js` dead `reactFluids` branch, floating source 5-column spread, missing `isChunkLoaded`, accumulator drift, `unshift` `O(N*M)`, `findFlowSlopeDist` no `visited`.
- `G-M6` `redstone.js` piston cap `11` vs `12`, sticky retract overwrites bedrock/chests, `IMMOVABLE` gaps, diagonal step-up wall bypass, timer dedup/reset race, door `meta` reset.
- `G-M7` `structures.js` `Math.random()` in `placeRuinedPortal` & floating End Ship `BREWING_STAND`; `dimensions.js` portals overwriting non-air interiors.
- `G-M8` `sky.js:497-506` broken `roofCache` (1,024 lookups/frame), `wetness`/glow leftover in Nether/End; `mesher.js` GLSL `pow(0)`/`normalize(0)` NaN risks.
- `G-M9` GPU leaks (`cubeMatCache`, held/offhand `TextureLoader`, procedural mob `BoxGeometry`, `DropManager.matCache`, `VehicleManager`, `boss.js` `sonicBeam` material, `projectiles.js` Trident 5x `BoxGeometry`, `DistantHorizons.dispose`).
- `G-M10` Incomplete `webglcontextrestored` (`sky`, `cubeMatCache`, `remotePlayers`, `entities` shadow, `DropManager`, `mob-assets` GLB, held cross-blocks); `mob-assets.js` caches failed GLB loads forever.
- `G-M11` Worker `w.onerror` `_inFlightMeshes` wedge, uncapped `hasWorkers` dispatch, one-way ~290 KB buffer alloc, `maxNonAirY || 127` bug, `fillVolumeFromWorld` missing `lightRGB` above neighbor `maxNonAirY`.
- `G-M12` `DistantHorizons` overlap at `hRaw+0.35`, floating skirts, fog mismatch, `renderDist>=11` empty Ring 1, `frustumCulled=false`.
- `G-M13` `main.js`: waypoint key missing `-${dim}`, `saveCurrentWorld` drops 8 fields, incomplete `returnToTitle`/`respawnPlayer`, milk/Totem skip `effectLevels`, `PISTON`/`REPEATER` drop `meta` over MP, missing portal cooldown, `window.__MC_GAME__` prod mutators.
- `G-M14` `entities.js`: immortal 0-HP burning mobs, `BASALT_DELTAS` slime hack, Piglin gold aggro bug, Blaze/Ghast dead `dist<24`, `admireTimer` skip, ceiling/wall spin, baby scale wipe, `ParticleManager` silent drop, Axolotl comment.
- `G-M15` `crafting.js` shadowed `terracotta_craft`, missing refund, offhand mismatch, 8 mismatched outputs, bucket destruction; `inventory.js` `damageArmor` destroys Elytra & `NaN`; `enchanting.js` `applyEnchantOffer`/fuel burn/`riptide`; `endgame.js` `NaN` smithing.
- `G-M16` `boss.js` Creative damage, hardcoded `8` dmg, `performance.now()` jumps, Wither/Warden wall clipping, Beacon double-eval/2D radius; `projectiles.js` permanent Trident loss, tunneling, Channeling sky/storm; `living-world.js` `ensureBuriedTreasureChest` infinite dupe, `locateFeature` `cr=0`/dim, duplicated `isWearingGoldArmor`.
- `G-M17` `physics.js` center-only ground checks, Elytra unequip/wall-grind, cobweb/ladder/swim/sneak-lock/void dmg; `vehicles.js` minecart X/Z collision & rail bugs; `audio.js` broken `_setLoop`, untracked `setTimeout`, missing `setMuted`, `musicSrc.onended` race, failed fetch cached, reverb on music; `builder.js` `fillSphere` cap & `undo` losing `meta`/dim.
- `G-M18` `database.rules.json` caps/future `updatedAt`/unbounded `state`; `net-protocol.js` `encodeArmorMask`, static-salt `sha256Hex`, `<>` in chat, `SlidingRateLimiter` leak; `net.js` dedup/listener/`leave()` race, missing `onDisconnect`, `sp`/`fl` hash, re-entrant `hello` DoS, raw spread spoofing; `remote-players.js` `upsert` 180° yaw flip; `storage.js` `tx.onabort`, `getAll()` OOM, split-brain; `sw.js` `waitUntil`/precache/`ignoreSearch`; `controls.js` stuck inputs & multi-touch; `ui.js` station slot refresh, frozen craft count, Trade/Enchant/Anvil/Beacon bugs, `#cursor-item` over `#webgl-lost-modal`, ARIA/touch targets; `worldmap.js` magic `101`, 57,600 lookups, dim scope; engine ceilings (`24` block IDs, `50` atlas slots).

### Nits (`G-N1..G-N8`)
- `G-N1` Dec 24 `#chat-log` overlap was pre-`9daeeb5` cached `/`; `texImage3D` warning is Three.js internal (`0` hits in `js/`).
- `G-N2` `remote-players.js`: `triggerSwing` `0.26` vs `/0.24`, `fillText` `maxWidth`, frame-rate-dependent damping, `buildArmorOverlays` shared mats, unused `lastSeen`.
- `G-N3` `sky.js:378-391`: per-frame 42 cloud `updateMatrix()` upload.
- `G-N4` `mesher-core.js:28,107,1164`: stale `VOL_CAP`/`MAX_SLICE` comments & dead lava branch; `cross` sway flags; missing `FACE_SHADE` on sub-boxes.
- `G-N5` `entities.js:665`: no natural spawn for `guardian`/`elder_guardian`; `hitFlash` frozen when `frozen=true`.
- `G-N6` `crafting.js:763-768`: jungle/acacia/crimson/warped planks map to `OAK_PLANKS`; `audio.js:14` 3 unused samples.
- `G-N7` `hud-icons.js:22-23` wither heart contrast; `#game-canvas` `100vh` vs `100dvh`; absorption hearts overflow 360px.
- `G-N8` `controls.js:4` stale `onMineState` comment; `ui.js:420,1432` duplicate map listener; `ui.js:753` `/help` omits 16 commands; `world.js` magic loot IDs & `O(N^2)` `unloadDistantChunks`.

---

## Part 2 — Project, Tooling, Tests, Docs & Roadmap (`P-B1..P-B5`, `P-M1..P-M10`, `P-N1..P-N6`)

- **Blockers:** `P-B1` (`tools/stats.mjs:204` `MOB_SPECS` regex -> `0` mobs vs `ROADMAP.md:9`), `P-B2` (`tests/core.test.mjs:2` `registerHooks` breaks declared Node `>=20`), `P-B3` (`SECURITY.md:30-32` false RTDB server-side auth claims), `P-B4` (`docs/ARCHITECTURE.md` `EnderDragon`, wrong worker payload, inverted Mermaid, omitted 3rd CDN dep, conflated 16 vs 11 pure-JS modules), `P-B5` (`docs/DEVELOPMENT.md:36` false `archives-vault/` scan claim + broken recipes; `docs/COMMANDS.md` missing `Q` drop, sprint, flight, host guards).
- **Majors:** `P-M1` (`ROADMAP.md` unrubriced parity / unassigned gaps / missing specs), `P-M2` (`tests/core.test.mjs` blind spots: `mockUV` missing `.idx`, kelp `<18`, overstated names, no `simplex-noise`), `P-M3` (zero tests for `net.js`, `storage.js`, `mesh-worker.js`, 10/12 structures, 11 Three.js modules, `ui.js`, `sw.js`, `database.rules.json`), `P-M4` (`tests/models.test.mjs` CWD path & hardcoded 15 `EXPECTED`), `P-M5` (`deps.mjs`/`doctor.mjs`/`audit.mjs` brittle `27/11` gates, duplicated ignore lists, `sw.js` syntax skip, `500 MB` limit, `audit:live` no `cc` assert), `P-M6` (stale `README`/`README.ru`/`CHANGELOG` `v10`, `ci-workflow.yml`, `6` vs `7`, coral reefs, LOC, `15 .glb`), `P-M7` (`DEPLOY.md` & `BENCHMARKS.md` calibration), `P-M8` (`COMMANDS.md` 15 Major arg/default/guard omissions), `P-M9` (`types/env.d.ts` return types & `types/vendor.d.ts` duplicate `CanvasTexture`), `P-M10` (`tools/generate_mob_glbs.py` docstring `9` vs `15` & UV clips).
- **Nits:** `P-N1` (stale KB/LOC + `+1` trailing-newline inflation), `P-N2` (`CONTRIBUTING.md` `Pillow`/`MEDIA_CACHE`; `SUPPORT.md` WebRTC order & protocol ver), `P-N3` (`bench.mjs:111` `"RSS heap"` label; missing 10 scripts in `DEVELOPMENT.md`), `P-N4` (3x redundant cycle check in `verify`), `P-N5` (style/MD022/MD032/SVG note), `P-N6` (`ROOT_BLUEPRINT.md` drifts already fixed).

---

## Traceability Matrix

| Wave / Agent | Target Consolidated IDs |
| --- | --- |
| Wave 1 (`15` scouts) | `G-B1..B9`, `G-B13`, `G-B15`, `G-M1..M18`, `G-N2..N8`, `P-M9`, `P-M10` |
| Wave 2 (`3` drift auditors) | `G-B3..B5`, `P-B1`, `P-B3..B5`, `P-M6..M9`, `P-N1`, `P-N2`, `P-N6` |
| Wave 3 Stages 5–8 (`7` reviewers) | `G-B3..B5`, `G-B20`, `G-M18`, `P-B1`, `P-B4`, `P-M1`, `P-M5..M6`, `P-N5` |
| Wave 3 Stage 9A/9B/9C (`3` reviewers) | `G-B2..B4`, `G-M2..M13`, `G-M18`, `P-B1..B2`, `P-B5`, `P-M1..M7`, `P-N3..N4` |
| Wave 4 `Game Worldgen Critic` | `G-B6`, `G-B16`, `G-B17`, `G-M1..M7`, `G-N8` |
| Wave 4 `Game Render TRIZ` | `G-B1`, `G-B7`, `G-M9..M12`, `G-M18`, `G-N3` |
| Wave 4 `Game Render Auditor` | `G-B2`, `G-B11..B15`, `G-M8..M13`, `G-N4` |
| Wave 4 `Game Gameplay Auditor` | `G-B1`, `G-B7..B10`, `G-M14..M17`, `G-N5..N6` |
| Wave 4 `Game Net Security Critic` | `G-B3..B5`, `G-B18..B20`, `G-M18`, `G-N2` |
| Wave 4 `Game UX & Mobile Critic` | `G-B21`, `G-M18`, `G-N1`, `G-N7..N8` |
