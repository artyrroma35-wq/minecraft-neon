# Game Engine & Gameplay Defect Audit Report (Complete — 6/6 Goldfish)

**Target:** `/storage/emulated/0/Documents/minecraft-neon` (`js/*.js`, `index.html`, `css/style.css`, `sw.js`, `database.rules.json`)  
**Mode:** Isolated Goldfish code & architecture review (read-only; zero source files modified).

## Reviewer Status

| Reviewer | Subagent Type | Status |
| --- | --- | --- |
| `Game Worldgen Critic` | `egm-design` (Step 4) | `completed` |
| `Game Render TRIZ` | `egm-inventive-catalyst` (Step 4) | `completed` |
| `Game Render Auditor` | `egm-codebase-details` (Step 4) | `completed` |
| `Game Gameplay Auditor` | `egm-codebase-details` (Step 4) | `completed` |
| `Game Net Security Critic` | `egm-design` (Step 4) | `completed` |
| `Game UX & Mobile Critic` | `egm-zoom-out` (Step 4) | `completed` |
| Wave 1 `goldfish-explorer` (15 scouts) | Scout (Step 1) | `completed (15/15)` |
| `Stage 9B Codebase Details` | `egm-codebase-details` (Step 3) | `completed` |

All **6/6** dedicated isolated Goldfish auditors completed cleanly (after switching model following earlier `429` burst exhaustion). Every finding below is grounded in full-file reads and exact `file:line` references.

---

## Blockers (21)

### Gameplay & Entities
1. **`G-B1` — Undeclared `m` crashes on every mob kill (`ReferenceError`)**: `js/entities.js:546-559` (`MobManager.damageMob`) checks `m.spec.isWitherSkeleton` instead of `mob.spec.isWitherSkeleton`, throwing before drowned trident drop, XP orb, and `_removeMob(mob)` (leaving dead `hp <= 0` mobs frozen).
2. **`G-B2` — `Efficiency I–V` never speeds up mining in live gameplay**: `js/main.js:2696` passes `sel?.id` (number) instead of stack `sel` to `getBreakTime()`; `_unpackTool()` (`js/blocks.js:1303-1315`) reads `.enchants` only from objects.
3. **`G-B7` — `attachRigToMob()` forces `mob.isGlb = true` unconditionally**: `js/entities.js:168-173` overrides `rig.isGlb = false` for all 12 procedural rigs and failed GLB loads, breaking GLB hot-swap (`entities.js:315-319`) and safe geometry disposal.
4. **`G-B8` — `Inventory.splitSlot()` strips all stack metadata**: `js/inventory.js:252-267` returns plain `{ id: s.id, count: half }` instead of cloning `durability`, `enchants`, `customName`, `shulkerItems`.
5. **`G-B9` — `computeAnvilResult()` wipes packed `shulkerItems`**: `js/enchanting.js:121-128` omits `left.shulkerItems` when rebuilding output — renaming a Shulker Box in an anvil permanently deletes all stored items.
6. **`G-B10` — `stepPlayerPhysics()` discrete `collidesAt` tunneling**: `js/physics.js:322, 330-355, 430-467` allows `2.1`-block vertical drops (`vy = -42` at `dt = 0.05`) and `1.35–1.6`-block horizontal Elytra steps (`32 m/s`), tunneling through 1-block floors and walls.

### Rendering & World Visuals
7. **`G-B11` — Pistons (`PISTON`, `STICKY_PISTON`) are completely invisible (0 vertices)**: `js/blocks.js:659` sets `model: 'piston'` (`CUSTOM_MODEL_LUT = 1`), `js/mesher-core.js:868` handles only `m === 'piston_head'` in Pass A, and Pass B (`996`) skips all `CUSTOM_MODEL_LUT` blocks.
8. **`G-B12` — `redstone_wire` uses missing tile `'redstone_dust'` (renders as bedrock)**: `js/mesher-core.js:840` requests `tileUVFn('redstone_dust')`; actual tile is `'redstone_wire'` (`js/textures.js:1545`), so it falls back to `idx: 0` (bedrock).
9. **`G-B13` — Gold armor/tools render with diamond palette**: `js/textures.js:2276, 2296-2310` intercepts `Helmet`/`Chestplate`/`Leggings`/`Boots` before `switch(id)` and checks only `Iron`/`Netherite`; `pickMat()` also omits `Gold`. Custom `GOLD_HELMET..BOOTS` and `NETHERITE_*` silhouettes (`2700-2715`) are dead code.
10. **`G-B14` — All rain on land renders as snow**: `js/sky.js:489` sets `snowNow = isSnowBiome || playerPos.y > 55` while `SEA_LEVEL = 58` and land spawns `>= 59`.
11. **`G-B15` — `loadAndStartWorld()` skips boss world rebind & `_bindWorldNetHooks()`**: `js/main.js:1392-1435` leaves `boss.world`, `wither.world`, `warden.world` pointing at stale Overworld and all 9 world callbacks `null` when loading Nether/End saves.

