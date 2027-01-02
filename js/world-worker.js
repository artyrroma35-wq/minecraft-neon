/**
 * Pure Web Worker for off-thread Worldgen + RGB Lighting (ZERO `three` import).
 * Generates chunks in background threads using bit-exact simplex-noise parity with main thread
 * and transfers Uint16Array/Uint8Array zero-copy.
 */
import { CHUNK_SIZE, DIMENSION } from './constants.js';
import { World } from './world.js';

const SIMPLEX_CDN = 'https://cdn.jsdelivr.net/npm/simplex-noise@4.0.3/+esm';
let noiseModPromise = null;
function loadNoiseFns() {
  if (!noiseModPromise) {
    noiseModPromise = import(SIMPLEX_CDN)
      .then((m) => ({ createNoise2D: m.createNoise2D, createNoise3D: m.createNoise3D }))
      .catch(() => ({ createNoise2D: null, createNoise3D: null }));
  }
  return noiseModPromise;
}

let workerWorld = null;
let currentKey = '';
let initSeq = 0;
let pendingQueue = [];
let initializing = false;

function handleGen(msg) {
  if (!workerWorld) return;
  const t0 = performance.now();
  const { cx, cz, epoch } = msg;
  const chunk = workerWorld.generateChunk(cx, cz);
  workerWorld.computeChunkLighting(chunk);
  const genMs = performance.now() - t0;

  // Transfer chunk buffers directly zero-copy (worker immediately evicts chunk from its local map)
  const blocks = chunk.blocks;
  const meta = chunk.meta;
  const power = chunk.power;
  const light = chunk.light;
  const lightRGB = chunk.lightRGB;
  const biomeIdx = chunk.biomeIdx;
  const structureSpawns = chunk.structureSpawns ? chunk.structureSpawns.slice() : [];
  const maxNonAirY = chunk.maxNonAirY;

  // Collect any chests/spawners created inside this chunk during worldgen
  const chests = [];
  const wx0 = cx * CHUNK_SIZE;
  const wz0 = cz * CHUNK_SIZE;
  for (const [k, slots] of workerWorld.chests.entries()) {
    const parts = k.split(',');
    const x = Number(parts[0]), z = Number(parts[2]);
    if (x >= wx0 && x < wx0 + CHUNK_SIZE && z >= wz0 && z < wz0 + CHUNK_SIZE) {
      chests.push([k, slots]);
    }
  }
  // Evict chunk from worker memory to avoid unbounded worker heap growth
  workerWorld.chunks.delete(`${cx},${cz}`);
  workerWorld.chunkGrid.clear();
  workerWorld._chunkList.length = 0;

  self.postMessage(
    {
      type: 'generated',
      cx,
      cz,
      epoch,
      genMs,
      maxNonAirY,
      blocks,
      meta,
      power,
      light,
      lightRGB,
      biomeIdx,
      structureSpawns,
      chests,
    },
    [
      blocks.buffer,
      meta.buffer,
      power.buffer,
      light.buffer,
      lightRGB.buffer,
      biomeIdx.buffer,
    ]
  );
}

self.onmessage = async (ev) => {
  const msg = ev.data;
  if (!msg) return;

  if (msg.type === 'init') {
    const { seed, worldType, dimension } = msg;
    const key = `${seed}|${worldType}|${dimension}`;
    const mySeq = ++initSeq;
    pendingQueue = [];
    if (key !== currentKey || !workerWorld) {
      initializing = true;
      const { createNoise2D, createNoise3D } = await loadNoiseFns();
      if (mySeq !== initSeq) return;
      workerWorld = new World({
        seed,
        worldType: worldType || 'default',
        dimension: dimension || DIMENSION.OVERWORLD,
        createNoise2D,
        createNoise3D,
      });
      currentKey = key;
      initializing = false;
    }
    self.postMessage({ type: 'ready' });
    const queued = pendingQueue;
    pendingQueue = [];
    for (const qm of queued) handleGen(qm);
    return;
  }

  if (msg.type === 'gen') {
    if (initializing) {
      pendingQueue.push(msg);
      return;
    }
    handleGen(msg);
  }
};
