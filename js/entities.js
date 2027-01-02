import * as THREE from 'three';
import { BIOME, BLOCK, CHUNK_HEIGHT, DIMENSION, ITEM, SEA_LEVEL } from './constants.js';
import { getDef, isLiquid, isSolid, WATERLOGGED_LUT } from './blocks.js';
import { ensureModelLoaded, hasModel, instantiateMobRig } from './mob-assets.js';
import { rollPiglinBarter } from './living-world.js';
import { isPlayerLookingAtMob } from './trails-trials.js';

export const MOB_SPECS = {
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
  wolf: {
    hostile: false, neutral: true, tameable: true, hp: 14, speed: 3.0, dmg: 4, width: 0.68, height: 0.90, shadowScale: 1.18,
    drops: [{ id: ITEM.BONE, min: 0, max: 1 }], xp: 2,
  },
  villager: {
    hostile: false, trader: true, hp: 20, speed: 1.4, dmg: 0, width: 0.65, height: 2.0, shadowScale: 1.18,
    drops: [{ id: ITEM.EMERALD, min: 0, max: 1 }], xp: 2,
  },
  enderman: {
    hostile: false, neutral: true, isEnderman: true, hp: 36, speed: 3.1, dmg: 5, width: 0.62, height: 2.9, shadowScale: 1.15,
    drops: [{ id: ITEM.ENDER_PEARL, min: 1, max: 2 }], xp: 7,
  },
  slime: {
    hostile: true, isSlime: true, hp: 12, speed: 2.1, dmg: 2, width: 0.85, height: 0.85, shadowScale: 1.24,
    drops: [{ id: ITEM.SLIME_BALL, min: 1, max: 3 }], xp: 3,
  },
  fox: {
    hostile: false, hp: 10, speed: 3.2, dmg: 0, width: 0.65, height: 0.72, shadowScale: 1.15,
    drops: [{ id: ITEM.FEATHER, min: 0, max: 1 }], xp: 2,
  },
  iron_golem: {
    hostile: false, guardian: true, hp: 60, speed: 1.6, dmg: 10, width: 1.2, height: 2.7, shadowScale: 1.32,
    drops: [{ id: ITEM.IRON_INGOT, min: 2, max: 4 }], xp: 8,
  },
  blaze: {
    hostile: true, flies: true, isBlaze: true, hp: 20, speed: 2.2, dmg: 5, width: 0.72, height: 1.9, shadowScale: 1.15,
    drops: [{ id: ITEM.BLAZE_ROD, min: 1, max: 2 }], xp: 10,
  },
  ghast: {
    hostile: true, flies: true, isGhast: true, hp: 14, speed: 1.8, dmg: 0, width: 2.6, height: 3.0, shadowScale: 1.35,
    drops: [{ id: ITEM.GHAST_TEAR, min: 1, max: 1 }, { id: ITEM.GUNPOWDER, min: 1, max: 2 }], xp: 10,
  },
  piglin: {
    hostile: true, neutralWithGold: true, hp: 16, speed: 2.65, dmg: 4, width: 0.65, height: 1.95, shadowScale: 1.18,
    drops: [{ id: ITEM.GOLD_INGOT, min: 0, max: 2 }], xp: 5,
  },
  piglin_brute: {
    hostile: true, hp: 40, speed: 2.95, dmg: 9, width: 0.72, height: 1.95, shadowScale: 1.24,
    drops: [{ id: ITEM.GOLD_INGOT, min: 1, max: 3 }], xp: 14,
  },
  wither_skeleton: {
    hostile: true, isWitherSkeleton: true, hp: 20, speed: 2.75, dmg: 6, width: 0.68, height: 2.35, shadowScale: 1.22,
    drops: [{ id: ITEM.COAL, min: 0, max: 1 }, { id: ITEM.BONE, min: 1, max: 2 }], xp: 8,
  },
  shulker: {
    hostile: true, isShulker: true, stationary: true, hp: 30, speed: 0, dmg: 0, width: 1.0, height: 1.05, shadowScale: 1.18,
    drops: [{ id: ITEM.SHULKER_SHELL, min: 1, max: 2 }], xp: 5,
  },
  // 0.3 pre-release Living World Mobs
  axolotl: {
    hostile: false, aquatic: true, isAxolotl: true, hp: 14, speed: 2.2, dmg: 2, width: 0.75, height: 0.45, shadowScale: 1.1,
    drops: [], xp: 2,
  },
  drowned: {
    hostile: true, aquatic: true, isDrowned: true, hp: 20, speed: 2.1, dmg: 4, width: 0.6, height: 1.95, shadowScale: 1.15,
    drops: [{ id: ITEM.ROTTEN_FLESH, min: 0, max: 2 }], xp: 5,
  },
  squid: {
    hostile: false, aquatic: true, isSquid: true, hp: 10, speed: 1.6, dmg: 0, width: 0.8, height: 0.85, shadowScale: 1.1,
    drops: [{ id: ITEM.INK_SAC, min: 1, max: 3 }], xp: 2,
  },
  dolphin: {
    hostile: false, aquatic: true, isDolphin: true, hp: 10, speed: 3.1, dmg: 0, width: 0.9, height: 0.65, shadowScale: 1.15,
    drops: [], xp: 2,
  },
  guardian: {
    hostile: true, aquatic: true, isGuardian: true, hp: 30, speed: 2.3, dmg: 6, width: 0.95, height: 0.95, shadowScale: 1.2,
    drops: [{ id: ITEM.PRISMARINE_SHARD, min: 0, max: 2 }, { id: ITEM.PRISMARINE_CRYSTALS, min: 0, max: 1 }], xp: 10,
  },
  elder_guardian: {
    hostile: true, aquatic: true, isGuardian: true, isElder: true, hp: 80, speed: 1.9, dmg: 8, width: 1.9, height: 1.9, shadowScale: 1.35,
    drops: [{ id: BLOCK.SPONGE, min: 1, max: 1 }, { id: ITEM.PRISMARINE_SHARD, min: 2, max: 4 }, { id: ITEM.PRISMARINE_CRYSTALS, min: 2, max: 3 }], xp: 20,
  },
  // 0.5 pre-release Tricky Trials, Illagers, Horses & Pale Garden
  breeze: {
    hostile: true, isBreeze: true, hp: 30, speed: 3.4, dmg: 3, width: 0.72, height: 1.78, shadowScale: 1.18,
    drops: [{ id: ITEM.BREEZE_ROD, min: 1, max: 2 }, { id: ITEM.WIND_CHARGE, min: 2, max: 4 }], xp: 10,
  },
  pillager: {
    hostile: true, isRaider: true, isPillager: true, hp: 24, speed: 2.6, dmg: 4, width: 0.65, height: 2.0, shadowScale: 1.18,
    drops: [{ id: ITEM.EMERALD, min: 0, max: 2 }, { id: ITEM.ARROW, min: 1, max: 3 }, { id: ITEM.OMINOUS_BOTTLE, min: 0, max: 1 }], xp: 6,
  },
  vindicator: {
    hostile: true, isRaider: true, hp: 24, speed: 3.3, dmg: 9, width: 0.65, height: 2.0, shadowScale: 1.18,
    drops: [{ id: ITEM.EMERALD, min: 1, max: 2 }], xp: 7,
  },
  evoker: {
    hostile: true, isRaider: true, isEvoker: true, hp: 24, speed: 2.4, dmg: 6, width: 0.65, height: 2.0, shadowScale: 1.18,
    drops: [{ id: ITEM.TOTEM_OF_UNDYING, min: 1, max: 1 }, { id: ITEM.EMERALD, min: 2, max: 4 }], xp: 14,
  },
  horse: {
    hostile: false, tameable: true, rideable: true, hp: 26, speed: 3.6, dmg: 0, width: 1.15, height: 1.65, shadowScale: 1.35,
    drops: [{ id: ITEM.SADDLE, min: 0, max: 1 }], xp: 3,
  },
  creaking: {
    hostile: true, isCreaking: true, hp: 40, speed: 3.8, dmg: 7, width: 0.78, height: 2.75, shadowScale: 1.24,
    drops: [{ id: BLOCK.PALE_OAK_LOG, min: 2, max: 4 }], xp: 12,
  },
  // Additional overworld, nether, and ocean mobs
  witch: {
    hostile: true, isRaider: true, isWitch: true, hp: 26, speed: 2.3, dmg: 5, width: 0.65, height: 2.15, shadowScale: 1.18,
    drops: [{ id: ITEM.REDSTONE, min: 1, max: 3 }, { id: ITEM.GLOWSTONE_DUST, min: 1, max: 2 }, { id: ITEM.POTION_HEALING, min: 0, max: 1 }], xp: 8,
  },
  ravager: {
    hostile: true, isRaider: true, isRavager: true, hp: 100, speed: 2.9, dmg: 12, width: 1.8, height: 2.15, shadowScale: 1.65,
    drops: [{ id: ITEM.SADDLE, min: 1, max: 1 }, { id: ITEM.EMERALD, min: 3, max: 6 }], xp: 20,
  },
  strider: {
    hostile: false, rideable: true, lavaWalker: true, hp: 20, speed: 2.5, dmg: 0, width: 0.95, height: 1.7, shadowScale: 1.24,
    drops: [{ id: ITEM.STRING, min: 2, max: 5 }], xp: 3,
  },
  hoglin: {
    hostile: true, isHoglin: true, hp: 40, speed: 3.0, dmg: 7, width: 1.35, height: 1.45, shadowScale: 1.38,
    drops: [{ id: ITEM.RAW_PORK, min: 2, max: 4 }], xp: 8,
  },
  cat: {
    hostile: false, tameable: true, isCat: true, hp: 10, speed: 3.3, dmg: 0, width: 0.6, height: 0.72, shadowScale: 1.05,
    drops: [{ id: ITEM.STRING, min: 0, max: 2 }], xp: 2,
  },
  cave_spider: {
    hostile: true, venomous: true, hp: 12, speed: 3.35, dmg: 3, width: 0.75, height: 0.55, shadowScale: 1.08,
    drops: [{ id: ITEM.STRING, min: 1, max: 2 }], xp: 6,
  },
  turtle: {
    hostile: false, aquatic: true, isTurtle: true, hp: 30, speed: 1.4, dmg: 0, width: 1.15, height: 0.55, shadowScale: 1.25,
    drops: [{ id: ITEM.TURTLE_SCUTE, min: 1, max: 2 }, { id: BLOCK.SEAGRASS, min: 0, max: 2 }], xp: 3,
  },
  pufferfish: {
    hostile: false, aquatic: true, venomous: true, isPufferfish: true, hp: 6, speed: 1.8, dmg: 3, width: 0.72, height: 0.72, shadowScale: 1.0,
    drops: [{ id: ITEM.PUFFERFISH, min: 1, max: 1 }, { id: ITEM.BONE_MEAL, min: 0, max: 1 }], xp: 2,
  },
  wandering_trader: {
    hostile: false, trader: true, isWanderingTrader: true, hp: 20, speed: 1.8, dmg: 0, width: 0.65, height: 2.05, shadowScale: 1.18,
    drops: [{ id: ITEM.LEAD, min: 1, max: 2 }, { id: ITEM.EMERALD, min: 1, max: 2 }], xp: 4,
  },
  llama: {
    hostile: false, neutral: true, tameable: true, hp: 22, speed: 2.2, dmg: 2, width: 0.9, height: 2.15, shadowScale: 1.22,
    drops: [{ id: ITEM.LEAD, min: 0, max: 1 }], xp: 2,
  },
  phantom: {
    hostile: true, flies: true, isPhantom: true, burnsInDay: true, hp: 20, speed: 4.1, dmg: 5, width: 0.95, height: 0.55, shadowScale: 1.18,
    drops: [{ id: ITEM.PHANTOM_MEMBRANE, min: 1, max: 2 }], xp: 7,
  },
  allay: {
    hostile: false, flies: true, isAllay: true, hp: 20, speed: 3.6, dmg: 0, width: 0.55, height: 0.75, shadowScale: 0.85,
    drops: [], xp: 3,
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
  mob.isGlb = Boolean(rig.isGlb);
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

  // Subtle living head motion + optional head tracking toward player
  if (rig.head) {
    const breath = Math.sin(m.idlePhase * 1.9 + m.id * 1.3);
    const lookYaw = m.headLookYaw != null
      ? m.headLookYaw
      : Math.sin(m.idlePhase * 0.65 + m.id * 2.1) * (moving ? 0.08 : 0.14);
    const nod = breath * 0.03 + (moving && m.type === 'chicken' ? Math.abs(Math.sin(m.walkPhase)) * 0.12 : 0);
    setRotX(rig.head, nod);
    setRotY(rig.head, lookYaw);
  }
  if (rig.tail) {
    setRotY(rig.tail, Math.sin(m.idlePhase * (m.tamed ? 6.5 : 2.2) + m.id) * (m.tamed ? 0.35 : 0.16));
  }
  if (rig.collar) {
    rig.collar.visible = Boolean(m.tamed);
  }
  if (rig.saddle) {
    rig.saddle.visible = Boolean(m.saddled);
  }
  if (rig.rods?.length) {
    rig.body.rotation.y += dt * 1.4;
    rig.rods.forEach((r, i) => {
      r.position.y = (i % 2 === 0 ? 0.2 : -0.25) + Math.sin(m.idlePhase * 3.5 + i) * 0.12;
    });
  }
  if (rig.tentacles?.length) {
    rig.tentacles.forEach((t, i) => {
      t.rotation.x = Math.sin(m.idlePhase * 2.6 + i * 0.9) * 0.18;
    });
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
  } else if (m.type === 'zombie' || m.type === 'skeleton' || m.type === 'enderman' || m.type === 'iron_golem' || m.type === 'wither_skeleton' || m.type === 'piglin' || m.type === 'piglin_brute' || m.type === 'drowned') {
    const legAmp = moving ? (m.type === 'iron_golem' ? 0.38 : 0.62) : 0;
    rig.legs.forEach((leg, idx) => {
      setRotX(leg, Math.sin(m.walkPhase + idx * Math.PI) * legAmp);
    });
    if (rig.arms.length === 2) {
      const sway = Math.sin(m.idlePhase * 2.1 + m.id) * 0.06;
      const swing = moving && (m.type === 'enderman' || m.type === 'iron_golem' || m.type === 'wither_skeleton' || m.type === 'piglin' || m.type === 'piglin_brute') ? Math.sin(m.walkPhase) * 0.5 : 0;
      const attackKick = m.attackCooldown > 0.72 ? Math.sin(((m.attackCooldown - 0.72) / 0.33) * Math.PI) * 0.55 : 0;
      setRotX(rig.arms[0], sway + swing - attackKick);
      setRotX(rig.arms[1], -sway - swing - attackKick);
    }
  } else if (m.type === 'dolphin' || m.type === 'guardian' || m.type === 'elder_guardian' || m.type === 'axolotl') {
    if (rig.tail) {
      setRotX(rig.tail, m.type === 'dolphin' ? Math.sin(m.idlePhase * 6.0 + m.id) * 0.28 : 0);
      setRotY(rig.tail, m.type !== 'dolphin' ? Math.sin(m.idlePhase * 6.2 + m.id) * 0.38 : 0);
    }
    if (rig.legs.length > 0) {
      rig.legs.forEach((leg, idx) => setRotX(leg, Math.sin(m.walkPhase + idx * Math.PI) * (moving ? 0.4 : 0.06)));
    }
  } else if (m.type === 'shulker' && rig.lid) {
    const peek = m.shulkerOpen ? 0.48 : 0.0;
    rig.lid.position.y += ((0.52 + peek) - rig.lid.position.y) * Math.min(1, dt * 8);
    rig.lid.rotation.y += (m.shulkerOpen ? dt * 0.8 : 0);
  } else if (m.type === 'villager') {
    const legAmp = moving ? 0.45 : 0;
    rig.legs.forEach((leg, idx) => {
      setRotX(leg, Math.sin(m.walkPhase + idx * Math.PI) * legAmp);
    });
  } else if (m.type === 'slime') {
    const squash = inAir ? 0.86 : 1.0 + Math.sin(m.idlePhase * 4.5 + m.id) * 0.06;
    if (rig.body) {
      rig.body.scale.set(1 / squash, squash, 1 / squash);
    }
  } else {
    // Diagonal hip-pivoted gait for quadrupeds (pig, cow, sheep, wolf, fox) and creeper
    const legAmp = moving ? (m.type === 'creeper' ? 0.56 : 0.48) : 0;
    rig.legs.forEach((leg, idx) => {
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
    this.maxMobs = 26;
    this.remoteMode = false;
    this.frozen = false;

    // Dedicated calibrated hemisphere + directional light synced to SkySystem for glTF PBR mobs
    this.hemiLight = new THREE.HemisphereLight(0xd4e8ff, 0x62704e, 0.85);
    scene.add(this.hemiLight);
    this.dirLight = new THREE.DirectionalLight(0xfff6e5, 0.90);
    this.dirLight.position.set(22, 40, 18);
    scene.add(this.dirLight);
    this._whiteCol = new THREE.Color(0xffffff);
    this._zenithFallback = new THREE.Color(0xcbe2ff);
    this._sunFallback = new THREE.Color(0xfff6e5);
    this._loadingTypes = new Set();
    this.modelsReadyPromise = Promise.resolve(true);
  }

  _requestMobModel(type) {
    if (hasModel(type) || this._loadingTypes.has(type)) return;
    this._loadingTypes.add(type);
    ensureModelLoaded(type).then((tpl) => {
      this._loadingTypes.delete(type);
      if (!tpl) return;
      for (const m of this.mobs) {
        if (m.type === type && !m.isGlb && !m.dying) {
          attachRigToMob(m);
          if (type === 'drowned' && m.rig?.tridentMesh) m.rig.tridentMesh.visible = Boolean(m.hasTrident);
          if (m.baby && m.rig?.head) m.rig.head.scale.setScalar(1.45);
        }
      }
    });
  }

  updateLighting(sky) {
    if (!sky) return;
    const si = Math.max(0.08, sky.skyIntensity ?? 1.0);
    // Noticeable night drop so mobs darken naturally with terrain while Spider eyes glow!
    const nightScale = si < 0.35 ? si * 0.62 : si;
    this.hemiLight.intensity = Math.max(0.09, nightScale * 0.86);
    this.hemiLight.color.copy(sky.zenithColor || this._zenithFallback).lerp(this._whiteCol, 0.56);
    this.hemiLight.groundColor.setRGB(0.24 * nightScale, 0.28 * nightScale, 0.20 * nightScale);

    this.dirLight.intensity = Math.max(0.05, nightScale * 1.05);
    this.dirLight.color.copy(sky.sunColor || this._sunFallback).lerp(this._whiteCol, 0.20);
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
      tamed: false,
      sitting: false,
      angry: false,
      strafeDir: Math.random() < 0.5 ? 1 : -1,
      strafeTimer: 2.0,
      hopTimer: 0.8 + Math.random() * 1.2,
      headLookYaw: null,
      baby: Boolean(opts?.baby),
      growTimer: opts?.baby ? 180 : 0,
      loveTimer: 0,
      breedCooldown: 0,
      fireTimer: 0,
      rangedCooldown: 1.8 + Math.random(),
    };

    attachRigToMob(mob);
    if (!mob.isGlb) this._requestMobModel(type);
    if (type === 'drowned') {
      mob.hasTrident = opts?.hasTrident != null ? Boolean(opts.hasTrident) : Math.random() < 0.32;
      if (mob.rig?.tridentMesh) mob.rig.tridentMesh.visible = mob.hasTrident;
    }
    if (mob.baby) {
      mob.group.scale.setScalar(0.56);
      if (mob.rig?.head) mob.rig.head.scale.setScalar(1.45);
    }
    this.mobs.push(mob);
    if (type === 'creaking') {
      this.callbacks.onCreakingSpawned?.(mob);
    }
    return mob;
  }

  feedMobForBreeding(mob, itemId) {
    if (!mob || mob.baby || mob.breedCooldown > 0) return false;
    const ok =
      ((mob.type === 'cow' || mob.type === 'sheep') && itemId === ITEM.WHEAT) ||
      (mob.type === 'pig' && (itemId === ITEM.WHEAT || itemId === ITEM.APPLE || itemId === ITEM.BREAD)) ||
      (mob.type === 'chicken' && itemId === ITEM.WHEAT_SEEDS) ||
      (mob.type === 'wolf' && (itemId === ITEM.RAW_BEEF || itemId === ITEM.COOKED_BEEF || itemId === ITEM.RAW_PORK || itemId === ITEM.COOKED_PORK));
    if (!ok) return false;
    mob.loveTimer = 18;
    this.callbacks.onParticle?.('heart', mob.pos.x, mob.pos.y + mob.spec.height, mob.pos.z, 6);
    return true;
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
        m._emissiveActive = true;
      } else if (m.spec.isCreeper && m.fuseTimer > 0.1 && Math.floor(m.fuseTimer * 12) % 2 === 0) {
        applyEmissiveState(m, 0xffffff, 0.9);
        m._emissiveActive = true;
      } else if (m._emissiveActive) {
        applyEmissiveState(m, null);
        m._emissiveActive = false;
      }
    }
  }

  raycastHitMob(origin, dir, maxDist = 4.2) {
    let best = null;
    let bestDist = maxDist;
    const tmp = new THREE.Vector3();
    for (const m of this.mobs) {
      if (m.dying || m.hp <= 0) continue;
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

  damageMob(mob, amount, knockDir = null, lootingLvl = 0) {
    if (!mob || mob.dying || mob.hp <= 0) return;
    if (mob.spec.isCreaking && this.callbacks.onCheckCreakingHeart) {
      const heartCheck = this.callbacks.onCheckCreakingHeart(mob);
      if (heartCheck?.protected) {
        mob.hitFlash = 0.2;
        const h = heartCheck.heart;
        if (h) {
          for (let step = 1; step <= 6; step++) {
            const t = step / 6;
            this.callbacks.onParticle?.(
              'flame',
              mob.pos.x + (h.x + 0.5 - mob.pos.x) * t,
              mob.pos.y + 1.2 + (h.y + 0.5 - (mob.pos.y + 1.2)) * t,
              mob.pos.z + (h.z + 0.5 - mob.pos.z) * t,
              1
            );
          }
        }
        this.callbacks.onSound?.('wood');
        return;
      }
    }
    const finalDmg = mob.spec.isShulker && !mob.shulkerOpen ? Math.max(1, amount * 0.5) : amount;
    mob.hp -= finalDmg;
    mob.hitFlash = 0.25;
    if (mob.spec.neutral && !mob.tamed) mob.angry = true;
    if (!mob.spec.hostile && !mob.spec.neutral && !mob.spec.guardian) mob.fleeTimer = 4.5;
    if (mob.spec.isEnderman && Math.random() < 0.55) {
      this._teleportEnderman(mob);
    }
    if (knockDir && !mob.spec.stationary) {
      mob.vel.x = knockDir.x * 6.5;
      mob.vel.z = knockDir.z * 6.5;
      mob.vel.y = 4.2;
      mob.yaw = Math.atan2(-knockDir.x, -knockDir.z);
    }
    this.callbacks.onSound?.('attack');
    this.callbacks.onMobSound?.(mob.type, mob.hp <= 0 ? 'death' : 'hurt', mob.pos.x, mob.pos.y + mob.spec.height * 0.5, mob.pos.z);
    if (mob.hp <= 0) {
      // Classic Minecraft red-tinted 90-degree fall death animation before smoke puff + drops
      mob.hp = 0;
      mob.dying = true;
      mob.deathTimer = 0.45;
      mob.hitFlash = 0.45;
      mob.lootingLvl = lootingLvl;
      mob.vel.x *= 0.45;
      mob.vel.z *= 0.45;
    }
  }

  _finishMobDeath(mob) {
    const lootingLvl = mob.lootingLvl || 0;
    this.callbacks.onParticle?.('smoke', mob.pos.x, mob.pos.y + mob.spec.height * 0.5, mob.pos.z, 12);
    for (const d of mob.spec.drops) {
      const cnt = d.min + Math.floor(Math.random() * (d.max - d.min + 1));
      if (cnt > 0) this.callbacks.onDrop?.(d.id, cnt, mob.pos.x, mob.pos.y + 0.4, mob.pos.z);
    }
    if (mob.spec.isWitherSkeleton && Math.random() < 0.28 + lootingLvl * 0.10) {
      this.callbacks.onDrop?.(BLOCK.WITHER_SKULL, 1, mob.pos.x, mob.pos.y + 0.5, mob.pos.z);
    }
    if (mob.spec.isDrowned && mob.hasTrident && Math.random() < 0.42 + lootingLvl * 0.10) {
      this.callbacks.onDrop?.(ITEM.TRIDENT, 1, mob.pos.x, mob.pos.y + 0.5, mob.pos.z);
    }
    if (this.callbacks.onXPOrb) this.callbacks.onXPOrb(mob.pos.x, mob.pos.y + 0.5, mob.pos.z, mob.spec.xp);
    else this.callbacks.onXP?.(mob.spec.xp);
    this._removeMob(mob);
  }

  _teleportEnderman(mob) {
    for (let tries = 0; tries < 8; tries++) {
      const tx = Math.floor(mob.pos.x + (Math.random() - 0.5) * 14);
      const tz = Math.floor(mob.pos.z + (Math.random() - 0.5) * 14);
      if (!this.world.getChunk(Math.floor(tx / 16), Math.floor(tz / 16))) continue;
      const ty = this.world.getSurfaceY(tx, tz);
      if (ty > 2 && ty < CHUNK_HEIGHT - 4) {
        mob.pos.set(tx + 0.5, ty, tz + 0.5);
        mob.group.position.copy(mob.pos);
        this.callbacks.onTeleportBurst?.(mob.pos.x, mob.pos.y + 1.2, mob.pos.z);
        return true;
      }
    }
    return false;
  }

  _removeMob(mob) {
    if (mob.spec?.isRaider && mob.hp <= 0) {
      this.callbacks.onRaiderKilled?.(mob);
    }
    this.callbacks.onMobRemoved?.(mob);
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
        const biome = this.world.getBiome(sx, sz);
        if (sy > 2 && sy < CHUNK_HEIGHT - 3 && isSolid(ground) && !isLiquid(this.world.getBlock(sx, sy, sz))) {
          if (this.world.dimension === DIMENSION.NETHER) {
            let types = ['blaze', 'piglin', 'piglin', 'wither_skeleton', 'ghast'];
            if (biome === BIOME.CRIMSON_FOREST) types = ['piglin', 'piglin', 'piglin', 'piglin_brute'];
            else if (biome === BIOME.WARPED_FOREST) types = ['enderman', 'enderman', 'enderman'];
            else if (biome === BIOME.SOUL_SAND_VALLEY) types = ['skeleton', 'ghast', 'skeleton', 'wither_skeleton'];
            else if (biome === BIOME.BASALT_DELTAS) types = ['blaze', 'ghast', 'magma_cube'.replace('magma_cube', 'slime')];
            const pick = types[Math.floor(Math.random() * types.length)];
            this.spawnMob(pick, sx + 0.5, pick === 'ghast' ? sy + 8 : sy, sz + 0.5);
          } else if (this.world.dimension === DIMENSION.END) {
            this.spawnMob('enderman', sx + 0.5, sy, sz + 0.5);
          } else {
            const light = this.world.getLight(sx, sy, sz);
            if (isNight || (light.sky <= 7 && light.block <= 7)) {
              const types = biome === BIOME.SWAMP
                ? ['slime', 'slime', 'zombie', 'skeleton']
                : ['zombie', 'skeleton', 'creeper', 'spider', 'enderman', 'slime'];
              this.spawnMob(types[Math.floor(Math.random() * types.length)], sx + 0.5, sy, sz + 0.5);
            } else if (ground === BLOCK.GRASS) {
              let types = ['pig', 'cow', 'sheep', 'chicken'];
              if (biome === BIOME.TAIGA || biome === BIOME.FOREST) types = ['wolf', 'fox', 'sheep', 'pig', 'chicken'];
              else if (biome === BIOME.SWAMP) types = ['slime', 'pig', 'chicken'];
              else if (biome === BIOME.PLAINS && Math.random() < 0.08) types = ['villager'];
              else if (biome === BIOME.PLAINS && Math.random() < 0.04) types = ['iron_golem'];
              this.spawnMob(types[Math.floor(Math.random() * types.length)], sx + 0.5, sy, sz + 0.5);
            }
          }
        } else if (this.world.dimension === DIMENSION.OVERWORLD && biome === BIOME.OCEAN) {
          const wy = SEA_LEVEL - 4 - Math.floor(Math.random() * 6);
          const wb = this.world.getBlock(sx, wy, sz);
          if (wb === BLOCK.WATER || WATERLOGGED_LUT[wb]) {
            const aq = isNight ? ['drowned', 'squid', 'dolphin'] : ['squid', 'dolphin', 'squid', 'drowned'];
            this.spawnMob(aq[Math.floor(Math.random() * aq.length)], sx + 0.5, wy, sz + 0.5);
          }
        }
      }
    }

    // 2. Step each mob
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i];

      if (m.dying) {
        m.deathTimer -= dt;
        const progress = Math.min(1, 1 - Math.max(0, m.deathTimer) / 0.45);
        m.group.rotation.z = progress * (Math.PI * 0.48);
        m.group.position.set(m.pos.x, m.pos.y + Math.sin(progress * Math.PI) * 0.15, m.pos.z);
        applyEmissiveState(m, 0xb01818, 0.95);
        m._emissiveActive = true;
        if (m.deathTimer <= 0) this._finishMobDeath(m);
        continue;
      }

      const dxp = player.pos.x - m.pos.x;
      const dzp = player.pos.z - m.pos.z;
      const dyp = player.pos.y - m.pos.y;
      const dist = Math.hypot(dxp, dzp);

      // Occasional living ambient mob vocal cue when nearby
      m.ambientTimer = (m.ambientTimer ?? (4 + Math.random() * 10)) - dt;
      if (m.ambientTimer <= 0) {
        m.ambientTimer = 7 + Math.random() * 14;
        if (dist < 14) {
          this.callbacks.onMobSound?.(m.type, 'idle', m.pos.x, m.pos.y + m.spec.height * 0.6, m.pos.z);
        }
      }

      // Despawn very distant mobs
      if (dist > 64) {
        this._removeMob(m);
        continue;
      }

      // Baby growth, breeding love timer & fire DoT
      if (m.baby) {
        m.growTimer -= dt;
        if (m.growTimer <= 0) {
          m.baby = false;
          m.group.scale.setScalar(1);
          if (m.rig?.head) m.rig.head.scale.setScalar(1);
        }
      }
      if (m.ridden) {
        const swing = Math.sin(m.walkPhase || 0) * Math.min(0.65, Math.hypot(m.vel.x, m.vel.z) * 0.08);
        if (m.parts?.legs?.length >= 4) {
          m.parts.legs[0].rotation.x = swing;
          m.parts.legs[1].rotation.x = -swing;
          m.parts.legs[2].rotation.x = -swing;
          m.parts.legs[3].rotation.x = swing;
        }
        continue;
      }
      if (m.breedCooldown > 0) m.breedCooldown -= dt;
      if (m.loveTimer > 0) {
        m.loveTimer -= dt;
        if (Math.random() < dt * 2.5) this.callbacks.onParticle?.('heart', m.pos.x, m.pos.y + m.spec.height, m.pos.z, 1);
        for (const o of this.mobs) {
          if (o === m || o.type !== m.type || o.loveTimer <= 0 || o.baby) continue;
          if (m.pos.distanceTo(o.pos) < 3.4) {
            m.loveTimer = 0; o.loveTimer = 0;
            m.breedCooldown = 45; o.breedCooldown = 45;
            this.spawnMob(m.type, (m.pos.x + o.pos.x) * 0.5, m.pos.y, (m.pos.z + o.pos.z) * 0.5, null, { baby: true });
            if (this.callbacks.onXPOrb) this.callbacks.onXPOrb(m.pos.x, m.pos.y + 0.6, m.pos.z, 3);
            else this.callbacks.onXP?.(3);
            break;
          }
        }
      }
      if (m.fireTimer > 0) {
        m.fireTimer -= dt;
        if (Math.random() < dt * 6) this.callbacks.onParticle?.('flame', m.pos.x, m.pos.y + 0.8, m.pos.z, 1);
        m.hp -= dt * 1.4;
        if (m.hp <= 0) { m.hp = 0.01; this.damageMob(m, 1); continue; }
      }

      // Daylight burn for zombies/skeletons
      if (m.spec.burnsInDay && !isNight && this.world.dimension === DIMENSION.OVERWORLD && this.world.getSkyLight(Math.floor(m.pos.x), Math.floor(m.pos.y + 1), Math.floor(m.pos.z)) >= 14) {
        m.hitFlash = 0.2;
        m.hp -= dt * 2.2;
        if (m.hp <= 0) {
          m.hp = 0.01;
          this.damageMob(m, 1);
          continue;
        }
      }

      // Smooth head look-at when player is close (< 8 blocks)
      if (dist < 8.0) {
        const toPlayerYaw = Math.atan2(dxp, dzp);
        let diff = ((toPlayerYaw - m.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (diff < -Math.PI) diff += Math.PI * 2;
        m.headLookYaw = Math.max(-0.85, Math.min(0.85, diff));
      } else {
        m.headLookYaw = null;
      }

      // Soft herd separation to avoid overlapping stacks of mobs
      let sepX = 0;
      let sepZ = 0;
      for (let j = 0; j < this.mobs.length; j++) {
        if (j === i) continue;
        const o = this.mobs[j];
        const sx = m.pos.x - o.pos.x;
        const sz = m.pos.z - o.pos.z;
        const d2 = sx * sx + sz * sz;
        if (d2 > 0.0001 && d2 < 0.85) {
          const inv = (1 - Math.sqrt(d2)) / Math.sqrt(d2);
          sepX += sx * inv * 1.4;
          sepZ += sz * inv * 1.4;
        }
      }

      // AI target velocity
      let moveSpeed = 0;
      let moveAngle = m.yaw;
      m.attackCooldown = Math.max(0, m.attackCooldown - dt);

      // Piglin bartering admiration timer (pauses, sparkles, drops loot!)
      if (m.admireTimer > 0) {
        m.admireTimer -= dt;
        if (Math.random() < dt * 4) this.callbacks.onParticle?.('sparkle', m.pos.x, m.pos.y + 1.3, m.pos.z, 1);
        if (m.admireTimer <= 0) {
          const loot = rollPiglinBarter();
          this.callbacks.onDrop?.(loot.id, loot.count, m.pos.x, m.pos.y + 0.9, m.pos.z);
          this.callbacks.onBarterComplete?.(m, loot);
        }
        m.group.position.copy(m.pos);
        animateMobRig(m, dt, 0, false);
        continue;
      }

      // Guardian / Elder Guardian laser & Mining Fatigue aura
      if (m.spec.isGuardian && player.mode === 'survival' && dist < 18) {
        m.laserTimer = (m.laserTimer || 0) + dt;
        if (m.laserTimer >= 2.2) {
          m.laserTimer = 0;
          this.callbacks.onPlayerDamage?.(m.spec.dmg, m.pos.x, m.pos.z);
          this.callbacks.onParticle?.('sparkle', player.pos.x, player.pos.y + 1.1, player.pos.z, 8);
        }
      } else {
        m.laserTimer = 0;
      }
      if (m.spec.isElder && player.mode === 'survival' && dist < 24) {
        m.fatigueTimer = (m.fatigueTimer || 0) - dt;
        if (m.fatigueTimer <= 0) {
          m.fatigueTimer = 18;
          this.callbacks.onApplyEffect?.('mining_fatigue', 20, 1);
        }
      }
      if (m.spec.isDolphin && player.inWater && dist < 7) {
        this.callbacks.onApplyEffect?.('dolphins_grace', 5, 1);
      }
      // Drowned ranged Trident throw
      if (m.spec.isDrowned && m.hasTrident && player.mode === 'survival' && dist > 3.5 && dist < 16) {
        m.rangedCooldown = (m.rangedCooldown || 2.0) - dt;
        if (m.rangedCooldown <= 0 && this.callbacks.onShootTrident) {
          m.rangedCooldown = 3.2;
          const origin = new THREE.Vector3(m.pos.x, m.pos.y + 1.45, m.pos.z);
          const aim = new THREE.Vector3(player.pos.x - origin.x, (player.pos.y + 1.0) - origin.y, player.pos.z - origin.z).normalize();
          this.callbacks.onShootTrident(origin, aim, 'drowned');
        }
      }
      // 0.5 pre-release: Creaking freezes completely whenever the player looks directly at it!
      if (m.spec.isCreaking && player.mode === 'survival') {
        const cy = Math.cos(player.pitch || 0);
        const lookDir = {
          x: -Math.sin(player.yaw || 0) * cy,
          y: Math.sin(player.pitch || 0),
          z: -Math.cos(player.yaw || 0) * cy,
        };
        if (isPlayerLookingAtMob(player.pos, lookDir, m.pos, 28)) {
          m.group.position.copy(m.pos);
          m.group.rotation.y = m.yaw;
          animateMobRig(m, dt, 0, false);
          continue;
        }
      }
      // 0.5 pre-release: Breeze leaps & shoots Wind Charges
      if (m.spec.isBreeze && player.mode === 'survival' && dist > 2.5 && dist < 18) {
        m.rangedCooldown = (m.rangedCooldown || 1.6) - dt;
        if (m.onGround && Math.random() < dt * 1.4) m.vel.y = 7.8;
        if (m.rangedCooldown <= 0 && this.callbacks.onShootWindCharge) {
          m.rangedCooldown = 2.4;
          const origin = new THREE.Vector3(m.pos.x, m.pos.y + 1.3, m.pos.z);
          const aim = new THREE.Vector3(player.pos.x - origin.x, (player.pos.y + 0.9) - origin.y, player.pos.z - origin.z).normalize();
          this.callbacks.onShootWindCharge(origin, aim, 'breeze');
        }
      }
      // 0.5 pre-release: Pillager ranged Crossbow bolts & Evoker fang burst
      if (m.spec.isPillager && player.mode === 'survival' && dist > 3.5 && dist < 20) {
        m.rangedCooldown = (m.rangedCooldown || 2.0) - dt;
        if (m.rangedCooldown <= 0 && this.callbacks.onShootArrow) {
          m.rangedCooldown = 2.6;
          const origin = new THREE.Vector3(m.pos.x, m.pos.y + 1.45, m.pos.z);
          const aim = new THREE.Vector3(player.pos.x - origin.x, (player.pos.y + 1.0) - origin.y, player.pos.z - origin.z).normalize();
          this.callbacks.onShootArrow(origin, aim, 'pillager');
        }
      }
      if (m.spec.isEvoker && player.mode === 'survival' && dist < 14) {
        m.rangedCooldown = (m.rangedCooldown || 3.0) - dt;
        if (m.rangedCooldown <= 0) {
          m.rangedCooldown = 3.8;
          this.callbacks.onPlayerDamage?.(6, m.pos.x, m.pos.z);
          this.callbacks.onParticle?.('portal', player.pos.x, player.pos.y + 0.4, player.pos.z, 14);
        }
      }

      // Guardian / Axolotl / Tamed Wolf hunting nearest hostile mob
      if ((m.spec.guardian || (m.tamed && !m.sitting)) && this.mobs.length > 1) {
        let tgt = null;
        let tgtD = 12;
        for (const o of this.mobs) {
          if (!o.spec.hostile) continue;
          const od = Math.hypot(o.pos.x - m.pos.x, o.pos.z - m.pos.z);
          if (od < tgtD) { tgtD = od; tgt = o; }
        }
        if (tgt) {
          m.yaw = Math.atan2(tgt.pos.x - m.pos.x, tgt.pos.z - m.pos.z);
          moveAngle = m.yaw;
          moveSpeed = m.spec.speed;
          if (tgtD < 1.8 && m.attackCooldown <= 0) {
            m.attackCooldown = 0.9;
            this.damageMob(tgt, m.spec.dmg, new THREE.Vector3(Math.sin(m.yaw), 0.2, Math.cos(m.yaw)));
          }
        } else if (m.tamed && !m.sitting && dist > 3.2) {
          m.yaw = Math.atan2(dxp, dzp);
          moveAngle = m.yaw;
          moveSpeed = dist > 10 ? m.spec.speed * 1.35 : m.spec.speed * 0.95;
        }
      } else if (m.sitting) {
        moveSpeed = 0;
      } else if ((m.spec.hostile && !(m.spec.neutralWithGold && !m.angry && this.callbacks.isPlayerWearingGold?.())) || m.angry) {
        if (player.mode === 'survival' && dist < 18) {
          m.yaw = Math.atan2(dxp, dzp);
          moveAngle = m.yaw;
          moveSpeed = m.spec.speed;
        } else {
          m.wanderTimer -= dt;
          if (m.wanderTimer <= 0) {
            m.wanderTimer = 1.8 + Math.random() * 4.5;
            if (Math.random() < 0.55) { m.yaw = Math.random() * Math.PI * 2; m.moving = true; } else { m.moving = false; }
          }
          moveSpeed = m.moving ? m.spec.speed * 0.55 : 0;
        }
        if (player.mode === 'survival' && dist < 18) {

        if (m.type === 'skeleton' && dist > 3.2 && dist < 15) {
          m.strafeTimer -= dt;
          if (m.strafeTimer <= 0) { m.strafeTimer = 1.6 + Math.random(); m.strafeDir *= -1; }
          moveAngle = m.yaw + m.strafeDir * 1.05;
          m.rangedCooldown -= dt;
          if (m.rangedCooldown <= 0 && this.callbacks.onShootArrow) {
            m.rangedCooldown = 2.1;
            const origin = new THREE.Vector3(m.pos.x, m.pos.y + 1.45, m.pos.z);
            const aim = new THREE.Vector3(player.pos.x - m.pos.x, (player.pos.y + 1.0) - origin.y + dist * 0.08, player.pos.z - m.pos.z).normalize();
            this.callbacks.onShootArrow(origin, aim, 'skeleton');
          }
        }
        if ((m.spec.isBlaze || m.spec.isGhast) && dist < 24) {
          m.rangedCooldown -= dt;
          if (m.rangedCooldown <= 0 && this.callbacks.onShootFireball) {
            m.rangedCooldown = m.spec.isGhast ? 3.4 : 2.3;
            const origin = new THREE.Vector3(m.pos.x, m.pos.y + m.spec.height * 0.55, m.pos.z);
            const aim = new THREE.Vector3(player.pos.x - origin.x, (player.pos.y + 1.1) - origin.y, player.pos.z - origin.z).normalize();
            this.callbacks.onShootFireball(origin, aim, Boolean(m.spec.isGhast));
          }
        }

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
        } else if (dist < 1.55 && Math.abs(dyp) < 1.8 && m.attackCooldown <= 0 && !m.spec.isShulker && !m.spec.isGuardian) {
          m.attackCooldown = 1.05;
          this.callbacks.onPlayerDamage?.(
            m.spec.dmg,
            m.pos.x,
            m.pos.z,
            m.spec.isWitherSkeleton ? { effect: 'wither', duration: 6 } : null
          );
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

      // Stationary Shulker turret AI (peeks open and fires homing levitation bullets)
      if (m.spec.isShulker) {
        m.peekTimer = (m.peekTimer || 0) + dt;
        m.shulkerOpen = (player.mode === 'survival' && dist < 18) && (Math.floor(m.peekTimer / 2.2) % 2 === 0);
        m.rangedCooldown = (m.rangedCooldown || 1.5) - dt;
        if (m.shulkerOpen && m.rangedCooldown <= 0 && this.callbacks.onShulkerShot) {
          m.rangedCooldown = 3.2;
          const origin = new THREE.Vector3(m.pos.x, m.pos.y + 0.72, m.pos.z);
          this.callbacks.onShulkerShot(origin);
        }
        m.group.position.copy(m.pos);
        animateMobRig(m, dt, 0, false);
        if (m.hitFlash > 0) {
          m.hitFlash = Math.max(0, m.hitFlash - dt);
          applyEmissiveState(m, 0x991616, 0.9);
          m._emissiveActive = true;
        } else if (m._emissiveActive) {
          applyEmissiveState(m, null);
          m._emissiveActive = false;
        }
        continue;
      }

      // Cliff & Lava avoidance (check 1.2 blocks ahead)
      const checkX = Math.floor(m.pos.x + Math.sin(moveAngle) * 1.2);
      const checkZ = Math.floor(m.pos.z + Math.cos(moveAngle) * 1.2);
      const fy0 = Math.floor(m.pos.y);
      if (moveSpeed > 0.1 && this.world.getChunk(Math.floor(checkX / 16), Math.floor(checkZ / 16))) {
        const aheadFoot = this.world.getBlock(checkX, fy0, checkZ);
        const drop1 = !isSolid(this.world.getBlock(checkX, fy0 - 1, checkZ));
        const drop2 = !isSolid(this.world.getBlock(checkX, fy0 - 2, checkZ));
        const drop3 = !isSolid(this.world.getBlock(checkX, fy0 - 3, checkZ));
        if (aheadFoot === BLOCK.LAVA || this.world.getBlock(checkX, fy0 - 1, checkZ) === BLOCK.LAVA || (drop1 && drop2 && drop3)) {
          m.yaw += 1.5;
          moveAngle = m.yaw;
          moveSpeed *= 0.4;
        }
      }

      // Slime rhythmic hop
      if (m.spec.isSlime && m.onGround) {
        m.hopTimer -= dt;
        if (m.hopTimer <= 0) {
          m.hopTimer = 0.9 + Math.random() * 0.7;
          m.vel.y = 6.6;
          m.onGround = false;
        }
      }

      const desiredVx = Math.sin(moveAngle) * moveSpeed + sepX;
      const desiredVz = Math.cos(moveAngle) * moveSpeed + sepZ;
      m.vel.x += (desiredVx - m.vel.x) * Math.min(1, 7 * dt);
      m.vel.z += (desiredVz - m.vel.z) * Math.min(1, 7 * dt);

      const curBlock = this.world.getBlock(Math.floor(m.pos.x), Math.floor(m.pos.y + 0.3), Math.floor(m.pos.z));
      const inWater = isLiquid(curBlock) || WATERLOGGED_LUT[curBlock] === 1;
      if (m.spec.flies) {
        const hoverY = m.spec.isGhast ? Math.max(38, player.pos.y + 9) : Math.max(player.pos.y + 2.2, this.world.getSurfaceY(Math.floor(m.pos.x), Math.floor(m.pos.z)) + 2.2);
        m.vel.y = (hoverY - m.pos.y) * 1.6;
      } else if (m.spec.aquatic && inWater) {
        const targetSwimY = m.spec.hostile && player.mode === 'survival' && dist < 18
          ? Math.min(SEA_LEVEL - 1.5, player.pos.y + 0.6)
          : Math.min(SEA_LEVEL - 1.8, Math.max(SEA_LEVEL - 12, m.pos.y + Math.sin((m.idlePhase || 0) + m.id) * 1.4));
        m.vel.y = (targetSwimY - m.pos.y) * 1.2;
      } else if (inWater) {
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
        m._emissiveActive = true;
      } else if (m.spec.isCreeper && m.fuseTimer > 0.1 && Math.floor(m.fuseTimer * 12) % 2 === 0) {
        applyEmissiveState(m, 0xffffff, 0.9);
        m._emissiveActive = true;
      } else if (m._emissiveActive) {
        applyEmissiveState(m, null);
        m._emissiveActive = false;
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

  spawn(id, count, x, y, z, fixedId = null, emitNet = true, extra = null) {
    if (!id || count <= 0) return null;
    const mesh = new THREE.Mesh(this.sharedGeom, this._getMaterial(id));
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    const dropId = fixedId != null ? fixedId : this.nextDropId++;
    if (fixedId != null && fixedId >= this.nextDropId) this.nextDropId = fixedId + 1;
    const d = {
      dropId, id, count, mesh,
      extra: extra || null,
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
    return { id: d.id, count: d.count, extra: d.extra };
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
          const leftover = onPickup(d.id, d.count, d.extra);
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
  constructor(scene, capacity = 256) {
    this.scene = scene;
    this.capacity = capacity;
    this.particles = [];
    this.geom = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    this.mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(this.geom, this.mat, capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this._dummy = new THREE.Object3D();
    this._tmpColor = new THREE.Color();
    // Initialize instanceColor buffer up front
    for (let i = 0; i < capacity; i++) {
      this._tmpColor.setHex(0xffffff);
      this.mesh.setColorAt(i, this._tmpColor);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    scene.add(this.mesh);
  }

  burst(x, y, z, colorHex = 0xaaaaaa, count = 10, speed = 3.5) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.capacity) break;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 0.6,
        y: y + (Math.random() - 0.5) * 0.6,
        z: z + (Math.random() - 0.5) * 0.6,
        vx: (Math.random() - 0.5) * speed * 1.4,
        vy: Math.random() * speed + 1.2,
        vz: (Math.random() - 0.5) * speed * 1.4,
        gravity: 16,
        color: colorHex,
        life: 0.35 + Math.random() * 0.35,
      });
    }
  }

  emit(kind, x, y, z, count = 6) {
    const specs = {
      heart: { col: 0xff3b6e, grav: -2.5, spd: 1.0, life: 0.75 },
      crit: { col: 0xffe45c, grav: 8, spd: 3.4, life: 0.35 },
      smoke: { col: 0x424448, grav: -2.8, spd: 0.7, life: 1.1 },
      flame: { col: 0xff8a1a, grav: -3.2, spd: 0.8, life: 0.45 },
      sparkle: { col: 0x56ff68, grav: -1.4, spd: 1.6, life: 0.6 },
      portal: { col: 0xc248ff, grav: -1.2, spd: 1.8, life: 0.65 },
      enchant: { col: 0x4be6ff, grav: -0.6, spd: 0.9, life: 0.8 },
      bubble: { col: 0x70d8ff, grav: -3.0, spd: 1.2, life: 0.5 },
      sweep: { col: 0xffffff, grav: 0, spd: 2.2, life: 0.2 },
      cherry_petal: { col: 0xffa6d2, grav: 0.85, spd: 1.4, life: 2.6 },
      sculk_soul: { col: 0x36f8f0, grav: -1.8, spd: 1.2, life: 0.9 },
      crimson_spore: { col: 0xe63662, grav: -0.4, spd: 0.9, life: 1.8 },
      warped_spore: { col: 0x2ae6d0, grav: -0.4, spd: 0.9, life: 1.8 },
      ash: { col: 0x726e78, grav: 0.7, spd: 1.2, life: 2.0 },
      sonic_boom: { col: 0x56ffff, grav: 0, spd: 5.8, life: 0.45 },
    };
    const sp = specs[kind] || specs.smoke;
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.capacity) break;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 0.5,
        y: y + (Math.random() - 0.5) * 0.4,
        z: z + (Math.random() - 0.5) * 0.5,
        vx: (Math.random() - 0.5) * sp.spd,
        vy: Math.abs(sp.grav < 0 ? 1.2 : 0.8) + Math.random() * 0.8,
        vz: (Math.random() - 0.5) * sp.spd,
        gravity: sp.grav,
        color: sp.col,
        life: sp.life * (0.7 + Math.random() * 0.5),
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
    const arr = this.particles;
    if (arr.length === 0) {
      if (this.mesh.count !== 0) this.mesh.count = 0;
      return;
    }
    const dummy = this._dummy;
    const col = this._tmpColor;
    let write = 0;
    for (let i = 0; i < arr.length; i++) {
      const p = arr[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy -= (p.gravity ?? 16) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const s = p.life * 2 > 0.2 ? p.life * 2 : 0.2;
      dummy.position.set(p.x, p.y, p.z);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(write, dummy.matrix);
      col.setHex(p.color);
      this.mesh.setColorAt(write, col);
      arr[write] = p;
      write++;
    }
    arr.length = write;
    this.mesh.count = write;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
