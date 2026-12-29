/**
 * Pure Web Worker for off-thread greedy voxel meshing (full chunk & incremental 16x16x16 subchunks).
 * ZERO `three` import — runs cleanly across desktop & Android Chromium Web Workers.
 */
import { buildChunkMeshDataFromVolume, buildSubchunkMeshDataFromVolume } from './mesher-core.js';

let tileUVTable = null;

function collectTransfers(res, transfers) {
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
    const { vol, version, epoch, smoothAO, subY } = msg;
    const isSub = Number.isInteger(subY) && subY >= 0;
    const res = isSub
      ? buildSubchunkMeshDataFromVolume(vol, subY, tileUVTable, { smoothAO })
      : buildChunkMeshDataFromVolume(vol, tileUVTable, { smoothAO });
    const transfers = [];
    collectTransfers(res, transfers);
    self.postMessage(
      {
        type: 'meshed',
        cx: vol.cx,
        cz: vol.cz,
        subY: isSub ? subY : -1,
        version,
        epoch,
        opaque: res.opaque,
        trans: res.trans,
      },
      transfers
    );
  }
};
