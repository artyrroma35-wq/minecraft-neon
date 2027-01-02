# Contributing to Minecraft Neon Edition

This project uses a **zero-build ES module architecture**: no bundler, no `npm install` dependency tree, and no transpilation step.

## Prerequisites

- **Node.js `>= 20.0.0`** (for unit tests, benchmarks, local dev server, and audit scripts)
- **WebGPU or WebGL2 browser** (Chrome, Edge, Firefox, Safari, or Android Chromium)
- **Python 3 / Blender** (only if regenerating `.glb` models or the PBR atlas)

## Local Workflow

```bash
npm run dev           # Serve Game (/) and Technical Docs (/docs/) on 127.0.0.1:8080
npm run mc -- status  # Compact summary (git, modules, runtime footprint)
node tools/dev.mjs --port 8081 --host 0.0.0.0
```

Because `sw.js` caches app-shell files, hard-refresh (`Ctrl+Shift+R`) or unregister the service worker in DevTools when testing cache changes. Bump `SHELL_CACHE` in `sw.js` whenever shipping changes to `index.html`, `css/style.css`, `js/*.js`, or `manifest.webmanifest`.

## Architecture Boundary Rule

Keep **36 pure-JS modules** (`24` core + `12` shell/worker) completely free of `from 'three'` imports so Node tests, benchmarks, and Web Workers execute without DOM or GPU dependencies.

- **24 gated core modules** (enforced by `npm run doctor` and `npm run audit`):
  `advancements.js`, `blocks.js`, `constants.js`, `crafting.js`, `dimensions.js`, `enchanting.js`, `endgame.js`, `fluids.js`, `i18n.js`, `interactive-blocks.js`, `inventory.js`, `lighting.js`, `living-world.js`, `mesher-core.js`, `net-protocol.js`, `noise.js`, `redstone.js`, `skin-studio.js`, `structures.js`, `trails-trials.js`, `villagers-raids.js`, `world-physics.js`, `world.js`, `worldedit.js`.
- **12 Three.js modules** (the only files permitted to import `three`):
  `boss.js`, `distant-horizons.js`, `entities.js`, `main.js`, `mesher.js`, `mob-assets.js`, `postfx.js`, `projectiles.js`, `remote-players.js`, `sky.js`, `textures.js`, `vehicles.js`.

## Pre-PR Checks

```bash
npm run verify      # doctor + deps (DAG & 36/12 boundary) + stats:check + audit
npm test            # core (29) + multiplayer (9) + models (48) + textures (9) = 95 tests
npm run bench       # verify gen, lighting, greedy meshing & heap metrics
```

See [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) for recipes to add blocks, biomes, mobs, and slash commands.

## Coding Conventions

- Follow `.editorconfig`: UTF-8, LF line endings, 2 spaces for JS/HTML/CSS/JSON/MD/YAML, 4 spaces for Python.
- Reuse scratch typed arrays and LUTs (`Uint8Array` / `Uint16Array`) inside chunk generation, lighting, and meshing hot paths.
- Keep desktop (`1440×900`) and mobile (`390×844` / landscape) HUD layouts free of overlap; ensure `#chat-log` stays clear of touch controls.
- Keep diffs focused; avoid mixing unrelated refactors with bug fixes.

## Commit Style

Use concise Conventional Commits:

- `feat(worldgen): add swamp hut generation`
- `fix(mesher): keep CHERRY_LEAVES untinted across biome borders`
- `perf(lighting): tighten skylight enqueue bounds`
- `docs(architecture): sync 48-module inventory`

## Assets & Hygiene

- Never commit `archives-vault/`, temporary screenshots, `.firebase/`, or secrets/tokens.
- `firebase.json` excludes `docs/**`, `tests/**`, `tools/**`, and repository metadata files so the deployed hosting bundle stays lean.
- Only commit media referenced by `README.md`, `docs/`, or `index.html`, and prefer `.webp` for documentation images.
