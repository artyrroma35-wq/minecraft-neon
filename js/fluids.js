import { BLOCK, CHUNK_HEIGHT, DIMENSION } from './constants.js';
import { isSolid, WATERLOGGED_LUT } from './blocks.js';

export const FLUID_MAX_WATER = 7;
export const FLUID_MAX_LAVA_OVERWORLD = 3;
export const FLUID_MAX_LAVA_NETHER = 7;

const HORIZ_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function isReplaceableByFluid(id) {
  if (WATERLOGGED_LUT[id]) return false;
  return (
    id === BLOCK.AIR ||
    id === BLOCK.TALL_GRASS ||
    id === BLOCK.POPPY ||
    id === BLOCK.DANDELION ||
    id === BLOCK.TORCH ||
    id === BLOCK.REDSTONE_WIRE ||
    id === BLOCK.WHEAT_0 ||
    id === BLOCK.WHEAT_1 ||
    id === BLOCK.WHEAT_2 ||
    id === BLOCK.WHEAT_3 ||
    id === BLOCK.OAK_SAPLING ||
    id === BLOCK.BIRCH_SAPLING ||
    id === BLOCK.SPRUCE_SAPLING ||
    id === BLOCK.COBWEB
  );
}

function isChunkLoaded(world, wx, wz) {
  return Boolean(world.getChunk(Math.floor(wx / 16), Math.floor(wz / 16)));
}

function findFlowSlopeDist(world, x, y, z, fluidId, depth = 0, fromX = 999999, fromZ = 999999) {
  if (depth >= 4) return 5;
  let best = 5;
  for (const [dx, dz] of HORIZ_DIRS) {
    const nx = x + dx;
    const nz = z + dz;
    if (nx === fromX && nz === fromZ) continue;
    if (!isChunkLoaded(world, nx, nz)) continue;
    const nb = world.getBlock(nx, y, nz);
    if (nb !== fluidId && !isReplaceableByFluid(nb)) continue;
    const below = world.getBlock(nx, y - 1, nz);
    if (below === BLOCK.AIR || isReplaceableByFluid(below) || below === fluidId) {
      return depth + 1;
    }
    const d = findFlowSlopeDist(world, nx, y, nz, fluidId, depth + 1, x, z);
    if (d < best) best = d;
  }
  return best;
}

function reactFluids(world, bx, by, bz, myId, myMeta, otherId, otherMeta) {
  if (myId === BLOCK.WATER && otherId === BLOCK.LAVA) {
    const res = otherMeta === 0 ? BLOCK.OBSIDIAN : BLOCK.COBBLESTONE;
    world.setBlockWithMeta(bx, by, bz, res, 0, true);
    world.onFluidReaction?.(bx, by, bz, res);
    return true;
  }
  if (myId === BLOCK.LAVA && otherId === BLOCK.WATER) {
    const res = myMeta === 0 ? BLOCK.OBSIDIAN : BLOCK.COBBLESTONE;
    const tx = bx, ty = by, tz = bz;
    // Wait: caller passes neighbor (water) coords; keep lava cell conversion clean!
    world.setBlockWithMeta(tx, ty, tz, res, 0, true);
    world.onFluidReaction?.(tx, ty, tz, res);
    return true;
  }
  return false;
}

