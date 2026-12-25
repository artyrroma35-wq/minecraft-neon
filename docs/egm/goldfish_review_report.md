# Goldfish Annotated Review Report (Elephant Triage — `egm-resolve`)

**Target:** Entire `minecraft-neon` project & game engine (34/34 isolated Goldfish subagents completed; see [consolidated_review_report.md](./consolidated_review_report.md) and [game_engine_audit_report.md](./game_engine_audit_report.md))  
**Status:** awaiting user decision (zero source files modified)

## Summary

| Category | Count | Scope |
| --- | ---: | --- |
| `PROPOSE FIX` | `36` | Valid bugs, crashes, dupes, security/contract mismatches, GPU leaks, test gaps & factual doc drifts |
| `ESCALATE` | `4` | Needs explicit user decision (`G-B5` Anon Auth, `G-M18`/`G-M12` ID/atlas widening, `P-M1` parity scores, `G-B20` CDN offline cache) |
| `CONTEST` | `10` | Stage 8 YAGNI pushback with checkable codebase evidence |
| `DECLINE` | `4` | Low-payoff cosmetic Nits |

---

## Tier-1 Critical `PROPOSE FIX` (Live Crashes, Broken Mechanics, Data Loss & XSS)

| ID | File:Line | Proposed Surgical Fix |
| --- | --- | --- |
| `G-B1` | `js/entities.js:546-559` | Replace `m.spec.isWitherSkeleton` -> `mob.spec.isWitherSkeleton` (fixes `ReferenceError` on every mob kill). |
| `G-B2` | `js/main.js:2696` | Pass `sel` instead of `sel?.id` to `getBreakTime()` (restores `Efficiency I–V`). |
| `G-B11` | `js/blocks.js:659`, `js/mesher-core.js:868` | Add `m === 'piston'` branch in Pass A (or remove `model: 'piston'` so pistons render as cubes). |
| `G-B12` | `js/mesher-core.js:840` | Replace `'redstone_dust'` -> `'redstone_wire'` (stops rendering bedrock). |
| `G-B13` | `js/textures.js:2276,2296-2310` | Add `Gold` branch in `pickMat()` & armor check (or move `switch(id)` above substring checks). |
| `G-B14` | `js/sky.js:489` | Raise snow elevation threshold from `y > 55` to `SEA_LEVEL + 26` (stops snowing in plains rain). |
| `G-B6` | `js/noise.js:343` | Clear `outMask.fill(0, 0, Math.min(outMask.length, (maxH + 1) << 8))` (fixes `y=maxH-4` slit seam). |
| `G-B7` | `js/entities.js:173` | Change `mob.isGlb = true` -> `mob.isGlb = Boolean(rig.isGlb)` (restores GLB hot-swap & safe disposal). |
| `G-B8` | `js/inventory.js:252-267` | Return `cloneStack(s)` with `count = half` in `splitSlot()`. |
| `G-B9` | `js/enchanting.js:121-128` | Deep-clone `left.shulkerItems` in `computeAnvilResult()`. |
| `G-B10` | `js/physics.js:330-467` | Substep X/Y/Z displacement `<= 0.4` blocks/step to eliminate fall/Elytra tunneling. |
| `G-B15` | `js/main.js:1392-1435` | Rebind `boss`/`wither`/`warden.world` + call `_bindWorldNetHooks()` in `loadAndStartWorld()`. |
| `G-B16` | `js/lighting.js:14-17` | Add `inQueue` `Uint8Array(32768)` dedup + expandable queue past `Q_CAP`. |
| `G-B17` | `js/dimensions.js:69-97` | Clamp Nether return portal `by` to `[26, 78]`, skip bedrock/containers, batch relight & `emitNet`. |
| `G-B3` | `js/net-protocol.js:262-278`, `tests/multiplayer.test.mjs:110` | Import/use `CHUNK_HEIGHT` (`128`) in `isValidBlockCoord()` & update test. |
| `G-B4` | `database.rules.json:19,37-38` | Allow all 5 `WORLD_PRESETS` (`default`, `amplified`, `islands`, `skyblock`, `superflat`). |
| `G-B18` | `js/net.js:557-566,670-681,804-826` | Batch `welcome` furnaces/chests & `deltas` by UTF-8 bytes (`<=28KB`); deliver `time`/`swing`/`mobs` over relay. |
| `G-B19` | `js/storage.js:79-85,114-130` | Surface `QuotaExceededError` instead of swallowing and returning `true`; add `tx.onabort`. |
| `G-B21` | `js/ui.js`, `index.html`, `css/style.css` | Escape all `innerHTML` XSS sinks (`seed` in `F3`, server/player/worlds lists); guard MP client commands (`/give`, kits, `/tp`, `/dim`, `/summon`, `/undo`); preserve metadata on modal close/right-click/shift-click + shulker `filterFn` on right-click; fix `#hud` stacking context & mobile safe-area/overlap; raise `#webgl-lost-modal` to `z-index: 100`. |

