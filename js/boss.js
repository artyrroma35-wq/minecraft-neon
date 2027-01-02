import * as THREE from 'three';
import { BLOCK, CHUNK_HEIGHT, DIMENSION, ITEM } from './constants.js';
import { evaluateBeaconPyramid } from './endgame.js';
import { ensureModelLoaded, instantiateBossRig } from './mob-assets.js';

function createDragonRig() {
  const root = new THREE.Group();
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x16161c });
  const plateMat = new THREE.MeshLambertMaterial({ color: 0x3b3d4a });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xe668ff });
  const wingMat = new THREE.MeshLambertMaterial({ color: 0x22202c, side: THREE.DoubleSide });

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, 4.6), darkMat);
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.5, 4.2), plateMat);
  spine.position.y = 1.1;
  root.add(body, spine);

  // Neck + articulated Head + Jaw + glowing magenta eyes
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.5, -2.5);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 2.2), darkMat);
  neck.position.z = -1.0;
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 1.6), darkMat);
  head.position.set(0, 0.2, -2.6);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.65, 1.1), darkMat);
  snout.position.set(0, 0.0, -3.7);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.28, 1.0), plateMat);
  jaw.position.set(0, -0.45, -3.65);
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.12), eyeMat);
  eyeL.position.set(-0.42, 0.35, -3.42);
  const eyeR = eyeL.clone(); eyeR.position.x = 0.42;
  headGroup.add(neck, head, snout, jaw, eyeL, eyeR);
  root.add(headGroup);

  // Huge flapping articulated Wings
  const wingL = new THREE.Group(); wingL.position.set(-1.1, 0.6, -0.6);
  const wLMesh = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 2.8), wingMat);
  wLMesh.position.x = -2.8;
  const wLBar = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.3, 0.34), plateMat);
  wLBar.position.set(-2.9, 0.12, -1.25);
  wingL.add(wLMesh, wLBar);

  const wingR = new THREE.Group(); wingR.position.set(1.1, 0.6, -0.6);
  const wRMesh = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 2.8), wingMat);
  wRMesh.position.x = 2.8;
  const wRBar = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.3, 0.34), plateMat);
  wRBar.position.set(2.9, 0.12, -1.25);
  wingR.add(wRMesh, wRBar);
  root.add(wingL, wingR);

  // Multi-segment undulating tail
  const tailSegs = [];
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.9 - i * 0.1, 0.8 - i * 0.08, 1.4), i % 2 === 0 ? darkMat : plateMat);
    seg.position.set(0, 0.0, 2.9 + i * 1.35);
    root.add(seg);
    tailSegs.push(seg);
  }

  return { root, headGroup, jaw, wingL, wingR, tailSegs, mats: [darkMat, plateMat, eyeMat, wingMat] };
}

export class EndBossManager {
  constructor(scene, world, cb = {}) {
    this.scene = scene;
    this.world = world;
    this.cb = cb; // { onExplode, onPlayerDamage, onParticle, onXP, onVictory, onSound }
    this.active = false;
    this.hp = 200;
    this.maxHp = 200;
    this.phase = 'orbit'; // 'orbit' | 'dive' | 'perch'
    this.phaseTimer = 9;
    this.orbitAngle = 0;
    this.pos = new THREE.Vector3(0, 62, -22);
    this.rig = null;
    this.crystalMeshes = []; // { data, group, core, beam }
    this.hitFlash = 0;
  }

