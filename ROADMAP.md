# Roadmap & 99% Minecraft Parity Matrix

This roadmap tracks **Minecraft Neon Edition** as a long-term browser-based WebGL2 voxel sandbox targeting **99% gameplay parity** with modern Minecraft (`1.18–1.21+`) while keeping a **zero-build ES module** footprint (`0` npm dependencies).

![Parity Matrix Progress](docs/assets/parity-matrix.svg)

## 12-Subsystem Parity Matrix (`0.3 pre-release`)

Counts below are verified deterministically from source via `npm run stats` (`docs/project-stats.json`).

| Subsystem | Parity | Status | Verified in `0.3 pre-release` | Remaining Gaps to 99% |
| --- | ---: | --- | --- | --- |
| **WebGL2 Engine, Workers & PWA** | `95%` | Live | Zero-build ESM, 2 greedy Workers, `38 B/vert`, RGB light, Beer-Lambert water, Distant Horizons, dual-cache PWA | WebGPU compute meshing backend (long-term) |
| **Worldgen & Biomes** | `92%` | Live | `19` biomes (`14` Overworld + `5` Nether), `CHUNK_HEIGHT = 128`, `SEA_LEVEL = 58`, `4×4×4` cave mask | Pale Garden Creaking mob, Swamp Mangroves, Ice Spikes |
| **P2P Multiplayer & RTDB** | `91%` | Live | WebRTC P2P DataChannels + Firebase RTDB fallback, room codes, SHA-256 passwords, avatar/inventory/chest sync | Dedicated relay servers for strict symmetric NATs |
| **Deep Caves & Deep Dark** | `90%` | Live | Deepslate stratigraphy (`y <= 23`), Lush & Dripstone Caves, Ancient City, Sculk & **Warden** (`500 HP`) | Amethyst bud growth cycles, Underground Mineshafts |
| **Crafting & Stations** | `89%` | Live | `163` recipes, Furnace, Chest, Crafting, Enchanting (`17` enchants), Anvil, Brewing, Smithing & Beacon | Stonecutter, Loom, Cartography Table, Armor Trims |
| **Oceans & Aquatic** | `88%` | Live | Waterlogged kelp/seagrass/coral, Shipwreck, Ocean Monument, Drowned, Guardian, Dolphin & **Trident** | Conduits, Bubble columns, Turtle/Pufferfish AI |
| **The End & Endgame** | `88%` | Live | **Ender Dragon**, Outer End Cities, End Ship, Shulker Boxes, **Elytra** + Fireworks, **Wither** & Beacon | Endermite spawns, Chorus plant growth |
| **Combat & Gear** | `87%` | Live | Offhand dual-wield, Shields, Bows, Tridents (`4` enchants), Mace, Totem, Potions & Netherite armor | Crossbows, Sweeping Edge, Spectral Arrows |
| **Nether & Bartering** | `86%` | Live | `5` Nether biomes, Fortress, Bastion Remnant, Piglin bartering, `piglin_brute`, Ancient Debris | Striders, Hoglins/Zoglins, Respawn Anchor |
| **Mobs, Bosses & AI** | `84%` | Live | `15` `.glb` rigs + `12` procedural aquatic/Nether/End mobs + `3` bosses (`Warden`, `Wither`, `Ender Dragon`) | Horses/Donkeys/Llamas, Villager professions, Pillagers & Breeze |
| **Structures & Loot** | `82%` | Live | Villages, Desert/Jungle Temples, Dungeons, Ruined Portals, Stronghold, Fortress, Bastion, Ancient City, Shipwreck, Monument, End City | Trial Chambers, Pillager Outpost, Woodland Mansion, Mineshaft |
| **Redstone & Fluids** | `80%` | Live | Wire decay, torches, repeaters, levers/buttons/plates, lamps, doors, TNT, pistons, rails & cellular water/lava | Comparators, Hoppers, Droppers, Dispensers, Observers |

## Upcoming Milestones

### `0.3.0` — Living World Stable *(current)*
- Resolve remaining Deepslate/Sandstone cavern seam edge cases.
- Complete mobile touch HUD ergonomics pass across narrow portrait viewports.
- GitHub Actions CI active ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)).
- Promote `v0.3.0-pre` to stable `v0.3.0`.

### `0.4.0` — Trial Chambers & Village Raids *(planned)*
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
