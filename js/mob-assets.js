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

export function instantiateMobRig(type) {
  const template = templateCache.get(type);
  if (!template) return null;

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
