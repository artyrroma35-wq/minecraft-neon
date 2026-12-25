import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const MOB_MODEL_TYPES = [
  'pig',
  'cow',
  'sheep',
  'chicken',
  'zombie',
  'skeleton',
  'creeper',
  'spider',
  'wolf',
  'villager',
  'enderman',
  'slime',
  'fox',
  'iron_golem',
];

const MODEL_BASE_URL = './assets/models';
const loader = new GLTFLoader();
const templateCache = new Map(); // name -> THREE.Group
const loadPromises = new Map();  // name -> Promise<THREE.Group | null>
let preloadPromise = null;

function tuneTextureNearest(tex) {
  if (!tex) return;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
}

function tuneLoadedScene(root) {
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat) continue;
      if (mat.map) {
        mat.map.colorSpace = THREE.SRGBColorSpace;
        tuneTextureNearest(mat.map);
      }
      if (mat.emissiveMap) {
        mat.emissiveMap.colorSpace = THREE.SRGBColorSpace;
        tuneTextureNearest(mat.emissiveMap);
      }
      if ('roughness' in mat) mat.roughness = Math.max(0.84, mat.roughness ?? 0.92);
      if ('metalness' in mat) mat.metalness = 0.0;
      if ('envMapIntensity' in mat) mat.envMapIntensity = 0.0;
      mat.needsUpdate = true;
    }
  });
}

function loadOne(name) {
  if (templateCache.has(name)) return Promise.resolve(templateCache.get(name));
  if (loadPromises.has(name)) return loadPromises.get(name);
  const url = `${MODEL_BASE_URL}/${name}.glb`;
  const p = loader.loadAsync(url)
    .then((gltf) => {
      const root = gltf.scene;
      tuneLoadedScene(root);
      templateCache.set(name, root);
      return root;
    })
    .catch((err) => {
      console.error(`[mob-assets] Failed to load ${url}:`, err);
      return null;
    });
  loadPromises.set(name, p);
  return p;
}

export function preloadAllModels() {
  if (!preloadPromise) {
    const all = [...MOB_MODEL_TYPES, 'player'];
    preloadPromise = Promise.all(all.map((n) => loadOne(n))).then(() => true);
  }
  return preloadPromise;
}

export function areModelsReady() {
  return MOB_MODEL_TYPES.every((n) => templateCache.has(n)) && templateCache.has('player');
}

export function whenModelsReady() {
  return preloadAllModels();
}

export function hasModel(name) {
  return templateCache.has(name);
}

function cloneTemplateWithInstanceMaterials(template) {
  const clone = template.clone(true);
  const matCache = new Map(); // origMat.uuid -> clonedMat
  const matStates = []; // [{ mat, baseEmissive, baseEmissiveIntensity }]

  clone.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const swap = (orig) => {
      if (!orig) return orig;
      if (matCache.has(orig.uuid)) return matCache.get(orig.uuid);
      const m = orig.clone();
      // Keep shared texture references from template so _disposeInstance never kills cached GPU textures
      m.map = orig.map || null;
      m.emissiveMap = orig.emissiveMap || null;
      const baseEmissive = m.emissive ? m.emissive.clone() : new THREE.Color(0x000000);
      const baseEmissiveIntensity = typeof m.emissiveIntensity === 'number' ? m.emissiveIntensity : 1.0;
      matCache.set(orig.uuid, m);
      matStates.push({ mat: m, baseEmissive, baseEmissiveIntensity });
      return m;
    };
    obj.material = Array.isArray(obj.material) ? obj.material.map(swap) : swap(obj.material);
  });

  return { clone, allMats: Array.from(matCache.values()), matStates };
}

function findNode(root, name) {
  let found = null;
  root.traverse((o) => {
    if (!found && o.name === name) found = o;
  });
  return found;
}

