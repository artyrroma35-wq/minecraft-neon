import * as THREE from 'three';
import { getDef, isBlock } from './blocks.js';
import { decodeArmorMask, getSkinPreset, lerpAngle } from './net-protocol.js';
import { ensureModelLoaded, instantiatePlayerRig } from './mob-assets.js';

function paintBoxNet(ctx, u, v, w, h, d, fillFn) {
  const faces = {
    top:    [u + d,         v,     w, d],
    bottom: [u + d + w,     v,     w, d],
    right:  [u,             v + d, d, h],
    front:  [u + d,         v + d, w, h],
    left:   [u + d + w,     v + d, d, h],
    back:   [u + d + w + d, v + d, w, h],
  };
  for (const [name, [rx, ry, rw, rh]] of Object.entries(faces)) {
    fillFn(name, rx, ry, rw, rh);
  }
  return faces;
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function jitterColor(hex, amp, rng) {
  const c = new THREE.Color(hex);
  const d = (rng() - 0.5) * 2 * (amp / 255);
  const r = Math.max(0, Math.min(255, Math.round((c.r + d) * 255)));
  const g = Math.max(0, Math.min(255, Math.round((c.g + d) * 255)));
  const b = Math.max(0, Math.min(255, Math.round((c.b + d) * 255)));
  return `rgb(${r},${g},${b})`;
}

function fillNoise(ctx, x, y, w, h, hex, amp, rng) {
  for (let yy = 0; yy < h; yy++) {
    for (let xx = 0; xx < w; xx++) {
      ctx.fillStyle = jitterColor(hex, amp, rng);
      ctx.fillRect(x + xx, y + yy, 1, 1);
    }
  }
}

function makeSkinSheetCanvas(preset) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 64, 64);

  const seed = preset.id.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 77);
  const rng = makeRng(seed);

  // 1. Head base (0, 0) 8x8x8
  const hr = paintBoxNet(ctx, 0, 0, 8, 8, 8, (name, x, y, w, h) => {
    fillNoise(ctx, x, y, w, h, preset.skin, 10, rng);
    if (name === 'top') fillNoise(ctx, x, y, w, h, preset.hair, 10, rng);
    if (name === 'back') fillNoise(ctx, x, y, w, 6, preset.hair, 10, rng);
    if (name === 'left' || name === 'right') {
      fillNoise(ctx, x, y, w, 3, preset.hair, 10, rng);
      fillNoise(ctx, x + (name === 'left' ? 0 : 5), y + 3, 3, 2, preset.hair, 10, rng);
    }
  });

  // Paint head front face matching classic MC skins (Steve, Alex, Knight, Neon, Creeper, Enderman, Lava, Astro)
  const [fx, fy] = hr.front;
  if (preset.id === 'astro') {
    fillNoise(ctx, fx, fy, 8, 8, preset.hair, 8, rng);
    ctx.fillStyle = '#182436';
    ctx.fillRect(fx + 1, fy + 2, 6, 4);
    ctx.fillStyle = preset.eyes;
    ctx.fillRect(fx + 2, fy + 3, 2, 1);
    ctx.fillStyle = '#d8f4ff';
    ctx.fillRect(fx + 2, fy + 2, 2, 1);
    ctx.fillStyle = preset.accent;
    ctx.fillRect(fx, fy + 6, 8, 1);
  } else if (preset.id === 'creeper') {
    fillNoise(ctx, fx, fy, 8, 8, preset.skin, 22, rng);
    ctx.fillStyle = '#0c100b';
    ctx.fillRect(fx + 1, fy + 2, 2, 2);
    ctx.fillRect(fx + 5, fy + 2, 2, 2);
    ctx.fillRect(fx + 3, fy + 4, 2, 1);
    ctx.fillRect(fx + 2, fy + 5, 4, 2);
    ctx.fillRect(fx + 2, fy + 7, 1, 1);
    ctx.fillRect(fx + 5, fy + 7, 1, 1);
  } else {
    fillNoise(ctx, fx, fy, 8, 2, preset.hair, 8, rng);
    ctx.fillStyle = preset.hair;
    ctx.fillRect(fx, fy + 2, 1, 1);
    ctx.fillRect(fx + 7, fy + 2, 1, 1);
    // Eyes
    const eyeSclera = preset.id === 'enderman' || preset.id === 'lava' || preset.id === 'neon' ? '#12121a' : '#f4f4f2';
    ctx.fillStyle = eyeSclera;
    ctx.fillRect(fx + 1, fy + 4, 2, 1);
    ctx.fillRect(fx + 5, fy + 4, 2, 1);
    ctx.fillStyle = preset.eyes;
    ctx.fillRect(fx + 2, fy + 4, 1, 1);
    ctx.fillRect(fx + 5, fy + 4, 1, 1);
    if (preset.id === 'alex') {
      // Longer ginger side bangs on Alex
      fillNoise(ctx, fx, fy + 2, 1, 3, preset.hair, 8, rng);
      fillNoise(ctx, fx + 7, fy + 2, 1, 2, preset.hair, 8, rng);
      ctx.fillStyle = '#be9076';
      ctx.fillRect(fx + 3, fy + 5, 2, 1);
      ctx.fillStyle = '#cc8a7a';
      ctx.fillRect(fx + 3, fy + 6, 2, 1);
    } else if (preset.id === 'steve') {
      ctx.fillStyle = '#9a664a';
      ctx.fillRect(fx + 3, fy + 5, 2, 1);
      ctx.fillStyle = '#4c2e1c';
      ctx.fillRect(fx + 2, fy + 6, 4, 1);
      ctx.fillRect(fx + 2, fy + 7, 1, 1);
      ctx.fillRect(fx + 5, fy + 7, 1, 1);
      ctx.fillStyle = '#8a5840';
      ctx.fillRect(fx + 3, fy + 7, 2, 1);
    } else if (preset.id === 'neon') {
      ctx.fillStyle = preset.accent;
      ctx.fillRect(fx, fy + 0, 8, 1);
      ctx.fillRect(fx + 1, fy + 3, 2, 1);
      ctx.fillRect(fx + 5, fy + 3, 2, 1);
      ctx.fillRect(fx + 2, fy + 6, 4, 1);
    } else if (preset.id === 'knight') {
    // Clean medieval knight visor/beard trim (no clown lips!)
    ctx.fillStyle = '#3a3028';
    ctx.fillRect(fx + 2, fy + 6, 4, 1);
    ctx.fillStyle = '#8d96a0';
    ctx.fillRect(fx, fy, 8, 2);
    ctx.fillRect(fx, fy + 2, 1, 2);
    ctx.fillRect(fx + 7, fy + 2, 1, 2);
    ctx.fillStyle = '#b4bec8';
    ctx.fillRect(fx + 2, fy + 0, 4, 1);
  }
  }

  // 2. Torso (16, 16) 8x12x4
  const tr = paintBoxNet(ctx, 16, 16, 8, 12, 4, (_, x, y, w, h) => {
    fillNoise(ctx, x, y, w, h, preset.shirt, 10, rng);
  });
  const [tfx, tfy] = tr.front;
  if (preset.id !== 'creeper' && preset.id !== 'astro') {
    ctx.fillStyle = preset.skin;
    ctx.fillRect(tfx + 2, tfy, 4, 1);
    ctx.fillRect(tfx + 3, tfy + 1, 2, 1);
  }
  ctx.fillStyle = preset.accent;
  if (preset.id === 'knight') {
    // Subtle knight cross emblem on chest + belt
    ctx.fillStyle = '#5a626b';
    ctx.fillRect(tfx, tfy + 8, 8, 1);
    ctx.fillStyle = preset.accent;
    ctx.fillRect(tfx + 3, tfy + 3, 2, 5);
    ctx.fillRect(tfx + 2, tfy + 4, 4, 1);
  } else if (preset.id === 'alex') {
    ctx.fillRect(tfx, tfy + 8, 8, 1);
  } else if (preset.id === 'neon' || preset.id === 'astro') {
    ctx.fillRect(tfx, tfy + 4, 8, 2);
    ctx.fillRect(tfx + 3, tfy + 6, 2, 4);
  }

  // 3. Arms (right 40,16; left 32,48) 4x12x4
  for (const [u, v] of [[40, 16], [32, 48]]) {
    paintBoxNet(ctx, u, v, 4, 12, 4, (name, x, y, w, h) => {
      fillNoise(ctx, x, y, w, h, preset.skin, 10, rng);
      if (name === 'top') {
        fillNoise(ctx, x, y, w, h, preset.shirt, 10, rng);
      } else {
        fillNoise(ctx, x, y, w, 4, preset.shirt, 10, rng);
        ctx.fillStyle = preset.accent;
        if (preset.id === 'neon' || preset.id === 'astro') ctx.fillRect(x, y + 3, w, 1);
      }
    });
  }

  // 4. Legs (right 0,16; left 16,48) 4x12x4
  for (const [u, v] of [[0, 16], [16, 48]]) {
    paintBoxNet(ctx, u, v, 4, 12, 4, (name, x, y, w, h) => {
      fillNoise(ctx, x, y, w, h, preset.pants, 10, rng);
      if (name !== 'top') {
        fillNoise(ctx, x, y + h - 2, w, 2, '#4a4a4e', 10, rng);
      }
    });
  }

  // Subtle hat/helmet rim on outer head overlay (32, 0) for Knight / Astro / Neon
  if (preset.id === 'knight' || preset.id === 'astro' || preset.id === 'neon') {
    paintBoxNet(ctx, 32, 0, 8, 8, 8, (name, x, y, w, h) => {
      if (name === 'top') fillNoise(ctx, x, y, w, h, preset.id === 'neon' ? preset.accent : preset.hair, 6, rng);
      if (name === 'front') {
        ctx.fillStyle = preset.id === 'knight' ? '#9ba4ae' : preset.accent;
        ctx.fillRect(x, y, 8, 1);
      }
      if (name === 'back' || name === 'left' || name === 'right') {
        ctx.fillStyle = preset.id === 'knight' ? '#7d8690' : preset.hair;
        ctx.fillRect(x, y, w, 1);
      }
    });
  }

  return c;
}

