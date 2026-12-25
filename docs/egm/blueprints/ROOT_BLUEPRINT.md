# Minecraft Neon Edition Blueprint

## System Overview

Zero-build 3D WebGL2 voxel sandbox (`0.3.0-pre`, MIT, `0` npm dependencies) loading native ES modules with an `importmap` pinned to `three@0.170.0` and `simplex-noise@4.0.3`. Simulation, worldgen, lighting, greedy meshing, recipes, and multiplayer protocol live in `27` pure-JS modules isolated from `11` Three.js renderer modules. Static hosting deploys from repository root to Firebase Hosting (`minecraft-neon-2026.web.app`) and GitHub Pages, while Firebase Realtime Database (`europe-west1`) handles room discovery, WebRTC SDP/ICE signaling, and relay fallback.

## Local Interface & Invariants

- **`package.json`**: `name="minecraft-neon-edition"`, `version="0.3.0-pre"`, `type="module"`, `engines.node >= 20.0.0`, `18` npm scripts (`mc`, `dev`, `studio`, `test`, `test:core`, `test:mp`, `test:models`, `deps`, `stats`, `stats:check`, `audit`, `audit:live`, `bench`, `bench:md`, `doctor`, `manifest`, `preflight`, `verify`), `0` dependencies.
- **`sw.js`**: `SHELL_CACHE='mc-neon-shell-v11'` (network-first for `/` and `.html|.js|.css|.webmanifest`), `MEDIA_CACHE='mc-neon-media-v3'` (cache-first + unawaited background refresh for `.glb|.mp3|.png|.webp|.jpg`). Only intercepts same-origin `GET`. Activate deletes older `mc-neon-shell-*` / `mc-neon-media-*` caches and claims clients.
- **`firebase.json`**: `database.rules` -> `database.rules.json`; `hosting.public` -> `.`; `28` `hosting.ignore` rules; `Cache-Control`: `/` and `**/*.@(html|js|css|glb|webmanifest)` = `no-cache, must-revalidate`, `assets/**/*.@(mp3|png|webp|jpg)` = `public, max-age=86400`, `sw.js` = `no-cache, no-store, must-revalidate`.
- **`database.rules.json`**: Root defaults `.read: false`, `.write: false`. Zero Firebase Auth checks anywhere (all permitted paths under `mp/public`, `mp/public/$code`, and `mp/rooms/$code/{meta,members,sig,relay,state}` are unauthenticated). **Drift/invariant conflict**: `worldType` validates only `'default' | 'superflat'`, rejecting `'amplified'`, `'islands'`, and `'skyblock'` declared in `js/constants.js:WORLD_PRESETS`; `mp/public/$code` does not enforce `players <= maxPlayers` and `mp/rooms/$code/members` has no server-side member cap; `sig/$toId/$fromId/$msgId` omits key-format `.validate` on `$toId`/`$fromId`/`$msgId`, and `relay/$toId/$msgId` (which stores a `from` string field, no `$fromId` key) omits key-format `.validate` on `$toId`/`$msgId`; `meta` exposes `passHash` publicly to anyone reading `mp/rooms/$code/meta`.

## Subdirectories & System Boundaries

- Game Engine (`js/`): [./js.EGM.md](./js.EGM.md) - `38` ES modules (`16` pure-core, `11` pure-shell, `11` Three.js WebGL2).
- Developer Tooling (`tools/`): [./tools.EGM.md](./tools.EGM.md) - `8` zero-dep Node `.mjs` scripts + `generate_mob_glbs.py` (`15` `.glb` rigs).
- Project Hub (`docs/`): [./docs.EGM.md](./docs.EGM.md) - Interactive static hub consuming `docs/project-stats.json`.
- Ambient Types (`types/`): [./types.EGM.md](./types.EGM.md) - IDE-only TypeScript definitions for `jsconfig.json`.

## Global Invariants

- Zero npm dependencies and zero build step; deployable root/subtrees are filtered by duplicated lists across `firebase.json` (which also ignores `"**/.*"`), `tools/audit.mjs`, `tools/release-manifest.mjs`, and `tools/stats.mjs` (no shared filter module; the 3 Node scripts skip only `.git`, `.firebase`, `.github`, and `.vscode` rather than arbitrary dotfiles).
- `27` pure-JS modules (`16` core strictly gated) have zero `from 'three'` imports and `0` static import cycles.
- `docs/`, `tests/`, `tools/`, `types/`, `.vscode/`, `.github/`, and `archives-vault/` are excluded from production Firebase Hosting deploys.
- `package.json` stores `"0.3.0-pre"`, transformed into `displayVer = "0.3 pre-release"` and enforced in sync across `index.html:<title>`, `index.html:og:title`, `manifest.webmanifest:name`, and `README.md` H1.

## Global Side Effects

- Production hosting serves static assets from Firebase Hosting (`minecraft-neon-2026.web.app`) and GitHub Pages (`artyrroma35-wq.github.io/minecraft-neon/`).
- Live multiplayer persists ephemeral room listings, signaling, relay packets, and state slots in Firebase RTDB (`minecraft-neon-2026-default-rtdb.europe-west1.firebasedatabase.app`) plus client-side WebRTC P2P DataChannels.
- Client browsers store worlds in `IndexedDB` (`MinecraftNeonDB`) and preferences/waypoints/fallback saves in `localStorage`, and register `./sw.js` Cache Storage on HTTPS.

## System Verification

- Run: `npm run verify && npm test`
