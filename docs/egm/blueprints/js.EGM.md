# Game Engine Modules (`js/`)

## Overview

Zero-build ES module game engine for **Minecraft Neon Edition** (`0.3.0-pre`). Contains **38 modules** split strictly into **16 pure-core** simulation modules, **11 pure-shell** audio/UI/network/persistence/worker modules (all 27 free of `three` imports), and **11 Three.js WebGL2** rendering/scene modules.

## Interface

### Pure-Core Layer (16 modules, zero `three` imports)

- **`constants.js`**: `CHUNK_SIZE=16`, `CHUNK_HEIGHT=128`, `SEA_LEVEL=58`, `MAX_LIGHT=15`, `GRAVITY=28.0`, `JUMP_VELOCITY=9.2`, `WALK_SPEED=4.6`, `SPRINT_SPEED=6.5`, `SNEAK_SPEED=2.0`, `FLY_SPEED=11.0`, `SWIM_SPEED=3.2`, `PLAYER_WIDTH=0.6`, `PLAYER_HEIGHT=1.8`, `PLAYER_EYE_HEIGHT=1.62`, `REACH_DISTANCE=5.2`, `MAX_STACK=64`, `DAY_TICKS=24000`, `TICKS_PER_SECOND=40`, `DIMENSION` (`3`), `STATUS_EFFECT` (`17`), `BLOCK` (`176`, IDs `0..175`), `ITEM` (`128`, IDs `200..358`), `BIOME` (`19`: 14 Overworld + 5 Nether), `BIOME_LIST`, `BIOME_TO_IDX`, `BIOME_COLORS`, `BIOME_LABELS`, `WORLD_PRESETS` (`5`), `TOOL_TIER` (`6`), `NAME_TO_ID` (`303` keys).
- **`blocks.js`**: `BLOCK_DEFS` (`176`), `ITEM_DEFS` (`128`), `SMELT_RECIPES` (`23`), `FUEL_VALUES` (`20`), 14 `Uint8Array(256)` LUTs (`SOLID_LUT`, `TRANSPARENT_LUT`, `LIQUID_LUT`, `WATERLOGGED_LUT`, `OCCLUDES_AO_LUT`, `LIGHT_LUT`, `LIGHT_RGB_R/G/B`, `LEAF_DIM_LUT`, `IS_LEAF_LUT`, `CUSTOM_MODEL_LUT`, `BIOME_TINT_LUT`, `HAS_DROP_LUT`), helpers (`isBlock`, `getDef`, `isSolid`, `isTransparent`, `isLiquid`, `isCross`, `isInteractive`, `getMaxStack`, `getToolType`, `getToolTier`, `getAttackDamage`, `getFoodInfo`, `getArmorInfo`, `canHarvest`, `getBreakTime`, `getBlockDrop`, `getBlockDrops`, `getLightRGB`, `isHalfBlock`, `getAllPlaceableAndItems`).
- **`crafting.js`**: `RECIPES` (`163`: `113` pattern, `50` shapeless), `matchRecipe`, `getRecipeIngredients`, `getRecipeDimensions`, `canCraftRecipe`, `getCraftableRecipes`, `craftFromInventory`.
- **`enchanting.js`**: `ENCHANTS` (`17`), `BREW_RECIPES` (`10`), `getEnchantCategory`, `countNearbyBookshelves`, `generateEnchantOffers`, `applyEnchantOffer`, `computeAnvilResult`, `formatEnchantTooltip`, `tickBrewingStand`.
- **`inventory.js`**: `Inventory` (`36` main/hotbar + `4` armor + `1` offhand = `41` slots; `getSelected`, `getOffhand`, `setOffhand`, `swapMainAndOffhand`, `consumeOffhand`, `damageOffhandTool`, `hasWorkingElytra`, `isWearingGoldArmor`, `damageElytra`, `getKnockbackResistance`, `getArmorToughness`, `getArmorEnchantLevel`, `getArmorDefense`, `setSelectedSlot`, `cloneStack`, `addItem`, `countItem`, `removeItem`, `consumeSelected`, `damageSelectedTool`, `damageArmor`, `swapOrMergeSlots`, `splitSlot`, `clear`, `serialize`, `deserialize`).
- **`endgame.js`**: `NETHERITE_UPGRADE_MAP` (`9`), `computeSmithingResult`, `detectWitherSummonPattern`, `BEACON_PAYMENT_IDS` (`5`), `BEACON_POWERS` (`5`), `evaluateBeaconPyramid`.
- **`noise.js`**: `CACHE_SIZE=16384`, `CACHE_MASK=16383`, `HEIGHT_UNSET=-32768`, `mulberry32`, `hashSeed`, `WorldNoise` (`sampleColumn`, `fbm2D`, `getContinentalness`, `getBiome`, `getHeight`, `getCaveBiome`, `isDeepDarkColumn`, `getNetherBiome`, `isCave`, `fillChunkCaveMask`).
- **`world.js`**: `chunkCoord`, `localCoord`, `chunkKey`, `packChunkKey`, `posKey`, `Chunk`, `World` (`getChunk`, `ensureChunk`, `getBlock`, `setBlock`, `setBlockWithMeta`, `getMeta`, `setMeta`, `getPower`, `setPower`, `getBiome`, `getSkyLight`, `getBlockLight`, `getLight`, `getLightRGB`, `getHighestOpaqueY`, `getSurfaceY`, `findSpawnPoint`, `markDirty`, `scheduleGravity`, `scheduleFluid`, `scheduleFluidNeighbors`, `generateChunk`, `computeChunkLighting`, `recomputeLocalLight`, `getOrCreateFurnace/Chest/BrewingStand/Beacon`, `tick`, `growSapling`, `explode`, `unloadDistantChunks`, `exportDeltas`, `importDeltas`), re-exports `isSolid`, `isTransparent`.
- **`lighting.js`**: `computeChunkLighting`, `relightBordersAfterGen` (pooled `Int32Array` BFS queues `Q_CAP=98304`).
- **`fluids.js`**: `FLUID_MAX_WATER=7`, `FLUID_MAX_LAVA_OVERWORLD=3`, `FLUID_MAX_LAVA_NETHER=7`, `stepFluids`.
- **`redstone.js`**: `FACING_VEC_4`, `PISTON_DIRS`, `scheduleRedstoneTimer`, `updateRedstoneNetwork`, `tickRedstone`.
- **`dimensions.js`**: `validateAndLightNetherPortal`, `checkAndActivateEndPortal`, `buildReturnNetherPortal`, `DimensionManager` (`activeWorld`, `getWorld`, `switchTo`, `exportAll`, `importAll`).
- **`living-world.js`**: `GOLD_ARMOR_IDS`, `isWearingGoldArmor`, `PIGLIN_BARTER_TABLE` (`13` entries, total weight `150`), `rollPiglinBarter`, `SILENT_BLOCKS`, `isVibrationSilent`, `detectSculkTrigger`, `AQUATIC_MOBS`, `getTridentDamage`, `getBuriedTreasureCoords`, `ensureBuriedTreasureChest`, `locateFeature`.
- **`structures.js`**: `placeVillage`, `placeDesertTemple`, `placeDungeon`, `placeRuinedPortal`, `placeStrongholdPortalRoom`, `placeNetherFortress`, `generateEndIslandChunk`, `placeAncientCity`, `placeShipwreck`, `placeOceanMonument`, `placeBastionRemnant`, `placeJungleTemple`.
- **`mesher-core.js`**: `packChunkVolume`, `buildChunkMeshData`, `buildChunkMeshDataFromVolume` (`38 B/vert` vertex layout: `pos` 12B, `norm` 3B, `uv` 8B, `ovTint` 3B, `col` 3B, `light` 2B, `lightRgb` 3B, `waterDepth` 1B, `flags` 1B, `tileIdx` 2B).
- **`net-protocol.js`**: `MP_PROTOCOL_VERSION=1`, `ROOM_CODE_ALPHABET`, `ROOM_CODE_LENGTH=6`, `MAX_CHAT_LEN=200`, `MAX_NAME_LEN=18`, `MAX_ROOM_NAME_LEN=28`, `MAX_PLAYERS_LIMIT=12`, `DEFAULT_MOVE_HZ=20`, `RELAY_MOVE_HZ=10`, `SKIN_PRESETS` (`8`), `getSkinPreset`, `generateRoomCode`, `normalizeRoomCode`, `isValidRoomCode`, `sanitizeName`, `sanitizeRoomName`, `sanitizeChatText`, `generatePeerId`, `makeUniqueName`, `buildInviteUrl`, `readRoomParamFromUrl`, `sha256Hex`, `packMove`, `unpackMove`, `encodeArmorMask`, `decodeArmorMask`, `lerpAngle`, `chunkDeltaEntries`, `isValidBlockCoord`, `isValidPacket`, `SlidingRateLimiter`.

