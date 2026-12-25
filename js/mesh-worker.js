/**
 * Pure Web Worker for off-thread greedy voxel meshing.
 * ZERO `three` import — runs cleanly across desktop & Android Chromium Web Workers.
 */
import { buildChunkMeshDataFromVolume } from './mesher-core.js';

let tileUVTable = null;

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
    const { vol, version, epoch, smoothAO } = msg;
    const res = buildChunkMeshDataFromVolume(vol, tileUVTable, { smoothAO });
    const transfers = [];
    const pushBufs = (b) => {
      if (!b) return;
      transfers.push(
        b.pos.buffer,
        b.norm.buffer,
        b.uv.buffer,
        b.ovTint.buffer,
        b.col.buffer,
        b.light.buffer,
        b.lightRgb.buffer,
        b.waterDepth.buffer,
        b.flags.buffer,
        b.tileIdx.buffer,
        b.idx.buffer
      );
    };
    pushBufs(res.opaque);
    pushBufs(res.trans);
    self.postMessage(
      { type: 'meshed', cx: vol.cx, cz: vol.cz, version, epoch, opaque: res.opaque, trans: res.trans },
      transfers
    );
  }
};
