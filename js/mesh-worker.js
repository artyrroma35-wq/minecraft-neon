/**
 * Pure Web Worker for off-thread greedy voxel meshing (full chunk & incremental 16x16x16 subchunks).
 * ZERO `three` import — runs cleanly across desktop & Android Chromium Web Workers.
 * Packs GPU-ready Float32 vertex buffers + bounding sphere off-thread so main-thread upload is zero-loop.
 */
import { buildChunkMeshDataFromVolume, buildSubchunkMeshDataFromVolume, packAccForGPU } from './mesher-core.js';

let tileUVTable = null;

function collectTransfers(packed, transfers) {
  if (!packed) return;
  transfers.push(
    packed.pos.buffer,
    packed.normF.buffer,
    packed.uv.buffer,
    packed.ovF.buffer,
    packed.colF.buffer,
    packed.lrgbF.buffer,
    packed.metaF.buffer,
    packed.tileF.buffer,
    packed.idx.buffer
  );
}

self.onmessage = (ev) => {
  const msg = ev.data;
  if (!msg) return;

  if (msg.type === 'init') {
    tileUVTable = msg.tileUVTable;
    self.postMessage({ type: 'ready' });
    return;
  }

  if (msg.type === 'mesh') {
    if (!tileUVTable) return;
    const t0 = performance.now();
    const { vol, version, epoch, smoothAO, subY } = msg;
    const isSub = Number.isInteger(subY) && subY >= 0;
    const yStart = vol.yStart || 0;
    const res = isSub
      ? buildSubchunkMeshDataFromVolume(vol, subY, tileUVTable, { smoothAO })
      : buildChunkMeshDataFromVolume(vol, tileUVTable, { smoothAO, yStart });
    const opaque = packAccForGPU(res.opaque);
    const trans = packAccForGPU(res.trans);
    const transfers = [];
    collectTransfers(opaque, transfers);
    collectTransfers(trans, transfers);
    self.postMessage(
      {
        type: 'meshed',
        cx: vol.cx,
        cz: vol.cz,
        subY: isSub ? subY : -1,
        yStart,
        version,
        epoch,
        meshMs: performance.now() - t0,
        opaque,
        trans,
      },
      transfers
    );
  }
};