### Worldgen, Lighting & Dimensions
12. **`G-B6` — Unzeroed `y = maxH - 4` in shared `CHUNK_CAVE_MASK` (horizontal slit seams)**: `js/noise.js:343` clears only `y <= maxH - 5` (`(maxY + 2) << 8`) while `js/world.js:764-780` reads `CHUNK_CAVE_MASK[idx]` at `y = h - 4` — stale `1` bytes from taller prior chunks carve 1-block horizontal slits beneath `SANDSTONE`/`DIRT`/`TERRACOTTA`.
13. **`G-B16` — `Q_CAP = 98304` silent BFS queue drop in `lighting.js`**: `js/lighting.js:14-17` has zero dedup (`inQueue` flag) and silently drops entries past `98304` during overlapping RGB/border relaxations, creating permanent black holes and clipped color halos.
14. **`G-B17` — `buildReturnNetherPortal()` clamps `by <= 116` above Nether bedrock ceiling (`y = 87`)**: `js/dimensions.js:69-97` spawns portals in the void above the Nether roof, overwrites `BEDROCK`/`CHEST`/`FURNACE`/`ANCIENT_DEBRIS`, sends ~170 individual relights, and passes `emitNet = false`.

### Multiplayer, Security, Storage & PWA
15. **`G-B3` — `isValidBlockCoord()` hardcodes `y < 96` vs `CHUNK_HEIGHT = 128`**: `js/net-protocol.js:262-278`, `js/main.js:714-725, 835-845`, `tests/multiplayer.test.mjs:110-120`.
16. **`G-B4` — `database.rules.json` rejects 3 of 5 `WORLD_PRESETS`**: lines `19, 37-38` accept only `'default' | 'superflat'`, blocking `'amplified'`, `'islands'`, `'skyblock'`.
17. **`G-B5` — Zero Firebase Auth, public `meta.passHash` replay, ephemeral `peerId` ban bypass**: `database.rules.json:1-122`, `js/net.js:156, 194, 298, 353-389, 794-796, 998`, `js/net-protocol.js:154-168`.
18. **`G-B18` — `_sendRelay` silently drops packets `> 48,000` UTF-16 chars & `_sendToPeer` drops `mobs`/`time`/`swing` on relay**: `js/net.js:557-566, 670-681, 804-826` (`welcome` packs all furnaces/chests in one packet; `chunkDeltaEntries` batches by count `320` instead of byte size; unreliable broadcasts never reach relay clients on mobile CGNAT).
19. **`G-B19` — Silent data loss in `storage.js` (`QuotaExceededError` swallowed, returns `true`)**: `js/storage.js:79-85, 114-130`.
20. **`G-B20` — PWA fails offline (`sw.js` skips all 3 CDN origins)**: `sw.js:31` bypasses `three@0.170.0`, `three/addons/*`, `simplex-noise@4.0.3`, and `firebasejs/11.1.0`.