  startFight(world) {
    this.world = world;
    this.clear();
    if (!world || world.dimension !== DIMENSION.END || world.dragonDefeated) return;
    this.active = true;
    this.hp = this.maxHp;
    this.phase = 'orbit';
    this.phaseTimer = 9;
    this.pos.set(0, 62, -22);

    this.rig = instantiateBossRig('ender_dragon') || createDragonRig();
    this.rig.root.position.copy(this.pos);
    this.scene.add(this.rig.root);
    if (!this.rig.isGlb) {
      ensureModelLoaded('ender_dragon').then((tpl) => {
        if (!tpl || !this.active || !this.rig || this.rig.isGlb) return;
        const upgraded = instantiateBossRig('ender_dragon');
        if (!upgraded) return;
        this.scene.remove(this.rig.root);
        upgraded.root.position.copy(this.pos);
        upgraded.root.rotation.copy(this.rig.root.rotation);
        this.rig = upgraded;
        this.scene.add(this.rig.root);
      });
    }

    // Spawn 8 End Crystals atop Obsidian pillars
    const outerGeo = new THREE.BoxGeometry(1.4, 1.4, 1.4);
    const coreGeo = new THREE.BoxGeometry(0.85, 0.85, 0.85);
    const beamMat = new THREE.LineBasicMaterial({ color: 0xf46bff, transparent: true, opacity: 0.72 });
    for (const c of world.endCrystals || []) {
      if (!c.alive) continue;
      const g = new THREE.Group();
      g.position.set(c.x, c.y, c.z);
      const outer = new THREE.Mesh(outerGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true }));
      const core = new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({ color: 0xff3df0 }));
      g.add(outer, core);
      this.scene.add(g);
      const bGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(c.x, c.y, c.z), this.pos.clone()]);
      const beam = new THREE.Line(bGeo, beamMat);
      beam.visible = false;
      this.scene.add(beam);
      this.crystalMeshes.push({ data: c, group: g, outer, core, beam });
    }
    this.cb.onSound?.('roar');
  }

  clear() {
    this.active = false;
    if (this.rig) {
      this.scene.remove(this.rig.root);
      this.rig = null;
    }
    for (const cm of this.crystalMeshes) {
      this.scene.remove(cm.group);
      this.scene.remove(cm.beam);
    }
    this.crystalMeshes = [];
  }

  getState() {
    return {
      active: this.active,
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      phase: this.phase,
      crystalsAlive: this.crystalMeshes.filter((c) => c.data.alive).length,
      defeated: Boolean(this.world?.dragonDefeated),
    };
  }

  damageDragon(amount) {
    if (!this.active || this.hp <= 0) return;
    this.hp = Math.max(0, this.hp - amount);
    this.hitFlash = 0.25;
    this.cb.onSound?.('attack');
    this.cb.onParticle?.('crit', this.pos.x, this.pos.y, this.pos.z, 10);
    if (this.hp <= 0) {
      this._victory();
    }
  }

  destroyCrystal(cm) {
    if (!cm.data.alive) return;
    cm.data.alive = false;
    this.scene.remove(cm.group);
    this.scene.remove(cm.beam);
    this.cb.onExplode?.(cm.data.x, cm.data.y, cm.data.z, 3.0);
    this.damageDragon(10);
  }

  raycastHit(origin, dir, maxDist = 5.5) {
    if (!this.active) return false;
    const tmp = new THREE.Vector3();
    for (const cm of this.crystalMeshes) {
      if (!cm.data.alive) continue;
      tmp.set(cm.data.x, cm.data.y, cm.data.z).sub(origin);
      const proj = tmp.dot(dir);
      if (proj >= 0 && proj <= maxDist && tmp.lengthSq() - proj * proj <= 1.2 * 1.2) {
        this.destroyCrystal(cm);
        return true;
      }
    }
    tmp.copy(this.pos).sub(origin);
    const proj = tmp.dot(dir);
    if (proj >= 0 && proj <= maxDist && tmp.lengthSq() - proj * proj <= 3.2 * 3.2) {
      this.damageDragon(8);
      return true;
    }
    return false;
  }

  checkProjectileHit(pos, dmg) {
    if (!this.active) return false;
    for (const cm of this.crystalMeshes) {
      if (!cm.data.alive) continue;
      if (pos.distanceTo(cm.group.position) < 1.7) {
        this.destroyCrystal(cm);
        return true;
      }
    }
    if (pos.distanceTo(this.pos) < 3.4) {
      this.damageDragon(dmg);
      return true;
    }
    return false;
  }

  _victory() {
    this.active = false;
    if (this.world) this.world.dragonDefeated = true;
    this.cb.onParticle?.('portal', this.pos.x, this.pos.y, this.pos.z, 40);
    this.cb.onSound?.('roar');
    this.clear();

    // Activate exit End Portal fountain & place Dragon Egg trophy!
    if (this.world) {
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dz === 0) continue;
          this.world.setBlockWithMeta(dx, 47, dz, BLOCK.END_PORTAL, 0, true);
        }
      }
      this.world.setBlockWithMeta(0, 51, 0, BLOCK.DRAGON_EGG, 0, true);
      // Spawn End Gateway at (28, 52, 0) on the main island rim linking to Outer End Cities
      this.world.setBlockWithMeta(28, 51, 0, BLOCK.BEDROCK, 0, true);
      this.world.setBlockWithMeta(28, 52, 0, BLOCK.END_GATEWAY, 0, true);
      this.world.setBlockWithMeta(28, 53, 0, BLOCK.BEDROCK, 0, true);
    }
    for (let i = 0; i < 12; i++) {
      this.cb.onXP?.(0 + (Math.random() - 0.5) * 6, 49, (Math.random() - 0.5) * 6, 42);
    }
    this.cb.onVictory?.();
  }

  update(dt, player) {
    if (!this.active || !this.rig) return;
    this.phaseTimer -= dt;
    this.orbitAngle += dt * 0.55;

    if (this.phaseTimer <= 0) {
      if (this.phase === 'orbit') { this.phase = 'dive'; this.phaseTimer = 4.2; this.cb.onSound?.('roar'); }
      else if (this.phase === 'dive') { this.phase = 'perch'; this.phaseTimer = 5.5; }
      else { this.phase = 'orbit'; this.phaseTimer = 9.0; }
    }

    const target = new THREE.Vector3();
    if (this.phase === 'orbit') {
      target.set(Math.cos(this.orbitAngle) * 26, 62 + Math.sin(this.orbitAngle * 2) * 4, Math.sin(this.orbitAngle) * 26);
    } else if (this.phase === 'dive') {
      target.set(player.pos.x, Math.max(48, player.pos.y + 3.0), player.pos.z);
    } else {
      target.set(0, 52.5, 0);
    }

    const prev = this.pos.clone();
    this.pos.lerp(target, Math.min(1, dt * (this.phase === 'dive' ? 1.8 : 1.0)));
    const vel = this.pos.clone().sub(prev);
    this.rig.root.position.copy(this.pos);
    if (vel.lengthSq() > 0.0001) {
      this.rig.root.lookAt(this.pos.clone().add(vel));
      this.rig.root.rotateY(Math.PI);
    }

    // Articulated wing flap, jaw roar & tail wave
    const flap = Math.sin(performance.now() * 0.0065) * 0.52;
    this.rig.wingL.rotation.z = flap;
    this.rig.wingR.rotation.z = -flap;
    this.rig.jaw.rotation.x = this.phase === 'dive' ? 0.35 : 0.06;
    const tailBaseY = this.rig.isGlb ? 1.375 : 0;
    this.rig.tailSegs.forEach((s, idx) => {
      s.position.y = tailBaseY + Math.sin(performance.now() * 0.006 + idx * 0.7) * 0.35;
    });

    if (this.hitFlash > 0) {
      this.hitFlash -= dt;
      this.rig.mats[0].color.setHex(this.rig.isGlb ? 0xff6868 : 0x881422);
    } else {
      this.rig.mats[0].color.setHex(this.rig.isGlb ? 0xffffff : 0x16161c);
    }

    // Crystal rotation + nearest healing beam
    let healed = false;
    for (const cm of this.crystalMeshes) {
      if (!cm.data.alive) continue;
      cm.outer.rotation.y += dt * 1.6;
      cm.core.rotation.x += dt * 2.2;
      const dist = cm.group.position.distanceTo(this.pos);
      if (!healed && dist < 30 && this.hp < this.maxHp) {
        healed = true;
        this.hp = Math.min(this.maxHp, this.hp + dt * 4.5);
        cm.beam.visible = true;
        const arr = cm.beam.geometry.attributes.position.array;
        arr[0] = cm.data.x; arr[1] = cm.data.y; arr[2] = cm.data.z;
        arr[3] = this.pos.x; arr[4] = this.pos.y; arr[5] = this.pos.z;
        cm.beam.geometry.attributes.position.needsUpdate = true;
      } else {
        cm.beam.visible = false;
      }
    }

    // Breath & melee collision with player
    const distToPlayer = this.pos.distanceTo(new THREE.Vector3(player.pos.x, player.pos.y + 1, player.pos.z));
    if (this.phase === 'dive' && Math.random() < dt * 16) {
      this.cb.onParticle?.('portal', this.pos.x, this.pos.y - 0.5, this.pos.z, 2);
    }
    if (player.mode === 'survival' && distToPlayer < 3.6 && Math.random() < dt * 2.2) {
      this.cb.onPlayerDamage?.(6, this.pos.x, this.pos.z);
    }
  }
}

