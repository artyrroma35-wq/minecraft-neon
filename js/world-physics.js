/**
 * Pure Dynamic World Physics (ZERO `three` import):
 *  - Falling blocks (Sand, Red Sand, Gravel, Anvil with fall-height damage, Concrete Powder -> Concrete in water,
 *    Pointed Dripstone falling damage & Cauldron filling)
 *  - Dynamic Fire Spread (burns flammable blocks, extinguished by water/rain, eternal on Netherrack/Soul Soil)
 */
import { BLOCK, CHUNK_HEIGHT } from './constants.js';
import { FLAMMABLE_LUT, GRAVITY_LUT, isSolid } from './blocks.js';

const POWDER_TO_CONCRETE = Object.freeze({
  [BLOCK.CONCRETE_POWDER_WHITE]: BLOCK.CONCRETE_WHITE,
  [BLOCK.CONCRETE_POWDER_CYAN]: BLOCK.CONCRETE_CYAN,
});

export function touchesWater(world, x, y, z) {
  const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (const [dx, dy, dz] of dirs) {
    const b = world.getBlock(x + dx, y + dy, z + dz);
    if (b === BLOCK.WATER || b === BLOCK.BUBBLE_COLUMN_UP || b === BLOCK.BUBBLE_COLUMN_DOWN) return true;
  }
  return false;
}

/**
 * Resolve one falling block drop from (x, y, z) downwards with real Minecraft rules:
 *  - Concrete powder hardens immediately when touching water
 *  - Anvil & Pointed Dripstone calculate impact damage based on fall distance
 */
export function resolveFallingBlockColumn(world, x, y, z, blockId = null) {
  const id = blockId ?? world.getBlock(x, y, z);
  const isDrip = id === BLOCK.POINTED_DRIPSTONE;
  if (!GRAVITY_LUT[id] && !isDrip) return { fell: false, distance: 0, impactDamage: 0 };

  // Hardening check before fall
  if (POWDER_TO_CONCRETE[id] && touchesWater(world, x, y, z)) {
    world.setBlock(x, y, z, POWDER_TO_CONCRETE[id], true);
    return { fell: false, hardened: true, finalId: POWDER_TO_CONCRETE[id], x, y, z, distance: 0, impactDamage: 0 };
  }

  let curY = y;
  while (curY > 1) {
    const below = world.getBlock(x, curY - 1, z);
    if (below === BLOCK.AIR || below === BLOCK.WATER || below === BLOCK.LAVA || below === BLOCK.FIRE || below === BLOCK.TALL_GRASS) {
      curY--;
      if (POWDER_TO_CONCRETE[id] && (below === BLOCK.WATER || touchesWater(world, x, curY, z))) {
        world.setBlock(x, y, z, BLOCK.AIR, true);
        world.setBlock(x, curY, z, POWDER_TO_CONCRETE[id], true);
        return { fell: true, hardened: true, finalId: POWDER_TO_CONCRETE[id], x, y: curY, z, distance: y - curY, impactDamage: 0 };
      }
    } else {
      break;
    }
  }

  const dist = y - curY;
  if (dist <= 0) return { fell: false, distance: 0, impactDamage: 0 };

  world.setBlock(x, y, z, BLOCK.AIR, true);
  world.setBlock(x, curY, z, id, true);

  let impactDamage = 0;
  if (id === BLOCK.ANVIL) {
    impactDamage = Math.min(40, Math.max(0, (dist - 1) * 2));
  } else if (isDrip) {
    impactDamage = Math.min(40, Math.max(0, (dist - 1) * 2));
  }
  return { fell: true, hardened: false, finalId: id, x, y: curY, z, distance: dist, impactDamage };
}

/**
 * Dripstone cauldron filling: if water or lava is above a hanging dripstone block,
 * fill a cauldron up to 10 blocks below it (meta: 1..3 water levels, 4 = lava).
 */
export function tickDripstoneCauldron(world, x, y, z) {
  if (world.getBlock(x, y, z) !== BLOCK.POINTED_DRIPSTONE) return false;
  if ((world.getMeta(x, y, z) & 1) !== 1) return false; // must be hanging stalactite
  // Check source above dripstone ceiling
  let source = 0;
  for (let dy = 1; dy <= 4; dy++) {
    const ab = world.getBlock(x, y + dy, z);
    if (ab === BLOCK.WATER) { source = 1; break; }
    if (ab === BLOCK.LAVA) { source = 4; break; }
    if (ab !== BLOCK.DRIPSTONE_BLOCK && ab !== BLOCK.POINTED_DRIPSTONE) break;
  }
  if (!source) return false;

  for (let dy = 1; dy <= 10; dy++) {
    const cy = y - dy;
    if (cy <= 0) break;
    const b = world.getBlock(x, cy, z);
    if (b === BLOCK.CAULDRON) {
      const m = world.getMeta(x, cy, z);
      if (source === 4 && m === 0) {
        world.setMeta(x, cy, z, 4, true);
        return true;
      }
      if (source === 1 && m < 3) {
        world.setMeta(x, cy, z, m + 1, true);
        return true;
      }
      return false;
    }
    if (b !== BLOCK.AIR && b !== BLOCK.POINTED_DRIPSTONE) break;
  }
  return false;
}

/**
 * Dynamic Fire Spread simulation step for a single FIRE block at (x, y, z).
 */
export function tickFireBlock(world, x, y, z, { isRaining = false, rng = Math.random } = {}) {
  if (world.getBlock(x, y, z) !== BLOCK.FIRE) return { action: 'none' };

  const below = world.getBlock(x, y - 1, z);
  const eternal = below === BLOCK.NETHERRACK || below === BLOCK.SOUL_SAND || below === BLOCK.SOUL_SOIL || below === BLOCK.MAGMA_BLOCK;

  // Rain or adjacent water extinguishes non-eternal fire
  if (touchesWater(world, x, y, z) || (isRaining && !eternal && rng() < 0.45)) {
    world.setBlock(x, y, z, BLOCK.AIR, true);
    return { action: 'extinguished' };
  }

  // Spread to adjacent flammable blocks
  const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const spreadTo = [];
  for (const [dx, dy, dz] of dirs) {
    const nx = x + dx, ny = y + dy, nz = z + dz;
    if (ny <= 1 || ny >= CHUNK_HEIGHT - 1) continue;
    const nb = world.getBlock(nx, ny, nz);
    if (FLAMMABLE_LUT[nb] && rng() < 0.32) {
      world.setBlock(nx, ny, nz, BLOCK.FIRE, true);
      spreadTo.push({ x: nx, y: ny, z: nz, burned: nb });
    }
  }

  // Age & burn out non-eternal fire
  if (!eternal) {
    const age = world.getMeta(x, y, z);
    if (age >= 6 || (!isSolid(below) && spreadTo.length === 0 && rng() < 0.5)) {
      world.setBlock(x, y, z, BLOCK.AIR, true);
      return { action: 'burned_out', spreadTo };
    }
    world.setMeta(x, y, z, age + 1, true);
  }
  return { action: spreadTo.length > 0 ? 'spread' : 'burning', spreadTo };
}
