import {
  BLOCK,
  CHUNK_HEIGHT,
  FLY_SPEED,
  GRAVITY,
  JUMP_VELOCITY,
  PLAYER_EYE_HEIGHT,
  PLAYER_HEIGHT,
  PLAYER_WIDTH,
  REACH_DISTANCE,
  SNEAK_SPEED,
  SPRINT_SPEED,
  SWIM_SPEED,
  WALK_SPEED,
} from './constants.js';
import { BLOCK_DEFS, WATERLOGGED_LUT, isLiquid, isSolid } from './blocks.js';

const HALF_W = PLAYER_WIDTH / 2;

export function getBlockBoxMaxY(world, bx, by, bz) {
  const id = world.getBlock(bx, by, bz);
  const def = BLOCK_DEFS[id];
  if (!def || !def.solid) return 0;
  return def.halfHeight || 1.0;
}

export function aabbIntersectsBlock(pos, bx, by, bz) {
  const minX = pos.x - HALF_W;
  const maxX = pos.x + HALF_W;
  const minY = pos.y;
  const maxY = pos.y + PLAYER_HEIGHT;
  const minZ = pos.z - HALF_W;
  const maxZ = pos.z + HALF_W;
  return (
    maxX > bx && minX < bx + 1 &&
    maxY > by && minY < by + 1 &&
    maxZ > bz && minZ < bz + 1
  );
}

function collidesAt(world, x, y, z) {
  const minX = Math.floor(x - HALF_W + 1e-4);
  const maxX = Math.floor(x + HALF_W - 1e-4);
  const minY = Math.floor(y + 1e-4);
  const maxY = Math.floor(y + PLAYER_HEIGHT - 1e-4);
  const minZ = Math.floor(z - HALF_W + 1e-4);
  const maxZ = Math.floor(z + HALF_W - 1e-4);

  for (let by = minY; by <= maxY; by++) {
    if (by < 0 || by >= CHUNK_HEIGHT) continue;
    for (let bz = minZ; bz <= maxZ; bz++) {
      for (let bx = minX; bx <= maxX; bx++) {
        const h = getBlockBoxMaxY(world, bx, by, bz);
        if (h <= 0) continue;
        if (y < by + h - 1e-4 && y + PLAYER_HEIGHT > by + 1e-4) return true;
      }
    }
  }
  return false;
}

function findHighestGroundBelow(world, x, nextY, z) {
  const minX = Math.floor(x - HALF_W + 1e-4);
  const maxX = Math.floor(x + HALF_W - 1e-4);
  const minZ = Math.floor(z - HALF_W + 1e-4);
  const maxZ = Math.floor(z + HALF_W - 1e-4);
  const by0 = Math.floor(nextY + 1e-4);
  let bestTop = -Infinity;
  for (let bz = minZ; bz <= maxZ; bz++) {
    for (let bx = minX; bx <= maxX; bx++) {
      const h = getBlockBoxMaxY(world, bx, by0, bz);
      if (h > 0 && by0 + h > bestTop) bestTop = by0 + h;
    }
  }
  return bestTop;
}

function isInLiquid(world, x, y, z, targetId = null) {
  const bx = Math.floor(x);
  const bz = Math.floor(z);
  const foot = world.getBlock(bx, Math.floor(y + 0.25), bz);
  const waist = world.getBlock(bx, Math.floor(y + 0.9), bz);
  if (targetId === BLOCK.WATER) {
    return foot === BLOCK.WATER || waist === BLOCK.WATER || WATERLOGGED_LUT[foot] === 1 || WATERLOGGED_LUT[waist] === 1;
  }
  if (targetId != null) return foot === targetId || waist === targetId;
  return isLiquid(foot) || isLiquid(waist) || WATERLOGGED_LUT[foot] === 1 || WATERLOGGED_LUT[waist] === 1;
}

