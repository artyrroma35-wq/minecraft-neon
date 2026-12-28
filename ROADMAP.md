# Roadmap & 99% Minecraft Parity Matrix

This roadmap tracks **Minecraft Neon Edition** as a long-term browser-based WebGL2 voxel sandbox targeting **99% gameplay parity** with modern Minecraft (`1.18–1.21+`) while keeping a **zero-build ES module** footprint (`0` npm dependencies).

![Parity Matrix Progress](docs/assets/parity-matrix.svg)

## 12-Subsystem Parity Checklist (`v0.4.5 Pre-release` vs Minecraft Java `1.21.4`)

Counts below are verified deterministically from source via `npm run stats` (`docs/project-stats.json`). Subjective percentage estimates have been replaced with concrete Done / Remaining checklists.

| Subsystem | Status | Done in `v0.4.5 Pre-release` | Remaining for `1.21.4` Parity |
| --- | --- | --- | --- |
| **WebGL2 Engine, Workers & PWA** | Live | Zero-build ESM, 2 greedy Workers, `38 B/vert`, 207-tile PBR atlas + per-texel bevel/micro-shadowing, RGB light, Beer-Lambert water, Distant Horizons, `mc-neon-cdn-v1` offline CDN cache | WebGPU compute meshing backend (long-term) |
| **Worldgen & Biomes** | Live | `19` biomes (`14` Overworld + `5` Nether), `CHUNK_HEIGHT = 128`, `SEA_LEVEL = 58`, `4×4×4` cave mask, Badlands continuity | Pale Garden Creaking mob, Swamp Mangroves, Ice Spikes |
| **P2P Multiplayer & RTDB** | Live | WebRTC P2P DataChannels + Firebase RTDB relay, room codes, SHA-256 passcodes, all 5 `worldType` presets, bounded delta batches, host command guards | Optional Firebase Anonymous Auth + TURN relays for strict NATs |
| **Deep Caves & Deep Dark** | Live | Deepslate stratigraphy (`y <= 23`), Lush & Dripstone Caves, Ancient City, Sculk & **Warden** (`500 HP`) | Amethyst bud growth cycles, Underground Mineshafts |
| **Crafting & Stations** | Live | `163` recipes, Furnace, Chest, Crafting, Enchanting (`17` enchants), Anvil (`shulkerItems`-safe), Brewing, Smithing & Beacon | Stonecutter, Loom, Cartography Table, Armor Trims |
| **Oceans & Aquatic** | Live | Waterlogged kelp/seagrass/coral, Shipwreck, Ocean Monument, Drowned, Guardian, Dolphin & **Trident** | Conduits, Bubble columns, Turtle/Pufferfish AI |
| **The End & Endgame** | Live | **Ender Dragon**, Outer End Cities, End Ship, Shulker Boxes, **Elytra** + Fireworks, **Wither** & Beacon | Endermite spawns, Chorus plant growth |
| **Combat & Gear** | Live | Offhand dual-wield, Shields, Bows, Tridents (`4` enchants), Mace, Totem, Potions, Netherite & Gold palette fix | Crossbows, Sweeping Edge, Spectral Arrows |
| **Nether & Bartering** | Live | `5` Nether biomes, Fortress, Bastion Remnant, Piglin bartering, `piglin_brute`, Ancient Debris, safe return portal | Striders, Hoglins/Zoglins, Respawn Anchor |
| **Mobs, Bosses & AI** | Live | `15` `.glb` rigs + `12` procedural aquatic/Nether/End mobs + `3` bosses (`Warden`, `Wither`, `Ender Dragon`) | Horses/Donkeys/Llamas, Villager professions, Pillagers & Breeze |
| **Structures & Loot** | Live | Villages, Desert/Jungle Temples, Dungeons, Ruined Portals, Stronghold, Fortress, Bastion, Ancient City, Shipwreck, Monument, End City | Trial Chambers, Pillager Outpost, Woodland Mansion, Mineshaft |
| **Redstone & Fluids** | Live | Wire decay, torches, repeaters, levers/buttons/plates, lamps, doors, TNT, visible pistons, rails & cellular water/lava | Comparators, Hoppers, Droppers, Dispensers, Observers |

## Upcoming Milestones

### `0.4.5-pre` — Vibrant 1.21.5+ PBR Texture Atlas & Relief Overhaul *(current)*
- Rebuilt all **207 block tiles** (albedo, opaque normal, physical heightmap, roughness/emissive/SSS/micro-AO) from **50 official Minecraft 1.21.4–1.21.6+ / Vibrant Visuals screenshots** via `tools/build_texture_atlas.py`.
- Added per-texel pixel-edge bevel + tangent-space directional sun self-shadowing clamped inside each tile (`js/mesher.js`), fixed non-greedy `grass_side_overlay` UV, smooth Beer-Lambert water waves, rich magma lava, swirled `nether_portal`, solid `nether_wart_block`, and calibrated `BIOME_COLORS`.
- Synchronized `0.4.5 PRE-RELEASE` branding/media and added automated atlas suite `tests/textures.test.mjs` (`7/7 PASS`).

### `0.3.5-pre` — EGM Hardening & Stability *(completed)*
- Closed Tier-1/Tier-2 game engine, rendering, GPU-leak, multiplayer, storage, XSS, and texture bugs identified by the 34-subagent EGM audit.
- Added pinned CDN offline caching (`mc-neon-cdn-v1`), `sw.js` `v13`, Node `20`/`22` CI matrix, and regression tests (`23/23`).

### `0.4.x` — Trial Chambers & Village Raids *(planned)*
- **Trial Chambers** with procedural corridors, Trial Spawners, and Vault loot tables.
- **Breeze** mob with knockback wind projectiles and craftable Wind Charge item.
- **Pillager Outposts**, Bad Omen effect, and multi-wave **Village Raids**.
- **Woodland Mansions** with Vindicators, Evokers, and organic Totem of Undying progression.

### `0.5.0` — World Life, Copper Age & Redstone+ *(planned)*
- Mountable **Horses**, Saddles, Taming, and Leads.
- **Armor Trims** and Smithing Templates across iron/diamond/netherite sets.
- **Copper blocks** with 4-stage oxidation, waxing, and lightning rods.
- Automation redstone: **Comparators**, **Hoppers**, **Droppers**, **Dispensers**, and **Observers**.

### `1.0.0` — 99% Sandbox Parity *(vision)*
- Custom resource-pack loader (JSON manifest + PNG atlas overrides).
- Remaining world structures: Mineshafts, Igloos, Ocean Ruins, Swamp Huts.
- End-to-end automated WebGL2 regression suite running against headless Chromium.
- Optional WebGPU rendering/compute meshing backend evaluation.

## Tracking & Proposals

- Open milestones and tracking issues: [GitHub Issues](https://github.com/artyrroma35-wq/minecraft-neon/issues)
- Community feature ideas & design discussion: [GitHub Discussions](https://github.com/artyrroma35-wq/minecraft-neon/discussions)
- Interactive Project Hub view: [Parity & Roadmap Tab](https://artyrroma35-wq.github.io/minecraft-neon/docs/?tab=roadmap)
