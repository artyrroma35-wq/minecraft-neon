# Stage 7 — Critic Review Report (`feature-spec-standard.md`)

**Targets:** `docs/ARCHITECTURE.md`, `ROADMAP.md`  
**Reviewers:** `egm-design` (7A), `egm-structural` (7B), `egm-style` (7C)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-design` (Stage 7A) | `completed` |
| `egm-structural` (Stage 7B) | `completed` |
| `egm-style` (Stage 7C) | `completed` |

---

## Stage 7A — Design Critic (`egm-design`)

**Verdict: FAIL** (3 Blockers, 7 Majors, 4 Nits)

### Blockers
1. **Unauthenticated RTDB, public `passHash`, weak `sha256Hex` FNV-1a fallback, missing `players <= maxPlayers` — `ARCHITECTURE.md`, `ROADMAP.md:15`, `database.rules.json`, `net.js`, `net-protocol.js`**
   Zero `auth != null` checks; any client can overwrite `mp/public/$code` / `meta` / `members/$peerId` / `state/$peerId`, flood `sig` (`16 KB`) and `relay` (`48 KB`) without `$fromId`/`$msgId` validation, or read `meta.passHash` directly and replay it. `sha256Hex()` uses static `mc-neon:` prefix and falls back to 32-bit FNV-1a (`fnv_...`). Recommend Firebase Anonymous Auth, removing public `passHash`, key/timestamp validation, and `players <= maxPlayers`.
2. **Broken `worldType` contract in multiplayer — `database.rules.json`, `constants.js:WORLD_PRESETS`, `index.html:#mp-host-type`**
   `WORLD_PRESETS` and `#mp-host-type` expose 5 presets (`default`, `amplified`, `islands`, `skyblock`, `superflat`), while `database.rules.json` allows only `'default' | 'superflat'`. Sync rules with `WORLD_PRESETS` and add an automated check in `audit.mjs`.
3. **Missing mandatory `feature-spec-standard.md` sections — `ARCHITECTURE.md`, `ROADMAP.md`**
   Neither doc has `Problem Statement`, `Goals & Non-Goals`, `Alternatives Considered` (mandatory Alternatives Rule), or `Risks & Mitigations`. Document trade-offs for zero-build CDN vs bundler, Three.js WebGL2 vs raw/WebGPU, Firebase RTDB vs TURN/dedicated server, fixed 2 workers vs dynamic/`SharedArrayBuffer`/16³ sections, monolithic IDB vs chunked/OPFS, and procedural `textures.js` vs PNG atlas.

### Majors
4. **Offline PWA overstatement & omitted 3rd CDN dep (`firebasejs/11.1.0`) — `ARCHITECTURE.md`, `sw.js`, `net.js`** (`sw.js` skips cross-origin, zero install precache, zero SRI hashes).
5. **Multiplayer `y < 96` cap vs `CHUNK_HEIGHT = 128` + stale `mesher-core.js` comment (`31104`) — `net-protocol.js:isValidBlockCoord`, `mesher-core.js:VOL_CAP`**.
6. **256-block ID ceiling (`175/255`, 80 left) & god modules block `0.4.0–0.5.0` — `blocks.js`, `mesher-core.js:MASK_K1`, `ROADMAP.md`**.
7. **Unmodeled RTDB relay QPS/cost & unbounded `processedSigIds`/`processedRelayIds` leak — `net.js`, `firebase-config.js`** (12 players × 10 Hz relay = 120 writes/s + 1,320 fanout reads/s per room, zero TURN).
8. **False "verified deterministically" claim & `MOB_SPECS` regex bug (`0` mobs in `project-stats.json`) — `ROADMAP.md:9`, `tools/stats.mjs`, `js/entities.js:7`** (`14` mob GLBs + `player.glb` + `12` procedural).
9. **Monolithic IDB save, silent `localStorage` `QuotaExceededError`, unreliable async `beforeunload` save — `storage.js`, `main.js`**.
10. **Verification & policy blind spots — `audit.mjs` (`500 MB` limit vs `3.46 MB` actual), `firebase.json` `.glb` header vs `sw.js` cache-first, `window.__MC_GAME__` mutators labeled read-only in prod, WebGL2 E2E deferred to `1.0.0`**.

