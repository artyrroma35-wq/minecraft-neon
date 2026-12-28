import { BLOCK, CHUNK_HEIGHT } from './constants.js';
import { BLOCK_DEFS, isSolid } from './blocks.js';
import { getContainerFillSignal } from './trails-trials.js';

const DIRS6 = [
  [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
];
const HORIZ4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// Facing 0=+Z (south), 1=-X (west), 2=-Z (north), 3=+X (east)
export const FACING_VEC_4 = [[0, 0, 1], [-1, 0, 0], [0, 0, -1], [1, 0, 0]];
// Piston facing 0=+Y, 1=-Y, 2=+Z, 3=-Z, 4=+X, 5=-X
export const PISTON_DIRS = [[0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0]];

const IMMOVABLE = new Set([
  BLOCK.BEDROCK, BLOCK.OBSIDIAN, BLOCK.END_PORTAL_FRAME, BLOCK.END_PORTAL_FRAME_EYE,
  BLOCK.END_PORTAL, BLOCK.END_GATEWAY, BLOCK.NETHER_PORTAL, BLOCK.CHEST, BLOCK.SHULKER_BOX,
  BLOCK.FURNACE, BLOCK.FURNACE_LIT, BLOCK.BREWING_STAND, BLOCK.BED, BLOCK.BEACON,
  BLOCK.SPAWNER, BLOCK.ENCHANTING_TABLE, BLOCK.ANVIL, BLOCK.PISTON_HEAD,
  BLOCK.REINFORCED_DEEPSLATE, BLOCK.TRIAL_SPAWNER, BLOCK.VAULT, BLOCK.HOPPER, BLOCK.DISPENSER,
]);

function isChunkLoaded(world, x, z) {
  return Boolean(world.getChunk(Math.floor(x / 16), Math.floor(z / 16)));
}

function isConductive(id) {
  return id === BLOCK.REDSTONE_WIRE || id === BLOCK.REDSTONE_TORCH || id === BLOCK.REDSTONE_TORCH_OFF ||
    id === BLOCK.LEVER || id === BLOCK.STONE_BUTTON || id === BLOCK.PRESSURE_PLATE || id === BLOCK.REPEATER ||
    id === BLOCK.COMPARATOR || id === BLOCK.OBSERVER || id === BLOCK.LIGHTNING_ROD;
}

function emitStrength(world, x, y, z) {
  const id = world.getBlock(x, y, z);
  const meta = world.getMeta(x, y, z);
  if (id === BLOCK.REDSTONE_TORCH) return 15;
  if ((id === BLOCK.LEVER || id === BLOCK.STONE_BUTTON || id === BLOCK.PRESSURE_PLATE) && (meta & 1)) return 15;
  if (id === BLOCK.REPEATER && (meta & 16)) return 15;
  if (id === BLOCK.OBSERVER && (meta & 8)) return 15;
  if (id === BLOCK.LIGHTNING_ROD && (meta & 1)) return 15;
  if (id === BLOCK.COMPARATOR) return world.getPower(x, y, z);
  return 0;
}

function getAdjacentMaxPower(world, x, y, z) {
  let maxP = emitStrength(world, x, y, z);
  for (const [dx, dy, dz] of DIRS6) {
    const nx = x + dx, ny = y + dy, nz = z + dz;
    if (!isChunkLoaded(world, nx, nz) || ny < 0 || ny >= CHUNK_HEIGHT) continue;
    const nb = world.getBlock(nx, ny, nz);
    const e = emitStrength(world, nx, ny, nz);
    if (e > maxP) maxP = e;
    if (nb === BLOCK.REDSTONE_WIRE || isSolid(nb)) {
      const p = world.getPower(nx, ny, nz);
      if (nb === BLOCK.REDSTONE_WIRE && p > maxP) maxP = p;
      else if (nb !== BLOCK.REDSTONE_WIRE && e > 0 && p > maxP) maxP = p;
    }
    if (nb === BLOCK.REPEATER) {
      const m = world.getMeta(nx, ny, nz);
      const fv = FACING_VEC_4[m & 3];
      if ((m & 16) && nx + fv[0] === x && ny + fv[1] === y && nz + fv[2] === z) {
        maxP = 15;
      }
    }
  }
  return maxP;
}

function tryPistonAct(world, x, y, z, powered) {
  const id = world.getBlock(x, y, z);
  if (id !== BLOCK.PISTON && id !== BLOCK.STICKY_PISTON) return;
  const sticky = id === BLOCK.STICKY_PISTON;
  const meta = world.getMeta(x, y, z);
  const facing = (meta & 7) < 6 ? (meta & 7) : 0;
  const extended = Boolean(meta & 8);
  const [dx, dy, dz] = PISTON_DIRS[facing];

  if (powered && !extended) {
    // Trace pushable line up to 12 blocks
    const chain = [];
    for (let step = 1; step <= 12; step++) {
      const tx = x + dx * step, ty = y + dy * step, tz = z + dz * step;
      if (ty < 1 || ty >= CHUNK_HEIGHT - 1 || !isChunkLoaded(world, tx, tz)) return;
      const tb = world.getBlock(tx, ty, tz);
      if (tb === BLOCK.AIR || tb === BLOCK.TALL_GRASS || tb === BLOCK.WATER || tb === BLOCK.LAVA) {
        break;
      }
      if (IMMOVABLE.has(tb) || BLOCK_DEFS[tb]?.hardness === Infinity) return;
      if (tb === BLOCK.PISTON_HEAD) return;
      chain.push({ x: tx, y: ty, z: tz, id: tb, meta: world.getMeta(tx, ty, tz) });
      if (step === 12) return; // cannot push > 12
    }
    // Shift furthest block first
    for (let i = chain.length - 1; i >= 0; i--) {
      const c = chain[i];
      world.setBlockWithMeta(c.x + dx, c.y + dy, c.z + dz, c.id, c.meta, true, false);
    }
    world.setBlockWithMeta(x + dx, y + dy, z + dz, BLOCK.PISTON_HEAD, facing, true, false);
    world.setMeta(x, y, z, facing | 8, true);
    world.markDirty(Math.floor(x / 16), Math.floor(z / 16));
    world.onPiston?.(x, y, z, true);
  } else if (!powered && extended) {
    const hx = x + dx, hy = y + dy, hz = z + dz;
    if (world.getBlock(hx, hy, hz) === BLOCK.PISTON_HEAD) {
      world.setBlockWithMeta(hx, hy, hz, BLOCK.AIR, 0, true, false);
    }
    if (sticky) {
      const px = x + dx * 2, py = y + dy * 2, pz = z + dz * 2;
      if (py >= 1 && py < CHUNK_HEIGHT - 1 && isChunkLoaded(world, px, pz)) {
        const pb = world.getBlock(px, py, pz);
        if (pb !== BLOCK.AIR && !IMMOVABLE.has(pb) && BLOCK_DEFS[pb]?.hardness !== Infinity && pb !== BLOCK.PISTON_HEAD) {
          const pm = world.getMeta(px, py, pz);
          world.setBlockWithMeta(px, py, pz, BLOCK.AIR, 0, true, false);
          world.setBlockWithMeta(hx, hy, hz, pb, pm, true, false);
        }
      }
    }
    world.setMeta(x, y, z, facing, true);
    world.markDirty(Math.floor(x / 16), Math.floor(z / 16));
    world.onPiston?.(x, y, z, false);
  }
}

export function scheduleRedstoneTimer(world, x, y, z, delay, action) {
  if (!world.redstoneTimers) world.redstoneTimers = [];
  // Replace duplicate pending timer on same coordinate+action
  const idx = world.redstoneTimers.findIndex((t) => t.x === x && t.y === y && t.z === z && t.action === action);
  if (idx !== -1) {
    world.redstoneTimers[idx].time = delay;
    return;
  }
  world.redstoneTimers.push({ x, y, z, time: delay, action });
}

export function updateRedstoneNetwork(world, ox, oy, oz) {
  if (world._inRedstonePass) return;
  world._inRedstonePass = true;
  try {
    // 1. Gather local redstone network (bounded radius <= 16 / max 512 nodes)
    const wires = new Map(); // key -> { x, y, z }
    const sources = [];
    const actuators = new Map();
    const visit = new Set();
    const q = [{ x: ox, y: oy, z: oz }];
    visit.add(`${ox},${oy},${oz}`);

    while (q.length > 0 && visit.size < 512) {
      const p = q.shift();
      for (const [dx, dy, dz] of DIRS6) {
        const nx = p.x + dx, ny = p.y + dy, nz = p.z + dz;
        if (ny < 0 || ny >= CHUNK_HEIGHT || !isChunkLoaded(world, nx, nz)) continue;
        if (Math.abs(nx - ox) > 16 || Math.abs(nz - oz) > 16 || Math.abs(ny - oy) > 10) continue;
        const key = `${nx},${ny},${nz}`;
        if (visit.has(key)) continue;
        const nb = world.getBlock(nx, ny, nz);
        if (nb === BLOCK.REDSTONE_WIRE) {
          visit.add(key);
          wires.set(key, { x: nx, y: ny, z: nz });
          q.push({ x: nx, y: ny, z: nz });
        } else if (isConductive(nb) || nb === BLOCK.REDSTONE_LAMP || nb === BLOCK.REDSTONE_LAMP_LIT ||
          nb === BLOCK.COPPER_BULB || nb === BLOCK.COPPER_BULB_LIT || nb === BLOCK.DISPENSER ||
          nb === BLOCK.PISTON || nb === BLOCK.STICKY_PISTON || nb === BLOCK.OAK_DOOR_CLOSED ||
          nb === BLOCK.OAK_DOOR_OPEN || nb === BLOCK.TNT || nb === BLOCK.POWERED_RAIL) {
          visit.add(key);
          actuators.set(key, { x: nx, y: ny, z: nz, id: nb });
          if (emitStrength(world, nx, ny, nz) > 0) sources.push({ x: nx, y: ny, z: nz });
          if (nb === BLOCK.REDSTONE_TORCH || nb === BLOCK.REDSTONE_TORCH_OFF || nb === BLOCK.LEVER ||
              nb === BLOCK.STONE_BUTTON || nb === BLOCK.PRESSURE_PLATE || nb === BLOCK.REPEATER ||
              nb === BLOCK.COMPARATOR || nb === BLOCK.OBSERVER) {
            q.push({ x: nx, y: ny, z: nz });
          }
        }
      }
      // Step-up/down wire connectivity
      for (const [dx, dz] of HORIZ4) {
        for (const dy of [-1, 1]) {
          const nx = p.x + dx, ny = p.y + dy, nz = p.z + dz;
          if (ny < 0 || ny >= CHUNK_HEIGHT || !isChunkLoaded(world, nx, nz)) continue;
          const key = `${nx},${ny},${nz}`;
          if (visit.has(key)) continue;
          if (world.getBlock(nx, ny, nz) === BLOCK.REDSTONE_WIRE) {
            visit.add(key);
            wires.set(key, { x: nx, y: ny, z: nz });
            q.push({ x: nx, y: ny, z: nz });
          }
        }
      }
    }

    // Include origin if it is a wire/source/actuator
    const ob = world.getBlock(ox, oy, oz);
    if (ob === BLOCK.REDSTONE_WIRE) wires.set(`${ox},${oy},${oz}`, { x: ox, y: oy, z: oz });
    if (emitStrength(world, ox, oy, oz) > 0) sources.push({ x: ox, y: oy, z: oz });
    actuators.set(`${ox},${oy},${oz}`, { x: ox, y: oy, z: oz, id: ob });

    // 2. Reset local wire power then BFS flood decay 15 -> 1
    const newPower = new Map();
    const bfs = [];
    for (const [k, w] of wires) {
      newPower.set(k, 0);
      // Seed from any adjacent strong power source
      for (const [dx, dy, dz] of DIRS6) {
        const sx = w.x + dx, sy = w.y + dy, sz = w.z + dz;
        const e = emitStrength(world, sx, sy, sz);
        if (e > (newPower.get(k) || 0)) {
          newPower.set(k, e);
        }
        // Check repeater pointing straight into wire
        const sb = world.getBlock(sx, sy, sz);
        if (sb === BLOCK.REPEATER) {
          const m = world.getMeta(sx, sy, sz);
          const fv = FACING_VEC_4[m & 3];
          if ((m & 16) && sx + fv[0] === w.x && sy + fv[1] === w.y && sz + fv[2] === w.z) {
            newPower.set(k, 15);
          }
        }
      }
      if ((newPower.get(k) || 0) > 0) bfs.push({ x: w.x, y: w.y, z: w.z, p: newPower.get(k) });
    }

    let head = 0;
    while (head < bfs.length) {
      const cur = bfs[head++];
      if (cur.p <= 1) continue;
      const np = cur.p - 1;
      for (const [dx, dz] of HORIZ4) {
        for (const dy of [0, 1, -1]) {
          const nx = cur.x + dx, ny = cur.y + dy, nz = cur.z + dz;
          const k = `${nx},${ny},${nz}`;
          if (!wires.has(k)) continue;
          if (np > (newPower.get(k) || 0)) {
            newPower.set(k, np);
            bfs.push({ x: nx, y: ny, z: nz, p: np });
          }
        }
      }
    }

    // Commit power changes
    for (const [k, w] of wires) {
      const val = newPower.get(k) || 0;
      if (world.getPower(w.x, w.y, w.z) !== val) {
        world.setPower(w.x, w.y, w.z, val);
        world.markDirty(Math.floor(w.x / 16), Math.floor(w.z / 16));
      }
    }

    // Also update powered rail power values
    for (const act of actuators.values()) {
      if (act.id === BLOCK.POWERED_RAIL) {
        const p = getAdjacentMaxPower(world, act.x, act.y, act.z);
        if (world.getPower(act.x, act.y, act.z) !== p) {
          world.setPower(act.x, act.y, act.z, p);
          world.markDirty(Math.floor(act.x / 16), Math.floor(act.z / 16));
        }
      }
    }

    // 3. Apply actuator state transitions
    for (const act of actuators.values()) {
      const id = world.getBlock(act.x, act.y, act.z);
      const pwr = getAdjacentMaxPower(world, act.x, act.y, act.z);
      if (id === BLOCK.REDSTONE_LAMP && pwr > 0) {
        world.setBlockWithMeta(act.x, act.y, act.z, BLOCK.REDSTONE_LAMP_LIT, 0, true, false);
      } else if (id === BLOCK.REDSTONE_LAMP_LIT && pwr === 0) {
        world.setBlockWithMeta(act.x, act.y, act.z, BLOCK.REDSTONE_LAMP, 0, true, false);
      } else if (id === BLOCK.COPPER_BULB || id === BLOCK.COPPER_BULB_LIT) {
        // True T-flip-flop: rising edge toggles lit state and latches when unpowered
        const meta = world.getMeta(act.x, act.y, act.z);
        const wasPowered = Boolean(meta & 1);
        const nowPowered = pwr > 0;
        if (nowPowered && !wasPowered) {
          const nextId = id === BLOCK.COPPER_BULB ? BLOCK.COPPER_BULB_LIT : BLOCK.COPPER_BULB;
          world.setBlockWithMeta(act.x, act.y, act.z, nextId, 1, true, false);
        } else if (!nowPowered && wasPowered) {
          world.setMeta(act.x, act.y, act.z, 0, true);
        }
      } else if (id === BLOCK.DISPENSER) {
        const meta = world.getMeta(act.x, act.y, act.z);
        const wasPowered = Boolean(meta & 8);
        const nowPowered = pwr > 0;
        if (nowPowered && !wasPowered) {
          world.setMeta(act.x, act.y, act.z, meta | 8, true);
          world.onDispenser?.(act.x, act.y, act.z, meta & 3);
        } else if (!nowPowered && wasPowered) {
          world.setMeta(act.x, act.y, act.z, meta & ~8, true);
        }
      } else if (id === BLOCK.COMPARATOR) {
        const meta = world.getMeta(act.x, act.y, act.z);
        const facing = meta & 3;
        const subtract = Boolean(meta & 4);
        const fv = FACING_VEC_4[facing];
        const bx = act.x - fv[0], bz = act.z - fv[2];
        const backB = world.getBlock(bx, act.y, bz);
        let rearP = 0;
        if (backB === BLOCK.CHEST || backB === BLOCK.SHULKER_BOX) {
          const chest = world.chests?.get(`${bx},${act.y},${bz}`);
          rearP = getContainerFillSignal(chest);
        } else if (backB === BLOCK.REDSTONE_WIRE) {
          rearP = world.getPower(bx, act.y, bz);
        } else {
          rearP = emitStrength(world, bx, act.y, bz);
        }
        // Check left/right side inputs
        const leftV = FACING_VEC_4[(facing + 1) & 3];
        const rightV = FACING_VEC_4[(facing + 3) & 3];
        const sideP = Math.max(
          world.getPower(act.x + leftV[0], act.y, act.z + leftV[2]),
          emitStrength(world, act.x + leftV[0], act.y, act.z + leftV[2]),
          world.getPower(act.x + rightV[0], act.y, act.z + rightV[2]),
          emitStrength(world, act.x + rightV[0], act.y, act.z + rightV[2]),
        );
        const outP = subtract ? Math.max(0, rearP - sideP) : (rearP >= sideP ? rearP : 0);
        if (world.getPower(act.x, act.y, act.z) !== outP) {
          world.setPower(act.x, act.y, act.z, outP);
          world.markDirty(Math.floor(act.x / 16), Math.floor(act.z / 16));
        }
      } else if (id === BLOCK.OAK_DOOR_CLOSED && pwr > 0) {
        world.setBlockWithMeta(act.x, act.y, act.z, BLOCK.OAK_DOOR_OPEN, 0, true, false);
        world.onDoorToggle?.(act.x, act.y, act.z, true);
      } else if (id === BLOCK.OAK_DOOR_OPEN && pwr === 0 && (world.getPower(act.x, act.y, act.z) > 0)) {
        world.setBlockWithMeta(act.x, act.y, act.z, BLOCK.OAK_DOOR_CLOSED, 0, true, false);
        world.onDoorToggle?.(act.x, act.y, act.z, false);
      } else if (id === BLOCK.TNT && pwr > 0) {
        world.setBlockWithMeta(act.x, act.y, act.z, BLOCK.AIR, 0, true, false);
        world.onIgniteTNT?.(act.x, act.y, act.z);
      } else if (id === BLOCK.PISTON || id === BLOCK.STICKY_PISTON) {
        tryPistonAct(world, act.x, act.y, act.z, pwr > 0);
      } else if (id === BLOCK.REDSTONE_TORCH || id === BLOCK.REDSTONE_TORCH_OFF) {
        // NOT gate: torch inverts if block below or adjacent (non-wire output) is powered by another source
        let inputPwr = 0;
        const bx = act.x, by = act.y - 1, bz = act.z;
        for (const [dx, dz] of HORIZ4) {
          const sx = bx + dx, sz = bz + dz;
          const sb = world.getBlock(sx, by, sz);
          if ((sb === BLOCK.REDSTONE_WIRE && world.getPower(sx, by, sz) > 0) || emitStrength(world, sx, by, sz) > 0) {
            inputPwr = 15;
          }
        }
        const wantOff = inputPwr > 0;
        if (wantOff && id === BLOCK.REDSTONE_TORCH) {
          scheduleRedstoneTimer(world, act.x, act.y, act.z, 0.12, 'torch_off');
        } else if (!wantOff && id === BLOCK.REDSTONE_TORCH_OFF) {
          scheduleRedstoneTimer(world, act.x, act.y, act.z, 0.12, 'torch_on');
        }
      } else if (id === BLOCK.REPEATER) {
        const meta = world.getMeta(act.x, act.y, act.z);
        const facing = meta & 3;
        const delayIdx = (meta >> 2) & 3;
        const fv = FACING_VEC_4[facing];
        const bx = act.x - fv[0], bz = act.z - fv[2];
        const backB = world.getBlock(bx, act.y, bz);
        const backLit = (backB === BLOCK.REDSTONE_WIRE && world.getPower(bx, act.y, bz) > 0) ||
          emitStrength(world, bx, act.y, bz) > 0 ||
          (backB === BLOCK.REPEATER && (world.getMeta(bx, act.y, bz) & 16));
        const isLit = Boolean(meta & 16);
        if (backLit !== isLit) {
          scheduleRedstoneTimer(world, act.x, act.y, act.z, (delayIdx + 1) * 0.1, backLit ? 'rep_on' : 'rep_off');
        }
      }
      if (id === BLOCK.OAK_DOOR_CLOSED || id === BLOCK.OAK_DOOR_OPEN) {
        world.setPower(act.x, act.y, act.z, pwr);
      }
    }
  } finally {
    world._inRedstonePass = false;
  }
}

export function tickRedstone(world, dt) {
  if (!world.redstoneTimers || world.redstoneTimers.length === 0) return;
  const due = [];
  for (let i = world.redstoneTimers.length - 1; i >= 0; i--) {
    const t = world.redstoneTimers[i];
    t.time -= dt;
    if (t.time <= 0) {
      due.push(t);
      world.redstoneTimers.splice(i, 1);
    }
  }
  for (const t of due) {
    const id = world.getBlock(t.x, t.y, t.z);
    if (t.action === 'button_off' && id === BLOCK.STONE_BUTTON) {
      world.setMeta(t.x, t.y, t.z, 0, true);
      world.markDirty(Math.floor(t.x / 16), Math.floor(t.z / 16));
      updateRedstoneNetwork(world, t.x, t.y, t.z);
    } else if (t.action === 'plate_off' && id === BLOCK.PRESSURE_PLATE) {
      world.setMeta(t.x, t.y, t.z, 0, true);
      world.markDirty(Math.floor(t.x / 16), Math.floor(t.z / 16));
      updateRedstoneNetwork(world, t.x, t.y, t.z);
    } else if (t.action === 'torch_off' && id === BLOCK.REDSTONE_TORCH) {
      world.setBlockWithMeta(t.x, t.y, t.z, BLOCK.REDSTONE_TORCH_OFF, 0, true, false);
      updateRedstoneNetwork(world, t.x, t.y, t.z);
    } else if (t.action === 'torch_on' && id === BLOCK.REDSTONE_TORCH_OFF) {
      world.setBlockWithMeta(t.x, t.y, t.z, BLOCK.REDSTONE_TORCH, 0, true, false);
      updateRedstoneNetwork(world, t.x, t.y, t.z);
    } else if (t.action === 'rep_on' && id === BLOCK.REPEATER) {
      world.setMeta(t.x, t.y, t.z, world.getMeta(t.x, t.y, t.z) | 16, true);
      world.markDirty(Math.floor(t.x / 16), Math.floor(t.z / 16));
      updateRedstoneNetwork(world, t.x, t.y, t.z);
    } else if (t.action === 'rep_off' && id === BLOCK.REPEATER) {
      world.setMeta(t.x, t.y, t.z, world.getMeta(t.x, t.y, t.z) & ~16, true);
      world.markDirty(Math.floor(t.x / 16), Math.floor(t.z / 16));
      updateRedstoneNetwork(world, t.x, t.y, t.z);
    } else if (t.action === 'observer_off' && id === BLOCK.OBSERVER) {
      world.setMeta(t.x, t.y, t.z, world.getMeta(t.x, t.y, t.z) & ~8, true);
      world.markDirty(Math.floor(t.x / 16), Math.floor(t.z / 16));
      updateRedstoneNetwork(world, t.x, t.y, t.z);
    } else if (t.action === 'rod_off' && id === BLOCK.LIGHTNING_ROD) {
      world.setMeta(t.x, t.y, t.z, 0, true);
      world.markDirty(Math.floor(t.x / 16), Math.floor(t.z / 16));
      updateRedstoneNetwork(world, t.x, t.y, t.z);
    }
  }
}

export function triggerNearbyObservers(world, x, y, z) {
  for (const [dx, dy, dz] of DIRS6) {
    const ox = x + dx, oy = y + dy, oz = z + dz;
    if (oy < 0 || oy >= CHUNK_HEIGHT || !isChunkLoaded(world, ox, oz)) continue;
    if (world.getBlock(ox, oy, oz) !== BLOCK.OBSERVER) continue;
    const meta = world.getMeta(ox, oy, oz);
    if (meta & 8) continue;
    world.setMeta(ox, oy, oz, meta | 8, true);
    world.markDirty(Math.floor(ox / 16), Math.floor(oz / 16));
    scheduleRedstoneTimer(world, ox, oy, oz, 0.16, 'observer_off');
    updateRedstoneNetwork(world, ox, oy, oz);
  }
}
