# Roadmap & Minecraft Parity Matrix

Tracks **Minecraft Neon Edition** (`0` npm dependencies, native ES modules) toward full modern Minecraft (`1.18–1.21.5+`) feature parity.

![Parity Matrix Progress](docs/assets/parity-matrix.svg)

## 12-Subsystem Parity Matrix (`v1.1.0`)

Estimates are measured against **Vanilla Minecraft Java Edition `1.21.5`** (**~33%** unweighted mean across all 12 subsystems, grounded in verified content and code ratios). Asset and code counts are verified from source via `npm run stats` (`docs/project-stats.json` + `docs/assets/parity-matrix.svg`).

| Subsystem | Est. Parity | Implemented through `v1.1.0` | Open Gaps |
| --- | :---: | --- | --- |
| **Engine, Renderer & Platform** | `55%` | Native ESM, `three@0.178.0` `WebGPURenderer` + TSL (auto WebGL2 fallback), `BloomNode`, `4+4` zero-copy Workers (`world-worker` + `mesh-worker`), `16³` subchunk remesh (`3.54 ms`), `38 B/vert`, `291/1024` `32×32` PBR atlas, `16`-chunk real horizon, `.mcneon` IO, signed offline Android APK | Real-time cascaded shadow maps, WebGPU compute meshing, resource-pack `.zip` loader, datapack engine, smooth biome tint blending & Anvil `.mca` world format |
| **Multiplayer P2P & 3D Voice** | `40%` | Protocol `v2`, WebRTC P2P + Firebase RTDB relay (up to `12` players), Automatic Host Migration, opt-in 3D Proximity Voice (`PannerNode`), `?join=CODE` + QR modal, Skin Studio sync, strict `auth.uid` Anonymous Auth & block/chest/furnace/mob/drop/TNT/time sync | Dedicated headless server, persistent always-on worlds, cross-dimension player separation, redstone/fluid/vehicle/projectile sync, TURN relay for symmetric carrier NATs & bans/whitelist |
| **Combat & Gear** | `40%` | Offhand dual-wield, Shields, Bows, Crossbow, Spectral Arrows, Wind Charge, Tridents (`4` enchants), Mace fall-smash, Totem, armor defense/toughness/KB resistance, Falling Anvil/Dripstone, Fire Spread, basic Potions & Netherite | `1.9+` per-weapon attack-speed charge bar & Sweeping Edge, axe shield-disable, Mace/Crossbow enchantments (Density, Breach, Wind Burst, Multishot, Quick Charge, Piercing), splash/lingering potions, tipped arrows & shield banners |
| **Nether & Bartering** | `38%` | All `5/5` Nether biomes, Fortress & Bastion Remnant prefabs, Piglin bartering, `7` Nether mob specs (Blaze, Ghast, Piglin/Brute, Wither Skeleton, Strider, Hoglin), Respawn Anchor & Ancient Debris/Netherite | Zombified Piglin, Magma Cube & Zoglin, 3D cavern Nether noise terrain, multi-piece Fortresses & 4 Bastion archetypes, Strider lava steering with Warped Fungus on a Stick & Nether wart farming depth |
| **The End & Endgame** | `36%` | **Ender Dragon** fight, `1` End Gateway pair, Outer End Island + End City/Ship prefab, Shulkers & Shulker Boxes, **Elytra** + Fireworks, **Wither**, Beacon & `52` Advancements (`51/52` wired vs `~122` vanilla) | `20` outer End Gateways, Dragon perching/breath/respawn ritual, recursive Chorus Plant growth, procedural multi-tower Jigsaw End Cities, Enderman AI depth & `~70` remaining advancements |
| **Oceans & Aquatic** | `35%` | Underwater kelp/seagrass/coral plants, Bubble Columns, Conduit, Shipwreck & Ocean Monument prefabs, `8` aquatic mobs (Drowned, Guardian, Elder Guardian, Dolphin, Squid, Axolotl, Turtle, Pufferfish), Fishing, **Trident** & underwater sprint swim | `8` missing ocean temperature biomes, Ocean Ruins, procedural coral reefs, Cod/Salmon/Tropical Fish entities, Glow Squid, general block waterlogging, 1-block crawl/swim hitbox & turtle egg hatching |
| **Mobs, Bosses & AI** | `32%` | `48` rigged PBR `.glb` models (`44` mob specs + `3` bosses: `Warden`, `Wither`, `Ender Dragon` — `47/~85` vanilla species + `player`), mountable Horses, Wolf/Cat taming, basic breeding & gaze-frozen Creaking | `~38` missing vanilla species (Bee, Frog, Goat, Camel, Sniffer, Rabbit, Magma Cube, Zombified Piglin, Fish, etc.), A* pathfinding, Brain/Sensor AI, villager schedules/gossip/beds & baby/color/biome variants |
| **Worldgen & Biomes** | `28%` | `21/64` biomes (`16` Overworld incl. Mangrove Swamp, Ice Spikes, Pale Garden, Cherry Grove, Badlands + `5` Nether), `CHUNK_HEIGHT = 256` (vs `384`), `SEA_LEVEL = 96`, `236/~1,070` blocks, `Uint16Array` blocks | 6D multi-noise terrain/biome splines (continentalness/erosion/weirdness), `384`-block Overworld (`-64..320`), `43` remaining biomes/sub-biomes, rivers/stony shores, `~830` missing blocks & datapack JSON worldgen |
| **Deep Caves & Deep Dark** | `26%` | Deepslate stratigraphy, Lush & Dripstone cave pockets, Amethyst Geodes with bud growth, Mineshaft & Ancient City prefabs, Sculk sensors/shriekers & **Warden** boss (`500 HP`) | 3D cheese/spaghetti/noodle noise caverns, local water/lava aquifers, Sculk Catalyst XP spreading, sprawling Jigsaw Ancient Cities, Warden sniffing/digging & large ore veins |
| **Structures & Loot** | `25%` | `19` compact structure generators: Villages, Mineshaft, Igloo (50% lab), Swamp Hut, Amethyst Geode, Trial Chambers, Outpost, Mansion, Desert/Jungle Temples, Dungeon, Ruined Portal, Stronghold room, Fortress, Bastion, Ancient City, Shipwreck, Monument & End City | Procedural multi-room Jigsaw assembly, `5` biome-styled Villages, Trail & Ocean Ruins, Archaeology brushing, Desert Wells & full vanilla weighted loot tables |
| **Crafting & Stations** | `25%` | `216/~1,400` recipes, Furnace, Chest, Crafting, Stonecutter, Enchanting (`17/42`), Anvil, Brewing, Smithing + Armor Trims (`3/18`), Campfire, Jukebox (`6` discs), Note Blocks (`16` instruments), Villager `6/13` professions & Beacon | `~1,180` remaining recipes, `25` enchantments, Blast Furnace/Smoker 2× smelting & Composter/Fletching UIs, Grindstone, Loom/banners, Cartography, Crafter slot UI (`husb_crafter`) & searchable Recipe Book |
| **Redstone & Fluids** | `20%` | `428`-LOC redstone & `253`-LOC fluids: wire decay (`15..1`), Copper Bulb T-flip-flop, Observer, Comparator, Dispenser, Hopper transfer, Crafter, 12-block pistons, rails, Copper oxidation & cellular water/lava flow | Strong vs weak block power, quasi-connectivity & sub-tick update order, Slime/Honey piston flying machines, Dropper, Daylight/Tripwire/Target/Lectern/Calibrated Sculk sensors, minecart variants & general block waterlogging |