function makeHeadPreviewCanvas(preset) {
  const sheet = makeSkinSheetCanvas(preset);
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sheet, 8, 8, 8, 8, 0, 0, 16, 16);
  return c;
}

export function renderSkinPreviewDataUrl(skinId) {
  const preset = getSkinPreset(skinId);
  return makeHeadPreviewCanvas(preset).toDataURL();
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
  const matIron = new THREE.MeshStandardMaterial({ color: 0xcbd2d8, roughness: 0.45, metalness: 0.45 });
  const matDia = new THREE.MeshStandardMaterial({ color: 0x4ee8e0, roughness: 0.32, metalness: 0.35 });
  const makeShell = (w, h, d, y, parent) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matIron);
    m.position.y = y;
    m.visible = false;
    parent.add(m);
    return m;
  };
  return { matIron, matDia, makeShell };
}

function buildSkinTexture(skinId) {
  const preset = getSkinPreset(skinId);
  const canvas = makeSkinSheetCanvas(preset);
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false; // glTF 2.0 top-left UV convention!
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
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

    // Hot-swap any preview/remote avatar created before player.glb finishes lazy loading
    ensureModelLoaded('player').then((tpl) => {
      if (!tpl) return;
      for (const p of this.players.values()) {
        if (!p.isGlb) this._attachGlbRig(p);
      }
    });
  }

  setLightLevel(skyIntensity) {
    this.lightLevel = Math.max(0.35, Math.min(1.0, skyIntensity));
    for (const p of this.players.values()) {
      if (p.hitFlash > 0 || !p.skinMats) continue;
      for (const mat of p.skinMats) {
        mat.color.setScalar(this.lightLevel);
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
      this._applySkinTexture(p, nextSkin);
    }
    if (info.mode) p.mode = info.mode;
    if (info.transport) p.transport = info.transport;
    if (info.ping != null) p.ping = info.ping;
    if (typeof info.x === 'number' && typeof info.y === 'number' && typeof info.z === 'number') {
      p.pos.set(info.x, info.y, info.z);
      p.targetPos.set(info.x, info.y, info.z);
      p.group.position.copy(p.pos);
      p.initializedPos = true;
    }
    if (typeof info.yaw === 'number') {
      p.yaw = info.yaw + Math.PI;
      p.targetYaw = info.yaw + Math.PI;
      p.group.rotation.y = p.yaw;
    }
    if (info.heldId != null && info.heldId !== p.heldId) {
      p.heldId = info.heldId;
      this._updateHeld(p, info.heldId);
    }
    return p;
  }

  _attachGlbRig(p) {
    const rig = instantiatePlayerRig();
    if (!rig) return false;
    if (p.modelRoot) p.group.remove(p.modelRoot);
    p.modelRoot = rig.modelRoot;
    p.bodyRoot = rig.bodyRoot;
    p.torso = rig.torso;
    p.headPivot = rig.headPivot;
    p.armLPivot = rig.armLPivot;
    p.armRPivot = rig.armRPivot;
    p.legLPivot = rig.legLPivot;
    p.legRPivot = rig.legRPivot;
    p.skinMats = rig.allMats;
    p.isGlb = true;
    p.group.add(rig.modelRoot);

    // Attach held item group to right arm anchor
    p.heldGroup = new THREE.Group();
    if (rig.heldAnchor) {
      rig.heldAnchor.add(p.heldGroup);
    } else if (rig.armRPivot) {
      p.heldGroup.position.set(0, -0.58, 0.20);
      rig.armRPivot.add(p.heldGroup);
    }

    // Armor shells scaled precisely to player.glb (1 px = 0.0625)
    const armor = buildArmorOverlays();
    const helmetShell = armor.makeShell(0.56, 0.56, 0.56, 0.25, p.headPivot);
    const chestShell = armor.makeShell(0.54, 0.72, 0.30, 1.12, p.bodyRoot);
    const legLShell = armor.makeShell(0.28, 0.44, 0.28, -0.20, p.legLPivot);
    const legRShell = armor.makeShell(0.28, 0.44, 0.28, -0.20, p.legRPivot);
    const bootLShell = armor.makeShell(0.29, 0.24, 0.29, -0.63, p.legLPivot);
    const bootRShell = armor.makeShell(0.29, 0.24, 0.29, -0.63, p.legRPivot);
    p.armorParts = {
      helmetShell, chestShell, legLShell, legRShell, bootLShell, bootRShell,
      matIron: armor.matIron, matDia: armor.matDia,
    };

    this._applySkinTexture(p, p.skin);
    if (p.heldId) this._updateHeld(p, p.heldId);
    if (p.armorMask) this._updateArmor(p, p.armorMask);
    return true;
  }

  _createAvatar(peerId, info) {
    const preset = getSkinPreset(info.skin);
    const group = new THREE.Group();
    const tag = makeNameSprite(info.name || 'Player', Boolean(info.isHost), info.health ?? 20);
    group.add(tag.sprite);

    const p = {
      peerId,
      name: info.name || 'Player',
      skin: preset.id,
      isHost: Boolean(info.isHost),
      mode: info.mode || 'survival',
      transport: info.transport || 'relay',
      ping: info.ping ?? null,
      health: info.health ?? 20,
      group,
      modelRoot: null,
      bodyRoot: null,
      headPivot: null,
      torso: null,
      armLPivot: null,
      armRPivot: null,
      legLPivot: null,
      legRPivot: null,
      heldGroup: null,
      heldId: 0,
      armorMask: 0,
      armorParts: null,
      skinMats: [],
      skinTex: null,
      isGlb: false,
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

    group.position.copy(p.pos);
    this._attachGlbRig(p);
    return p;
  }

  _applySkinTexture(p, skinId) {
    if (!p.skinMats || p.skinMats.length === 0) return;
    const nextTex = buildSkinTexture(skinId);
    for (const mat of p.skinMats) {
      mat.map = nextTex;
      mat.color.setScalar(this.lightLevel);
      mat.needsUpdate = true;
    }
    if (p.skinTex) p.skinTex.dispose();
    p.skinTex = nextTex;
  }

  applyMove(peerId, mv) {
    const p = this.players.get(peerId);
    if (!p || !mv) return;
    p.targetPos.set(mv.x, mv.y, mv.z);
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
    if (!p || !p.skinMats) return;
    p.hitFlash = 0.26;
    p.skinMats.forEach((m) => m.emissive?.setHex(0xaa1111));
  }

  // Held item rotation: stand swords/pickaxes up diagonally in front of right hand (never edge-on!)
  _updateHeld(p, id) {
    if (!p.heldGroup) return;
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
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.48), mat);
      // Place slightly out to the right/front and rotate minimally around Y so blade silhouette faces camera!
      mesh.position.set(-0.08, 0.04, 0.16);
      mesh.rotation.set(-0.18, 0.35, -0.32);
      p.heldGroup.add(mesh);
    }
  }

  _updateArmor(p, mask) {
    if (!p.armorParts) return;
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
    if (p.skinTex) p.skinTex.dispose();
    if (p.skinMats) p.skinMats.forEach((m) => m.dispose());
    if (p.armorParts) {
      p.armorParts.matIron.dispose();
      p.armorParts.matDia.dispose();
      for (const key of ['helmetShell', 'chestShell', 'legLShell', 'legRShell', 'bootLShell', 'bootRShell']) {
        p.armorParts[key]?.geometry?.dispose();
      }
    }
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

      if (p.headPivot) p.headPivot.rotation.x = -p.pitch * 0.85;
      if (p.bodyRoot) p.bodyRoot.position.y = p.sneaking ? -0.14 : 0;
      if (p.torso) p.torso.rotation.x = p.sneaking ? 0.28 : 0;

      const spd = Math.hypot(p.pos.x - prevX, p.pos.z - prevZ) / Math.max(0.001, dt);
      if (spd > 0.25 && !p.flying) {
        p.walkPhase += dt * Math.min(12, spd * 2.1);
        const amp = Math.min(0.75, spd * 0.14);
        if (p.legLPivot) p.legLPivot.rotation.x = Math.sin(p.walkPhase) * amp;
        if (p.legRPivot) p.legRPivot.rotation.x = -Math.sin(p.walkPhase) * amp;
        if (p.armLPivot) p.armLPivot.rotation.x = -Math.sin(p.walkPhase) * amp * 0.85;
      } else {
        if (p.legLPivot) p.legLPivot.rotation.x *= 0.82;
        if (p.legRPivot) p.legRPivot.rotation.x *= 0.82;
        if (p.armLPivot) p.armLPivot.rotation.x *= 0.82;
      }

      if (p.armRPivot) {
        if (p.swingTimer > 0) {
          p.swingTimer = Math.max(0, p.swingTimer - dt);
          const s = Math.sin((p.swingTimer / 0.24) * Math.PI);
          p.armRPivot.rotation.x = -1.35 * s;
          p.armRPivot.rotation.z = -0.25 * s;
        } else {
          p.armRPivot.rotation.x = spd > 0.25 && !p.flying ? Math.sin(p.walkPhase) * 0.45 : -0.05;
          p.armRPivot.rotation.z = 0;
        }
      }

      if (p.hitFlash > 0) {
        p.hitFlash = Math.max(0, p.hitFlash - dt);
        if (p.hitFlash <= 0 && p.skinMats) {
          p.skinMats.forEach((m) => m.emissive?.setHex(0x000000));
        }
      }
    }
  }
}
