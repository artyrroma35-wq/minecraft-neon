import * as THREE from 'three';
import { BLOCK, DIMENSION } from './constants.js';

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