## Milestones

- **`1.1.0` — WebGPU Engine + WebGL2 Fallback *(current)*:** Ported all 4 shaders to unified TSL on `three@0.178.0`, verified native WebGPU on Adreno 829, fixed `1.0.3` startup crash, and updated the signed offline Android APK.
- **`1.0.0`–`1.0.3` — v1.0 Release, Audit Fixes, Strict Auth & Offline APK *(completed)*:** `H=256`, `16`-chunk horizon, `48` rigged PBR GLBs, `52` Advancements, WorldEdit, safe-zone mobile HUD, RU/EN i18n, Skin Studio, 3D Voice, strict Firebase RTDB auth rules, standalone Android APK, and gameplay bugfixes.
- **`0.5.0-pre`–`0.5.2-pre` — Tricky Trials, Copper Age & Mechanics *(completed)*:** Trial Chambers, Copper oxidation ticks, Hoppers, Horses, 3–5 Wave Raids, Creaking Heart, `36` PBR GLBs.
- **`0.3.0-pre`–`0.4.5-pre` — Living World, Engine Audit & Blender PBR *(completed)*:** Deep Dark/Warden, Oceans, 5 Nether biomes, engine/security hardening pass, `1.21.5+` PBR atlas, and PBR mob baking.

## Planned (`1.2.0` Candidates)

- Resource-pack `.zip` loader (JSON manifest + PNG atlas overrides).
- Native WGSL cascaded shadow maps and compute meshing on WebGPU.
- Crafter slot UI (`husb_crafter` advancement -> `52/52`) and Loom banner patterns.
- Dedicated TURN relay option for symmetric mobile carrier NATs.

## Links

- Technical reference: [Parity & Roadmap Tab](https://artyrroma35-wq.github.io/minecraft-neon/docs/?tab=roadmap)
- Releases & APK downloads: [GitHub Releases](https://github.com/artyrroma35-wq/minecraft-neon/releases)