function createWitherRig() {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshLambertMaterial({ color: 0x1e1a20 });
  const ribMat = new THREE.MeshLambertMaterial({ color: 0x353038 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x62f2ff });
  const armorMat = new THREE.MeshBasicMaterial({ color: 0x3aa8ff, wireframe: true, transparent: true, opacity: 0.45 });

  // Spine, ribcage, and shoulders
  const shoulder = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.36, 0.36), ribMat);
  shoulder.position.y = 1.0;
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.5, 0.32), bodyMat);
  spine.position.y = 0.25;
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.28), ribMat); r1.position.y = 0.55;
  const r2 = r1.clone(); r2.position.y = 0.22;
  const r3 = r1.clone(); r3.position.y = -0.10;
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, 0.28), bodyMat);
  tail.position.set(0, -0.62, -0.18); tail.rotation.x = 0.4;
  root.add(shoulder, spine, r1, r2, r3, tail);

  // Three Wither heads
  const makeHead = (x, y, s) => {
    const g = new THREE.Group();
    g.position.set(x, y, 0.15);
    g.add(new THREE.Mesh(new THREE.BoxGeometry(s, s, s), bodyMat));
    const el = new THREE.Mesh(new THREE.BoxGeometry(s * 0.24, s * 0.12, 0.05), eyeMat);
    el.position.set(-s * 0.22, s * 0.08, s * 0.52);
    const er = el.clone(); er.position.x = s * 0.22;
    g.add(el, er);
    return g;
  };
  const headMain = makeHead(0, 1.52, 0.78);
  const headL = makeHead(-1.05, 1.32, 0.56);
  const headR = makeHead(1.05, 1.32, 0.56);
  root.add(headMain, headL, headR);

  const armor = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 1), armorMat);
  armor.position.y = 0.6;
  armor.visible = false;
  root.add(armor);

  return { root, headMain, headL, headR, armor, bodyMat, mats: [bodyMat, ribMat, eyeMat, armorMat] };
}

