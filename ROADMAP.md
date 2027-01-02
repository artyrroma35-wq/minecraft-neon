# Roadmap & Minecraft Parity Matrix

Tracks **Minecraft Neon Edition** (`0` npm dependencies, native ES modules) toward full modern Minecraft (`1.18–1.21.5+`) feature parity.

![Parity Matrix Progress](docs/assets/parity-matrix.svg)

## 12-Subsystem Parity Matrix (`v1.1.0`)

Counts are verified from source via `npm run stats` (`docs/project-stats.json`).

| Subsystem | Status | Implemented through `v1.1.0` | Open Gaps |
| --- | --- | --- | --- |
| **WebGPU / WebGL2 Engine, Workers & PWA** | Live | Native ESM, `three@0.178.0` `WebGPURenderer` + TSL (auto WebGL2 fallback), `BloomNode`, `4+4` zero-copy Workers (`world-worker` + `mesh-worker`), `16³` subchunk remesh (`3.54 ms`), `38 B/vert`, `291/1024` `32×32` PBR atlas, `16`-chunk real horizon, signed offline Android APK | Native WGSL cascaded shadow maps & compute meshing |
| **Worldgen & Biomes** | Live | `21` biomes (`16` Overworld incl. Mangrove Swamp, Ice Spikes, Pale Garden, Cherry Grove, Badlands + `5` Nether), `CHUNK_HEIGHT = 256`, `SEA_LEVEL = 96`, `Uint16Array` blocks | Custom datapack JSON biome overrides |
| **Multiplayer & 3D Voice** | Live | Protocol `v2`, WebRTC P2P + Firebase RTDB relay, Automatic Host Migration, opt-in 3D Proximity Voice (`PannerNode`), `?join=CODE` + QR modal, Skin Studio sync, Firebase Anonymous Auth + strict `auth.uid` rules | Dedicated TURN relay for symmetric carrier NATs |
| **Deep Caves & Deep Dark** | Live | Deepslate stratigraphy, Lush & Dripstone Caves, Amethyst Geodes with bud growth, Mineshafts, Ancient City, Sculk & **Warden** (`500 HP`) | Noise-cave aquifer pockets |
| **Crafting & Stations** | Live | `216` recipes, Furnace, Chest, Crafting, Stonecutter, Enchanting (`17`), Anvil, Brewing, Smithing + Armor Trims, Campfire cooking, Jukebox (`6` discs), Note Blocks (`16` instruments), Villager 6-profession trading, Beacon | Crafter slot UI (`husb_crafter`), Loom banner patterns |
| **Oceans & Aquatic** | Live | Waterlogged kelp/seagrass/coral, Bubble Columns, Conduits, Shipwreck, Ocean Monument, Drowned, Guardian, Dolphin, Turtle, Pufferfish, Fishing & **Trident** | Tropical fish color variants |
| **The End & Endgame** | Live | **Ender Dragon**, Outer End Cities, End Ship, Shulker Boxes, **Elytra** + Fireworks, **Wither**, Beacon & `52` Advancements (`51/52` wired) | Chorus flower recursive growth |
| **Combat & Gear** | Live | Offhand dual-wield, Shields, Bows, Crossbow, Spectral Arrows, Wind Charge, Tridents (`4` enchants), Mace, Totem, Falling Anvil/Dripstone, Fire Spread, Potions & Netherite | Sweeping Edge particle arc |
| **Nether & Bartering** | Live | `5` Nether biomes, Fortress, Bastion Remnant, Piglin bartering, Striders, Hoglins, Respawn Anchor & Ancient Debris | Piglin brute bastion patrol AI |
| **Mobs, Bosses & AI** | Live | `48` rigged PBR `.glb` models (`44` mob specs, `0` procedural stubs + `player` + `Warden`, `Wither`, `Ender Dragon`), mountable steerable Horses, gaze-frozen Creaking + Creaking Heart | Sniffer & Camel rigs |
| **Structures & Loot** | Live | Trial Chambers (full wave Trial Spawner + single-use Vault), Pillager Outpost, Woodland Mansion, Mineshaft, Igloo (50% lab), Swamp Hut, Amethyst Geode, Villages, Temples, Stronghold, Fortress, Bastion, Ancient City, Shipwreck, Monument & End City | Desert Well |
| **Redstone & Fluids** | Live | Wire decay, Copper Bulb T-flip-flop, Observer, Comparator, Dispenser, real Hopper item transfer, Crafter, pistons, rails, natural Copper random-tick oxidation & cellular fluids | Target block signal scaling |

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