### Pure-Shell Layer (11 modules, zero `three` imports)

- **`audio.js`**: `AUDIO_BASE='./assets/audio'`, `SAMPLE_LIST` (`44` samples), `PROBE_DIRS` (`14` rays), `SoundEngine` (`unlock`, `setVolume`, `setMusicEnabled`, `updateAcoustics`, 35 SFX methods).
- **`builder.js`**: `MAX_UNDO=20`, `MAX_BLOCKS_PER_OP=4096`, `BuilderTools` (`fillBox`, `fillSphere`, `fillPyramid`, `undo`).
- **`controls.js`**: `GameControls` (`requestPointerLock`, `exitPointerLock`, `setEnabled`, `getInput`; desktop incl. Cyrillic keys + mobile touch joystick & hold buttons).
- **`firebase-config.js`**: `FIREBASE_CONFIG` (`minecraft-neon-2026`, `europe-west1` RTDB), `ICE_SERVERS` (`4` Google STUN, `0` TURN).
- **`hud-icons.js`**: `HUD_ICONS` (`17` 9x9 crispEdges SVG data URIs), `EFFECT_LABELS` (`17` status effects).
- **`mesh-worker.js`**: Worker `self.onmessage` handler (`init`, `mesh` -> `ready`, `meshed`, transfers `11` ArrayBuffers per non-null mesh buffer).
- **`net.js`**: `MultiplayerManager` (dual WebRTC DataChannels `game`/`move` + Firebase RTDB fallback, `17` C2H packet types, `25` H2C packet types, rate limiters, host timers).
- **`physics.js`**: `getBlockBoxMaxY`, `aabbIntersectsBlock`, `stepPlayerPhysics`, `raycastVoxel` (Amanatides-Woo 3D DDA, `64`-step cap).
- **`storage.js`**: `DB_NAME='MinecraftNeonDB'`, `DB_VERSION=1`, `STORE_NAME='worlds'`, `LS_FALLBACK_KEY='minecraft_neon_worlds_v1'`, `listWorlds`, `saveWorld`, `loadWorld`, `deleteWorld` (cached `dbPromise` + `InvalidStateError` retry).
- **`ui.js`**: `UIManager` (`19` modals, `32` slash command case labels / `29` commands + `3` aliases, `33` palette actions, `6` villager trades, dirty-checked `updateHUD`).
- **`worldmap.js`**: `WorldMapSystem` (`setWorld`, `addWaypoint`, `removeWaypoint`, `clearWaypoints`, `getNearestWaypoint`, `render` 240x240, `screenToWorld`).