## Tier-2 Engine & Gameplay `PROPOSE FIX` (`G-M1..G-M18` — High-Value Subset)

- **`G-M1..G-M7` (Worldgen/Sim):** Remove Badlands `wx>>4` shift; extend cave/ocean decor to `0..15`; prevent chest/mob dupes on chunk reload; fix `SPONGE`, `importDeltas` (`recalcMaxNonAirY`, `merge=false` clear, `endCrystals`), `explode` (`blastProof`, fluid skip, container drops, batched relight), `growSapling` (`recordDelta=true`); `beacons.delete`, furnace/door `meta` preservation, `recomputeLocalLight` border range, `fluidQueue` cleanup on unload, float coord `Math.floor`, `getSurfaceY` End branch; RGB border check & Nether `skyLight=0` & `-2` leaf/water dim; `fluids.js` dead branch / floating source / `isChunkLoaded` / accumulator `-=`; `redstone.js` 12-block push, sticky retract safety, `IMMOVABLE` additions, diagonal wall check, timer dedup; `structures.js` `rng()` in `placeRuinedPortal` & End Ship `BREWING_STAND` on `y=61`; `dimensions.js` air-only portal interiors.
- **`G-M8..G-M13` (Render/Workers/Lifecycle):** Fix `sky.js` `roofCache` (`roofOriginX + 16`) & `setDimension` reset; clamp GLSL `pow`/`normalize`; dispose `cubeMatCache`, held/offhand maps, procedural mob `BoxGeometry`, `DropManager`, `VehicleManager`, boss/sonicBeam, Trident 5x `BoxGeometry`, `DistantHorizons`; expand `webglcontextrestored` hook; delete failed GLB load promises; fix `w.onerror` `_inFlightMeshes` cleanup + `hasWorkers` frame cap + `maxNonAirY ?? 127` + `lightRGB` copy; fix `DistantHorizons` `hRaw+1.0` & skirts/fog/quadrant culling; fix `main.js` waypoint `-${dim}`, `saveCurrentWorld` 8 fields, `returnToTitle`/`respawnPlayer` cleanup, `effectLevels = {}`, `meta` in MP piston/repeater, portal cooldown, dev-gate `window.__MC_GAME__`.
- **`G-M14..G-M18` (Gameplay/Net/UX):** Fix immortal 0-HP burning mobs, Piglin aggro & `admireTimer`, Blaze/Ghast `dist<24`, baby scale, `BASALT_DELTAS` slime; fix `crafting.js` `terracotta_craft`/refund/offhand/8 outputs/buckets; protect Elytra in `damageArmor`, `NaN` guards, `applyEnchantOffer`, brewing fuel/bottle count; fix boss Creative dmg/`performance.now()`/Warden wall collision/Beacon 3D radius; prevent permanent Trident loss, Channeling storm/sky, `ensureBuriedTreasureChest` dupe, `locateFeature` `cr=0`; fix `physics.js` footprint/Elytra/sneak-lock/void dmg, minecart collision, `audio.js` `_setLoop`/`setTimeout`/`setMuted`/`onended`, `builder.js` `fillSphere` cap & `undo` `meta`/dim; fix `net.js` listener/dedup/`leave()` race/`onDisconnect`/`sp`/`fl` hash/re-entrant `hello` DoS, `remote-players.js` 180° yaw flip, `storage.js` `listWorlds()` cursor, `sw.js` `waitUntil`/`ignoreSearch`, `controls.js` `resetInputs()`/multi-touch, `ui.js` station live refresh/craft count/Trade full-inv/Enchant `{}`/Anvil debounce, `worldmap.js` `BLOCK.LAVA`/caching/dim scope.

## Tier-3 Project, Tooling, Tests & Docs `PROPOSE FIX`