### UX, Mobile HUD, Input & XSS
21. **`G-B21` — UI metadata wipes, right-click shulker nesting, `#hud` stacking trap, mobile HUD collisions, XSS & MP slash-command bypass**:
    - `js/ui.js:673-685` (`closeAllModals` drops `enchants`/`customName`/`shulkerItems` from `cursorItem` and `shulkerItems` from craft grids; `openModal('death')` leaves items stranded).
    - `js/ui.js:1135, 1163, 1180-1200` (`_handleSlotRightClick`, `_handleSlotClick`, `_tryShiftTransfer` strip metadata and merge without metadata equality).
    - `js/ui.js:1401-1420` (`renderChestModal` right-click omits shulker-in-shulker `filterFn`).
    - `index.html:60-95`, `css/style.css:164-170`: `#hud` `z-index: 10` traps `#mp-hud-badge` (`z:16`), `#darkness-overlay` (`z:21`), `#portal-overlay` (`z:22`), `#player-list-overlay` (`z:28`), `#sleep-overlay` (`z:35`) **below** `#touch-controls` (`z:15`) and `#chat-input-wrap` (`z:25`).
    - `css/style.css:225-277, 641-679, 869-887, 980-1013, 1138-1190`: `#joy-base`/`.touch-right` ignore `env(safe-area-inset-bottom)`; `#mp-hud-badge` covers `#compass-bar`/`.touch-top` on `360–412px`; `#waila-pill`/`#effects-bar`/`#boss-bar` collide; on `<560px` landscape height `#chat-log`/`#chat-input-wrap` cover crosshair/top HUD; desktop `touchMode: 'on'` leaves `#chat-input-wrap` on top of `#joy-base`.
    - `js/ui.js:520, 2145-2156, 2235, 2344-2346`: unescaped `innerHTML` XSS sinks (`worldMeta.seed` in `F3` debug overlay, `r.mode`/`r.worldType`/`r.players`/`r.maxPlayers`, `r.health`/`r.ping`, `w.mode`/`w.worldType`).
    - `js/ui.js:756-1055`: `/give`, `/livingkit`, `/kit`, `/bosskit`, `/redstonekit`, `/enchant`, `/effect`, `/heal`, `/tp`, `/dimension`, `/summon`, `/undo` run locally on MP clients with zero host guard.

---

## Majors (by Subsystem)

### Worldgen, Lighting, Fluids, Redstone, Structures & Dimensions
- **Badlands chunk X-boundary shift & bare border bands**: `js/world.js:756` adds `((wx >> 4) & 1)` only on top block (not lines `772, 781`); cave/ocean decor skips `0,15`, flora skips `0,1,14,15`.
- **Structure overlap & infinite chest/mob dupe on chunk reload**: `generateChunk()` has no mutual exclusion and re-overwrites `world.chests` / re-spawns `structureSpawns` every time an unloaded chunk reloads (`js/world.js`, `js/structures.js`).
- **`SPONGE` silent clear**: `js/world.js:466-477` skips `meta=0`, `onBlockChange`, neighbor dirty, relight, fluid scheduling.
- **`importDeltas()` omissions**: `js/world.js:1670-1735` skips `recalcMaxNonAirY()`, doesn't clear stale deltas on `merge=false`, skips `relightBordersAfterGen`, doesn't persist `endCrystals`/`endPillarsInit`.
- **`explode()` bugs**: `js/world.js:1580-1618` ignores `blastProof`/`REINFORCED_DEEPSLATE`, deletes container contents, carves water/lava, runs ~180 full BFS relights per TNT.
- **`growSapling()` loses trees**: `_place*Tree` uses `recordDelta=false` — grown trees vanish after unload/reload and overwrite solid ceilings (`js/world.js`).
- **`setBlock` / `recomputeLocalLight` / `tick`**: forgets `beacons.delete`; furnace lit/unlit resets `meta` facing; `recomputeLocalLight` checks only `lx <= 2 || >= 13` (light radius is `15`); `setBlockWithMeta` double-sets `meta`; `unloadDistantChunks` skips neighbor dirty & `fluidQueue` pruning; `maxNonAirY` never shrinks.
- **`scheduleFluid` & `packChunkKey`**: drops updates at `fluidQueue.length > 512`; `packChunkKey` aliases past `±32768`; float coords (`-0.2 >> 4 === 0`) mis-index axes; `getSurfaceY` lacks `DIMENSION.END`.
- **`lighting.js`**: `relightBordersAfterGen` ignores `lightRGB` (color seams across chunk borders); Nether sets `skyLight = 11` even in sealed tunnels (trees/grass grow in the dark); BFS dims water/leaves by `-1` instead of `-2`.
- **`fluids.js`**: dead `myId === BLOCK.LAVA` branch in `reactFluids`; `|| level === 0` (`L179`) spreads floating source horizontally into 5 columns; missing `isChunkLoaded` on infinite water (`L118-124`); accumulator reset drops `dt`; `unshift(...deferred)` `O(N*M)`; `findFlowSlopeDist` lacks `visited`.
- **`redstone.js`**: piston cap is `11` instead of `12` (`L71-82`); sticky piston retract overwrites `BEDROCK`/`CHEST` (`L95-105`); `IMMOVABLE` misses `REINFORCED_DEEPSLATE`, `BREWING_STAND`, `BEACON`, `SHULKER_BOX`, `BED`, extended pistons (`meta & 8`); diagonal step-up bypasses solid blocks & box bounds (`L161-172, 211-222`); timer dedup uses `(x,y,z,action)` instead of `(x,y,z)` & resets delay on rapid pulses; door toggle resets `meta = 0`.
- **`structures.js` & `dimensions.js`**: `placeRuinedPortal` calls `Math.random()` (`L180`); End Ship `BREWING_STAND` floats at `y=62` over air `y=61`; `validateAndLightNetherPortal` & `checkAndActivateEndPortal` overwrite non-air interiors.

