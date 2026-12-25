import { BLOCK, CHUNK_HEIGHT, DIMENSION } from './constants.js';
import { World } from './world.js';

export function validateAndLightNetherPortal(world, x, y, z) {
  // Check both X-axis (XY plane) and Z-axis (ZY plane)
  for (const axis of ['x', 'z']) {
    const dx = axis === 'x' ? 1 : 0;
    const dz = axis === 'z' ? 1 : 0;
    // Try expanding horizontally and vertically from (x, y, z)
    let minH = 0, maxH = 0;
    while (minH > -8 && world.getBlock(x + dx * (minH - 1), y, z + dz * (minH - 1)) === BLOCK.AIR) minH--;
    while (maxH < 8 && world.getBlock(x + dx * (maxH + 1), y, z + dz * (maxH + 1)) === BLOCK.AIR) maxH++;
    let minY = y, maxY = y;
    while (minY > 1 && world.getBlock(x, minY - 1, z) === BLOCK.AIR && y - minY < 10) minY--;
    while (maxY < CHUNK_HEIGHT - 2 && world.getBlock(x, maxY + 1, z) === BLOCK.AIR && maxY - y < 10) maxY++;

    const innerW = maxH - minH + 1;
    const innerH = maxY - minY + 1;
    if (innerW < 2 || innerW > 8 || innerH < 3 || innerH > 10) continue;

    let valid = true;
    for (let h = minH; h <= maxH && valid; h++) {
      if (world.getBlock(x + dx * h, minY - 1, z + dz * h) !== BLOCK.OBSIDIAN) valid = false;
      if (world.getBlock(x + dx * h, maxY + 1, z + dz * h) !== BLOCK.OBSIDIAN) valid = false;
    }
    for (let vy = minY; vy <= maxY && valid; vy++) {
      if (world.getBlock(x + dx * (minH - 1), vy, z + dz * (minH - 1)) !== BLOCK.OBSIDIAN) valid = false;
      if (world.getBlock(x + dx * (maxH + 1), vy, z + dz * (maxH + 1)) !== BLOCK.OBSIDIAN) valid = false;
    }
    if (!valid) continue;

    const filled = [];
    const meta = axis === 'z' ? 1 : 0;
    for (let vy = minY; vy <= maxY; vy++) {
      for (let h = minH; h <= maxH; h++) {
        const px = x + dx * h;
        const pz = z + dz * h;
        world.setBlockWithMeta(px, vy, pz, BLOCK.NETHER_PORTAL, meta, true);
        filled.push({ x: px, y: vy, z: pz });
      }
    }
    return { ok: true, blocks: filled, axis };
  }
  return { ok: false, blocks: [] };
}

export function checkAndActivateEndPortal(world, x, y, z) {
  // Scan nearby 3x3 centers around (x, y, z)
  for (let cz = z - 3; cz <= z + 3; cz++) {
    for (let cx = x - 3; cx <= x + 3; cx++) {
      const ring = [
        [cx - 1, cz - 2], [cx, cz - 2], [cx + 1, cz - 2],
        [cx - 1, cz + 2], [cx, cz + 2], [cx + 1, cz + 2],
        [cx - 2, cz - 1], [cx - 2, cz], [cx - 2, cz + 1],
        [cx + 2, cz - 1], [cx + 2, cz], [cx + 2, cz + 1],
      ];
      if (!ring.every(([rx, rz]) => world.getBlock(rx, y, rz) === BLOCK.END_PORTAL_FRAME_EYE)) continue;
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          world.setBlockWithMeta(cx + dx, y, cz + dz, BLOCK.END_PORTAL, 0, true);
        }
      }
      return true;
    }
  }
  return false;
}

export function buildReturnNetherPortal(world, tx, ty, tz) {
  const bx = Math.floor(tx);
  const maxY = world.dimension === DIMENSION.NETHER ? 78 : CHUNK_HEIGHT - 12;
  const by = Math.max(26, Math.min(maxY, Math.floor(ty)));
  const bz = Math.floor(tz);
  // Ensure center chunks exist before carving safe platform
  const pcx = Math.floor(bx / 16);
  const pcz = Math.floor(bz / 16);
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) world.ensureChunk(pcx + dx, pcz + dz);
  }
  const canOverwrite = (x, y, z) => {
    const b = world.getBlock(x, y, z);
    return b !== BLOCK.BEDROCK && b !== BLOCK.CHEST && b !== BLOCK.SHULKER_BOX && b !== BLOCK.FURNACE && b !== BLOCK.BEACON;
  };
  // Safe 5x5 floor & headroom
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (canOverwrite(bx + dx, by - 1, bz + dz)) {
        world.setBlockWithMeta(bx + dx, by - 1, bz + dz, BLOCK.OBSIDIAN, 0, true, true);
      }
      for (let dy = 0; dy <= 4; dy++) {
        if (canOverwrite(bx + dx, by + dy, bz + dz)) {
          world.setBlockWithMeta(bx + dx, by + dy, bz + dz, BLOCK.AIR, 0, true, true);
        }
      }
    }
  }
  // 4x5 Obsidian frame along X
  for (let dy = 0; dy < 5; dy++) {
    for (let dx = -1; dx <= 2; dx++) {
      const edge = dx === -1 || dx === 2 || dy === 0 || dy === 4;
      if (canOverwrite(bx + dx, by + dy - 1, bz)) {
        world.setBlockWithMeta(bx + dx, by + dy - 1, bz, edge ? BLOCK.OBSIDIAN : BLOCK.NETHER_PORTAL, 0, true, true);
      }
    }
  }
  return { x: bx + 0.5, y: by + 0.1, z: bz + 1.5 };
}

export class DimensionManager {
  constructor({ seed = 1337, worldType = 'default', createNoise2D = null, createNoise3D = null } = {}) {
    this.seed = seed;
    this.worldType = worldType;
    this.createNoise2D = createNoise2D;
    this.createNoise3D = createNoise3D;
    this.current = DIMENSION.OVERWORLD;
    this.worlds = {
      [DIMENSION.OVERWORLD]: new World({
        seed,
        worldType,
        dimension: DIMENSION.OVERWORLD,
        createNoise2D,
        createNoise3D,
      }),
    };
  }

  get activeWorld() {
    return this.getWorld(this.current);
  }

  getWorld(dim) {
    if (!this.worlds[dim]) {
      this.worlds[dim] = new World({
        seed: this.seed,
        worldType: dim === DIMENSION.OVERWORLD ? this.worldType : 'default',
        dimension: dim,
        createNoise2D: this.createNoise2D,
        createNoise3D: this.createNoise3D,
      });
    }
    return this.worlds[dim];
  }

  switchTo(dim) {
    const target = dim === DIMENSION.NETHER || dim === DIMENSION.END ? dim : DIMENSION.OVERWORLD;
    this.current = target;
    return this.getWorld(target);
  }

  exportAll() {
    const out = { current: this.current, dimensions: {} };
    for (const [k, w] of Object.entries(this.worlds)) {
      out.dimensions[k] = w.exportDeltas();
    }
    return out;
  }

  importAll(data, merge = false) {
    if (!data) return;
    if (data.dimensions) {
      for (const [k, d] of Object.entries(data.dimensions)) {
        this.getWorld(k).importDeltas(d, merge);
      }
      if (data.current) this.current = data.current;
    } else {
      // Backwards compatibility with v3 single-world saves
      this.getWorld(DIMENSION.OVERWORLD).importDeltas(data, merge);
    }
  }
}
