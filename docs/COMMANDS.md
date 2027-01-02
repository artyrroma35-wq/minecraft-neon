# Controls, Slash Commands & QA Hooks

## Desktop Controls

| Key | Action |
| --- | --- |
| `W` `A` `S` `D` | Move (double-tap `W` or hold `Ctrl` to sprint) |
| Mouse | Look (click canvas to lock pointer) |
| `Space` | Jump / Swim up / Fly up / Double-tap in Creative to fly / Start **Elytra** glide mid-air |
| `Shift` | Sneak (dampens Sculk vibrations) / Fly down |
| `Q` | Drop held item |
| `LMB` | Mine block / Attack mob |
| `RMB` | Place block / Use item / Draw bow / Raise shield / Throw Trident / Firework boost / Barter / Trade / Tame / Mount / Zoom |
| `F` | Swap main-hand item with **Offhand** slot |
| `X` / `MMB` | Pick block under crosshair |
| `1`–`9` / Scroll | Select hotbar slot |
| `E` | Inventory & 2×2 Crafting |
| `M` | World Map & Waypoints |
| `K` | Command Palette |
| `T` / `/` | Open chat / slash command input |
| `Ctrl+Z` | Undo last builder operation (`/fill`, `/sphere`, `/pyramid`) |
| `TAB` | Multiplayer player list |
| `F5` | Cycle camera mode (1st person / 3rd person back / 3rd person front) |
| `F3` | Toggle debug overlay (FPS, active backend WebGPU/WebGL2, biome, Calls/Tris, Workers) |
| `F2` | Capture Photo Mode PNG screenshot |
| `Esc` | Pause / close modal |

## Mobile Touch Controls

- **Left joystick:** movement (configurable scale, opacity, and left-handed swap in Options)
- **Screen drag:** camera look
- **Action buttons:** `MINE`, `USE`, `SNEAK`, `JUMP`, plus top bar shortcuts `F5`, `ADV`, `CAM`, `MAP`, `INV`, `CMD`, `II`
- **Tap hotbar / `#offhand-slot`:** select slot or swap offhand (`#chat-log` sits in the top-left safe zone clear of the joystick)

## Slash Commands (`js/ui.js`)

| Command | Description |
| --- | --- |
| `/help` | Print command summary |
| `/v10kit` *(host/SP)* | Grant v1.0 items (Conduit, Respawn Anchor, Crafter, Fishing Rod, Jukebox, Discs, Note Block, Signs, Item Frames, Armor Stand, Amethyst) |
| `/preset <potato\|balanced\|vibrant\|ultra>` | Switch graphics preset live |
| `//pos1`, `//pos2`, `//set`, `//replace`, `//walls`, `//sphere`, `//hsphere`, `//cyl`, `//copy`, `//paste`, `//undo` | Creative WorldEdit selection, fill, hollow shapes & clipboard |
| `/v05kit` *(host/SP)* | Grant Tricky Trials & Copper kit (Wind Charges, Crossbow, Trial Keys, Saddle, Armor Trims, Copper Bulbs) |
| `/raid <start\|stop>` *(host/SP)* | Start or stop a 3–5 wave Village Raid |
| `/trim <silence\|bolt\|flow> <mat>` *(host/SP)* | Apply Armor Trim pattern & material to equipped armor |
| `/oxidize` *(host/SP)* | Advance targeted unwaxed Copper block oxidation by 1 stage |
| `/livingkit`, `/kit`, `/bosskit`, `/redstonekit` *(host/SP)* | Preset sandbox, combat, aquatic/Deep Dark, and redstone kits |
| `/dimension` / `/dim <overworld\|nether\|end>` *(host/SP)* | Switch dimension |
| `/enchant <name> [lvl]` *(host/SP)* | Apply enchantment to held item (`17` enchants incl. `impaling`, `loyalty`, `riptide`, `channeling`) |
| `/effect <name\|clear> [sec]` *(host/SP)* | Apply or clear status effect |
| `/locate <structure\|biome>` | Find nearest structure or biome coordinates |
| `/summon <mob>` *(host/SP)* | Summon any of the 48 rigged `.glb` mobs or bosses |
| `/gamemode` / `/gm <mode>` *(host/SP)* | Switch Survival / Creative |
| `/time <set ...>` / `/weather <clear\|rain>` *(host/SP)* | Change world time or weather |
| `/tp <x> <y> <z>` *(host/SP)* | Teleport player (use `/tpa <player>` as client) |
| `/give <item> [count]` *(host/SP)* | Give any block (`236`) or item (`175`) |
| `/fill`, `/sphere <r> <block>`, `/pyramid <r> <block>`, `/undo` *(host/SP)* | World builder tools with undo stack |
| `/waypoint <name>` | Pin a waypoint on the world map |
| `/seed`, `/heal`, `/kill` | World seed readout, full heal, respawn |
| `/list`, `/msg` (`/w`), `/tpa`, `/tpaccept`, `/kick`, `/pvp` | Multiplayer room commands |

