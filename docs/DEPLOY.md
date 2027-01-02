# Local Development, Deployment & Release Guide

## 1. Local Development

Requires **Node.js `>= 20.0.0`** (no `npm install` needed).

```bash
# Serve Game (/) and Technical Reference (/docs/)
npm run dev

# Custom port or bind address
node tools/dev.mjs --port 8081 --host 0.0.0.0
```

`tools/dev.mjs` enforces path-traversal protection, handles directory trailing-slash redirects (`/docs` -> `/docs/`), serves `/__dev/health` and `/__dev/stats.json`, sends exact MIME types (including `model/gltf-binary` and `application/manifest+json`), blocks reserved ports `45157`/`45158`, and sets `Cache-Control: no-store`.

## 2. Pre-Deploy Checks

```bash
npm run verify      # doctor + deps + stats:check + audit
npm test            # core (29), multiplayer (9), models (48), textures (9) = 95 tests
npm run bench:md    # Markdown benchmark table for CHUNK_HEIGHT=256
```

When changing app-shell files (`index.html`, `css/style.css`, `js/*.js`, `manifest.webmanifest`) for a release, bump `SHELL_CACHE` in `sw.js` (currently `mc-neon-shell-v35`; `MEDIA_CACHE` is `mc-neon-media-v14`) so returning PWA clients evict older caches.

## 3. Firebase Hosting & RTDB Rules

- **Hosting URL:** `https://minecraft-neon-2026.web.app`
- **Project ID:** `minecraft-neon-2026` (`.firebaserc`)
- **RTDB Rules:** `database.rules.strict-auth.json` (active in `firebase.json` with Firebase Anonymous Auth enabled)
- **Ignore policy:** `firebase.json` excludes `docs/**`, `tests/**`, `tools/**`, `types/**`, `.vscode/**`, `archives-vault/**`, repo markdown/metadata files, and dotfiles.
- **Headers:** `no-cache, must-revalidate` for code/GLB/manifest, `no-cache, no-store, must-revalidate` for `sw.js`, `public, max-age=86400` for audio/images, plus strict CSP and security headers.

```bash
# Deploy static site
npx -y firebase-tools@latest deploy --only hosting --project minecraft-neon-2026 --non-interactive

# Deploy RTDB security rules
npx -y firebase-tools@latest deploy --only database --project minecraft-neon-2026 --non-interactive
```

## 4. GitHub Pages

- **Game Mirror:** `https://artyrroma35-wq.github.io/minecraft-neon/`
- **Technical Reference:** `https://artyrroma35-wq.github.io/minecraft-neon/docs/`
- Deployed via `.github/workflows/pages.yml` on pushes to `main`.

## 5. Live Verification & Release Manifest

```bash
# Verify Firebase Hosting, GitHub Pages, and /docs/ (HTTP 200, MIME types, headers)
npm run audit:live

# Generate deterministic SHA-256 checksums for all deployable files
node tools/release-manifest.mjs --out checksums-1.1.0.sha256

# Export structured JSON audit report
node tools/audit.mjs --json-out audit-report-1.1.0.json
```

## 6. GitHub Actions CI

Continuous verification runs in [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) on pushes and pull requests to `main`:

1. Runs `npm run verify` (`doctor` + `deps` + `stats:check` + `audit`, covering unit tests, JS syntax, local doc links, and secret scanning).
2. Appends `npm run bench:md` (`CHUNK_HEIGHT = 256`) to the job summary.