export function stepPlayerPhysics(player, input, world, dt) {
  const events = {
    fallDamage: 0,
    lavaDamage: 0,
    drownDamage: 0,
    magmaDamage: 0,
    kineticDamage: 0,
    jumped: false,
    bounced: false,
    landedSpeed: 0,
    steppedUp: 0,
    steppedBlock: 0,
    enteredWater: false,
    exitedWater: false,
    steppedPlate: null,
    gliding: Boolean(player.gliding),
    startedGlide: false,
  };

  const prevInWater = player.inWater;
  const footBlock = world.getBlock(Math.floor(player.pos.x), Math.floor(player.pos.y + 0.2), Math.floor(player.pos.z));
  const waistBlock = world.getBlock(Math.floor(player.pos.x), Math.floor(player.pos.y + 0.9), Math.floor(player.pos.z));
  const headBlock = world.getBlock(Math.floor(player.pos.x), Math.floor(player.pos.y + PLAYER_EYE_HEIGHT), Math.floor(player.pos.z));
  const groundBlock = world.getBlock(Math.floor(player.pos.x), Math.floor(player.pos.y - 0.08), Math.floor(player.pos.z));
  const groundDef = BLOCK_DEFS[groundBlock];
  const onLadder = footBlock === BLOCK.LADDER || headBlock === BLOCK.LADDER;
  const inCobweb = footBlock === BLOCK.COBWEB || waistBlock === BLOCK.COBWEB;

  player.inWater = isInLiquid(world, player.pos.x, player.pos.y, player.pos.z, BLOCK.WATER);
  player.inLava = isInLiquid(world, player.pos.x, player.pos.y, player.pos.z, BLOCK.LAVA);
  player.headUnderwater = headBlock === BLOCK.WATER || WATERLOGGED_LUT[headBlock] === 1;
  player.headInLava = headBlock === BLOCK.LAVA;

  if (!prevInWater && player.inWater) events.enteredWater = true;
  if (prevInWater && !player.inWater) events.exitedWater = true;

  // Oxygen handling (Water Breathing cancels oxygen drain)
  const hasWaterBreath = Boolean(player.effects?.water_breathing > 0);
  if (player.headUnderwater && player.mode === 'survival' && !hasWaterBreath) {
    player.air = Math.max(0, player.air - dt * 0.85);
    if (player.air <= 0) {
      player.drownTimer = (player.drownTimer || 0) + dt;
      if (player.drownTimer >= 1.0) {
        player.drownTimer = 0;
        events.drownDamage = 2;
      }
    }
  } else {
    player.air = Math.min(10, (player.air ?? 10) + dt * 4.0);
    player.drownTimer = 0;
  }

  const hasFireRes = Boolean(player.effects?.fire_res > 0);
  // Lava & Magma contact damage
  if (player.inLava && player.mode === 'survival' && !hasFireRes) {
    player.lavaTimer = (player.lavaTimer || 0) + dt;
    if (player.lavaTimer >= 0.5) {
      player.lavaTimer = 0;
      events.lavaDamage = 4;
    }
  } else {
    player.lavaTimer = 0;
  }

  if (player.onGround && groundDef?.hotFloor && !input.sneak && player.mode === 'survival' && !hasFireRes) {
    player.magmaTimer = (player.magmaTimer || 0) + dt;
    if (player.magmaTimer >= 0.8) {
      player.magmaTimer = 0;
      events.magmaDamage = 1;
    }
  } else {
    player.magmaTimer = 0;
  }

  if (footBlock === BLOCK.PRESSURE_PLATE) {
    events.steppedPlate = { x: Math.floor(player.pos.x), y: Math.floor(player.pos.y + 0.2), z: Math.floor(player.pos.z) };
  }

  // Directional movement basis from yaw
  const sinY = Math.sin(player.yaw);
  const cosY = Math.cos(player.yaw);
  let moveX = 0;
  let moveZ = 0;
  if (input.forward !== 0 || input.strafe !== 0) {
    // Forward is (-sinY, -cosY), right is (cosY, -sinY)
    moveX = -sinY * input.forward + cosY * input.strafe;
    moveZ = -cosY * input.forward - sinY * input.strafe;
    const len = Math.hypot(moveX, moveZ);
    if (len > 1e-5) {
      moveX /= len;
      moveZ /= len;
    }
  }

  const isSneaking = Boolean(input.sneak) && !player.flying;
  const isSprinting = Boolean(input.sprint) && input.forward > 0 && !isSneaking && (player.hunger > 6 || player.mode === 'creative');
  player.sneaking = isSneaking;
  player.sprinting = isSprinting && (moveX !== 0 || moveZ !== 0);

  let speed = WALK_SPEED;
  if (player.flying) speed = isSprinting ? FLY_SPEED * 1.45 : FLY_SPEED;
  else if (isSneaking) speed = SNEAK_SPEED;
  else if (isSprinting) speed = SPRINT_SPEED;
  if (player.inWater) speed *= (player.effects?.dolphins_grace > 0 ? 1.8 : 0.65);
  if (player.inLava) speed *= 0.42;
  if (inCobweb) speed *= 0.28;
  else if (player.onGround && groundDef?.walkMult) speed *= groundDef.walkMult;
  if (player.effects?.speed > 0) speed *= 1.35;

  const targetVx = moveX * speed;
  const targetVz = moveZ * speed;
  let accel = player.onGround || player.flying ? 18.0 : 6.0;
  if (player.onGround && groundDef?.friction != null) {
    accel = 18.0 * groundDef.friction; // Real slippery ice gliding!
  }
  if (!player.gliding) {
    player.vel.x += (targetVx - player.vel.x) * Math.min(1, accel * dt);
    player.vel.z += (targetVz - player.vel.z) * Math.min(1, accel * dt);
  }

  // Stop gliding if player loses Elytra, starts flying, or enters fluid
  if (player.gliding && (!player.hasElytra || player.flying || player.inWater || player.inLava)) {
    player.gliding = false;
  }

  // Trigger Elytra glide mid-air on fresh jump press while falling
  const jumpJustPressed = Boolean(input.jump) && !player._prevJump;
  if (!player.gliding && !player.onGround && !player.flying && !player.inWater && !player.inLava && player.hasElytra && player.vel.y < -0.4 && jumpJustPressed) {
    player.gliding = true;
    events.startedGlide = true;
  }

  const hasLevitation = Boolean(player.effects?.levitation > 0);
  const jumpMult = player.effects?.jump_boost > 0 ? 1 + 0.30 * (player.effectLevels?.jump_boost || 1) : 1;

  // Vertical & horizontal motion (Elytra Aerodynamics vs Normal Physics)
  const cosP = Math.cos(player.pitch || 0);
  const sinP = Math.sin(player.pitch || 0);
  const lookX = -sinY * cosP;
  const lookY = sinP;
  const lookZ = -cosY * cosP;
  const wasGliding = Boolean(player.gliding);

  if (player.gliding) {
    if (player.fireworkBoostTimer > 0) {
      player.fireworkBoostTimer = Math.max(0, player.fireworkBoostTimer - dt);
      const boostSpd = 27.0;
      player.vel.x += (lookX * boostSpd - player.vel.x) * Math.min(1, dt * 6.0);
      player.vel.y += (lookY * boostSpd - player.vel.y) * Math.min(1, dt * 6.0);
      player.vel.z += (lookZ * boostSpd - player.vel.z) * Math.min(1, dt * 6.0);
    } else {
      const horizLen = Math.max(0.001, Math.hypot(lookX, lookZ));
      const dirX = lookX / horizLen;
      const dirZ = lookZ / horizLen;
      const prevHSpd = Math.hypot(player.vel.x, player.vel.z);
      let hSpd = prevHSpd;

      // Gravity & flat-glide sink reduction (authentic Elytra lift)
      player.vel.y += GRAVITY * (-0.36 + 0.28 * cosP * cosP) * dt;

      // Diving / falling converts descent into forward airspeed directly
      if (player.vel.y < 0) {
        const conv = (-player.vel.y) * 0.55 * cosP * cosP * dt;
        hSpd += conv;
        player.vel.y += conv * 0.85;
      }
      if (sinP < 0) {
        hSpd += (-sinP) * 18.0 * dt;
      } else if (sinP > 0) {
        // Pulling up converts horizontal speed into upward climb
        const climb = sinP * hSpd * 0.65 * dt;
        player.vel.y += climb * 2.2;
        hSpd = Math.max(2.0, hSpd - climb * 1.15);
      }

      hSpd = Math.min(32.0, hSpd);
      if (prevHSpd < 0.1) {
        player.vel.x = dirX * hSpd;
        player.vel.z = dirZ * hSpd;
      } else {
        const curDx = player.vel.x / prevHSpd;
        const curDz = player.vel.z / prevHSpd;
        const turn = Math.min(1, dt * 5.0);
        const nx = curDx + (dirX - curDx) * turn;
        const nz = curDz + (dirZ - curDz) * turn;
        const nLen = Math.hypot(nx, nz) || 1;
        player.vel.x = (nx / nLen) * hSpd;
        player.vel.z = (nz / nLen) * hSpd;
      }

      // Gentle aerodynamic drag
      const drag = Math.max(0.85, 1 - 0.12 * dt);
      player.vel.x *= drag;
      player.vel.z *= drag;
      player.vel.y = Math.max(-22, Math.min(18, player.vel.y));
    }
    player.fallStartY = null;
  } else if (player.flying) {
    let vy = 0;
    if (input.jump) vy += FLY_SPEED * 0.8;
    if (input.sneak) vy -= FLY_SPEED * 0.8;
    player.vel.y = vy;
    player.fallStartY = null;
  } else if (hasLevitation) {
    player.vel.y += (2.4 - player.vel.y) * Math.min(1, dt * 6);
    player.fallStartY = null;
  } else if (inCobweb) {
    player.vel.y = input.jump ? 1.8 : Math.max(-1.2, player.vel.y * 0.6 - 2.0 * dt);
    player.fallStartY = null; // MLG cobweb cancels 100% fall damage!
  } else if (onLadder) {
    if (input.jump || input.forward > 0.25) player.vel.y = 3.2;
    else if (input.sneak) player.vel.y = 0;
    else player.vel.y = Math.max(-2.2, player.vel.y - GRAVITY * 0.4 * dt);
    player.fallStartY = null;
  } else if (player.inWater || player.inLava) {
    if (player.inWater && isSprinting && input.forward > 0) {
      // Directional underwater swimming along look pitch
      const swimY = Math.sin(player.pitch || 0) * SWIM_SPEED * 1.35;
      player.vel.y += (swimY - player.vel.y) * Math.min(1, 8 * dt);
    } else {
      player.vel.y -= GRAVITY * 0.25 * dt;
    }
    if (input.jump) {
      player.vel.y = Math.min(SWIM_SPEED * 1.15, player.vel.y + 18 * dt);
    } else if (input.sneak && player.inWater) {
      player.vel.y = Math.max(-SWIM_SPEED, player.vel.y - 12 * dt);
    }
    player.vel.y *= Math.max(0, 1 - 3.0 * dt);
    player.vel.y = Math.max(-3.6, Math.min(4.2, player.vel.y));
    player.fallStartY = null;
  } else {
    if (input.jump && player.onGround) {
      player.vel.y = JUMP_VELOCITY * jumpMult;
      if (isSprinting && (moveX !== 0 || moveZ !== 0)) {
        player.vel.x += moveX * 1.8;
        player.vel.z += moveZ * 1.8;
      }
      player.onGround = false;
      events.jumped = true;
    }
    player.vel.y = Math.max(-42, player.vel.y - GRAVITY * dt);
  }

  // Axis-separated collision with substepping (<= 0.4 blocks/step prevents fall/Elytra tunneling)
  const MAX_STEP = 0.4;
  const wasOnGround = player.onGround;
  const impactVy = player.vel.y;
  const dy = player.vel.y * dt;
  const ySteps = Math.max(1, Math.ceil(Math.abs(dy) / MAX_STEP));
  const yStep = dy / ySteps;
  let yBlocked = false;
  let hitYPos = player.pos.y;
  for (let s = 0; s < ySteps; s++) {
    const testY = player.pos.y + yStep;
    if (!collidesAt(world, player.pos.x, testY, player.pos.z)) {
      player.pos.y = testY;
    } else {
      yBlocked = true;
      hitYPos = testY;
      break;
    }
  }
  const nextY = hitYPos;
  if (!yBlocked) {
    player.onGround = false;
    if (player.vel.y < 0 && player.fallStartY == null && !player.flying && !player.inWater && !inCobweb) {
      player.fallStartY = player.pos.y;
    } else if (player.vel.y > 0 && player.fallStartY != null && player.pos.y > player.fallStartY) {
      player.fallStartY = player.pos.y;
    }
  } else {
    if (dy < 0) {
      const topY = findHighestGroundBelow(world, player.pos.x, nextY, player.pos.z);
      if (topY > -Infinity && !collidesAt(world, player.pos.x, topY, player.pos.z)) {
        player.pos.y = topY;
      } else {
        const hitY = Math.floor(nextY + 1e-4) + 1;
        if (!collidesAt(world, player.pos.x, hitY, player.pos.z)) {
          player.pos.y = hitY;
        }
      }
      const landedOn = world.getBlock(Math.floor(player.pos.x), Math.floor(player.pos.y - 0.08), Math.floor(player.pos.z));
      const landedDef = BLOCK_DEFS[landedOn];

      if (!wasOnGround && impactVy < -3.0) {
        events.landedSpeed = Math.abs(impactVy);
      }

      if (landedDef?.bouncy && !input.sneak && !wasOnGround && impactVy < -2.6) {
        // Slime block trampoline bounce!
        player.vel.y = Math.min(14.5, Math.abs(impactVy) * 0.78);
        player.onGround = false;
        player.fallStartY = null;
        events.bounced = true;
      } else {
        if (wasGliding) {
          player.gliding = false;
          if (Math.abs(impactVy) >= 9.5 && player.mode === 'survival') {
            events.fallDamage = Math.max(1, Math.floor((Math.abs(impactVy) - 8.0) * 0.9));
          }
        } else if (!wasOnGround && player.fallStartY != null && player.mode === 'survival' && !player.inWater && !inCobweb && !hasLevitation) {
          const fallDist = player.fallStartY - player.pos.y;
          if (fallDist > 3.2) {
            const mult = landedDef?.fallMult != null ? landedDef.fallMult : 1.0;
            const dripMult = landedOn === BLOCK.POINTED_DRIPSTONE && (world.getMeta(Math.floor(player.pos.x), Math.floor(player.pos.y - 0.08), Math.floor(player.pos.z)) & 1) === 0 ? 2.0 : 1.0;
            const ffMult = Math.max(0.2, 1 - (player.featherFallingLvl || 0) * 0.12);
            events.fallDamage = Math.floor((fallDist - 3.0) * mult * dripMult * ffMult);
          }
        }
        player.onGround = true;
        player.fallStartY = null;
        player.vel.y = 0;
      }
    } else if (dy > 0) {
      player.pos.y = Math.floor(nextY + PLAYER_HEIGHT - 1e-4) - PLAYER_HEIGHT - 0.001;
      player.vel.y = 0;
    } else {
      player.vel.y = 0;
    }
  }

  // Sneak edge prevention on X and Z
  const hasGroundSupport = (cx, cz) => {
    const checkY = Math.floor(player.pos.y - 0.05);
    const minX = Math.floor(cx - HALF_W + 0.02);
    const maxX = Math.floor(cx + HALF_W - 0.02);
    const minZ = Math.floor(cz - HALF_W + 0.02);
    const maxZ = Math.floor(cz + HALF_W - 0.02);
    for (let bz = minZ; bz <= maxZ; bz++) {
      for (let bx = minX; bx <= maxX; bx++) {
        if (isSolid(world.getBlock(bx, checkY, bz))) return true;
      }
    }
    return false;
  };

  // Axis X (substepped <= 0.4 blocks/step with smooth 0.5-block auto-step onto slabs)
  const dx = player.vel.x * dt;
  const xSteps = Math.max(1, Math.ceil(Math.abs(dx) / MAX_STEP));
  const xStep = dx / xSteps;
  let xBlocked = false;
  let nextX = player.pos.x;
  for (let s = 0; s < xSteps; s++) {
    nextX = player.pos.x + xStep;
    if (!collidesAt(world, nextX, player.pos.y, player.pos.z)) {
      if (isSneaking && player.onGround && !hasGroundSupport(nextX, player.pos.z)) {
        player.vel.x = 0;
        break;
      }
      player.pos.x = nextX;
    } else {
      xBlocked = true;
      break;
    }
  }
  if (xBlocked) {
    if (player.onGround && !collidesAt(world, nextX, player.pos.y + 0.52, player.pos.z)) {
      player.pos.x = nextX;
      player.pos.y += 0.5;
      events.steppedUp = 0.5;
    } else {
      if (
        input.autoJump &&
        player.onGround &&
        !isSneaking &&
        !player.flying &&
        !player.inWater &&
        !player.inLava &&
        !collidesAt(world, nextX, player.pos.y + 1.05, player.pos.z) &&
        !collidesAt(world, player.pos.x, player.pos.y + 1.05, player.pos.z)
      ) {
        player.vel.y = JUMP_VELOCITY * jumpMult;
        player.onGround = false;
        events.jumped = true;
        events.autoJumped = true;
      }
      if (wasGliding && Math.abs(player.vel.x) > 14 && player.mode === 'survival') {
        events.kineticDamage = Math.max(events.kineticDamage, Math.floor((Math.abs(player.vel.x) - 12) * 0.65));
      }
      player.vel.x = 0;
    }
  }

  // Axis Z (substepped <= 0.4 blocks/step with smooth 0.5-block auto-step onto slabs)
  const dz = player.vel.z * dt;
  const zSteps = Math.max(1, Math.ceil(Math.abs(dz) / MAX_STEP));
  const zStep = dz / zSteps;
  let zBlocked = false;
  let nextZ = player.pos.z;
  for (let s = 0; s < zSteps; s++) {
    nextZ = player.pos.z + zStep;
    if (!collidesAt(world, player.pos.x, player.pos.y, nextZ)) {
      if (isSneaking && player.onGround && !hasGroundSupport(player.pos.x, nextZ)) {
        player.vel.z = 0;
        break;
      }
      player.pos.z = nextZ;
    } else {
      zBlocked = true;
      break;
    }
  }
  if (zBlocked) {
    if (player.onGround && !collidesAt(world, player.pos.x, player.pos.y + 0.52, nextZ)) {
      player.pos.z = nextZ;
      player.pos.y += 0.5;
      events.steppedUp = Math.max(events.steppedUp, 0.5);
    } else {
      if (
        input.autoJump &&
        player.onGround &&
        !isSneaking &&
        !player.flying &&
        !player.inWater &&
        !player.inLava &&
        !collidesAt(world, player.pos.x, player.pos.y + 1.05, nextZ) &&
        !collidesAt(world, player.pos.x, player.pos.y + 1.05, player.pos.z)
      ) {
        player.vel.y = JUMP_VELOCITY * jumpMult;
        player.onGround = false;
        events.jumped = true;
        events.autoJumped = true;
      }
      if (wasGliding && Math.abs(player.vel.z) > 14 && player.mode === 'survival') {
        events.kineticDamage = Math.max(events.kineticDamage, Math.floor((Math.abs(player.vel.z) - 12) * 0.65));
      }
      player.vel.z = 0;
    }
  }

  player._prevJump = Boolean(input.jump);
  events.gliding = Boolean(player.gliding);

  // Clamp world bottom
  if (player.pos.y < -6) {
    player.pos.y = -6;
    if (player.mode === 'survival') events.lavaDamage = 20;
  }

  // Footstep block reporting
  const horizDist = Math.hypot(dx, dz);
  if (player.onGround && horizDist > 0.001) {
    player.stepDist = (player.stepDist || 0) + horizDist;
    if (player.stepDist >= (isSprinting ? 1.9 : 1.7)) {
      player.stepDist = 0;
      events.steppedBlock = world.getBlock(
        Math.floor(player.pos.x),
        Math.floor(player.pos.y - 0.1),
        Math.floor(player.pos.z)
      );
    }
  }

  return events;
}

