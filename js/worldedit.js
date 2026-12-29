/**
 * Pure Creative WorldEdit Engine (ZERO `three` import):
 *  //pos1, //pos2, //set, //replace, //walls, //sphere, //cyl, //copy, //paste, //undo (20-step history).
 */
import { CHUNK_HEIGHT, NAME_TO_ID } from './constants.js';
import { isBlock } from './blocks.js';

const MAX_OPS = 16384;
const MAX_UNDO = 20;

export function resolveBlockName(token) {
  if (token == null) return null;
  const num = Number(token);
  if (Number.isInteger(num) && (num === 0 || isBlock(num))) return num;
  const key = String(token).trim().toLowerCase().replace(/^minecraft:/, '');
  const id = NAME_TO_ID[key];
  if (id === 0 || isBlock(id)) return id;
  return null;
}

export class WorldEditEngine {
  constructor() {
    this.pos1 = null;
    this.pos2 = null;
    this.clipboard = null; // { origin, blocks: [{ dx, dy, dz, id, meta }] }
    this.undoStack = [];
  }

  setPos1(x, y, z) {
    this.pos1 = { x: Math.floor(x), y: Math.floor(y), z: Math.floor(z) };
    return this.pos1;
  }

  setPos2(x, y, z) {
    this.pos2 = { x: Math.floor(x), y: Math.floor(y), z: Math.floor(z) };
    return this.pos2;
  }

  getBounds() {
    if (!this.pos1 || !this.pos2) return null;
    return {
      minX: Math.min(this.pos1.x, this.pos2.x),
      maxX: Math.max(this.pos1.x, this.pos2.x),
      minY: Math.max(1, Math.min(this.pos1.y, this.pos2.y)),
      maxY: Math.min(CHUNK_HEIGHT - 2, Math.max(this.pos1.y, this.pos2.y)),
      minZ: Math.min(this.pos1.z, this.pos2.z),
      maxZ: Math.max(this.pos1.z, this.pos2.z),
    };
  }

  _pushUndo(changes) {
    if (!changes.length) return;
    this.undoStack.push(changes);
    if (this.undoStack.length > MAX_UNDO) this.undoStack.shift();
  }

  set(world, blockId) {
    const b = this.getBounds();
    if (!b) return { ok: false, error: 'Set //pos1 and //pos2 first.' };
    const vol = (b.maxX - b.minX + 1) * (b.maxY - b.minY + 1) * (b.maxZ - b.minZ + 1);
    if (vol > MAX_OPS) return { ok: false, error: `Selection too large (${vol} > ${MAX_OPS}).` };
    const undo = [];
    for (let y = b.minY; y <= b.maxY; y++) {
      for (let z = b.minZ; z <= b.maxZ; z++) {
        for (let x = b.minX; x <= b.maxX; x++) {
          const prev = world.getBlock(x, y, z);
          if (prev !== blockId) {
            undo.push({ x, y, z, prev, prevMeta: world.getMeta(x, y, z) });
            world.setBlock(x, y, z, blockId, true);
          }
        }
      }
    }
    this._pushUndo(undo);
    return { ok: true, changed: undo.length };
  }

  replace(world, fromId, toId) {
    const b = this.getBounds();
    if (!b) return { ok: false, error: 'Set //pos1 and //pos2 first.' };
    const undo = [];
    for (let y = b.minY; y <= b.maxY; y++) {
      for (let z = b.minZ; z <= b.maxZ; z++) {
        for (let x = b.minX; x <= b.maxX; x++) {
          if (undo.length >= MAX_OPS) break;
          const prev = world.getBlock(x, y, z);
          if (prev === fromId && prev !== toId) {
            undo.push({ x, y, z, prev, prevMeta: world.getMeta(x, y, z) });
            world.setBlock(x, y, z, toId, true);
          }
        }
      }
    }
    this._pushUndo(undo);
    return { ok: true, changed: undo.length };
  }

  walls(world, blockId) {
    const b = this.getBounds();
    if (!b) return { ok: false, error: 'Set //pos1 and //pos2 first.' };
    const undo = [];
    for (let y = b.minY; y <= b.maxY; y++) {
      for (let z = b.minZ; z <= b.maxZ; z++) {
        for (let x = b.minX; x <= b.maxX; x++) {
          if (x !== b.minX && x !== b.maxX && z !== b.minZ && z !== b.maxZ) continue;
          if (undo.length >= MAX_OPS) break;
          const prev = world.getBlock(x, y, z);
          if (prev !== blockId) {
            undo.push({ x, y, z, prev, prevMeta: world.getMeta(x, y, z) });
            world.setBlock(x, y, z, blockId, true);
          }
        }
      }
    }
    this._pushUndo(undo);
    return { ok: true, changed: undo.length };
  }

