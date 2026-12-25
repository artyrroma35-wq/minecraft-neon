# Minecraft Neon Edition v6.0 — Living World 1.18–1.21 Update

![Minecraft Neon Edition v6.0 Key Art](assets/og-cover.jpg)

Browser-based 3D voxel sandbox and survival game built with **Three.js (`0.170.0`)** and **Simplex Noise (`4.0.3`)** — zero build step, CDN ES modules, dual-cache PWA, desktop + Android touch controls, and real P2P multiplayer.

**Live:** [Firebase Hosting](https://minecraft-neon-2026.web.app) · [GitHub Pages](https://artyrroma35-wq.github.io/minecraft-neon/) · [Repository](https://github.com/artyrroma35-wq/minecraft-neon)

## Quick Stats (Verified)

| Metric | Value |
| --- | --- |
| Deployable bundle | `132` files, `3315.7 KB` (no artificial 5 MB cap; excludes `tests/`, `tools/`, `archives-vault/`) |
| World height & sea level | `CHUNK_HEIGHT = 128` · `SEA_LEVEL = 58` (Deepslate layer `y <= 23`, bedrock ceiling Nether `y = 87`) |
| Blocks, Items & Biomes | `175` blocks (excl. `AIR`, `176` incl.) · `128` items · `19` biomes · `163` crafting recipes · `17` enchantments · `3` dimensions |
| Mobs & Bosses | `15` `.glb` rigs (`226.9 KB`, incl. `player.glb`) + `12` procedural mobs (`blaze`, `ghast`, `piglin`, `piglin_brute`, `wither_skeleton`, `shulker`, `axolotl`, `drowned`, `squid`, `dolphin`, `guardian`, `elder_guardian`) + **Warden**, **Wither** & Ender Dragon |
| Studio Audio (MIT) | `44` MP3 clips, `993.0 KB` total + 14-ray room acoustics, reverb & v4.0/v5.0/v6.0 SFX |
| Automated checks | `38/38` JS syntax · `22/22` core · `8/8` multiplayer · `15/15` models · `0` secret leaks |

## What's New in v6.0 — Living World 1.18–1.21 Update
- **Deep Caves & Deep Dark (`js/noise.js`, `js/world.js`, `js/structures.js`, `js/boss.js`, `js/living-world.js`):** Expanded world height (`128` blocks, `SEA_LEVEL = 58`) with `Deepslate` stratigraphy and deepslate ores (`y <= 23`), **Lush Caves** (moss, glow berry vines, axolotls), **Dripstone Caves** (pointed stalactites/stalagmites with `2.0x` fall damage), and **Deep Dark** (Sculk blocks/sensors/shriekers, **Ancient City** with Reinforced Deepslate frame, Recovery Compass & Echo Shards). Emitted vibrations (dampened by wool/sneaking) trigger Sculk shriekers and summon the **`Warden`** (`500 HP`, Darkness pulse, heartbeat, decoy snowballs, wall-piercing Sonic Boom).
- **True Underwater World (`js/blocks.js`, `js/mesher-core.js`, `js/fluids.js`, `js/entities.js`, `js/projectiles.js`):** Waterlogged `Kelp`, `Seagrass`, and coral reefs (zero air-pocket face culling via `WATERLOGGED_LUT`), **Shipwrecks** with Buried Treasure Maps, **Ocean Monuments** with **Guardians** & **Elder Guardians** (laser attack + `Mining Fatigue`), **Drowned** (throwing tridents), **Squids**, **Dolphins** (`Dolphin's Grace`), Water Breathing potion brewing, and throwable **Tridents** (`Impaling`, `Loyalty`, `Riptide`, `Channeling`).
- **5 Nether Biomes & Piglin Bartering (`js/world.js`, `js/sky.js`, `js/structures.js`, `js/living-world.js`):** Full `Nether Wastes`, `Crimson Forest`, `Warped Forest`, `Soul Sand Valley`, and `Basalt Deltas` generation with biome-specific fog/sky tints, crimson/warped fungi, shroomlights, soul lanterns, bone fossils, basalt pillars, **Bastion Remnants** with gilded blackstone, **`piglin_brute`**, and **Piglin bartering** with gold ingots (gold armor keeps Piglins neutral).
- **4 New Overworld Biomes (`js/noise.js`, `js/world.js`, `js/structures.js`, `js/textures.js`):** `Jungle` (bamboo + **Jungle Temple**), `Savanna` (acacia), `Badlands` (terracotta canyons + red sand), and `Cherry Grove` (blossom-pink untinted cherry leaves, pink petals, falling petal particles).
- **v6.0 Engine, Audio & HUD (`js/noise.js`, `js/mesher-core.js`, `js/audio.js`, `js/ui.js`, `sw.js`):** 4x4x4 trilinear `fillChunkCaveMask()`, hoisted zero-GC AO scratch arrays, `Q_CAP = 98304` lighting queue, `206/256` atlas slots used, 5 new v6.0 SFX (`playSculkShriek`, `playWardenHeartbeat`, `playSonicBoom`, `playTridentThrow`, `playBarter`), `#darkness-overlay`, `.warden-boss` Boss Bar, live-coordinate `#compass-bar`, `/livingkit`, expanded `/locate`, and `SHELL_CACHE = 'mc-neon-shell-v8'`.

## What's New in v5.0 — Endgame & Vertical Progression
- **Offhand Slot & Dual-Wielding (`js/inventory.js`, `js/controls.js`, `js/main.js`, `js/ui.js`):** Dedicated `#offhand-slot` next to the hotbar and inside the Inventory (`F` key or tap to swap). Supports 3D left-hand viewmodel (`Shield` raises to block, `Torch`/`Lantern`/`Glowstone`/`Lava Bucket` dynamic held light, `Totem of Undying` death revival, `Firework Rocket` boost, fallback block placement, and `Arrow` supply).
- **Netherite & Smithing Table (`js/endgame.js`, `js/blocks.js`, `js/crafting.js`, `js/world.js`):** Blast-proof `ANCIENT_DEBRIS` veins generate in the Nether (`y = 8..22`), smelt into `NETHERITE_SCRAP`, craft into `NETHERITE_INGOT` & `NETHERITE_BLOCK`, and upgrade all 9 Diamond tools/armor pieces via the **Smithing Table** modal (`Netherite Upgrade` + Diamond gear + Ingot), preserving enchantments, custom names, and scaled durability while adding armor toughness and knockback resistance.
- **Outer End Cities, End Ship, Shulker Boxes & Elytra Flight (`js/structures.js`, `js/entities.js`, `js/projectiles.js`, `js/physics.js`):** Defeating the Ender Dragon spawns an **End Gateway** (`28, 52, 0`) linking to Outer End Islands (`200, 51, 0`) featuring a Purpur **End City**, **End Rods**, **Shulker** turret mobs (homing Levitation bullets + shell armor reduction), floating **End Ship** with **Elytra** + **Firework Rockets**, aerodynamic Elytra glide physics (pitch dive acceleration, pull-up lift, firework boost, soft touchdown `0` fall damage, kinetic wall damage), and portable **Shulker Boxes** that retain all 27 slots across break/pickup/place/save.
- **Wither Boss & Beacon Pyramid (`js/boss.js`, `js/endgame.js`, `js/ui.js`):** Summon the 3-headed **Wither** (`300 HP`, `3.5s` invulnerable charge explosion, Phase 1 Wither Skulls incl. blue skulls with `wither` DoT hearts, Phase 2 blue Wither Armor immune to projectiles) via T-shaped Soul Sand + 3 `WITHER_SKULL`s (dropped by `wither_skeleton`). Defeating it drops `NETHER_STAR` to craft a **Beacon** (`1..4` pyramid levels of Iron/Gold/Diamond/Emerald/Netherite blocks, stained sky-beam tints, Speed/Haste/Resistance/Jump Boost/Strength buffs + Level 4 Regen/Primary II).
- **PWA & HUD Updates (`sw.js`, `index.html`, `css/style.css`):** Bumped `SHELL_CACHE` to `mc-neon-shell-v7`, compact mobile hotbar+offhand sizing (`32px` slots at `<= 520px`), `#glide-indicator` pill, dark cyan-charcoal Wither Boss Bar, and Smithing/Beacon modals.

## v4.1 Performance Engine (0% Quality Loss)
- **Lossless 2D Greedy Meshing (`js/mesher-core.js`, `js/mesher.js`):** Pure zero-`three` padded `18×H×18` scratch volume, precomputed 3×3 blended biome LUTs, and 2D greedy rectangle expansion for uniform-AO/uniform-light static opaque faces (preserving 100% smooth AO, smooth vertex sky/block/RGB light, water ripples, leaf sway, and custom models). **Overworld meshing `13.65 ms/chunk`** (`341.2 ms` for 25 chunks, **-48.1%** opaque triangles), **Nether meshing `11.97 ms/chunk`** (`107.8 ms` for 9 chunks, **-39.2%** triangles), and compact **38 B/vert** packed attributes (down from `92 B/vert`).
- **Off-Thread Web Worker Pool (`js/mesh-worker.js`, `js/main.js`):** Up to 2 zero-copy Transferable Web Workers handle chunk meshing off the main thread with `meshVersion`/`_dimEpoch` stale-result guards, camera-forward frustum prioritization, and a `4.5 ms` frame budget for terrain generation.
- **Fast LUTs, Column Cache & Packed BFS (`js/blocks.js`, `js/noise.js`, `js/world.js`, `js/lighting.js`):** `Uint8Array(256)` block lookup tables, open-addressed 16,384-slot `sampleColumn(x, z)` noise cache (**`4.47 ms/chunk`** gen), packed integer chunk grid keys (`packChunkKey`), `maxNonAirY` bounds, and 1-`Int32` packed BFS queues (**`0.88 ms/chunk`** lighting; Node heap **`9.7 MB`**).
- **Instanced Rendering & Shader Optimization (`js/entities.js`, `js/sky.js`, `js/projectiles.js`, `js/ui.js`, `index.html`):** Single `InstancedMesh` for clouds (`42 → 1` draw call) and particles (`240 → 1` draw call, zero material leaks), shared projectile material cache, `stencil: false`, vertex-shader color linearization, single PBR/normal fetch after grass-side overlay resolution, dirty-checked HUD overlays/bars/hotbar, throttled F3 debug with live Calls/Tris/Workers, and CDN `preconnect`/`modulepreload` hints.

## What's New in v4.0 — The Complete Sandbox Update
- **3 Dimensions (`js/dimensions.js`, `js/world.js`, `js/sky.js`):** Build and light Obsidian **Nether Portals** (`DIMENSION.NETHER`: bedrock roof/floor, lava sea at `y=24`, Netherrack, Soul Sand, Magma, Quartz, Basalt, Glowstone, Nether Fortresses) and activate 12-frame Stronghold **End Portals** (`DIMENSION.END`: End Stone island, 8 Obsidian pillars, healing End Crystals, Ender Dragon, exit fountain). Multi-dimension save export/import stays backwards-compatible with v3 saves.
- **Smooth Vertex Lighting & Cave Fixes (`js/lighting.js`, `js/noise.js`, `js/mesher.js`):** Cross-chunk neighbor border seeding + 1-hop `relightBordersAfterGen()`, true per-vertex smooth `sky`/`block`/`RGB` light interpolation across coplanar faces, 3×3 biome color blending, tighter surface cave taper (`surfaceY - 5`), and Sandstone overhang support under floating sand.
- **Flowing Fluids (`js/fluids.js`):** Water (`0..7`) & lava (`3` overworld / `7` nether, `8` falling) with feeder decay, infinite water sources, drop-seeking BFS spread, sloped fluid corner heights, and water + lava reactions (`OBSIDIAN`, `COBBLESTONE`, `STONE`).
- **Redstone & Automation (`js/redstone.js`):** Wires with `15..1` power decay, right-click `REDSTONE` dust placement, levers, stone buttons (`1.0s` timer), pressure plates, inverting redstone torches (NOT gates), directional repeaters (configurable delay bits), lamps, doors, TNT ignition, directional pistons & sticky pistons (push up to 12 blocks + sticky pull), and powered rails.
- **Enchanting, Anvil & Brewing (`js/enchanting.js`):** 13 enchantments with bookshelf scaling, 3-tier Enchanting Table modal, Anvil repair/merge/rename (`unbreaking`, `fortune`, `silk_touch`, `sharpness`, `efficiency`, `feather_falling`, etc.), Brewing Stand with 6 potions + Milk clear, and glowing `.slot.enchanted` glint & tooltips.
- **Combat, Projectiles, Farming & Vehicles (`js/projectiles.js`, `js/vehicles.js`, `js/entities.js`):** Drawable Bows (flame/crit/pickup), Shields, Ender Pearls, homing Eyes of Ender, Snowballs, Eggs (12.5% baby chicken), deflectable Fireballs, primed flashing TNT, falling Sand/Gravel/Anvil, magnetic XP orbs, Oak Boats, Minecarts on powered rails, hoes/farmland hydration/wheat/bone meal, cow milking, animal breeding with baby rigs, and bed sleep/respawn.
- **Structures & End Boss (`js/structures.js`, `js/boss.js`):** Villages (Plains/Desert, irrigated farms, beds, chests, villagers/iron golems), Desert Temples (loot shafts + TNT trap), Dungeons (spawners + chests), Ruined Portals, Stronghold Portal Rooms (`cx=6, cz=-5`), Nether Fortresses, and articulated **Ender Dragon** boss fight (orbit/dive/perch phases, End Crystal healing beams, victory portal + Dragon Egg).
- **Pixel-Art HUD & Mobile Fix (`js/hud-icons.js`, `css/style.css`, `js/ui.js`):** Pixel-art SVG hearts (incl. golden absorption & poison), drumsticks, armor, bubbles, segmented XP bar, active status effects pills, bow/eat charge bar, boss bar, portal/sleep overlays, Enchant/Anvil/Brewing/End-Victory modals, and `#chat-log` raised above the mobile touch joystick (`bottom: 226px`, `max-height: 112px`).

## Highlights Carried from v3.0
- Beer-Lambert water optics, Schlick Fresnel, underwater caustics, Snell's Window (`48.6°`), Distant Horizons LOD rings (Overworld), roof-aware rain/snow, 44 MIT audio samples with 14-ray reverb, 5 world presets, World Map (`M`) with waypoints, Compass, WAILA, Command Palette (`K`), Builder tools (`/fill`, `/sphere`, `/pyramid`, `Ctrl+Z`), P2P Firebase RTDB multiplayer, and dual-cache PWA (`sw.js`, `manifest.webmanifest`).

## Visual Showcase & Mob Gallery

| Feature Scene | Preview |
| --- | --- |
| Amethyst Geode & RGB Light | ![Amethyst Geode](assets/gallery/amethyst_geode.webp) |
| Snell's Window & Water Optics | ![Underwater Optics](assets/gallery/underwater_optics.webp) |
| Pale Garden Twilight | ![Pale Garden](assets/gallery/pale_garden.webp) |
| Co-op P2P Multiplayer | ![Co-op Multiplayer](assets/gallery/multiplayer_coop.webp) |

| Enderman | Iron Golem | Slime | Villager | Wolf & Fox |
| :---: | :---: | :---: | :---: | :---: |
| ![Enderman](assets/gallery/enderman.webp) | ![Iron Golem](assets/gallery/iron_golem.webp) | ![Slime](assets/gallery/slime.webp) | ![Villager](assets/gallery/villager.webp) | ![Wolf and Fox](assets/gallery/wolf_fox.webp) |

## Project Structure
- `index.html`, `css/style.css`, `manifest.webmanifest`, `sw.js` — entry point, v6.0 HUD (offhand + glide + Darkness overlay + Warden/Wither bars), modals (Smithing, Beacon), responsive touch styling, dual-cache PWA (`mc-neon-shell-v8`)
- `js/` — `38` ES modules (incl. new `living-world.js`, plus `endgame.js`, `main.js`, `world.js`, `noise.js`, `lighting.js`, `fluids.js`, `redstone.js`, `structures.js`, `dimensions.js`, `enchanting.js`, `projectiles.js`, `vehicles.js`, `boss.js`, `hud-icons.js`, `mesher-core.js`, `mesher.js`, `mesh-worker.js`, `distant-horizons.js`, `textures.js`, `sky.js`, `blocks.js`, `crafting.js`, `inventory.js`, `physics.js`, `entities.js`, `mob-assets.js`, `remote-players.js`, `worldmap.js`, `builder.js`, `net.js`, `net-protocol.js`, `controls.js`, `ui.js`, `audio.js`, `storage.js`, `constants.js`, `firebase-config.js`)
- `assets/models/` — `15` binary glTF 2.0 `.glb` rigs generated by `tools/generate_mob_glbs.py`
- `assets/audio/` — `44` MIT MP3 sound/music clips + `LICENSE-MIT.txt`
- `database.rules.json`, `firebase.json` — Firebase RTDB rules and Hosting headers/ignores
- `tests/` — `core.test.mjs` (`22` tests), `multiplayer.test.mjs` (`8` tests), `models.test.mjs` (`15` tests)
- `tools/` — `generate_mob_glbs.py`, `bench.mjs`, `audit.mjs`

## Run Locally
```bash
python3 -m http.server 8080 --bind 127.0.0.1
```
Open `http://127.0.0.1:8080/`.

## Audit & Tests
```bash
node tools/bench.mjs         # CPU, lighting, greedy meshing & VRAM benchmark (Overworld + Nether)
node tools/audit.mjs         # syntax, 3 test suites, GLB/MP3 checks, ignore rules, bundle weight, secret scan
node tools/audit.mjs --live  # also checks Firebase Hosting & GitHub Pages HTTP/MIME/cache headers
```

## Keybinds & Slash Commands
- **Keys:** `WASD` Move · `F` Swap Offhand · `Space` (mid-air w/ Elytra) Glide · `LMB` Mine/Attack · `RMB` Place/Use/Firework/Tame/Trade/Draw Bow/Shield/Zoom · `X`/`MMB` Pick Block · `E` Inventory · `M` World Map · `K` Command Palette · `Ctrl+Z` Undo · `T`/`/` Chat · `TAB` Players · `F3` Debug · `Esc` Pause
- **Commands:** `/kit`, `/livingkit`, `/bosskit`, `/redstonekit`, `/dimension` (`/dim`), `/enchant`, `/effect`, `/locate <structure|biome>`, `/summon <mob>` (incl. `warden`, `axolotl`, `drowned`, `squid`, `dolphin`, `guardian`, `elder_guardian`, `piglin_brute`, `wither`, `shulker`, `wither_skeleton`, `blaze`, `ghast`, `piglin`, `ender_dragon`), `/fill`, `/sphere <r> <block>`, `/pyramid <r> <block>`, `/undo`, `/waypoint <name>`, `/list`, `/msg`, `/tpa`, `/tpaccept`, `/kick`, `/pvp`, `/gamemode` (`/gm`), `/time set`, `/weather`, `/tp`, `/give`, `/seed`, `/heal`, `/kill`, `/help`
