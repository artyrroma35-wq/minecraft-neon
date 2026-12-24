import * as THREE from 'three';
import { getDef, isBlock } from './blocks.js';
import { decodeArmorMask, getSkinPreset, lerpAngle } from './net-protocol.js';

function makeSkinCanvas(preset) {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d');
  // Head front face (16x16 crisp pixel art)
  ctx.fillStyle = preset.skin;
  ctx.fillRect(0, 0, 16, 16);
  // Hair band / hood
  ctx.fillStyle = preset.hair;
  ctx.fillRect(0, 0, 16, 5);
  ctx.fillRect(0, 4, 2, 3);
  ctx.fillRect(14, 4, 2, 3);
  if (preset.id === 'astro') {
    // Helmet visor frame
    ctx.fillStyle = preset.hair;
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#182436';
    ctx.fillRect(2, 4, 12, 8);
    ctx.fillStyle = preset.eyes;
    ctx.fillRect(3, 5, 4, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(4, 5, 2, 1);
    ctx.fillStyle = preset.accent;
    ctx.fillRect(0, 12, 16, 2);
  } else if (preset.id === 'creeper') {
    ctx.fillStyle = preset.accent;
    ctx.fillRect(3, 5, 3, 3);
    ctx.fillRect(10, 5, 3, 3);
    ctx.fillRect(6, 8, 4, 3);
    ctx.fillRect(5, 10, 2, 4);
    ctx.fillRect(9, 10, 2, 4);
  } else {
    // Eyes
    ctx.fillStyle = preset.id === 'enderman' || preset.id === 'lava' || preset.id === 'neon' ? '#101018' : '#f2f2f2';
    ctx.fillRect(2, 7, 4, 2);
    ctx.fillRect(10, 7, 4, 2);
    ctx.fillStyle = preset.eyes;
    ctx.fillRect(4, 7, 2, 2);
    ctx.fillRect(10, 7, 2, 2);
    if (preset.id === 'neon') {
      ctx.fillStyle = preset.accent;
      ctx.fillRect(0, 0, 16, 1);
      ctx.fillRect(0, 6, 16, 1);
      ctx.fillRect(0, 9, 16, 1);
    } else if (preset.id === 'steve' || preset.id === 'alex' || preset.id === 'knight') {
      // Subtle nose / mouth
      ctx.fillStyle = preset.accent;
      ctx.fillRect(6, 12, 4, 1);
      ctx.fillStyle = '#9c6e4e';
      ctx.fillRect(7, 9, 2, 2);
    }
  }
  return c;
}

export function renderSkinPreviewDataUrl(skinId) {
  const preset = getSkinPreset(skinId);
  return makeSkinCanvas(preset).toDataURL();
}

function makeNameSprite(name, isHost, hp = 20) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  const draw = (curName, curHost, curHp) => {
    ctx.clearRect(0, 0, 256, 64);
    const label = curHost ? `[HOST] ${curName}` : curName;
    ctx.font = 'bold 24px ui-monospace, monospace';
    const w = Math.min(244, Math.max(84, ctx.measureText(label).width + 24));
    const x0 = (256 - w) / 2;
    ctx.fillStyle = 'rgba(8, 12, 20, 0.72)';
    ctx.fillRect(x0, 6, w, 34);
    ctx.strokeStyle = curHost ? '#ffe04a' : '#4be6df';
    ctx.lineWidth = 2;
    ctx.strokeRect(x0, 6, w, 34);
    ctx.fillStyle = curHost ? '#ffe873' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 128, 24);

    // Mini health bar below nametag
    const barW = 96;
    const bx = (256 - barW) / 2;
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(bx, 45, barW, 8);
    const pct = Math.max(0, Math.min(1, curHp / 20));
    ctx.fillStyle = pct > 0.5 ? '#54e046' : pct > 0.25 ? '#ffcb2b' : '#eb3434';
    ctx.fillRect(bx + 1, 46, Math.round((barW - 2) * pct), 6);
  };
  draw(name, isHost, hp);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.1, 0.52, 1);
  sprite.position.set(0, 2.28, 0);
  sprite.renderOrder = 10;
  return {
    sprite,
    tex,
    mat,
    redraw: (n, h, health) => {
      draw(n, h, health);
      tex.needsUpdate = true;
    },
  };
}