export class WitherBossManager {
  constructor(scene, world, cb = {}) {
    this.scene = scene;
    this.world = world;
    this.cb = cb; // { onShootSkull, onExplode, onDrop, onXP, onParticle, onSound, onDefeated }
    this.active = false;
    this.hp = 300;
    this.maxHp = 300;
    this.chargeTimer = 0;
    this.shotCount = 0;
    this.shotCooldown = 1.6;
    this.regenTimer = 0;
    this.hitFlash = 0;
    this.pos = new THREE.Vector3(0, 50, 0);
    this.rig = null;
  }

  summon(world, x, y, z) {
    this.world = world;
    this.clear();
    this.active = true;
    this.hp = this.maxHp;
    this.chargeTimer = 3.5;
    this.shotCount = 0;
    this.shotCooldown = 1.4;
    this.pos.set(x, y + 1.4, z);
    this.rig = instantiateBossRig('wither') || createWitherRig();
    this.rig.root.position.copy(this.pos);
    this.scene.add(this.rig.root);
    if (!this.rig.isGlb) {
      ensureModelLoaded('wither').then((tpl) => {
        if (!tpl || !this.active || !this.rig || this.rig.isGlb) return;
        const upgraded = instantiateBossRig('wither');
        if (!upgraded) return;
        this.scene.remove(this.rig.root);
        upgraded.root.position.copy(this.pos);
        upgraded.root.rotation.copy(this.rig.root.rotation);
        this.rig = upgraded;
        this.scene.add(this.rig.root);
      });
    }
    this.cb.onSound?.('roar');
    this.cb.onParticle?.('smoke', x, y + 1.5, z, 24);
  }

  clear() {
    this.active = false;
    if (this.rig) {
      this.scene.remove(this.rig.root);
      this.rig = null;
    }
  }

  getState() {
    return {
      active: this.active,
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      charging: this.chargeTimer > 0,
      phase: this.hp <= this.maxHp * 0.5 ? 2 : 1,
      projectileImmune: this.hp <= this.maxHp * 0.5,
      x: Number(this.pos.x.toFixed(1)),
      y: Number(this.pos.y.toFixed(1)),
      z: Number(this.pos.z.toFixed(1)),
    };
  }

  damageWither(amount, isProjectile = false) {
    if (!this.active || this.hp <= 0 || this.chargeTimer > 0) return false;
    if (isProjectile && this.hp <= this.maxHp * 0.5) {
      this.cb.onParticle?.('sparkle', this.pos.x, this.pos.y + 0.8, this.pos.z, 6);
      return true;
    }
    this.hp = Math.max(0, this.hp - amount);
    this.hitFlash = 0.25;
    this.cb.onSound?.('attack');
    this.cb.onParticle?.('crit', this.pos.x, this.pos.y + 0.6, this.pos.z, 8);
    if (this.hp <= 0) {
      const px = this.pos.x, py = this.pos.y, pz = this.pos.z;
      this.clear();
      this.cb.onParticle?.('portal', px, py, pz, 36);
      this.cb.onParticle?.('sparkle', px, py + 0.5, pz, 28);
      this.cb.onDrop?.(ITEM.NETHER_STAR, 1, px, py + 0.5, pz);
      this.cb.onXP?.(px, py + 0.5, pz, 50);
      this.cb.onSound?.('roar');
      this.cb.onDefeated?.();
    }
    return true;
  }

  raycastHit(origin, dir, maxDist = 5.5) {
    if (!this.active) return false;
    const tmp = new THREE.Vector3(this.pos.x, this.pos.y + 0.6, this.pos.z).sub(origin);
    const proj = tmp.dot(dir);
    if (proj >= 0 && proj <= maxDist && tmp.lengthSq() - proj * proj <= 1.8 * 1.8) {
      return this.damageWither(8, false);
    }
    return false;
  }

  checkProjectileHit(pos, dmg) {
    if (!this.active) return false;
    if (pos.distanceTo(this.pos) < 2.2) {
      return this.damageWither(dmg, true);
    }
    return false;
  }

