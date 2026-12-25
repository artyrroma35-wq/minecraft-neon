# Stage 8 — Intermediate Zoom Out Synthesis Report

**Verdict: FAIL (current docs & active contracts) — with YAGNI pushback against Stages 5B–7 over-engineering.**  
**Standard:** `zoom-out-standard.md`  
**Targets:** `docs/ARCHITECTURE.md`, `ROADMAP.md`  
**Synthesized from:** [zoom_out_report.md](./zoom_out_report.md), [comprehension_report.md](./comprehension_report.md), [critic_report.md](./critic_report.md)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-zoom-out` (Stage 8) | `completed` |

## Findings

### Blockers
1. **Active cross-layer contract bugs outrank every speculative rewrite** — `database.rules.json:1-122` (zero auth, public `passHash`, missing `players <= maxPlayers`, unvalidated `sig`/`relay` keys, `worldType` allows only `'default' | 'superflat'` vs 5 `WORLD_PRESETS`), `net-protocol.js:269-278` (`y < 96` vs `CHUNK_HEIGHT = 128`), `tools/stats.mjs:204` (`export const MOB_SPECS` regex missing unexported `const MOB_SPECS` in `entities.js:7` -> `mobSpecCount: 0`).
2. **Misapplied `feature-spec-standard.md` mandates bloating reference docs** — Demanding full RFC sections on a 133-line reference and 56-line roadmap adds boilerplate. Add one compact ~10-line Trade-offs & Known Limits table in `ARCHITECTURE.md` only; keep `ROADMAP.md` as milestones + gap lists.
3. **Docs misstate runtime truth on boundaries, offline PWA, deps & dataflow** — 3 CDN deps (`three`, `simplex-noise`, dynamic `firebasejs/11.1.0`), `sw.js:31` bypasses cross-origin CDNs (offline launch caveat), inverted Mermaid (`CORE_M -> WRK -> MESH_M`, reversed `GEN -> SIM`, `NET -> REM`), and conflating `16` pure-core Node-safe modules with `11` browser-API `pure-shell` modules.

### Majors (YAGNI Pushback Against Stages 5B–7)
4. **Drop Cloud Functions / HMAC backend & managed TURN** (5B #3) — violates $0 static-hosting premise. Use free Firebase Anonymous Auth + UID rules + host-verified handshake; document P2P/NAT trust limits.
5. **Defer workerizing worldgen/lighting & `vol` buffer pool recycling** (5B #1) — no real browser frame-drop trace justifies a distributed-state rewrite yet.
6. **Keep `Uint16Array` block ID widening before `0.4.0`; drop palette compression, `TEXTURE_2D_ARRAY`, and WebGPU adapter/TSL prep** (5B #2, #8) — `32 KB -> 64 KB`/chunk is negligible; `16x16 -> 32x16` atlas grid is 2 lines when needed; WebGPU has zero proven bottleneck.
7. **Defer `IndexedDB` v2 multi-store migration & content-hash `release-manifest.mjs` SW pipeline** (5B #4, #6) — fix only real bugs now: surface `QuotaExceededError` in `storage.js:80-86` + `visibilitychange`/`pagehide` saves. Note `.glb` `no-cache` backs SWR cleanly; only `assets/**` `max-age=86400` delays refresh.
8. **Avoid folder moves (`js/core/`, etc.), file renames, 38-node Mermaid, 38 manual LOC rows, and dual `project-stats.json`** (5A #7, 5B #5/#7, 6 #1, 7B #4–5) — keep flat `js/`, remove exact `27/11` count gates, keep a 7-node Mermaid diagram, remove LOC column from `ARCHITECTURE.md`, fix `stats.mjs` in place.
9. **Deduplicate `PURE_CORE_MODULES` and deploy ignore lists** (`firebase.json`, `audit.mjs`, `stats.mjs`, `deps.mjs`).

### Nits
10. Tighten `audit.mjs` deploy limit (`500 MB` -> `25 MB`); fix `mesher-core.js:29` stale `// 31104` comment; skip brittle SRI hashes on `three/addons/`.
11. Remove implementation weeds from `ARCHITECTURE.md` and drop/label subjective `80–95%` parity percentages in `ROADMAP.md`.

## Priority Sequence
- **P0 (Now):** `database.rules.json`, `isValidBlockCoord`, `MOB_SPECS` export + `>0` assert, remove `27/11` exact-count gates, single source of truth for ignore lists & `PURE_CORE_MODULES`, `storage.js` quota warning, deduplicate `isWearingGoldArmor`, tighten `audit.mjs` limit, sync `ARCHITECTURE.md` & `ROADMAP.md` (7-node Mermaid, 3 CDN deps, trade-offs table).
- **P1 (Pre-`0.4.0`):** Decouple `BLOCK`/`ITEM` IDs (`Uint16Array`), bump atlas grid `16x16 -> 32x16` as needed, basic headless Chromium smoke test, `worldType` rules parity check in `audit.mjs`.
- **P2 (Profile-driven):** Worldgen/lighting workers, `IndexedDB` v2, opportunistic god-module splits, CDN caching in `sw.js`.
- **Drop (YAGNI):** WebGPU commitment/adapter, Cloud Functions/TURN, hash-manifest SW pipeline, folder moves, 38-node Mermaid, dual stats JSON, SRI on `three/addons/`.

## Cross-Stage Contradictions Resolved

| Topic | Conflict | Resolution |
| --- | --- | --- |
| Doc depth | 5A #6 (cut weeds) vs 6 (explain `Q_CAP`, LUTs, reverb) | Cut weeds; keep boundary/wire/coord invariants. |
| Module LOC table | 7B #5 (sync 38 rows) vs 5A #5 (stop duplicating) | Remove LOC column; link `docs/project-stats.json`. |
| RFC sections | 7A #3, 7B #1–2 vs Zoom-Out | Compact Trade-offs & Known Limits table in `ARCHITECTURE.md` only. |
| Mermaid size | 6 #1, 7B #4 (38 nodes) vs legibility | 7-node subsystem diagram with accurate edges. |
| WebGPU | 5A #4 (defer) vs 5B #8 (adapter now) | Defer completely. |
| MP security | 5A/7A (Anon Auth) vs 5B #3 (Cloud Functions/TURN) | Anon Auth + UID rules + host handshake ($0 serverless). |
| Stats JSON | 5B #7 (split 2 JSONs) vs in-place | Fix in-place (`export MOB_SPECS`, assert `>0`, honest labels). |
| `.glb` header | 5B #6/7A #10 (conflict) | No-op (`no-cache` backs SWR). |
