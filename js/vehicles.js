import * as THREE from 'three';
import { BLOCK, ITEM } from './constants.js';
import { BLOCK_DEFS, isSolid } from './blocks.js';

function createBoatMesh() {
  const g = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ color: 0x9b6e39 });
  const dark = new THREE.MeshLambertMaterial({ color: 0x6c4a22 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 1.55), wood);
  base.position.y = 0.12;
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 1.55), wood);
  sideL.position.set(-0.52, 0.34, 0);
  const sideR = sideL.clone(); sideR.position.x = 0.52;
  const front = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.36, 0.14), wood);
  front.position.set(0, 0.34, -0.72);
  const back = front.clone(); back.position.z = 0.72;
  const oarL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.15), dark);
  oarL.position.set(-0.72, 0.44, 0.1); oarL.rotation.y = 0.35;
  const oarR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.15), dark);
  oarR.position.set(0.72, 0.44, 0.1); oarR.rotation.y = -0.35;
  g.add(base, sideL, sideR, front, back, oarL, oarR);
  return { group: g, oarL, oarR };
}

function createMinecartMesh() {
  const g = new THREE.Group();
  const steel = new THREE.MeshLambertMaterial({ color: 0x8a929e });
  const dark = new THREE.MeshLambertMaterial({ color: 0x464c56 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 1.12), dark);
  floor.position.y = 0.18;
  const l = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.52, 1.12), steel);
  l.position.set(-0.42, 0.46, 0);
  const r = l.clone(); r.position.x = 0.42;
  const f = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.52, 0.1), steel);
  f.position.set(0, 0.46, -0.52);
  const b = f.clone(); b.position.z = 0.52;
  g.add(floor, l, r, f, b);
  return { group: g };
}

export class VehicleManager {
  constructor(scene, world, cb = {}) {
    this.scene = scene;
    this.world = world;
    this.cb = cb; // { onDrop, onParticle }
    this.vehicles = [];
    this.nextId = 1;
  }

  spawnBoat(x, y, z) {
    const { group, oarL, oarR } = createBoatMesh();
    group.position.set(x, y, z);
    this.scene.add(group);
    const v = { id: this.nextId++, kind: 'boat', group, oarL, oarR, pos: new THREE.Vector3(x, y, z), vel: new THREE.Vector3(), yaw: 0, phase: 0 };
    this.vehicles.push(v);
    return v;
  }

  spawnMinecart(x, y, z) {
    const { group } = createMinecartMesh();
    group.position.set(x, y, z);
    this.scene.add(group);
    const v = { id: this.nextId++, kind: 'minecart', group, pos: new THREE.Vector3(x, y, z), vel: new THREE.Vector3(), yaw: 0, phase: 0 };
    this.vehicles.push(v);
    return v;
  }

  raycastHit(origin, dir, maxDist = 4.2) {
    let best = null, bestD = maxDist;
    const tmp = new THREE.Vector3();
    for (const v of this.vehicles) {
      tmp.set(v.pos.x, v.pos.y + 0.4, v.pos.z).sub(origin);
      const proj = tmp.dot(dir);
      if (proj < 0 || proj > bestD) continue;
      const perpSq = tmp.lengthSq() - proj * proj;
      if (perpSq <= 0.9 * 0.9) { bestD = proj; best = v; }
    }
    return best;
  }

  remove(v, dropItem = true) {
    this.scene.remove(v.group);
    const disposed = new Set();
    v.group.traverse((child) => {
      if (child.geometry && !disposed.has(child.geometry)) {
        disposed.add(child.geometry);
        child.geometry.dispose();
      }
      if (child.material && !disposed.has(child.material)) {
        disposed.add(child.material);
        child.material.dispose?.();
      }
    });
    const idx = this.vehicles.indexOf(v);
    if (idx !== -1) this.vehicles.splice(idx, 1);
    if (dropItem) this.cb.onDrop?.(v.kind === 'boat' ? ITEM.OAK_BOAT : ITEM.MINECART, 1, v.pos.x, v.pos.y + 0.3, v.pos.z);
  }

  clearAll() {
    while (this.vehicles.length > 0) this.remove(this.vehicles[0], false);
  }