  update(dt, player) {
    if (!this.active || !this.rig) return;
    if (this.chargeTimer > 0) {
      this.chargeTimer -= dt;
      const pulse = 1 + Math.sin(performance.now() * 0.025) * 0.14;
      this.rig.root.scale.setScalar(pulse);
      this.rig.root.position.set(this.pos.x, this.pos.y + (3.5 - this.chargeTimer) * 0.25, this.pos.z);
      if (this.chargeTimer <= 0) {
        this.rig.root.scale.setScalar(1);
        this.cb.onExplode?.(this.pos.x, this.pos.y, this.pos.z, 4.2);
      }
      return;
    }

    const phase2 = this.hp <= this.maxHp * 0.5;
    this.rig.armor.visible = phase2;
    if (phase2) this.rig.armor.rotation.y += dt * 1.8;

    this.regenTimer += dt;
    if (this.regenTimer >= 1.5 && this.hp < this.maxHp) {
      this.regenTimer = 0;
      this.hp = Math.min(this.maxHp, this.hp + 1);
    }

    // Hovering follow & swoop target
    const ang = performance.now() * 0.0008;
    const distWanted = phase2 ? 5.5 : 11.0;
    const heightWanted = phase2 ? 2.4 : 6.2;
    const target = new THREE.Vector3(
      player.pos.x + Math.cos(ang) * distWanted,
      Math.min(CHUNK_HEIGHT - 6, Math.max(4, player.pos.y + heightWanted)),
      player.pos.z + Math.sin(ang) * distWanted
    );
    this.pos.lerp(target, Math.min(1, dt * (phase2 ? 1.8 : 1.0)));
    this.rig.root.position.copy(this.pos);
    this.rig.root.lookAt(player.pos.x, this.pos.y, player.pos.z);

    if (this.hitFlash > 0) {
      this.hitFlash -= dt;
      this.rig.bodyMat.color.setHex(this.rig.isGlb ? 0xff6868 : 0x881422);
    } else {
      this.rig.bodyMat.color.setHex(this.rig.isGlb ? 0xffffff : 0x1e1a20);
    }

    this.shotCooldown -= dt;
    if (this.shotCooldown <= 0 && player.mode === 'survival') {
      this.shotCooldown = phase2 ? 1.45 : 2.1;
      this.shotCount++;
      const origin = new THREE.Vector3(this.pos.x, this.pos.y + 1.1, this.pos.z);
      const aim = new THREE.Vector3(player.pos.x - origin.x, (player.pos.y + 1.0) - origin.y, player.pos.z - origin.z).normalize();
      this.cb.onShootSkull?.(origin, aim, this.shotCount % 4 === 0);
    }
  }
}

const BEACON_TINTS = {
  [BLOCK.WOOL_RED]: 0xff5a66,
  [BLOCK.WOOL_BLUE]: 0x4ca8ff,
  [BLOCK.WOOL_ORANGE]: 0xffa638,
  [BLOCK.AMETHYST_BLOCK]: 0xc864ff,
  [BLOCK.GOLD_BLOCK]: 0xffe464,
  [BLOCK.EMERALD_BLOCK]: 0x52ff88,
};

export class BeaconBeamManager {
  constructor(scene) {
    this.scene = scene;
    this.beams = new Map(); // posKey -> { group, core, halo }
    this.coreGeo = new THREE.CylinderGeometry(0.16, 0.16, 96, 8, 1, true);
    this.haloGeo = new THREE.CylinderGeometry(0.36, 0.36, 96, 8, 1, true);
    this.buffTimer = 0;
  }

  clear() {
    for (const entry of this.beams.values()) {
      this.scene.remove(entry.group);
      entry.core.material.dispose();
      entry.halo.material.dispose();
    }
    this.beams.clear();
  }

  _getBeamColor(world, bx, by, bz) {
    for (let y = by + 1; y < Math.min(CHUNK_HEIGHT, by + 6); y++) {
      const id = world.getBlock(bx, y, bz);
      if (BEACON_TINTS[id]) return BEACON_TINTS[id];
    }
    return 0x9cfcff;
  }

