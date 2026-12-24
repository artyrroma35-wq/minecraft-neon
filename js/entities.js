import * as THREE from 'three';
import { BLOCK, CHUNK_HEIGHT, ITEM } from './constants.js';
import { getDef, isLiquid, isSolid } from './blocks.js';
import { instantiateMobRig, preloadAllModels } from './mob-assets.js';

const MOB_SPECS = {
  pig: {
    hostile: false, hp: 10, speed: 1.7, dmg: 0, width: 0.85, height: 0.9, shadowScale: 1.15,
    drops: [{ id: ITEM.RAW_PORK, min: 1, max: 3 }], xp: 2,
  },
  cow: {
    hostile: false, hp: 10, speed: 1.6, dmg: 0, width: 0.9, height: 1.4, shadowScale: 1.25,
    drops: [{ id: ITEM.RAW_BEEF, min: 1, max: 3 }], xp: 2,
  },
  sheep: {
    hostile: false, hp: 8, speed: 1.7, dmg: 0, width: 0.85, height: 1.3, shadowScale: 1.22,
    drops: [{ id: BLOCK.WOOL_WHITE, min: 1, max: 2 }], xp: 2,
  },
  chicken: {
    hostile: false, hp: 4, speed: 2.0, dmg: 0, width: 0.5, height: 0.78, shadowScale: 1.12,
    drops: [{ id: ITEM.RAW_CHICKEN, min: 1, max: 1 }, { id: ITEM.FEATHER, min: 0, max: 2 }], xp: 1,
  },
  zombie: {
    hostile: true, hp: 20, speed: 2.35, dmg: 3, width: 0.6, height: 1.95, shadowScale: 1.15,
    drops: [{ id: ITEM.ROTTEN_FLESH, min: 1, max: 2 }], xp: 5, burnsInDay: true,
  },
  skeleton: {
    hostile: true, hp: 18, speed: 2.5, dmg: 3, width: 0.55, height: 1.95, shadowScale: 1.15,
    drops: [{ id: ITEM.BONE, min: 1, max: 2 }], xp: 5, burnsInDay: true,
  },
  creeper: {
    hostile: true, hp: 20, speed: 2.45, dmg: 0, width: 0.6, height: 1.7, shadowScale: 1.18,
    drops: [{ id: ITEM.GUNPOWDER, min: 1, max: 2 }], xp: 5, isCreeper: true,
  },
  spider: {
    hostile: true, hp: 16, speed: 3.1, dmg: 2, width: 1.35, height: 0.88, shadowScale: 1.28,
    drops: [{ id: ITEM.STRING, min: 1, max: 2 }], xp: 4,
  },
};

let cachedShadowTex = null;
function getMobShadowTex() {
  if (cachedShadowTex) return cachedShadowTex;
  const c = document.createElement('canvas');
  c.width = 32; c.height = 32;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 2, 16, 16, 15);
  g.addColorStop(0, 'rgba(0,0,0,0.46)');
  g.addColorStop(0.62, 'rgba(0,0,0,0.20)');
  g.addColorStop(1, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  cachedShadowTex = new THREE.CanvasTexture(c);
  return cachedShadowTex;
}