// Fast Amanatides-Woo 3D DDA voxel raycast
export function raycastVoxel(world, origin, dir, maxDist = REACH_DISTANCE) {
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);

  const len = Math.hypot(dir.x, dir.y, dir.z);
  if (len < 1e-8) return { hit: false };
  const dx = dir.x / len;
  const dy = dir.y / len;
  const dz = dir.z / len;

  const stepX = dx > 0 ? 1 : dx < 0 ? -1 : 0;
  const stepY = dy > 0 ? 1 : dy < 0 ? -1 : 0;
  const stepZ = dz > 0 ? 1 : dz < 0 ? -1 : 0;

  const tDeltaX = stepX !== 0 ? Math.abs(1 / dx) : Infinity;
  const tDeltaY = stepY !== 0 ? Math.abs(1 / dy) : Infinity;
  const tDeltaZ = stepZ !== 0 ? Math.abs(1 / dz) : Infinity;

  let tMaxX = stepX > 0 ? (x + 1 - origin.x) * tDeltaX : stepX < 0 ? (origin.x - x) * tDeltaX : Infinity;
  let tMaxY = stepY > 0 ? (y + 1 - origin.y) * tDeltaY : stepY < 0 ? (origin.y - y) * tDeltaY : Infinity;
  let tMaxZ = stepZ > 0 ? (z + 1 - origin.z) * tDeltaZ : stepZ < 0 ? (origin.z - z) * tDeltaZ : Infinity;

  let nx = 0;
  let ny = 0;
  let nz = 0;
  let dist = 0;

  for (let i = 0; i < 64 && dist <= maxDist; i++) {
    if (y >= 0 && y < CHUNK_HEIGHT) {
      const id = world.getBlock(x, y, z);
      if (id !== BLOCK.AIR && !isLiquid(id)) {
        return { hit: true, x, y, z, nx, ny, nz, blockId: id, dist };
      }
    }

    if (tMaxX < tMaxY && tMaxX < tMaxZ) {
      x += stepX;
      dist = tMaxX;
      tMaxX += tDeltaX;
      nx = -stepX;
      ny = 0;
      nz = 0;
    } else if (tMaxY < tMaxZ) {
      y += stepY;
      dist = tMaxY;
      tMaxY += tDeltaY;
      nx = 0;
      ny = -stepY;
      nz = 0;
    } else {
      z += stepZ;
      dist = tMaxZ;
      tMaxZ += tDeltaZ;
      nx = 0;
      ny = 0;
      nz = -stepZ;
    }
  }

  return { hit: false };
}