  update(dt, world, player, applyEffect) {
    if (!world || !world.beacons) return;
    const activeKeys = new Set();

    for (const [key, b] of world.beacons.entries()) {
      if (world.getBlock(b.x, b.y, b.z) !== BLOCK.BEACON) {
        world.beacons.delete(key);
        continue;
      }
      const evalRes = evaluateBeaconPyramid(world, b.x, b.y, b.z);
      b.level = evalRes.level;
      if (evalRes.level <= 0 || !evalRes.skyClear) continue;
      activeKeys.add(key);

      let entry = this.beams.get(key);
      const tint = this._getBeamColor(world, b.x, b.y, b.z);
      if (!entry) {
        const group = new THREE.Group();
        group.position.set(b.x + 0.5, b.y + 48.5, b.z + 0.5);
        const core = new THREE.Mesh(
          this.coreGeo,
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false })
        );
        const halo = new THREE.Mesh(
          this.haloGeo,
          new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })
        );
        group.add(core, halo);
        this.scene.add(group);
        entry = { group, core, halo };
        this.beams.set(key, entry);
      }
      entry.halo.material.color.setHex(tint);
      entry.group.rotation.y += dt * 1.4;
    }

    for (const [key, entry] of this.beams.entries()) {
      if (!activeKeys.has(key)) {
        this.scene.remove(entry.group);
        entry.core.material.dispose();
        entry.halo.material.dispose();
        this.beams.delete(key);
      }
    }

    this.buffTimer += dt;
    if (this.buffTimer >= 2.5 && applyEffect) {
      this.buffTimer = 0;
      for (const b of world.beacons.values()) {
        if (!b.primary || b.level <= 0) continue;
        const evalRes = evaluateBeaconPyramid(world, b.x, b.y, b.z);
        if (!evalRes.skyClear || evalRes.level <= 0) continue;
        const dist = Math.hypot(player.pos.x - b.x, player.pos.y - b.y, player.pos.z - b.z);
        if (dist <= evalRes.radius) {
          const dur = 9 + evalRes.level * 2;
          const lvl = b.level >= 4 && b.secondary === 'upgrade' ? 2 : 1;
          applyEffect(b.primary, dur, lvl);
          if (b.level >= 4 && b.secondary === 'regen') applyEffect('regen', dur, 1);
        }
      }
    }
  }
}

function createWardenRig() {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshLambertMaterial({ color: 0x0b2029 });
  const boneMat = new THREE.MeshLambertMaterial({ color: 0x9fa89c });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x2cf2ec, transparent: true, opacity: 0.9 });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0x56ffff });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.32, 0.72), bodyMat);
  torso.position.y = 1.65;
  const heart = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.78), coreMat);
  heart.position.y = 1.62;
  const head = new THREE.Group();
  head.position.set(0, 2.58, 0);
  head.add(new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.62, 0.62), bodyMat));
  const tendrilL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.54, 0.14), glowMat);
  tendrilL.position.set(-0.62, 0.20, 0);
  const tendrilR = tendrilL.clone();
  tendrilR.position.x = 0.62;
  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.66), boneMat);
  brow.position.y = 0.22;
  head.add(tendrilL, tendrilR, brow);

  const armL = new THREE.Group(); armL.position.set(-0.82, 2.15, 0);
  const aL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.65, 0.46), bodyMat); aL.position.y = -0.68; armL.add(aL);
  const armR = new THREE.Group(); armR.position.set(0.82, 2.15, 0);
  const aR = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.65, 0.46), bodyMat); aR.position.y = -0.68; armR.add(aR);
  const legL = new THREE.Group(); legL.position.set(-0.34, 1.0, 0);
  const lL = new THREE.Mesh(new THREE.BoxGeometry(0.44, 1.0, 0.44), bodyMat); lL.position.y = -0.5; legL.add(lL);
  const legR = new THREE.Group(); legR.position.set(0.34, 1.0, 0);
  const lR = new THREE.Mesh(new THREE.BoxGeometry(0.44, 1.0, 0.44), bodyMat); lR.position.y = -0.5; legR.add(lR);

  root.add(torso, heart, head, armL, armR, legL, legR);
  return { root, head, heart, tendrilL, tendrilR, armL, armR, legL, legR, bodyMat, coreMat };
}

export class WardenBossManager {
  constructor(scene, world, cb = {}) {
    this.scene = scene;
    this.world = world;
    this.cb = cb; // { onPlayerDamage, onApplyEffect, onDrop, onXP, onParticle, onSound, onDefeated }
    this.active = false;
    this.hp = 500;
    this.maxHp = 500;
    this.anger = 0;
    this.pos = new THREE.Vector3(0, 12, 0);
    this.investigatePos = null;
    this.attackCooldown = 0;
    this.sonicCooldown = 4.5;
    this.darknessTimer = 0;
    this.heartbeatTimer = 0;
    this.hitFlash = 0;
    this.walkPhase = 0;
    this.rig = null;
    this.sonicBeam = null;
    this.sonicBeamTimer = 0;
  }