function createShadowDisc(spec) {
  const shadowMat = new THREE.MeshBasicMaterial({
    map: getMobShadowTex(),
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const shadowGeom = new THREE.PlaneGeometry(spec.width * spec.shadowScale, spec.width * spec.shadowScale);
  const shadow = new THREE.Mesh(shadowGeom, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  return { shadow, shadowGeom, shadowMat };
}

function applyEmissiveState(mob, overrideHex = null, overrideIntensity = 0.85) {
  if (!mob.matStates) return;
  for (const st of mob.matStates) {
    if (!st.mat.emissive) continue;
    if (overrideHex != null) {
      st.mat.emissive.setHex(overrideHex);
      st.mat.emissiveIntensity = overrideIntensity;
    } else {
      st.mat.emissive.copy(st.baseEmissive);
      st.mat.emissiveIntensity = st.baseEmissiveIntensity;
    }
  }
}

function attachRigToMob(mob) {
  const rig = instantiateMobRig(mob.type);
  if (!rig) return false;
  if (mob.modelRoot) mob.group.remove(mob.modelRoot);
  mob.modelRoot = rig.modelRoot;
  mob.group.add(rig.modelRoot);
  mob.allMats = rig.allMats;
  mob.matStates = rig.matStates;
  mob.rig = rig;
  mob.isGlb = true;
  return true;
}

function animateMobRig(m, dt, spd, inAir = false) {
  const rig = m.rig;
  if (!rig) return;
  const moving = spd > 0.16;
  const phaseRate = m.type === 'spider' ? 4.8 : m.type === 'chicken' ? 5.2 : 3.8;
  if (moving) m.walkPhase += dt * Math.min(11, Math.max(2.0, spd * phaseRate));
  m.idlePhase = (m.idlePhase || 0) + dt;

  const rest = rig.restRot;
  const setRotX = (node, offset) => {
    if (!node) return;
    const base = rest.get(node);
    node.rotation.x = (base ? base.x : 0) + offset;
  };
  const setRotZ = (node, offset) => {
    if (!node) return;
    const base = rest.get(node);
    node.rotation.z = (base ? base.z : 0) + offset;
  };
  const setRotY = (node, offset) => {
    if (!node) return;
    const base = rest.get(node);
    node.rotation.y = (base ? base.y : 0) + offset;
  };

  // Subtle living head motion
  if (rig.head) {
    const breath = Math.sin(m.idlePhase * 1.9 + m.id * 1.3);
    const lookYaw = Math.sin(m.idlePhase * 0.65 + m.id * 2.1) * (moving ? 0.08 : 0.14);
    const nod = breath * 0.03 + (moving && m.type === 'chicken' ? Math.abs(Math.sin(m.walkPhase)) * 0.12 : 0);
    setRotX(rig.head, nod);
    setRotY(rig.head, lookYaw);
  }

  if (m.type === 'spider') {
    const amp = moving ? 0.24 : 0.025;
    for (let i = 0; i < rig.spiderLeftLegs.length; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const swing = Math.sin(m.walkPhase + i * 1.15) * amp * side;
      const lift = Math.max(0, Math.cos(m.walkPhase + i * 1.15)) * (moving ? 0.16 : 0.01);
      setRotY(rig.spiderLeftLegs[i], swing);
      setRotZ(rig.spiderLeftLegs[i], lift);
    }
    for (let i = 0; i < rig.spiderRightLegs.length; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const swing = Math.sin(m.walkPhase + i * 1.15 + Math.PI) * amp * side;
      const lift = Math.max(0, Math.cos(m.walkPhase + i * 1.15 + Math.PI)) * (moving ? 0.16 : 0.01);
      setRotY(rig.spiderRightLegs[i], swing);
      setRotZ(rig.spiderRightLegs[i], -lift);
    }
  } else if (m.type === 'chicken') {
    const legAmp = moving ? 0.62 : 0;
    rig.legs.forEach((leg, idx) => {
      setRotX(leg, Math.sin(m.walkPhase + idx * Math.PI) * legAmp);
    });
    if (rig.wings.length === 2) {
      const flap = inAir ? 0.55 + Math.abs(Math.sin(m.idlePhase * 15)) * 0.65 : (moving ? 0.08 + Math.abs(Math.sin(m.walkPhase)) * 0.10 : 0.02);
      setRotZ(rig.wings[0], -flap);
      setRotZ(rig.wings[1], flap);
    }
  } else if (m.type === 'zombie' || m.type === 'skeleton') {
    const legAmp = moving ? 0.62 : 0;
    rig.legs.forEach((leg, idx) => {
      setRotX(leg, Math.sin(m.walkPhase + idx * Math.PI) * legAmp);
    });
    if (rig.arms.length === 2) {
      const sway = Math.sin(m.idlePhase * 2.1 + m.id) * 0.06;
      const attackKick = m.attackCooldown > 0.72 ? Math.sin(((m.attackCooldown - 0.72) / 0.33) * Math.PI) * 0.55 : 0;
      setRotX(rig.arms[0], sway - attackKick);
      setRotX(rig.arms[1], -sway - attackKick);
    }
  } else {
    // Diagonal hip-pivoted gait for quadrupeds (pig, cow, sheep) and creeper
    const legAmp = moving ? (m.type === 'creeper' ? 0.56 : 0.48) : 0;
    rig.legs.forEach((leg, idx) => {
      // rig.legs ordered [FL, BR, FR, BL] so diagonal pairs stay synchronized
      const phase = idx < 2 ? 0 : Math.PI;
      setRotX(leg, Math.sin(m.walkPhase + phase) * legAmp);
    });
  }
}

export class MobManager {
  constructor(scene, world, callbacks = {}) {
    this.scene = scene;
    this.world = world;
    this.callbacks = callbacks; // { onDrop, onPlayerDamage, onExplode, onSound, onXP }
    this.mobs = [];
    this.nextMobId = 1;
    this.spawnTimer = 1.5;
    this.maxMobs = 22;
    this.remoteMode = false;
    this.frozen = false;

    // Dedicated calibrated hemisphere + directional light synced to SkySystem for glTF PBR mobs
    this.hemiLight = new THREE.HemisphereLight(0xd4e8ff, 0x62704e, 0.85);
    scene.add(this.hemiLight);
    this.dirLight = new THREE.DirectionalLight(0xfff6e5, 0.90);
    this.dirLight.position.set(22, 40, 18);
    scene.add(this.dirLight);

    // Preload all .glb models immediately and hot-swap any mob spawned before completion
    this.modelsReadyPromise = preloadAllModels().then(() => {
      for (const m of this.mobs) {
        if (!m.isGlb) attachRigToMob(m);
      }
      return true;
    });
  }

  updateLighting(sky) {
    if (!sky) return;
    const si = Math.max(0.08, sky.skyIntensity ?? 1.0);
    // Noticeable night drop so mobs darken naturally with terrain while Spider eyes glow!
    const nightScale = si < 0.35 ? si * 0.62 : si;
    this.hemiLight.intensity = Math.max(0.09, nightScale * 0.86);
    this.hemiLight.color.copy(sky.zenithColor || new THREE.Color(0xcbe2ff)).lerp(new THREE.Color(0xffffff), 0.56);
    this.hemiLight.groundColor.setRGB(0.24 * nightScale, 0.28 * nightScale, 0.20 * nightScale);

    this.dirLight.intensity = Math.max(0.05, nightScale * 1.05);
    this.dirLight.color.copy(sky.sunColor || new THREE.Color(0xfff6e5)).lerp(new THREE.Color(0xffffff), 0.20);
    if (sky.sunDir) {
      this.dirLight.position.set(sky.sunDir.x * 40, Math.max(8, sky.sunDir.y * 40), sky.sunDir.z * 40);
    }
  }

  setLightLevel(skyIntensity) {
    const si = Math.max(0.14, skyIntensity);
    this.hemiLight.intensity = Math.max(0.18, si * 0.92);
    this.dirLight.intensity = Math.max(0.08, si * 1.10);
  }

  setFrozen(val) {
    this.frozen = Boolean(val);
  }

  spawnMob(type, x, y, z, fixedId = null, opts = null) {
    const spec = MOB_SPECS[type];
    if (!spec) return null;
    const group = new THREE.Group();
    const { shadow, shadowGeom, shadowMat } = createShadowDisc(spec);
    group.add(shadow);
    group.position.set(x, y, z);
    this.scene.add(group);

    const id = fixedId != null ? fixedId : this.nextMobId++;
    if (fixedId != null && fixedId >= this.nextMobId) this.nextMobId = fixedId + 1;
    const yaw = opts && typeof opts.yaw === 'number' ? opts.yaw : Math.random() * Math.PI * 2;
    group.rotation.y = yaw;

    const mob = {
      id,
      type,
      spec,
      group,
      shadow,
      shadowGeom,
      shadowMat,
      modelRoot: null,
      rig: null,
      isGlb: false,
      allMats: [],
      matStates: [],
      pos: new THREE.Vector3(x, y, z),
      targetPos: new THREE.Vector3(x, y, z),
      vel: new THREE.Vector3(),
      yaw,
      targetYaw: yaw,
      hp: spec.hp,
      hitFlash: 0,
      fleeTimer: 0,
      wanderTimer: 1 + Math.random() * 4,
      attackCooldown: 0,
      walkPhase: Math.random() * 6,
      idlePhase: Math.random() * 6,
      fuseTimer: 0,
      hissed: false,
      onGround: true,
      moving: false,
    };

    attachRigToMob(mob);
    this.mobs.push(mob);
    return mob;
  }

  getMobById(id) {
    return this.mobs.find((m) => m.id === id) || null;
  }

  exportSnapshot() {
    return this.mobs.map((m) => ({
      i: m.id,
      t: m.type,
      x: Math.round(m.pos.x * 100) / 100,
      y: Math.round(m.pos.y * 100) / 100,
      z: Math.round(m.pos.z * 100) / 100,
      yaw: Math.round(m.yaw * 100) / 100,
      hp: Math.round(m.hp),
      f: Math.round(m.fuseTimer * 100) / 100,
      h: m.hitFlash > 0 ? 1 : 0,
    }));
  }

  applyRemoteSnapshot(list) {
    if (!Array.isArray(list)) return;
    const alive = new Set();
    for (const s of list) {
      alive.add(s.i);
      let m = this.getMobById(s.i);
      if (!m) {
        m = this.spawnMob(s.t, s.x, s.y, s.z, s.i, { yaw: s.yaw });
        if (!m) continue;
      }
      m.targetPos.set(s.x, s.y, s.z);
      m.targetYaw = s.yaw;
      m.hp = s.hp;
      m.fuseTimer = s.f || 0;
      if (s.h) m.hitFlash = 0.22;
    }
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      if (!alive.has(this.mobs[i].id)) this._removeMob(this.mobs[i]);
    }
  }

  updateRemote(dt) {
    const a = Math.min(1, dt * 12);
    for (const m of this.mobs) {
      const px = m.pos.x;
      const pz = m.pos.z;
      m.pos.lerp(m.targetPos, a);
      let diff = ((m.targetYaw - m.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diff < -Math.PI) diff += Math.PI * 2;
      m.yaw += diff * a;
      m.group.position.copy(m.pos);
      m.group.rotation.y = m.yaw;
      const spd = Math.hypot(m.pos.x - px, m.pos.z - pz) / Math.max(0.001, dt);
      animateMobRig(m, dt, spd, false);

      if (m.spec.isCreeper && m.fuseTimer > 0.1) {
        const pulse = 1 + Math.sin(m.fuseTimer * 28) * 0.14;
        m.group.scale.set(pulse, 1 + m.fuseTimer * 0.16, pulse);
      } else {
        m.group.scale.set(1, 1, 1);
      }

      if (m.hitFlash > 0) {
        m.hitFlash = Math.max(0, m.hitFlash - dt);
        applyEmissiveState(m, 0x991616, 0.9);
      } else if (m.spec.isCreeper && m.fuseTimer > 0.1 && Math.floor(m.fuseTimer * 12) % 2 === 0) {
        applyEmissiveState(m, 0xffffff, 0.9);
      } else {
        applyEmissiveState(m, null);
      }
    }
  }

  raycastHitMob(origin, dir, maxDist = 4.2) {
    let best = null;
    let bestDist = maxDist;
    const tmp = new THREE.Vector3();
    for (const m of this.mobs) {
      tmp.set(m.pos.x, m.pos.y + m.spec.height * 0.55, m.pos.z).sub(origin);
      const proj = tmp.dot(dir);
      if (proj < 0 || proj > bestDist) continue;
      const perpSq = tmp.lengthSq() - proj * proj;
      const hitRadius = Math.max(0.55, m.spec.width * 0.72);
      if (perpSq <= hitRadius * hitRadius) {
        bestDist = proj;
        best = m;
      }
    }
    return best;
  }

  damageMob(mob, amount, knockDir = null) {
    if (!mob || mob.hp <= 0) return;
    mob.hp -= amount;
    mob.hitFlash = 0.25;
    if (!mob.spec.hostile) mob.fleeTimer = 4.5;
    if (knockDir) {
      mob.vel.x = knockDir.x * 6.5;
      mob.vel.z = knockDir.z * 6.5;
      mob.vel.y = 4.2;
      mob.yaw = Math.atan2(-knockDir.x, -knockDir.z);
    }
    this.callbacks.onSound?.('attack');
    if (mob.hp <= 0) {
      for (const d of mob.spec.drops) {
        const cnt = d.min + Math.floor(Math.random() * (d.max - d.min + 1));
        if (cnt > 0) this.callbacks.onDrop?.(d.id, cnt, mob.pos.x, mob.pos.y + 0.4, mob.pos.z);
      }
      this.callbacks.onXP?.(mob.spec.xp);
      this._removeMob(mob);
    }
  }

  _removeMob(mob) {
    this.scene.remove(mob.group);
    // Dispose ONLY per-instance cloned materials & contact shadow mesh (NEVER shared GLB template geometry or textures!)
    for (const mat of mob.allMats) mat.dispose();
    if (mob.shadowGeom) mob.shadowGeom.dispose();
    if (mob.shadowMat) mob.shadowMat.dispose();
    const idx = this.mobs.indexOf(mob);
    if (idx !== -1) this.mobs.splice(idx, 1);
  }

  clearAll() {
    while (this.mobs.length > 0) this._removeMob(this.mobs[0]);
  }

  update(dt, player, isNight) {
    if (this.remoteMode) {
      this.updateRemote(dt);
      return;
    }

    if (this.frozen) {
      for (const m of this.mobs) {
        m.group.position.copy(m.pos);
        m.group.rotation.y = m.yaw;
        animateMobRig(m, dt, 0, false);
        applyEmissiveState(m, m.hitFlash > 0 ? 0x991616 : null, 0.9);
      }
      return;
    }

    // 1. Periodic spawning
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.mobs.length < this.maxMobs) {
      this.spawnTimer = 2.6;
      const angle = Math.random() * Math.PI * 2;
      const dist = 16 + Math.random() * 24;
      const sx = Math.floor(player.pos.x + Math.cos(angle) * dist);
      const sz = Math.floor(player.pos.z + Math.sin(angle) * dist);
      if (this.world.getChunk(Math.floor(sx / 16), Math.floor(sz / 16))) {
        const sy = this.world.getSurfaceY(sx, sz);
        const ground = this.world.getBlock(sx, sy - 1, sz);
        if (sy > 2 && sy < CHUNK_HEIGHT - 3 && isSolid(ground) && !isLiquid(this.world.getBlock(sx, sy, sz))) {
          const light = this.world.getLight(sx, sy, sz);
          if (isNight || (light.sky <= 7 && light.block <= 7)) {
            const types = ['zombie', 'skeleton', 'creeper', 'spider'];
            this.spawnMob(types[Math.floor(Math.random() * types.length)], sx + 0.5, sy, sz + 0.5);
          } else if (ground === BLOCK.GRASS) {
            const types = ['pig', 'cow', 'sheep', 'chicken'];
            this.spawnMob(types[Math.floor(Math.random() * types.length)], sx + 0.5, sy, sz + 0.5);
          }
        }
      }
    }

    // 2. Step each mob
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i];
      const dxp = player.pos.x - m.pos.x;
      const dzp = player.pos.z - m.pos.z;
      const dyp = player.pos.y - m.pos.y;
      const dist = Math.hypot(dxp, dzp);

      // Despawn very distant mobs
      if (dist > 64) {
        this._removeMob(m);
        continue;
      }

      // Daylight burn for zombies/skeletons
      if (m.spec.burnsInDay && !isNight && this.world.getSkyLight(Math.floor(m.pos.x), Math.floor(m.pos.y + 1), Math.floor(m.pos.z)) >= 14) {
        m.hitFlash = 0.2;
        m.hp -= dt * 2.2;
        if (m.hp <= 0) {
          this.damageMob(m, 1);
          continue;
        }
      }

      // AI target velocity
      let moveSpeed = 0;
      if (m.spec.hostile && player.mode === 'survival' && dist < 18) {
        m.yaw = Math.atan2(dxp, dzp);
        moveSpeed = m.spec.speed;

        if (m.spec.isCreeper) {
          if (dist < 3.4) {
            moveSpeed = dist < 1.8 ? 0 : m.spec.speed * 0.4;
            if (!m.hissed) {
              m.hissed = true;
              this.callbacks.onSound?.('hiss');
            }
            m.fuseTimer += dt;
            const pulse = 1 + Math.sin(m.fuseTimer * 28) * 0.14;
            m.group.scale.set(pulse, 1 + m.fuseTimer * 0.16, pulse);
            if (m.fuseTimer >= 1.45) {
              const ex = m.pos.x, ey = m.pos.y + 0.5, ez = m.pos.z;
              this._removeMob(m);
              this.callbacks.onExplode?.(ex, ey, ez, 3.2);
              continue;
            }
          } else {
            m.fuseTimer = Math.max(0, m.fuseTimer - dt * 1.5);
            m.hissed = false;
            m.group.scale.set(1, 1, 1);
          }
        } else {
          m.attackCooldown = Math.max(0, m.attackCooldown - dt);
          if (dist < 1.55 && Math.abs(dyp) < 1.8 && m.attackCooldown <= 0) {
            m.attackCooldown = 1.05;
            this.callbacks.onPlayerDamage?.(m.spec.dmg, m.pos.x, m.pos.z);
          }
        }
      } else {
        m.wanderTimer -= dt;
        if (m.fleeTimer > 0) {
          m.fleeTimer -= dt;
          moveSpeed = m.spec.speed * 1.6;
        } else {
          if (m.wanderTimer <= 0) {
            m.wanderTimer = 1.8 + Math.random() * 4.5;
            if (Math.random() < 0.55) {
              m.yaw = Math.random() * Math.PI * 2;
              m.moving = true;
            } else {
              m.moving = false;
            }
          }
          moveSpeed = m.moving ? m.spec.speed * 0.6 : 0;
        }
      }

      const desiredVx = Math.sin(m.yaw) * moveSpeed;
      const desiredVz = Math.cos(m.yaw) * moveSpeed;
      m.vel.x += (desiredVx - m.vel.x) * Math.min(1, 7 * dt);
      m.vel.z += (desiredVz - m.vel.z) * Math.min(1, 7 * dt);

      const inWater = isLiquid(this.world.getBlock(Math.floor(m.pos.x), Math.floor(m.pos.y + 0.3), Math.floor(m.pos.z)));
      if (inWater) {
        m.vel.y = Math.min(2.8, m.vel.y + 12 * dt);
      } else {
        m.vel.y = Math.max(-30, m.vel.y - 26 * dt);
      }

      // Auto-jump over 1-block ledge ahead
      const aheadX = Math.floor(m.pos.x + Math.sin(m.yaw) * 0.7);
      const aheadZ = Math.floor(m.pos.z + Math.cos(m.yaw) * 0.7);
      const footY = Math.floor(m.pos.y + 0.1);
      if (m.onGround && moveSpeed > 0.2 && isSolid(this.world.getBlock(aheadX, footY, aheadZ)) && !isSolid(this.world.getBlock(aheadX, footY + 1, aheadZ))) {
        m.vel.y = 7.4;
        m.onGround = false;
      }

      // Block collision
      const nextY = m.pos.y + m.vel.y * dt;
      if (!isSolid(this.world.getBlock(Math.floor(m.pos.x), Math.floor(nextY), Math.floor(m.pos.z)))) {
        m.pos.y = nextY;
        m.onGround = false;
      } else if (m.vel.y < 0) {
        m.pos.y = Math.floor(nextY) + 1;
        m.vel.y = 0;
        m.onGround = true;
      }

      const nextX = m.pos.x + m.vel.x * dt;
      if (!isSolid(this.world.getBlock(Math.floor(nextX), Math.floor(m.pos.y + 0.2), Math.floor(m.pos.z)))) {
        m.pos.x = nextX;
      } else {
        m.yaw += Math.PI * 0.6;
      }

      const nextZ = m.pos.z + m.vel.z * dt;
      if (!isSolid(this.world.getBlock(Math.floor(m.pos.x), Math.floor(m.pos.y + 0.2), Math.floor(nextZ)))) {
        m.pos.z = nextZ;
      } else {
        m.yaw += Math.PI * 0.6;
      }

      if (m.pos.y < -4) {
        this._removeMob(m);
        continue;
      }

      // Animate & tint flash (preserving base emissive like Spider glowing red eyes!)
      m.group.position.copy(m.pos);
      m.group.rotation.y = m.yaw;
      const spd = Math.hypot(m.vel.x, m.vel.z);
      animateMobRig(m, dt, spd, !m.onGround && !inWater);

      if (m.hitFlash > 0) {
        m.hitFlash = Math.max(0, m.hitFlash - dt);
        applyEmissiveState(m, 0x991616, 0.9);
      } else if (m.spec.isCreeper && m.fuseTimer > 0.1 && Math.floor(m.fuseTimer * 12) % 2 === 0) {
        applyEmissiveState(m, 0xffffff, 0.9);
      } else {
        applyEmissiveState(m, null);
      }
    }
  }
}