function buildProceduralMobRig(type) {
  const root = new THREE.Group();
  const allMats = [];
  const matStates = [];
  const makeMat = (color, emissive = 0x000000, emissiveIntensity = 0) => {
    const m = new THREE.MeshLambertMaterial({ color, emissive, emissiveIntensity });
    allMats.push(m);
    matStates.push({ mat: m, baseEmissive: new THREE.Color(emissive), baseEmissiveIntensity: emissiveIntensity });
    return m;
  };
  let head = null, body = null, legs = [], arms = [], rods = [], tentacles = [];

  if (type === 'blaze') {
    const headMat = makeMat(0xffd236, 0xff8c00, 0.72);
    const rodMat = makeMat(0xffae1e, 0xff5a00, 0.85);
    const eyeMat = makeMat(0x281202, 0x000000, 0);
    head = new THREE.Group(); head.position.set(0, 1.55, 0);
    head.add(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.56), headMat));
    const el = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.04), eyeMat); el.position.set(-0.14, 0.04, 0.28);
    const er = el.clone(); er.position.x = 0.14;
    head.add(el, er);
    root.add(head);
    body = new THREE.Group(); body.position.set(0, 1.0, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rod = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56, 0.12), rodMat);
      rod.position.set(Math.cos(a) * (i % 2 === 0 ? 0.52 : 0.36), i % 2 === 0 ? 0.2 : -0.25, Math.sin(a) * (i % 2 === 0 ? 0.52 : 0.36));
      body.add(rod);
      rods.push(rod);
    }
    root.add(body);
  } else if (type === 'ghast') {
    const white = makeMat(0xf0eef0, 0x221010, 0.08);
    const dark = makeMat(0x4a4246, 0x000000, 0);
    const mouth = makeMat(0x3a1010, 0xff2211, 0.35);
    body = new THREE.Group(); body.position.set(0, 2.2, 0);
    body.add(new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 2.6), white));
    const el = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.18, 0.08), dark); el.position.set(-0.62, 0.2, 1.31);
    const er = el.clone(); er.position.x = 0.62;
    const mMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.08), mouth); mMesh.position.set(0, -0.45, 1.31);
    body.add(el, er, mMesh);
    for (let i = 0; i < 9; i++) {
      const tx = ((i % 3) - 1) * 0.72;
      const tz = (Math.floor(i / 3) - 1) * 0.72;
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.3 + (i % 3) * 0.25, 0.24), white);
      t.position.set(tx, -1.85, tz);
      body.add(t);
      tentacles.push(t);
    }
    root.add(body);
  } else if (type === 'piglin') {
    const skin = makeMat(0xd6967a);
    const tunic = makeMat(0x523428);
    const gold = makeMat(0xf2c230, 0x443000, 0.15);
    body = new THREE.Group(); body.position.set(0, 1.05, 0);
    body.add(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.30), tunic));
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 0.32), gold); belt.position.y = -0.22;
    body.add(belt);
    head = new THREE.Group(); head.position.set(0, 1.66, 0);
    head.add(new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.54, 0.50), skin));
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.14), skin); snout.position.set(0, -0.06, 0.30);
    const earL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 0.22), skin); earL.position.set(-0.30, 0.06, 0); earL.rotation.z = 0.25;
    const earR = earL.clone(); earR.position.x = 0.30; earR.rotation.z = -0.25;
    head.add(snout, earL, earR);
    const armL = new THREE.Group(); armL.position.set(-0.40, 1.32, 0);
    const aL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.68, 0.24), skin); aL.position.y = -0.28; armL.add(aL);
    const armR = new THREE.Group(); armR.position.set(0.40, 1.32, 0);
    const aR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.68, 0.24), skin); aR.position.y = -0.28;
    const sword = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.12), gold); sword.position.set(0, -0.58, 0.32); sword.rotation.x = Math.PI * 0.32;
    armR.add(aR, sword);
    const legL = new THREE.Group(); legL.position.set(-0.15, 0.68, 0);
    const lL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.68, 0.26), tunic); lL.position.y = -0.34; legL.add(lL);
    const legR = new THREE.Group(); legR.position.set(0.15, 0.68, 0);
    const lR = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.68, 0.26), tunic); lR.position.y = -0.34; legR.add(lR);
    arms = [armL, armR]; legs = [legL, legR];
    root.add(body, head, armL, armR, legL, legR);
  } else if (type === 'wither_skeleton') {
    const bone = makeMat(0x28242a, 0x050508, 0.05);
    const eyeMat = makeMat(0x78747c, 0x423e46, 0.25);
    const swordMat = makeMat(0x6c6e72, 0x000000, 0);
    body = new THREE.Group(); body.position.set(0, 1.35, 0);
    body.add(new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.86, 0.24), bone));
    head = new THREE.Group(); head.position.set(0, 2.02, 0);
    head.add(new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.54, 0.54), bone));
    const el = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.05), eyeMat); el.position.set(-0.14, 0.02, 0.28);
    const er = el.clone(); er.position.x = 0.14;
    head.add(el, er);
    const armL = new THREE.Group(); armL.position.set(-0.36, 1.72, 0);
    const aL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.82, 0.16), bone); aL.position.y = -0.34; armL.add(aL);
    const armR = new THREE.Group(); armR.position.set(0.36, 1.72, 0);
    const aR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.82, 0.16), bone); aR.position.y = -0.34;
    const sword = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.90, 0.12), swordMat); sword.position.set(0, -0.68, 0.34); sword.rotation.x = Math.PI * 0.34;
    armR.add(aR, sword);
    const legL = new THREE.Group(); legL.position.set(-0.14, 0.90, 0);
    const lL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.90, 0.16), bone); lL.position.y = -0.45; legL.add(lL);
    const legR = new THREE.Group(); legR.position.set(0.14, 0.90, 0);
    const lR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.90, 0.16), bone); lR.position.y = -0.45; legR.add(lR);
    arms = [armL, armR]; legs = [legL, legR];
    root.add(body, head, armL, armR, legL, legR);
  } else if (type === 'shulker') {
    const shell = makeMat(0x9a6ca0, 0x26122c, 0.06);
    const headMat = makeMat(0xf0ead6, 0x382c24, 0.08);
    const eyeMat = makeMat(0x161218, 0x000000, 0);
    body = new THREE.Group(); body.position.set(0, 0.25, 0);
    body.add(new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.50, 0.96), shell));
    head = new THREE.Group(); head.position.set(0, 0.52, 0);
    head.add(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), headMat));
    const el = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.08, 0.05), eyeMat); el.position.set(-0.11, 0.04, 0.24);
    const er = el.clone(); er.position.x = 0.11;
    head.add(el, er);
    const lid = new THREE.Group(); lid.position.set(0, 0.52, 0);
    const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.48, 0.98), shell);
    lidMesh.position.y = 0.24;
    lid.add(lidMesh);
    root.add(body, head, lid);
    const restRot = new Map();
    [head, body, lid].filter(Boolean).forEach((n) => restRot.set(n, n.rotation.clone()));
    return { modelRoot: root, allMats, matStates, head, body, lid, tail: null, collar: null, legs: [], arms: [], wings: [], spiderLeftLegs: [], spiderRightLegs: [], rods: [], tentacles: [], restRot, bow: null, isGlb: false };
  } else {
    return null;
  }

  const restRot = new Map();
  [head, body, ...legs, ...arms].filter(Boolean).forEach((n) => restRot.set(n, n.rotation.clone()));
  return { modelRoot: root, allMats, matStates, head, body, tail: null, collar: null, legs, arms, wings: [], spiderLeftLegs: [], spiderRightLegs: [], rods, tentacles, restRot, bow: null, isGlb: false };
}