## `/locate` Targets (`js/living-world.js`)

- **Fixed / Landmark Structures:** `stronghold`, `ancient_city`, `trial_chambers`, `pillager_outpost`, `woodland_mansion`, `mineshaft`, `igloo`, `swamp_hut`, `geode`
- **Procedural Structures:** `monument`, `shipwreck`, `jungle_temple`, `village`, `desert_temple`, `bastion`, `fortress`
- **Cave Biomes (Overworld):** `lush_caves`, `dripstone_caves`, `deep_dark`
- **Overworld Biomes (16):** `plains`, `forest`, `birch_forest`, `taiga`, `desert`, `mountains`, `swamp`, `ocean`, `beach`, `pale_garden`, `jungle`, `savanna`, `badlands`, `cherry_grove`, `mangrove_swamp`, `ice_spikes`
- **Nether Biomes (5):** `nether_wastes`, `crimson_forest`, `warped_forest`, `soul_sand_valley`, `basalt_deltas`

## `/summon` Entities (`js/ui.js`)

All **48 entities** use binary `.glb` rigs (`0` procedural stubs):
- **Bosses (3):** `warden`, `wither`, `ender_dragon` (switches to The End)
- **Mobs (44):** `pig`, `cow`, `sheep`, `chicken`, `zombie`, `skeleton`, `creeper`, `spider`, `wolf`, `villager`, `enderman`, `slime`, `fox`, `iron_golem`, `axolotl`, `drowned`, `squid`, `dolphin`, `guardian`, `elder_guardian`, `piglin`, `piglin_brute`, `wither_skeleton`, `blaze`, `ghast`, `shulker`, `breeze`, `pillager`, `vindicator`, `evoker`, `horse`, `creaking`, `witch`, `ravager`, `strider`, `hoglin`, `cat`, `cave_spider`, `turtle`, `pufferfish`, `wandering_trader`, `llama`, `phantom`, `allay`

## Automated QA Hook API (`window.__MC_GAME__`)

Exposed by `js/main.js` for automated browser testing and inspection:

- **State & Telemetry:** `getState()` (incl. `rendererBackend`), `getPerfStats()`, `getDimension()`, `getBiomeAt(x, z)`, `getBlock(x, y, z)`, `getEffects()`, `getBossState()`, `getWitherState()`, `getWardenState()`, `getBeacons()`, `getElytraState()`, `getVehicles()`, `getProjectiles()`, `getRemoteDebug()`, `modelsReady()`
- **World & Camera:** `startQuickWorld(mode)`, `enterDimension(dim)`, `enterOuterEnd()`, `teleport(x, y, z)`, `setLook(yaw, pitch)`, `setTime(ticks)`, `setCameraMode(flying)`, `setHandVisible(val)`, `placeTestBlock(x, y, z, numericId)`, `locate(query)`
- **Gameplay & Mobs:** `runCommand(cmd)`, `spawnMob(type, x, y, z, opts)`, `clearMobs()`, `freezeMobs(val)`, `summonWither(x, y, z)`, `summonWarden(x, y, z)`, `emitVibration(x, y, z, strength, fromPlayer)`, `selectSlot(i)`, `setHotbarItem(i, id, count)`, `swapOffhand()`, `setOffhand(id, count, dur)`, `giveTrident(enchants)`, `triggerPiglinBarter()`
- **Modals & Multiplayer:** `openInventory()`, `openMap()`, `openPalette()`, `openEnchant()`, `openAnvil()`, `openBrewing()`, `openModal(name, payload)`, `closeModals()`, `hostOnline(opts)`, `joinOnline(code, pass)`, `leaveOnline()`, `listServers()`, `setMpProfile(name, skin)`, `spawnRemotePreview(id, info)`, `clearRemotePreviews()`
