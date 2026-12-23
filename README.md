# Minecraft Neon Edition

Browser-based 3D voxel sandbox and survival game built with **Three.js** and **Simplex Noise** (zero build step, CDN ES modules, desktop + Android touch controls).

## Features
- **World Generation:** 9 biomes (`plains`, `forest`, `birch_forest`, `taiga`, `desert`, `mountains`, `swamp`, `ocean`, `beach`), 3D caves, stratified ores, trees, water/lava, starter huts, and `default` / `superflat` modes.
- **Voxel Engine:** `16x96x16` chunk meshing with cross-border face culling, water-to-water culling, 4-corner Ambient Occlusion, and BFS skylight/blocklight propagation.
- **Gameplay:** Survival & Creative modes, 54 blocks, 4 tool tiers, iron/diamond armor, 45+ crafting recipes + Recipe Book, smelting Furnace (`FURNACE_LIT`), Chests, chain-reaction TNT.
- **Entities & Atmosphere:** 8 blocky mob types with AI, dropped items with magnetic pickup, particles, 24,000-tick day/night cycle, clouds, stars, rain/snow, procedural Web Audio SFX.
- **Controls & Persistence:** Desktop (Pointer Lock + WASD + hotkeys `1-9`, `E`, `Q`, `F3`, `T`, `/`) and Mobile (virtual joystick + look drag + on-screen buttons), IndexedDB world saves with `localStorage` fallback.

## Run Locally
```bash
python3 -m http.server 8080 --bind 127.0.0.1
```
Open `http://127.0.0.1:8080/`.

## Tests
```bash
for f in js/*.js; do node --check "$f" || exit 1; done
node tests/core.test.mjs
```

## Slash Commands
- `/gamemode <survival|creative>`
- `/time set <day|noon|sunset|night|midnight|ticks>`
- `/weather <clear|rain>`
- `/tp <x> <y> <z>`
- `/give <item> [count]`
- `/seed`, `/heal`, `/kill`, `/help`