### Nits
11. Worker schema mismatch (`epoch` vs `dimEpoch`, `vol` nesting).
12. Table LOC drift (`storage.js` `118` vs `158`, `main.js` `2888` vs `2922`) and `stats.mjs` `countLines` `+1` trailing-newline inflation.
13. Conflating `16` pure-core Node-safe modules with `11` browser-API `pure-shell` modules.
14. `0.3.0` items lack issue links and concrete viewport/FPS/seed acceptance criteria.

---

## Stage 7B — Structural Validator (`egm-structural`)

**Heading hierarchy:** Valid (no skipped levels), valid Markdown tables (3 in `ARCHITECTURE.md`, 1 in `ROADMAP.md`), valid local links.  
**Standard compliance:** **FAIL** (2 Blockers, 5 Majors, 5 Nits)

1. **[Blocker] Missing mandatory `feature-spec-standard.md` sections** — `ARCHITECTURE.md:1-133` (no Problem Statement, Goals/Non-Goals, Alternatives Considered, Risks & Limits).
2. **[Blocker] Missing mandatory `feature-spec-standard.md` sections & architectural placement** — `ROADMAP.md:1-56`.
3. **[Major] Mermaid graph topology errors** — `ARCHITECTURE.md:7-55`: `DATA` orphan (L24), `ENT` unreachable (L20), inverted `CORE_M -> WRK -> MESH_M` (L47-48), reversed `GEN -> SIM` (L45), `NET -> REM` bypassing `MAIN` (L53), `MAIN <-> IDB` omitting `storage.js`/`localStorage` (L43), `SW -.caches.-> HTML` omitting JS/CSS/media.
4. **[Major] Mermaid omits 11 of 38 modules & blurs 27/11 boundary** — `ARCHITECTURE.md:9-38` (missing `inventory.js`, `audio.js`, `builder.js`, `firebase-config.js`, `hud-icons.js`, `physics.js`, `storage.js`, `worldmap.js`, `projectiles.js`, `textures.js`, `vehicles.js`; pure `ui.js`/`controls.js` grouped with WebGL2; Three.js `remote-players.js` grouped with pure `net.js`).
5. **[Major] Line-count drift across all 38 rows vs `docs/project-stats.json`** — `ARCHITECTURE.md:71-120` (`storage.js` -41, `main.js` -35, other 36 rows uniformly -1 due to `split(/\r?\n/).length`).
6. **[Major] Unverified/conflated count claims citing `npm run stats`** — `ROADMAP.md:9,14,16,20,22`, `ARCHITECTURE.md:113` (`mobSpecCount: 0`, `player.glb` counted as mob, hardcoded `pct`, extra details absent from `project-stats.json`).
7. **[Major] Incomplete persistence, SW eviction, hosting/RTDB headers & `importmap` (`three/addons/`)** — `ARCHITECTURE.md:3,102,129-133`.
8. **[Nit] Mermaid label/prefix/edge asymmetry** — `media-v3` vs `mc-neon-shell-v11`, missing `js/` prefix in `Pure`, unquoted `-.caches.->`.
9. **[Nit] Inconsistent row ordering across the 3 module tables** — `ARCHITECTURE.md:71-120`.
10. **[Nit] Notation/SVG/status drift** — `18×H×18` vs `18×volH×18`; `parity-matrix.svg` is an 8-row snapshot; `Status` repeats `Live` on all 12 rows.
11. **[Nit] Missing blank lines before lists (MD022/MD032)** — `ARCHITECTURE.md:59-61`, `ROADMAP.md:28-50`.
12. **[Nit] Inconsistent link text styling & unlinked `project-stats.json` / `js/*.js` references**.

---

## Stage 7C — Style & Claim Calibration (`egm-style`)

**Summary:** 2 Blockers, 7 Majors, 11 Nits (all calibrated with `DROP | CALIBRATE | RELOCATE`).

