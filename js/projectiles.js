import * as THREE from 'three';
import { BLOCK, ITEM } from './constants.js';
import { BLOCK_DEFS, isSolid } from './blocks.js';

export class ProjectileManager {
  constructor(scene, world, cb = {}) {
    this.scene = scene;
    this.world = world;
    this.cb = cb; // { onHitMob, onHitPlayer, onHitBoss, onExplode, onTeleport, onXP, onPickupArrow, onHatchChicken, onParticle, onSound, getBlockMaterials }
    this.entities = [];
    this.sharedArrowGeo = new THREE.BoxGeometry(0.06, 0.06, 0.72);
    this.sharedSphereGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    this.sharedTntGeo = new THREE.BoxGeometry(0.96, 0.96, 0.96);
    this.sharedXpGeo = new THREE.OctahedronGeometry(0.16, 0);
    this.sharedMats = {
      arrow: new THREE.MeshBasicMaterial({ color: 0xd8c8a2 }),
      arrowFlame: new THREE.MeshBasicMaterial({ color: 0xff7722 }),
      pearl: new THREE.MeshBasicMaterial({ color: 0x22c8aa }),
      eye: new THREE.MeshBasicMaterial({ color: 0x38f2c8 }),
      snowball: new THREE.MeshBasicMaterial({ color: 0xf4f8ff }),
      egg: new THREE.MeshBasicMaterial({ color: 0xf2ead6 }),
      fireball: new THREE.MeshBasicMaterial({ color: 0xff5a18 }),
      fireballBig: new THREE.MeshBasicMaterial({ color: 0xffaa33 }),
      xpSmall: new THREE.MeshBasicMaterial({ color: 0x7bff48 }),
      xpBig: new THREE.MeshBasicMaterial({ color: 0xffef5c }),
      tntRed: new THREE.MeshBasicMaterial({ color: 0xcc2c22 }),
      tntWhite: new THREE.MeshBasicMaterial({ color: 0xffffff }),
      anvil: new THREE.MeshBasicMaterial({ color: 0x484c54 }),
      sandFallback: new THREE.MeshBasicMaterial({ color: 0xdcc890 }),
    };
  }

  _spawn(entry) {
    this.scene.add(entry.mesh);
    this.entities.push(entry);
    return entry;
  }

  spawnArrow(origin, dir, speed = 28, opts = {}) {
    const mat = opts.flame ? this.sharedMats.arrowFlame : this.sharedMats.arrow;
    const mesh = new THREE.Mesh(this.sharedArrowGeo, mat);
    mesh.position.copy(origin);
    const vel = dir.clone().normalize().multiplyScalar(speed);
    mesh.lookAt(origin.clone().add(vel));
    return this._spawn({
      kind: 'arrow', mesh, mat: null, pos: origin.clone(), vel,
      owner: opts.owner || 'player',
      dmg: opts.dmg || 6,
      flame: Boolean(opts.flame),
      crit: Boolean(opts.crit),
      stuck: false, age: 0, maxAge: 28,
    });
  }

  spawnEnderPearl(origin, dir, owner = 'player') {
    const mesh = new THREE.Mesh(this.sharedSphereGeo, this.sharedMats.pearl);
    mesh.position.copy(origin);
    return this._spawn({
      kind: 'pearl', mesh, mat: null, pos: origin.clone(),
      vel: dir.clone().normalize().multiplyScalar(22).add(new THREE.Vector3(0, 2.2, 0)),
      owner, age: 0, maxAge: 8,
    });
  }

  spawnEyeOfEnder(origin, targetPos) {
    const mesh = new THREE.Mesh(this.sharedSphereGeo, this.sharedMats.eye);
    mesh.position.copy(origin);
    const toTarget = new THREE.Vector3(targetPos.x - origin.x, 0, targetPos.z - origin.z).normalize();
    return this._spawn({
      kind: 'eye', mesh, mat: null, pos: origin.clone(),
      vel: toTarget.multiplyScalar(6.5).add(new THREE.Vector3(0, 4.2, 0)),
      age: 0, maxAge: 2.4,
    });
  }