### Rendering, Textures, Workers, Sky, LOD & `main.js`
- **Broken `roofCache` in `sky.js:497-506`**: compares `bx - roofOriginX` after assigning `roofOriginX = bx - 16`, running 1,024 `getHighestOpaqueY` calls every rain frame.
- **GLSL `NaN` risks on mobile GPUs**: `pow(0.0, y)`, `pow(1.0 - ndotv, 5.0)`, `normalize(sunDir + viewDir)` (`js/mesher.js:206, 228, 244, 250`).
- **GPU leaks**: `textures.js:3140` `cubeMatCache.clear()` without `.dispose()` (6x per load); `main.js:2231-2299` held/offhand `TextureLoader().load()` on every switch without `.map.dispose()` (and `_updateHeldItem` misses `end_rod` check); `mob-assets.js` procedural rigs allocate fresh `BoxGeometry` never disposed in `_removeMob`; `DropManager.matCache` & `sharedGeom` never disposed; `VehicleManager.remove()` leaks geometries/materials; `boss.js` `EndBossManager`/`WitherBossManager`/`WardenBossManager` leak geometries/materials (`sonicBeam` leaks a `LineBasicMaterial` per Sonic Boom); `projectiles.js:132-145` leaks 5 `BoxGeometry` per Trident throw; `distant-horizons.js:74-85` `dispose()` skips `material.dispose()`/`scene.remove(group)`.
- **Incomplete `webglcontextrestored`**: `main.js:383-405` refreshes `atlas` + `crackTextures` only; misses `sky` sun/moon/glow textures, `cubeMatCache`, `remotePlayers` skin/tag/icon textures, `entities.js` `cachedShadowTex`, `DropManager.matCache`, `mob-assets` GLB textures, active held cross-block textures.
- **Atlas (`206/256`) & block ID (`175/200`) ceilings**: zero overflow checks; GLSL hardcodes `16.0`/`0.0625`/`0.0609`.
- **Worker pool wedge & uncapped packing**: `main.js:1170-1174` `w.onerror` omits `w.terminate()` and `_inFlightMeshes` cleanup (4 orphaned keys freeze meshing permanently); `hasWorkers` loop lacks `4.5ms` cap; `packChunkVolume` allocates ~290.6 KB one-way & scans 3×3 twice; `mesher-core.js:354` uses `c.maxNonAirY || CHUNK_HEIGHT - 1`.
- **`fillVolumeFromWorld` drops `lightRGB` above neighbor `maxNonAirY`**: `js/mesher-core.js:290-315`.
- **`DistantHorizons` seams & overdraw**: `inner = renderDist*16 - 8` overlaps loaded chunks at `hRaw + 0.35` (should be `hRaw + 1.0`), `skirtBot` hangs over ocean when `h > 76`, fog mismatches `sky.js`, `renderDist >= 11` empties Ring 1, `frustumCulled=false` draws ~25K tris 360°.
- **`main.js` lifecycle/state**: `loadAndStartWorld` waypoint key lacks `-${dim}` (`L1466` vs `L1125`); `saveCurrentWorld` drops `spawnPoint`, `effects`, `effectLevels`, `absorption`, `lastDeathPos`, `sculkWarnings`, `gliding`, `portalProgress`; `returnToTitle()`/`respawnPlayer()` skip full cleanup; milk/Totem skip `effectLevels = {}`; `PISTON`/`REPEATER` network placement drops `meta`; portals lack cooldown; `window.__MC_GAME__` exposes mutators in prod; `mob-assets.js` caches failed GLB loads forever; `SkySystem.setDimension` leaves `wetness` & Overworld glow.