export class DropManager {
  constructor(scene, world, getItemIcon) {
    this.scene = scene;
    this.world = world;
    this.getItemIcon = getItemIcon;
    this.drops = [];
    this.nextDropId = 1;
    this.onDropSpawn = null;
    this.onDropRemove = null;
    this.remoteMode = false;
    this.sharedGeom = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    this.matCache = new Map();
    this.texLoader = new THREE.TextureLoader();
  }

  _getMaterial(id) {
    if (this.matCache.has(id)) return this.matCache.get(id);
    const url = this.getItemIcon(id);
    const tex = this.texLoader.load(url);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
    this.matCache.set(id, mat);
    return mat;
  }

  spawn(id, count, x, y, z, fixedId = null, emitNet = true) {
    if (!id || count <= 0) return null;
    const mesh = new THREE.Mesh(this.sharedGeom, this._getMaterial(id));
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    const dropId = fixedId != null ? fixedId : this.nextDropId++;
    if (fixedId != null && fixedId >= this.nextDropId) this.nextDropId = fixedId + 1;
    const d = {
      dropId, id, count, mesh,
      pos: new THREE.Vector3(x, y, z),
      vel: new THREE.Vector3((Math.random() - 0.5) * 2.8, 3.2 + Math.random() * 1.4, (Math.random() - 0.5) * 2.8),
      age: 0,
      pickupDelay: 0.35,
      requested: false,
    };
    this.drops.push(d);
    if (emitNet && this.onDropSpawn) this.onDropSpawn(d);
    return d;
  }

