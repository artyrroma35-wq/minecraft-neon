import * as THREE from 'three';
import { BLOCK, CHUNK_HEIGHT, DIMENSION, ITEM } from './constants.js';
import { evaluateBeaconPyramid } from './endgame.js';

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

    this.rig = createDragonRig();
    this.rig.root.position.copy(this.pos);
    this.scene.add(this.rig.root);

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
    this.rig.tailSegs.forEach((s, idx) => {
      s.position.y = Math.sin(performance.now() * 0.006 + idx * 0.7) * 0.35;
    });

    if (this.hitFlash > 0) {
      this.hitFlash -= dt;
      this.rig.mats[0].color.setHex(0x881422);
    } else {
      this.rig.mats[0].color.setHex(0x16161c);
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
    if (distToPlayer < 3.6 && Math.random() < dt * 2.2) {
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
    this.rig = createWitherRig();
    this.rig.root.position.copy(this.pos);
    this.scene.add(this.rig.root);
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
      this.rig.bodyMat.color.setHex(0x881422);
    } else {
      this.rig.bodyMat.color.setHex(0x1e1a20);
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
    this.coreGeo = new THREE.CylinderGeometry(0.16, 0.16, 76, 8, 1, true);
    this.haloGeo = new THREE.CylinderGeometry(0.36, 0.36, 76, 8, 1, true);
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
        group.position.set(b.x + 0.5, b.y + 38.5, b.z + 0.5);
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
        const dist = Math.hypot(player.pos.x - b.x, player.pos.z - b.z);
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