export function instantiateMobRig(type) {
  const template = templateCache.get(type);
  if (!template) return buildProceduralMobRig(type);

  const { clone, allMats, matStates } = cloneTemplateWithInstanceMaterials(template);

  const head = findNode(clone, 'HeadPivot');
  const body = findNode(clone, 'Body') || findNode(clone, 'Torso');
  const tail = findNode(clone, 'TailPivot');
  const collar = findNode(clone, 'Collar');
  const wings = [findNode(clone, 'WingLPivot'), findNode(clone, 'WingRPivot')].filter(Boolean);
  const arms = [findNode(clone, 'ArmLPivot'), findNode(clone, 'ArmRPivot')].filter(Boolean);

  let legs = [];
  let spiderLeftLegs = [];
  let spiderRightLegs = [];
  if (type === 'spider') {
    spiderLeftLegs = [0, 1, 2, 3].map((i) => findNode(clone, `LegL${i}Pivot`)).filter(Boolean);
    spiderRightLegs = [0, 1, 2, 3].map((i) => findNode(clone, `LegR${i}Pivot`)).filter(Boolean);
    legs = [...spiderLeftLegs, ...spiderRightLegs];
  } else if (type === 'pig' || type === 'cow' || type === 'sheep' || type === 'creeper' || type === 'wolf' || type === 'fox') {
    legs = [
      findNode(clone, 'LegFLPivot'),
      findNode(clone, 'LegBRPivot'),
      findNode(clone, 'LegFRPivot'),
      findNode(clone, 'LegBLPivot'),
    ].filter(Boolean);
  } else {
    legs = [findNode(clone, 'LegLPivot'), findNode(clone, 'LegRPivot')].filter(Boolean);
  }

  // Record base rest rotations for additive procedural animation
  const restRot = new Map();
  const track = (n) => {
    if (n && !restRot.has(n)) restRot.set(n, n.rotation.clone());
  };
  track(head);
  track(body);
  track(tail);
  legs.forEach(track);
  arms.forEach(track);
  wings.forEach(track);

  // Classic Zombie outstretched arms pose (and Skeleton slight aiming raise holding bow)
  if (type === 'zombie' && arms.length === 2) {
    arms[0].rotation.x = -Math.PI * 0.48;
    arms[1].rotation.x = -Math.PI * 0.48;
    restRot.set(arms[0], arms[0].rotation.clone());
    restRot.set(arms[1], arms[1].rotation.clone());
  } else if (type === 'skeleton' && arms.length === 2) {
    arms[0].rotation.x = -Math.PI * 0.42;
    arms[0].rotation.y = -0.22;
    arms[1].rotation.x = -Math.PI * 0.46;
    arms[1].rotation.y = 0.08;
    restRot.set(arms[0], arms[0].rotation.clone());
    restRot.set(arms[1], arms[1].rotation.clone());
  }

  return {
    modelRoot: clone,
    allMats,
    matStates,
    head,
    body,
    tail,
    collar,
    legs,
    arms,
    wings,
    spiderLeftLegs,
    spiderRightLegs,
    restRot,
    bow: findNode(clone, 'Bow'),
    isGlb: true,
  };
}

export function instantiatePlayerRig() {
  const template = templateCache.get('player');
  if (!template) return null;

  const { clone, allMats, matStates } = cloneTemplateWithInstanceMaterials(template);
  const bodyRoot = findNode(clone, 'BodyRoot') || clone;
  const torso = findNode(clone, 'Torso');
  const headPivot = findNode(clone, 'HeadPivot');
  const armLPivot = findNode(clone, 'ArmLPivot');
  const armRPivot = findNode(clone, 'ArmRPivot');
  const legLPivot = findNode(clone, 'LegLPivot');
  const legRPivot = findNode(clone, 'LegRPivot');
  const heldAnchor = findNode(clone, 'HeldAnchor');

  return {
    modelRoot: clone,
    bodyRoot,
    torso,
    headPivot,
    armLPivot,
    armRPivot,
    legLPivot,
    legRPivot,
    heldAnchor,
    primaryMat: allMats[0] || null,
    allMats,
    matStates,
  };
}
