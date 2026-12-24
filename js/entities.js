import * as THREE from 'three';
import { BLOCK, CHUNK_HEIGHT, ITEM } from './constants.js';
import { getDef, isLiquid, isSolid } from './blocks.js';

const MOB_SPECS = {
  pig: {
    hostile: false, hp: 10, speed: 1.7, dmg: 0, width: 0.85, height: 0.9,
    bodyColor: 0xebb0b8, headColor: 0xf2bcc4, legColor: 0xdc98a2,
    drops: [{ id: ITEM.RAW_PORK, min: 1, max: 3 }], xp: 2,
  },
  cow: {
    hostile: false, hp: 10, speed: 1.6, dmg: 0, width: 0.9, height: 1.3,
    bodyColor: 0x5c3e2c, headColor: 0x4a3122, legColor: 0x3b261b,
    drops: [{ id: ITEM.RAW_BEEF, min: 1, max: 3 }], xp: 2,
  },
  sheep: {
    hostile: false, hp: 8, speed: 1.7, dmg: 0, width: 0.85, height: 1.2,
    bodyColor: 0xf0f0ee, headColor: 0xc2b29e, legColor: 0xb0a08d,
    drops: [{ id: BLOCK.WOOL_WHITE, min: 1, max: 2 }], xp: 2,
  },
  chicken: {
    hostile: false, hp: 4, speed: 2.0, dmg: 0, width: 0.5, height: 0.7,
    bodyColor: 0xf5f5f5, headColor: 0xffffff, legColor: 0xe6a82e,
    drops: [{ id: ITEM.RAW_CHICKEN, min: 1, max: 1 }, { id: ITEM.FEATHER, min: 0, max: 2 }], xp: 1,
  },
  zombie: {
    hostile: true, hp: 20, speed: 2.35, dmg: 3, width: 0.6, height: 1.9,
    bodyColor: 0x3d8299, headColor: 0x589448, legColor: 0x3a4882,
    drops: [{ id: ITEM.ROTTEN_FLESH, min: 1, max: 2 }], xp: 5, burnsInDay: true,
  },
  skeleton: {
    hostile: true, hp: 18, speed: 2.5, dmg: 3, width: 0.55, height: 1.9,
    bodyColor: 0xd0d0cc, headColor: 0xe2e2dc, legColor: 0xb8b8b2,
    drops: [{ id: ITEM.BONE, min: 1, max: 2 }], xp: 5, burnsInDay: true,
  },
  creeper: {
    hostile: true, hp: 20, speed: 2.45, dmg: 0, width: 0.6, height: 1.7,
    bodyColor: 0x4ca644, headColor: 0x56bd4c, legColor: 0x3c8a34,
    drops: [{ id: ITEM.GUNPOWDER, min: 1, max: 2 }], xp: 5, isCreeper: true,
  },
  spider: {
    hostile: true, hp: 16, speed: 3.1, dmg: 2, width: 1.1, height: 0.8,
    bodyColor: 0x2e2a28, headColor: 0x3a2020, legColor: 0x221f1d,
    drops: [{ id: ITEM.STRING, min: 1, max: 2 }], xp: 4,
  },
};

