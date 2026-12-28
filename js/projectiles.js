import * as THREE from 'three';
import { BLOCK, ITEM } from './constants.js';
import { BLOCK_DEFS, isSolid } from './blocks.js';
import { AQUATIC_MOBS, getTridentDamage } from './living-world.js';
import { computeWindChargeImpulse } from './trails-trials.js';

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
    this.sharedTridentShaft = new THREE.BoxGeometry(0.08, 0.08, 1.35);
    this.sharedTridentBar = new THREE.BoxGeometry(0.38, 0.08, 0.14);
    this.sharedTridentTipC = new THREE.BoxGeometry(0.08, 0.08, 0.28);
    this.sharedTridentTipS = new THREE.BoxGeometry(0.08, 0.08, 0.22);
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
      witherSkull: new THREE.MeshBasicMaterial({ color: 0x2a242c }),
      witherSkullBlue: new THREE.MeshBasicMaterial({ color: 0x3ec8ff }),
      shulkerBullet: new THREE.MeshBasicMaterial({ color: 0xf4ecff }),
      firework: new THREE.MeshBasicMaterial({ color: 0xff5a5a }),
      trident: new THREE.MeshBasicMaterial({ color: 0x58f0ea }),
      windCharge: new THREE.MeshBasicMaterial({ color: 0xc4f0ff, transparent: true, opacity: 0.85 }),
      spectralArrow: new THREE.MeshBasicMaterial({ color: 0xffe45c }),
    };
  }

  _spawn(entry) {
    this.scene.add(entry.mesh);
    this.entities.push(entry);
    return entry;
  }

  spawnArrow(origin, dir, speed = 28, opts = {}) {
    const mat = opts.spectral ? this.sharedMats.spectralArrow : (opts.flame ? this.sharedMats.arrowFlame : this.sharedMats.arrow);
    const mesh = new THREE.Mesh(this.sharedArrowGeo, mat);
    mesh.position.copy(origin);
    const vel = dir.clone().normalize().multiplyScalar(speed);
    mesh.lookAt(origin.clone().add(vel));
    return this._spawn({
      kind: 'arrow', mesh, mat: null, pos: origin.clone(), vel,
      owner: opts.owner || 'player',
      dmg: opts.dmg || 6,
      flame: Boolean(opts.flame),
      spectral: Boolean(opts.spectral),
      crit: Boolean(opts.crit),
      stuck: false, age: 0, maxAge: 28,
    });
  }

  spawnWindCharge(origin, dir, owner = 'player') {
    const mesh = new THREE.Mesh(this.sharedSphereGeo, this.sharedMats.windCharge);
    mesh.scale.setScalar(1.4);
    mesh.position.copy(origin);
    return this._spawn({
      kind: 'wind_charge', mesh, mat: null, pos: origin.clone(),
      vel: dir.clone().normalize().multiplyScalar(24),
      owner, dmg: 2, age: 0, maxAge: 5,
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

  spawnWitherSkull(origin, dir, opts = {}) {
    const blue = Boolean(opts.blue);
    const mesh = new THREE.Mesh(this.sharedSphereGeo, blue ? this.sharedMats.witherSkullBlue : this.sharedMats.witherSkull);
    mesh.scale.setScalar(1.45);
    mesh.position.copy(origin);
    return this._spawn({
      kind: 'wither_skull', mesh, mat: null, pos: origin.clone(),
      vel: dir.clone().normalize().multiplyScalar(blue ? 13.5 : 18),
      blue, owner: opts.owner || 'wither', dmg: opts.dmg || 6,
      age: 0, maxAge: 7,
    });
  }

  spawnShulkerBullet(origin, opts = {}) {
    const mesh = new THREE.Mesh(this.sharedSphereGeo, this.sharedMats.shulkerBullet);
    mesh.scale.setScalar(0.95);
    mesh.position.copy(origin);
    return this._spawn({
      kind: 'shulker_bullet', mesh, mat: null, pos: origin.clone(),
      vel: new THREE.Vector3(0, 2.5, 0),
      owner: opts.owner || 'shulker', dmg: opts.dmg || 4,
      age: 0, maxAge: 8,
    });
  }

  spawnFirework(origin, dir = new THREE.Vector3(0, 1, 0)) {
    const mesh = new THREE.Mesh(this.sharedSphereGeo, this.sharedMats.firework);
    mesh.scale.setScalar(0.75);
    mesh.position.copy(origin);
    return this._spawn({
      kind: 'firework', mesh, mat: null, pos: origin.clone(),
      vel: dir.clone().normalize().multiplyScalar(14),
      owner: 'player', age: 0, maxAge: 1.1,
    });
  }

  spawnTrident(origin, dir, opts = {}) {
    const group = new THREE.Group();
    const shaft = new THREE.Mesh(this.sharedTridentShaft, this.sharedMats.trident);
    const prongBar = new THREE.Mesh(this.sharedTridentBar, this.sharedMats.trident);
    prongBar.position.z = 0.56;
    const tipC = new THREE.Mesh(this.sharedTridentTipC, this.sharedMats.trident);
    tipC.position.z = 0.78;
    const tipL = new THREE.Mesh(this.sharedTridentTipS, this.sharedMats.trident);
    tipL.position.set(-0.15, 0, 0.72);
    const tipR = tipL.clone(); tipR.position.x = 0.15;
    group.add(shaft, prongBar, tipC, tipL, tipR);
    group.position.copy(origin);
    const vel = dir.clone().normalize().multiplyScalar(opts.speed || 26);
    group.lookAt(origin.clone().add(vel));
    return this._spawn({
      kind: 'trident', mesh: group, mat: null, pos: origin.clone(), vel,
      owner: opts.owner || 'player',
      enchants: opts.enchants || null,
      durability: opts.durability ?? 250,
      customName: opts.customName || null,
      loyalty: opts.enchants?.loyalty || 0,
      channeling: Boolean(opts.enchants?.channeling),
      returning: false,
      stuck: false,
      age: 0, maxAge: 36,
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
    for (let i = this.entities.length - 1; i >= 0; i--) {
      const e = this.entities[i];
      if (e.kind !== 'fireball' && e.kind !== 'shulker_bullet') continue;
      if (e.pos.distanceTo(origin) <= range) {
        if (e.kind === 'shulker_bullet') {
          this.cb.onParticle?.('sparkle', e.pos.x, e.pos.y, e.pos.z, 8);
          this._removeAt(i);
          this.cb.onSound?.('shield');
          return true;
        }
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
        else if (e.kind === 'firework') {
          this.cb.onParticle?.('sparkle', e.pos.x, e.pos.y, e.pos.z, 18);
          this.cb.onParticle?.('crit', e.pos.x, e.pos.y, e.pos.z, 12);
          this.cb.onParticle?.('portal', e.pos.x, e.pos.y, e.pos.z, 10);
          this.cb.onSound?.('ignite');
        }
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

      if (e.kind === 'firework') {
        e.pos.addScaledVector(e.vel, dt);
        e.mesh.position.copy(e.pos);
        if (Math.random() < dt * 28) this.cb.onParticle?.('sparkle', e.pos.x, e.pos.y, e.pos.z, 2);
        continue;
      }

      if (e.kind === 'shulker_bullet') {
        const homing = pCenter.clone().sub(e.pos).normalize().multiplyScalar(6.5);
        e.vel.lerp(homing, Math.min(1, dt * 4.5));
        e.pos.addScaledVector(e.vel, dt);
        e.mesh.position.copy(e.pos);
        e.mesh.rotation.y += dt * 6;
        if (Math.random() < dt * 16) this.cb.onParticle?.('sparkle', e.pos.x, e.pos.y, e.pos.z, 1);
        if (e.pos.distanceTo(pCenter) < 0.85) {
          this.cb.onHitPlayer?.(e.dmg || 4, e.pos.x, e.pos.z, { effect: 'levitation', duration: 8 });
          this._removeAt(i);
          continue;
        }
        const bx = Math.floor(e.pos.x), by = Math.floor(e.pos.y), bz = Math.floor(e.pos.z);
        if (by < 0 || isSolid(this.world.getBlock(bx, by, bz))) this._removeAt(i);
        continue;
      }

      if (e.kind === 'trident' && e.returning) {
        const pull = pCenter.clone().sub(e.pos).normalize().multiplyScalar(24);
        e.vel.copy(pull);
        e.pos.addScaledVector(e.vel, dt);
        e.mesh.position.copy(e.pos);
        e.mesh.lookAt(pCenter);
        if (e.pos.distanceTo(pCenter) < 1.25) {
          this.cb.onReturnTrident?.({ id: ITEM.TRIDENT, count: 1, durability: e.durability, enchants: e.enchants, customName: e.customName });
          this._removeAt(i);
        }
        continue;
      }

      if ((e.kind === 'arrow' || e.kind === 'trident') && e.stuck) {
        if (e.owner === 'player' && e.pos.distanceTo(pCenter) < 1.35) {
          if (e.kind === 'trident') {
            this.cb.onReturnTrident?.({ id: ITEM.TRIDENT, count: 1, durability: e.durability, enchants: e.enchants, customName: e.customName });
          } else {
            this.cb.onPickupArrow?.(ITEM.ARROW, e.pos.x, e.pos.y, e.pos.z);
          }
          this._removeAt(i);
        }
        continue;
      }

      // Ballistic integration for arrow, trident, pearl, snowball, egg, fireball, wither_skull, wind_charge
      const grav = (e.kind === 'fireball' || e.kind === 'wither_skull' || e.kind === 'wind_charge') ? 0 : 18;
      e.vel.y -= grav * dt;
      const prev = e.pos.clone();
      e.pos.addScaledVector(e.vel, dt);
      e.mesh.position.copy(e.pos);
      if (e.kind === 'wind_charge') {
        e.mesh.rotation.y += dt * 12;
        e.mesh.rotation.x += dt * 8;
        if (Math.random() < dt * 22) this.cb.onParticle?.('sparkle', e.pos.x, e.pos.y, e.pos.z, 1);
      } else if (e.kind === 'arrow' || e.kind === 'trident') {
        e.mesh.lookAt(e.pos.clone().add(e.vel));
        if (e.crit && Math.random() < dt * 24) this.cb.onParticle?.('crit', e.pos.x, e.pos.y, e.pos.z, 1);
        if (e.flame && Math.random() < dt * 24) this.cb.onParticle?.('flame', e.pos.x, e.pos.y, e.pos.z, 1);
      } else if (e.kind === 'pearl' && Math.random() < dt * 18) {
        this.cb.onParticle?.('portal', e.pos.x, e.pos.y, e.pos.z, 1);
      } else if ((e.kind === 'fireball' || e.kind === 'wither_skull') && Math.random() < dt * 18) {
        this.cb.onParticle?.('smoke', e.pos.x, e.pos.y, e.pos.z, 1);
      }

      // Check End Boss / Crystals, Wither & Warden hits
      if (e.owner === 'player' && (this.cb.onHitBoss?.(e.pos, e.dmg || 10) || this.cb.onHitWither?.(e.pos, e.dmg || 10) || this.cb.onHitWarden?.(e.pos, e.dmg || 10))) {
        if (e.kind === 'trident' && e.loyalty > 0) {
          e.returning = true;
        } else {
          this._removeAt(i);
        }
        continue;
      }

      // Check mob hits
      let hitMob = false;
      for (const m of mobs) {
        const mc = new THREE.Vector3(m.pos.x, m.pos.y + m.spec.height * 0.55, m.pos.z);
        if (e.pos.distanceTo(mc) <= Math.max(0.65, m.spec.width * 0.65)) {
          if ((e.kind === 'arrow' && e.owner === 'skeleton') || (e.kind === 'trident' && e.owner === 'drowned')) continue;
          let d = e.kind === 'snowball' ? (m.type === 'blaze' ? 3 : 0.1) : (e.kind === 'egg' ? 0.1 : (e.dmg || 4));
          if (e.kind === 'trident') {
            d = getTridentDamage(e.enchants, AQUATIC_MOBS.has(m.type), true);
            if (e.channeling && this.cb.isRaining?.()) {
              d += 6;
              this.cb.onParticle?.('crit', m.pos.x, m.pos.y + 1.5, m.pos.z, 18);
              this.cb.onSound?.('thunder');
            }
          }
          if (e.kind === 'wind_charge') {
            this.cb.onWindBurst?.(e.pos, e.owner);
            this._removeAt(i);
            hitMob = true;
            break;
          }
          this.cb.onHitMob?.(m, d, e.vel.clone().normalize(), e.flame);
          if (e.kind === 'fireball' && e.explosive) this.cb.onExplode?.(e.pos.x, e.pos.y, e.pos.z, 2.2);
          if (e.kind === 'egg' && Math.random() < 0.125) this.cb.onHatchChicken?.(e.pos.x, e.pos.y, e.pos.z);
          if (e.kind === 'trident' && e.loyalty > 0 && e.owner === 'player') {
            e.returning = true;
          } else {
            this._removeAt(i);
          }
          hitMob = true;
          break;
        }
      }
      if (hitMob) continue;

      // Check player hit (enemy arrows / tridents / fireballs / wither skulls)
      if (e.owner !== 'player' && e.pos.distanceTo(pCenter) < 0.85) {
        if (e.kind === 'wither_skull') {
          this.cb.onHitPlayer?.(e.dmg || 6, e.pos.x, e.pos.z, { effect: 'wither', duration: 8 });
          this.cb.onExplode?.(e.pos.x, e.pos.y, e.pos.z, e.blue ? 2.4 : 1.5);
        } else {
          this.cb.onHitPlayer?.(e.kind === 'trident' ? 6 : (e.dmg || 3), e.pos.x, e.pos.z, e.kind === 'fireball');
          if (e.kind === 'fireball' && e.explosive) this.cb.onExplode?.(e.pos.x, e.pos.y, e.pos.z, 2.2);
        }
        this._removeAt(i);
        continue;
      }

      // Solid block collision
      const bx = Math.floor(e.pos.x), by = Math.floor(e.pos.y), bz = Math.floor(e.pos.z);
      if (by < 0 || isSolid(this.world.getBlock(bx, by, bz))) {
        this.cb.onVibration?.(prev.x, prev.y, prev.z, 20, false);
        if (e.kind === 'wind_charge') {
          this.cb.onWindBurst?.(prev, e.owner);
          this._removeAt(i);
          continue;
        }
        if (e.kind === 'trident') {
          if (e.loyalty > 0 && e.owner === 'player') {
            e.returning = true;
          } else {
            e.pos.copy(prev);
            e.mesh.position.copy(e.pos);
            e.stuck = true;
            e.vel.set(0, 0, 0);
          }
        } else if (e.kind === 'arrow') {
          e.pos.copy(prev);
          e.mesh.position.copy(e.pos);
          e.stuck = true;
          e.vel.set(0, 0, 0);
        } else if (e.kind === 'pearl') {
          this.cb.onTeleport?.(prev.x, Math.max(2, prev.y), prev.z);
          this._removeAt(i);
        } else if (e.kind === 'wither_skull') {
          this.cb.onExplode?.(prev.x, prev.y, prev.z, e.blue ? 2.4 : 1.5);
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
