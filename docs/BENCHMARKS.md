# Engine Benchmarks & Optimization Notes

All measurements are reproducible with zero external dependencies using Node.js:

```bash
npm run bench      # raw JSON summary
npm run bench:md   # GitHub-Flavored Markdown table
```

Benchmark script: [`tools/bench.mjs`](../tools/bench.mjs) (seed `421988`, `worldType: 'default'`, `smoothAO: true`).

## Fresh 0.3 pre-release Measurements (`CHUNK_HEIGHT = 128`)

Measured on Android ARM64 (`Node.js v26.15.1`, commit `ce5120d`):

### Voxel Engine Benchmark (`CHUNK_HEIGHT = 128`) — JSON Run

| Metric | Total | Per Chunk | Notes |
| --- | ---: | ---: | --- |
| Overworld generation (49 chunks) | `204.2 ms` | `4.17 ms` | 4×4×4 cave mask + 16,384-slot column cache |
| Overworld lighting (25 chunks) | `19.4 ms` | `0.78 ms` | Packed 1-`Int32` BFS queue (`Q_CAP = 98304`) |
| Overworld greedy meshing (25 chunks) | `256.4 ms` | `10.26 ms` | `57,658` opaque tris, `30,192` trans tris |
| Opaque vertex stride | `38 B/vert` | — | `115,316` verts (down from `92 B/vert` unpacked) |
| Nether generation (25 chunks) | `92.5 ms` | `3.70 ms` | 5 biomes + structures |
| Nether greedy meshing (9 chunks) | `51.4 ms` | `5.71 ms` | `14,488` tris (`50.5%` reduction vs `29,266` baseline) |
| Node heap used | `10.5 MB` | — | Post-benchmark heap |

### Mobile CPU Variance (`--markdown` Run, Same Session)

| Metric | Total | Per Chunk |
| --- | ---: | ---: |
| Overworld generation (49 chunks) | `201.4 ms` | `4.11 ms` |
| Overworld lighting (25 chunks) | `10.1 ms` | `0.40 ms` |
| Overworld greedy meshing (25 chunks) | `459.2 ms` | `18.37 ms` |
| Nether generation (25 chunks) | `100.9 ms` | `4.04 ms` |
| Nether greedy meshing (9 chunks) | `71.7 ms` | `7.97 ms` |
| Node heap used | `9.5 MB` | — |

> **Note on `opaqueTriReductionPct: -16.7%`:** `tools/bench.mjs` still retains the historical `baselineOpaqueTris25: 49412` constant from the pre-0.3 pre-release `CHUNK_HEIGHT = 96` world. Expanding vertical world height by `+33%` (to `128` blocks) adds deep Deepslate caverns, lush/dripstone strata, and Deep Dark pockets while keeping opaque triangle count at `~57,658` (`+16.7%` over the old 96-tall baseline, instead of scaling linearly). The Nether ceiling stayed at `y = 87`, where greedy meshing delivers a direct **`50.5%`** triangle reduction (`29,266 -> 14,488`).

## Key Optimization Techniques

- **4×4×4 Trilinear Cave Mask (`js/noise.js`):** Evaluates expensive 3D cave noise on a coarse lattice (`fillChunkCaveMask()`) instead of every voxel, keeping Overworld generation near `~4 ms/chunk` even at `CHUNK_HEIGHT = 128`.
- **16,384-Slot Column Noise Cache (`js/noise.js`):** Open-addressed hash cache prevents redundant 2D biome/height evaluations across adjacent voxels and chunk borders.
- **Zero-GC Padded Meshing & Greedy Merging (`js/mesher-core.js`):** Reuses module-level `18×H×18` typed-array scratch volumes, precomputed 3×3 blended biome LUTs, and hoisted AO scratch buffers; expands uniform-AO/uniform-light static opaque faces into 2D greedy quads.
- **Compact `38 B/vert` Layout & Transferable Workers (`js/mesh-worker.js`, `js/mesher.js`):** Offloads meshing to up to 2 Web Workers with zero-copy `ArrayBuffer` transfers and epoch/version stale-result cancellation.
- **Packed 1-`Int32` BFS Lighting (`js/lighting.js`):** Encodes `(x, y, z)` coordinates directly into a typed queue with `maxNonAirY` skylight skipping.
- **`InstancedMesh` Consolidation (`js/sky.js`, `js/entities.js`):** Clouds draw in `1` call (down from `42`) and particles draw in `1` call (down from `240`) with zero per-frame material allocations.
- **Waterlogged Face Culling (`js/blocks.js`, `js/mesher-core.js`):** `WATERLOGGED_LUT` eliminates submerged air-pocket faces around Kelp, Seagrass, and Coral Fans.
- **Dirty-Checked HUD (`js/ui.js`):** Hotbar, offhand, stats, compass, WAILA, and multiplayer badge only mutate DOM when their state hash changes.