  takeById(dropId) {
    const idx = this.drops.findIndex((d) => d.dropId === dropId);
    if (idx === -1) return null;
    const [d] = this.drops.splice(idx, 1);
    this.scene.remove(d.mesh);
    if (this.onDropRemove) this.onDropRemove(d.dropId);
    return { id: d.id, count: d.count };
  }

  removeById(dropId) {
    const idx = this.drops.findIndex((d) => d.dropId === dropId);
    if (idx === -1) return;
    const [d] = this.drops.splice(idx, 1);
    this.scene.remove(d.mesh);
  }

  update(dt, player, onPickup, onRemoteRequest = null) {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += dt;
      d.pickupDelay = Math.max(0, d.pickupDelay - dt);
      if (d.age > 120) {
        this.scene.remove(d.mesh);
        this.drops.splice(i, 1);
        if (this.onDropRemove) this.onDropRemove(d.dropId);
        continue;
      }

      d.vel.y = Math.max(-18, d.vel.y - 20 * dt);
      const nextY = d.pos.y + d.vel.y * dt;
      if (!isSolid(this.world.getBlock(Math.floor(d.pos.x), Math.floor(nextY - 0.14), Math.floor(d.pos.z)))) {
        d.pos.y = nextY;
      } else {
        d.vel.y = 0;
        d.vel.x *= 0.8;
        d.vel.z *= 0.8;
      }
      d.pos.x += d.vel.x * dt;
      d.pos.z += d.vel.z * dt;

      // Magnetic pickup towards player waist
      const dx = player.pos.x - d.pos.x;
      const dy = player.pos.y + 0.8 - d.pos.y;
      const dz = player.pos.z - d.pos.z;
      const dist = Math.hypot(dx, dy, dz);
      if (d.pickupDelay <= 0 && dist < 2.2) {
        if (this.remoteMode) {
          if (dist < 0.95 && !d.requested && onRemoteRequest) {
            d.requested = true;
            onRemoteRequest(d.dropId);
          }
        } else if (dist < 0.75) {
          const leftover = onPickup(d.id, d.count);
          if (leftover <= 0) {
            this.scene.remove(d.mesh);
            this.drops.splice(i, 1);
            if (this.onDropRemove) this.onDropRemove(d.dropId);
            continue;
          }
          d.count = leftover;
        } else {
          d.pos.x += (dx / dist) * dt * 8.5;
          d.pos.y += (dy / dist) * dt * 8.5;
          d.pos.z += (dz / dist) * dt * 8.5;
        }
      }

      d.mesh.position.set(d.pos.x, d.pos.y + Math.sin(d.age * 4) * 0.08 + 0.12, d.pos.z);
      d.mesh.rotation.y += dt * 2.2;
    }
  }
}