### Three.js WebGL2 Layer (11 modules)

- **`main.js`**: Side-effect entrypoint instantiating `MinecraftNeonApp`, registers `./sw.js`, exposes `53`-method `window.__MC_GAME__` API, Web Worker pool (`min(2, max(1, cores-1))`), chunk streaming, `emitVibration`, `webglcontextlost`/`webglcontextrestored`.
- **`mesher.js`**: Re-exports `mesher-core.js` functions + `createChunkMaterials`, `buffersToMeshes`, `buildChunkMeshes`.
- **`textures.js`**: `collectAllTileNames`, `createTextureAtlas` (`256x256` 16x16 grid, Sobel normal + PBR canvases, `209` `drawTile` cases, `6` block PNG overrides, `6` item PNG overrides, `10` crack textures, `getItemIcon`, `getBlockCubeMaterials`, `buildHeldItemMesh`).
- **`entities.js`**: `MOB_SPECS` (`26` mobs, module-private), `MobManager`, `DropManager`, `ParticleManager` (`InstancedMesh`, default cap `256`).
- **`mob-assets.js`**: `MOB_MODEL_TYPES` (`14` mob GLBs; `+ 'player'` = `15` total), `preloadAllModels`, `areModelsReady`, `whenModelsReady`, `hasModel`, `instantiateMobRig` (`14` GLB + `12` procedural), `instantiatePlayerRig`.
- **`boss.js`**: `EndBossManager` (`200 HP`), `WitherBossManager` (`300 HP`), `BeaconBeamManager` (`BEACON_TINTS`), `WardenBossManager` (`500 HP`).
- **`projectiles.js`**: `ProjectileManager` (`13` projectile kinds: `arrow`, `pearl`, `eye`, `snowball`, `egg`, `fireball`, `wither_skull`, `shulker_bullet`, `firework`, `trident`, `tnt`, `falling`, `xp`).
- **`sky.js`**: `SkySystem` (`CLOUD_COUNT=42` single `InstancedMesh`, `520` stars, `480` rain/snow points, `32x32` roof cache, `DAY_TICKS` cycle).
- **`distant-horizons.js`**: `DistantHorizons` (2-ring Overworld LOD: `inner..168` step `8`, `168..296` step `16`, deferred Ring 2).
- **`remote-players.js`**: `renderSkinPreviewDataUrl`, `RemotePlayerManager` (GLB player rigs, 64x64 procedural skins, alpha lerp `dt*14`).
- **`vehicles.js`**: `VehicleManager` (boats and minecarts on normal/powered rails).