function makePixelTex(drawFn, size = 16) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx, size);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeMobSkinTex(baseHex, variance, seed, pattern = null) {
  const bc = new THREE.Color(baseHex);
  const br = Math.round(bc.r * 255);
  const bg = Math.round(bc.g * 255);
  const bb = Math.round(bc.b * 255);
  return makePixelTex((ctx, sz) => {
    let s = seed >>> 0;
    const rng = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    for (let y = 0; y < sz; y++) {
      for (let x = 0; x < sz; x++) {
        const d = Math.round((rng() - 0.5) * 2 * variance);
        const r = Math.max(0, Math.min(255, br + d));
        const g = Math.max(0, Math.min(255, bg + d));
        const b = Math.max(0, Math.min(255, bb + d));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    if (pattern) pattern(ctx, sz, rng);
  }, 8);
}

let cachedShadowTex = null;
function getMobShadowTex() {
  if (cachedShadowTex) return cachedShadowTex;
  const c = document.createElement('canvas');
  c.width = 32; c.height = 32;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 2, 16, 16, 15);
  g.addColorStop(0, 'rgba(0,0,0,0.48)');
  g.addColorStop(0.65, 'rgba(0,0,0,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  cachedShadowTex = new THREE.CanvasTexture(c);
  return cachedShadowTex;
}

function makeFaceEyes(headMesh, type, zOffset) {
  const eyeMat = new THREE.MeshBasicMaterial({
    color: type === 'spider' ? 0xf22828 : 0x181818,
  });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf4f4f2 });
  const eyeGeom = new THREE.BoxGeometry(0.085, 0.075, 0.04);
  if (type === 'pig' || type === 'cow' || type === 'sheep') {
    const wGeom = new THREE.BoxGeometry(0.11, 0.075, 0.036);
    const lw = new THREE.Mesh(wGeom, whiteMat); lw.position.set(-0.125, 0.04, zOffset);
    const rw = new THREE.Mesh(wGeom, whiteMat); rw.position.set(0.125, 0.04, zOffset);
    const le = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.075, 0.042), eyeMat); le.position.set(-0.11, 0.04, zOffset);
    const re = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.075, 0.042), eyeMat); re.position.set(0.11, 0.04, zOffset);
    headMesh.add(lw, rw, le, re);
  } else {
    const le = new THREE.Mesh(eyeGeom, eyeMat); le.position.set(-0.11, 0.04, zOffset);
    const re = new THREE.Mesh(eyeGeom, eyeMat); re.position.set(0.11, 0.04, zOffset);
    headMesh.add(le, re);
  }
  if (type === 'creeper') {
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.04), eyeMat);
    mouth.position.set(0, -0.1, zOffset);
    headMesh.add(mouth);
  } else if (type === 'pig') {
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.08), new THREE.MeshLambertMaterial({ color: 0xe68892 }));
    snout.position.set(0, -0.06, zOffset + 0.03);
    const n1 = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.02), new THREE.MeshBasicMaterial({ color: 0x70343a }));
    const n2 = n1.clone();
    n1.position.set(-0.06, -0.055, zOffset + 0.075);
    n2.position.set(0.06, -0.055, zOffset + 0.075);
    headMesh.add(snout, n1, n2);
  } else if (type === 'cow') {
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.15, 0.06), new THREE.MeshLambertMaterial({ color: 0xa89288 }));
    muzzle.position.set(0, -0.10, zOffset + 0.025);
    const hMat = new THREE.MeshLambertMaterial({ color: 0xd8cfc4 });
    const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.07), hMat); h1.position.set(-0.2, 0.24, 0.06);
    const h2 = h1.clone(); h2.position.set(0.2, 0.24, 0.06);
    headMesh.add(muzzle, h1, h2);
  } else if (type === 'chicken') {
    const beak = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.12), new THREE.MeshLambertMaterial({ color: 0xf2b424 }));
    beak.position.set(0, -0.02, zOffset + 0.05);
    const wattle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.10, 0.06), new THREE.MeshLambertMaterial({ color: 0xd82c26 }));
    wattle.position.set(0, -0.09, zOffset + 0.04);
    headMesh.add(beak, wattle);
  } else if (type === 'spider') {
    // Extra spider eyes cluster
    const se = new THREE.BoxGeometry(0.045, 0.045, 0.04);
    const e3 = new THREE.Mesh(se, eyeMat); e3.position.set(-0.17, -0.04, zOffset);
    const e4 = new THREE.Mesh(se, eyeMat); e4.position.set(0.17, -0.04, zOffset);
    headMesh.add(e3, e4);
  }
}

