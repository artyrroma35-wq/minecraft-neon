# Minecraft Neon Edition v4.0 — The Complete Sandbox Update

![Minecraft Neon Edition v4.0 Key Art](assets/og-cover.jpg)

Browser-based 3D voxel sandbox and survival game built with **Three.js (`0.170.0`)** and **Simplex Noise (`4.0.3`)** — zero build step, CDN ES modules, dual-cache PWA, desktop + Android touch controls, and real P2P multiplayer.

**Live:** [Firebase Hosting](https://minecraft-neon-2026.web.app) · [GitHub Pages](https://artyrroma35-wq.github.io/minecraft-neon/) · [Repository](https://github.com/artyrroma35-wq/minecraft-neon)

## Quick Stats (Verified)

| Metric | Value |
| --- | --- |
| Deployable bundle | `128` files, `3050.2 KB` (no artificial 5 MB cap; excludes `tests/`, `tools/`, `archives-vault/`) |
| Blocks, Items & Recipes | `114` blocks (excl. `AIR`) · `95` items · `132` crafting recipes · `3` dimensions (`overworld`, `nether`, `end`) |
| Mobs & Bosses | `15` articulated `.glb` rigs (`226.9 KB`) + `3` Nether mobs (`blaze`, `ghast`, `piglin`) + Ender Dragon boss |
| Studio Audio (MIT) | `44` MP3 clips, `993.0 KB` total + 14-ray room acoustics, reverb & v4.0 SFX |
| Automated checks | `34/34` JS syntax · `19/19` core · `8/8` multiplayer · `15/15` models · `0` secret leaks |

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
- `index.html`, `css/style.css`, `manifest.webmanifest`, `sw.js` — entry point, v4.0 HUD, modals, responsive touch styling, dual-cache PWA (`mc-neon-shell-v5`)
- `js/` — `34` ES modules (`main.js`, `world.js`, `noise.js`, `lighting.js`, `fluids.js`, `redstone.js`, `structures.js`, `dimensions.js`, `enchanting.js`, `projectiles.js`, `vehicles.js`, `boss.js`, `hud-icons.js`, `mesher.js`, `distant-horizons.js`, `textures.js`, `sky.js`, `blocks.js`, `crafting.js`, `inventory.js`, `physics.js`, `entities.js`, `mob-assets.js`, `remote-players.js`, `worldmap.js`, `builder.js`, `net.js`, `net-protocol.js`, `controls.js`, `ui.js`, `audio.js`, `storage.js`, `constants.js`, `firebase-config.js`)
- `assets/models/` — `15` binary glTF 2.0 `.glb` rigs generated by `tools/generate_mob_glbs.py`
- `assets/audio/` — `44` MIT MP3 sound/music clips + `LICENSE-MIT.txt`
- `database.rules.json`, `firebase.json` — Firebase RTDB rules and Hosting headers/ignores
- `tests/` — `core.test.mjs` (`19` tests), `multiplayer.test.mjs` (`8` tests), `models.test.mjs` (`15` tests)
- `tools/` — `generate_mob_glbs.py`, `audit.mjs`

## Run Locally
```bash
python3 -m http.server 8080 --bind 127.0.0.1
```
Open `http://127.0.0.1:8080/`.

## Audit & Tests
```bash
node tools/audit.mjs         # syntax, 3 test suites, GLB/MP3 checks, ignore rules, bundle weight, secret scan
node tools/audit.mjs --live  # also checks Firebase Hosting & GitHub Pages HTTP/MIME/cache headers
```

## Keybinds & Slash Commands
- **Keys:** `WASD` Move · `LMB` Mine/Attack · `RMB` Place/Use/Tame/Trade/Draw Bow/Shield/Zoom · `X`/`MMB` Pick Block · `E` Inventory · `M` World Map · `K` Command Palette · `Ctrl+Z` Undo · `T`/`/` Chat · `TAB` Players · `F3` Debug · `Esc` Pause
- **Commands:** `/kit`, `/bosskit`, `/redstonekit`, `/dimension` (`/dim`), `/enchant`, `/effect`, `/locate`, `/summon <mob>` (incl. `blaze`, `ghast`, `piglin`, `ender_dragon`), `/fill`, `/sphere <r> <block>`, `/pyramid <r> <block>`, `/undo`, `/waypoint <name>`, `/list`, `/msg`, `/tpa`, `/tpaccept`, `/kick`, `/pvp`, `/gamemode` (`/gm`), `/time set`, `/weather`, `/tp`, `/give`, `/seed`, `/heal`, `/kill`, `/help`