function processFluidCell(world, x, y, z) {
  if (y < 1 || y >= CHUNK_HEIGHT - 1 || !isChunkLoaded(world, x, z)) return;
  const id = world.getBlock(x, y, z);
  if (id !== BLOCK.WATER && id !== BLOCK.LAVA) return;

  const isWater = id === BLOCK.WATER;
  const maxLevel = isWater
    ? FLUID_MAX_WATER
    : (world.dimension === DIMENSION.NETHER ? FLUID_MAX_LAVA_NETHER : FLUID_MAX_LAVA_OVERWORLD);
  let level = world.getMeta(x, y, z);
  if (level > 8) level = 0;

  // 1. Check immediate water+lava contact horizontally & below
  const belowId = world.getBlock(x, y - 1, z);
  const belowMeta = world.getMeta(x, y - 1, z);
  if ((isWater && belowId === BLOCK.LAVA) || (!isWater && belowId === BLOCK.WATER)) {
    const res = isWater
      ? (belowMeta === 0 ? BLOCK.OBSIDIAN : BLOCK.COBBLESTONE)
      : BLOCK.STONE;
    world.setBlockWithMeta(x, y - 1, z, res, 0, true);
    world.onFluidReaction?.(x, y - 1, z, res);
    return;
  }

  for (const [dx, dz] of HORIZ_DIRS) {
    const nx = x + dx;
    const nz = z + dz;
    if (!isChunkLoaded(world, nx, nz)) continue;
    const nb = world.getBlock(nx, y, nz);
    if (isWater && nb === BLOCK.LAVA) {
      if (reactFluids(world, nx, y, nz, id, level, nb, world.getMeta(nx, y, nz))) {
        return;
      }
    } else if (!isWater && nb === BLOCK.WATER) {
      // Lava source meeting water turns itself (lava) into Obsidian; flowing lava into Cobblestone!
      const res = level === 0 ? BLOCK.OBSIDIAN : BLOCK.COBBLESTONE;
      world.setBlockWithMeta(x, y, z, res, 0, true);
      world.onFluidReaction?.(x, y, z, res);
      return;
    }
  }

  // 2. Infinite water source promotion (2+ adjacent source blocks on solid/water floor)
  if (isWater && level > 0 && level <= 7) {
    let sourceNeighbors = 0;
    for (const [dx, dz] of HORIZ_DIRS) {
      const nx = x + dx;
      const nz = z + dz;
      if (world.getBlock(nx, y, nz) === BLOCK.WATER && world.getMeta(nx, y, nz) === 0) {
        sourceNeighbors++;
      }
    }
    if (sourceNeighbors >= 2 && (isSolid(belowId) || (belowId === BLOCK.WATER && belowMeta === 0))) {
      world.setMeta(x, y, z, 0, true);
      level = 0;
      world.scheduleFluidNeighbors(x, y, z);
    }
  }

  // 3. Flowing decay when feeder is removed
  if (level > 0) {
    const aboveId = world.getBlock(x, y + 1, z);
    if (level === 8) {
      if (aboveId !== id) {
        world.setBlockWithMeta(x, y, z, BLOCK.AIR, 0, true);
        world.scheduleFluidNeighbors(x, y, z);
        return;
      }
    } else {
      let bestFeeder = 99;
      if (aboveId === id) {
        bestFeeder = 0;
      } else {
        for (const [dx, dz] of HORIZ_DIRS) {
          const nx = x + dx;
          const nz = z + dz;
          if (!isChunkLoaded(world, nx, nz)) continue;
          if (world.getBlock(nx, y, nz) === id) {
            const nm = world.getMeta(nx, y, nz);
            const eff = nm === 8 ? 0 : nm;
            if (eff < bestFeeder) bestFeeder = eff;
          }
        }
      }
      const expected = bestFeeder + 1;
      if (bestFeeder > maxLevel || expected > maxLevel) {
        world.setBlockWithMeta(x, y, z, BLOCK.AIR, 0, true);
        world.scheduleFluidNeighbors(x, y, z);
        return;
      }
      if (expected !== level && aboveId !== id) {
        level = expected;
        world.setMeta(x, y, z, level, true);
        world.markDirty(Math.floor(x / 16), Math.floor(z / 16));
        world.scheduleFluidNeighbors(x, y, z);
      }
    }
  }

  // 4. Downward flow (falling stream meta = 8)
  if (y > 1 && isReplaceableByFluid(belowId)) {
    world.setBlockWithMeta(x, y - 1, z, id, 8, true);
    world.scheduleFluid(x, y - 1, z);
    // Sources & supported falling columns only spill sideways if resting on solid ground
    if (level > 0 && level !== 8) return;
    if (level === 8 && !isSolid(belowId)) return;
  }

  // 5. Horizontal spread with drop-seeking heuristic
  if (!isSolid(belowId) && belowId !== id && level === 8) return;
  if (belowId !== BLOCK.AIR && !isReplaceableByFluid(belowId) && belowId !== id || level === 0) {
    const nextLevel = level === 8 ? 1 : level + 1;
    if (nextLevel > maxLevel) return;

    const candidates = [];
    let minSlope = 5;
    for (const [dx, dz] of HORIZ_DIRS) {
      const nx = x + dx;
      const nz = z + dz;
      if (!isChunkLoaded(world, nx, nz)) continue;
      const nb = world.getBlock(nx, y, nz);
      if (!isReplaceableByFluid(nb) && nb !== id) continue;
      const slope = (isReplaceableByFluid(world.getBlock(nx, y - 1, nz)) || world.getBlock(nx, y - 1, nz) === BLOCK.AIR)
        ? 0
        : findFlowSlopeDist(world, nx, y, nz, id, 1, x, z);
      if (slope < minSlope) minSlope = slope;
      candidates.push({ nx, nz, nb, slope });
    }

    for (const c of candidates) {
      if (c.slope > minSlope && minSlope < 4) continue;
      if (isReplaceableByFluid(c.nb)) {
        world.setBlockWithMeta(c.nx, y, c.nz, id, nextLevel, true);
        world.scheduleFluid(c.nx, y, c.nz);
      } else if (c.nb === id) {
        const curM = world.getMeta(c.nx, y, c.nz);
        if (curM > 0 && curM < 8 && nextLevel < curM) {
          world.setMeta(c.nx, y, c.nz, nextLevel, true);
          world.scheduleFluid(c.nx, y, c.nz);
        }
      }
    }
  }
}

export function stepFluids(world, dt) {
  if (!world.fluidQueue || world.fluidQueue.length === 0) return;
  world.fluidTickAccum = (world.fluidTickAccum || 0) + dt;
  world.lavaTickAccum = (world.lavaTickAccum || 0) + dt;

  const doWater = world.fluidTickAccum >= 0.18;
  const doLava = world.lavaTickAccum >= 0.42;
  if (!doWater && !doLava) return;
  if (doWater) world.fluidTickAccum = 0;
  if (doLava) world.lavaTickAccum = 0;

  let waterBudget = doWater ? 36 : 0;
  let lavaBudget = doLava ? 16 : 0;
  const deferred = [];

  while (world.fluidQueue.length > 0 && (waterBudget > 0 || lavaBudget > 0)) {
    const p = world.fluidQueue.shift();
    const key = `${p.x},${p.y},${p.z}`;
    const b = world.getBlock(p.x, p.y, p.z);
    if (b === BLOCK.WATER) {
      if (waterBudget <= 0) { deferred.push(p); continue; }
      waterBudget--;
      world.fluidQueuedSet.delete(key);
      processFluidCell(world, p.x, p.y, p.z);
    } else if (b === BLOCK.LAVA) {
      if (lavaBudget <= 0) { deferred.push(p); continue; }
      lavaBudget--;
      world.fluidQueuedSet.delete(key);
      processFluidCell(world, p.x, p.y, p.z);
    } else {
      world.fluidQueuedSet.delete(key);
    }
  }
  if (deferred.length > 0) {
    world.fluidQueue.unshift(...deferred);
  }
}
