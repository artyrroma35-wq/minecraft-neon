# Contributing to Minecraft Neon Edition

Thanks for contributing! This project uses a **zero-build ES module architecture**:
there is no bundler, no `npm install` dependency tree, and no transpilation step.

## Prerequisites

- **Node.js `>= 20.0.0`** (for test suites, benchmarks, local dev server, and audit tooling)
- **Modern WebGL2 browser** (Chrome/Edge/Firefox/Safari or Android Chromium)
- **Python 3** (only if regenerating `.glb` rigs via `tools/generate_mob_glbs.py`)

## Local Development Workflow

```bash
# Start zero-dependency static dev server (Game at /, Project Hub at /docs/)
npm run dev

# Compact engineering dashboard (git, modules, deploy size)
npm run mc -- status

# Custom port or LAN binding
node tools/dev.mjs --port 8081 --host 0.0.0.0
```

Because `sw.js` caches app shell assets, hard-refresh (`Ctrl+Shift+R`) or unregister
the service worker in DevTools when testing cache behavior. When changing shell
assets for a release, bump `SHELL_CACHE` in `sw.js`.

## Architecture Boundary Rule (Strict)

This repository keeps **27 pure-JS modules** completely free of `three` imports so
Node test suites, benchmarks, and Web Workers execute cleanly without a DOM or GPU.

The 16 core pure modules enforced by `npm run doctor` and `npm run audit`:
`constants.js`, `blocks.js`, `noise.js`, `world.js`, `lighting.js`, `mesher-core.js`,
`living-world.js`, `endgame.js`, `fluids.js`, `redstone.js`, `structures.js`,
`dimensions.js`, `crafting.js`, `enchanting.js`, `inventory.js`, `net-protocol.js`.

Only the **11 renderer/scene modules** may import `three`:
`boss.js`, `distant-horizons.js`, `entities.js`, `main.js`, `mesher.js`,
`mob-assets.js`, `projectiles.js`, `remote-players.js`, `sky.js`, `textures.js`,
`vehicles.js`.

Do **not** introduce `from 'three'` into any pure module or Web Worker code path.

## Pre-PR Checks

Run all checks locally before opening a pull request:

```bash
npm run verify      # doctor + deps (DAG & 27/11 boundary) + stats:check + audit
npm test            # core (22) + multiplayer (8) + models (15)
npm run bench       # verify gen, lighting, greedy meshing & heap metrics
```

See [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) for step-by-step recipes to add blocks, biomes, mobs, and slash commands.

## Coding & Formatting Conventions

- Follow `.editorconfig`: UTF-8, LF line endings, 2 spaces for JS/HTML/CSS/JSON/MD/YAML, 4 spaces for Python.
- Reuse zero-GC scratch arrays and LUTs (`Uint8Array`) inside hot chunk/meshing/lighting loops.
- Keep desktop (`1280×720`) and mobile touch (`412×915`) HUD layouts free of overlap; ensure `#chat-log` stays above `#joy-base`.
- Keep changes minimal and scoped; do not mix unrelated refactors with feature/bugfix PRs.

## Commit Style

Use concise Conventional Commits or release-scoped messages:

- `feat(worldgen): add swamp hut generation`
- `fix(mesher): keep CHERRY_LEAVES untinted across biome borders`
- `perf(lighting): tighten skylight enqueue bounds`
- `docs(architecture): document worker buffer lifecycle`
- `chore(repo): update release metadata`

## Assets & Hygiene

- Never commit `archives-vault/`, temporary screenshots, `.firebase/`, or secrets/tokens.
- `firebase.json` excludes `docs/**`, `tests/**`, `tools/**`, and repository metadata files so the deployed bundle remains minimal.
- Only commit media referenced by `README.md`, `docs/`, or `index.html`, and prefer compressed `.webp` for documentation images.
