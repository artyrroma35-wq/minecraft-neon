#!/usr/bin/env node
/**
 * Repeatable CPU & geometry benchmark for Minecraft Neon voxel engine.
 * Measures Overworld 49-chunk gen, 25-chunk lighting, 25-chunk greedy meshing,
 * Nether 25-chunk gen & 9-chunk meshing, plus bytes/vertex and greedy reduction.
 */
import { performance } from 'node:perf_hooks';
import { CHUNK_HEIGHT } from '../js/constants.js';
import { World } from '../js/world.js';
import { computeChunkLighting } from '../js/lighting.js';
import { buildChunkMeshData } from '../js/mesher-core.js';

const MARKDOWN = process.argv.includes('--markdown');

const uvCache = new Map();
let nextIdx = 0;
function tileUV(name) {
  let u = uvCache.get(name);
  if (!u) {
    const idx = nextIdx++ & 255;
    const col = idx % 16;
    const row = Math.floor(idx / 16);
    u = {
      u0: col / 16 + 0.0008,
      u1: (col + 1) / 16 - 0.0008,
      v1: 1 - row / 16 - 0.0008,
      v0: 1 - (row + 1) / 16 + 0.0008,
      idx,
    };
    uvCache.set(name, u);
  }
  return u;
}

const w = new World({ seed: 421988, worldType: 'default' });
const t0 = performance.now();
for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) w.ensureChunk(dx, dz);
const genMs = performance.now() - t0;

const lt0 = performance.now();
for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) computeChunkLighting(w, w.getChunk(dx, dz));
const lightMs = performance.now() - lt0;

let opaqueVerts = 0, transVerts = 0, opaqueTris = 0, transTris = 0, totalBytes = 0;
const mt0 = performance.now();
for (let dz = -2; dz <= 2; dz++) {
  for (let dx = -2; dx <= 2; dx++) {
    const m = buildChunkMeshData(w, dx, dz, tileUV, { smoothAO: true });
    opaqueVerts += m.opaque.vertCount;
    transVerts += m.trans.vertCount;
    opaqueTris += m.opaque.idx.length / 3;
    transTris += m.trans.idx.length / 3;
    totalBytes += m.opaque.pos.byteLength + m.opaque.norm.byteLength + m.opaque.uv.byteLength +
      m.opaque.ovTint.byteLength + m.opaque.col.byteLength + m.opaque.light.byteLength +
      m.opaque.lightRgb.byteLength + m.opaque.waterDepth.byteLength + m.opaque.flags.byteLength +
      m.opaque.tileIdx.byteLength;
  }
}
const meshMs = performance.now() - mt0;

// Nether benchmark
const wn = new World({ seed: 421988, dimension: 'nether' });
const nt0 = performance.now();
for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) wn.ensureChunk(dx, dz);
const nGenMs = performance.now() - nt0;

let nTris = 0;
const nmt0 = performance.now();
for (let dz = -1; dz <= 1; dz++) {
  for (let dx = -1; dx <= 1; dx++) {
    const m = buildChunkMeshData(wn, dx, dz, tileUV, { smoothAO: true });
    nTris += (m.opaque.idx.length + m.trans.idx.length) / 3;
  }
}
const nMeshMs = performance.now() - nmt0;

const summary = {
  chunkHeight: CHUNK_HEIGHT,
  overworld_gen49_ms: +genMs.toFixed(1),
  perChunkGen_ms: +(genMs / 49).toFixed(2),
  light25_ms: +lightMs.toFixed(1),
  perChunkLight_ms: +(lightMs / 25).toFixed(2),
  mesh25_ms: +meshMs.toFixed(1),
  perChunkMesh_ms: +(meshMs / 25).toFixed(2),
  opaqueVerts25: opaqueVerts,
  opaqueTris25: opaqueTris,
  transVerts25: transVerts,
  transTris25: transTris,
  bytesPerVertOpaque: opaqueVerts > 0 ? +(totalBytes / opaqueVerts).toFixed(1) : 0,
  baselineOpaqueTris25: 49412,
  opaqueTriReductionPct: +(((49412 - opaqueTris) / 49412) * 100).toFixed(1),
  nether_gen25_ms: +nGenMs.toFixed(1),
  nether_mesh9_ms: +nMeshMs.toFixed(1),
  nether_perChunkMesh_ms: +(nMeshMs / 9).toFixed(2),
  nether_tris9: nTris,
  baselineNetherTris9: 29266,
  netherTriReductionPct: +(((29266 - nTris) / 29266) * 100).toFixed(1),
  heapUsedMB: +(process.memoryUsage().heapUsed / 1048576).toFixed(1),
};
if (MARKDOWN) {
  console.log([
    `### Voxel Engine Benchmark (\`CHUNK_HEIGHT = ${summary.chunkHeight}\`)`,
    '',
    '| Metric | Total | Per Chunk | Notes |',
    '| --- | ---: | ---: | --- |',
    `| Overworld generation (49 chunks) | \`${summary.overworld_gen49_ms} ms\` | \`${summary.perChunkGen_ms} ms\` | 4x4x4 cave mask + column cache |`,
    `| Overworld lighting (25 chunks) | \`${summary.light25_ms} ms\` | \`${summary.perChunkLight_ms} ms\` | Packed Int32 BFS queue |`,
    `| Overworld greedy meshing (25 chunks) | \`${summary.mesh25_ms} ms\` | \`${summary.perChunkMesh_ms} ms\` | \`${summary.opaqueTris25.toLocaleString('en-US')}\` opaque tris, \`${summary.transTris25.toLocaleString('en-US')}\` trans tris |`,
    `| Opaque vertex stride | \`${summary.bytesPerVertOpaque} B/vert\` | — | \`${summary.opaqueVerts25.toLocaleString('en-US')}\` verts (vs \`92 B/vert\` unpacked) |`,
    `| Nether generation (25 chunks) | \`${summary.nether_gen25_ms} ms\` | \`${(summary.nether_gen25_ms / 25).toFixed(2)} ms\` | 5 biomes + structures |`,
    `| Nether greedy meshing (9 chunks) | \`${summary.nether_mesh9_ms} ms\` | \`${summary.nether_perChunkMesh_ms} ms\` | \`${summary.nether_tris9.toLocaleString('en-US')}\` tris (\`${summary.netherTriReductionPct}%\` vs \`${summary.baselineNetherTris9.toLocaleString('en-US')}\` baseline) |`,
    `| Node heap used | \`${summary.heapUsedMB} MB\` | — | Post-benchmark RSS heap |`,
  ].join('\n'));
} else {
  console.log(JSON.stringify(summary, null, 2));
}
