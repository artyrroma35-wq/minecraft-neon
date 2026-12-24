# Minecraft Neon Edition v3.0 — Overworld Evolved

![Minecraft Neon Edition v3.0 Key Art](assets/og-cover.jpg)

Browser-based 3D voxel sandbox and survival game built with **Three.js (`0.170.0`)** and **Simplex Noise (`4.0.3`)** — zero build step, CDN ES modules, dual-cache PWA, desktop + Android touch controls, and real P2P multiplayer.

**Live:** [Firebase Hosting](https://minecraft-neon-2026.web.app) · [GitHub Pages](https://artyrroma35-wq.github.io/minecraft-neon/) · [Repository](https://github.com/artyrroma35-wq/minecraft-neon)

## Quick Stats (Verified)

| Metric | Value |
| --- | --- |
| Deployable bundle | `89` files, `1819.8 KB` (`< 5 MB` budget; excludes `tests/`, `tools/`, `archives-vault/`) |
| Blocks & Items | `70` blocks (including Sea Lantern, Amethyst, Campfire, Doors, Slabs, Fences, Slime, Hay, Cobweb, Pale Oak) · `60+` recipes |
| Articulated `.glb` rigs | `15` models, `226.9 KB` total (`pig`, `cow`, `sheep`, `chicken`, `zombie`, `skeleton`, `creeper`, `spider`, `wolf`, `villager`, `enderman`, `slime`, `fox`, `iron_golem`, `player`) |
| Studio Audio (MIT) | `44` MP3 clips, `993.0 KB` total + 14-ray room acoustics & reverb |
| Automated checks | `25/25` JS syntax · `14/14` core · `8/8` multiplayer · `15/15` models · `0` secret leaks |
| `browser_audit` scorecard | `100/100` (`0` console/network errors, `CLS: 0`, `390px` mobile `overflowX: false`) |

## What's New in v3.0 — Overworld Evolved
- **Colored RGB Lighting (`js/lighting.js`):** Zero-GC pooled BFS 3-channel RGB light propagation with cross-chunk border bleed (cyan Sea Lantern, violet Amethyst, amber Campfire/Torch, gold Lantern, red Magma/Redstone) plus dynamic held-item point light.
- **Water Optics & Atmosphere (`js/mesher.js`, `js/sky.js`):** Beer-Lambert depth absorption, Schlick Fresnel reflections, underwater pixel caustics, underwater **Snell's Window (48.6°)**, anti-banding OLED sky dithering, wet rain surface sheen, and `32×32` **roof-aware rain/snow** (dry deserts).
- **Distant Horizons (`js/distant-horizons.js`):** Two concentric LOD heightmap rings with solid vertical side skirts extending scenic visibility up to `~300` blocks with zero chunk allocation.
- **Audio 2.0 (`js/audio.js`):** 44 MIT-licensed MP3 studio samples with lazy loading + procedural synth fallback, alternating stereo footsteps, synthetic `ConvolverNode` reverb, 14-ray acoustic zone probing (`outdoor`, `forest`, `wood_room`, `stone_cave`, `deep_cavern`, `underwater`), and adaptive ambience/music loops.
- **6 New Articulated `.glb` Mobs & Smart AI 2.0 (`js/entities.js`, `tools/generate_mob_glbs.py`):** `wolf` (tame with Bone, sit/follow, attacks hostiles), `villager` (interactive Trading modal), `enderman` (emissive eyes, teleports), `slime` (translucent shell, hops), `fox`, and `iron_golem` (guardian). AI features cliff/lava avoidance, soft herd separation, skeleton strafing, and player head tracking.
- **5 World Presets & Structures (`js/noise.js`, `js/world.js`):** `Default`, `Amplified`, `Neon Islands`, `Skyblock Island`, and `Superflat` — plus **Pale Garden** biome, underground **Amethyst Geodes**, and **Campsites** with Campfire, Lantern & loot Chests.
- **Physics & Camera Feel (`js/physics.js`, `js/main.js`):** Half-height Slab collision + auto-step + double-stacking, Ice gliding, Cobweb MLG fall cancel, Hay Bale 80% cushion, Slime Block trampoline bounce, Soul Sand drag, Magma hot floor, directional underwater swimming, smooth crouch/landing spring/strafe roll/damage tilt/sway/equip dip, **Mace Smash**, **Spyglass zoom**, and **Ender Pearl** teleport.
- **World Map, Tools & HUD (`js/worldmap.js`, `js/builder.js`, `js/ui.js`):** Interactive World Map (`M`) with zoom & Waypoints, top Compass bar, WAILA target pill, Command Palette (`K`), Shift-click inventory transfer, Pick Block (`MMB`/`X`), Builder tools (`/fill`, `/sphere`, `/pyramid`, `Ctrl+Z` 20-step undo), and dual-cache PWA (`sw.js`, `manifest.webmanifest`).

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
- `index.html`, `css/style.css`, `manifest.webmanifest`, `sw.js` — entry point, HUD, modals, responsive touch styling, dual-cache PWA
- `js/` — `25` ES modules (`main.js`, `world.js`, `noise.js`, `lighting.js`, `mesher.js`, `distant-horizons.js`, `textures.js`, `sky.js`, `blocks.js`, `crafting.js`, `inventory.js`, `physics.js`, `entities.js`, `mob-assets.js`, `remote-players.js`, `worldmap.js`, `builder.js`, `net.js`, `net-protocol.js`, `controls.js`, `ui.js`, `audio.js`, `storage.js`, `constants.js`, `firebase-config.js`)
- `assets/models/` — `15` binary glTF 2.0 `.glb` rigs generated by `tools/generate_mob_glbs.py`
- `assets/audio/` — `44` MIT MP3 sound/music clips + `LICENSE-MIT.txt`
- `database.rules.json`, `firebase.json` — Firebase RTDB rules and Hosting headers/ignores
- `tests/` — `core.test.mjs`, `multiplayer.test.mjs`, `models.test.mjs`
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
- **Keys:** `WASD` Move · `LMB` Mine/Attack · `RMB` Place/Use/Tame/Trade/Zoom · `X`/`MMB` Pick Block · `E` Inventory · `M` World Map · `K` Command Palette · `Ctrl+Z` Undo · `T`/`/` Chat · `TAB` Players · `F3` Debug · `Esc` Pause
- **Commands:** `/kit`, `/summon <mob>`, `/fill`, `/sphere <r> <block>`, `/pyramid <r> <block>`, `/undo`, `/waypoint <name>`, `/list`, `/msg`, `/tpa`, `/tpaccept`, `/kick`, `/pvp`, `/gamemode`, `/time set`, `/weather`, `/tp`, `/give`, `/seed`, `/heal`, `/kill`, `/help`