### Gameplay, Entities, Bosses, Crafting, Physics, Audio & Builder
- **`entities.js`**: fire/daylight burn subtracts `hp` below 0 before `damageMob` (immortal 0-HP mobs, `L708-718`); `BASALT_DELTAS` spawns `'slime'` (`L630`); Piglin ignores damage aggro when player wears gold (`L544`); Blaze/Ghast `dist < 24` dead behind `dist < 18` (`L828, 843`); Piglin `admireTimer` skips `hitFlash` decay (`L750-763`); no ceiling collision & wall spin (`L972-991`); `applyRemoteSnapshot`/Creeper reset wipe baby scale `0.56`; `ParticleManager` drops critical particles when spores fill 256 cap; Axolotl hunt comment mismatch (`L788`).
- **`crafting.js`**: shadowed `terracotta_craft` (`L823`); `craftFromInventory` no refund on full inv (`L1009-1028`); offhand mismatch (`L986` vs `L1009`); 8 mismatched recipe outputs (`oak/birch/spruce_planks_from_sap`, `bone_meal_bread`, `egg_cookie`, `fire_res_cream`, `spawner_deco_note`, `golden_apple_regen`, `sea_lantern` x4 vs x1, `dye_blue` from Dandelion); bucket recipes destroy empty buckets.
- **`inventory.js` / `enchanting.js` / `endgame.js`**: `damageArmor` destroys Elytra (contradicts `damageElytra` clamp `1`); `addItem` doesn't guard `NaN`; `applyEnchantOffer` mutates in place & downgrades higher enchants; `tickBrewingStand` burns fuel with no valid recipe & drops bottle stacks `> 1`; dead `riptide` enchant; `computeSmithingResult` `NaN` durability & missing `count >= 1`.
- **`boss.js` / `projectiles.js` / `living-world.js`**: `EndBossManager` hits Creative players; all 3 bosses hardcode melee dmg `8` & use `performance.now()` (jump on pause); `Wither`/`Warden` lack horizontal wall collision; Warden anger decays during chase & snaps to surface; `BeaconBeamManager` double-evaluates & has infinite vertical radius; **Tridents permanently lost** on `maxAge` (`36s`), unenchanted hit, or `clearAll`; Loyalty (`24 m/s`) slower than Elytra boost (`27 m/s`); fast projectiles tunnel; Channeling ignores storm/sky access; `ensureBuriedTreasureChest` infinitely dupes/overwrites loot; `locateFeature` skips `cr=0` & returns Overworld coords in Nether/End; duplicated `isWearingGoldArmor`.
- **`physics.js` / `vehicles.js` / `audio.js` / `builder.js`**: center-point-only ground checks; Elytra unequip cancels fall damage & wall-grind stays gliding; cobweb jump climbs `1.8 m/s`; sneak edge-lock freezes midair when block breaks; void dmg reported as `lavaDamage`; minecart lacks X/Z solid collision; `audio.js` unused `wind_breeze`/`river_water`/`campfire_crackle`, broken `_setLoop` stop timing, untracked `setTimeout` chains, missing `setMuted()`, `musicSrc.onended` race, failed fetch cached forever, reverb routed to music; `builder.js` `fillSphere` exceeds `4096` (~4,189), `undo` loses `meta` & ignores dimension.

