# Controls, Slash Commands & QA Hooks

## Desktop Controls

| Key | Action |
| --- | --- |
| `W` `A` `S` `D` | Move (double-tap `W` or hold `Ctrl` to sprint) |
| Mouse | Look (click canvas to lock pointer) |
| `Space` | Jump / Swim up / Fly up / Double-tap in Creative to toggle flight / Start **Elytra** glide mid-air |
| `Shift` | Sneak (dampens Sculk vibrations) / Fly down |
| `Q` | Drop held item |
| `LMB` | Mine block / Attack mob |
| `RMB` | Place block / Use item / Draw bow / Raise shield / Throw Trident / Firework boost / Barter / Trade / Tame / Zoom |
| `F` | Swap main-hand item with **Offhand** slot |
| `X` / `MMB` | Pick block under crosshair |
| `1`–`9` / Scroll | Select hotbar slot |
| `E` | Inventory & 2×2 Crafting |
| `M` | World Map & Waypoints |
| `K` | Command Palette |
| `T` / `/` | Open chat / slash command input |
| `Ctrl+Z` | Undo last builder operation (`/fill`, `/sphere`, `/pyramid`) |
| `TAB` | Multiplayer player list |
| `F3` | Toggle debug overlay (FPS, biome, cave biome, Calls/Tris, Workers) |
| `Esc` | Pause / close modal |

## Mobile Touch Controls

- **Left joystick:** movement
- **Screen drag:** camera look
- **On-screen buttons:** `MINE`, `USE`, `SNEAK`, `JUMP`, plus top shortcuts `MAP`, `INV`, `CMD`, `II`
- **Tap hotbar / `#offhand-slot`:** select slot or swap offhand (`32px` compact slots at `<= 520px`, `#chat-log` positioned above `#joy-base`)

## Slash Commands (`js/ui.js`)

| Command | Description |
| --- | --- |
| `/help` | Print command summary |
| `/livingkit` *(host/SP)* | Grant 0.3.5 pre-release kit (Gold Helmet, enchanted Trident, Gold Ingots, Snowballs, Treasure Map, Water Breathing potion, Recovery Compass, Glow Berries, Blue Wool, Sculk Sensors) |
| `/kit` *(host/SP)* | Grant sandbox kit (Bow, Arrows, Shield, Mace, Hoe, Seeds, Bone Meal, Bed, Enchanting Table, Lapis, Boat, Minecart, Rails, Obsidian, Flint & Steel, Eyes of Ender) |
| `/bosskit` *(host/SP)* | Grant Diamond Protection III armor, Sharpness V / Fire Aspect II sword, Power V / Flame / Infinity bow, Golden Apples, Pearls, potions |
| `/redstonekit` *(host/SP)* | Grant redstone testing kit |
| `/dimension` / `/dim <overworld\|nether\|end>` *(host/SP)* | Switch dimension |
| `/enchant <name> [lvl]` *(host/SP)* | Apply enchantment to held item (`17` enchants incl. `impaling`, `loyalty`, `riptide`, `channeling`) |
| `/effect <name\|clear> [sec]` *(host/SP)* | Apply or clear status effect |
| `/locate <structure\|biome>` | Find nearest structure or biome coordinates |
| `/summon <mob>` *(host/SP)* | Summon a mob or boss at player location |
| `/gamemode` / `/gm <mode>` *(host/SP)* | Switch Survival / Creative |
| `/time <set ...>` *(host/SP)* | Change world time |
| `/weather <clear\|rain>` *(host/SP)* | Change weather |
| `/tp <x> <y> <z>` *(host/SP)* | Teleport player (use `/tpa <player>` as client) |
| `/give <item> [count]` *(host/SP)* | Give block or item |
| `/fill`, `/sphere <r> <block>`, `/pyramid <r> <block>`, `/undo` *(host/SP)* | World builder tools with undo stack |
| `/waypoint <name>` | Pin a waypoint on the world map |
| `/seed`, `/heal`, `/kill` | World seed readout, full heal, respawn |
| `/list`, `/msg` (`/w`), `/tpa`, `/tpaccept`, `/kick`, `/pvp` | Multiplayer room commands |

## `/locate` Targets (`js/living-world.js`)

- **Fixed / Special Structures:** `stronghold`, `ancient_city`
- **Procedural Structures:** `monument`, `shipwreck`, `jungle_temple`, `village`, `desert_temple`, `bastion`, `fortress`
- **Cave Biomes (Overworld):** `lush_caves`, `dripstone_caves`, `deep_dark`
- **Overworld Biomes (14):** `plains`, `forest`, `birch_forest`, `taiga`, `desert`, `mountains`, `swamp`, `ocean`, `beach`, `pale_garden`, `jungle`, `savanna`, `badlands`, `cherry_grove`
- **Nether Biomes (5):** `nether_wastes`, `crimson_forest`, `warped_forest`, `soul_sand_valley`, `basalt_deltas`

## `/summon` Entities (`js/ui.js`)

- **Bosses:** `warden`, `wither`, `ender_dragon` (switches to The End)
- **0.3 pre-release & Nether/End Procedural Mobs (12):** `axolotl`, `drowned`, `squid`, `dolphin`, `guardian`, `elder_guardian`, `piglin`, `piglin_brute`, `wither_skeleton`, `blaze`, `ghast`, `shulker`
- **Articulated `.glb` Mobs (14):** `pig`, `cow`, `sheep`, `chicken`, `zombie`, `skeleton`, `creeper`, `spider`, `wolf`, `villager`, `enderman`, `slime`, `fox`, `iron_golem`

## Automated QA Hook API (`window.__MC_GAME__`)

Exposed by `js/main.js` for automated WebGL2 testing and visual verification:

- **State & Telemetry:** `getState()`, `getPerfStats()`, `getDimension()`, `getBiomeAt(x, z)`, `getBlock(x, y, z)`, `getEffects()`, `getBossState()`, `getWitherState()`, `getWardenState()`, `getBeacons()`, `getElytraState()`, `getVehicles()`, `getProjectiles()`, `getRemoteDebug()`, `modelsReady()`
- **World & Camera:** `startQuickWorld(mode)`, `enterDimension(dim)`, `enterOuterEnd()`, `teleport(x, y, z)`, `setLook(yaw, pitch)`, `setTime(ticks)`, `setCameraMode(flying)`, `setHandVisible(val)`, `placeTestBlock(x, y, z, numericId)`, `locate(query)`
- **Gameplay & Mobs:** `runCommand(cmd)`, `spawnMob(type, x, y, z, opts)`, `clearMobs()`, `freezeMobs(val)`, `summonWither(x, y, z)`, `summonWarden(x, y, z)`, `emitVibration(x, y, z, strength, fromPlayer)`, `selectSlot(i)`, `setHotbarItem(i, id, count)`, `swapOffhand()`, `setOffhand(id, count, dur)`, `giveTrident(enchants)`, `triggerPiglinBarter()`
- **Modals & Multiplayer:** `openInventory()`, `openMap()`, `openPalette()`, `openEnchant()`, `openAnvil()`, `openBrewing()`, `openModal(name, payload)`, `closeModals()`, `hostOnline(opts)`, `joinOnline(code, pass)`, `leaveOnline()`, `listServers()`, `setMpProfile(name, skin)`, `spawnRemotePreview(id, info)`, `clearRemotePreviews()`
