# Engine Benchmarks & Optimization Notes

All measurements are reproducible with zero external dependencies using Node.js:

```bash
npm run bench      # raw JSON summary
npm run bench:md   # GitHub-Flavored Markdown table
```

Benchmark script: [`tools/bench.mjs`](../tools/bench.mjs) (seed `421988`, `worldType: 'default'`, `smoothAO: true`).

## `v1.1.0` Measurements (`CHUNK_HEIGHT = 256`)

Measured on Android ARM64 (`Node.js v26.15.1`):

| Metric | Total | Per Chunk | Notes |
| --- | ---: | ---: | --- |
| Overworld generation (49 chunks) | `445.7 ms` | `9.10 ms` | `4×4×4` cave mask + 16,384-slot column cache |
| Overworld lighting (25 chunks) | `29.8 ms` | `1.19 ms` | Packed 1-`Int32` BFS queue (`Q_CAP = 65536`) |
| Overworld full-chunk greedy meshing (25 chunks) | `762.5 ms` | `30.50 ms` | `94,612` opaque tris, `33,390` trans tris |
| Incremental `16×16×16` subchunk remesh | — | `3.54 ms` | 16-bit `dirtySubchunks` vertical slice |
| Opaque vertex stride | `38 B/vert` | — | `189,224` verts (down from `92 B/vert` unpacked) |
| Nether generation (25 chunks) | `206.9 ms` | `8.28 ms` | 5 biomes + structures |
| Nether greedy meshing (9 chunks) | `34.5 ms` | `3.84 ms` | `14,488` tris (`50.5%` reduction vs `29,266` baseline) |
| Node heap used | `9.0 MB` | — | Post-benchmark RSS heap |

## Key Optimization Techniques

- **`16×16×16` Subchunk Dirty Mask (`js/world.js`, `js/mesher-core.js`):** Block edits remesh only affected vertical subchunks (`~3.54 ms`) instead of full `H=256` columns (`~30.5 ms`).
- **4×4×4 Trilinear Cave Mask (`js/noise.js`):** Evaluates 3D cave noise on a coarse lattice (`fillChunkCaveMask()`) instead of every voxel.
- **16,384-Slot Column Noise Cache (`js/noise.js`):** Open-addressed hash cache avoids redundant 2D biome/height evaluations across adjacent voxels and chunk borders.
- **Zero-GC Padded Meshing & Greedy Merging (`js/mesher-core.js`):** Reuses module-level `Uint16Array` `18×256×18` scratch volumes, precomputed 3×3 blended biome LUTs, and hoisted AO scratch buffers; expands uniform-AO/uniform-light opaque faces into 2D greedy quads.
- **Compact `38 B/vert` Layout & Transferable Workers (`js/world-worker.js`, `js/mesh-worker.js`, `js/mesher.js`):** Offloads worldgen (up to 4 threads) and meshing (up to 4 threads) with zero-copy `ArrayBuffer` transfers and epoch/version stale-result cancellation.
- **Packed 1-`Int32` BFS Lighting (`js/lighting.js`):** Encodes `(x, y, z)` coordinates directly into a typed queue with `maxNonAirY` skylight skipping.
- **`InstancedMesh` Consolidation (`js/sky.js`, `js/entities.js`):** Clouds draw in `1` call (down from `42`) and particles draw in `1` call (down from `240`) with zero per-frame material allocations.
- **Waterlogged Face Culling (`js/blocks.js`, `js/mesher-core.js`):** `WATERLOGGED_LUT` eliminates submerged air-pocket faces around Kelp, Seagrass, and Coral Fans.
- **Dirty-Checked HUD (`js/ui.js`):** Hotbar, offhand, stats, compass, WAILA, and multiplayer badge only mutate DOM when their state hash changes.