function buildMobModel(type) {
  const spec = MOB_SPECS[type];
  const group = new THREE.Group();

  // Contact shadow disc grounded directly under the mob (matching 1.21.5_desert-village-chicken.png!)
  const shadowMat = new THREE.MeshBasicMaterial({ map: getMobShadowTex(), transparent: true, depthWrite: false, opacity: 0.72 });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(spec.width * 1.15, spec.width * 1.15), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  // Textured pixel-art materials per species
  const bodyPattern =
    type === 'cow' ? (ctx) => { ctx.fillStyle = '#ddd8d0'; ctx.fillRect(1, 1, 3, 2); ctx.fillRect(4, 4, 3, 3); }
    : type === 'sheep' ? (ctx) => { ctx.fillStyle = '#e0dfdc'; ctx.fillRect(1, 2, 2, 2); ctx.fillRect(5, 1, 2, 3); ctx.fillRect(3, 5, 3, 2); }
    : type === 'creeper' ? (ctx, sz, rng) => { for (let i = 0; i < 14; i++) { ctx.fillStyle = rng() > 0.5 ? '#2d6e26' : '#74d668'; ctx.fillRect(Math.floor(rng() * sz), Math.floor(rng() * sz), 1, 1); } }
    : type === 'zombie' ? (ctx) => { ctx.fillStyle = '#265c72'; ctx.fillRect(0, 6, 8, 2); ctx.fillStyle = '#4e9fb8'; ctx.fillRect(2, 0, 4, 2); }
    : type === 'skeleton' ? (ctx) => { ctx.fillStyle = '#444448'; ctx.fillRect(2, 2, 4, 1); ctx.fillRect(2, 4, 4, 1); ctx.fillRect(2, 6, 4, 1); }
    : type === 'chicken' ? (ctx) => { ctx.fillStyle = '#e4e0d8'; ctx.fillRect(1, 3, 2, 3); ctx.fillRect(5, 2, 2, 3); }
    : type === 'spider' ? (ctx) => { ctx.fillStyle = '#181414'; ctx.fillRect(2, 1, 4, 2); ctx.fillRect(1, 4, 6, 2); }
    : null;

  const bodyMat = new THREE.MeshLambertMaterial({ map: makeMobSkinTex(spec.bodyColor, type === 'creeper' ? 28 : 16, type.length * 101, bodyPattern) });
  const headMat = new THREE.MeshLambertMaterial({ map: makeMobSkinTex(spec.headColor, 14, type.length * 211) });
  const legMat = new THREE.MeshLambertMaterial({ map: makeMobSkinTex(spec.legColor, 16, type.length * 307) });
  const allMats = [bodyMat, headMat, legMat];
  const limbs = [];

  if (type === 'zombie' || type === 'skeleton') {
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.72, 0.28), bodyMat);
    torso.position.y = 1.06;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), headMat);
    head.position.set(0, 1.66, 0);
    makeFaceEyes(head, type, 0.23);

    const legG = new THREE.BoxGeometry(0.21, 0.7, 0.22);
    const l1 = new THREE.Mesh(legG, legMat); l1.position.set(-0.13, 0.35, 0);
    const l2 = new THREE.Mesh(legG, legMat); l2.position.set(0.13, 0.35, 0);
    const armG = new THREE.BoxGeometry(0.18, 0.62, 0.18);
    const a1 = new THREE.Mesh(armG, headMat); a1.position.set(-0.34, 1.25, 0.24); a1.rotation.x = -Math.PI * 0.42;
    const a2 = new THREE.Mesh(armG, headMat); a2.position.set(0.34, 1.25, 0.24); a2.rotation.x = -Math.PI * 0.42;
    limbs.push(l1, l2);
    group.add(torso, head, l1, l2, a1, a2);
  } else if (type === 'creeper') {
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.82, 0.28), bodyMat);
    torso.position.y = 0.86;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.48), headMat);
    head.position.y = 1.5;
    makeFaceEyes(head, type, 0.24);
    const legG = new THREE.BoxGeometry(0.19, 0.46, 0.19);
    const l1 = new THREE.Mesh(legG, legMat); l1.position.set(-0.15, 0.23, 0.14);
    const l2 = new THREE.Mesh(legG, legMat); l2.position.set(0.15, 0.23, 0.14);
    const l3 = new THREE.Mesh(legG, legMat); l3.position.set(-0.15, 0.23, -0.14);
    const l4 = new THREE.Mesh(legG, legMat); l4.position.set(0.15, 0.23, -0.14);
    limbs.push(l1, l2, l3, l4);
    group.add(torso, head, l1, l2, l3, l4);
  } else if (type === 'spider') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.34, 0.86), bodyMat);
    body.position.y = 0.42;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.32, 0.38), headMat);
    head.position.set(0, 0.42, 0.5);
    makeFaceEyes(head, type, 0.19);
    const legG = new THREE.BoxGeometry(0.55, 0.08, 0.08);
    for (let i = 0; i < 4; i++) {
      const z = -0.3 + i * 0.2;
      const lx = new THREE.Mesh(legG, legMat); lx.position.set(-0.48, 0.28, z); lx.rotation.z = 0.45;
      const rx = new THREE.Mesh(legG, legMat); rx.position.set(0.48, 0.28, z); rx.rotation.z = -0.45;
      limbs.push(lx, rx);
      group.add(lx, rx);
    }
    group.add(body, head);
  } else if (type === 'chicken') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.46), bodyMat);
    body.position.y = 0.42;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.28), headMat);
    head.position.set(0, 0.66, 0.2);
    makeFaceEyes(head, type, 0.14);
    const legG = new THREE.BoxGeometry(0.08, 0.24, 0.08);
    const l1 = new THREE.Mesh(legG, legMat); l1.position.set(-0.1, 0.12, 0);
    const l2 = new THREE.Mesh(legG, legMat); l2.position.set(0.1, 0.12, 0);
    limbs.push(l1, l2);
    group.add(body, head, l1, l2);
  } else {
    // Quadruped (pig, cow, sheep)
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 0.94), bodyMat);
    body.position.y = 0.68;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, 0.48), headMat);
    head.position.set(0, 0.88, 0.58);
    makeFaceEyes(head, type, 0.24);
    const legG = new THREE.BoxGeometry(0.2, 0.44, 0.2);
    const l1 = new THREE.Mesh(legG, legMat); l1.position.set(-0.2, 0.22, 0.32);
    const l2 = new THREE.Mesh(legG, legMat); l2.position.set(0.2, 0.22, 0.32);
    const l3 = new THREE.Mesh(legG, legMat); l3.position.set(-0.2, 0.22, -0.32);
    const l4 = new THREE.Mesh(legG, legMat); l4.position.set(0.2, 0.22, -0.32);
    limbs.push(l1, l2, l3, l4);
    group.add(body, head, l1, l2, l3, l4);
  }

  return { group, limbs, allMats };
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
    this.light = new THREE.AmbientLight(0xffffff, 0.9);
    scene.add(this.light);
    this.dirLight = new THREE.DirectionalLight(0xfff8e8, 0.55);
    this.dirLight.position.set(25, 45, 18);
    scene.add(this.dirLight);
  }

  setLightLevel(skyIntensity) {
    this.light.intensity = Math.max(0.22, skyIntensity * 0.95);
    this.dirLight.intensity = Math.max(0.08, skyIntensity * 0.55);
  }

  spawnMob(type, x, y, z, fixedId = null) {
    const spec = MOB_SPECS[type];
    if (!spec) return null;
    const { group, limbs, allMats } = buildMobModel(type);
    group.position.set(x, y, z);
    this.scene.add(group);
    const id = fixedId != null ? fixedId : this.nextMobId++;
    if (fixedId != null && fixedId >= this.nextMobId) this.nextMobId = fixedId + 1;
    const mob = {
      id,
      type, spec, group, limbs, allMats,
      pos: new THREE.Vector3(x, y, z),
      targetPos: new THREE.Vector3(x, y, z),
      vel: new THREE.Vector3(),
      yaw: Math.random() * Math.PI * 2,
      targetYaw: 0,
      hp: spec.hp,
      hitFlash: 0,
      fleeTimer: 0,
      wanderTimer: 1 + Math.random() * 4,
      attackCooldown: 0,
      walkPhase: Math.random() * 6,
      fuseTimer: 0,
      hissed: false,
      onGround: false,
    };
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
        m = this.spawnMob(s.t, s.x, s.y, s.z, s.i);
        if (!m) continue;
        m.yaw = s.yaw;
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
      if (spd > 0.2) {
        m.walkPhase += dt * Math.min(10, spd * 3.8);
        m.limbs.forEach((limb, idx) => {
          limb.rotation.x = Math.sin(m.walkPhase + (idx % 2) * Math.PI) * 0.55;
        });
      }
      if (m.spec.isCreeper && m.fuseTimer > 0.1) {
        const pulse = 1 + Math.sin(m.fuseTimer * 28) * 0.14;
        m.group.scale.set(pulse, 1 + m.fuseTimer * 0.16, pulse);
      } else {
        m.group.scale.set(1, 1, 1);
      }
      if (m.hitFlash > 0) {
        m.hitFlash = Math.max(0, m.hitFlash - dt);
        m.allMats.forEach((mat) => mat.emissive.setHex(0x881111));
      } else if (m.spec.isCreeper && m.fuseTimer > 0.1 && Math.floor(m.fuseTimer * 12) % 2 === 0) {
        m.allMats.forEach((mat) => mat.emissive.setHex(0xdddddd));
      } else {
        m.allMats.forEach((mat) => mat.emissive.setHex(0x000000));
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
      const hitRadius = Math.max(0.55, m.spec.width * 0.8);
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
    for (const mat of mob.allMats) mat.dispose();
    mob.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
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

      // Simple block collision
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

      // Animate & tint flash
      m.group.position.copy(m.pos);
      m.group.rotation.y = m.yaw;
      const spd = Math.hypot(m.vel.x, m.vel.z);
      if (spd > 0.2) {
        m.walkPhase += dt * spd * 3.8;
        m.limbs.forEach((limb, idx) => {
          limb.rotation.x = Math.sin(m.walkPhase + (idx % 2) * Math.PI) * 0.55;
        });
      }

      if (m.hitFlash > 0) {
        m.hitFlash = Math.max(0, m.hitFlash - dt);
        m.allMats.forEach((mat) => mat.emissive.setHex(0x881111));
      } else if (m.spec.isCreeper && m.fuseTimer > 0.1 && Math.floor(m.fuseTimer * 12) % 2 === 0) {
        m.allMats.forEach((mat) => mat.emissive.setHex(0xdddddd));
      } else {
        m.allMats.forEach((mat) => mat.emissive.setHex(0x000000));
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