function buildArmorOverlays() {
  const matIron = new THREE.MeshLambertMaterial({ color: 0xcbd2d8 });
  const matDia = new THREE.MeshLambertMaterial({ color: 0x4ee8e0 });
  const makeShell = (w, h, d, y, parent) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matIron);
    m.position.y = y;
    m.visible = false;
    parent.add(m);
    return m;
  };
  return { matIron, matDia, makeShell };
}

export class RemotePlayerManager {
  constructor(scene, getItemIcon, getBlockCubeMaterials = null) {
    this.scene = scene;
    this.getItemIcon = getItemIcon;
    this.getBlockCubeMaterials = getBlockCubeMaterials;
    this.players = new Map(); // peerId -> avatar state
    this.texLoader = new THREE.TextureLoader();
    this.iconMatCache = new Map();
    this.lightLevel = 1.0;
  }

  setLightLevel(skyIntensity) {
    this.lightLevel = Math.max(0.35, Math.min(1.0, skyIntensity));
    for (const p of this.players.values()) {
      if (p.hitFlash > 0) continue;
      for (const entry of p.tintMats) {
        entry.mat.color.copy(entry.base).multiplyScalar(this.lightLevel);
      }
    }
  }

  _getItemMat(id) {
    if (this.iconMatCache.has(id)) return this.iconMatCache.get(id);
    const tex = this.texLoader.load(this.getItemIcon(id));
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide });
    this.iconMatCache.set(id, mat);
    return mat;
  }

  upsert(peerId, info) {
    let p = this.players.get(peerId);
    if (!p) {
      p = this._createAvatar(peerId, info);
      this.players.set(peerId, p);
      this.scene.add(p.group);
    }
    const nextName = info.name || p.name;
    const nextHost = info.isHost != null ? Boolean(info.isHost) : p.isHost;
    const nextSkin = info.skin || p.skin;
    const nextHp = info.health != null ? info.health : p.health;

    if (nextName !== p.name || nextHost !== p.isHost || nextHp !== p.health) {
      p.name = nextName;
      p.isHost = nextHost;
      p.health = nextHp;
      p.tag.redraw(p.name, p.isHost, p.health);
    }
    if (nextSkin !== p.skin) {
      p.skin = nextSkin;
      this._applySkinColors(p, nextSkin);
    }
    if (info.mode) p.mode = info.mode;
    if (info.transport) p.transport = info.transport;
    if (info.ping != null) p.ping = info.ping;
    return p;
  }

  _createAvatar(peerId, info) {
    const preset = getSkinPreset(info.skin);
    const group = new THREE.Group();
    const bodyRoot = new THREE.Group();
    group.add(bodyRoot);

    const headCanvas = makeSkinCanvas(preset);
    const headFrontTex = new THREE.CanvasTexture(headCanvas);
    headFrontTex.magFilter = THREE.NearestFilter;
    headFrontTex.minFilter = THREE.NearestFilter;
    headFrontTex.colorSpace = THREE.SRGBColorSpace;

    const skinMat = new THREE.MeshLambertMaterial({ color: preset.skin });
    const hairMat = new THREE.MeshLambertMaterial({ color: preset.hair });
    const frontMat = new THREE.MeshLambertMaterial({ map: headFrontTex });
    const shirtMat = new THREE.MeshLambertMaterial({ color: preset.shirt });
    const pantsMat = new THREE.MeshLambertMaterial({ color: preset.pants });
    const accentMat = new THREE.MeshLambertMaterial({ color: preset.accent });
    const tintMats = [
      { mat: skinMat, base: new THREE.Color(preset.skin) },
      { mat: hairMat, base: new THREE.Color(preset.hair) },
      { mat: frontMat, base: new THREE.Color(0xffffff) },
      { mat: shirtMat, base: new THREE.Color(preset.shirt) },
      { mat: pantsMat, base: new THREE.Color(preset.pants) },
      { mat: accentMat, base: new THREE.Color(preset.accent) },
    ];

    // Head pivot at neck (y=1.42)
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.42, 0);
    const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), [
      skinMat, skinMat, hairMat, skinMat, frontMat, hairMat,
    ]);
    headMesh.position.set(0, 0.23, 0);
    headPivot.add(headMesh);
    bodyRoot.add(headPivot);

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.70, 0.25), shirtMat);
    torso.position.set(0, 1.07, 0);
    bodyRoot.add(torso);

    // Subtle chest stripe accent
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.14, 0.26), accentMat);
    stripe.position.set(0, 1.18, 0);
    bodyRoot.add(stripe);

    // Arms pivoted at shoulders
    const armGeom = new THREE.BoxGeometry(0.20, 0.68, 0.20);
    const armLPivot = new THREE.Group();
    armLPivot.position.set(-0.33, 1.38, 0);
    const armL = new THREE.Mesh(armGeom, shirtMat);
    armL.position.set(0, -0.32, 0);
    armLPivot.add(armL);
    bodyRoot.add(armLPivot);

    const armRPivot = new THREE.Group();
    armRPivot.position.set(0.33, 1.38, 0);
    const armR = new THREE.Mesh(armGeom, shirtMat);
    armR.position.set(0, -0.32, 0);
    armRPivot.add(armR);

    const heldGroup = new THREE.Group();
    heldGroup.position.set(0, -0.58, 0.22);
    armRPivot.add(heldGroup);
    bodyRoot.add(armRPivot);

    // Legs pivoted at hip
    const legGeom = new THREE.BoxGeometry(0.21, 0.72, 0.22);
    const legLPivot = new THREE.Group();
    legLPivot.position.set(-0.12, 0.72, 0);
    const legL = new THREE.Mesh(legGeom, pantsMat);
    legL.position.set(0, -0.36, 0);
    legLPivot.add(legL);
    bodyRoot.add(legLPivot);

    const legRPivot = new THREE.Group();
    legRPivot.position.set(0.12, 0.72, 0);
    const legR = new THREE.Mesh(legGeom, pantsMat);
    legR.position.set(0, -0.36, 0);
    legRPivot.add(legR);
    bodyRoot.add(legRPivot);

    // Armor shells (iron / diamond)
    const armor = buildArmorOverlays();
    const helmetShell = armor.makeShell(0.51, 0.51, 0.51, 0.24, headPivot);
    const chestShell = armor.makeShell(0.51, 0.66, 0.30, 1.09, bodyRoot);
    const legLShell = armor.makeShell(0.24, 0.42, 0.25, -0.18, legLPivot);
    const legRShell = armor.makeShell(0.24, 0.42, 0.25, -0.18, legRPivot);
    const bootLShell = armor.makeShell(0.25, 0.22, 0.26, -0.60, legLPivot);
    const bootRShell = armor.makeShell(0.25, 0.22, 0.26, -0.60, legRPivot);

    const tag = makeNameSprite(info.name || 'Player', Boolean(info.isHost), info.health ?? 20);
    group.add(tag.sprite);

    return {
      peerId,
      name: info.name || 'Player',
      skin: preset.id,
      isHost: Boolean(info.isHost),
      mode: info.mode || 'survival',
      transport: info.transport || 'relay',
      ping: info.ping ?? null,
      health: info.health ?? 20,
      group,
      bodyRoot,
      headPivot,
      torso,
      armLPivot,
      armRPivot,
      legLPivot,
      legRPivot,
      heldGroup,
      heldId: 0,
      armorMask: 0,
      armorParts: {
        helmetShell, chestShell, legLShell, legRShell, bootLShell, bootRShell,
        matIron: armor.matIron, matDia: armor.matDia,
      },
      skinMat, hairMat, frontMat, headFrontTex, shirtMat, pantsMat, accentMat,
      tintMats,
      tag,
      pos: new THREE.Vector3(info.x || 0, info.y || 40, info.z || 0),
      targetPos: new THREE.Vector3(info.x || 0, info.y || 40, info.z || 0),
      yaw: info.yaw || 0,
      targetYaw: info.yaw || 0,
      pitch: info.pitch || 0,
      targetPitch: info.pitch || 0,
      sneaking: false,
      sprinting: false,
      flying: false,
      walkPhase: 0,
      swingTimer: 0,
      hitFlash: 0,
      lastSeen: performance.now(),
      initializedPos: false,
    };
  }

  _applySkinColors(p, skinId) {
    const preset = getSkinPreset(skinId);
    const bases = [preset.skin, preset.hair, 0xffffff, preset.shirt, preset.pants, preset.accent];
    p.tintMats.forEach((entry, i) => {
      entry.base.set(bases[i]);
      entry.mat.color.copy(entry.base).multiplyScalar(this.lightLevel);
    });
    const nextTex = new THREE.CanvasTexture(makeSkinCanvas(preset));
    nextTex.magFilter = THREE.NearestFilter;
    nextTex.minFilter = THREE.NearestFilter;
    nextTex.colorSpace = THREE.SRGBColorSpace;
    p.frontMat.map = nextTex;
    p.headFrontTex.dispose();
    p.headFrontTex = nextTex;
  }

  applyMove(peerId, mv) {
    const p = this.players.get(peerId);
    if (!p || !mv) return;
    p.targetPos.set(mv.x, mv.y, mv.z);
    // Game camera looks along -Z at yaw=0, avatar face is on +Z so add PI
    p.targetYaw = mv.yaw + Math.PI;
    p.targetPitch = mv.pitch;
    p.sneaking = mv.sneaking;
    p.sprinting = mv.sprinting;
    p.flying = mv.flying;
    if (mv.swing) p.swingTimer = 0.24;
    if (!p.initializedPos) {
      p.pos.copy(p.targetPos);
      p.yaw = p.targetYaw;
      p.pitch = p.targetPitch;
      p.initializedPos = true;
    }
    if (mv.health !== p.health) {
      p.health = mv.health;
      p.tag.redraw(p.name, p.isHost, p.health);
    }
    if (mv.heldId !== p.heldId) {
      p.heldId = mv.heldId;
      this._updateHeld(p, mv.heldId);
    }
    if (mv.armorMask !== p.armorMask) {
      p.armorMask = mv.armorMask;
      this._updateArmor(p, mv.armorMask);
    }
    p.lastSeen = performance.now();
  }

  triggerSwing(peerId) {
    const p = this.players.get(peerId);
    if (p) p.swingTimer = 0.26;
  }

  flashHurt(peerId) {
    const p = this.players.get(peerId);
    if (!p) return;
    p.hitFlash = 0.26;
    p.tintMats.forEach((e) => e.mat.emissive?.setHex(0xaa1111));
  }

  _updateHeld(p, id) {
    while (p.heldGroup.children.length > 0) {
      const c = p.heldGroup.children.pop();
      c.geometry?.dispose();
    }
    if (!id || !getDef(id)) return;
    const def = getDef(id);
    if (isBlock(id) && !def.cross && def.model !== 'torch' && def.model !== 'ladder' && this.getBlockCubeMaterials) {
      const mats = this.getBlockCubeMaterials(id);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), mats);
      mesh.rotation.set(0.15, 0.55, 0.05);
      p.heldGroup.add(mesh);
    } else {
      const mat = this._getItemMat(id);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), mat);
      mesh.rotation.set(0.1, Math.PI / 2, 0.15);
      p.heldGroup.add(mesh);
    }
  }

  _updateArmor(p, mask) {
    const a = decodeArmorMask(mask);
    const ap = p.armorParts;
    const setPart = (mesh, tier) => {
      mesh.visible = tier > 0;
      if (tier === 1) mesh.material = ap.matIron;
      else if (tier === 2) mesh.material = ap.matDia;
    };
    setPart(ap.helmetShell, a.helmet);
    setPart(ap.chestShell, a.chestplate);
    setPart(ap.legLShell, a.leggings);
    setPart(ap.legRShell, a.leggings);
    setPart(ap.bootLShell, a.boots);
    setPart(ap.bootRShell, a.boots);
  }

  raycastHitPlayer(origin, dir, maxDist = 4.2) {
    let best = null;
    let bestDist = maxDist;
    const tmp = new THREE.Vector3();
    for (const p of this.players.values()) {
      tmp.set(p.pos.x, p.pos.y + 1.0, p.pos.z).sub(origin);
      const proj = tmp.dot(dir);
      if (proj < 0 || proj > bestDist) continue;
      const perpSq = tmp.lengthSq() - proj * proj;
      if (perpSq <= 0.58 * 0.58) {
        bestDist = proj;
        best = p;
      }
    }
    return best;
  }

  remove(peerId) {
    const p = this.players.get(peerId);
    if (!p) return;
    this.scene.remove(p.group);
    p.tag.tex.dispose();
    p.tag.mat.dispose();
    p.headFrontTex.dispose();
    p.tintMats.forEach((e) => e.mat.dispose());
    p.armorParts.matIron.dispose();
    p.armorParts.matDia.dispose();
    p.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    this.players.delete(peerId);
  }

  clearAll() {
    for (const id of Array.from(this.players.keys())) this.remove(id);
  }

  list() {
    return Array.from(this.players.values());
  }

  update(dt) {
    const alpha = Math.min(1, dt * 14);
    for (const p of this.players.values()) {
      const prevX = p.pos.x;
      const prevZ = p.pos.z;
      p.pos.lerp(p.targetPos, alpha);
      p.yaw = lerpAngle(p.yaw, p.targetYaw, alpha);
      p.pitch += (p.targetPitch - p.pitch) * alpha;

      p.group.position.copy(p.pos);
      p.group.rotation.y = p.yaw;
      p.headPivot.rotation.x = -p.pitch * 0.85;

      // Crouch/sneak pose
      p.bodyRoot.position.y = p.sneaking ? -0.14 : 0;
      p.torso.rotation.x = p.sneaking ? 0.28 : 0;

      // Limb swing driven by real horizontal velocity
      const spd = Math.hypot(p.pos.x - prevX, p.pos.z - prevZ) / Math.max(0.001, dt);
      if (spd > 0.25 && !p.flying) {
        p.walkPhase += dt * Math.min(12, spd * 2.1);
        const amp = Math.min(0.75, spd * 0.14);
        p.legLPivot.rotation.x = Math.sin(p.walkPhase) * amp;
        p.legRPivot.rotation.x = -Math.sin(p.walkPhase) * amp;
        p.armLPivot.rotation.x = -Math.sin(p.walkPhase) * amp * 0.85;
      } else {
        p.legLPivot.rotation.x *= 0.82;
        p.legRPivot.rotation.x *= 0.82;
        p.armLPivot.rotation.x *= 0.82;
      }

      if (p.swingTimer > 0) {
        p.swingTimer = Math.max(0, p.swingTimer - dt);
        const s = Math.sin((p.swingTimer / 0.24) * Math.PI);
        p.armRPivot.rotation.x = -1.35 * s;
        p.armRPivot.rotation.z = -0.25 * s;
      } else {
        p.armRPivot.rotation.x = spd > 0.25 && !p.flying ? Math.sin(p.walkPhase) * 0.45 : -0.05;
        p.armRPivot.rotation.z = 0;
      }

      if (p.hitFlash > 0) {
        p.hitFlash = Math.max(0, p.hitFlash - dt);
        if (p.hitFlash <= 0) {
          p.tintMats.forEach((e) => e.mat.emissive?.setHex(0x000000));
        }
      }
    }
  }
}