  spawnSnowball(origin, dir, kind = 'snowball') {
    const mat = kind === 'egg' ? this.sharedMats.egg : this.sharedMats.snowball;
    const mesh = new THREE.Mesh(this.sharedSphereGeo, mat);
    mesh.position.copy(origin);
    return this._spawn({
      kind, mesh, mat: null, pos: origin.clone(),
      vel: dir.clone().normalize().multiplyScalar(20).add(new THREE.Vector3(0, 1.5, 0)),
      age: 0, maxAge: 6,
    });
  }

  spawnFireball(origin, dir, opts = {}) {
    const explosive = Boolean(opts.explosive);
    const mat = explosive ? this.sharedMats.fireballBig : this.sharedMats.fireball;
    const mesh = new THREE.Mesh(this.sharedSphereGeo, mat);
    mesh.scale.setScalar(explosive ? 2.1 : 1.15);
    mesh.position.copy(origin);
    return this._spawn({
      kind: 'fireball', mesh, mat: null, pos: origin.clone(),
      vel: dir.clone().normalize().multiplyScalar(explosive ? 13 : 16),
      explosive, owner: opts.owner || 'mob', dmg: opts.dmg || 4,
      age: 0, maxAge: 8,
    });
  }

  spawnPrimedTNT(x, y, z, fuse = 2.5, radius = 3.5) {
    const mesh = new THREE.Mesh(this.sharedTntGeo, this.sharedMats.tntRed);
    const pos = new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5);
    mesh.position.copy(pos);
    this.cb.onSound?.('ignite');
    return this._spawn({
      kind: 'tnt', mesh, mat: null, pos,
      vel: new THREE.Vector3((Math.random() - 0.5) * 1.4, 3.8, (Math.random() - 0.5) * 1.4),
      fuse, radius, age: 0, maxAge: fuse + 1,
    });
  }

  spawnFallingBlock(x, y, z, blockId) {
    const mats = this.cb.getBlockMaterials?.(blockId);
    const mat = mats || (blockId === BLOCK.ANVIL ? this.sharedMats.anvil : this.sharedMats.sandFallback);
    const mesh = new THREE.Mesh(this.sharedTntGeo, mat);
    const pos = new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5);
    mesh.position.copy(pos);
    return this._spawn({
      kind: 'falling', blockId, mesh, mat: null,
      pos, startY: y, vel: new THREE.Vector3(0, -1, 0),
      age: 0, maxAge: 10,
    });
  }

  spawnXPOrb(x, y, z, value = 2) {
    const mat = value >= 10 ? this.sharedMats.xpBig : this.sharedMats.xpSmall;
    const mesh = new THREE.Mesh(this.sharedXpGeo, mat);
    const pos = new THREE.Vector3(x, y + 0.35, z);
    mesh.position.copy(pos);
    return this._spawn({
      kind: 'xp', value, mesh, mat: null, pos,
      vel: new THREE.Vector3((Math.random() - 0.5) * 2.5, 2.8 + Math.random() * 1.8, (Math.random() - 0.5) * 2.5),
      age: 0, maxAge: 90,
    });
  }

  deflectNear(origin, dir, range = 3.6) {
    for (const e of this.entities) {
      if (e.kind !== 'fireball') continue;
      if (e.pos.distanceTo(origin) <= range) {
        e.vel.copy(dir).normalize().multiplyScalar(22);
        e.owner = 'player';
        this.cb.onSound?.('shield');
        this.cb.onParticle?.('crit', e.pos.x, e.pos.y, e.pos.z, 8);
        return true;
      }
    }
    return false;
  }

  clearAll() {
    while (this.entities.length > 0) {
      const e = this.entities.pop();
      this.scene.remove(e.mesh);
      e.mat?.dispose?.();
    }
  }

  _removeAt(i) {
    const e = this.entities[i];
    this.scene.remove(e.mesh);
    e.mat?.dispose?.();
    this.entities.splice(i, 1);
  }

  update(dt, player, mobs) {
    const pCenter = new THREE.Vector3(player.pos.x, player.pos.y + 0.9, player.pos.z);

    for (let i = this.entities.length - 1; i >= 0; i--) {
      const e = this.entities[i];
      e.age += dt;
      if (e.age >= e.maxAge) {
        if (e.kind === 'eye') this.cb.onPickupArrow?.(ITEM.EYE_OF_ENDER, e.pos.x, e.pos.y, e.pos.z);
        this._removeAt(i);
        continue;
      }

      if (e.kind === 'xp') {
        const d = e.pos.distanceTo(pCenter);
        if (d < 0.95) {
          this.cb.onXP?.(e.value);
          this._removeAt(i);
          continue;
        }
        if (d < 4.8) {
          const pull = pCenter.clone().sub(e.pos).normalize().multiplyScalar(11.5);
          e.vel.lerp(pull, Math.min(1, dt * 8));
        } else {
          e.vel.y = Math.max(-12, e.vel.y - 16 * dt);
          const below = this.world.getBlock(Math.floor(e.pos.x), Math.floor(e.pos.y - 0.16), Math.floor(e.pos.z));
          if (isSolid(below)) { e.vel.y = 0; e.vel.x *= 0.85; e.vel.z *= 0.85; }
        }
        e.pos.addScaledVector(e.vel, dt);
        e.mesh.position.set(e.pos.x, e.pos.y + Math.sin(e.age * 5) * 0.06, e.pos.z);
        e.mesh.rotation.y += dt * 3.8;
        continue;
      }

      if (e.kind === 'tnt') {
        e.fuse -= dt;
        e.vel.y = Math.max(-24, e.vel.y - 24 * dt);
        const ny = e.pos.y + e.vel.y * dt;
        if (isSolid(this.world.getBlock(Math.floor(e.pos.x), Math.floor(ny - 0.48), Math.floor(e.pos.z)))) {
          e.vel.y = -e.vel.y * 0.25;
          e.vel.x *= 0.7; e.vel.z *= 0.7;
        } else {
          e.pos.y = ny;
        }
        e.pos.x += e.vel.x * dt;
        e.pos.z += e.vel.z * dt;
        e.mesh.position.copy(e.pos);
        const flash = Math.floor(e.age * 10) % 2 === 0;
        e.mesh.material = flash ? this.sharedMats.tntWhite : this.sharedMats.tntRed;
        const pulse = e.fuse < 0.45 ? 1 + (0.45 - e.fuse) * 0.65 : 1;
        e.mesh.scale.setScalar(pulse);
        if (e.fuse <= 0) {
          const ex = e.pos.x, ey = e.pos.y, ez = e.pos.z, r = e.radius;
          this._removeAt(i);
          this.cb.onExplode?.(ex, ey, ez, r);
        }
        continue;
      }

      if (e.kind === 'falling') {
        e.vel.y = Math.max(-28, e.vel.y - 24 * dt);
        const ny = e.pos.y + e.vel.y * dt;
        const bx = Math.floor(e.pos.x), by = Math.floor(ny - 0.5), bz = Math.floor(e.pos.z);
        if (by <= 0 || isSolid(this.world.getBlock(bx, by, bz))) {
          const landY = Math.max(1, by + 1);
          const existing = this.world.getBlock(bx, landY, bz);
          if (!isSolid(existing) && !BLOCK_DEFS[existing]?.halfHeight) {
            this.world.setBlock(bx, landY, bz, e.blockId, true);
          } else {
            this.cb.onPickupArrow?.(e.blockId, bx + 0.5, landY + 0.3, bz + 0.5);
          }
          if (e.blockId === BLOCK.ANVIL && e.startY - landY >= 2) {
            const fallDmg = Math.min(18, Math.floor((e.startY - landY) * 2));
            if (e.pos.distanceTo(pCenter) < 1.2) this.cb.onHitPlayer?.(fallDmg, e.pos.x, e.pos.z, false);
          }
          this._removeAt(i);
          continue;
        }
        e.pos.y = ny;
        e.mesh.position.copy(e.pos);
        continue;
      }

      if (e.kind === 'eye') {
        e.pos.addScaledVector(e.vel, dt);
        e.vel.y *= 0.94;
        e.mesh.position.copy(e.pos);
        if (Math.random() < dt * 16) this.cb.onParticle?.('sparkle', e.pos.x, e.pos.y, e.pos.z, 1);
        continue;
      }

      if (e.kind === 'arrow' && e.stuck) {
        if (e.owner === 'player' && e.pos.distanceTo(pCenter) < 1.35) {
          this.cb.onPickupArrow?.(ITEM.ARROW, e.pos.x, e.pos.y, e.pos.z);
          this._removeAt(i);
        }
        continue;
      }

      // Ballistic integration for arrow, pearl, snowball, egg, fireball
      const grav = e.kind === 'fireball' ? 0 : 18;
      e.vel.y -= grav * dt;
      const prev = e.pos.clone();
      e.pos.addScaledVector(e.vel, dt);
      e.mesh.position.copy(e.pos);
      if (e.kind === 'arrow') {
        e.mesh.lookAt(e.pos.clone().add(e.vel));
        if (e.crit && Math.random() < dt * 24) this.cb.onParticle?.('crit', e.pos.x, e.pos.y, e.pos.z, 1);
        if (e.flame && Math.random() < dt * 24) this.cb.onParticle?.('flame', e.pos.x, e.pos.y, e.pos.z, 1);
      } else if (e.kind === 'pearl' && Math.random() < dt * 18) {
        this.cb.onParticle?.('portal', e.pos.x, e.pos.y, e.pos.z, 1);
      } else if (e.kind === 'fireball' && Math.random() < dt * 18) {
        this.cb.onParticle?.('smoke', e.pos.x, e.pos.y, e.pos.z, 1);
      }

      // Check End Boss / Crystals hit
      if (e.owner === 'player' && this.cb.onHitBoss?.(e.pos, e.dmg || 6)) {
        this._removeAt(i);
        continue;
      }

      // Check mob hits
      let hitMob = false;
      for (const m of mobs) {
        const mc = new THREE.Vector3(m.pos.x, m.pos.y + m.spec.height * 0.55, m.pos.z);
        if (e.pos.distanceTo(mc) <= Math.max(0.65, m.spec.width * 0.65)) {
          if (e.kind === 'arrow' && e.owner === 'skeleton') continue;
          const d = e.kind === 'snowball' ? (m.type === 'blaze' ? 3 : 0.1) : (e.kind === 'egg' ? 0.1 : (e.dmg || 4));
          this.cb.onHitMob?.(m, d, e.vel.clone().normalize(), e.flame);
          if (e.kind === 'fireball' && e.explosive) this.cb.onExplode?.(e.pos.x, e.pos.y, e.pos.z, 2.2);
          if (e.kind === 'egg' && Math.random() < 0.125) this.cb.onHatchChicken?.(e.pos.x, e.pos.y, e.pos.z);
          this._removeAt(i);
          hitMob = true;
          break;
        }
      }
      if (hitMob) continue;

      // Check player hit (enemy arrows / fireballs)
      if (e.owner !== 'player' && e.pos.distanceTo(pCenter) < 0.85) {
        this.cb.onHitPlayer?.(e.dmg || 3, e.pos.x, e.pos.z, e.kind === 'fireball');
        if (e.kind === 'fireball' && e.explosive) this.cb.onExplode?.(e.pos.x, e.pos.y, e.pos.z, 2.2);
        this._removeAt(i);
        continue;
      }

      // Solid block collision
      const bx = Math.floor(e.pos.x), by = Math.floor(e.pos.y), bz = Math.floor(e.pos.z);
      if (by < 0 || isSolid(this.world.getBlock(bx, by, bz))) {
        if (e.kind === 'arrow') {
          e.pos.copy(prev);
          e.mesh.position.copy(e.pos);
          e.stuck = true;
          e.vel.set(0, 0, 0);
        } else if (e.kind === 'pearl') {
          this.cb.onTeleport?.(prev.x, Math.max(2, prev.y), prev.z);
          this._removeAt(i);
        } else if (e.kind === 'fireball') {
          if (e.explosive) this.cb.onExplode?.(prev.x, prev.y, prev.z, 2.2);
          this._removeAt(i);
        } else if (e.kind === 'egg') {
          if (Math.random() < 0.125) this.cb.onHatchChicken?.(prev.x, prev.y, prev.z);
          this._removeAt(i);
        } else {
          this._removeAt(i);
        }
      }
    }
  }
}