  sphere(world, cx, cy, cz, blockId, radius, hollow = false) {
    const r = Math.max(1, Math.min(16, Math.round(radius)));
    const r2 = r * r;
    const inner2 = Math.max(0, (r - 1) * (r - 1));
    const undo = [];
    const ix = Math.floor(cx), iy = Math.floor(cy), iz = Math.floor(cz);
    for (let dy = -r; dy <= r; dy++) {
      const y = iy + dy;
      if (y < 1 || y >= CHUNK_HEIGHT - 1) continue;
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 > r2 || (hollow && d2 < inner2)) continue;
          const prev = world.getBlock(ix + dx, y, iz + dz);
          if (prev !== blockId) {
            undo.push({ x: ix + dx, y, z: iz + dz, prev, prevMeta: world.getMeta(ix + dx, y, iz + dz) });
            world.setBlock(ix + dx, y, iz + dz, blockId, true);
          }
        }
      }
    }
    this._pushUndo(undo);
    return { ok: true, changed: undo.length };
  }

  cyl(world, cx, cy, cz, blockId, radius, height = 1) {
    const r = Math.max(1, Math.min(16, Math.round(radius)));
    const h = Math.max(1, Math.min(32, Math.round(height)));
    const r2 = r * r;
    const undo = [];
    const ix = Math.floor(cx), iy = Math.floor(cy), iz = Math.floor(cz);
    for (let dy = 0; dy < h; dy++) {
      const y = iy + dy;
      if (y < 1 || y >= CHUNK_HEIGHT - 1) continue;
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dz * dz > r2) continue;
          const prev = world.getBlock(ix + dx, y, iz + dz);
          if (prev !== blockId) {
            undo.push({ x: ix + dx, y, z: iz + dz, prev, prevMeta: world.getMeta(ix + dx, y, iz + dz) });
            world.setBlock(ix + dx, y, iz + dz, blockId, true);
          }
        }
      }
    }
    this._pushUndo(undo);
    return { ok: true, changed: undo.length };
  }

  copy(world, originX, originY, originZ) {
    const b = this.getBounds();
    if (!b) return { ok: false, error: 'Set //pos1 and //pos2 first.' };
    const vol = (b.maxX - b.minX + 1) * (b.maxY - b.minY + 1) * (b.maxZ - b.minZ + 1);
    if (vol > MAX_OPS) return { ok: false, error: `Clipboard limit ${MAX_OPS} exceeded.` };
    const ox = Math.floor(originX), oy = Math.floor(originY), oz = Math.floor(originZ);
    const blocks = [];
    for (let y = b.minY; y <= b.maxY; y++) {
      for (let z = b.minZ; z <= b.maxZ; z++) {
        for (let x = b.minX; x <= b.maxX; x++) {
          blocks.push({ dx: x - ox, dy: y - oy, dz: z - oz, id: world.getBlock(x, y, z), meta: world.getMeta(x, y, z) });
        }
      }
    }
    this.clipboard = { blocks };
    return { ok: true, copied: blocks.length };
  }

  paste(world, targetX, targetY, targetZ) {
    if (!this.clipboard) return { ok: false, error: 'Clipboard is empty. Use //copy first.' };
    const ox = Math.floor(targetX), oy = Math.floor(targetY), oz = Math.floor(targetZ);
    const undo = [];
    for (const entry of this.clipboard.blocks) {
      const x = ox + entry.dx, y = oy + entry.dy, z = oz + entry.dz;
      if (y < 1 || y >= CHUNK_HEIGHT - 1) continue;
      const prev = world.getBlock(x, y, z);
      undo.push({ x, y, z, prev, prevMeta: world.getMeta(x, y, z) });
      world.setBlockWithMeta(x, y, z, entry.id, entry.meta, true);
    }
    this._pushUndo(undo);
    return { ok: true, pasted: undo.length };
  }

  undo(world) {
    const last = this.undoStack.pop();
    if (!last) return { ok: false, error: 'Nothing to undo.' };
    for (let i = last.length - 1; i >= 0; i--) {
      const c = last[i];
      world.setBlockWithMeta(c.x, c.y, c.z, c.prev, c.prevMeta || 0, true);
    }
    return { ok: true, restored: last.length };
  }
}