  summon(world, x, y, z) {
    this.world = world;
    this.clear();
    this.active = true;
    this.hp = this.maxHp;
    this.anger = 90;
    this.pos.set(x, y, z);
    this.investigatePos = new THREE.Vector3(x, y, z);
    this.sonicCooldown = 4.5;
    this.darknessTimer = 0;
    this.rig = instantiateBossRig('warden') || createWardenRig();
    this.rig.root.position.copy(this.pos);
    this.scene.add(this.rig.root);
    if (!this.rig.isGlb) {
      ensureModelLoaded('warden').then((tpl) => {
        if (!tpl || !this.active || !this.rig || this.rig.isGlb) return;
        const upgraded = instantiateBossRig('warden');
        if (!upgraded) return;
        this.scene.remove(this.rig.root);
        upgraded.root.position.copy(this.pos);
        upgraded.root.rotation.copy(this.rig.root.rotation);
        this.rig = upgraded;
        this.scene.add(this.rig.root);
      });
    }
    this.cb.onSound?.('roar');
    this.cb.onApplyEffect?.('darkness', 8, 1);
    this.cb.onParticle?.('sculk_soul', x, y + 1.5, z, 28);
  }

  clear() {
    this.active = false;
    if (this.rig) { this.scene.remove(this.rig.root); this.rig = null; }
    if (this.sonicBeam) { this.scene.remove(this.sonicBeam); this.sonicBeam.geometry?.dispose(); this.sonicBeam = null; }
  }

  getState() {
    return {
      active: this.active,
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      anger: Math.round(this.anger),
      investigating: Boolean(this.investigatePos),
      x: Number(this.pos.x.toFixed(1)),
      y: Number(this.pos.y.toFixed(1)),
      z: Number(this.pos.z.toFixed(1)),
    };
  }

  notifyVibration(x, y, z, angerAdd = 25, isPlayerSource = true) {
    if (!this.active) return;
    const d = Math.hypot(x - this.pos.x, y - this.pos.y, z - this.pos.z);
    if (d > 26) return;
    this.investigatePos = new THREE.Vector3(x, y, z);
    if (isPlayerSource) {
      this.anger = Math.min(150, this.anger + angerAdd);
    } else {
      // Decoy snowballs/arrows lure the Warden without angering it toward the player!
      this.anger = Math.max(0, this.anger - 12);
    }
    this.cb.onParticle?.('sculk_soul', this.pos.x, this.pos.y + 2.6, this.pos.z, 6);
  }

  damageWarden(amount) {
    if (!this.active || this.hp <= 0) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.anger = Math.min(150, this.anger + 35);
    this.hitFlash = 0.25;
    this.cb.onSound?.('attack');
    this.cb.onParticle?.('crit', this.pos.x, this.pos.y + 1.5, this.pos.z, 8);
    if (this.hp <= 0) {
      const { x, y, z } = this.pos;
      this.clear();
      this.cb.onDrop?.(BLOCK.SCULK_SENSOR, 1, x, y + 0.5, z);
      this.cb.onDrop?.(ITEM.ECHO_SHARD, 2, x, y + 0.5, z);
      this.cb.onXP?.(x, y + 0.5, z, 50);
      this.cb.onParticle?.('sculk_soul', x, y + 1.2, z, 36);
      this.cb.onDefeated?.();
    }
    return true;
  }

  raycastHit(origin, dir, maxDist = 5.5) {
    if (!this.active) return false;
    const tmp = new THREE.Vector3(this.pos.x, this.pos.y + 1.5, this.pos.z).sub(origin);
    const proj = tmp.dot(dir);
    if (proj >= 0 && proj <= maxDist && tmp.lengthSq() - proj * proj <= 1.25 * 1.25) {
      return this.damageWarden(8);
    }
    return false;
  }

  checkProjectileHit(pos, dmg) {
    if (!this.active) return false;
    if (pos.distanceTo(new THREE.Vector3(this.pos.x, this.pos.y + 1.5, this.pos.z)) < 1.8) {
      return this.damageWarden(dmg);
    }
    return false;
  }

