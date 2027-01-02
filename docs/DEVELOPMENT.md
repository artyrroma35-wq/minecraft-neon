# Local Development Guide

This guide covers setting up the local developer workspace, navigating the zero-build architecture, and safely extending Minecraft Neon Edition.

## 1. Workspace Setup

Requires **Node.js `>= 20.0.0`** — no `npm install` needed.

```bash
npm run mc -- status   # Compact repo, git, module & deploy dashboard
npm run dev            # Serve Game (/) and Project Hub (/docs/) on 127.0.0.1:8080
```

Editor intelligence is preconfigured without `node_modules`:
- [`../jsconfig.json`](../jsconfig.json) resolves `three`, `three/addons/*`, and `simplex-noise` to [`../types/vendor.d.ts`](../types/vendor.d.ts).
- [`../types/env.d.ts`](../types/env.d.ts) types `window.__MC_GAME__` and core engine structures.
- [`../minecraft-neon.code-workspace`](../minecraft-neon.code-workspace) and `.vscode/` include ready-to-run tasks and exclusions for `archives-vault/`.

## 2. Core Developer Commands

| Command | Purpose |
| --- | --- |
| `npm run mc -- help` | List all subcommands of the unified CLI (`tools/cli.mjs`) |
| `npm run verify` | Run `doctor.mjs` + `deps.mjs` + `stats.mjs --check` + `audit.mjs` |
| `npm test` | Execute `core.test.mjs`, `multiplayer.test.mjs`, `models.test.mjs`, and `textures.test.mjs` (`97` tests) |
| `npm run deps` | Verify ES module DAG, cycles, orphans & `36` pure / `12` Three.js split |
| `npm run stats` | Regenerate [`project-stats.json`](project-stats.json) deterministically |
| `npm run bench:md` | Run reproducible `CHUNK_HEIGHT = 256` CPU & meshing benchmark |
| `npm run audit:live` | Verify Firebase Hosting, GitHub Pages mirror & `/docs/` Project Hub |
| `node tools/testingbot-bench.mjs --list` | Query available real Android/iOS devices on TestingBot (`workflow_dispatch` via `.github/workflows/real-device-bench.yml`) |

## 3. Architecture Rules Before Editing

1. **Preserve the pure-JS boundary:** Keep all `36` pure-JS modules (`24` core + `12` shell/audio/worker) completely free of `from 'three'` imports. Run `npm run deps` after adding imports.
2. **Avoid circular dependencies:** `tools/deps.mjs` enforces a strict acyclic graph (`0` cycles across `48` modules).
3. **Bump cache versions when modifying app-shell code:** When shipping player-facing edits to `index.html`, `css/style.css`, `js/*.js`, or `manifest.webmanifest`, bump `SHELL_CACHE` in `sw.js` (currently `mc-neon-shell-v37`).
4. **Never commit `archives-vault/` or secrets:** Ignored by `.gitignore` and `firebase.json`. Note that `tools/audit.mjs` skips `archives-vault/` during secret scanning — keep it strictly local.

## 4. Extension Recipes

### Adding a New Block
1. Reserve the next integer ID in `js/constants.js` (`BLOCK` enum).
2. Add block metadata, hardness, tool tier, drop, light, and LUT flags in `js/blocks.js`.
3. Add a procedural 16×16 tile (or override) in `js/textures.js` (staying within the `32×32` 1024-slot atlas, currently `291/1024`), and add a custom branch in `js/mesher-core.js` if it sets a custom `model`.
4. Add crafting/smelting recipes in `js/crafting.js` or `js/blocks.js` (`SMELT_RECIPES`), and update `IMMOVABLE` in `js/redstone.js` if non-pushable.
5. Add unit assertions in `tests/core.test.mjs`, then run `npm run stats && npm run verify`.

### Adding a New Biome
1. Add the biome constant to `BIOME` / `BIOME_LIST` / `BIOME_TO_IDX` in `js/constants.js`.
2. Wire climate thresholds and height curve in `js/noise.js` (`_fillClimateSlot`, `_computeHeightFromClimate`).
3. Add surface strata, trees/flora, and structure hooks in `js/world.js`.
4. Register the biome name in `locateFeature()` inside `js/living-world.js`.

### Adding a New Mob
1. Generate a binary glTF 2.0 `.glb` rig via Blender (`tools/build_models_blender.py` + `tools/models_overworld.py` / `tools/models_extended.py` / `tools/models_v05.py` / `tools/models_v10.py`), add it to `MOB_MODEL_TYPES` in `js/mob-assets.js`, and validate with `npm run test:models`.
2. Add AI/health/spawn specs to `MOB_SPECS` in `js/entities.js`.
3. Register the mob in `/summon` inside `js/ui.js` and `spawnMob()` inside `js/main.js`.

### Adding a Slash Command
1. Implement the command branch inside the chat command dispatcher in `js/ui.js`.
2. Document it in [`COMMANDS.md`](COMMANDS.md) and `slashCommands` inside `tools/stats.mjs`, then run `npm run stats`.
