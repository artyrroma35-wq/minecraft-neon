# Local Development, Deployment & Release Guide

## 1. Local Development

Requires **Node.js `>= 20.0.0`** (zero `npm install` packages required).

```bash
# Start zero-dependency static server: Game (/) & Project Hub (/docs/)
npm run dev

# Custom port or bind address
node tools/dev.mjs --port 8081 --host 0.0.0.0
```

`tools/dev.mjs` enforces path-traversal protection, handles directory trailing-slash redirects (`/docs` -> `/docs/`), serves `/__dev/health` and `/__dev/stats.json`, sends exact MIME types (including `model/gltf-binary` and `application/manifest+json`), blocks reserved ports `45157`/`45158`, and sets `Cache-Control: no-store`.

## 2. Pre-Deploy Checks

```bash
npm run verify      # runs doctor + deps + stats:check + audit
npm test            # runs core (22), multiplayer (8), and models (15) suites
npm run bench:md    # generates a Markdown benchmark table for CHUNK_HEIGHT=128
```

When changing app-shell assets (`index.html`, `css/style.css`, `js/*.js`, `manifest.webmanifest`) for a player-facing release, **bump `SHELL_CACHE`** in `sw.js` (currently `mc-neon-shell-v10`; `MEDIA_CACHE` is `mc-neon-media-v3`) so returning PWA clients evict the previous cache.

## 3. Firebase Hosting & RTDB Rules

- **Hosting URL:** `https://minecraft-neon-2026.web.app`
- **Project ID:** `minecraft-neon-2026` (`.firebaserc`)
- **Ignore policy:** `firebase.json` excludes `docs/**`, `tests/**`, `tools/**`, `types/**`, `.vscode/**`, `archives-vault/**`, `package.json`, `jsconfig.json`, `minecraft-neon.code-workspace`, `ROADMAP.md`, `README.ru.md`, `CITATION.cff`, `LICENSE`, `CHANGELOG.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `.editorconfig`, `.gitattributes`, `.github/**`, and dotfiles.
- **Headers:** `no-cache, must-revalidate` for code/GLB/manifest, `no-cache, no-store, must-revalidate` for `sw.js`, `public, max-age=86400` for audio/images.

```bash
# Deploy static site only
npx -y firebase-tools@latest deploy --only hosting --project minecraft-neon-2026 --non-interactive

# Deploy RTDB security rules only (when database.rules.json changes)
npx -y firebase-tools@latest deploy --only database --project minecraft-neon-2026 --non-interactive
```

## 4. GitHub Pages Mirror

- **Mirror URL:** `https://artyrroma35-wq.github.io/minecraft-neon/`
- Served via GitHub Pages legacy build directly from branch `main` root (`/`).
- Every push to `main` triggers the built-in `pages-build-deployment` workflow. HTML responses are cached by Pages for `max-age=600`.

## 5. Live Verification & Release Manifest

```bash
# Verify both Firebase Hosting and GitHub Pages (HTTP 200, MIME types, cache headers)
npm run audit:live

# Generate deterministic SHA-256 checksums for all deployable files
node tools/release-manifest.mjs --out checksums-0.3-pre-release.sha256

# Export structured JSON audit report
node tools/audit.mjs --json-out audit-report-0.3-pre-release.json
```

## 6. GitHub Actions CI

Continuous verification is active in [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) on every push and pull request to `main` (Node.js `22`, `permissions: contents: read`):

1. Runs `npm run verify` (`doctor` + `deps` + `stats:check` + `audit`, including all unit tests, syntax checks, link checks, and secret scanning).
2. Appends `npm run bench:md` (`CHUNK_HEIGHT = 128`) to the GitHub Actions job summary.
