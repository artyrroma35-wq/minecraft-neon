import { CHUNK_HEIGHT } from './constants.js';

const MAX_UNDO = 20;
const MAX_BLOCKS_PER_OP = 4096;

export class BuilderTools {
  constructor() {
    this.undoStack = [];
  }

  _recordAndSet(world, ops) {
    const history = [];
    for (const [x, y, z, id] of ops) {
      if (y < 1 || y >= CHUNK_HEIGHT) continue;
      const prev = world.getBlock(x, y, z);
      const prevMeta = world.getMeta(x, y, z);
      if (prev === id) continue;
      history.push([x, y, z, prev, prevMeta]);
      world.setBlock(x, y, z, id, true);
    }
    if (history.length > 0) {
      this.undoStack.push(history);
      if (this.undoStack.length > MAX_UNDO) this.undoStack.shift();
    }
    return history.length;
  }

  fillBox(world, x1, y1, z1, x2, y2, z2, blockId) {
    const minX = Math.floor(Math.min(x1, x2));
    const maxX = Math.floor(Math.max(x1, x2));
    const minY = Math.max(1, Math.floor(Math.min(y1, y2)));
    const maxY = Math.min(CHUNK_HEIGHT - 1, Math.floor(Math.max(y1, y2)));
    const minZ = Math.floor(Math.min(z1, z2));
    const maxZ = Math.floor(Math.max(z1, z2));

    const vol = (maxX - minX + 1) * (maxY - minY + 1) * (maxZ - minZ + 1);
    if (vol > MAX_BLOCKS_PER_OP) {
      return { ok: false, error: `Area too large (${vol} > ${MAX_BLOCKS_PER_OP} blocks).` };
    }
    const ops = [];
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          ops.push([x, y, z, blockId]);
        }
      }
    }
    return { ok: true, count: this._recordAndSet(world, ops) };
  }

  fillSphere(world, cx, cy, cz, radius, blockId) {
    const r = Math.max(1, Math.min(9, Math.round(radius)));
    const ops = [];
    const r2 = r * r;
    const x0 = Math.floor(cx);
    const y0 = Math.floor(cy);
    const z0 = Math.floor(cz);
    for (let dy = -r; dy <= r; dy++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy + dz * dz <= r2) {
            ops.push([x0 + dx, y0 + dy, z0 + dz, blockId]);
          }
        }
      }
    }
    return { ok: true, count: this._recordAndSet(world, ops) };
  }

  fillPyramid(world, cx, cy, cz, radius, blockId) {
    const r = Math.max(1, Math.min(12, Math.round(radius)));
    const ops = [];
    const x0 = Math.floor(cx);
    const y0 = Math.floor(cy);
    const z0 = Math.floor(cz);
    for (let h = 0; h <= r; h++) {
      const span = r - h;
      for (let dz = -span; dz <= span; dz++) {
        for (let dx = -span; dx <= span; dx++) {
          ops.push([x0 + dx, y0 + h, z0 + dz, blockId]);
        }
      }
    }
    return { ok: true, count: this._recordAndSet(world, ops) };
  }

  undo(world) {
    const last = this.undoStack.pop();
    if (!last) return { ok: false, count: 0 };
    for (let i = last.length - 1; i >= 0; i--) {
      const [x, y, z, prev, prevMeta = 0] = last[i];
      world.setBlockWithMeta(x, y, z, prev, prevMeta, true);
    }
    return { ok: true, count: last.length };
  }
}
