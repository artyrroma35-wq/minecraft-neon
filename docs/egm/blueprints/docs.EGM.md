# Project Hub (`docs/hub.js`)

## Overview

Interactive browser-based developer hub served from `docs/index.html` (excluded from Firebase Hosting game deploys, published on GitHub Pages at `/docs/`). Renders architecture explorer, parity roadmap, benchmarks, asset showcase lightbox, and searchable CLI/slash-command sheets from `docs/project-stats.json`.

## Interface

- **State & helpers**: `TAB_IDS` (`['architecture', 'roadmap', 'benchmarks', 'showcase', 'commands']`), `el`, `showToast`, `formatKB`, `prettyAssetName`, `layerBadge`.
- **Initializers**: `initTheme` (`#theme-toggle`, `localStorage['mc-hub-theme']`, `meta[name='theme-color']`), `initTabs` (`?tab=<id>`, `ArrowLeft`/`ArrowRight`), `initControls` (filters, sort, `/` search shortcut, lightbox keys/backdrop), `loadStats` (`fetch('./project-stats.json', { cache: 'no-cache' })`).
- **Renderers**: `renderKPIs`, `renderInspector`, `selectModuleByName`, `renderModulesTable`, `renderRoadmap`, `renderBenchmarks`, `openLightbox`, `renderShowcase`, `copyText`, `renderCommands`.

## Invariants

- Unknown `?tab=` values fall back to `'architecture'`.
- Default selected module on load is `'mesher-core.js'`.
- Parity progress styling thresholds: `>=90` default, `>=85` `'mid'`, `<85` `'gap'`.
- Global `/` shortcut is ignored inside `input`/`textarea` or while `#lightbox` is open.
- Slash command copy button copies only the command verb (`s.cmd.split(' ')[0]`), whereas CLI copy copies the full command string.

## Side Effects

- Executes `initTheme()`, `initTabs()`, `initControls()`, and `loadStats()` immediately on script evaluation.
- Fetches `./project-stats.json` and lazy-loads `<img>` assets from `./media/` and `../assets/gallery/`.
- Mutates DOM (`innerHTML`/`textContent`/native `<dialog>.showModal()`), `document.documentElement[data-theme]`, `window.history.replaceState`, `localStorage['mc-hub-theme']`, clipboard (`navigator.clipboard.writeText` with `execCommand('copy')` fallback), and a `1800ms` toast timer.

## Verification

- Run: `npm run audit`