| # | Sev | Scope | Action | Rationale |
| --- | --- | --- | --- | --- |
| 1 | Blocker | `ROADMAP.md:9` | `CALIBRATE` | `"verified deterministically"` fails for `MOB_SPECS` (`0`), hardcoded `%`, `bosses: 3`, `atlasSlotsUsed: 206`, and benchmarks. |
| 2 | Blocker | `ROADMAP.md:1,3,11,46` | `CALIBRATE` | `"99% Minecraft Parity"` and `80–95%` scores lack denominator, edition (Java vs Bedrock), version pin, or rubric. |
| 3 | Major | `ARCHITECTURE.md:102,110` | `CALIBRATE` | `storage.js` `118` vs `158` (`159` JSON); `main.js` `2,888` vs `2,922` (`2,923` JSON). |
| 4 | Major | `ARCHITECTURE.md:113`, `ROADMAP.md:22` | `CALIBRATE` | `15 .glb` includes `player.glb` (`14` mob GLBs); `12 procedural` unverified by JSON; `240 -> 1` unsubstantiated (`capacity=256`). |
| 5 | Major | `ARCHITECTURE.md:65` | `CALIBRATE` | `"guarantees ... execute cleanly without DOM or GPU"` overbroad for `11` browser-API `pure-shell` modules. |
| 6 | Major | `ARCHITECTURE.md:125-126` | `CALIBRATE` | Worker request uses `epoch` (not `dimEpoch`) with `cx`/`cz` inside `vol`; `"compact"` filler; `38 B/vert` applies to transparent too. |
| 7 | Major | `ARCHITECTURE.md:131-133` | `CALIBRATE` | Offline launch ignores uncached cross-origin CDNs; eviction omits `mc-neon-shell-*`; omits `localStorage` fallback & save schema proof. |
| 8 | Major | `ROADMAP.md:15` | `CALIBRATE` | `"SHA-256 passwords"` overstates public `passHash`; `Live` conflicts with `worldType` rejecting 3 of 5 presets. |
| 9 | Major | `ROADMAP.md:11,13` | `CALIBRATE` | `"Verified"` -> `"Implemented"`; `"2 greedy Workers"` -> `"up to 2 greedy-meshing Workers"`. |
| 10 | Nit | `ARCHITECTURE.md:47-48` | `CALIBRATE` | Transfer omits `Int8Array`, `Int16Array`, `Uint16Array`; dispatch belongs to `main.js`, not `mesher-core.js`. |
| 11 | Nit | `ARCHITECTURE.md:60` | `CALIBRATE` | `"strictly"` filler; `doctor.mjs` & `audit.mjs` (via `deps.mjs`) also check 27/11 and cycles. |
| 12 | Nit | `ARCHITECTURE.md:73-120` | `CALIBRATE` | Uniform `-1` line delta vs `stats.mjs` `split(/\r?\n/).length`. |
| 13 | Nit | `ARCHITECTURE.md:78,125,127` | `CALIBRATE` | `"Zero-GC"` -> `"reused, preallocated"`; define `"lossless"`; `"zero-copy"` applies only to `postMessage`/attribute attach. |
| 14 | Nit | `ARCHITECTURE.md:94` | `CALIBRATE` | `audit.mjs` does not check audio license provenance; separate `14`-ray probing from `1.3s` IR reverb. |
| 15 | Nit | `ARCHITECTURE.md:79-80` | `DROP` | Remove historical tags `"0.3 pre-release helpers:"` and `"Beta 0.2.5 helpers:"`. |
| 16 | Nit | `ARCHITECTURE.md:132` | `CALIBRATE` | `"silent background refresh"` -> `"unawaited background revalidation"`. |
| 17 | Nit | `ROADMAP.md:3` | `CALIBRATE` | `"long-term"` filler; distinguish `0` npm deps from `3` CDN runtime deps. |
| 18 | Nit | `ROADMAP.md:28,30` | `CALIBRATE` | `0.3.0 (current)` -> `(in progress)`; define portrait viewport width thresholds. |
| 19 | Nit | `ROADMAP.md:38` | `DROP` | `"organic Totem of Undying progression"` -> `"Evoker drop path for Totem of Undying"`. |
| 20 | Nit | `ROADMAP.md:50` | `CALIBRATE` | Simplify noun stack to `"Evaluate a WebGPU rendering/compute meshing backend."`. |

*Verified & kept:* `importmap` pins (`three@0.170.0`, `simplex-noise@4.0.3`), `CLOUD_COUNT=42`, `38 B/vert` stride, `Warden` `maxHp=500`, `.github/workflows/ci.yml`.