## Invariants

- **Pure/Three.js boundary**: `27` pure modules contain zero `from 'three'` imports; `16` core modules are strictly gated in `tools/doctor.mjs` and `tools/deps.mjs`.
- **Disjoint IDs**: `BLOCK` (`0..175`) and `ITEM` (`200..358`) fit disjoint ranges; `NAME_TO_ID` overwrites `BLOCK.KELP (141)` with `ITEM.KELP (349)` (`303` keys total) [`constants.js:NAME_TO_ID`].
- **Coordinate bounds mismatch (flagged)**: `CHUNK_HEIGHT=128` [`constants.js:CHUNK_HEIGHT`], while `isValidBlockCoord` validates `0 <= y < 96` [`net-protocol.js:isValidBlockCoord`] and `mesher-core.js` header comment references `96` (buffer uses `CHUNK_HEIGHT`).
- **Known code defects surfaced during bootstrap scan**:
  - `entities.js:damageMob`: references undeclared `m.spec.isWitherSkeleton` instead of `mob.spec.isWitherSkeleton` (throws `ReferenceError` on mob death).
  - `noise.js:fillChunkCaveMask` vs `world.js:generateChunk`: zeroes `y <= maxH-5` while `generateChunk` reads `y <= h-4` (stale bytes from prior chunks).
  - `crafting.js:RECIPES`: `terracotta_craft` (4x `CLAY_BALL`) is shadowed by earlier `clay_block`; `craftFromInventory` does not refund ingredients when `addItem` leaves overflow.
  - `textures.js:renderItemPixels16`: `pickMat()` and armor branch default unknown material names (including gold) to `'diamond'` before reaching `switch(id)`.
  - `ui.js:closeAllModals`, `_handleSlotRightClick`, `renderChestModal`: drop `enchants`/`customName`/`shulkerItems` metadata on close/right-click, and chest right-click bypasses shulker nesting guard.
  - `entities.js:MobManager.attachRigToMob`: unconditionally sets `mob.isGlb = true` even for procedural fallback rigs.
  - `entities.js:MobManager.update`: `BASALT_DELTAS` maps `'magma_cube'` to `'slime'`.
  - `main.js:loadAndStartWorld`: does not reassign `boss/wither/warden.world` or re-run `_bindWorldNetHooks()` after `dimensions.importAll()`; `saveCurrentWorld()` omits `effects`, `absorption`, `flying`, `spawnPoint`, `lastDeathPos`, `sculkWarnings`.

## Side Effects

- Global DOM & WebGL2 lifecycle (`#game-canvas`, `#webgl-lost-modal`, `window.__MC_GAME__`, service worker registration `./sw.js`).
- `localStorage` keys: `minecraft_neon_settings_v1`, `minecraft_neon_worlds_v1` (fallback), `minecraft_neon_mp_name`, `minecraft_neon_mp_skin`, `minecraft_neon_wp_v1_<worldId>`.
- `IndexedDB`: `MinecraftNeonDB` v1, store `worlds` (`keyPath: 'id'`).
- Network: CDN imports (`firebasejs/11.1.0`, `three@0.170.0`, `simplex-noise@4.0.3`), Firebase RTDB (`mp/public`, `mp/rooms`), WebRTC P2P STUN (`stun*.l.google.com:19302`), `./assets/audio/*.mp3` (`44`), `./assets/models/*.glb` (`15`), `./assets/textures/{blocks,items}/*.png` (`12` overrides).
- Off-thread Web Workers: up to `2` module workers running `./js/mesh-worker.js` with Transferable `ArrayBuffer` detachment.

## Verification

- Run: `npm test && npm run deps`