  update(dt, player) {
    if (!this.active || !this.rig) return;
    const t = performance.now() * 0.001;
    this.anger = Math.max(0, this.anger - dt * 1.8);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.sonicCooldown = Math.max(0, this.sonicCooldown - dt);

    // Heartbeat & pulsing darkness
    const pulseRate = this.anger >= 80 ? 1.0 : 2.2;
    this.heartbeatTimer -= dt;
    if (this.heartbeatTimer <= 0) {
      this.heartbeatTimer = pulseRate;
      if (this.pos.distanceTo(new THREE.Vector3(player.pos.x, player.pos.y, player.pos.z)) < 24) {
        this.cb.onSound?.('heartbeat');
      }
    }
    const pulse = 0.55 + Math.abs(Math.sin(t * (this.anger >= 80 ? 5.0 : 2.2))) * 0.45;
    if (this.rig.isGlb) {
      for (const m of this.rig.mats || []) {
        if ('emissiveIntensity' in m) m.emissiveIntensity = 0.65 + 0.85 * pulse;
      }
    } else {
      this.rig.coreMat.color.setRGB(0.18 * pulse, 0.96 * pulse, 0.92 * pulse);
    }
    const tWob = Math.sin(t * (this.anger >= 80 ? 16 : 5)) * 0.22;
    this.rig.tendrilL.rotation.z = tWob;
    this.rig.tendrilR.rotation.z = -tWob;

    if (this.sonicBeamTimer > 0) {
      this.sonicBeamTimer -= dt;
      if (this.sonicBeamTimer <= 0 && this.sonicBeam) {
        this.scene.remove(this.sonicBeam);
        this.sonicBeam.geometry?.dispose();
        this.sonicBeam.material?.dispose();
        this.sonicBeam = null;
      }
    }

    const pDist = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
    if (pDist < 22) {
      this.darknessTimer -= dt;
      if (this.darknessTimer <= 0) {
        this.darknessTimer = 6.5;
        this.cb.onApplyEffect?.('darkness', 8, 1);
      }
    }

    const chasePlayer = this.anger >= 80 && player.mode === 'survival' && pDist < 28;
    const goal = chasePlayer
      ? new THREE.Vector3(player.pos.x, player.pos.y, player.pos.z)
      : (this.investigatePos || this.pos);
    const dx = goal.x - this.pos.x;
    const dz = goal.z - this.pos.z;
    const gDist = Math.hypot(dx, dz);
    if (gDist > 1.4) {
      const spd = chasePlayer ? 3.8 : 2.0;
      const nx = this.pos.x + (dx / gDist) * spd * dt;
      const nz = this.pos.z + (dz / gDist) * spd * dt;
      const blockedX = this.world?.getBlock(Math.floor(nx), Math.floor(this.pos.y + 1), Math.floor(this.pos.z)) > 1;
      const blockedZ = this.world?.getBlock(Math.floor(this.pos.x), Math.floor(this.pos.y + 1), Math.floor(nz)) > 1;
      if (!blockedX) this.pos.x = nx;
      if (!blockedZ) this.pos.z = nz;
      this.walkPhase += dt * spd * 3.0;
      this.rig.root.rotation.y = Math.atan2(dx, dz);
      this.rig.legL.rotation.x = Math.sin(this.walkPhase) * 0.55;
      this.rig.legR.rotation.x = -Math.sin(this.walkPhase) * 0.55;
      this.rig.armL.rotation.x = -Math.sin(this.walkPhase) * 0.55;
      this.rig.armR.rotation.x = Math.sin(this.walkPhase) * 0.55;
    } else if (!chasePlayer) {
      this.investigatePos = null;
    }

    // Keep Warden vertically near floor or target
    const surf = this.world?.getSurfaceY(Math.floor(this.pos.x), Math.floor(this.pos.z)) ?? this.pos.y;
    if (Math.abs(surf - this.pos.y) < 3.5) this.pos.y += (surf - this.pos.y) * Math.min(1, dt * 6);
    else if (chasePlayer) this.pos.y += (goal.y - this.pos.y) * Math.min(1, dt * 2.5);

    this.rig.root.position.copy(this.pos);
    this.rig.bodyMat.color.setHex(this.hitFlash > 0 ? (this.rig.isGlb ? 0xff6868 : 0x6a1a2a) : (this.rig.isGlb ? 0xffffff : 0x0b2029));
    if (this.hitFlash > 0) this.hitFlash -= dt;

    // Melee strike
    if (chasePlayer && pDist < 2.6 && Math.abs(player.pos.y - this.pos.y) < 2.8 && this.attackCooldown <= 0) {
      this.attackCooldown = 1.25;
      this.cb.onPlayerDamage?.(16, this.pos.x, this.pos.z);
    }

    // Wall-piercing Sonic Boom when player is 4..16m away!
    if (chasePlayer && pDist >= 4.0 && pDist <= 16.0 && this.sonicCooldown <= 0) {
      this.sonicCooldown = 5.0;
      const start = new THREE.Vector3(this.pos.x, this.pos.y + 1.65, this.pos.z);
      const end = new THREE.Vector3(player.pos.x, player.pos.y + 1.0, player.pos.z);
      const bGeo = new THREE.BufferGeometry().setFromPoints([start, end]);
      const bMat = new THREE.LineBasicMaterial({ color: 0x56ffff, linewidth: 3 });
      if (this.sonicBeam) { this.scene.remove(this.sonicBeam); this.sonicBeam.geometry?.dispose(); this.sonicBeam.material?.dispose(); }
      this.sonicBeam = new THREE.Line(bGeo, bMat);
      this.scene.add(this.sonicBeam);
      this.sonicBeamTimer = 0.65;
      this.cb.onSound?.('sonic_boom');
      this.cb.onParticle?.('sonic_boom', end.x, end.y, end.z, 18);
      this.cb.onPlayerDamage?.(10, this.pos.x, this.pos.z);
    }
  }
}