- **`P-B1`**: Export `MOB_SPECS` in `js/entities.js:7`, assert `mobKeys.length > 0` in `tools/stats.mjs:204`, regenerate `docs/project-stats.json`.
- **`P-B2`**: Remove dead `registerHooks` stub in `tests/core.test.mjs:2`; add Node `20` to `.github/workflows/ci.yml`.
- **`P-B3`**: Update `SECURITY.md:30-40` to match actual RTDB & secret-scan behavior.
- **`P-B4`**: Update `docs/ARCHITECTURE.md` (accurate 7-node Mermaid, `EndBossManager`, `{ type:'mesh', vol, version, epoch, smoothAO }`, 3 CDN deps, `16` core vs `11` shell, drop manual LOC column, compact Trade-offs table).
- **`P-B5`**: Fix `docs/DEVELOPMENT.md:36` (`archives-vault/` excluded) & complete Block/Mob/Biome/Command recipes; fix `docs/COMMANDS.md` (`Q` drop, sprint, double-tap flight, host guards, `/kill`, args).
- **`P-M2, P-M4, P-M5, P-M6, P-M7, P-M8, P-M9, P-M10`**: Fix `tests/core.test.mjs` (`mockUV.idx`, kelp `<12`), `tests/models.test.mjs` (CWD, reverse check), `tools/deps.mjs`/`doctor.mjs`/`audit.mjs` (remove brittle `27/11` exact count, single source of truth, `sw.js` syntax, `WORLD_PRESETS` vs RTDB, `25 MB` cap, `cc` assert), `README.md`/`README.ru.md`/`CHANGELOG.md`/`DEPLOY.md`/`BENCHMARKS.md`, `types/env.d.ts` & `types/vendor.d.ts`, `tools/generate_mob_glbs.py` docstring & UV clips.

---

## `ESCALATE` (4 Decisions Needed from User)

1. **`G-B5` (RTDB Auth & Passwords):** Enable free **Firebase Anonymous Auth** + UID-locked rules + host-verified password handshake (requires toggling Anonymous Sign-In in Firebase Console), OR keep unauthenticated demo rooms and document them honestly.
2. **`G-B20` (Offline PWA CDN Caching):** Cache pinned CDN origins (`cdn.jsdelivr.net`, `www.gstatic.com/firebasejs/11.1.0/`) in `sw.js` (`CDN_CACHE`) for true offline launch, OR keep same-origin only and require prior HTTP cache.
3. **`G-M18` / `0.4.0` Block IDs (`175/200`) & Atlas (`206/256`):** Widen to `ITEM` base `1024` / `Uint16Array` + `ATLAS_GRID=32` (or `DataArrayTexture`) before `0.4.0`, OR pack Copper variants into `Chunk.meta` first.
4. **`P-M1` (`ROADMAP.md` Parity Scores):** Replace subjective `80–95%` scores with concrete `Done / Remaining` checklists pinned to Minecraft Java `1.21.4`, OR keep them labeled as manual estimates.

---

## `CONTEST` (10 Stage 8 YAGNI Rejections — Checkable Evidence)

1. Paid Cloud Functions & managed TURN servers — violates $0 static-hosting design (`firebase.json`, `package.json`).
2. WebGPU compute backend & TSL `NodeMaterial` adapter now — CPU greedy meshing is `10.26 ms/chunk` with zero WebGL2 E2E yet.
3. `IndexedDB` v2 multi-store `chunkDeltas` migration before profiling autosave latency (keep lightweight metadata/cursor fix in `listWorlds()`).
4. Moving worldgen/structures/lighting to workers before browser frame-drop traces.
5. Content-hash `release-manifest.mjs` SW pipeline for a `3.46 MB` (`132`-file) zero-build site.
6. Claiming `firebase.json:47` `.glb` `no-cache` conflicts with `sw.js` SWR (it cleanly enables ETag/304 background refresh).
7. Moving 38 files into `js/core|shell|render` & renaming `living-world.js`/`endgame.js` (remove exact `27/11` gates instead).
8. 38-node Mermaid diagram (use accurate 7-node subsystem diagram).
9. Splitting `docs/project-stats.json` into 2 JSON files (fix `MOB_SPECS` + `>0` assert in place).
10. Full RFC boilerplate inside `ROADMAP.md` (add one compact Trade-offs & Known Limits table in `ARCHITECTURE.md` only).

---

## `DECLINE` (4 Low-Payoff Nits)

- `G-N1` (Dec 24 `#chat-log` overlap already resolved by `css/style.css:243-255`; `texImage3D` is Three.js internal).
- `P-N4` (3x redundant cycle check inside `<1s` `npm run verify`).
- `P-N5` (`MD022/MD032` blank lines, unused `base64` import in `generate_mob_glbs.py`, `parity-matrix.svg` snapshot note).
- `G-N6` (4 plank variants mapping to `OAK_PLANKS` until distinct plank block IDs are added).