export class ParticleManager {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.geom = new THREE.BoxGeometry(0.11, 0.11, 0.11);
  }

  burst(x, y, z, colorHex = 0xaaaaaa, count = 10, speed = 3.5) {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 160) break;
      const mesh = new THREE.Mesh(this.geom, mat);
      mesh.position.set(
        x + (Math.random() - 0.5) * 0.6,
        y + (Math.random() - 0.5) * 0.6,
        z + (Math.random() - 0.5) * 0.6
      );
      this.scene.add(mesh);
      this.particles.push({
        mesh, mat,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * speed * 1.4,
          Math.random() * speed + 1.2,
          (Math.random() - 0.5) * speed * 1.4
        ),
        life: 0.35 + Math.random() * 0.35,
      });
    }
  }

  blockColor(id) {
    const def = getDef(id);
    const n = def?.name || '';
    if (n.includes('Grass') || n.includes('Leaves')) return 0x62aa36;
    if (n.includes('Dirt') || n.includes('Log') || n.includes('Planks')) return 0x8f663b;
    if (n.includes('Sand')) return 0xdcc98e;
    if (n.includes('TNT')) return 0xcc3328;
    if (n.includes('Diamond')) return 0x4ee6e0;
    if (n.includes('Gold')) return 0xf2c638;
    if (n.includes('Snow')) return 0xf4f8ff;
    if (n.includes('Lava') || n.includes('Torch')) return 0xff8c1a;
    return 0x8e9094;
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= 16 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const s = Math.max(0.2, p.life * 2);
      p.mesh.scale.setScalar(s);
    }
  }
}
