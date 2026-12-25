# Developer & Build Tooling (`tools/`)

## Overview

Zero-dependency repository verification, dependency-graph analysis, deterministic stats generation, benchmarking, local HTTP dev serving, release hashing, and procedural glTF 2.0 mob generation scripts.

## Interface

- **`audit.mjs`**: Repo/deploy auditor (`--live`, `--json-out <file>`). Checks JS syntax (`js/*.js`, `tools/*.mjs`, `docs/hub.js`), 3 test suites, GLB headers, MP3 count/budget, `firebase.json` `hosting.ignore` (`15` required rules), `.gitignore` `archives-vault/`, deploy footprint (`<500 MiB`), `14` governance files, `10` JSON configs, version alignment, markdown local links, `tools/deps.mjs`, `5` secret regexes, and (`--live`) `7` HTTPS endpoints.
- **`bench.mjs`**: Deterministic CPU/geometry benchmark (seed `421988`, Overworld 49 gen / 25 light / 25 mesh, Nether 25 gen / 9 mesh, `smoothAO: true`); `--markdown` emits Markdown table vs hardcoded baselines (`49412`, `29266`, `92 B/vert`).
- **`cli.mjs`**: Unified CLI dispatcher (`status` default, `dev|hub|studio`, `verify`, `preflight`, `test`, `doctor`, `audit`, `audit:live`, `deps`, `stats`, `bench`, `manifest`, `help|-h|--help`).
- **`deps.mjs`**: Static ES module import DAG & boundary checker (`--tree`, `--json`). Enforces `16` pure-core modules, exact `27` pure / `11` Three.js split, `0` cycles, `0` broken imports, `0` orphans (exempting `main.js`, `mesh-worker.js`).
- **`dev.mjs`**: Local static HTTP server (`--port|-p` default `8080`, `--host|-H` default `127.0.0.1`, `--quiet|-q`, `--help|-h`), routes `/__dev/health`, `/__dev/stats.json`, `/` -> `/index.html`, trailing-slash `301`, `19` MIME types.
- **`doctor.mjs`**: Environment/architecture/version/IDE/`docs/project-stats.json` health check (Node `>=20`, `27/11` split, `0` cycles, `5` IDE files, directory usage summary).
- **`release-manifest.mjs`**: Deterministic SHA-256 manifest of deployable files (`--out <path>`, `--json`).
- **`stats.mjs`**: Generates/checks `docs/project-stats.json` (`--check` requires exact byte match); imports `constants.js`, `crafting.js`, `enchanting.js`; regex-parses `MOB_SPECS` from `js/entities.js`.
- **`generate_mob_glbs.py`**: Python 3 + Pillow procedural glTF 2.0 binary generator (`main()`, no CLI flags). Builds **15** `.glb` files in `assets/models/`: `pig`, `cow`, `sheep`, `chicken`, `zombie`, `skeleton`, `creeper`, `spider`, `player`, `wolf`, `villager`, `enderman`, `slime`, `fox`, `iron_golem`.

## Invariants

- **Duplicated deploy filters**: `SKIP_DEPLOY` (`10` dirs) and `SKIP_ROOT_FILES` (`18` root files) are duplicated identically across `audit.mjs`, `release-manifest.mjs`, and `stats.mjs` (and mirrored manually in `firebase.json`).
- **Hardcoded stats fields**: `stats.mjs` embeds static literals for `releaseTitle`, `threeVersion`, `simplexNoiseVersion`, `npmDependencies`, `bosses`, `atlasSlotsUsed=206`, `atlasSlotsTotal=256`, `benchmarks` (incl. `heapUsedMB=10.5` and 4 `drawCalls` entries), `parityMatrix` (`12`), `roadmap` (`4`), `cliScripts` (`10`), `slashCommands` (`16`), and `assets.showcase` (`6`) rather than computing all of them live.
- **Static import regex only**: `deps.mjs` and `doctor.mjs` inspect static `import`/`export ... from` specifiers and do not trace dynamic `import()`.
- **Port reservation**: `dev.mjs` rejects ports `45157` and `45158`, enforces `Cache-Control: no-store`, and blocks `..`/absolute path traversal with `403`.
- **No-secret-leak scan caveat**: `audit.mjs` checks `5` secret regexes (`gh*`, `github_pat_`, PEM private key, `GOCSPX-`, `AKIA`) and intentionally allows public Firebase `AIza...` keys.
- **GLB generator drift & UV quirks**: `generate_mob_glbs.py` docstring states 9 models while `main()` writes 15; `build_wolf` collar UV (`x=50..70` on `64x32`) and `build_fox` body UV (`x=24..58` on `48x32`) clip out of canvas bounds; `build_villager` forearm overlaps robe back face; `base64` import unused.

## Side Effects

- Spawns `node --check`, test runners, `tools/deps.mjs`, and `git` (with `GIT_CONFIG_NOSYSTEM=1`).
- `audit.mjs --live` issues outbound HTTPS `HEAD` requests to Firebase Hosting and GitHub Pages.
- `audit.mjs --json-out`, `release-manifest.mjs --out`, `stats.mjs`, and `generate_mob_glbs.py` create parent dirs and overwrite target files on disk.
- `dev.mjs` binds a local TCP HTTP socket until `SIGINT`/`SIGTERM`.

## Verification

- Run: `npm run verify`