### Multiplayer, Storage & PWA
- **`database.rules.json`**: missing `players <= maxPlayers`, future `updatedAt` pins fake rooms in browser forever, no member cap/`hasChildren`, unvalidated `sig`/`relay` keys, unbounded `state` floats.
- **`net-protocol.js`**: `encodeArmorMask` drops Gold/Netherite/Elytra; `sha256Hex` static prefix + FNV-1a fallback; `sanitizeChatText` leaves `<>`; `SlidingRateLimiter` unbounded key leak; `isValidPacket` checks only `t`.
- **`net.js`**: `processedSigIds`/`processedRelayIds`/`attachedSigSenders` leak & listeners never detached in `_removePeer`; unawaited `leave()` race; host missing `onDisconnect` on `meta`/`sig`/`relay`; `sendLocalMove` hash omits `sp`/`fl`; re-entrant `hello` amplification DoS; raw `{ ...msg }` broadcast spoofing; unchecked `fe`/`ch`/`pvp_hit`/`mob_hit`/`tnt`; no `iceConnectionState` recovery; STUN-only (no TURN).
- **`remote-players.js`**: `upsert` yaw vs `applyMove` `yaw + Math.PI` (180° flip); `iconMatCache`/held geometry leaks; no `webglcontextrestored` hook.
- **`storage.js` & `sw.js`**: missing `tx.onabort` (promises can hang forever); `listWorlds()` loads full world blobs into RAM (`store.getAll()`); no `schemaVersion`; `localStorage`/IDB split-brain; `MEDIA_EXT` background refresh missing `event.waitUntil()`; empty `install` precache; `/?room=ABC123` cache miss without `{ ignoreSearch: true }`.

### UX, Mobile Controls & `worldmap.js`
- **`controls.js`**: `setEnabled(false)`/`blur`/`pointerlockchange` leave `sneak`, `.pressed`, `joyKnob`, `touchLook`, `dragLooking`, `Tab` stuck; `bindHold` skips `enabled` check, `touch.identifier`, and `mouseleave`; 2nd finger hijacks joystick; locking click fires attack/use; `E`/`Tab` fire while disabled; hardcoded Russian `e.key` instead of `e.code`.
- **`ui.js`**: Furnace/Brewing don't refresh slots while open; crafting output click freezes cursor count; `/give` ignores `maxStack`, `/fill` allows negative/`Infinity`, `/sphere`/`/pyramid` unbounded `r`, kits destroy worn armor; string seed concat in `renderEnchantModal`; Trade takes emeralds even when inventory is full; Enchant rejects empty `{}`; Anvil rename rebuilds 36 slots per keystroke; Beacon stale selection; `#cursor-item` paints over `#webgl-lost-modal` (`z-index: 90`); 17/18 modals lack ARIA/`role="dialog"`/focus trap; touch targets `<44px`; `#cursor-item` stuck at `(0,0)` on touch.
- **`worldmap.js`**: magic block ID `101` instead of `BLOCK.LAVA`; 57,600 main-thread lookups even on pin edits; waypoints not scoped by dimension; silent `shift()` deletes oldest pin at 12; `screenToWorld` hardcodes `240/120`.

---

## Key Nits (Summary)
- Mobile `#chat-log` overlap on Dec 24 screenshots reflects pre-`9daeeb5` cached `/` (`css/style.css:243-255` raises `#chat-log` to `bottom: 226px` above `#joy-base`), while new CSS audit caught the deeper `#hud` stacking-context & safe-area issues (`G-B21`).
- `texImage3D` Chromium warning has `0` hits in `js/` (comes from Three.js `0.170.0` / WebGL2 driver).
- `remote-players.js:536`: `triggerSwing` `0.26` vs `/0.24` sin overshoot; `fillText` lacks `maxWidth`; frame-rate-dependent damping (`0.82`).
- `sky.js:378-391`: per-frame 42 cloud `updateMatrix()` + `instanceMatrix` upload.
- `mesher-core.js:28,107,1164`: stale `// 31104` / `1536` comments & unreachable `!isLava || !topLiquidAir`.
- `hud-icons.js:22-23`: low-contrast wither heart; `#game-canvas` uses `100vh` instead of `100dvh`; absorption hearts overflow 360px row.
- `entities.js:665`: no natural spawn for `guardian`/`elder_guardian`.
- `crafting.js:763-768`: jungle/acacia/crimson/warped planks all map to `OAK_PLANKS`.