  update(dt, player, input) {
    for (const v of this.vehicles) {
      const rider = player.riding === v;
      if (v.kind === 'boat') {
        const bx = Math.floor(v.pos.x), bz = Math.floor(v.pos.z);
        const atWater = this.world.getBlock(bx, Math.floor(v.pos.y), bz) === BLOCK.WATER;
        const belowWater = this.world.getBlock(bx, Math.floor(v.pos.y - 0.35), bz) === BLOCK.WATER;
        if (atWater) v.pos.y += Math.min(0.4, (Math.floor(v.pos.y) + 0.78 - v.pos.y) * dt * 7);
        else if (!belowWater && !isSolid(this.world.getBlock(bx, Math.floor(v.pos.y - 0.08), bz))) {
          v.pos.y -= 10 * dt;
        }
        if (rider) {
          v.yaw -= input.strafe * dt * 2.2;
          const speed = atWater || belowWater ? 8.5 : 1.8;
          const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
          const tvx = fx * input.forward * speed;
          const tvz = fz * input.forward * speed;
          v.vel.x += (tvx - v.vel.x) * Math.min(1, dt * 4.5);
          v.vel.z += (tvz - v.vel.z) * Math.min(1, dt * 4.5);
          if (Math.abs(input.forward) > 0.1) {
            v.phase += dt * 7;
            if (atWater && Math.random() < dt * 12) this.cb.onParticle?.('bubble', v.pos.x, v.pos.y + 0.1, v.pos.z, 1);
          }
        } else {
          v.vel.x *= Math.max(0, 1 - dt * 3.5);
          v.vel.z *= Math.max(0, 1 - dt * 3.5);
        }
        if (v.oarL && v.oarR) {
          const swing = Math.sin(v.phase) * 0.45;
          v.oarL.rotation.x = swing;
          v.oarR.rotation.x = swing;
        }
        const nx = v.pos.x + v.vel.x * dt;
        const nz = v.pos.z + v.vel.z * dt;
        if (!isSolid(this.world.getBlock(Math.floor(nx), Math.floor(v.pos.y + 0.3), Math.floor(v.pos.z)))) v.pos.x = nx;
        else v.vel.x = 0;
        if (!isSolid(this.world.getBlock(Math.floor(v.pos.x), Math.floor(v.pos.y + 0.3), Math.floor(nz)))) v.pos.z = nz;
        else v.vel.z = 0;
      } else {
        // Minecart snaps onto RAIL / POWERED_RAIL
        const bx = Math.floor(v.pos.x), by = Math.floor(v.pos.y + 0.1), bz = Math.floor(v.pos.z);
        const railHere = this.world.getBlock(bx, by, bz);
        const onRail = Boolean(BLOCK_DEFS[railHere]?.rail);
        if (onRail) {
          v.pos.y = by + 0.05;
          const boosted = railHere === BLOCK.POWERED_RAIL && (this.world.getPower(bx, by, bz) > 0 ||
            this.world.getBlock(bx + 1, by, bz) === BLOCK.REDSTONE_TORCH ||
            this.world.getBlock(bx - 1, by, bz) === BLOCK.REDSTONE_TORCH ||
            this.world.getBlock(bx, by, bz + 1) === BLOCK.REDSTONE_TORCH ||
            this.world.getBlock(bx, by, bz - 1) === BLOCK.REDSTONE_TORCH);
          const eastWest = BLOCK_DEFS[this.world.getBlock(bx + 1, by, bz)]?.rail || BLOCK_DEFS[this.world.getBlock(bx - 1, by, bz)]?.rail;
          if (eastWest) {
            v.pos.z += (bz + 0.5 - v.pos.z) * Math.min(1, dt * 10);
            if (rider) v.vel.x += (-Math.sin(player.yaw) * input.forward) * 14 * dt;
            if (boosted && Math.abs(v.vel.x) > 0.2) v.vel.x = Math.sign(v.vel.x) * Math.min(10.5, Math.abs(v.vel.x) + 12 * dt);
            v.yaw = v.vel.x >= 0 ? -Math.PI / 2 : Math.PI / 2;
          } else {
            v.pos.x += (bx + 0.5 - v.pos.x) * Math.min(1, dt * 10);
            if (rider) v.vel.z += (-Math.cos(player.yaw) * input.forward) * 14 * dt;
            if (boosted && Math.abs(v.vel.z) > 0.2) v.vel.z = Math.sign(v.vel.z) * Math.min(10.5, Math.abs(v.vel.z) + 12 * dt);
            v.yaw = v.vel.z >= 0 ? Math.PI : 0;
          }
          v.vel.x *= Math.max(0, 1 - dt * (boosted ? 0.2 : 0.85));
          v.vel.z *= Math.max(0, 1 - dt * (boosted ? 0.2 : 0.85));
        } else {
          if (!isSolid(this.world.getBlock(bx, Math.floor(v.pos.y - 0.08), bz))) v.pos.y -= 14 * dt;
          v.vel.multiplyScalar(Math.max(0, 1 - dt * 3));
        }
        const nx = v.pos.x + v.vel.x * dt;
        const nz = v.pos.z + v.vel.z * dt;
        if (!isSolid(this.world.getBlock(Math.floor(nx), Math.floor(v.pos.y + 0.35), Math.floor(v.pos.z)))) v.pos.x = nx;
        else v.vel.x = 0;
        if (!isSolid(this.world.getBlock(Math.floor(v.pos.x), Math.floor(v.pos.y + 0.35), Math.floor(nz)))) v.pos.z = nz;
        else v.vel.z = 0;
      }

      v.group.position.copy(v.pos);
      v.group.rotation.y = v.yaw;
      if (rider) {
        player.pos.x = v.pos.x;
        player.pos.y = v.pos.y + 0.28;
        player.pos.z = v.pos.z;
        player.vel.set ? player.vel.set(0, 0, 0) : (player.vel.x = 0, player.vel.y = 0, player.vel.z = 0);
        player.onGround = true;
        player.fallStartY = null;
      }
    }
  }
}
