import * as THREE from 'three';
import { createNoise2D, createNoise3D } from 'simplex-noise';
import {
  BIOME,
  BLOCK,
  CHUNK_HEIGHT,
  DIMENSION,
  ITEM,
  PLAYER_EYE_HEIGHT,
  REACH_DISTANCE,
  detectHardwareProfile,
} from './constants.js';
import {
  getAttackDamage,
  getBlockDrops,
  getBreakTime,
  getDef,
  getFoodInfo,
  getLightRGB,
  getSpawnEggMobType,
  isBlock,
  isInteractive,
} from './blocks.js';
import { getLocalizedItemName, getLocalizedMobName, t } from './i18n.js';
import { Inventory } from './inventory.js';
import { World, chunkCoord, chunkKey } from './world.js';
import {
  DimensionManager,
  buildReturnNetherPortal,
  checkAndActivateEndPortal,
  validateAndLightNetherPortal,
} from './dimensions.js';
import { scheduleRedstoneTimer, updateRedstoneNetwork } from './redstone.js';
import { tickBrewingStand } from './enchanting.js';
import { detectWitherSummonPattern } from './endgame.js';
import {
  detectSculkTrigger,
  ensureBuriedTreasureChest,
  getBuriedTreasureCoords,
  getTridentDamage,
  AQUATIC_MOBS,
  isVibrationSilent,
  locateFeature,
} from './living-world.js';
import {
  RaidManager,
  applyArmorTrim,
  computeWindChargeImpulse,
  getCopperStage,
  getStonecutterOutputs,
  getTrialSpawnerWave,
  CreakingHeartManager,
  TrialSpawnerManager,
  oxidizeCopperBlock,
  stepHorseMount,
  tryScrapeCopper,
  tryWaxCopper,
  unlockTrialVault,
} from './trails-trials.js';
import { ProjectileManager } from './projectiles.js';
import { VehicleManager } from './vehicles.js';
import { BeaconBeamManager, EndBossManager, WardenBossManager, WitherBossManager } from './boss.js';
import { createTextureAtlas } from './textures.js';
import { buildChunkMeshes, buffersToMeshes, createChunkMaterials, packChunkVolume } from './mesher.js';
import { aabbIntersectsBlock, raycastVoxel, stepPlayerPhysics } from './physics.js';
import { SkySystem } from './sky.js';
import { AdaptiveDPR, GRAPHICS_PRESETS, ShadowCascadeSystem, VibrantPostFX, getGraphicsPreset } from './postfx.js';
import { DistantHorizons } from './distant-horizons.js';
import { WorldMapSystem } from './worldmap.js';
import { BuilderTools } from './builder.js';
import { VillageRaidSystem, executeVillagerTrade, initVillagerProfile, restockVillagerOffers } from './villagers-raids.js';
import { resolveFallingBlockColumn, tickDripstoneCauldron, tickFireBlock } from './world-physics.js';
import {
  FishingSystem,
  InteractiveBlockManager,
  evaluateConduitFrame,
  interactRespawnAnchor,
  tuneNoteBlock,
} from './interactive-blocks.js';
import { AdvancementTracker } from './advancements.js';
import { WorldEditEngine, resolveBlockName } from './worldedit.js';
import { DropManager, MobManager, ParticleManager } from './entities.js';
import { cloneMobModel, ensureModelLoaded, getLoadedModelCount, refreshGlbCacheTextures, whenModelsReady } from './mob-assets.js';
import { SoundEngine } from './audio.js';
import { loadWorld, saveWorld } from './storage.js';
import { GameControls } from './controls.js';
import { UIManager } from './ui.js';
import { MultiplayerManager } from './net.js';
import { RemotePlayerManager } from './remote-players.js';
import { encodeArmorMask, isValidBlockCoord, readRoomParamFromUrl } from './net-protocol.js';

const SETTINGS_KEY = 'minecraft_neon_settings_v1';

class MinecraftNeonApp {
  constructor() {
    this._bootStartMs = performance.now();
    this._rendererReadyMs = 0;
    this._worldReadyMs = 0;
    this._contextLostCount = 0;
    this._runtimeErrors = [];
    this._perfStats = { genCount: 0, genMsTotal: 0, meshCount: 0, meshMsTotal: 0 };
    this._bench = null;
    this._lastTitleFrame = 0;
    this._physInput = {};
    this._whiteCol = new THREE.Color(1, 1, 1);
    this.gpuRenderer = 'unknown';

    if (typeof window !== 'undefined') {
      window.addEventListener('error', (ev) => {
        if (this._runtimeErrors.length < 20) this._runtimeErrors.push(String(ev?.message || 'error'));
      });
      window.addEventListener('unhandledrejection', (ev) => {
        if (this._runtimeErrors.length < 20) this._runtimeErrors.push(String(ev?.reason?.message || ev?.reason || 'rejection'));
      });
    }

    this.canvas = document.getElementById('game-canvas');
    this._urlParams = new URLSearchParams(window.location.search);
    this.hardwareProfile = this._probeHardwareProfile();
    this.settings = this._loadSettings();
    this.contextLost = false;

    // WebGPU-first Renderer (native WGSL on Vulkan/Metal/D3D12) with automatic WebGL2 fallback
    const urlRenderer = this._urlParams.get('renderer');
    const forceWebGL = urlRenderer === 'webgl2' || this.settings.rendererPref === 'webgl2';
    this.rendererBackend = forceWebGL ? 'webgl2' : 'initializing';
    this.rendererReady = false;
    this.renderer = new THREE.WebGPURenderer({
      canvas: this.canvas,
      antialias: false,
      powerPreference: 'high-performance',
      forceWebGL,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.autoClear = false;
    this._forceWebGLRequested = forceWebGL;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(this.settings.fov, window.innerWidth / window.innerHeight, 0.08, 340);
    this.camera.rotation.order = 'YXZ';

    // Held item / hand overlay scene (never clips through world walls)
    this.handScene = new THREE.Scene();
    this.handCam = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.05, 10);
    this.handAmbient = new THREE.AmbientLight(0xf6f8ff, 1.68);
    this.handScene.add(this.handAmbient);
    this.handDir = new THREE.DirectionalLight(0xfff7ea, 1.25);
    this.handDir.position.set(1.2, 2.2, 1.8);
    this.handScene.add(this.handDir);
    this.handGroup = new THREE.Group();
    this.handGroup.position.set(0.55, -0.52, -0.95);
    this.handScene.add(this.handGroup);
    this.handItemId = -1;
    this.offhandGroup = new THREE.Group();
    this.offhandGroup.position.set(-0.56, -0.50, -0.92);
    this.handScene.add(this.offhandGroup);
    this.offhandItemId = -1;
    this.offhandItemMats = [];
    this.swingTime = 0;

    // Texture Atlas & PBR Materials (albedo + normal + roughness/emissive/SSS/AO)
    this.atlas = createTextureAtlas(() => {
      this.handItemId = -1;
      this.offhandItemId = -1;
      if (this.ui) {
        this.ui.invalidateIcons();
      }
    });
    this.chunkMats = createChunkMaterials(
      this.atlas.texture,
      this.atlas.normalTexture,
      this.atlas.pbrTexture,
      this.atlas.tileUV('grass_side_overlay'),
      this.atlas.heightTexture
    );
    this.chunkMeshes = new Map(); // key -> { opaqueMesh, transparentMesh, cx, cz }
    this._dimEpoch = 0;
    this._inFlightMeshes = new Set();
    this._pendingMeshUploads = new Map(); // key -> { cx, cz, version, epoch, data } (deduped frame-paced GPU upload queue)
    this._spiralRadius = -1;
    this._spiralOffsets = [];
    this._meshWorkers = [];
    this._workerRR = 0;
    this._workerCompleted = 0;
    this._initMeshWorkers();
    this._tmpEyeVec = new THREE.Vector3();
    this._tmpLookVec = new THREE.Vector3();
    this._frameTimes = new Float32Array(60);
    this._frameIdx = 0;
    this._frameFilled = 0;
    this._lastSceneCalls = 0;
    this._lastSceneTris = 0;

    // Block highlight wireframe & progressive crack overlay
    const boxEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.0085, 1.0085, 1.0085));
    this.highlightBox = new THREE.LineSegments(boxEdges, new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.72 }));
    this.highlightBox.renderOrder = 2;
    this.highlightBox.visible = false;
    this.scene.add(this.highlightBox);

    this.crackMat = new THREE.MeshBasicMaterial({
      map: this.atlas.crackTextures[0],
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.crackBox = new THREE.Mesh(new THREE.BoxGeometry(1.012, 1.012, 1.012), this.crackMat);
    this.crackBox.renderOrder = 3;
    this.crackBox.visible = false;
    this.scene.add(this.crackBox);

    // Core systems
    this.sky = new SkySystem(this.scene);
    this.sky.onThunder = (x, y, z) => this.sound.playThunder(x, y, z);
    this.shadows = new ShadowCascadeSystem();
    this.postfx = new VibrantPostFX(this.renderer);
    this.adaptiveDpr = new AdaptiveDPR();
    this.cameraMode = 0; // 0 = 1st person, 1 = 3rd back, 2 = 3rd front (F5)
    this.localAvatar = null;
    this._avatarWalkPhase = 0;
    this._worldWorkers = [];
    this._inFlightWorldGen = new Set();
    this._worldWorkerRR = 0;
    this._initWorldWorkers();
    this.applyGraphicsPreset(this.settings.graphicsPreset || this.hardwareProfile.graphicsPreset || 'balanced', false);
    this.distantHorizons = new DistantHorizons(this.scene);
    this.distantHorizons.enabled = this.settings.distantHorizons;
    this.worldMap = new WorldMapSystem();
    // Lazy GLB loading: fetch only player.glb on boot (~18 KB vs 48 GLBs / ~1 MB); mob GLBs load on demand
    ensureModelLoaded('player').then(() => this._initLocalAvatar());
    this.builder = new BuilderTools();
    this.worldEdit = new WorldEditEngine();
    this.villageRaid = new VillageRaidSystem();
    this.interactive = new InteractiveBlockManager();
    this.fishing = new FishingSystem();
    this.advancements = new AdvancementTracker((adv) => {
      this.addXP?.(adv.xp || 10);
      this.sound?.playLevelUp?.();
      this.ui?.showAdvancementToast?.(adv);
    });
    this._fireTickAccum = 0;
    this._insomniaTicks = 0;
    this._traderTimer = 240;
    this.sound = new SoundEngine();
    this.sound.setVolume(this.settings.volume);
    this.sound.setMusicEnabled(this.settings.musicEnabled);
    this.camPolish = {
      crouchOff: 0,
      stepOff: 0,
      landingDip: 0,
      landingVel: 0,
      strafeRoll: 0,
      damageTilt: 0,
      swayX: 0,
      swayY: 0,
      equipDip: 0,
      fovOffset: 0,
    };
    this.activeTradeVillager = null;
    this.targetedMob = null;
    this.inventory = new Inventory();
    this.dimensions = new DimensionManager({ seed: 1337, worldType: 'default', createNoise2D, createNoise3D });
    this.world = this.dimensions.activeWorld;
    this.worldMeta = { id: 'quick-survival', name: 'Survival World', seed: 1337, mode: 'survival', worldType: 'default' };
    this.mobs = new MobManager(this.scene, this.world, this._mobCallbacks());
    this.mobs.maxMobs = this.hardwareProfile.maxMobs;
    this.drops = new DropManager(this.scene, this.world, (id) => this.atlas.getItemIcon(id));
    this.particles = new ParticleManager(this.scene);
    this.projectiles = new ProjectileManager(this.scene, this.world, {
      onHitMob: (m, dmg, dir, flame) => {
        if (flame) m.fireTimer = 4.0;
        this.mobs.damageMob(m, dmg, dir, this.inventory.getSelected()?.enchants?.looting || 0);
        this.particles.burst(m.pos.x, m.pos.y + m.spec.height * 0.6, m.pos.z, 0xcc2222, 6, 3.0);
      },
      onHitPlayer: (dmg, sx, sz, info) => {
        if (this.player.blocking) {
          this.sound.playShieldBlock();
          this._damageBlockingShield();
          return;
        }
        this.damagePlayer(dmg);
        const isFire = info === true;
        if (info && typeof info === 'object' && info.effect) {
          this.applyEffect(info.effect, info.duration || 6, info.level || 1);
        }
        if (isFire && !this.player.effects?.fire_res) this.particles.emit('flame', this.player.pos.x, this.player.pos.y + 1, this.player.pos.z, 6);
        const kbMult = 1 - this.inventory.getKnockbackResistance();
        const dx = this.player.pos.x - sx, dz = this.player.pos.z - sz;
        const d = Math.max(0.1, Math.hypot(dx, dz));
        this.player.vel.x += (dx / d) * 5.0 * kbMult;
        this.player.vel.z += (dz / d) * 5.0 * kbMult;
      },
      onHitBoss: (pos, dmg) => this.boss.checkProjectileHit(pos, dmg),
      onHitWither: (pos, dmg) => this.wither.checkProjectileHit(pos, dmg),
      onHitWarden: (pos, dmg) => this.warden.checkProjectileHit(pos, dmg),
      onVibration: (x, y, z, strength, fromPlayer) => this.emitVibration(x, y, z, strength, fromPlayer),
      onWindBurst: (pos, owner) => {
        this.particles.emit('sparkle', pos.x, pos.y, pos.z, 18);
        this.sound.playBow();
        const pImp = computeWindChargeImpulse(pos, this.player.pos, true);
        if (pImp) {
          this.player.vel.x += pImp.vx;
          this.player.vel.y = Math.max(this.player.vel.y, pImp.vy);
          this.player.vel.z += pImp.vz;
          this.player.fallStartY = this.player.pos.y;
        }
        for (const m of this.mobs.mobs) {
          const mImp = computeWindChargeImpulse(pos, m.pos, false);
          if (mImp) {
            m.vel.x += mImp.vx;
            m.vel.y = Math.max(m.vel.y, mImp.vy);
            m.vel.z += mImp.vz;
            if (owner === 'player') this.mobs.damageMob(m, 2);
          }
        }
        // Wind Charge flips adjacent levers & copper bulbs!
        const cx = Math.floor(pos.x), cy = Math.floor(pos.y), cz = Math.floor(pos.z);
        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            for (let dz = -1; dz <= 1; dz++) {
              const bx = cx + dx, by = cy + dy, bz = cz + dz;
              const bid = this.world.getBlock(bx, by, bz);
              if (bid === BLOCK.COPPER_BULB || bid === BLOCK.COPPER_BULB_LIT) {
                this.world.setBlockWithMeta(bx, by, bz, bid === BLOCK.COPPER_BULB ? BLOCK.COPPER_BULB_LIT : BLOCK.COPPER_BULB, 0, true);
              } else if (bid === BLOCK.LEVER) {
                this.world.setMeta(bx, by, bz, this.world.getMeta(bx, by, bz) ^ 1, true);
                updateRedstoneNetwork(this.world, bx, by, bz);
              }
            }
          }
        }
      },
      isRaining: () => this.sky.weather === 'rain',
      onReturnTrident: (stack) => {
        const rem = this.inventory.addItem(stack.id, 1, stack.durability ?? 250, stack.enchants || null, stack.customName || null);
        if (rem > 0) this.drops.spawn(stack.id, 1, this.player.pos.x, this.player.pos.y + 0.5, this.player.pos.z, null, true, stack);
        else this.sound.playPickup();
      },
      onExplode: (x, y, z, r) => this.triggerExplosion(x, y, z, r),
      onTeleport: (x, y, z) => {
        this.particles.emit('portal', this.player.pos.x, this.player.pos.y + 1, this.player.pos.z, 12);
        this.player.pos.x = x; this.player.pos.y = y; this.player.pos.z = z;
        this.player.vel.x = 0; this.player.vel.y = 0; this.player.vel.z = 0;
        this.particles.emit('portal', x, y + 1, z, 14);
        this.sound.playPortal();
        if (this.player.mode === 'survival') this.damagePlayer(2);
      },
      onXP: (val) => {
        this.sound.playXp();
        this.awardXP(val);
      },
      onPickupArrow: (id, x, y, z) => this.drops.spawn(id, 1, x, y, z),
      onHatchChicken: (x, y, z) => this.mobs.spawnMob('chicken', x, y, z, null, { baby: true }),
      onParticle: (kind, x, y, z, cnt) => this.particles.emit(kind, x, y, z, cnt),
      onSound: (s) => {
        if (s === 'ignite') this.sound.playIgnite();
        else if (s === 'shield') this.sound.playShieldBlock();
        else if (s === 'thunder') this.sound.playThunder();
      },
      getBlockMaterials: (bid) => this.atlas.getBlockCubeMaterials(bid),
    });
    this.vehicles = new VehicleManager(this.scene, this.world, {
      onDrop: (id, cnt, x, y, z) => this.drops.spawn(id, cnt, x, y, z),
      onParticle: (kind, x, y, z, cnt) => this.particles.emit(kind, x, y, z, cnt),
    });
    this.boss = new EndBossManager(this.scene, this.world, {
      onExplode: (x, y, z, r) => this.triggerExplosion(x, y, z, r),
      onPlayerDamage: (dmg, sx, sz) => {
        this.damagePlayer(dmg);
        const dx = this.player.pos.x - sx, dz = this.player.pos.z - sz;
        const d = Math.max(0.1, Math.hypot(dx, dz));
        this.player.vel.x += (dx / d) * 8.0; this.player.vel.z += (dz / d) * 8.0;
        this.player.vel.y = Math.max(this.player.vel.y, 4.5);
      },
      onParticle: (kind, x, y, z, cnt) => this.particles.emit(kind, x, y, z, cnt),
      onXP: (x, y, z, val) => this.projectiles.spawnXPOrb(x, y, z, val),
      onVictory: () => this.ui.openModal('end_victory'),
      onSound: (s) => {
        if (s === 'roar') this.sound.playDragonRoar();
        else if (s === 'attack') this.sound.playAttack();
      },
    });
    this.wither = new WitherBossManager(this.scene, this.world, {
      onShootSkull: (origin, dir, blue) => {
        this.projectiles.spawnWitherSkull(origin, dir, { blue, dmg: blue ? 8 : 6, owner: 'wither' });
      },
      onExplode: (x, y, z, r) => this.triggerExplosion(x, y, z, r),
      onDrop: (id, cnt, x, y, z) => this.drops.spawn(id, cnt, x, y, z),
      onXP: (x, y, z, val) => this.projectiles.spawnXPOrb(x, y, z, val),
      onParticle: (kind, x, y, z, cnt) => this.particles.emit(kind, x, y, z, cnt),
      onSound: (s) => {
        if (s === 'roar') this.sound.playDragonRoar();
        else if (s === 'attack') this.sound.playAttack();
      },
      onDefeated: () => this.ui.addChat('The Wither was defeated! Claim the Nether Star to build a Beacon!', 'sys'),
    });
    this.beaconBeams = new BeaconBeamManager(this.scene);
    this.warden = new WardenBossManager(this.scene, this.world, {
      onPlayerDamage: (dmg, sx, sz) => {
        this.damagePlayer(dmg);
        const dx = this.player.pos.x - sx, dz = this.player.pos.z - sz;
        const d = Math.max(0.1, Math.hypot(dx, dz));
        this.player.vel.x += (dx / d) * 7.5; this.player.vel.z += (dz / d) * 7.5;
        this.player.vel.y = Math.max(this.player.vel.y, 4.2);
      },
      onApplyEffect: (ef, dur, lvl) => this.applyEffect(ef, dur, lvl),
      onDrop: (id, cnt, x, y, z) => this.drops.spawn(id, cnt, x, y, z),
      onXP: (x, y, z, val) => this.projectiles.spawnXPOrb(x, y, z, val),
      onParticle: (kind, x, y, z, cnt) => this.particles.emit(kind, x, y, z, cnt),
      onSound: (s) => {
        if (s === 'roar') this.sound.playSculkShriek();
        else if (s === 'heartbeat') this.sound.playWardenHeartbeat();
        else if (s === 'sonic_boom') this.sound.playSonicBoom();
        else if (s === 'attack') this.sound.playAttack();
      },
      onDefeated: () => this.ui.addChat('The Warden was defeated! Claim its Echo Shards and Sculk Sensor.', 'sys'),
    });
    this.sculkWarnings = 0;
    this.lastDeathPos = null;
    this.remotePlayers = new RemotePlayerManager(
      this.scene,
      (id) => this.atlas.getItemIcon(id),
      (id) => this.atlas.getBlockCubeMaterials(id)
    );
    this.mp = new MultiplayerManager(this._mpCallbacks());
    this._bindWorldNetHooks();

    this.player = this._createDefaultPlayer('survival');
    this.running = false;
    this.fps = 60;
    this._fpsFrames = 0;
    this._fpsAccum = 0;
    this.autoSaveTimer = 30;
    this.miningTarget = null;
    this.miningProgress = 0;
    this.useCooldown = 0;
    this.attackCooldown = 0;
    this.hungerTimer = 0;
    this.regenTimer = 0;
    this.bobPhase = 0;
    this.spawnPoint = { x: 0.5, y: 42, z: 0.5 };
    this.targetHit = { hit: false };
    this.prevUseHeld = false;
    this.ambientFxTimer = 0;
    this.effectRegenAccum = 0;
    this.effectWitherAccum = 0;
    this.elytraDurAccum = 0;
    this.gatewayCooldown = 0;
    this.sleepTimer = 0;

    this.controls = new GameControls(this.canvas, {
      onUserGesture: () => this.sound.unlock(),
      onLook: (dx, dy) => {
        const mult = this._isSpyglassZoom() ? 0.32 : 1.0;
        this.player.yaw -= dx * mult;
        this.player.pitch = Math.max(-Math.PI / 2 + 0.02, Math.min(Math.PI / 2 - 0.02, this.player.pitch - dy * mult));
        this.camPolish.swayX = Math.max(-0.08, Math.min(0.08, this.camPolish.swayX - dx * 0.45));
        this.camPolish.swayY = Math.max(-0.08, Math.min(0.08, this.camPolish.swayY + dy * 0.45));
      },
      onHotbarSelect: (slot) => {
        this.inventory.setSelectedSlot(slot);
        this.camPolish.equipDip = 0.22;
        const s = this.inventory.getSelected();
        this.ui.showItemToast(s ? getLocalizedItemName(s.id, getDef(s.id)?.name || '') : '');
      },
      onHotbarScroll: (delta) => {
        const next = (this.inventory.selectedSlot + delta + 9) % 9;
        this.inventory.setSelectedSlot(next);
        this.camPolish.equipDip = 0.22;
        const s = this.inventory.getSelected();
        this.ui.showItemToast(s ? getLocalizedItemName(s.id, getDef(s.id)?.name || '') : '');
      },
      onDoubleJump: () => {
        if (this.player.mode === 'creative') {
          this.player.flying = !this.player.flying;
          this.player.vel.y = 0;
          this.ui.addChat(this.player.flying ? 'Flight enabled.' : 'Flight disabled.', 'sys');
        }
      },
      onAttackOrMineStart: () => {
        this.swingTime = 0.22;
        this._tryAttackMob();
      },
      onUse: () => {
        if (this.useCooldown <= 0) this._handleUse();
      },
      onKeyAction: (action) => this._handleKeyAction(action),
      onTabList: (show) => this.ui?.setPlayerListVisible(show),
    });
    this.controls.sensitivity = 0.0024 * this.settings.sensitivity;

    this.ui = new UIManager(this);
    this._setupTitleBackdrop();

    // Auto-open join tab when launched from an invite URL (?room=XXXXXX)
    const inviteCode = readRoomParamFromUrl();
    if (inviteCode) {
      setTimeout(() => this.ui.openMultiplayerModal(inviteCode), 80);
    }

    window.addEventListener('resize', () => this._onResize());
    window.addEventListener('beforeunload', () => {
      if (this.mp.isActive()) this.mp.leave(true);
      if (this.running && !this.mp.isClient()) this.saveCurrentWorld();
    });

    // WebGL context loss / restore recovery (mobile tab switches & GPU resets)
    const reloadBtn = document.getElementById('btn-webgl-reload');
    reloadBtn?.addEventListener('click', () => location.reload());
    this._bindCanvasRecoveryListeners();

    // Expose read-only state & test hooks
    window.__MC_GAME__ = {
      getState: () => ({
        running: this.running,
        contextLost: this.contextLost,
        fps: this.fps,
        mode: this.player.mode,
        health: this.player.health,
        hunger: this.player.hunger,
        pos: { ...this.player.pos },
        yaw: this.player.yaw,
        pitch: this.player.pitch,
        onGround: this.player.onGround,
        flying: this.player.flying,
        biome: this.world.getBiome(Math.floor(this.player.pos.x), Math.floor(this.player.pos.z)),
        acousticZone: this.sound.currentZone,
        worldType: this.worldMeta.worldType,
        chunksLoaded: this.world.chunks.size,
        chunksMeshed: this.chunkMeshes.size,
        mobs: this.mobs.mobs.length,
        drops: this.drops.drops.length,
        dayTime: this.sky.dayTime,
        weather: this.sky.weather,
        activeModal: this.ui.activeModal,
        seed: this.worldMeta.seed,
        selectedSlot: this.inventory.selectedSlot,
        hotbar: this.inventory.slots.slice(0, 9),
        rgbLight: this.world.getLightRGB(Math.floor(this.player.pos.x), Math.floor(this.player.pos.y + 1), Math.floor(this.player.pos.z)),
        mpActive: this.mp.isActive(),
        mpRole: this.mp.role,
        mpRoomCode: this.mp.roomCode,
        mpPlayers: this.mp.getPlayerCount(),
        mpTransport: this.mp.getSelfTransport(),
        mpPing: this.mp.localPing,
        remoteAvatars: this.remotePlayers.players.size,
        chunkHeight: CHUNK_HEIGHT,
        graphicsPreset: this.settings.graphicsPreset || 'balanced',
        hardwareTier: this.hardwareProfile?.id || 'mid',
        gpuRenderer: this.gpuRenderer,
        renderDistance: this.settings.renderDistance,
        dpr: +(this.adaptiveDpr?.currentDpr || 1).toFixed(2),
        workers: { world: this._worldWorkers.length, mesh: this._meshWorkers.length },
        glbLoaded: getLoadedModelCount(),
        cameraMode: this.cameraMode,
        rendererBackend: this.rendererBackend,
        rendererReady: this.rendererReady,
        advancementsCount: this.advancements ? this.advancements.getProgress().total : 52,
      }),
      runBenchmark: (sec = 20) => this.runMobileBenchmark(sec),
      getBenchmarkResult: () => window.__MC_BENCH_RESULT__ || null,
      cycleCameraMode: () => this.cycleCameraMode(),
      openAdvancements: () => this.ui.openAdvancements(),
      openSkinStudio: () => this.ui.openSkinStudio(),
      setPreset: (name) => this.applyGraphicsPreset(name, false),
      setTouchMode: (mode) => { this.settings.touchMode = mode; this.ui.applyTouchVisibility(); },
      addChat: (msg, kind = 'sys') => this.ui.addChat(msg, kind),
      openMap: () => this.ui.openModal('map'),
      openPalette: () => this.ui.openModal('palette'),
      startQuickWorld: (mode) => this.startQuickWorld(mode),
      openInventory: () => this.ui.openModal('inventory'),
      closeModals: () => this.ui.closeAllModals(),
      runCommand: (cmd) => this.ui.handleChatSubmit(cmd),
      setLook: (yaw, pitch) => { this.player.yaw = yaw; this.player.pitch = pitch; },
      setTime: (ticks) => { this.sky.dayTime = ((Number(ticks) || 0) % 24000 + 24000) % 24000; },
      teleport: (x, y, z) => {
        this.player.pos.x = x; this.player.pos.y = y; this.player.pos.z = z;
        this.player.vel.x = 0; this.player.vel.y = 0; this.player.vel.z = 0;
      },
      spawnMob: (type, x, y, z, opts = null) => Boolean(this.mobs.spawnMob(type, x, y, z, null, opts)),
      clearMobs: () => this.mobs.clearAll(),
      freezeMobs: (val) => this.mobs.setFrozen(val),
      modelsReady: () => whenModelsReady(),
      spawnRemotePreview: (id, info) => Boolean(this.remotePlayers.upsert(id, info)),
      clearRemotePreviews: () => this.remotePlayers.clearAll(),
      selectSlot: (slot) => this.inventory.setSelectedSlot(slot),
      setHotbarItem: (slot, id, count = 1) => { this.inventory.slots[slot] = id ? { id, count } : null; },
      setHandVisible: (val) => { this.handGroup.visible = Boolean(val); },
      setCameraMode: (pos) => { this.player.flying = Boolean(pos); },
      hostOnline: (opts) => this.hostNewOnlineWorld(opts),
      joinOnline: (code, pass = '') => this.joinOnlineRoom(code, pass),
      leaveOnline: () => this.mp.leave(true),
      listServers: () => this.mp.listPublicRooms(),
      getRemoteDebug: () => this.remotePlayers.list().map((p) => ({
        id: p.peerId, name: p.name, skin: p.skin,
        pos: { x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2) },
        target: { x: +p.targetPos.x.toFixed(2), y: +p.targetPos.y.toFixed(2), z: +p.targetPos.z.toFixed(2) },
        yaw: +p.yaw.toFixed(2), heldId: p.heldId,
      })),
      placeTestBlock: (x, y, z, id) => {
        this.world.setBlock(x, y, z, id, true);
        if (id === BLOCK.BEACON) this.world.getOrCreateBeacon(x, y, z);
        if (this.mp.isClient()) this.mp.sendBlockEdit(x, y, z, id);
      },
      getBlock: (x, y, z) => this.world.getBlock(x, y, z),
      setMpProfile: (name, skin) => this.mp.setProfile(name, skin),
      getDimension: () => this.world.dimension,
      enterDimension: (dim) => this.enterDimension(dim),
      getEffects: () => ({ ...(this.player.effects || {}) }),
      getBossState: () => this.boss.getState(),
      getVehicles: () => this.vehicles.vehicles.length,
      getProjectiles: () => this.projectiles.entities.length,
      openEnchant: () => this.ui.openModal('enchant'),
      openAnvil: () => this.ui.openModal('anvil'),
      openBrewing: () => this.ui.openModal('brewing', this.world.getOrCreateBrewingStand(Math.floor(this.player.pos.x), Math.floor(this.player.pos.y), Math.floor(this.player.pos.z))),
      swapOffhand: () => this.swapOffhand(),
      setOffhand: (id, count = 1, durability = null) => {
        this.inventory.setOffhand(id ? { id, count, ...(durability != null ? { durability } : {}) } : null);
        this.ui.lastOffhandHash = '';
      },
      summonWither: (x, y, z) => this.wither.summon(this.world, x, y, z),
      getWitherState: () => this.wither.getState(),
      getBeacons: () => Array.from(this.world.beacons.values()),
      getElytraState: () => ({
        wearing: this.inventory.hasWorkingElytra(),
        gliding: Boolean(this.player.gliding),
        boostTimer: +(this.player.fireworkBoostTimer || 0).toFixed(2),
        durability: this.inventory.armor.chestplate?.id === ITEM.ELYTRA ? this.inventory.armor.chestplate.durability : null,
      }),
      enterOuterEnd: () => {
        if (this.world.dimension !== DIMENSION.END) this.enterDimension(DIMENSION.END);
        this._teleportOuterEnd(true);
      },
      openModal: (name, payload = null) => this.ui.openModal(name, payload),
      summonWarden: (x, y, z) => this.warden.summon(this.world, x, y, z),
      getWardenState: () => this.warden.getState(),
      emitVibration: (x, y, z, strength = 25, fromPlayer = true) => this.emitVibration(x, y, z, strength, fromPlayer),
      locate: (q) => locateFeature(this.world, q, this.player.pos.x, this.player.pos.z),
      giveTrident: (enchants = { loyalty: 3, impaling: 3, channeling: 1 }) => {
        this.inventory.addItem(ITEM.TRIDENT, 1, 250, enchants);
        this.ui.lastHotbarHash = '';
      },
      triggerPiglinBarter: () => {
        const pig = this.mobs.mobs.find((m) => m.type === 'piglin');
        if (!pig) return false;
        pig.admireTimer = 0.25;
        this.sound.playBarter();
        return true;
      },
      getBiomeAt: (x, z) => this.world.getBiome(Math.floor(x), Math.floor(z)),
      getPerfStats: () => {
        const n = this._frameFilled;
        let sum = 0;
        const sorted = [];
        for (let i = 0; i < n; i++) {
          const v = this._frameTimes[i];
          sum += v;
          sorted.push(v);
        }
        sorted.sort((a, b) => a - b);
        const avg = n > 0 ? sum / n : 0;
        const p95 = n > 0 ? sorted[Math.min(n - 1, Math.floor(n * 0.95))] : 0;
        const info = this.renderer.info;
        return {
          fps: this.fps,
          avgFrameMs: +avg.toFixed(2),
          p95FrameMs: +p95.toFixed(2),
          drawCalls: this._lastSceneCalls,
          triangles: this._lastSceneTris,
          geometries: info.memory.geometries,
          textures: info.memory.textures,
          chunksLoaded: this.world.chunks.size,
          chunksMeshed: this.chunkMeshes.size,
          workerCount: this._meshWorkers.length,
          workerCompleted: this._workerCompleted,
        };
      },
    };

    this._lastTime = performance.now();
    this._bootRenderer();
  }

  _bindCanvasRecoveryListeners() {
    const lostModal = document.getElementById('webgl-lost-modal');
    this.canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      this._handleDeviceLost({ api: 'WebGL', message: event.statusMessage || 'Context lost' });
    }, false);
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
      this._lastTime = performance.now();
      this.renderer?.resetState?.();
      const TEX_KEYS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap'];
      const markMat = (m) => {
        if (!m) return;
        for (const k of TEX_KEYS) {
          if (m[k]) m[k].needsUpdate = true;
        }
        m.needsUpdate = true;
      };
      if (this.atlas) {
        if (this.atlas.texture) this.atlas.texture.needsUpdate = true;
        if (this.atlas.normalTexture) this.atlas.normalTexture.needsUpdate = true;
        if (this.atlas.pbrTexture) this.atlas.pbrTexture.needsUpdate = true;
        if (this.atlas.heightTexture) this.atlas.heightTexture.needsUpdate = true;
        if (Array.isArray(this.atlas.crackTextures)) {
          for (const tex of this.atlas.crackTextures) {
            if (tex) tex.needsUpdate = true;
          }
        }
      }
      refreshGlbCacheTextures();
      this.scene?.traverse?.((obj) => {
        if (Array.isArray(obj.material)) {
          for (const m of obj.material) markMat(m);
        } else if (obj.material) {
          markMat(obj.material);
        }
      });
      if (this.heldItem?.group) {
        this.heldItem.group.traverse?.((obj) => {
          if (Array.isArray(obj.material)) {
            for (const m of obj.material) markMat(m);
          } else if (obj.material) {
            markMat(obj.material);
          }
        });
      }
      if (this.atlas?.markCubeMaterialsDirty) {
        this.atlas.markCubeMaterialsDirty();
      }
      if (this.world?.chunks) {
        for (const ch of this.world.chunks.values()) ch.dirty = true;
      }
      this.shadows?.recreate?.();
      this.postfx?.recreate?.();
      this._onResize();
      lostModal?.classList.add('hidden');
    }, false);
  }

  _handleDeviceLost(info) {
    if (info?.reason === 'destroyed' || this.contextLost) return;
    this._contextLostCount++;
    console.warn(`[${info?.api || 'Renderer'}] Device lost:`, info?.message || info);
    this.contextLost = true;
    if (document.pointerLockElement) document.exitPointerLock?.();
    if (this.running && !this.mp.isClient()) this.saveCurrentWorld();
    document.getElementById('webgl-lost-modal')?.classList.remove('hidden');
  }

  _replaceCanvas() {
    const fresh = this.canvas.cloneNode(false);
    this.canvas.replaceWith(fresh);
    this.canvas = fresh;
    this.controls?.rebindCanvas?.(fresh);
    this._bindCanvasRecoveryListeners();
    return fresh;
  }

  async _bootRenderer() {
    try {
      await this.renderer.init();
      this.rendererBackend = this.renderer.backend?.isWebGPUBackend ? 'webgpu' : 'webgl2';
    } catch (err) {
      console.warn('[Renderer] WebGPU init failed, falling back to WebGL2:', err?.message || err);
      // Replace canvas because a failed WebGPU init may already have locked the element context type
      const freshCanvas = this._replaceCanvas();
      try {
        this.renderer = new THREE.WebGPURenderer({
          canvas: freshCanvas,
          antialias: false,
          powerPreference: 'high-performance',
          forceWebGL: true,
        });
        await this.renderer.init();
        this.rendererBackend = 'webgl2';
        if (this.postfx) this.postfx.renderer = this.renderer;
      } catch (fallbackErr) {
        console.error('[Renderer] Both WebGPU and WebGL2 failed:', fallbackErr?.message || fallbackErr);
        this.rendererBackend = 'failed';
        this._handleDeviceLost({ api: 'Renderer', message: fallbackErr?.message || 'WebGPU and WebGL2 unavailable' });
        return;
      }
    }
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.autoClear = false;
    this.renderer.onDeviceLost = (info) => this._handleDeviceLost(info);
    this.rendererReady = true;
    this._rendererReadyMs = +(performance.now() - this._bootStartMs).toFixed(1);
    this._detectGpuAndRefineTier();
    console.info(`[Renderer] Active backend: ${this.rendererBackend.toUpperCase()} | Tier: ${this.hardwareProfile.id} | GPU: ${this.gpuRenderer}`);

    this.applyGraphicsPreset(this.settings.graphicsPreset || this.hardwareProfile.graphicsPreset, false);
    this._onResize();
    this._lastTime = performance.now();
    this._loop(this._lastTime);

    // Optional reproducible benchmark mode via ?bench=1 (default 20s) or ?bench=10..60
    const benchParam = this._urlParams?.get('bench');
    if (benchParam && benchParam !== '0' && benchParam !== 'false') {
      const parsed = Number(benchParam);
      const dur = Number.isFinite(parsed) && parsed >= 3 ? Math.min(60, parsed) : 20;
      setTimeout(() => this.runMobileBenchmark(dur), 250);
    }
  }

  _probeHardwareProfile(gpuRenderer = '', backend = '') {
    const isCoarsePointer = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
    const ua = typeof navigator !== 'undefined' ? (navigator.userAgent || '') : '';
    const isMobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
    const deviceMemory = typeof navigator !== 'undefined' ? Number(navigator.deviceMemory) : NaN;
    const hardwareConcurrency = typeof navigator !== 'undefined' ? Number(navigator.hardwareConcurrency) : 4;
    const tierOverride = this._urlParams?.get('tier') || '';
    return detectHardwareProfile({
      isCoarsePointer,
      isMobileUA,
      deviceMemory,
      hardwareConcurrency,
      gpuRenderer,
      backend,
      tierOverride,
    });
  }

  _detectGpuAndRefineTier() {
    let gpu = '';
    try {
      const backend = this.renderer?.backend;
      if (backend?.isWebGPUBackend) {
        const info = backend?.device?.adapterInfo || backend?.adapter?.info;
        if (info) {
          gpu = [info.vendor, info.architecture, info.description, info.device].filter(Boolean).join(' ').trim();
        }
        if (!gpu) gpu = 'WebGPU Adapter';
      } else {
        const gl = backend?.gl || this.renderer?.getContext?.();
        if (gl) {
          const dbg = gl.getExtension?.('WEBGL_debug_renderer_info');
          if (dbg) gpu = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
          if (!gpu) gpu = String(gl.getParameter(gl.RENDERER) || '');
        }
      }
    } catch {}
    this.gpuRenderer = gpu || `${this.rendererBackend.toUpperCase()} GPU`;

    const refined = this._probeHardwareProfile(this.gpuRenderer, this.rendererBackend);
    const prevTier = this.hardwareProfile?.id;
    this.hardwareProfile = refined;
    if (this.mobs) this.mobs.maxMobs = refined.maxMobs;

    // Auto-adapt defaults for users who haven't manually customized settings
    const urlGfx = this._urlParams?.get('gfx');
    const urlRd = Number(this._urlParams?.get('rd'));
    if (!this.settings.userEditedGfx && !urlGfx && prevTier !== refined.id) {
      this.settings.graphicsPreset = refined.graphicsPreset;
    }
    if (!this.settings.userEditedRd && !(Number.isFinite(urlRd) && urlRd >= 3) && prevTier !== refined.id) {
      this.settings.renderDistance = refined.renderDistance;
      this._syncCameraFar();
    }
    if (!this.settings.userEditedAo && prevTier !== refined.id && typeof refined.smoothAO === 'boolean') {
      this.settings.smoothAO = refined.smoothAO;
    }
    if (this.ui?.syncSettingsDisplay) this.ui.syncSettingsDisplay();
  }

  _mobCallbacks() {
    return {
      onDrop: (id, count, x, y, z) => this.drops.spawn(id, count, x, y, z),
      onPlayerDamage: (dmg, sx, sz) => {
        this.damagePlayer(dmg);
        const dx = this.player.pos.x - sx;
        const dz = this.player.pos.z - sz;
        const d = Math.max(0.1, Math.hypot(dx, dz));
        this.player.vel.x += (dx / d) * 6.5;
        this.player.vel.z += (dz / d) * 6.5;
        this.player.vel.y = Math.max(this.player.vel.y, 4.0);
      },
      onExplode: (x, y, z, radius) => this.triggerExplosion(x, y, z, radius),
      onSound: (s) => {
        if (s === 'attack') this.sound.playAttack();
        else if (s === 'hiss') this.sound.playHiss();
      },
      onMobSound: (mobType, kind, x, y, z) => this.sound.playMobSound(mobType, kind, x, y, z),
      onTeleportBurst: (x, y, z) => {
        this.particles.burst(x, y, z, 0xb842ff, 14, 4.0);
        this.sound.playPortal();
      },
      onXP: (xp) => this.awardXP(xp),
      onXPOrb: (x, y, z, val) => this.projectiles.spawnXPOrb(x, y, z, val),
      onParticle: (kind, x, y, z, cnt) => this.particles.emit(kind, x, y, z, cnt),
      onShootArrow: (origin, dir, owner) => {
        this.sound.playBow();
        this.projectiles.spawnArrow(origin, dir, 22, { owner, dmg: owner === 'pillager' ? 4 : 3 });
      },
      onShootWindCharge: (origin, dir, owner) => {
        this.sound.playBow();
        this.projectiles.spawnWindCharge(origin, dir, owner);
      },
      onCreakingSpawned: (mob) => {
        if (this.creakingHearts) {
          this.creakingHearts.linkNearestHeart(this.world, mob.id, mob.pos.x, mob.pos.y, mob.pos.z, 12);
        }
      },
      onCheckCreakingHeart: (mob) => {
        if (!this.creakingHearts) return { protected: false, heart: null };
        const res = this.creakingHearts.isCreakingProtected(this.world, mob.id);
        if (res.protected) {
          this.ui?.addChat('Creaking is protected by its Creaking Heart! Follow the trail and break the Pale Oak Heart.', 'sys');
        }
        return res;
      },
      onMobRemoved: (mob) => {
        if (this.creakingHearts) this.creakingHearts.unlinkMob(mob.id);
        if (this.player?.riding === mob) {
          mob.ridden = false;
          this.player.riding = null;
        }
        if (mob.hp <= 0) {
          if (mob.spec?.hostile) this.advancements?.trigger('adv_kill_mob');
          if (mob.type === 'blaze') this.advancements?.trigger('nether_obtain_blaze_rod');
          if (mob.type === 'ghast') this.advancements?.trigger('nether_return_to_sender');
        }
        if (mob.trialSpawnerKey && mob.hp <= 0 && this.trialSpawners) {
          const res = this.trialSpawners.onMobKilled(mob.trialSpawnerKey);
          if (res.status === 'completed') {
            for (const rw of res.rewards) {
              this.drops.spawn(rw.id, rw.count, res.x + 0.5, res.y + 1.3, res.z + 0.5);
            }
            this.particles.emit('sparkle', res.x + 0.5, res.y + 1.1, res.z + 0.5, 24);
            this.sound.playLevelUp();
            this.advancements?.trigger('adv_trial_chamber');
            this.ui?.addChat(`Trial Spawner cleared! Rewards ejected (cooldown ${res.cooldownSec}s).`, 'sys');
          } else if (res.status === 'ongoing') {
            this.ui?.addChat(`Trial Spawner: ${res.remaining} mob(s) remaining.`, 'sys');
          }
        }
      },
      onRaiderKilled: () => {
        if (!this.raid?.active) return;
        const res = this.raid.onRaiderKilled();
        if (res.status === 'next_wave') {
          this.ui?.addChat(`RAID Wave ${res.wave}/${res.maxWaves} incoming!`, 'sys');
          this.sound.playPortal();
          for (let i = 0; i < res.spawns.length; i++) {
            const ang = (i / res.spawns.length) * Math.PI * 2;
            const sx = Math.floor(this.player.pos.x + Math.cos(ang) * 14);
            const sz = Math.floor(this.player.pos.z + Math.sin(ang) * 14);
            const sy = this.world.getSurfaceY(sx, sz);
            this.mobs.spawnMob(res.spawns[i], sx + 0.5, sy, sz + 0.5);
          }
        } else if (res.status === 'victory') {
          this.applyEffect('hero_of_the_village', 300, 1);
          for (const rw of res.rewards) this.inventory.addItem(rw.id, rw.count);
          this.sound.playLevelUp();
          this.advancements?.trigger('adv_hero_village');
          this.ui?.addChat('RAID VICTORY! Granted Hero of the Village + 12 Emeralds + Totem + Silence Trim!', 'sys');
        }
      },
      onShootFireball: (origin, dir, explosive) => {
        this.projectiles.spawnFireball(origin, dir, { owner: 'mob', explosive, dmg: explosive ? 6 : 4 });
      },
      onShulkerShot: (origin) => {
        this.projectiles.spawnShulkerBullet(origin, { owner: 'shulker', dmg: 4 });
      },
      onShootTrident: (origin, dir, owner) => {
        this.sound.playTridentThrow();
        this.projectiles.spawnTrident(origin, dir, { owner, speed: 20 });
      },
      onApplyEffect: (ef, dur, lvl) => this.applyEffect(ef, dur, lvl),
      isPlayerWearingGold: () => this.inventory.isWearingGoldArmor(),
      onBarterComplete: (_m, loot) => {
        this.sound.playBarter();
        this.advancements?.trigger('nether_distract_piglin');
        this.ui?.addChat(`Piglin bartered: ${getDef(loot.id)?.name || 'Item'} x${loot.count}`, 'sys');
      },
    };
  }

  _bindWorldNetHooks() {
    this.world.onBlockChange = (x, y, z, id) => {
      if (this.mp.isHost()) {
        this.mp.broadcast({ t: 'blk', x, y, z, id, by: this.mp.peerId }, true);
      }
    };
    this.world.onFluidReaction = (x, y, z) => {
      this.sound.playFizz();
      this.particles.emit('smoke', x + 0.5, y + 0.9, z + 0.5, 4);
    };
    this.world.onFallingBlockSpawn = (x, y, z, bid) => {
      this.projectiles.spawnFallingBlock(x, y, z, bid);
    };
    this.world.onIgniteTNT = (x, y, z) => {
      this.projectiles.spawnPrimedTNT(x, y, z, 2.5, 3.5);
    };
    this.raid = new RaidManager();
    this.trialSpawners = new TrialSpawnerManager();
    this.creakingHearts = new CreakingHeartManager();
    this.world.onDispenser = (x, y, z, facing) => {
      const dirs = [[0, 0, 1], [-1, 0, 0], [0, 0, -1], [1, 0, 0]];
      const fv = dirs[facing & 3] || [0, 0, 1];
      const o = new THREE.Vector3(x + 0.5 + fv[0] * 0.8, y + 0.5, z + 0.5 + fv[2] * 0.8);
      const d = new THREE.Vector3(fv[0], 0.06, fv[2]).normalize();
      this.projectiles.spawnArrow(o, d, 26, { owner: 'dispenser', dmg: 5 });
      this.sound.playBow();
    };
    this.world.onPiston = () => this.sound.playPiston();
    this.world.onDoorToggle = (x, y, z, open) => this.sound.playDoor(open);
    this.world.onBrewTick = (stand, dt) => {
      if (tickBrewingStand(stand, dt)) {
        this.sound.playBrew();
        if (this.ui?.activeModal === 'brewing' && this.ui.activeBrewStand === stand) {
          this.ui.renderBrewingModal();
        }
      }
    };
    this.world.onStructureSpawn = (sp) => {
      if (!this.mobs.remoteMode && this.mobs.mobs.length < this.mobs.maxMobs + 6) {
        this.mobs.spawnMob(sp.type, sp.x, sp.y, sp.z);
      }
    };
    this.world.onSpawnerTick = (wx, wy, wz) => {
      if (this.mobs.remoteMode || this.mobs.mobs.length >= this.mobs.maxMobs) return;
      if (Math.hypot(this.player.pos.x - wx, this.player.pos.z - wz) > 18) return;
      const type = this.world.dimension === DIMENSION.NETHER ? 'blaze' : (Math.random() < 0.5 ? 'zombie' : 'skeleton');
      this.mobs.spawnMob(type, wx + 0.5 + (Math.random() - 0.5) * 3, wy, wz + 0.5 + (Math.random() - 0.5) * 3);
      this.particles.emit('flame', wx + 0.5, wy + 0.5, wz + 0.5, 6);
    };
    this.drops.onDropSpawn = (d) => {
      if (this.mp.isHost()) {
        this.mp.broadcast({
          t: 'drop_sp',
          dropId: d.dropId,
          id: d.id,
          count: d.count,
          x: Math.round(d.pos.x * 100) / 100,
          y: Math.round(d.pos.y * 100) / 100,
          z: Math.round(d.pos.z * 100) / 100,
        }, true);
      }
    };
    this.drops.onDropRemove = (dropId) => {
      if (this.mp.isHost()) {
        this.mp.broadcast({ t: 'drop_rm', dropId }, true);
      }
    };
  }

  _mpCallbacks() {
    return {
      onStatus: (msg) => this.ui?.setMpStatus(msg, false),
      getWorldEnv: () => ({ dayTime: this.sky.dayTime, weather: this.sky.weather }),
      getPlayerPos: (id) => {
        if (id === this.mp.peerId) return { ...this.player.pos };
        const rp = this.remotePlayers.players.get(id);
        return rp ? { x: rp.pos.x, y: rp.pos.y, z: rp.pos.z } : null;
      },
      getHostSnapshot: () => ({
        worldMeta: { ...this.worldMeta, mode: this.player.mode },
        dayTime: this.sky.dayTime,
        weather: this.sky.weather,
        spawnPoint: { ...this.spawnPoint },
        hostPos: {
          x: this.player.pos.x,
          y: this.player.pos.y,
          z: this.player.pos.z,
          yaw: this.player.yaw,
          pitch: this.player.pitch,
          sneaking: this.player.sneaking,
          sprinting: this.player.sprinting,
          flying: this.player.flying,
          heldId: this.inventory.getSelected()?.id || 0,
          armorMask: encodeArmorMask(this.inventory.armor),
          health: this.player.health,
          swing: false,
        },
        worldData: this.world.exportDeltas(),
      }),
      onRosterChange: (list) => {
        if (!this.running) return;
        const alive = new Set();
        for (const r of list) {
          if (r.id === this.mp.peerId) continue;
          alive.add(r.id);
          this.remotePlayers.upsert(r.id, r);
        }
        for (const id of Array.from(this.remotePlayers.players.keys())) {
          if (!alive.has(id)) this.remotePlayers.remove(id);
        }
        this.ui?.updateMpHudBadge();
        if (this.ui?.playerListVisible) this.ui.renderPlayerList();
      },
      onPeerJoined: (id, info) => {
        this.remotePlayers.upsert(id, info);
        this.ui?.addChat(`${info.name} joined the game.`, 'sys');
      },
      onPeerLeft: (id, name) => {
        this.remotePlayers.remove(id);
        this.ui?.addChat(`${name} left the game.`, 'sys');
      },
      onHostMigrated: ({ isSelf, newHostName, hostEpoch }) => {
        this.mobs.remoteMode = !isSelf;
        this.drops.remoteMode = !isSelf;
        this.ui?.updateMpHudBadge();
        this.ui?.addChat(isSelf ? `Host migration complete: you are now Host (epoch ${hostEpoch}).` : `Host migrated to ${newHostName} (epoch ${hostEpoch}).`, 'sys');
      },
      onRemoteMove: (id, mv) => {
        if (!this.remotePlayers.players.has(id)) {
          const r = this.mp.roster.get(id);
          this.remotePlayers.upsert(id, r || { name: 'Player', skin: 'steve', isHost: id === this.mp.hostId });
        }
        this.remotePlayers.applyMove(id, mv);
      },
      onRemoteSwing: (id) => this.remotePlayers.triggerSwing(id),
      onRemoteHurt: (id) => this.remotePlayers.flashHurt(id),
      onHostBlockEdit: (fromId, msg) => {
        const { x, y, z, id } = msg;
        if (!isValidBlockCoord(x, y, z) || !Number.isInteger(id) || (id !== 0 && !getDef(id))) return;
        const prev = this.world.getBlock(x, y, z);
        const peerMode = this.mp.peers.get(fromId)?.mode || this.mp.roomMeta?.mode || this.player.mode;
        if (peerMode === 'survival' && (prev === BLOCK.BEDROCK || id === BLOCK.BEDROCK)) {
          const peer = this.mp.peers.get(fromId);
          if (peer) this.mp._sendToPeer(peer, { t: 'blk', x, y, z, id: prev, by: this.mp.peerId }, true);
          return;
        }
        this.world.setBlock(x, y, z, id, true, false);
        this.mp.broadcast({ t: 'blk', x, y, z, id, by: fromId }, true, fromId);
        if (id === BLOCK.AIR && prev !== BLOCK.AIR) {
          this.particles.burst(x + 0.5, y + 0.5, z + 0.5, this.particles.blockColor(prev), 8, 3.0);
          this._playDistSound(x, y, z, 'break', getDef(prev)?.sound || 'stone');
        } else if (id !== BLOCK.AIR) {
          this._playDistSound(x, y, z, 'place', getDef(id)?.sound || 'stone');
        }
      },
      onRemoteBlock: (x, y, z, id) => {
        const prev = this.world.getBlock(x, y, z);
        this.world.setBlock(x, y, z, id, true, false);
        if (id === BLOCK.AIR && prev !== BLOCK.AIR) {
          this.particles.burst(x + 0.5, y + 0.5, z + 0.5, this.particles.blockColor(prev), 8, 3.0);
          this._playDistSound(x, y, z, 'break', getDef(prev)?.sound || 'stone');
        } else if (id !== BLOCK.AIR) {
          this._playDistSound(x, y, z, 'place', getDef(id)?.sound || 'stone');
        }
      },
      onHostChat: (fromId, text) => {
        const peer = this.mp.peers.get(fromId);
        if (!peer || !text) return;
        this.mp.broadcast({ t: 'chat', name: peer.name, msg: text, kind: 'msg' }, true);
        this.ui?.addChat(`<${peer.name}> ${text}`, 'msg');
      },
      onChatMessage: (name, text, kind) => {
        if (kind === 'sys') this.ui?.addChat(text, 'sys');
        else this.ui?.addChat(`<${name}> ${text}`, kind);
      },
      onTimeSync: (dtTicks, weather, pvp) => {
        if (typeof dtTicks === 'number') this.sky.dayTime = dtTicks;
        if (weather) this.sky.weather = weather;
        if (typeof pvp === 'boolean' && this.mp.roomMeta) this.mp.roomMeta.pvp = pvp;
      },
      onFurnaceSync: (msg) => {
        const f = this.world.getOrCreateFurnace(msg.x, msg.y, msg.z);
        f.input = msg.in || null;
        f.fuel = msg.fu || null;
        f.output = msg.out || null;
        f.burnTime = msg.bt || 0;
        f.burnTotal = msg.btot || 0;
        f.cookTime = msg.ct || 0;
        if (this.ui?.activeModal === 'furnace' && this.ui.activeFurnace === f) {
          this.ui.renderFurnaceModal();
        }
      },
      onChestSync: (msg) => {
        const chest = this.world.getOrCreateChest(msg.x, msg.y, msg.z);
        if (Array.isArray(msg.slots)) {
          for (let i = 0; i < 27; i++) chest[i] = msg.slots[i] || null;
        }
        if (this.ui?.activeModal === 'chest' && this.ui.activeChest === chest) {
          this.ui.renderChestModal();
        }
      },
      onClientWelcome: (msg) => {
        this.worldMeta = { ...msg.worldMeta };
        this.mobs.remoteMode = true;
        this.drops.remoteMode = true;
        this._resetSceneForWorld(msg.worldMeta.seed, msg.worldMeta.worldType || 'default', msg.worldMeta.mode || 'survival');
        this.world.importDeltas({ deltas: {}, furnaces: msg.furnaces, chests: msg.chests }, true);
        if (msg.spawnPoint) {
          this.spawnPoint = { ...msg.spawnPoint };
          this.player.pos = { x: msg.spawnPoint.x + (Math.random() - 0.5) * 2, y: msg.spawnPoint.y, z: msg.spawnPoint.z + (Math.random() - 0.5) * 2 };
        }
        this.sky.dayTime = msg.dayTime ?? 4600;
        this.sky.weather = msg.weather || 'clear';
        this.inventory.clear();
        if (msg.worldMeta.mode === 'creative') {
          this.inventory.addItem(BLOCK.OAK_PLANKS, 64);
          this.inventory.addItem(BLOCK.COBBLESTONE, 64);
          this.inventory.addItem(BLOCK.GLASS, 64);
          this.inventory.addItem(BLOCK.TNT, 64);
          this.inventory.addItem(BLOCK.TORCH, 64);
          this.inventory.addItem(BLOCK.DIAMOND_BLOCK, 64);
          this.inventory.addItem(ITEM.DIAMOND_SWORD, 1);
          this.inventory.addItem(ITEM.FLINT_AND_STEEL, 1);
        } else {
          this.inventory.addItem(ITEM.WOOD_PICKAXE, 1);
          this.inventory.addItem(ITEM.WOOD_AXE, 1);
          this.inventory.addItem(ITEM.WOOD_SWORD, 1);
          this.inventory.addItem(BLOCK.TORCH, 8);
          this.inventory.addItem(ITEM.BREAD, 4);
        }
        this.remotePlayers.clearAll();
        for (const r of msg.roster || []) {
          if (r.id !== this.mp.peerId) this.remotePlayers.upsert(r.id, r);
        }
        if (msg.hostPos && msg.hostId) {
          this.remotePlayers.applyMove(msg.hostId, msg.hostPos);
        }
      },
      onClientDeltas: (d) => {
        this.world.importDeltas({ deltas: d }, true);
      },
      onClientWelcomeDone: () => {
        const pcx = chunkCoord(this.player.pos.x);
        const pcz = chunkCoord(this.player.pos.z);
        for (let dz = -1; dz <= 1; dz++) {
          for (let dx = -1; dx <= 1; dx++) this._remeshChunk(pcx + dx, pcz + dz);
        }
        this.running = true;
        this.ui.closeAllModals(false);
        this.ui.showHUD();
        this.ui.addChat(`Joined "${this.mp.roomMeta?.name}" (#${this.mp.roomCode}) as ${this.mp.playerName}. Hold TAB for players.`, 'sys');
      },
      onClientMobSnapshot: (list) => this.mobs.applyRemoteSnapshot(list),
      onHostMobHit: (fromId, msg) => {
        const mob = this.mobs.getMobById(msg.id);
        if (!mob) return;
        const dmg = Math.max(1, Math.min(12, Number(msg.dmg) || 1));
        const clampK = (v) => (Number.isFinite(Number(v)) ? Math.max(-2, Math.min(2, Number(v))) : 0);
        this.mobs.damageMob(mob, dmg, new THREE.Vector3(clampK(msg.kx), clampK(msg.ky), clampK(msg.kz)));
      },
      onClientDropSpawn: (msg) => this.drops.spawn(msg.id, msg.count, msg.x, msg.y, msg.z, msg.dropId, false),
      onClientDropRemove: (dropId) => this.drops.removeById(dropId),
      onHostDropPickup: (fromId, dropId) => {
        const taken = this.drops.takeById(dropId);
        if (!taken) return;
        const peer = this.mp.peers.get(fromId);
        if (peer) this.mp._sendToPeer(peer, { t: 'drop_give', id: taken.id, count: taken.count }, true);
      },
      onClientDropGive: (id, count) => {
        this.inventory.addItem(id, count);
        this.sound.playClick();
      },
      onHostIgniteTNT: (fromId, x, y, z, r) => {
        if (!isValidBlockCoord(x, y, z)) return;
        if (this.world.getBlock(x, y, z) !== BLOCK.TNT) return;
        const radius = Number.isFinite(Number(r)) ? Math.max(1.5, Math.min(4.2, Number(r))) : 3.5;
        this.world.setBlock(x, y, z, BLOCK.AIR, true);
        this.triggerExplosion(x + 0.5, y + 0.5, z + 0.5, radius);
      },
      onClientExplosion: (x, y, z, r) => {
        this._playDistSound(x, y, z, 'explosion');
        this.particles.burst(x, y, z, 0xffaa33, 24, 6.5);
        this.particles.burst(x, y, z, 0x666666, 18, 5.0);
        this.world.explode(x, y, z, r);
        const dist = Math.hypot(this.player.pos.x - x, this.player.pos.y + 0.9 - y, this.player.pos.z - z);
        if (dist < r * 1.9) {
          const falloff = 1 - dist / (r * 1.9);
          this.damagePlayer(Math.ceil(falloff * 14));
          this.player.vel.y = Math.max(this.player.vel.y, falloff * 7);
        }
      },
      onHostPvpHit: (attackerId, msg) => {
        if (!this.mp.roomMeta?.pvp) return;
        const targetId = msg.id;
        const dmg = Math.max(1, Math.min(12, Number(msg.dmg) || 2));
        const clampK = (v) => (Number.isFinite(Number(v)) ? Math.max(-2, Math.min(2, Number(v))) : 0);
        const kx = clampK(msg.kx);
        const ky = clampK(msg.ky);
        const kz = clampK(msg.kz);
        const attackerName = attackerId === this.mp.peerId ? this.mp.playerName : (this.mp.peers.get(attackerId)?.name || 'Player');
        if (targetId === this.mp.peerId) {
          this.damagePlayer(dmg, attackerName);
          this.player.vel.x += kx * 6;
          this.player.vel.z += kz * 6;
          this.player.vel.y = Math.max(this.player.vel.y, 4.0);
          this.mp.broadcast({ t: 'hurt', id: this.mp.peerId }, false);
        } else {
          const targetPeer = this.mp.peers.get(targetId);
          if (!targetPeer) return;
          this.mp._sendToPeer(targetPeer, { t: 'dmg', dmg, kx, ky, kz, byName: attackerName }, true);
          this.remotePlayers.flashHurt(targetId);
          this.mp.broadcast({ t: 'hurt', id: targetId }, false);
        }
      },
      onLocalDamaged: (dmg, kx, ky, kz, byName) => {
        this.damagePlayer(dmg, byName);
        this.player.vel.x += (kx || 0) * 6;
        this.player.vel.z += (kz || 0) * 6;
        this.player.vel.y = Math.max(this.player.vel.y, 4.0);
      },
      onForcedTeleport: (x, y, z) => {
        this.player.pos.x = x; this.player.pos.y = y; this.player.pos.z = z;
        this.player.vel.x = 0; this.player.vel.y = 0; this.player.vel.z = 0;
        this.ui?.addChat(`Teleported to ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}.`, 'sys');
      },
      onForcedGamemode: (mode) => {
        this.setGameMode(mode);
        this.ui?.addChat(`Gamemode set to ${mode}.`, 'sys');
      },
      onAwardXP: (xp) => this.awardXP(xp),
      onDisconnected: (reason) => {
        this.mobs.remoteMode = false;
        this.drops.remoteMode = false;
        this.remotePlayers.clearAll();
        this.returnToTitle();
        setTimeout(() => {
          this.ui?.openMultiplayerModal();
          this.ui?.setMpStatus(reason || 'Disconnected from server.', true);
        }, 60);
      },
    };
  }

  _playDistSound(x, y, z, kind, mat = 'stone') {
    const d = Math.hypot(this.player.pos.x - x, this.player.pos.y - y, this.player.pos.z - z);
    if (d > 28) return;
    if (kind === 'explosion') this.sound.playExplosion();
    else if (kind === 'break') this.sound.playBreak(mat);
    else if (kind === 'place') this.sound.playPlace(mat);
  }

  async hostNewOnlineWorld({ name, seed, mode, worldType, maxPlayers, password, isPublic, pvp }) {
    this.mobs.remoteMode = false;
    this.drops.remoteMode = false;
    this.remotePlayers.clearAll();
    this.createAndStartWorld({ id: `mp-${Date.now()}`, name, seed, mode, worldType });
    const res = await this.mp.hostRoom({ name, worldMeta: this.worldMeta, maxPlayers, isPublic, pvp, password });
    this.ui.closeAllModals(true);
    this.ui.addChat(`Online server LIVE! Room code: ${res.code} (press Esc -> Copy Invite Link).`, 'sys');
    this.ui.updateMpHudBadge();
    return res;
  }

  async openCurrentWorldOnline() {
    if (this.mp.isActive()) return;
    this.mobs.remoteMode = false;
    this.drops.remoteMode = false;
    const res = await this.mp.hostRoom({
      name: this.worldMeta.name,
      worldMeta: { ...this.worldMeta, mode: this.player.mode },
      maxPlayers: 8,
      isPublic: true,
      pvp: true,
      password: '',
    });
    this.ui.addChat(`Opened world online! Room code: ${res.code} (Esc -> Copy Invite Link).`, 'sys');
    this.ui.updateMpHudBadge();
    return res;
  }

  async joinOnlineRoom(code, password = '') {
    const welcome = await this.mp.joinRoom(code, password);
    return welcome;
  }

  _loadSettings() {
    const prof = this.hardwareProfile || detectHardwareProfile({});
    const defaults = {
      settingsVersion: 4,
      renderDistance: prof.renderDistance,
      fov: 74,
      sensitivity: 1.0,
      volume: 0.6,
      touchMode: 'auto',
      smoothAO: prof.smoothAO !== false,
      distantHorizons: false,
      musicEnabled: true,
      rgbLighting: true,
      graphicsPreset: prof.graphicsPreset,
      adaptiveDpr: true,
      rendererPref: 'auto',
      language: 'auto',
      hudScale: 1.0,
      hudOpacity: 0.85,
      touchStyle: 'joystick',
      leftHanded: false,
      autoJump: true,
      keepInventory: true,
      userEditedGfx: false,
      userEditedRd: false,
      userEditedAo: false,
    };
    let merged = { ...defaults };
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
      merged = { ...defaults, ...saved };
      // Settings migration (v4): align unedited profiles to real-hardware mobile/desktop tier (RD, GFX, Smooth AO)
      if ((saved.settingsVersion || 0) < 4) {
        merged.settingsVersion = 4;
        if (!saved.userEditedRd) merged.renderDistance = prof.renderDistance;
        if (!saved.userEditedGfx) merged.graphicsPreset = prof.graphicsPreset;
        if (!saved.userEditedAo) merged.smoothAO = prof.smoothAO !== false;
        merged.distantHorizons = false;
        try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged)); } catch {}
      }
    } catch {
      merged = { ...defaults };
    }
    // Non-persistent URL overrides for deterministic testing (?rd=5&gfx=balanced)
    const urlRd = Number(this._urlParams?.get('rd'));
    if (Number.isFinite(urlRd) && urlRd >= 3 && urlRd <= 20) merged.renderDistance = urlRd | 0;
    const urlGfx = this._urlParams?.get('gfx');
    if (urlGfx && GRAPHICS_PRESETS[urlGfx]) merged.graphicsPreset = urlGfx;
    return merged;
  }

  _syncCameraFar() {
    const r = Math.max(3, Number(this.settings?.renderDistance) || 6);
    const far = Math.max(240, (r + 4) * 16 + 100);
    if (this.camera && this.camera.far !== far) {
      this.camera.far = far;
      this.camera.updateProjectionMatrix();
    }
  }

  _getSpiralOffsets(r) {
    const rad = Math.max(2, r | 0);
    if (this._spiralRadius === rad && this._spiralOffsets.length > 0) {
      return this._spiralOffsets;
    }
    const r2 = rad * rad + 0.5;
    const list = [];
    for (let dz = -rad; dz <= rad; dz++) {
      for (let dx = -rad; dx <= rad; dx++) {
        const d2 = dx * dx + dz * dz;
        if (d2 <= r2) {
          const invLen = d2 > 0 ? 1 / Math.sqrt(d2) : 0;
          list.push({ dx, dz, d2, nx: dx * invLen, nz: dz * invLen });
        }
      }
    }
    list.sort((a, b) => a.d2 - b.d2);
    this._spiralRadius = rad;
    this._spiralOffsets = list;
    return list;
  }

  applyGraphicsPreset(presetId, save = true) {
    const p = getGraphicsPreset(presetId);
    this.settings.graphicsPreset = p.id;
    if (save) this.settings.userEditedGfx = true;
    this.shadows?.configure(p);
    this.postfx?.configure(p);
    if (this.chunkMats?.uniforms?.uPomEnabled) {
      this.chunkMats.uniforms.uPomEnabled.value = p.pom ? 1.0 : 0.0;
    }
    if (this.chunkMats?.uniforms?.uShadowEnabled && !p.shadows) {
      this.chunkMats.uniforms.uShadowEnabled.value = 0.0;
    }
    if (this.chunkMats?.uniforms?.uShaderDetail) {
      this.chunkMats.uniforms.uShaderDetail.value = p.shaderDetail ? 1.0 : 0.0;
    }
    if (this.chunkMats?.uniforms?.uHasHeight) {
      this.chunkMats.uniforms.uHasHeight.value = (this.atlas?.heightTexture && p.shaderDetail) ? 1.0 : 0.0;
    }
    if (this.chunkMats?.uniforms?.uHasPbr) {
      this.chunkMats.uniforms.uHasPbr.value = (this.atlas?.normalTexture && this.atlas?.pbrTexture && p.pbr !== false) ? 1.0 : 0.0;
    }
    if (this.chunkMats?.setFastMode) {
      const wantFast = !p.shaderDetail;
      if (this.chunkMats.fastMode !== wantFast) {
        this.chunkMats.setFastMode(wantFast);
        for (const entry of this.chunkMeshes.values()) {
          if (entry.opaqueMesh) entry.opaqueMesh.material = this.chunkMats.activeOpaqueMat;
          if (entry.transparentMesh) entry.transparentMesh.material = this.chunkMats.activeTransMat;
        }
      }
    }
    this.adaptiveDpr.enabled = this.settings.adaptiveDpr !== false;
    const dpr = this.adaptiveDpr.configure(p, this.hardwareProfile);
    if (this.rendererReady) {
      this.renderer.setPixelRatio(dpr);
      this.postfx?.resize(window.innerWidth * dpr, window.innerHeight * dpr);
    }
    if (save) this.saveSettings();
  }

  _initLocalAvatar() {
    if (this.localAvatar) return;
    const model = cloneMobModel('player');
    if (!model) return;
    model.visible = false;
    this.scene.add(model);
    this.localAvatar = model;
  }

  cycleCameraMode() {
    this.cameraMode = (this.cameraMode + 1) % 3;
    const labels = ['First Person', 'Third Person (Back)', 'Third Person (Front)'];
    this.ui?.addChat(`Camera: ${labels[this.cameraMode]} (F5)`, 'sys');
    return this.cameraMode;
  }

  capturePhotoModeScreenshot() {
    try {
      const url = this.canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `minecraft-neon-1.0-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      this.ui?.addChat('Photo Mode screenshot saved!', 'sys');
    } catch {
      this.ui?.addChat('Screenshot failed in this browser.', 'sys');
    }
  }

  _initWorldWorkers() {
    if (typeof Worker === 'undefined') return;
    const count = Math.max(1, this.hardwareProfile?.worldWorkers || 1);
    for (let i = 0; i < count; i++) {
      try {
        const w = new Worker('./js/world-worker.js', { type: 'module' });
        w.onmessage = (ev) => this._onWorldWorkerGenerated(ev.data);
        w.onerror = () => {
          const idx = this._worldWorkers.indexOf(w);
          if (idx !== -1) this._worldWorkers.splice(idx, 1);
          if (this._worldWorkers.length === 0) this._inFlightWorldGen.clear();
        };
        this._worldWorkers.push(w);
      } catch {
        break;
      }
    }
  }

  _syncWorldWorkers() {
    if (!this._worldWorkers.length || !this.world) return;
    this._inFlightWorldGen.clear();
    const msg = {
      type: 'init',
      seed: this.world.seedInput ?? this.world.seed,
      worldType: this.world.worldType,
      dimension: this.world.dimension,
    };
    for (const w of this._worldWorkers) w.postMessage(msg);
  }

  _onWorldWorkerGenerated(msg) {
    if (!msg || msg.type !== 'generated') return;
    if (typeof msg.genMs === 'number') {
      this._perfStats.genCount++;
      this._perfStats.genMsTotal += msg.genMs;
    }
    const key = chunkKey(msg.cx, msg.cz);
    this._inFlightWorldGen.delete(key);
    if (msg.epoch !== this._dimEpoch || !this.world) return;
    // Discard stale out-of-range worker results if player moved fast before worker finished
    if (this.running && this.player?.pos) {
      const pcx = chunkCoord(this.player.pos.x);
      const pcz = chunkCoord(this.player.pos.z);
      const maxR = Math.max(3, this.settings.renderDistance | 0) + (this.hardwareProfile?.unloadPadding ?? 1);
      const dx = msg.cx - pcx;
      const dz = msg.cz - pcz;
      if (dx * dx + dz * dz > maxR * maxR + 2) return;
    }
    this.world.ingestWorkerChunk(msg);
    if (!this.running && this._meshWorkers.length > 0) {
      this._dispatchChunkToWorker(msg.cx, msg.cz);
    }
  }

  _dispatchWorldGenToWorker(cx, cz) {
    if (!this._worldWorkers.length || !this.world) return false;
    const key = chunkKey(cx, cz);
    const maxInFlight = Math.max(6, this._worldWorkers.length * 3);
    if (this._inFlightWorldGen.has(key) || this._inFlightWorldGen.size >= maxInFlight) return false;
    const w = this._worldWorkers[this._worldWorkerRR++ % this._worldWorkers.length];
    this._inFlightWorldGen.add(key);
    w.postMessage({ type: 'gen', cx, cz, epoch: this._dimEpoch });
    return true;
  }

  saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings)); } catch {}
  }

  _createDefaultPlayer(mode = 'survival') {
    return {
      pos: { x: 0.5, y: 42, z: 0.5 },
      vel: { x: 0, y: 0, z: 0 },
      yaw: 0,
      pitch: -0.08,
      onGround: false,
      flying: mode === 'creative',
      sneaking: false,
      sprinting: false,
      inWater: false,
      inLava: false,
      headUnderwater: false,
      headInLava: false,
      mode,
      health: 20,
      hunger: 20,
      air: 10,
      xp: 0,
      level: 0,
      fallStartY: null,
      damageFlash: 0,
      effects: {},
      absorption: 0,
      bowCharge: 0,
      eatProgress: 0,
      blocking: false,
      portalProgress: 0,
      sleepFade: 0,
      riding: null,
      featherFallingLvl: 0,
    };
  }

  applyEffect(id, duration = 60, level = 1) {
    if (!this.player.effects) this.player.effects = {};
    if (!this.player.effectLevels) this.player.effectLevels = {};
    this.player.effects[id] = Math.max(this.player.effects[id] || 0, duration);
    this.player.effectLevels[id] = Math.max(this.player.effectLevels[id] || 1, level);
    if (id === 'absorption') this.player.absorption = 4;
  }

  emitVibration(x, y, z, strength = 25, fromPlayer = true) {
    if (isVibrationSilent(this.world, x, y, z, fromPlayer && this.player.sneaking)) return false;
    const trig = detectSculkTrigger(this.world, x, y, z, 8);
    if (trig.sensor) {
      this.world.setMeta(trig.sensor.x, trig.sensor.y, trig.sensor.z, 1, true);
      updateRedstoneNetwork(this.world, trig.sensor.x, trig.sensor.y, trig.sensor.z);
      this.particles.emit('sculk_soul', trig.sensor.x + 0.5, trig.sensor.y + 0.8, trig.sensor.z + 0.5, 6);
    }
    if (trig.shrieker && fromPlayer) {
      this.sculkWarnings++;
      this.sound.playSculkShriek();
      this.applyEffect('darkness', 8, 1);
      this.particles.emit('sculk_soul', trig.shrieker.x + 0.5, trig.shrieker.y + 0.9, trig.shrieker.z + 0.5, 16);
      if (this.sculkWarnings >= 3 && !this.warden.active) {
        this.sculkWarnings = 0;
        this.warden.summon(this.world, trig.shrieker.x + 0.5, trig.shrieker.y + 0.5, trig.shrieker.z + 0.5);
        this.ui?.addChat('A Warden emerges from the darkness!', 'sys');
      } else {
        this.ui?.addChat(`Sculk Shrieker warns you (${this.sculkWarnings}/3)...`, 'sys');
      }
    }
    this.warden.notifyVibration(x, y, z, strength, fromPlayer);
    return Boolean(trig.sensor || trig.shrieker);
  }

  _damageBlockingShield() {
    if (this.inventory.getSelected()?.id === ITEM.SHIELD) this.inventory.damageSelectedTool(1);
    else if (this.inventory.getOffhand()?.id === ITEM.SHIELD) this.inventory.damageOffhandTool(1);
  }

  swapOffhand() {
    this.inventory.swapMainAndOffhand();
    this.handItemId = -1;
    this.offhandItemId = -1;
    this.ui.lastHotbarHash = '';
    this.ui.lastOffhandHash = '';
    this.sound.playClick();
  }

  _teleportOuterEnd(toOuter) {
    const dest = toOuter ? { x: 200.5, y: 51.2, z: 2.5 } : { x: 25.5, y: 50.5, z: 0.5 };
    const pcx = chunkCoord(dest.x), pcz = chunkCoord(dest.z);
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) this.world.ensureChunk(pcx + dx, pcz + dz);
    }
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) this._remeshChunk(pcx + dx, pcz + dz);
    }
    this.player.pos = { ...dest };
    this.player.vel = { x: 0, y: 0, z: 0 };
    this.gatewayCooldown = 2.0;
    this.sound.playPortal();
    this.particles.emit('portal', dest.x, dest.y + 1, dest.z, 18);
    this.ui.addChat(toOuter ? 'Entered the Outer End Islands! Find the End City & End Ship!' : 'Returned to the Main End Island.', 'sys');
  }

  enterDimension(targetDim) {
    const dim = targetDim === DIMENSION.NETHER || targetDim === DIMENSION.END ? targetDim : DIMENSION.OVERWORLD;
    const prevDim = this.world.dimension;
    if (dim === prevDim) return;
    const px = this.player.pos.x;
    const pz = this.player.pos.z;

    this._clearChunkMeshes();
    this._dimEpoch++;
    this._inFlightMeshes.clear();
    this._syncCameraFar();
    this.mobs.clearAll();
    this.projectiles.clearAll();
    this.vehicles.clearAll();
    this.boss.clear();
    this.wither.clear();
    this.warden?.clear();
    this.beaconBeams.clear();
    this.trialSpawners?.clear();
    this.creakingHearts?.clear();
    this.raid?.stop();
    this._advCheckAccum = 0;
    while (this.drops.drops.length > 0) {
      const d = this.drops.drops.pop();
      this.scene.remove(d.mesh);
    }

    this.world = this.dimensions.switchTo(dim);
    this._syncWorldWorkers();
    this.mobs.world = this.world;
    this.drops.world = this.world;
    this.projectiles.world = this.world;
    this.vehicles.world = this.world;
    this.boss.world = this.world;
    this.wither.world = this.world;
    if (this.warden) this.warden.world = this.world;
    this.sky.setDimension(dim);
    this.distantHorizons.dispose();
    this.worldMap.setWorld(`${this.worldMeta?.id || 'world'}-${dim}`);
    this._bindWorldNetHooks();

    let spawn = this.world.findSpawnPoint();
    if (dim === DIMENSION.NETHER) {
      const nx = prevDim === DIMENSION.OVERWORLD ? px / 8 : 0;
      const nz = prevDim === DIMENSION.OVERWORLD ? pz / 8 : 0;
      spawn = buildReturnNetherPortal(this.world, nx, 36, nz);
    } else if (dim === DIMENSION.OVERWORLD && prevDim === DIMENSION.NETHER) {
      const ox = px * 8, oz = pz * 8;
      spawn = buildReturnNetherPortal(this.world, ox, this.world.noise.getHeight(Math.floor(ox), Math.floor(oz)) + 1, oz);
    }

    const pcx = chunkCoord(spawn.x), pcz = chunkCoord(spawn.z);
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) this.world.ensureChunk(pcx + dx, pcz + dz);
    }
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) this._remeshChunk(pcx + dx, pcz + dz);
    }

    if (dim === DIMENSION.END) {
      const ey = Math.max(49, this.world.getSurfaceY(0, 10));
      this.player.pos = { x: 0.5, y: ey, z: 10.5 };
      this.boss.startFight(this.world);
      this.advancements?.trigger('story_enter_end');
      this.advancements?.trigger('end_root');
      this.ui?.addChat('Entered The End! Destroy the End Crystals and defeat the Ender Dragon!', 'sys');
    } else if (dim === DIMENSION.NETHER) {
      this.player.pos = { x: spawn.x, y: spawn.y, z: spawn.z };
      this.advancements?.trigger('story_enter_nether');
      this.advancements?.trigger('nether_root');
      this.ui?.addChat('Entered The Nether! Beware Ghasts & Blazes.', 'sys');
    } else {
      this.player.pos = { x: spawn.x, y: Math.max(spawn.y, this.world.getSurfaceY(Math.floor(spawn.x), Math.floor(spawn.z))), z: spawn.z };
      this.ui?.addChat('Returned to the Overworld.', 'sys');
    }
    this.player.vel = { x: 0, y: 0, z: 0 };
    this.player.portalProgress = 0;
    this.player.riding = null;
    this.sound.playPortal();
  }

  _initMeshWorkers() {
    if (typeof Worker === 'undefined') return;
    const count = Math.max(1, this.hardwareProfile?.meshWorkers || 2);
    for (let i = 0; i < count; i++) {
      try {
        const w = new Worker('./js/mesh-worker.js', { type: 'module' });
        w.onmessage = (ev) => this._onWorkerMeshed(ev.data);
        w.onerror = () => {
          const idx = this._meshWorkers.indexOf(w);
          if (idx !== -1) this._meshWorkers.splice(idx, 1);
          if (this._meshWorkers.length === 0) this._inFlightMeshes.clear();
        };
        w.postMessage({ type: 'init', tileUVTable: this.atlas.tileUVTable });
        this._meshWorkers.push(w);
      } catch {
        break;
      }
    }
  }

  _onWorkerMeshed(msg) {
    if (!msg || msg.type !== 'meshed') return;
    if (typeof msg.meshMs === 'number') {
      this._perfStats.meshCount++;
      this._perfStats.meshMsTotal += msg.meshMs;
    }
    const { cx, cz, version, epoch, yStart = 0, opaque, trans } = msg;
    const key = chunkKey(cx, cz);
    this._inFlightMeshes.delete(key);
    if (epoch !== this._dimEpoch) return;
    const chunk = this.world.getChunk(cx, cz);
    if (!chunk || chunk.meshVersion !== version) return;
    this._pendingMeshUploads.set(key, { key, cx, cz, version, epoch, yStart, data: { opaque, trans } });
    this._workerCompleted++;
  }

  _drainMeshUploads(budgetMs = 5.0, maxCount = 12) {
    if (this._pendingMeshUploads.size === 0) return;
    const t0 = performance.now();
    let uploaded = 0;
    for (const [key, item] of this._pendingMeshUploads) {
      this._pendingMeshUploads.delete(key);
      if (item.epoch !== this._dimEpoch) continue;
      const chunk = this.world?.getChunk(item.cx, item.cz);
      if (!chunk || chunk.meshVersion !== item.version) continue;
      this._applyChunkMeshData(item.key, item.data, item.cx, item.cz);
      chunk._meshedYStart = item.yStart || 0;
      chunk.dirty = false;
      uploaded++;
      if (uploaded >= maxCount || (uploaded >= 3 && performance.now() - t0 >= budgetMs)) break;
    }
  }

  _getChunkMeshYStart(cx, cz) {
    if (!this.world || this.world.dimension !== DIMENSION.OVERWORLD) return 0;
    if (this.world.worldType === 'superflat' || this.world.worldType === 'skyblock') return 0;
    if (!this.running) return 58; // Title vista is purely above-ground (~3.5x faster cold boot)
    if (!this.player?.pos || this.player.pos.y <= 78) return 0;
    const cullD2 = this.hardwareProfile?.caveCullDist2 ?? 5;
    if (cullD2 <= 0) return 58; // Low tier: avoid double-meshing caves while on surface (auto-reveals at Y<=78)
    const dx = cx - chunkCoord(this.player.pos.x);
    const dz = cz - chunkCoord(this.player.pos.z);
    return (dx * dx + dz * dz) > cullD2 ? 58 : 0;
  }

  _applyChunkMeshData(key, data, cx = 0, cz = 0) {
    const old = this.chunkMeshes.get(key);
    if (old) {
      if (old.opaqueMesh) { this.scene.remove(old.opaqueMesh); old.opaqueMesh.geometry.dispose(); }
      if (old.transparentMesh) { this.scene.remove(old.transparentMesh); old.transparentMesh.geometry.dispose(); }
    }
    const built = buffersToMeshes(data, this.chunkMats, cx, cz);
    if (built.opaqueMesh) this.scene.add(built.opaqueMesh);
    if (built.transparentMesh) this.scene.add(built.transparentMesh);
    this.chunkMeshes.set(key, built);
  }

  _dispatchChunkToWorker(cx, cz) {
    const chunk = this.world.getChunk(cx, cz);
    if (!chunk || !this._meshWorkers.length) return false;
    const key = chunkKey(cx, cz);
    if (this._inFlightMeshes.has(key)) return false;
    const yStart = this._getChunkMeshYStart(cx, cz);
    const vol = packChunkVolume(this.world, cx, cz, yStart);
    if (!vol) return false;
    const worker = this._meshWorkers[this._workerRR++ % this._meshWorkers.length];
    this._inFlightMeshes.add(key);
    const transfers = [
      vol.blocks.buffer, vol.meta.buffer, vol.power.buffer,
      vol.light.buffer, vol.lightRGB.buffer, vol.biomeIdx.buffer,
    ];
    worker.postMessage(
      { type: 'mesh', vol, version: chunk.meshVersion, epoch: this._dimEpoch, smoothAO: this.settings.smoothAO },
      transfers
    );
    return true;
  }

  _setupTitleBackdrop() {
    // Render a pleasant live rotating vista behind the title screen with minimal main-thread boot stall
    this.world = new World({ seed: 202607, worldType: 'default', createNoise2D, createNoise3D });
    this._clearChunkMeshes();
    this._dimEpoch++;
    this._inFlightMeshes.clear();
    this._syncCameraFar();
    this._syncWorldWorkers();
    // Instant center 3x3 synchronous paint (9 chunks instead of 25 -> ~65% faster cold title load on budget Android)
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        this.world.ensureChunk(dx, dz);
      }
    }
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        this._remeshChunk(dx, dz);
      }
    }
    // Outer ring streams asynchronously on desktop/high-tier devices only
    if ((this.hardwareProfile?.titleRing || 1) >= 2 && this._worldWorkers.length > 0) {
      for (let dz = -2; dz <= 2; dz++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (Math.abs(dx) <= 1 && Math.abs(dz) <= 1) continue;
          this._dispatchWorldGenToWorker(dx, dz);
        }
      }
    }
    const sp = this.world.findSpawnPoint();
    this.spawnPoint = sp;
    this.sky.dayTime = 5200; // crisp sunny morning for title vista
    this.camera.position.set(sp.x, sp.y + 12, sp.z);
    this.ui.showTitle();
  }

  _handleKeyAction(action) {
    if (action === 'camera_mode') {
      if (this.running) this.cycleCameraMode();
      return;
    }
    if (action === 'screenshot') {
      if (this.running) this.capturePhotoModeScreenshot();
      return;
    }
    if (action === 'advancements') {
      if (this.running) this.ui?.toggleAdvancementsModal?.();
      return;
    }
    if (action === 'debug') {
      this.ui.debugVisible = !this.ui.debugVisible;
      return;
    }
    if (action === 'escape') {
      if (this.ui.chatOpen) { this.ui.closeChat(); return; }
      if (this.ui.playerListVisible) { this.ui.setPlayerListVisible(false); return; }
      if (this.ui.activeModal === 'worlds' || this.ui.activeModal === 'mp' || (this.ui.activeModal === 'settings' && !this.running)) {
        this.ui.closeAllModals(false);
        return;
      }
      if (this.ui.activeModal) { this.ui.closeAllModals(true); return; }
      if (this.running) this.ui.openModal('pause');
      return;
    }
    if (!this.running) return;
    if (action === 'inventory') {
      if (this.ui.activeModal === 'inventory' || this.ui.activeModal === 'crafting' || this.ui.activeModal === 'furnace' || this.ui.activeModal === 'chest' || this.ui.activeModal === 'trade') {
        this.ui.closeAllModals(true);
      } else if (!this.ui.activeModal) {
        this.ui.openModal('inventory');
      }
    } else if (action === 'map') {
      if (this.ui.activeModal === 'map') this.ui.closeAllModals(true);
      else if (!this.ui.activeModal) this.ui.openModal('map');
    } else if (action === 'palette') {
      if (this.ui.activeModal === 'palette') this.ui.closeAllModals(true);
      else if (!this.ui.activeModal) this.ui.openModal('palette');
    } else if (action === 'offhand_swap') {
      this.swapOffhand();
    } else if (action === 'pickblock') {
      this._handlePickBlock();
    } else if (action === 'undo') {
      const res = this.builder.undo(this.world);
      this.ui.addChat(res.ok ? `Undid ${res.count} blocks.` : 'Nothing to undo.', 'sys');
    } else if (action === 'chat') {
      this.ui.openChat('');
    } else if (action === 'command') {
      this.ui.openChat('/');
    } else if (action === 'drop') {
      const sel = this.inventory.getSelected();
      if (sel && this.inventory.consumeSelected(1)) {
        const dir = this._lookDir();
        this.drops.spawn(
          sel.id, 1,
          this.player.pos.x + dir.x * 1.1,
          this.player.pos.y + 1.3,
          this.player.pos.z + dir.z * 1.1
        );
      }
    }
  }

  _clearChunkMeshes() {
    this._pendingMeshUploads.clear();
    for (const entry of this.chunkMeshes.values()) {
      if (entry.opaqueMesh) {
        this.scene.remove(entry.opaqueMesh);
        entry.opaqueMesh.geometry.dispose();
      }
      if (entry.transparentMesh) {
        this.scene.remove(entry.transparentMesh);
        entry.transparentMesh.geometry.dispose();
      }
    }
    this.chunkMeshes.clear();
  }

  markAllChunksDirty() {
    for (const c of this.world.chunks.values()) c.dirty = true;
  }

  _remeshChunk(cx, cz) {
    const key = chunkKey(cx, cz);
    const old = this.chunkMeshes.get(key);
    if (old) {
      if (old.opaqueMesh) { this.scene.remove(old.opaqueMesh); old.opaqueMesh.geometry.dispose(); }
      if (old.transparentMesh) { this.scene.remove(old.transparentMesh); old.transparentMesh.geometry.dispose(); }
    }
    const yStart = this._getChunkMeshYStart(cx, cz);
    const built = buildChunkMeshes(this.world, cx, cz, this.atlas.tileUV, this.chunkMats, {
      smoothAO: this.settings.smoothAO,
      yStart,
    });
    if (built.opaqueMesh) this.scene.add(built.opaqueMesh);
    if (built.transparentMesh) this.scene.add(built.transparentMesh);
    this.chunkMeshes.set(key, built);
    const chunk = this.world.getChunk(cx, cz);
    if (chunk) {
      chunk._meshedYStart = yStart;
      chunk.dirty = false;
    }
  }

  startQuickWorld(mode = 'survival') {
    const seed = mode === 'creative' ? 7772026 : 421988;
    this.createAndStartWorld({
      id: `quick-${mode}`,
      name: mode === 'creative' ? 'Creative Sandbox' : 'Survival World',
      seed,
      mode,
      worldType: 'default',
      keepInventory: this.settings.keepInventory !== false,
      bonusChest: mode === 'survival',
    });
  }

  _placeBonusChestNearSpawn() {
    if (this.world.dimension !== DIMENSION.OVERWORLD) return;
    const baseX = Math.floor(this.player.pos.x);
    const baseZ = Math.floor(this.player.pos.z);
    for (const [ox, oz] of [[2, 1], [-2, 1], [1, 2], [-1, -2], [3, 0]]) {
      const cx = baseX + ox;
      const cz = baseZ + oz;
      const cy = this.world.getSurfaceY(cx, cz);
      if (cy > 4 && cy < CHUNK_HEIGHT - 4 && this.world.getBlock(cx, cy, cz) === BLOCK.AIR) {
        this.world.setBlock(cx, cy, cz, BLOCK.CHEST, true);
        const chest = this.world.getOrCreateChest(cx, cy, cz);
        const goodies = [
          { id: BLOCK.OAK_PLANKS, count: 16 },
          { id: ITEM.STONE_PICKAXE, count: 1, durability: 131 },
          { id: ITEM.STONE_AXE, count: 1, durability: 131 },
          { id: ITEM.APPLE, count: 6 },
          { id: ITEM.BREAD, count: 4 },
          { id: BLOCK.TORCH, count: 12 },
          { id: BLOCK.OAK_SAPLING, count: 4 },
          { id: BLOCK.BED, count: 1 },
        ];
        goodies.forEach((g, idx) => { chest[idx] = g; });
        for (const [tx, tz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ty = this.world.getSurfaceY(cx + tx, cz + tz);
          if (Math.abs(ty - cy) <= 1 && this.world.getBlock(cx + tx, ty, cz + tz) === BLOCK.AIR) {
            this.world.setBlock(cx + tx, ty, cz + tz, BLOCK.TORCH, true);
          }
        }
        this.ui?.addChat(t('chat_bonus_chest'), 'sys');
        return;
      }
    }
  }

  _spawnWelcomingAnimals() {
    if (this.world.dimension !== DIMENSION.OVERWORLD || this.mp.isClient()) return;
    const bx = Math.floor(this.player.pos.x);
    const bz = Math.floor(this.player.pos.z);
    const palette = ['sheep', 'cow', 'pig', 'chicken', 'wolf'];
    for (let i = 0; i < palette.length; i++) {
      const ang = (i / palette.length) * Math.PI * 2 + 0.4;
      const dist = 8 + (i % 3) * 4;
      const mx = Math.floor(bx + Math.cos(ang) * dist);
      const mz = Math.floor(bz + Math.sin(ang) * dist);
      const my = this.world.getSurfaceY(mx, mz);
      if (my > 4 && my < CHUNK_HEIGHT - 4) {
        this.mobs.spawnMob(palette[i], mx + 0.5, my, mz + 0.5);
      }
    }
  }

  _initStarterTutorial(mode) {
    let done = false;
    try { done = localStorage.getItem('mc_neon_tut_done') === '1'; } catch {}
    if (mode !== 'survival' || done) {
      this.tutorialStep = 4;
      this.ui?.updateTutorialToast(null);
      return;
    }
    this.tutorialStep = 0;
    this.tutorialMoveDist = 0;
    this.ui?.updateTutorialToast('tut_step_move');
  }

  _advanceTutorial(action) {
    if (this.tutorialStep >= 4) return;
    if (action === 'move' && this.tutorialStep === 0) {
      this.tutorialStep = 1;
      this.ui?.updateTutorialToast('tut_step_break');
    } else if (action === 'break' && this.tutorialStep === 1) {
      this.tutorialStep = 2;
      this.ui?.updateTutorialToast('tut_step_craft');
    } else if (action === 'craft' && this.tutorialStep === 2) {
      this.tutorialStep = 3;
      this.ui?.updateTutorialToast('tut_step_place');
    } else if (action === 'place' && this.tutorialStep === 3) {
      this.tutorialStep = 4;
      try { localStorage.setItem('mc_neon_tut_done', '1'); } catch {}
      this.ui?.updateTutorialToast(null);
    }
  }

  createAndStartWorld({ id = null, name = 'New World', seed = 1337, mode = 'survival', worldType = 'default', keepInventory = true, bonusChest = false }) {
    const worldId = id || `world-${Date.now()}`;
    this.worldMeta = { id: worldId, name, seed, mode, worldType, keepInventory: Boolean(keepInventory) };
    this._resetSceneForWorld(seed, worldType, mode);

    // Starter kit so player immediately has tactile gameplay options
    this.inventory.clear();
    if (mode === 'creative') {
      this.inventory.addItem(BLOCK.OAK_PLANKS, 64);
      this.inventory.addItem(BLOCK.COBBLESTONE, 64);
      this.inventory.addItem(BLOCK.GLASS, 64);
      this.inventory.addItem(BLOCK.TNT, 64);
      this.inventory.addItem(ITEM.SPAWN_EGG_CREEPER, 64);
      this.inventory.addItem(ITEM.SPAWN_EGG_WOLF, 64);
      this.inventory.addItem(BLOCK.DIAMOND_BLOCK, 64);
      this.inventory.addItem(ITEM.DIAMOND_SWORD, 1);
      this.inventory.addItem(ITEM.FLINT_AND_STEEL, 1);
    } else {
      this.inventory.addItem(ITEM.WOOD_PICKAXE, 1);
      this.inventory.addItem(ITEM.WOOD_AXE, 1);
      this.inventory.addItem(ITEM.WOOD_SWORD, 1);
      this.inventory.addItem(BLOCK.TORCH, 8);
      this.inventory.addItem(ITEM.BREAD, 4);
      this.inventory.addItem(BLOCK.CRAFTING_TABLE, 1);
    }

    if (bonusChest && mode === 'survival') this._placeBonusChestNearSpawn();
    this._spawnWelcomingAnimals();

    this.running = true;
    this.ui.showHUD();
    this.ui.addChat(t('chat_world_loaded', { name, seed, mode: t(mode) }), 'sys');
    this._initStarterTutorial(mode);
    this.saveCurrentWorld();
  }

  async loadAndStartWorld(worldId) {
    const data = await loadWorld(worldId);
    if (!data) return;
    this.worldMeta = {
      id: data.id,
      name: data.name,
      seed: data.seed,
      mode: data.mode || 'survival',
      worldType: data.worldType || 'default',
      keepInventory: data.keepInventory !== undefined ? Boolean(data.keepInventory) : (this.settings.keepInventory !== false),
    };
    this._resetSceneForWorld(data.seed, data.worldType || 'default', data.mode || 'survival');
    this.dimensions.importAll(data.worldData);
    this.world = this.dimensions.activeWorld;
    this.mobs.world = this.world;
    this.drops.world = this.world;
    this.projectiles.world = this.world;
    this.vehicles.world = this.world;
    this.boss.world = this.world;
    this.wither.world = this.world;
    if (this.warden) this.warden.world = this.world;
    this._bindWorldNetHooks();
    this.sky.setDimension(this.world.dimension);
    if (data.player) {
      const nextPos = data.player.pos ? { ...data.player.pos } : { ...this.player.pos };
      Object.assign(this.player, data.player);
      this.player.pos = nextPos;
      this.player.vel = { x: 0, y: 0, z: 0 };
    }
    if (data.spawnPoint && typeof data.spawnPoint.y === 'number') {
      this.spawnPoint = { ...data.spawnPoint };
    }
    if (data.inventory) this.inventory.deserialize(data.inventory);
    if (Array.isArray(data.advancements)) this.advancements.importState(data.advancements);
    if (Array.isArray(data.trialSpawners)) this.trialSpawners.importState(data.trialSpawners);
    if (typeof data.dayTime === 'number') this.sky.dayTime = data.dayTime;
    if (data.weather) this.sky.weather = data.weather;

    // Remesh spawn region after importing deltas
    const pcx = chunkCoord(this.player.pos.x);
    const pcz = chunkCoord(this.player.pos.z);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        this.world.ensureChunk(pcx + dx, pcz + dz);
      }
    }
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        this._remeshChunk(pcx + dx, pcz + dz);
      }
    }

    this.running = true;
    this.ui.showHUD();
    this.ui.addChat(`Resumed "${data.name}".`, 'sys');
  }

  _resetSceneForWorld(seed, worldType, mode) {
    this._clearChunkMeshes();
    this._dimEpoch++;
    this._inFlightMeshes.clear();
    this._syncCameraFar();
    this.mobs.clearAll();
    this.projectiles.clearAll();
    this.vehicles.clearAll();
    this.boss.clear();
    this.wither.clear();
    this.warden?.clear();
    this.beaconBeams.clear();
    this.trialSpawners?.clear();
    this.creakingHearts?.clear();
    this.raid?.stop();
    this.advancements?.importState([]);
    this.ui?.resetAdvancementToast?.();
    this._advCheckAccum = 0;
    while (this.drops.drops.length > 0) {
      const d = this.drops.drops.pop();
      this.scene.remove(d.mesh);
    }

    this.dimensions = new DimensionManager({ seed, worldType, createNoise2D, createNoise3D });
    this.world = this.dimensions.activeWorld;
    this._syncWorldWorkers();
    this.mobs.world = this.world;
    this.drops.world = this.world;
    this.projectiles.world = this.world;
    this.vehicles.world = this.world;
    this.boss.world = this.world;
    this.wither.world = this.world;
    if (this.warden) this.warden.world = this.world;
    this.sky.setDimension(DIMENSION.OVERWORLD);
    this.distantHorizons.dispose();
    this.worldMap.setWorld(this.worldMeta?.id || `${seed}-${worldType}`);
    this._bindWorldNetHooks();
    this.remotePlayers.clearAll();

    this.player = this._createDefaultPlayer(mode);
    const sp = this.world.findSpawnPoint();
    this.spawnPoint = sp;
    this.player.pos.x = sp.x;
    this.player.pos.y = sp.y;
    this.player.pos.z = sp.z;

    // Pre-generate & mesh center 3x3 chunks so frame 1 is immediately grounded & scenic
    const pcx = chunkCoord(sp.x);
    const pcz = chunkCoord(sp.z);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        this.world.ensureChunk(pcx + dx, pcz + dz);
      }
    }
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        this._remeshChunk(pcx + dx, pcz + dz);
      }
    }
    // Snap feet cleanly onto surface
    const exactY = this.world.getSurfaceY(Math.floor(sp.x), Math.floor(sp.z));
    this.player.pos.y = exactY + 0.05;
    this.spawnPoint.y = exactY + 1;
    this.sky.dayTime = 4600;
    this.sky.weather = 'clear';

    // Spawn 2 friendly nearby animals for immediate living-world feel (host/singleplayer only)
    if (!this.mobs.remoteMode) {
      this.mobs.spawnMob('sheep', sp.x + 5, this.world.getSurfaceY(Math.floor(sp.x + 5), Math.floor(sp.z - 6)), sp.z - 6);
      this.mobs.spawnMob('pig', sp.x - 6, this.world.getSurfaceY(Math.floor(sp.x - 6), Math.floor(sp.z - 7)), sp.z - 7);
    }
  }

  async saveCurrentWorld() {
    if (!this.worldMeta?.id) return;
    await saveWorld({
      id: this.worldMeta.id,
      name: this.worldMeta.name,
      seed: this.worldMeta.seed,
      mode: this.player.mode,
      worldType: this.worldMeta.worldType,
      keepInventory: this.worldMeta.keepInventory !== false,
      player: {
        pos: { ...this.player.pos },
        yaw: this.player.yaw,
        pitch: this.player.pitch,
        mode: this.player.mode,
        health: this.player.health,
        hunger: this.player.hunger,
        air: this.player.air,
        xp: this.player.xp,
        level: this.player.level,
      },
      inventory: this.inventory.serialize(),
      dayTime: this.sky.dayTime,
      weather: this.sky.weather,
      spawnPoint: { ...this.spawnPoint },
      advancements: this.advancements ? this.advancements.exportState() : [],
      trialSpawners: this.trialSpawners ? this.trialSpawners.exportState() : [],
      worldData: this.dimensions.exportAll(),
    });
  }

  _checkPassiveAdvancements() {
    if (!this.advancements || !this.running) return;
    const inv = this.inventory;
    const has = (id) => inv.countItem(id) > 0;
    // Story progression
    if (has(BLOCK.OAK_LOG) || has(BLOCK.CRAFTING_TABLE) || has(BLOCK.OAK_PLANKS)) this.advancements.trigger('story_root');
    if (has(BLOCK.COBBLESTONE) || has(BLOCK.STONE)) this.advancements.trigger('story_mine_stone');
    if (has(ITEM.STONE_PICKAXE) || has(ITEM.IRON_PICKAXE) || has(ITEM.DIAMOND_PICKAXE)) this.advancements.trigger('story_upgrade_tools');
    if (has(ITEM.IRON_INGOT)) this.advancements.trigger('story_smelt_iron');
    if (
      has(ITEM.IRON_HELMET) || has(ITEM.IRON_CHESTPLATE) || has(ITEM.IRON_LEGGINGS) || has(ITEM.IRON_BOOTS) ||
      inv.armor?.helmet?.id === ITEM.IRON_HELMET || inv.armor?.chestplate?.id === ITEM.IRON_CHESTPLATE
    ) this.advancements.trigger('story_obtain_armor');
    if (has(ITEM.LAVA_BUCKET)) this.advancements.trigger('story_lava_bucket');
    if (has(ITEM.IRON_PICKAXE)) this.advancements.trigger('story_iron_tools');
    if (has(BLOCK.OBSIDIAN)) this.advancements.trigger('story_form_obsidian');
    if (has(ITEM.DIAMOND)) this.advancements.trigger('story_mine_diamond');
    // Nether & End progression
    if (has(ITEM.BLAZE_ROD)) this.advancements.trigger('nether_obtain_blaze_rod');
    if (
      has(ITEM.NETHERITE_HELMET) || has(ITEM.NETHERITE_CHESTPLATE) || has(ITEM.NETHERITE_LEGGINGS) || has(ITEM.NETHERITE_BOOTS) ||
      inv.armor?.chestplate?.id === ITEM.NETHERITE_CHESTPLATE
    ) this.advancements.trigger('nether_netherite_armor');
    if (has(BLOCK.DRAGON_EGG)) this.advancements.trigger('end_dragon_egg');
    if (has(ITEM.ELYTRA) || this.player.gliding) this.advancements.trigger('end_elytra');
    if (has(BLOCK.SHULKER_BOX)) this.advancements.trigger('end_shulker_box');
    // Dimension & Biome exploration
    const dim = this.world.dimension;
    const px = Math.floor(this.player.pos.x);
    const py = Math.floor(this.player.pos.y);
    const pz = Math.floor(this.player.pos.z);
    if (dim === DIMENSION.NETHER) {
      this.advancements.trigger('story_enter_nether');
      this.advancements.trigger('nether_root');
      if (this.world.getBlock(px, py - 1, pz) === BLOCK.NETHER_BRICKS) this.advancements.trigger('nether_find_fortress');
      if (this.world.getBlock(px, py - 1, pz) === BLOCK.GILDED_BLACKSTONE || this.world.getBlock(px, py - 1, pz) === BLOCK.POLISHED_BLACKSTONE_BRICKS) {
        this.advancements.trigger('nether_find_bastion');
      }
    } else if (dim === DIMENSION.END) {
      this.advancements.trigger('story_enter_end');
      this.advancements.trigger('end_root');
      if (Math.hypot(px, pz) > 120) this.advancements.trigger('end_find_city');
    } else {
      const below = this.world.getBlock(px, py - 1, pz);
      if (below === BLOCK.SCULK || below === BLOCK.SCULK_SENSOR || below === BLOCK.REINFORCED_DEEPSLATE) {
        this.advancements.trigger('adv_deep_dark');
      }
    }
    if (this.world.dragonDefeated) this.advancements.trigger('end_kill_dragon');
  }

  returnToTitle() {
    this.running = false;
    this.mobs.remoteMode = false;
    this.drops.remoteMode = false;
    this.remotePlayers.clearAll();
    this.ui?.setPlayerListVisible(false);
    this._setupTitleBackdrop();
  }

  setGameMode(mode) {
    this.player.mode = mode;
    this.worldMeta.mode = mode;
    if (mode === 'survival') this.player.flying = false;
    else {
      this.player.health = 20;
      this.player.hunger = 20;
      this.player.air = 10;
    }
  }

  awardXP(amount) {
    this.player.xp += amount;
    const newLvl = Math.floor(this.player.xp / 20);
    if (newLvl > this.player.level) {
      this.player.level = newLvl;
      this.sound.playLevelUp();
    }
  }

  damagePlayer(rawDmg, attackerName = null) {
    if (this.player.mode !== 'survival' || this.player.health <= 0) return;
    if (this.player.blocking) {
      this.sound.playShieldBlock();
      this._damageBlockingShield();
      return;
    }
    const defense = this.inventory.getArmorDefense();
    const protLvl = this.inventory.getArmorEnchantLevel('protection');
    const tough = this.inventory.getArmorToughness();
    const resMult = this.player.effects?.resistance > 0
      ? Math.max(0.2, 1 - 0.2 * (this.player.effectLevels?.resistance || 1))
      : 1.0;
    let mitigated = Math.max(1, Math.round(rawDmg * resMult * (1 - Math.min(0.84, defense * 0.032 + protLvl * 0.03 + tough * 0.008))));
    if ((this.player.absorption || 0) > 0) {
      const absorbed = Math.min(this.player.absorption, mitigated);
      this.player.absorption -= absorbed;
      mitigated -= absorbed;
    }
    this.player.health = Math.max(0, this.player.health - mitigated);
    this.player.damageFlash = 0.5;
    this.camPolish.damageTilt = (Math.random() < 0.5 ? -1 : 1) * 0.095;
    if (defense > 0) this.inventory.damageArmor(1);
    this.sound.playHurt();

    if (this.player.health <= 0) {
      // Totem of Undying saves the player from death when held in main hand or offhand!
      const mainSel = this.inventory.getSelected();
      const oh = this.inventory.getOffhand();
      if (mainSel?.id === ITEM.TOTEM_OF_UNDYING || oh?.id === ITEM.TOTEM_OF_UNDYING) {
        if (oh?.id === ITEM.TOTEM_OF_UNDYING) this.inventory.consumeOffhand(1);
        else this.inventory.consumeSelected(1);
        this.player.health = 2;
        this.player.absorption = 8;
        this.player.effects = {};
        this.player.effectLevels = {};
        this.applyEffect('regen', 45, 2);
        this.applyEffect('fire_res', 40, 1);
        this.applyEffect('absorption', 10, 2);
        this.particles.emit('sparkle', this.player.pos.x, this.player.pos.y + 1.1, this.player.pos.z, 24);
        this.particles.emit('crit', this.player.pos.x, this.player.pos.y + 1.1, this.player.pos.z, 16);
        this.sound.playLevelUp();
        this.ui.lastHotbarHash = '';
        this.ui.lastOffhandHash = '';
        this.ui.addChat('Totem of Undying saved your life!', 'sys');
        return;
      }
      if (this.mp.isActive()) {
        if (attackerName) this.mp.sendChat(`${this.mp.playerName} was slain by ${attackerName}`);
        else this.mp.sendDeath();
      }
      this.lastDeathPos = { x: Math.round(this.player.pos.x), y: Math.round(this.player.pos.y), z: Math.round(this.player.pos.z), dim: this.world.dimension };
      const keepInv = this.worldMeta?.keepInventory ?? (this.settings.keepInventory !== false);
      if (keepInv) {
        this.ui.addChat(t('chat_keep_inv_saved'), 'sys');
      } else if (this.player.mode === 'survival') {
        for (let i = 0; i < this.inventory.slots.length; i++) {
          const st = this.inventory.slots[i];
          if (st) {
            this.drops.spawn(st.id, st.count, this.player.pos.x + (Math.random() - 0.5) * 1.4, this.player.pos.y + 0.6, this.player.pos.z + (Math.random() - 0.5) * 1.4, null, false, st);
            this.inventory.slots[i] = null;
          }
        }
        this.ui.lastHotbarHash = '';
      }
      this.ui.openModal('death');
    }
  }

  respawnPlayer() {
    this.player.health = 20;
    this.player.hunger = 20;
    this.player.air = 10;
    this.player.vel = { x: 0, y: 0, z: 0 };
    this.player.pos = { ...this.spawnPoint };
    this.player.fallStartY = null;
  }

  triggerExplosion(x, y, z, radius = 3.2) {
    if (this.mp.isClient()) {
      this.mp.sendIgniteTNT(Math.floor(x), Math.floor(y), Math.floor(z), radius);
      return;
    }
    this.sound.playExplosion();
    this.particles.burst(x, y, z, 0xffaa33, 24, 6.5);
    this.particles.burst(x, y, z, 0x666666, 18, 5.0);
    if (this.mp.isHost()) {
      this.mp.broadcast({ t: 'explode', x, y, z, r: radius }, true);
    }
    const { drops } = this.world.explode(x, y, z, radius);
    for (const d of drops) this.drops.spawn(d.id, d.count, d.x, d.y, d.z);
    const dist = Math.hypot(this.player.pos.x - x, this.player.pos.y + 0.9 - y, this.player.pos.z - z);
    if (dist < radius * 1.9) {
      const falloff = 1 - dist / (radius * 1.9);
      this.damagePlayer(Math.ceil(falloff * 14));
      this.player.vel.y = Math.max(this.player.vel.y, falloff * 7);
    }
  }

  _lookDir() {
    const cosP = Math.cos(this.player.pitch);
    return {
      x: -Math.sin(this.player.yaw) * cosP,
      y: Math.sin(this.player.pitch),
      z: -Math.cos(this.player.yaw) * cosP,
    };
  }

  _isSpyglassZoom() {
    const sel = this.inventory.getSelected();
    return Boolean(sel?.id === ITEM.SPYGLASS && this.controls.getInput().use && !this.ui.activeModal);
  }

  resolveWorldEditBlock(token) {
    return resolveBlockName(token);
  }

  _handleUseV10(sel, tx, ty, tz, blockId) {
    // 1. Fishing Rod cast / reel
    if (sel?.id === ITEM.FISHING_ROD) {
      if (this.fishing.active) {
        const res = this.fishing.reel(sel.enchants?.luck || 0);
        if (res.caught && res.item) {
          this.inventory.addItem(res.item.id, res.item.count, null, res.item.enchants || null, res.item.customName || null);
          this.addXP(res.xp || 3);
          this.sound.playPickup();
          this.advancements.trigger('husb_fish');
          this.ui.addChat(`Caught ${getDef(res.item.id)?.name || 'Fish'}!`, 'sys');
        } else {
          this.ui.addChat('Reeled in fishing line.', 'sys');
        }
      } else {
        const c = this.fishing.cast({ x: this.player.pos.x, y: this.player.pos.y + PLAYER_EYE_HEIGHT, z: this.player.pos.z }, this._lookDir(), this.world);
        this.sound.playBow();
        this.ui.addChat(c.inWater ? 'Fishing bobber landed in water — wait for a bite!' : 'Cast line into water to fish.', 'sys');
      }
      return true;
    }
    if (blockId == null) return false;
    // 2. Respawn Anchor (charge with Glowstone / set Nether spawn / explode in Overworld)
    if (blockId === BLOCK.RESPAWN_ANCHOR) {
      const r = interactRespawnAnchor(this.world, tx, ty, tz, sel?.id || 0);
      if (r.action === 'charged') {
        if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
        this.sound.playPlace('stone');
        if (r.charges >= 4) this.advancements.trigger('nether_charge_anchor');
        this.ui.addChat(`Respawn Anchor charged (${r.charges}/4).`, 'sys');
        return true;
      }
      if (r.action === 'set_spawn') {
        this.spawnPoint = { x: r.spawn.x, y: r.spawn.y, z: r.spawn.z };
        this.sound.playLevelUp();
        this.ui.addChat('Nether respawn point set!', 'sys');
        return true;
      }
      if (r.action === 'exploded') {
        this.sound.playExplosion();
        this.particles.burst(tx + 0.5, ty + 0.5, tz + 0.5, 0xffaa22, 26, 6.5);
        this.damagePlayer(14);
        this.ui.addChat('Respawn Anchor detonated outside The Nether!', 'err');
        return true;
      }
    }
    // 3. Note Block tuning & playback
    if (blockId === BLOCK.NOTE_BLOCK) {
      const n = tuneNoteBlock(this.world, tx, ty, tz);
      this.sound.playNoteBlock?.(n.instrument, n.freq, tx + 0.5, ty + 0.5, tz + 0.5);
      this.particles.emit('enchant', tx + 0.5, ty + 1.1, tz + 0.5, 4);
      return true;
    }
    // 4. Jukebox discs
    if (blockId === BLOCK.JUKEBOX) {
      const r = this.interactive.interactJukebox(tx, ty, tz, sel?.id || 0);
      if (r.action === 'playing') {
        if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
        this.sound.playMusicDisc?.(r.disc, tx + 0.5, ty + 0.5, tz + 0.5);
        this.advancements.trigger('husb_jukebox');
        this.ui.addChat(`Now playing: ${r.disc.title}`, 'sys');
        return true;
      }
      if (r.action === 'ejected') {
        this.sound.stopMusicDisc?.();
        this.drops.spawn(r.discId, 1, tx + 0.5, ty + 1.1, tz + 0.5);
        this.ui.addChat('Ejected music disc.', 'sys');
        return true;
      }
    }
    // 5. Campfire cooking
    if ((blockId === BLOCK.CAMPFIRE || blockId === BLOCK.SOUL_CAMPFIRE) && sel?.id) {
      if (this.interactive.addCampfireItem(tx, ty, tz, sel.id)) {
        if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
        this.sound.playPlace('wood');
        this.ui.addChat('Placed raw food on Campfire (15s to cook).', 'sys');
        return true;
      }
    }
    // 6. Item Frame
    if (blockId === BLOCK.ITEM_FRAME) {
      const r = this.interactive.interactItemFrame(tx, ty, tz, sel);
      if (r.action === 'placed' && this.player.mode === 'survival') this.inventory.consumeSelected(1);
      if (r.action !== 'none') {
        this.sound.playClick();
        this.ui.addChat(`Item Frame: ${r.action} (Comparator signal ${r.signal})`, 'sys');
        return true;
      }
    }
    // 7. Conduit check
    if (blockId === BLOCK.CONDUIT) {
      const c = evaluateConduitFrame(this.world, tx, ty, tz);
      if (c.active) {
        this.applyEffect('conduit_power', 30, 1);
        this.applyEffect('water_breathing', 30, 1);
        this.applyEffect('night_vision', 30, 1);
        this.advancements.trigger('adv_conduit');
        this.ui.addChat(`Conduit ACTIVE! Frame ${c.frameCount} blocks, range ${c.range}m.`, 'sys');
      } else {
        this.ui.addChat(`Conduit needs water + >=16 Prismarine ring blocks (current: ${c.frameCount}).`, 'sys');
      }
      return true;
    }
    // 8. Sign edit
    if (blockId === BLOCK.SIGN_OAK) {
      if (sel?.id === ITEM.GLOW_INK_SAC) {
        this.interactive.glowSign(tx, ty, tz);
        if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
        this.ui.addChat('Applied Glow Ink to Sign!', 'sys');
      } else {
        const txt = typeof prompt === 'function' ? prompt('Sign text (use | for new lines):', 'Minecraft Neon 1.0') : null;
        if (txt != null) {
          this.interactive.setSignText(tx, ty, tz, txt.split('|'));
          this.ui.addChat('Updated Sign text.', 'sys');
        }
      }
      return true;
    }
    return false;
  }

  _handlePickBlock() {
    if (!this.targetHit.hit) return;
    const bid = this.targetHit.blockId;
    if (this.player.mode === 'creative') {
      this.inventory.slots[this.inventory.selectedSlot] = { id: bid, count: 64 };
      this.ui.lastHotbarHash = '';
      this.ui.showItemToast(getLocalizedItemName(bid, getDef(bid)?.name || ''));
      this.sound.playClick();
      return;
    }
    const existing = this.inventory.slots.findIndex((s) => s && s.id === bid);
    if (existing !== -1) {
      if (existing < 9) {
        this.inventory.setSelectedSlot(existing);
      } else {
        const tmp = this.inventory.slots[this.inventory.selectedSlot];
        this.inventory.slots[this.inventory.selectedSlot] = this.inventory.slots[existing];
        this.inventory.slots[existing] = tmp;
      }
      this.ui.lastHotbarHash = '';
      this.ui.showItemToast(getDef(bid)?.name || '');
      this.sound.playClick();
    }
  }

  _tryAttackMob() {
    if (this.attackCooldown > 0) return false;
    this.mp.sendSwing();
    const origin = new THREE.Vector3(this.player.pos.x, this.player.pos.y + PLAYER_EYE_HEIGHT, this.player.pos.z);
    const d = this._lookDir();
    const dir = new THREE.Vector3(d.x, d.y, d.z);
    const sel = this.inventory.getSelected();
    let dmg = getAttackDamage(sel);
    if (this.player.effects?.strength > 0) dmg += 3;

    // Deflect Ghast fireball on left-click punch!
    if (this.projectiles.deflectNear(origin, dir, 3.8)) {
      this.attackCooldown = 0.25;
      return true;
    }

    // Break riding/nearby Boat or Minecart on left-click
    const hitVeh = this.vehicles.raycastHit(origin, dir, 4.0);
    if (hitVeh && this.player.riding !== hitVeh) {
      this.vehicles.remove(hitVeh, true);
      this.sound.playBreak('wood');
      this.attackCooldown = 0.25;
      return true;
    }

    // Hit End Crystals, Ender Dragon, Wither, or Warden
    if (this.boss.raycastHit(origin, dir, 5.5) || this.wither.raycastHit(origin, dir, 5.5) || this.warden.raycastHit(origin, dir, 5.5)) {
      if (this.player.mode === 'survival') this.inventory.damageSelectedTool(1);
      this.attackCooldown = 0.28;
      return true;
    }

    // Falling critical hit (1.5x damage + golden crit sparkles!)
    let isCrit = false;
    if (!this.player.onGround && !this.player.inWater && this.player.vel.y < -0.5) {
      dmg = Math.round(dmg * 1.5);
      isCrit = true;
    }

    // Mace smash bonus damage + shockwave when falling!
    let maceSmash = false;
    if (sel?.id === ITEM.MACE && !this.player.onGround && this.player.vel.y < -1.8 && this.player.fallStartY != null) {
      const fallDist = Math.max(0, this.player.fallStartY - this.player.pos.y);
      if (fallDist > 1.5) {
        dmg += Math.floor(fallDist * 2.5);
        this.player.fallStartY = this.player.pos.y;
        this.player.vel.y = 4.6;
        maceSmash = true;
      }
    }

    // 1. Check PvP player hit first if multiplayer PvP enabled
    if (this.mp.isActive() && this.mp.roomMeta?.pvp) {
      const rp = this.remotePlayers.raycastHitPlayer(origin, dir, 4.2);
      if (rp) {
        this.remotePlayers.flashHurt(rp.peerId);
        this.particles.burst(rp.pos.x, rp.pos.y + 1.1, rp.pos.z, 0xe02828, 8, 3.2);
        this.sound.playAttack();
        this.mp.sendPvpHit(rp.peerId, dmg, dir.x, dir.y, dir.z);
        if (this.player.mode === 'survival') this.inventory.damageSelectedTool(1);
        this.attackCooldown = 0.30;
        return true;
      }
    }

    // 2. Check mob hit
    const mob = this.mobs.raycastHitMob(origin, dir, 4.2);
    if (mob) {
      if (sel?.id === ITEM.TRIDENT) dmg = getTridentDamage(sel.enchants, AQUATIC_MOBS.has(mob.type), false);
      if (isCrit) {
        this.particles.emit('crit', mob.pos.x, mob.pos.y + mob.spec.height, mob.pos.z, 12);
        this.sound.playCrit();
      }
      if (sel?.enchants?.fire_aspect > 0) mob.fireTimer = 3.5 * sel.enchants.fire_aspect;
      const kb = 1 + (sel?.enchants?.knockback || 0) * 0.7;
      if (maceSmash) {
        this.advancements?.trigger('adv_mace');
        this.sound.playAnvil();
        this.particles.burst(mob.pos.x, mob.pos.y + 0.5, mob.pos.z, 0x56f2ee, 18, 5.5);
        this.ui.addChat(`Mace Smash! ${dmg} dmg`, 'sys');
      }
      if (this.mp.isClient()) {
        mob.hitFlash = 0.25;
        this.sound.playAttack();
        this.mp.sendMobHit(mob.id, dmg, dir.x * kb, dir.y, dir.z * kb);
      } else {
        this.mobs.damageMob(mob, dmg, dir.clone().multiplyScalar(kb), sel?.enchants?.looting || 0);
      }
      this.particles.burst(mob.pos.x, mob.pos.y + mob.spec.height * 0.6, mob.pos.z, 0xcc2222, 6, 3.0);
      if (this.player.mode === 'survival') this.inventory.damageSelectedTool(1);
      this.attackCooldown = 0.28;
      return true;
    }
    return false;
  }

  _handleUse() {
    this.useCooldown = 0.22;
    const sel = this.inventory.getSelected();
    const selDef = sel ? getDef(sel.id) : null;

    // 0. Continuous hold items (Spyglass, Bow, Trident, Shield, Drinkable/Food) handled in _loop
    if (sel?.id === ITEM.SPYGLASS || sel?.id === ITEM.BOW || sel?.id === ITEM.TRIDENT || sel?.id === ITEM.SHIELD) return;

    // Buried Treasure Map, Recovery Compass & interactive blocks/items
    if (sel?.id === ITEM.FISHING_ROD && this._handleUseV10(sel, 0, 0, 0, null)) return;
    if (this.targetHit?.hit && this._handleUseV10(sel, this.targetHit.x, this.targetHit.y, this.targetHit.z, this.targetHit.blockId)) return;
    if (sel?.id === ITEM.TREASURE_MAP) {
      const coords = getBuriedTreasureCoords(this.world.seed, this.player.pos.x, this.player.pos.z);
      const placed = ensureBuriedTreasureChest(this.world, coords.x, coords.z);
      this.worldMap.addWaypoint('Treasure', placed.x, placed.z, '#ff5050');
      this.ui.addChat(`Buried Treasure marked at (${placed.x}, ${placed.y}, ${placed.z})! Check your map (M).`, 'sys');
      this.sound.playLevelUp();
      return;
    }
    if (sel?.id === ITEM.RECOVERY_COMPASS) {
      if (this.lastDeathPos) {
        this.ui.addChat(`Last death location: (${this.lastDeathPos.x}, ${this.lastDeathPos.y}, ${this.lastDeathPos.z}) [${this.lastDeathPos.dim}]`, 'sys');
      } else {
        this.ui.addChat('No recent death recorded in this session.', 'sys');
      }
      return;
    }

    // 0.1 Firework Rocket (Elytra boost OR decorative sky launch!)
    const oh = this.inventory.getOffhand();
    if (sel?.id === ITEM.FIREWORK_ROCKET || (!sel && oh?.id === ITEM.FIREWORK_ROCKET)) {
      const fromOff = sel?.id !== ITEM.FIREWORK_ROCKET;
      if (this.player.gliding) {
        this.player.fireworkBoostTimer = 2.0;
        this.particles.emit('sparkle', this.player.pos.x, this.player.pos.y + 0.6, this.player.pos.z, 14);
        this.sound.playIgnite();
      } else {
        const o = new THREE.Vector3(this.player.pos.x, this.player.pos.y + 1.4, this.player.pos.z);
        const l = this._lookDir();
        this.projectiles.spawnFirework(o, new THREE.Vector3(l.x, Math.max(0.4, l.y), l.z));
        this.sound.playIgnite();
      }
      if (this.player.mode === 'survival') {
        if (fromOff) this.inventory.consumeOffhand(1);
        else this.inventory.consumeSelected(1);
      }
      this.useCooldown = 0.45;
      return;
    }

    const origin = new THREE.Vector3(this.player.pos.x, this.player.pos.y + PLAYER_EYE_HEIGHT, this.player.pos.z);
    const look = this._lookDir();
    const lookVec = new THREE.Vector3(look.x, look.y, look.z);

    // 0.3. Mount Boat or Minecart
    const hitVeh = this.vehicles.raycastHit(origin, lookVec, 4.0);
    if (hitVeh && !this.player.riding) {
      this.player.riding = hitVeh;
      this.ui.addChat(`Mounted ${hitVeh.kind}. Press Sneak to dismount.`, 'sys');
      return;
    }

    // 0.5. Mob interaction: mount Horse, milk Cow, breed animals, tame/sit Wolf, trade with Villager
    const hitMob = this.mobs.raycastHitMob(origin, lookVec, 4.0);
    if (hitMob) {
      if (hitMob.type === 'horse' && !this.player.riding) {
        if (sel?.id === ITEM.SADDLE && !hitMob.saddled) {
          hitMob.tamed = true;
          hitMob.saddled = true;
          if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
          this.player.riding = hitMob;
          hitMob.ridden = true;
          this.sound.playLevelUp();
          this.particles.emit('sparkle', hitMob.pos.x, hitMob.pos.y + 1.4, hitMob.pos.z, 12);
          this.advancements?.trigger('husb_tame');
          this.ui?.addChat('Horse tamed, saddled & mounted! Move with WASD, Jump with Space, Sneak to dismount.', 'sys');
          this.useCooldown = 0.4;
          return;
        }
        if (hitMob.saddled) {
          this.player.riding = hitMob;
          hitMob.ridden = true;
          this.ui?.addChat('Mounted Horse! Press Sneak to dismount.', 'sys');
          this.useCooldown = 0.35;
          return;
        }
      }
      if (hitMob.type === 'piglin' && sel?.id === ITEM.GOLD_INGOT) {
        if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
        hitMob.admireTimer = 2.2;
        hitMob.angry = false;
        this.particles.emit('sparkle', hitMob.pos.x, hitMob.pos.y + 1.4, hitMob.pos.z, 10);
        this.sound.playBarter();
        this.ui.addChat('Piglin is admiring your Gold Ingot...', 'sys');
        return;
      }
      if (hitMob.type === 'sheep' && sel?.id === ITEM.SHEARS && !hitMob.sheared) {
        hitMob.sheared = true;
        this.drops.spawn(BLOCK.WOOL_WHITE, 1 + Math.floor(Math.random() * 3), hitMob.pos.x, hitMob.pos.y + 0.8, hitMob.pos.z);
        this.sound.playClick();
        this.advancements.trigger('husb_shear');
        this.ui.addChat('Sheared sheep for wool!', 'sys');
        return;
      }
      if (hitMob.type === 'wolf' && hitMob.tamed && sel?.id === ITEM.WOLF_ARMOR && !hitMob.armored) {
        hitMob.armored = true;
        if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
        this.sound.playPlace('stone');
        this.ui.addChat('Equipped Wolf Armor on your Wolf!', 'sys');
        return;
      }
      if (hitMob.type === 'cat' && !hitMob.tamed && (sel?.id === ITEM.RAW_COD || sel?.id === ITEM.RAW_SALMON)) {
        if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
        hitMob.tamed = true;
        this.particles.emit('heart', hitMob.pos.x, hitMob.pos.y + 0.7, hitMob.pos.z, 8);
        this.sound.playLevelUp();
        this.advancements.trigger('husb_tame');
        this.ui.addChat('Cat tamed! Creepers will now flee from you.', 'sys');
        return;
      }
      if (hitMob.type === 'strider' && (sel?.id === ITEM.SADDLE || hitMob.saddled)) {
        if (!hitMob.saddled && sel?.id === ITEM.SADDLE) {
          hitMob.saddled = true;
          if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
        }
        this.player.riding = hitMob;
        hitMob.ridden = true;
        this.advancements.trigger('nether_ride_strider');
        this.ui.addChat('Mounted Strider! Steer across lava with Warped Fungus on a Stick.', 'sys');
        return;
      }
      if (hitMob.type === 'cow' && sel?.id === ITEM.BUCKET) {
        if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
        this.inventory.addItem(ITEM.MILK_BUCKET, 1);
        this.sound.playSplash();
        this.advancements.trigger('husb_milk');
        return;
      }
      if (sel && this.mobs.feedMobForBreeding(hitMob, sel.id)) {
        if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
        this.sound.playEat();
        this.advancements.trigger('husb_breed');
        return;
      }
      if (hitMob.spec.trader) {
        initVillagerProfile(hitMob, this.world);
        this.activeTradeVillager = hitMob;
        this.ui.openModal('trade', hitMob);
        return;
      }
      if (hitMob.type === 'allay' && sel) {
        this.particles.emit('sparkle', hitMob.pos.x, hitMob.pos.y + 0.6, hitMob.pos.z, 10);
        this.sound.playPickup();
        this.advancements?.trigger('husb_allay');
        this.ui?.addChat(`Allay is now collecting ${getDef(sel.id)?.name || 'items'} for you!`, 'sys');
        return;
      }
      if (hitMob.spec.tameable) {
        if (!hitMob.tamed && sel?.id === ITEM.BONE) {
          if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
          hitMob.tamed = true;
          this.particles.emit('heart', hitMob.pos.x, hitMob.pos.y + 0.9, hitMob.pos.z, 8);
          this.sound.playLevelUp();
          this.advancements?.trigger('husb_tame');
          this.ui.addChat('Wolf tamed! Right-click to toggle Sit/Follow.', 'sys');
          return;
        }
        if (hitMob.tamed) {
          hitMob.sitting = !hitMob.sitting;
          this.ui.addChat(hitMob.sitting ? 'Wolf is now sitting.' : 'Wolf is following you.', 'sys');
          return;
        }
      }
    }

    // 0.8. Projectiles: Ender Pearl, Snowball, Egg, Eye of Ender
    if (sel?.id === ITEM.ENDER_PEARL) {
      this.projectiles.spawnEnderPearl(origin.clone().addScaledVector(lookVec, 0.7), lookVec, 'player');
      this.sound.playBow();
      if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
      this.useCooldown = 0.45;
      return;
    }
    if (sel?.id === ITEM.SNOWBALL || sel?.id === ITEM.EGG) {
      this.projectiles.spawnSnowball(origin.clone().addScaledVector(lookVec, 0.6), lookVec, sel.id === ITEM.EGG ? 'egg' : 'snowball');
      this.sound.playBow();
      if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
      this.useCooldown = 0.25;
      return;
    }
    if (sel?.id === ITEM.WIND_CHARGE) {
      this.projectiles.spawnWindCharge(origin.clone().addScaledVector(lookVec, 0.7), lookVec, 'player');
      this.sound.playBow();
      this.advancements?.trigger('adv_wind_charge');
      if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
      this.useCooldown = 0.35;
      return;
    }
    if (sel?.id === ITEM.CROSSBOW) {
      const useSpectral = this.inventory.countItem(ITEM.SPECTRAL_ARROW) > 0;
      const hasArrows = useSpectral || this.inventory.countItem(ITEM.ARROW) > 0 || this.player.mode === 'creative';
      if (hasArrows) {
        if (this.player.mode === 'survival') {
          this.inventory.removeItem(useSpectral ? ITEM.SPECTRAL_ARROW : ITEM.ARROW, 1);
        }
        this.projectiles.spawnArrow(origin.clone().addScaledVector(lookVec, 0.7), lookVec, 36, {
          owner: 'player', dmg: useSpectral ? 11 : 9, spectral: useSpectral, crit: true,
        });
        this.sound.playBow();
        this.useCooldown = 0.55;
        return;
      }
    }
    if (sel?.id === ITEM.SADDLE && !this.player.riding) {
      for (const m of this.mobs.mobs) {
        if (m.type === 'horse' && Math.hypot(m.pos.x - this.player.pos.x, m.pos.z - this.player.pos.z) < 4.5) {
          m.tamed = true;
          m.saddled = true;
          if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
          this.player.riding = m;
          m.ridden = true;
          this.sound.playLevelUp();
          this.particles.emit('sparkle', m.pos.x, m.pos.y + 1.4, m.pos.z, 12);
          this.ui?.addChat('Horse tamed, saddled & mounted! Move with WASD, Jump with Space, Sneak to dismount.', 'sys');
          this.useCooldown = 0.4;
          return;
        }
      }
    }
    if (sel?.id === ITEM.EYE_OF_ENDER) {
      if (this.targetHit.hit && this.targetHit.blockId === BLOCK.END_PORTAL_FRAME) {
        const { x, y, z } = this.targetHit;
        this.world.setBlockWithMeta(x, y, z, BLOCK.END_PORTAL_FRAME_EYE, 0, true);
        if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
        this.sound.playEnchant();
        if (checkAndActivateEndPortal(this.world, x, y, z)) {
          this.sound.playPortal();
          this.ui.addChat('THE END PORTAL IS OPEN!', 'sys');
        }
        return;
      }
      this.projectiles.spawnEyeOfEnder(origin.clone().addScaledVector(lookVec, 0.8), this.world.strongholdPos);
      this.sound.playPortal();
      this.advancements?.trigger('story_follow_ender_eye');
      if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
      this.useCooldown = 0.5;
      return;
    }

    // 1. Eating food / Drinking potions or Milk Bucket
    if (sel && selDef?.drinkable) {
      if (selDef.clearsEffects) {
        this.player.effects = {};
        this.player.effectLevels = {};
        this.player.absorption = 0;
        if (this.player.mode === 'survival') { this.inventory.consumeSelected(1); this.inventory.addItem(ITEM.BUCKET, 1); }
      } else {
        if (selDef.heal) this.player.health = Math.min(20, this.player.health + selDef.heal);
        if (selDef.effect) this.applyEffect(selDef.effect.id, selDef.effect.duration);
        if (this.player.mode === 'survival') { this.inventory.consumeSelected(1); this.inventory.addItem(ITEM.GLASS_BOTTLE, 1); }
      }
      this.particles.emit('sparkle', this.player.pos.x, this.player.pos.y + 1.2, this.player.pos.z, 8);
      this.sound.playEat();
      this.useCooldown = 0.5;
      return;
    }
    if (sel) {
      const food = getFoodInfo(sel.id);
      if (food && (this.player.hunger < 20 || food.heal || this.player.mode === 'creative')) {
        if (this.player.mode === 'survival') {
          this.inventory.consumeSelected(1);
          this.player.hunger = Math.min(20, this.player.hunger + food.food);
          if (sel.id === ITEM.GOLDEN_APPLE) {
            this.player.health = Math.min(20, this.player.health + 6);
            this.applyEffect('regen', 10);
            this.applyEffect('absorption', 120);
            this.particles.burst(this.player.pos.x, this.player.pos.y + 1.2, this.player.pos.z, 0xffe052, 12, 3.2);
          }
        }
        this.sound.playEat();
        this.swingTime = 0.2;
        return;
      }
    }

    // 2. Interactive blocks (Crafting, Furnace, Chest, Enchant, Anvil, Brewing, Bed, Doors, Redstone, Portals)
    if (this.targetHit.hit) {
      const { x, y, z, nx, ny, nz, blockId } = this.targetHit;
      const px = x + nx;
      const py = y + ny;
      const pz = z + nz;

      // Spawn Eggs (24 classic mobs + Warden)
      const eggMob = sel ? getSpawnEggMobType(sel.id) : null;
      if (eggMob) {
        if (eggMob === 'warden' && this.warden) {
          this.warden.spawn(px + 0.5, py, pz + 0.5);
          this.particles.emit('smoke', px + 0.5, py + 1.0, pz + 0.5, 14);
          this.sound.playWardenHeartbeat();
        } else {
          this.mobs.spawnMob(eggMob, px + 0.5, py, pz + 0.5);
          this.particles.emit('smoke', px + 0.5, py + 0.6, pz + 0.5, 8);
          this.sound.playMobSound(eggMob, 'idle', px + 0.5, py + 0.6, pz + 0.5);
        }
        if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
        this.ui.lastHotbarHash = '';
        this.ui.addChat(t('chat_spawned_mob', { mob: getLocalizedMobName(eggMob) }), 'sys');
        this._advanceTutorial('place');
        return;
      }

      // Vehicles placement
      if (sel?.id === ITEM.OAK_BOAT) {
        this.vehicles.spawnBoat(px + 0.5, py + 0.2, pz + 0.5);
        if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
        this.sound.playPlace('wood');
        return;
      }
      if (sel?.id === ITEM.MINECART && (blockId === BLOCK.RAIL || blockId === BLOCK.POWERED_RAIL)) {
        this.vehicles.spawnMinecart(x + 0.5, y + 0.1, z + 0.5);
        if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
        this.sound.playPlace('stone');
        return;
      }

      // Hoe tilling & Wheat Seeds planting & Bone Meal
      if (selDef?.toolType === 'hoe' && (blockId === BLOCK.DIRT || blockId === BLOCK.GRASS)) {
        this.world.setBlock(x, y, z, BLOCK.FARMLAND, true);
        if (this.player.mode === 'survival') this.inventory.damageSelectedTool(1);
        this.sound.playPlace('dirt');
        return;
      }
      if (sel?.id === ITEM.WHEAT_SEEDS && (blockId === BLOCK.FARMLAND || blockId === BLOCK.FARMLAND_WET)) {
        if (this.world.getBlock(x, y + 1, z) === BLOCK.AIR) {
          this.world.setBlock(x, y + 1, z, BLOCK.WHEAT_0, true);
          if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
          this.sound.playPlace('grass');
          return;
        }
      }
      if (sel?.id === ITEM.BONE_MEAL) {
        if (blockId >= BLOCK.WHEAT_0 && blockId < BLOCK.WHEAT_3) {
          this.world.setBlock(x, y, z, Math.min(BLOCK.WHEAT_3, blockId + 1 + Math.floor(Math.random() * 2)), true);
          this.particles.emit('sparkle', x + 0.5, y + 0.4, z + 0.5, 10);
          if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
          this.sound.playPickup();
          return;
        }
        if (blockId === BLOCK.OAK_SAPLING || blockId === BLOCK.BIRCH_SAPLING || blockId === BLOCK.SPRUCE_SAPLING) {
          this.world.growSapling(x, y, z, blockId);
          this.particles.emit('sparkle', x + 0.5, y + 0.6, z + 0.5, 14);
          if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
          this.sound.playLevelUp();
          return;
        }
      }
      if (sel?.id === ITEM.GLASS_BOTTLE && this.world.getBlock(px, py, pz) === BLOCK.WATER) {
        if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
        this.inventory.addItem(ITEM.WATER_BOTTLE, 1);
        this.sound.playSplash();
        return;
      }

      // Flint & Steel: Light Nether Portal on Obsidian OR prime TNT!
      if (sel?.id === ITEM.FLINT_AND_STEEL && blockId === BLOCK.OBSIDIAN) {
        const res = validateAndLightNetherPortal(this.world, px, py, pz);
        if (res.ok) {
          this.sound.playPortal();
          this.particles.emit('portal', px + 0.5, py + 0.5, pz + 0.5, 20);
          this.ui.addChat('Nether Portal ignited!', 'sys');
          if (this.player.mode === 'survival') this.inventory.damageSelectedTool(1);
          return;
        }
      }
      if (blockId === BLOCK.TNT && sel?.id === ITEM.FLINT_AND_STEEL) {
        this.world.setBlock(x, y, z, BLOCK.AIR, true);
        this.projectiles.spawnPrimedTNT(x, y, z, 2.5, 3.6);
        if (this.player.mode === 'survival') this.inventory.damageSelectedTool(1);
        return;
      }

      // Doors & Redstone controls
      if (blockId === BLOCK.OAK_DOOR_CLOSED || blockId === BLOCK.OAK_DOOR_OPEN) {
        const nextId = blockId === BLOCK.OAK_DOOR_CLOSED ? BLOCK.OAK_DOOR_OPEN : BLOCK.OAK_DOOR_CLOSED;
        this.world.setBlock(x, y, z, nextId, true);
        if (this.mp.isClient()) this.mp.sendBlockEdit(x, y, z, nextId);
        this.sound.playDoor(nextId === BLOCK.OAK_DOOR_OPEN);
        return;
      }
      if (blockId === BLOCK.LEVER) {
        const next = (this.world.getMeta(x, y, z) ^ 1) & 1;
        this.world.setMeta(x, y, z, next, true);
        this.world.markDirty(Math.floor(x / 16), Math.floor(z / 16));
        updateRedstoneNetwork(this.world, x, y, z);
        this.sound.playLever();
        return;
      }
      if (blockId === BLOCK.STONE_BUTTON) {
        this.world.setMeta(x, y, z, 1, true);
        this.world.markDirty(Math.floor(x / 16), Math.floor(z / 16));
        updateRedstoneNetwork(this.world, x, y, z);
        scheduleRedstoneTimer(this.world, x, y, z, 1.0, 'button_off');
        this.sound.playLever();
        return;
      }
      if (blockId === BLOCK.REPEATER) {
        const cur = this.world.getMeta(x, y, z);
        const delay = (((cur >> 2) & 3) + 1) & 3;
        this.world.setMeta(x, y, z, (cur & ~12) | (delay << 2), true);
        this.world.markDirty(Math.floor(x / 16), Math.floor(z / 16));
        this.sound.playLever();
        return;
      }
      if (blockId === BLOCK.BED) {
        if (this.world.dimension !== DIMENSION.OVERWORLD) {
          this.triggerExplosion(x + 0.5, y + 0.5, z + 0.5, 4.0);
          return;
        }
        this.spawnPoint = { x: x + 0.5, y: y + 1.0, z: z + 0.5 };
        if (this.sky.isNight() || this.sky.weather === 'rain') {
          this.sleepTimer = 1.4;
          this.player.sleepFade = 1.0;
          this.advancements?.trigger('adv_sleep');
          this.sky.dayTime = 1000;
          this.sky.weather = 'clear';
          this.ui.addChat('You slept through the night. Respawn point set.', 'sys');
        } else {
          this.ui.addChat('Respawn point set. You can only sleep at night or during rain.', 'sys');
        }
        return;
      }
      if (blockId === BLOCK.DRAGON_EGG) {
        const tx = x + Math.floor((Math.random() - 0.5) * 8);
        const tz = z + Math.floor((Math.random() - 0.5) * 8);
        const ty = this.world.getSurfaceY(tx, tz);
        this.world.setBlock(x, y, z, BLOCK.AIR, true);
        this.world.setBlock(tx, ty, tz, BLOCK.DRAGON_EGG, true);
        this.particles.emit('portal', tx + 0.5, ty + 0.5, tz + 0.5, 16);
        this.sound.playPortal();
        return;
      }

      if (isInteractive(blockId) && !this.player.sneaking) {
        // 0.5 pre-release: Copper waxing (Honeycomb) & Axe scraping
        if (getCopperStage(blockId) >= 0) {
          if (sel?.id === ITEM.HONEYCOMB && tryWaxCopper(this.world, x, y, z)) {
            if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
            this.particles.emit('sparkle', x + 0.5, y + 0.6, z + 0.5, 10);
            this.sound.playEnchant();
            this.advancements?.trigger('husb_wax');
            this.ui?.addChat('Waxed Copper block (oxidation locked).', 'sys');
            return;
          }
          if (selDef?.toolType === 'axe') {
            const act = tryScrapeCopper(this.world, x, y, z);
            if (act) {
              this.particles.emit('sparkle', x + 0.5, y + 0.6, z + 0.5, 8);
              this.sound.playBreak('stone');
              this.advancements?.trigger('husb_wax');
              this.ui?.addChat(act === 'unwaxed' ? 'Scraped wax off Copper.' : 'Scraped oxidation layer off Copper.', 'sys');
              return;
            }
          }
        }
        // 0.5 pre-release: Trial Vault unlock with Trial Key
        if (blockId === BLOCK.VAULT) {
          if (sel?.id !== ITEM.TRIAL_KEY) {
            this.ui?.addChat('Hold a Trial Key to unlock this Trial Vault!', 'sys');
            return;
          }
          const res = unlockTrialVault(this.world, x, y, z);
          if (res?.alreadyOpened) {
            this.ui?.addChat('This Trial Vault has already been looted.', 'sys');
          } else if (res) {
            if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
            for (const item of res.loot) this.drops.spawn(item.id, item.count, x + 0.5, y + 1.2, z + 0.5);
            this.particles.emit('sparkle', x + 0.5, y + 1.0, z + 0.5, 22);
            this.sound.playLevelUp();
            this.advancements?.trigger('adv_vault');
            this.ui?.addChat(`Trial Vault unlocked! Ejected ${res.loot.length} treasure stacks!`, 'sys');
          }
          return;
        }
        // 0.5 pre-release: Trial Spawner activation (wave -> defeat all mobs -> reward + cooldown)
        if (blockId === BLOCK.TRIAL_SPAWNER) {
          const ominous = Boolean(this.player.effects?.bad_omen);
          const res = this.trialSpawners.activate(x, y, z, ominous);
          if (res.status === 'already_active') {
            this.ui?.addChat(`Trial Spawner already active (${res.remaining} mob(s) remaining).`, 'sys');
            return;
          }
          if (res.status === 'cooldown') {
            this.ui?.addChat(`Trial Spawner is cooling down (${res.cooldownLeftSec}s left).`, 'sys');
            return;
          }
          for (let i = 0; i < res.mobs.length; i++) {
            const ang = (i / res.mobs.length) * Math.PI * 2;
            const spawned = this.mobs.spawnMob(res.mobs[i], x + 0.5 + Math.cos(ang) * 2.8, y + 0.5, z + 0.5 + Math.sin(ang) * 2.8);
            if (spawned) spawned.trialSpawnerKey = res.spawnerKey;
          }
          this.particles.emit('flame', x + 0.5, y + 1.0, z + 0.5, 18);
          this.sound.playPortal();
          this.ui?.addChat(`Trial Spawner activated! Defeat all ${res.mobs.length} mobs (${res.mobs.join(', ')}) to unlock rewards.`, 'sys');
          return;
        }
        // 0.5 pre-release: Comparator Compare/Subtract mode toggle
        if (blockId === BLOCK.COMPARATOR) {
          const m = this.world.getMeta(x, y, z) ^ 4;
          this.world.setMeta(x, y, z, m, true);
          updateRedstoneNetwork(this.world, x, y, z);
          this.sound.playClick?.();
          this.ui?.addChat(`Comparator mode: ${(m & 4) ? 'SUBTRACT' : 'COMPARE'}.`, 'sys');
          return;
        }
        // 0.5 pre-release: Stonecutter instant 1-to-1 cut
        if (blockId === BLOCK.STONECUTTER) {
          const outs = sel ? getStonecutterOutputs(sel.id) : [];
          if (outs.length > 0) {
            const cut = outs[0];
            if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
            this.inventory.addItem(cut.output, cut.count);
            this.sound.playBlockBreak('stone');
            this.ui?.addChat(`Stonecutter cut -> ${cut.count}x ${getDef(cut.output)?.name || cut.output}`, 'sys');
          } else {
            this.ui?.addChat('Hold Stone, Tuff, Deepslate, Copper Block, Sandstone, or End Stone to cut.', 'sys');
          }
          return;
        }
        if (blockId === BLOCK.CRAFTING_TABLE) { this.ui.openModal('crafting'); return; }
        if (blockId === BLOCK.ENCHANTING_TABLE) { this.ui.openModal('enchant', { x, y, z }); return; }
        if (blockId === BLOCK.ANVIL) { this.ui.openModal('anvil'); return; }
        if (blockId === BLOCK.SMITHING_TABLE) { this.ui.openModal('smithing'); return; }
        if (blockId === BLOCK.BEACON) { this.ui.openModal('beacon', this.world.getOrCreateBeacon(x, y, z)); return; }
        if (blockId === BLOCK.BREWING_STAND) { this.ui.openModal('brewing', this.world.getOrCreateBrewingStand(x, y, z)); return; }
        if (blockId === BLOCK.FURNACE || blockId === BLOCK.FURNACE_LIT) {
          this.ui.openModal('furnace', this.world.getOrCreateFurnace(x, y, z));
          return;
        }
        if (blockId === BLOCK.CHEST || blockId === BLOCK.SHULKER_BOX) {
          this.sound.playChest(true);
          this.ui.openModal('chest', {
            slots: this.world.getOrCreateChest(x, y, z),
            pos: { x, y, z },
            isShulker: blockId === BLOCK.SHULKER_BOX,
          });
          return;
        }
        if (blockId === BLOCK.TNT) {
          if (this.mp.isClient()) {
            this.mp.sendIgniteTNT(x, y, z, 3.5);
          } else {
            this.world.setBlock(x, y, z, BLOCK.AIR, true);
            this.projectiles.spawnPrimedTNT(x, y, z, 2.5, 3.5);
          }
          return;
        }
      }

    // 3. Bucket use (scoop or place water/lava)
      if (sel?.id === ITEM.WATER_BUCKET) {
        if (this.world.setBlock(px, py, pz, BLOCK.WATER, true) && this.mp.isClient()) {
          this.mp.sendBlockEdit(px, py, pz, BLOCK.WATER);
        }
        if (this.player.mode === 'survival') {
          this.inventory.consumeSelected(1);
          this.inventory.addItem(ITEM.BUCKET, 1);
        }
        this.sound.playSplash();
        return;
      }
      if (sel?.id === ITEM.LAVA_BUCKET) {
        if (this.world.setBlock(px, py, pz, BLOCK.LAVA, true) && this.mp.isClient()) {
          this.mp.sendBlockEdit(px, py, pz, BLOCK.LAVA);
        }
        if (this.player.mode === 'survival') {
          this.inventory.consumeSelected(1);
          this.inventory.addItem(ITEM.BUCKET, 1);
        }
        this.sound.playSplash();
        return;
      }
      if (sel?.id === ITEM.BUCKET) {
        const tgt = this.world.getBlock(px, py, pz);
        if (tgt === BLOCK.WATER || tgt === BLOCK.LAVA) {
          if (this.world.setBlock(px, py, pz, BLOCK.AIR, true) && this.mp.isClient()) {
            this.mp.sendBlockEdit(px, py, pz, BLOCK.AIR);
          }
          if (this.player.mode === 'survival') {
            this.inventory.consumeSelected(1);
            this.inventory.addItem(tgt === BLOCK.WATER ? ITEM.WATER_BUCKET : ITEM.LAVA_BUCKET, 1);
          }
          this.sound.playSplash();
          return;
        }
      }

      // 4. Slab double-stacking OR standard block placement
      if (sel && (sel.id === BLOCK.OAK_SLAB || sel.id === BLOCK.STONE_SLAB) && blockId === sel.id) {
        const fullId = sel.id === BLOCK.OAK_SLAB ? BLOCK.OAK_PLANKS : BLOCK.STONE;
        this.world.setBlock(x, y, z, fullId, true);
        if (this.mp.isClient()) this.mp.sendBlockEdit(x, y, z, fullId);
        this.sound.playPlace(getDef(fullId)?.sound || 'stone');
        if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
        return;
      }

      // Choose main-hand placeable block, OR fall back to Offhand placeable block (e.g. Torch in Offhand!)
      const mainPlaceId = sel?.id === ITEM.REDSTONE ? BLOCK.REDSTONE_WIRE : sel?.id;
      const offPlaceId = oh?.id === ITEM.REDSTONE ? BLOCK.REDSTONE_WIRE : oh?.id;
      const useOffPlace = (!sel || !isBlock(mainPlaceId)) && Boolean(oh && isBlock(offPlaceId));
      const activeStack = useOffPlace ? oh : sel;
      const placeId = useOffPlace ? offPlaceId : mainPlaceId;
      if (activeStack && isBlock(placeId)) {
        const existing = this.world.getBlock(px, py, pz);
        if (existing === BLOCK.AIR || existing === BLOCK.WATER || existing === BLOCK.TALL_GRASS) {
          const def = getDef(placeId);
          if (!def.solid || !aabbIntersectsBlock(this.player.pos, px, py, pz)) {
            let meta = 0;
            if (placeId === BLOCK.PISTON || placeId === BLOCK.STICKY_PISTON) {
              const cosP = Math.cos(this.player.pitch);
              const lx = -Math.sin(this.player.yaw) * cosP;
              const ly = Math.sin(this.player.pitch);
              const lz = -Math.cos(this.player.yaw) * cosP;
              if (Math.abs(ly) > 0.65) meta = ly < 0 ? 0 : 1;
              else if (Math.abs(lx) > Math.abs(lz)) meta = lx < 0 ? 4 : 5;
              else meta = lz < 0 ? 2 : 3;
            } else if (placeId === BLOCK.REPEATER) {
              const lx = -Math.sin(this.player.yaw);
              const lz = -Math.cos(this.player.yaw);
              if (Math.abs(lx) > Math.abs(lz)) meta = lx > 0 ? 3 : 1;
              else meta = lz > 0 ? 0 : 2;
            }
            if (this.world.setBlockWithMeta(px, py, pz, placeId, meta, true)) {
              if (placeId === BLOCK.SHULKER_BOX && Array.isArray(activeStack.shulkerItems)) {
                const dst = this.world.getOrCreateChest(px, py, pz);
                for (let si = 0; si < 27; si++) {
                  dst[si] = activeStack.shulkerItems[si] ? this.inventory.cloneStack(activeStack.shulkerItems[si]) : null;
                }
              }
              if (placeId === BLOCK.BEACON) {
                this.world.getOrCreateBeacon(px, py, pz);
              }
              if (placeId === BLOCK.WITHER_SKULL) {
                const pat = detectWitherSummonPattern(this.world, px, py, pz);
                if (pat.matched) {
                  for (const cb of pat.clearBlocks) this.world.setBlock(cb.x, cb.y, cb.z, BLOCK.AIR, true);
                  this.wither.summon(this.world, pat.center.x, pat.center.y, pat.center.z);
                  this.advancements?.trigger('nether_summon_wither');
                  this.ui.addChat('The Wither awakens!', 'sys');
                }
              }
              if (this.mp.isClient()) this.mp.sendBlockEdit(px, py, pz, placeId);
              this.mp.sendSwing();
              this.swingTime = 0.2;
              this.sound.playPlace(def.sound);
              if (this.player.mode === 'survival') {
                if (useOffPlace) this.inventory.consumeOffhand(1);
                else this.inventory.consumeSelected(1);
              }
              this.emitVibration(px + 0.5, py + 0.5, pz + 0.5, 22, true);
              this._advanceTutorial('place');
            }
          }
        }
      }
      if (sel?.id === ITEM.GLOW_BERRIES && ny === -1 && this.world.getBlock(px, py, pz) === BLOCK.AIR) {
        this.world.setBlock(px, py, pz, BLOCK.GLOW_BERRIES_VINE, true);
        if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
        this.sound.playPlace('grass');
        return;
      }
    }
  }

  _updateOffhandItem() {
    const oh = this.inventory.getOffhand();
    const id = oh ? oh.id : 0;
    if (id === this.offhandItemId) return;
    this.offhandItemId = id;
    while (this.offhandGroup.children.length > 0) {
      const c = this.offhandGroup.children.pop();
      c.geometry?.dispose();
      if (!c.userData?.sharedMat) c.material?.dispose?.();
    }
    this.offhandItemMats = [];
    if (!id) return;
    if (isBlock(id) && !getDef(id)?.cross && getDef(id)?.model !== 'torch' && getDef(id)?.model !== 'ladder' && getDef(id)?.model !== 'end_rod') {
      const mats = this.atlas.getBlockCubeMaterials(id);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), mats);
      mesh.userData.sharedMat = true;
      mesh.rotation.set(0.18, -0.65, -0.04);
      this.offhandItemMats = mats;
      this.offhandGroup.add(mesh);
    } else if (!isBlock(id)) {
      const { mesh, mats } = this.atlas.buildHeldItemMesh(id);
      mesh.scale.setScalar(id === ITEM.SHIELD ? 0.78 : 0.74);
      mesh.rotation.set(0.12, 0.34, -0.06);
      this.offhandItemMats = mats;
      this.offhandGroup.add(mesh);
    } else {
      const tex = new THREE.TextureLoader().load(this.atlas.getItemIcon(id));
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.38), mat);
      mesh.rotation.set(0.08, 0.18, -0.05);
      this.offhandItemMats = [mat];
      this.offhandGroup.add(mesh);
    }
  }

  _updateHeldItem() {
    const sel = this.inventory.getSelected();
    const id = sel ? sel.id : 0;
    if (id === this.handItemId) return;
    this.handItemId = id;
    while (this.handGroup.children.length > 0) {
      const c = this.handGroup.children.pop();
      c.geometry?.dispose();
      if (!c.userData?.sharedMat) c.material?.dispose?.();
    }
    this.handItemMats = [];
    if (!id) {
      // Bare Steve/Neon voxel arm
      const mat = new THREE.MeshLambertMaterial({ color: 0xcf9b76 });
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.72), mat);
      arm.rotation.set(0.35, -0.35, 0.1);
      this.handGroup.add(arm);
    } else if (isBlock(id) && !getDef(id)?.cross && getDef(id)?.model !== 'torch' && getDef(id)?.model !== 'ladder') {
      const mats = this.atlas.getBlockCubeMaterials(id);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), mats);
      mesh.userData.sharedMat = true;
      mesh.rotation.set(0.18, 0.65, 0.04);
      this.handItemMats = mats;
      this.handGroup.add(mesh);
    } else if (!isBlock(id)) {
      const { mesh, mats } = this.atlas.buildHeldItemMesh(id);
      mesh.scale.setScalar(0.88);
      mesh.rotation.set(0.14, -0.32, 0.06);
      this.handItemMats = mats;
      this.handGroup.add(mesh);
    } else {
      const tex = new THREE.TextureLoader().load(this.atlas.getItemIcon(id));
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), mat);
      mesh.rotation.set(0.08, -0.18, 0.05);
      this.handItemMats = [mat];
      this.handGroup.add(mesh);
    }
  }

  _updateChunksBudgeted() {
    const prof = this.hardwareProfile;
    // 0. Drain deduped frame-paced BufferGeometry uploads (budgeted by hardware tier)
    this._drainMeshUploads(prof?.maxUploadBudgetMs || 3.5, prof?.maxUploadsPerFrame || 6);

    const pcx = chunkCoord(this.player.pos.x);
    const pcz = chunkCoord(this.player.pos.z);
    const r = Math.max(3, this.settings.renderDistance | 0);
    const r2 = r * r + 0.5;
    const lookX = -Math.sin(this.player.yaw);
    const lookZ = -Math.cos(this.player.yaw);
    const tStart = performance.now();
    const spiral = this._getSpiralOffsets(r);

    // 1. Missing chunks along precomputed circular spiral (ZERO per-frame sort / Math.sqrt!)
    const hasWorldWorkers = this._worldWorkers.length > 0;
    const maxGenInFlight = Math.max(4, this._worldWorkers.length * 3);
    const maxGenBatch = prof?.maxGenDispatched || 8;
    let genDispatched = 0;
    // Two-pass over circular spiral: front-of-camera chunks first, then rear
    for (let pass = 0; pass < 2; pass++) {
      if (hasWorldWorkers && this._inFlightWorldGen.size >= maxGenInFlight) break;
      for (let i = 0; i < spiral.length; i++) {
        const off = spiral[i];
        if (off.d2 > 4) {
          const inFront = (off.nx * lookX + off.nz * lookZ) > -0.15;
          if ((pass === 0) !== inFront) continue;
        } else if (pass === 1) {
          continue;
        }
        const cx = pcx + off.dx;
        const cz = pcz + off.dz;
        if (this.world.getChunk(cx, cz)) continue;
        if (hasWorldWorkers && off.d2 > 2) {
          if (this._inFlightWorldGen.has(chunkKey(cx, cz))) continue;
          if (!this._dispatchWorldGenToWorker(cx, cz)) break;
          if (++genDispatched >= maxGenBatch) break;
        } else {
          this.world.ensureChunk(cx, cz);
          if (++genDispatched >= 2 || performance.now() - tStart >= 3.5) break;
        }
      }
      if (genDispatched >= maxGenBatch || performance.now() - tStart >= 3.5) break;
    }

    // 2. Dirty chunks inside circular radius -> offloaded to up to 4 Web Workers (12 in-flight)
    const hasWorkers = this._meshWorkers.length > 0;
    const maxMeshInFlight = Math.max(6, this._meshWorkers.length * 3);
    if (!hasWorkers || this._inFlightMeshes.size < maxMeshInFlight) {
      const dirty = [];
      const list = this.world._chunkList || this.world.chunks.values();
      for (const chunk of list) {
        const dx = chunk.cx - pcx;
        const dz = chunk.cz - pcz;
        const d2 = dx * dx + dz * dz;
        if (d2 > r2) continue;
        // Seamless cave reveal: if player moved closer or descended below Y=74, upgrade surface-culled chunks to full H=0..256
        if (!chunk.dirty && chunk._meshedYStart > 0 && this._getChunkMeshYStart(chunk.cx, chunk.cz) === 0) {
          chunk.dirty = true;
        }
        if (!chunk.dirty) continue;
        if (hasWorkers) {
          const ckey = chunkKey(chunk.cx, chunk.cz);
          if (this._inFlightMeshes.has(ckey) || this._pendingMeshUploads.has(ckey)) continue;
        }
        if (d2 <= r2) {
          // Single-pass meshing gate: wait for in-radius cardinal neighbors on outer chunks so each chunk meshes ONCE (3.5x faster 16-chunk streaming!)
          if (d2 > 5) {
            const needW = ((dx - 1) * (dx - 1) + dz * dz) <= r2;
            const needE = ((dx + 1) * (dx + 1) + dz * dz) <= r2;
            const needN = (dx * dx + (dz - 1) * (dz - 1)) <= r2;
            const needS = (dx * dx + (dz + 1) * (dz + 1)) <= r2;
            if (
              (needW && !this.world.getChunk(chunk.cx - 1, chunk.cz)) ||
              (needE && !this.world.getChunk(chunk.cx + 1, chunk.cz)) ||
              (needN && !this.world.getChunk(chunk.cx, chunk.cz - 1)) ||
              (needS && !this.world.getChunk(chunk.cx, chunk.cz + 1))
            ) {
              continue;
            }
          }
          // Prioritize close chunks and chunks in front of camera
          const dot = d2 > 0 ? (dx * lookX + dz * lookZ) / Math.sqrt(d2) : 1;
          dirty.push({ cx: chunk.cx, cz: chunk.cz, score: d2 * (dot > 0.05 ? 0.42 : 1.0) });
        }
      }
      if (dirty.length > 1) dirty.sort((a, b) => a.score - b.score);
      for (let i = 0; i < dirty.length; i++) {
        if (hasWorkers) {
          if (this._inFlightMeshes.size >= maxMeshInFlight) break;
          this._dispatchChunkToWorker(dirty[i].cx, dirty[i].cz);
        } else {
          this._remeshChunk(dirty[i].cx, dirty[i].cz);
          if (performance.now() - tStart >= 4.5) break;
        }
      }
    }

    // 3. Unload chunks beyond circular radius + tier hysteresis buffer (r+1 on low/mid saves ~35% RAM)
    const unloadPad = this.hardwareProfile?.unloadPadding ?? 2;
    const unloaded = this.world.unloadDistantChunks(pcx, pcz, r + unloadPad);
    for (const key of unloaded) {
      this._inFlightMeshes.delete(key);
      this._pendingMeshUploads.delete(key);
      const entry = this.chunkMeshes.get(key);
      if (entry) {
        if (entry.opaqueMesh) { this.scene.remove(entry.opaqueMesh); entry.opaqueMesh.geometry.dispose(); }
        if (entry.transparentMesh) { this.scene.remove(entry.transparentMesh); entry.transparentMesh.geometry.dispose(); }
        this.chunkMeshes.delete(key);
      }
    }
  }

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.handCam.aspect = w / h;
    this.handCam.updateProjectionMatrix();
    if (!this.rendererReady) return;
    const dpr = this.renderer.getPixelRatio();
    this.renderer.setSize(w, h, false);
    this.postfx?.resize(w * dpr, h * dpr);
  }

  runMobileBenchmark(durationSec = 20) {
    const dur = Math.max(3, Math.min(60, Number(durationSec) || 20));
    this.ui?.closeAllModals?.(false);
    const tWorld0 = performance.now();
    this.createAndStartWorld({
      id: 'bench-1337',
      name: 'Benchmark 1337',
      seed: 1337,
      mode: 'creative',
      worldType: 'default',
      keepInventory: true,
      bonusChest: false,
    });
    this._worldReadyMs = +(performance.now() - tWorld0).toFixed(1);
    this.tutorialStep = 4;
    this.ui?.updateTutorialToast?.(null);

    const startX = this.spawnPoint.x;
    const startZ = this.spawnPoint.z;
    const baseY = Math.max(this.spawnPoint.y + 12, 108);
    this.player.flying = true;
    this.player.pos.x = startX;
    this.player.pos.y = baseY;
    this.player.pos.z = startZ;
    this.player.vel.x = 0;
    this.player.vel.y = 0;
    this.player.vel.z = 0;

    this._bench = {
      active: true,
      durationSec: dur,
      elapsed: 0,
      startX,
      startZ,
      baseY,
      genStart: this._perfStats.genCount,
      genMsStart: this._perfStats.genMsTotal,
      meshStart: this._perfStats.meshCount,
      meshMsStart: this._perfStats.meshMsTotal,
      frameTimes: [],
      drawCallsSum: 0,
      drawCallsMax: 0,
      trisSum: 0,
      cpuTickSum: 0,
      cpuRenderSum: 0,
      samples: 0,
    };
    this.ui?.addChat?.(`Benchmark started (${dur}s, seed 1337, tier=${this.hardwareProfile.id}, RD=${this.settings.renderDistance})...`, 'sys');
    return true;
  }

  _stepBenchmark(dt, frameMs) {
    const b = this._bench;
    if (!b || !b.active) return;
    b.elapsed += dt;
    // Deterministic smooth flyover path crossing multiple chunks & biomes
    const t = b.elapsed;
    this.player.flying = true;
    this.player.pos.x = b.startX + Math.sin(t * 0.45) * 18;
    this.player.pos.z = b.startZ + t * 5.2;
    this.player.pos.y = b.baseY + Math.sin(t * 0.7) * 3.5;
    this.player.yaw = Math.sin(t * 0.35) * 0.65;
    this.player.pitch = -0.24 + Math.sin(t * 0.5) * 0.08;
    this.player.vel.x = 0;
    this.player.vel.y = 0;
    this.player.vel.z = 0;

    // Warm up 1.0s before sampling frames so first-frame shader compile doesn't skew steady-state
    if (b.elapsed >= 1.0) {
      b.frameTimes.push(frameMs);
      const calls = this._lastSceneCalls || 0;
      const tris = this._lastSceneTris || 0;
      b.drawCallsSum += calls;
      if (calls > b.drawCallsMax) b.drawCallsMax = calls;
      b.trisSum += tris;
      b.cpuTickSum += this._lastCpuTickMs || 0;
      b.cpuRenderSum += this._lastCpuRenderMs || 0;
      b.samples++;
    }

    if (b.elapsed >= b.durationSec) {
      this._finishBenchmark();
    }
  }

  _finishBenchmark() {
    const b = this._bench;
    if (!b) return;
    b.active = false;
    this._bench = null;

    const times = b.frameTimes.length ? b.frameTimes.slice().sort((a, c) => a - c) : [16.67];
    const n = times.length;
    const sum = times.reduce((acc, v) => acc + v, 0);
    const frameMsAvg = sum / n;
    const frameMsMedian = times[Math.floor(n * 0.5)];
    const frameMsP95 = times[Math.min(n - 1, Math.floor(n * 0.95))];
    const frameMs99 = times[Math.min(n - 1, Math.floor(n * 0.99))];
    const frameMsMax = times[n - 1];
    let jankFrames = 0;
    let stutterFrames = 0;
    for (let i = 0; i < n; i++) {
      if (times[i] > 33.33) jankFrames++;
      if (times[i] > 50.0) stutterFrames++;
    }

    const genCount = this._perfStats.genCount - b.genStart;
    const genMs = this._perfStats.genMsTotal - b.genMsStart;
    const meshCount = this._perfStats.meshCount - b.meshStart;
    const meshMs = this._perfStats.meshMsTotal - b.meshMsStart;
    const jsHeapMB = performance?.memory?.usedJSHeapSize
      ? +(performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(1)
      : null;

    const result = {
      version: '1.1.0',
      timestamp: new Date().toISOString(),
      durationSec: b.durationSec,
      frames: n,
      coldBootMs: this._rendererReadyMs,
      worldReadyMs: this._worldReadyMs,
      fpsAvg: +(1000 / Math.max(0.1, frameMsAvg)).toFixed(1),
      fpsMedian: +(1000 / Math.max(0.1, frameMsMedian)).toFixed(1),
      fps5Low: +(1000 / Math.max(0.1, frameMsP95)).toFixed(1),
      fps1Low: +(1000 / Math.max(0.1, frameMs99)).toFixed(1),
      frameMsAvg: +frameMsAvg.toFixed(2),
      frameMsP95: +frameMsP95.toFixed(2),
      frameMsMax: +frameMsMax.toFixed(2),
      jankFrames,
      stutterFrames,
      chunksLoaded: this.world?.chunks?.size || 0,
      chunkMeshes: this.chunkMeshes?.size || 0,
      chunkGenCount: genCount,
      chunkGenAvgMs: genCount > 0 ? +(genMs / genCount).toFixed(2) : 0,
      chunkMeshCount: meshCount,
      chunkMeshAvgMs: meshCount > 0 ? +(meshMs / meshCount).toFixed(2) : 0,
      drawCallsAvg: b.samples > 0 ? Math.round(b.drawCallsSum / b.samples) : 0,
      drawCallsMax: b.drawCallsMax,
      trianglesAvg: b.samples > 0 ? Math.round(b.trisSum / b.samples) : 0,
      cpuTickMsAvg: b.samples > 0 ? +(b.cpuTickSum / b.samples).toFixed(2) : 0,
      cpuRenderMsAvg: b.samples > 0 ? +(b.cpuRenderSum / b.samples).toFixed(2) : 0,
      fastShader: Boolean(this.chunkMats?.fastMode),
      jsHeapMB,
      glbLoadedCount: getLoadedModelCount(),
      workers: { world: this._worldWorkers.length, mesh: this._meshWorkers.length },
      backend: this.rendererBackend,
      gpuRenderer: this.gpuRenderer,
      tier: this.hardwareProfile?.id || 'mid',
      tierReason: this.hardwareProfile?.reason || '',
      preset: this.settings.graphicsPreset,
      renderDistance: this.settings.renderDistance,
      dpr: +(this.adaptiveDpr?.currentDpr || 1).toFixed(2),
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      deviceMemory: typeof navigator !== 'undefined' ? (navigator.deviceMemory || null) : null,
      cores: typeof navigator !== 'undefined' ? (navigator.hardwareConcurrency || null) : null,
      contextLostCount: this._contextLostCount,
      errors: this._runtimeErrors.slice(0, 10),
    };

    window.__MC_BENCH_RESULT__ = result;
    console.info('[BENCH_JSON]', JSON.stringify(result));
    this.ui?.showBenchmarkReport?.(result);
  }

  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));
    if (this.contextLost || !this.rendererReady || document.hidden) {
      this._lastTime = now;
      return;
    }
    const frameMs = now - this._lastTime;
    const dt = Math.min(0.05, Math.max(0.001, frameMs / 1000));
    this._lastTime = now;

    // Rolling 60-frame timing ring buffer + FPS counter
    this._frameTimes[this._frameIdx] = frameMs;
    this._frameIdx = (this._frameIdx + 1) % 60;
    if (this._frameFilled < 60) this._frameFilled++;
    this._fpsFrames++;
    this._fpsAccum += dt;
    if (this._fpsAccum >= 0.5) {
      this.fps = Math.round(this._fpsFrames / this._fpsAccum);
      this._fpsFrames = 0;
      this._fpsAccum = 0;
    }

    if (!this.running) {
      // Drain background title ring meshes and throttle title vista to 30 FPS (pauses while modal covers screen)
      this._drainMeshUploads(2.5, 4);
      if (this.ui?.activeModal) return;
      if (now - this._lastTitleFrame < 32) return;
      this._lastTitleFrame = now;
      const t = now * 0.00018;
      this.camera.position.set(
        this.spawnPoint.x + Math.cos(t) * 20,
        this.spawnPoint.y + 9.5 + Math.sin(t * 1.2) * 1.2,
        this.spawnPoint.z + Math.sin(t) * 20
      );
      this.camera.lookAt(this.spawnPoint.x, this.spawnPoint.y + 2.5, this.spawnPoint.z);
      this.sky.update(dt * 0.25, this.camera.position, this.chunkMats.uniforms, 5.5, false);
      const prevAuto = this.renderer.autoClear;
      this.renderer.autoClear = true;
      this.renderer.clear();
      this.renderer.render(this.scene, this.camera);
      this.renderer.autoClear = prevAuto;
      return;
    }

    // Active Gameplay (or deterministic mobile benchmark flight)
    const tCpuFrame0 = performance.now();
    this.renderer.info?.reset?.();
    if (this._bench?.active) {
      this._stepBenchmark(dt, frameMs);
    }
    const input = this._bench?.active
      ? { forward: 0, strafe: 0, jump: false, sneak: false, sprint: false, mine: false, use: false }
      : this.controls.getInput();
    this.useCooldown = Math.max(0, this.useCooldown - dt);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.player.damageFlash = Math.max(0, this.player.damageFlash - dt);

    // Physics step (or Vehicle riding / dismount)
    this.player.featherFallingLvl = this.inventory.getArmorEnchantLevel('feather_falling');
    this.player.hasElytra = this.inventory.hasWorkingElytra();
    if (this.player.riding) {
      if (input.sneak) {
        if (this.player.riding.type === 'horse') {
          this.player.riding.ridden = false;
        }
        this.player.pos.y += 0.5;
        this.player.riding = null;
      } else if (this.player.riding.type === 'horse') {
        const hEv = stepHorseMount(this.player.riding, this.player, input, this.world, dt);
        if (hEv.jumped) this.sound.playStep('grass');
      }
      this.vehicles.update(dt, this.player, input);
    } else {
      const physInput = Object.assign(this._physInput, input);
      physInput.autoJump = this.settings.autoJump !== false;
      const physEv = stepPlayerPhysics(this.player, physInput, this.world, dt);
      if (this.tutorialStep === 0 && (Math.abs(input.forward) > 0.1 || Math.abs(input.strafe) > 0.1)) {
        this.tutorialMoveDist = (this.tutorialMoveDist || 0) + dt;
        if (this.tutorialMoveDist > 1.2) this._advanceTutorial('move');
      }
      if (physEv.fallDamage > 0) this.damagePlayer(physEv.fallDamage);
      if (physEv.lavaDamage > 0) this.damagePlayer(physEv.lavaDamage);
      if (physEv.magmaDamage > 0) this.damagePlayer(physEv.magmaDamage);
      if (physEv.drownDamage > 0) this.damagePlayer(physEv.drownDamage);
      if (physEv.kineticDamage > 0) this.damagePlayer(physEv.kineticDamage);
      if (physEv.enteredWater || physEv.exitedWater) this.sound.playSplash();
      if (physEv.bounced) this.sound.playFallLand(0.8);
      if (physEv.landedSpeed > 4.2) {
        this.camPolish.landingVel -= Math.min(2.6, physEv.landedSpeed * 0.16);
        this.sound.playFallLand(Math.min(1, physEv.landedSpeed / 18));
      }
      if (physEv.steppedUp > 0) this.camPolish.stepOff -= physEv.steppedUp;
      if (physEv.steppedBlock) {
        this.sound.playStep(getDef(physEv.steppedBlock)?.sound || 'grass');
        if (!this.player.sneaking) this.emitVibration(this.player.pos.x, this.player.pos.y, this.player.pos.z, 14, true);
      }
      if (physEv.steppedPlate) {
        const sp = physEv.steppedPlate;
        if (!(this.world.getMeta(sp.x, sp.y, sp.z) & 1)) {
          this.world.setMeta(sp.x, sp.y, sp.z, 1, true);
          updateRedstoneNetwork(this.world, sp.x, sp.y, sp.z);
          this.sound.playLever();
        }
        scheduleRedstoneTimer(this.world, sp.x, sp.y, sp.z, 0.5, 'plate_off');
      }
      this.vehicles.update(dt, this.player, input);
    }

    // Elytra durability wear (1/s while gliding, stops at 1 so it never breaks/disappears)
    if (this.player.gliding && this.player.mode === 'survival') {
      this.elytraDurAccum += dt;
      if (this.elytraDurAccum >= 1.0) {
        this.elytraDurAccum = 0;
        this.inventory.damageElytra(1);
      }
      if (Math.random() < dt * 14 && this.player.fireworkBoostTimer > 0) {
        this.particles.emit('sparkle', this.player.pos.x, this.player.pos.y + 0.6, this.player.pos.z, 1);
      }
    }

    // Status effects ticking (Regen, Poison, Wither, Hunger, Absorption, Night Vision)
    if (this.player.effects) {
      for (const k of Object.keys(this.player.effects)) {
        this.player.effects[k] -= dt;
        if (this.player.effects[k] <= 0) {
          if (k === 'absorption') this.player.absorption = 0;
          if (this.player.effectLevels) delete this.player.effectLevels[k];
          delete this.player.effects[k];
        }
      }
      if (this.player.effects.regen || this.player.effects.poison) {
        this.effectRegenAccum += dt;
        if (this.effectRegenAccum >= 1.2) {
          this.effectRegenAccum = 0;
          if (this.player.effects.regen && this.player.health < 20) {
            this.player.health = Math.min(20, this.player.health + (this.player.effectLevels?.regen || 1));
          }
          if (this.player.effects.poison && this.player.health > 1) this.player.health -= 1;
        }
      }
      if (this.player.effects.wither && this.player.mode === 'survival') {
        this.effectWitherAccum += dt;
        if (this.effectWitherAccum >= 1.5) {
          this.effectWitherAccum = 0;
          this.damagePlayer(1, 'Wither');
        }
      }
    }
    if (this.sleepTimer > 0) {
      this.sleepTimer -= dt;
      this.player.sleepFade = Math.max(0, this.sleepTimer / 1.4);
    }

    // Portal & End Gateway transit
    if (this.gatewayCooldown > 0) this.gatewayCooldown -= dt;
    const pFootB = this.world.getBlock(Math.floor(this.player.pos.x), Math.floor(this.player.pos.y + 0.5), Math.floor(this.player.pos.z));
    if (pFootB === BLOCK.NETHER_PORTAL) {
      this.player.portalProgress = (this.player.portalProgress || 0) + dt;
      if (this.player.portalProgress >= 2.2) {
        this.enterDimension(this.world.dimension === DIMENSION.NETHER ? DIMENSION.OVERWORLD : DIMENSION.NETHER);
      }
    } else if (pFootB === BLOCK.END_PORTAL) {
      this.enterDimension(this.world.dimension === DIMENSION.END ? DIMENSION.OVERWORLD : DIMENSION.END);
    } else if (pFootB === BLOCK.END_GATEWAY && this.gatewayCooldown <= 0 && this.world.dimension === DIMENSION.END) {
      const dist0 = Math.hypot(this.player.pos.x, this.player.pos.z);
      this._teleportOuterEnd(dist0 < 90);
    } else {
      this.player.portalProgress = Math.max(0, (this.player.portalProgress || 0) - dt * 2);
    }

    // Bow & Trident charge/release + Shield blocking (main hand OR offhand!)
    const selActive = this.inventory.getSelected();
    const ohActive = this.inventory.getOffhand();
    this.player.blocking = Boolean((selActive?.id === ITEM.SHIELD || ohActive?.id === ITEM.SHIELD) && input.use && !this.ui.activeModal && selActive?.id !== ITEM.BOW && selActive?.id !== ITEM.TRIDENT);
    if ((selActive?.id === ITEM.BOW || selActive?.id === ITEM.TRIDENT) && input.use && !this.ui.activeModal) {
      this.player.bowCharge = Math.min(1, (this.player.bowCharge || 0) + dt * 1.35);
    } else {
      if (this.prevUseHeld && (this.player.bowCharge || 0) > 0.25 && selActive?.id === ITEM.TRIDENT) {
        const origin = new THREE.Vector3(this.player.pos.x, this.player.pos.y + PLAYER_EYE_HEIGHT, this.player.pos.z);
        const d = this._lookDir();
        const dir = new THREE.Vector3(d.x, d.y, d.z);
        const rip = selActive.enchants?.riptide || 0;
        if (rip > 0 && (this.player.inWater || this.sky.weather === 'rain')) {
          const boost = 16 + rip * 4;
          this.player.vel.x = dir.x * boost;
          this.player.vel.y = Math.max(5.5, dir.y * boost);
          this.player.vel.z = dir.z * boost;
          this.particles.emit('bubble', this.player.pos.x, this.player.pos.y + 1, this.player.pos.z, 16);
          this.sound.playTridentThrow();
        } else {
          const thrown = this.inventory.cloneStack(selActive);
          this.projectiles.spawnTrident(origin.addScaledVector(dir, 0.7), dir, {
            owner: 'player',
            speed: 18 + this.player.bowCharge * 12,
            enchants: thrown.enchants || null,
            durability: thrown.durability ?? 250,
            customName: thrown.customName || null,
          });
          if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
          this.sound.playTridentThrow();
        }
      } else if (this.prevUseHeld && (this.player.bowCharge || 0) > 0.15 && selActive?.id === ITEM.BOW) {
        const hasInf = Boolean(selActive.enchants?.infinity);
        const canFire = this.player.mode === 'creative' || hasInf || this.inventory.countItem(ITEM.ARROW) > 0;
        if (canFire) {
          if (this.player.mode === 'survival' && !hasInf) this.inventory.removeItem(ITEM.ARROW, 1);
          const pwr = selActive.enchants?.power || 0;
          const origin = new THREE.Vector3(this.player.pos.x, this.player.pos.y + PLAYER_EYE_HEIGHT, this.player.pos.z);
          const d = this._lookDir();
          const dir = new THREE.Vector3(d.x, d.y, d.z);
          const chg = this.player.bowCharge;
          this.projectiles.spawnArrow(origin.addScaledVector(dir, 0.7), dir, 14 + chg * 24, {
            owner: 'player',
            dmg: Math.round((2 + chg * 6) + (pwr > 0 ? 1 + pwr * 1.5 : 0)),
            flame: Boolean(selActive.enchants?.flame),
            crit: chg >= 0.92,
          });
          this.sound.playBow();
          if (this.player.mode === 'survival') this.inventory.damageSelectedTool(1);
        }
      }
      this.player.bowCharge = 0;
    }
    this.prevUseHeld = input.use;

    // Hunger drain & natural healing in Survival
    if (this.player.mode === 'survival' && this.player.health > 0) {
      const drain = this.player.sprinting ? 0.24 : (input.forward !== 0 || input.strafe !== 0 ? 0.06 : 0.015);
      this.hungerTimer += dt * drain;
      if (this.hungerTimer >= 1.5) {
        this.hungerTimer = 0;
        this.player.hunger = Math.max(0, this.player.hunger - 0.5);
      }
      if (this.player.hunger >= 18 && this.player.health < 20) {
        this.regenTimer += dt;
        if (this.regenTimer >= 2.2) {
          this.regenTimer = 0;
          this.player.health = Math.min(20, this.player.health + 1);
        }
      } else if (this.player.hunger <= 0) {
        this.regenTimer += dt;
        if (this.regenTimer >= 2.5) {
          this.regenTimer = 0;
          this.damagePlayer(1);
        }
      }
    }

    // World ticks (furnaces, gravity sand/gravel, fluids)
    this.world.tick(dt);
    // World ticks: Campfires, Fishing, Village Raids & Insomnia Phantom spawn
    const cookedCf = this.interactive.tickCampfires(dt);
    for (const c of cookedCf) this.drops.spawn(c.id, c.count, c.x, c.y, c.z);
    if (this.fishing.active) {
      const fev = this.fishing.tick(dt);
      if (fev.event === 'bite') {
        this.particles.emit('bubble', fev.pos.x, fev.pos.y, fev.pos.z, 10);
        this.sound.playPickup();
        this.ui?.addChat('A fish is biting! Right-click / USE now to reel in!', 'sys');
      }
    }
    const raidEv = this.villageRaid.tick(dt);
    if (raidEv && raidEv.event === 'spawn_wave') {
      const ids = [];
      for (let i = 0; i < raidEv.specs.length; i++) {
        const ang = (i / raidEv.specs.length) * Math.PI * 2;
        const sx = Math.floor(this.player.pos.x + Math.cos(ang) * 16);
        const sz = Math.floor(this.player.pos.z + Math.sin(ang) * 16);
        const m = this.mobs.spawnMob(raidEv.specs[i], sx + 0.5, this.world.getSurfaceY(sx, sz), sz + 0.5);
        if (m) ids.push(m.id);
      }
      this.villageRaid.registerWaveMobs(ids);
      this.ui?.addChat(`Raid Wave ${raidEv.wave}/${this.villageRaid.totalWaves} incoming!`, 'sys');
    }
    this._updateChunksBudgeted();

    // Smooth Camera Polish (crouch ease, step-up ease, landing spring, strafe roll, damage tilt, FOV zoom)
    const cp = this.camPolish;
    const targetCrouch = this.player.sneaking ? -0.24 : 0;
    cp.crouchOff += (targetCrouch - cp.crouchOff) * Math.min(1, dt * 14);
    cp.stepOff *= Math.max(0, 1 - dt * 16);
    cp.landingVel += (-cp.landingDip * 95 - cp.landingVel * 13) * dt;
    cp.landingDip += cp.landingVel * dt;
    const targetRoll = -input.strafe * 0.016;
    cp.strafeRoll += (targetRoll - cp.strafeRoll) * Math.min(1, dt * 10);
    cp.damageTilt *= Math.max(0, 1 - dt * 8);
    cp.swayX *= Math.max(0, 1 - dt * 10);
    cp.swayY *= Math.max(0, 1 - dt * 10);
    cp.equipDip *= Math.max(0, 1 - dt * 12);

    const zooming = this._isSpyglassZoom();
    const targetFov = zooming
      ? 22
      : (this.settings.fov + (this.player.sprinting ? 6 : 0) - (this.player.bowCharge || 0) * 14 + (this.player.headUnderwater ? -5 : 0));
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 12);
      this.camera.updateProjectionMatrix();
    }
    this.ui.setSpyglassActive?.(zooming);

    const eyeY = this.player.pos.y + PLAYER_EYE_HEIGHT + cp.crouchOff + cp.stepOff + cp.landingDip;
    const lookDirNow = this._lookDir();
    if (this.cameraMode === 0) {
      this.camera.position.set(this.player.pos.x, eyeY, this.player.pos.z);
      this.camera.rotation.y = this.player.yaw;
      this.camera.rotation.x = this.player.pitch;
      this.camera.rotation.z = cp.strafeRoll + cp.damageTilt;
      if (this.localAvatar) this.localAvatar.visible = false;
    } else {
      // F5 Third-Person Camera with voxel collision prevention
      const sign = this.cameraMode === 1 ? -1 : 1;
      const desiredDist = 4.2;
      const camDir = { x: lookDirNow.x * sign, y: lookDirNow.y * sign, z: lookDirNow.z * sign };
      const camOrigin = { x: this.player.pos.x, y: eyeY, z: this.player.pos.z };
      const hitWall = raycastVoxel(this.world, camOrigin, camDir, desiredDist);
      const safeDist = hitWall.hit ? Math.max(0.65, (hitWall.dist || desiredDist) - 0.35) : desiredDist;
      this.camera.position.set(
        camOrigin.x + camDir.x * safeDist,
        camOrigin.y + camDir.y * safeDist + 0.15,
        camOrigin.z + camDir.z * safeDist
      );
      if (this.cameraMode === 1) {
        this.camera.rotation.y = this.player.yaw;
        this.camera.rotation.x = this.player.pitch;
      } else {
        this.camera.rotation.y = this.player.yaw + Math.PI;
        this.camera.rotation.x = -this.player.pitch;
      }
      this.camera.rotation.z = 0;
      if (this.localAvatar) {
        this.localAvatar.visible = true;
        this.localAvatar.position.set(this.player.pos.x, this.player.pos.y, this.player.pos.z);
        this.localAvatar.rotation.y = this.player.yaw + Math.PI;
        const spd = Math.hypot(this.player.vel.x, this.player.vel.z);
        if (spd > 0.2) this._avatarWalkPhase += dt * spd * 1.9;
        const swing = spd > 0.2 ? Math.sin(this._avatarWalkPhase) * 0.65 : 0;
        const limbs = this.localAvatar.userData?.limbs;
        if (limbs) {
          if (limbs.legL) limbs.legL.rotation.x = swing;
          if (limbs.legR) limbs.legR.rotation.x = -swing;
          if (limbs.armL) limbs.armL.rotation.x = -swing * 0.8;
          if (limbs.armR) limbs.armR.rotation.x = swing * 0.8 - (this.swingTime > 0 ? Math.sin((this.swingTime / 0.22) * Math.PI) * 1.1 : 0);
          if (limbs.head) limbs.head.rotation.x = -this.player.pitch * 0.85;
        }
      }
    }

    // Dynamic held light point source (main hand OR offhand!)
    const selNow = this.inventory.getSelected();
    const ohNow = this.inventory.getOffhand();
    let heldRgb = selNow ? getLightRGB(selNow.id) : null;
    if (!heldRgb && ohNow) heldRgb = getLightRGB(ohNow.id);
    if (selNow?.id === ITEM.LAVA_BUCKET || ohNow?.id === ITEM.LAVA_BUCKET) heldRgb = [15, 6, 1];
    if (heldRgb && this.chunkMats.uniforms.uHeldLightPos) {
      this.chunkMats.uniforms.uHeldLightPos.value.set(this.player.pos.x, eyeY - 0.25, this.player.pos.z);
      this.chunkMats.uniforms.uHeldLightColor.value.set(heldRgb[0] / 15, heldRgb[1] / 15, heldRgb[2] / 15);
    } else if (this.chunkMats.uniforms.uHeldLightColor) {
      this.chunkMats.uniforms.uHeldLightColor.value.set(0, 0, 0);
    }
    if (this.chunkMats.uniforms.uUseRGB) {
      this.chunkMats.uniforms.uUseRGB.value = this.settings.rgbLighting ? 1.0 : 0.0;
    }

    // Sky, water optics, roof-aware weather & Distant Horizons
    const biome = this.world.getBiome(Math.floor(this.player.pos.x), Math.floor(this.player.pos.z));
    this.sky.update(dt, this.player.pos, this.chunkMats.uniforms, this.settings.renderDistance, biome === BIOME.TAIGA, {
      isDesert: biome === BIOME.DESERT || biome === BIOME.BADLANDS,
      isUnderwater: this.player.headUnderwater,
      nightVision: Boolean(this.player.effects?.night_vision > 0),
      world: this.world,
      biome,
    });
    if (this.settings.distantHorizons) {
      this.distantHorizons.update(this.world, this.player.pos, this.settings.renderDistance, this.sky);
    } else if (this.distantHorizons.group?.children?.length) {
      this.distantHorizons.dispose();
    }
    this.sound.updateAcoustics(this.world, this.player.pos, this.player.headUnderwater, this.sky.weather, biome, dt, this.sky.isNight());
    this.mobs.updateLighting(this.sky);

    // Block + Mob target raycast (powers WAILA pill!)
    const lookNow = this._lookDir();
    this._tmpEyeVec.set(this.player.pos.x, eyeY, this.player.pos.z);
    this._tmpLookVec.set(lookNow.x, lookNow.y, lookNow.z);
    this.targetHit = raycastVoxel(this.world, this._tmpEyeVec, lookNow, REACH_DISTANCE);
    this.targetedMob = this.mobs.raycastHitMob(this._tmpEyeVec, this._tmpLookVec, 4.5);
    if (this.targetHit.hit) {
      this.highlightBox.visible = true;
      this.highlightBox.position.set(this.targetHit.x + 0.5, this.targetHit.y + 0.5, this.targetHit.z + 0.5);
    } else {
      this.highlightBox.visible = false;
    }

    // Progressive Block Mining
    if (input.mine && this.targetHit.hit && !this.ui.activeModal && !this.ui.chatOpen) {
      const { x, y, z, blockId } = this.targetHit;
      const key = `${x},${y},${z}`;
      if (this.miningTarget !== key) {
        this.miningTarget = key;
        this.miningProgress = 0;
      }
      const sel = this.inventory.getSelected();
      let breakTime = getBreakTime(blockId, sel, this.player.mode === 'creative');
      if (breakTime !== Infinity && this.player.effects?.haste > 0) {
        breakTime /= (1 + 0.35 * (this.player.effectLevels?.haste || 1));
      }
      if (breakTime !== Infinity && this.player.effects?.mining_fatigue > 0) {
        breakTime *= 2.8;
      }
      if (breakTime !== Infinity) {
        this.miningProgress += dt / breakTime;
        this.swingTime = Math.max(this.swingTime, 0.14);
        if (Math.random() < dt * 7) {
          this.sound.playMine(getDef(blockId)?.sound || 'stone');
        }
        const stage = Math.min(9, Math.floor(this.miningProgress * 10));
        this.crackMat.map = this.atlas.crackTextures[stage];
        this.crackBox.visible = this.miningProgress > 0.04;
        this.crackBox.position.set(x + 0.5, y + 0.5, z + 0.5);

        if (this.miningProgress >= 1.0) {
          const def = getDef(blockId);
          this._advanceTutorial('break');
          this.particles.burst(x + 0.5, y + 0.5, z + 0.5, this.particles.blockColor(blockId), 12, 3.6);
          this.sound.playBreak(def?.sound || 'stone');
          let shulkerExtra = null;
          if (blockId === BLOCK.SHULKER_BOX) {
            const cKey = `${x},${y},${z}`;
            const contents = this.world.chests.get(cKey);
            if (contents && contents.some(Boolean)) {
              shulkerExtra = { shulkerItems: contents.map((it) => (it ? this.inventory.cloneStack(it) : null)) };
            }
            this.world.chests.delete(cKey);
          }
          if (blockId === BLOCK.BEACON) {
            this.world.beacons.delete(`${x},${y},${z}`);
          }
          const prevMeta = this.world.getMeta(x, y, z);
          this.world.setBlock(x, y, z, BLOCK.AIR, true);
          if (blockId === BLOCK.PALE_OAK_LOG && (prevMeta & 1) && this.creakingHearts) {
            const killedIds = this.creakingHearts.onHeartBroken(x, y, z);
            for (const cid of killedIds) {
              const cm = this.mobs.getMobById(cid);
              if (cm) {
                this.particles.burst(cm.pos.x, cm.pos.y + 1.2, cm.pos.z, 0x7b7168, 18, 4.5);
                this.drops.spawn(BLOCK.PALE_OAK_LOG, 3, cm.pos.x, cm.pos.y + 0.6, cm.pos.z);
                this.projectiles.spawnXPOrb(cm.pos.x, cm.pos.y + 0.6, cm.pos.z, 12);
                cm.hp = 0;
                this.mobs._removeMob(cm);
              }
            }
            if (killedIds.length > 0) {
              this.sound.playLevelUp();
              this.ui?.addChat(`Creaking Heart shattered! ${killedIds.length} Creaking crumbled.`, 'sys');
            }
          }
          this.emitVibration(x + 0.5, y + 0.5, z + 0.5, 25, true);
          if (this.mp.isClient()) this.mp.sendBlockEdit(x, y, z, BLOCK.AIR);
          this.mp.sendSwing();
          if (this.player.mode === 'survival') {
            const dropsList = getBlockDrops(blockId, sel);
            for (const drop of dropsList) {
              if (this.mp.isClient()) {
                this.inventory.addItem(drop.id, drop.count, null, null, null, shulkerExtra?.shulkerItems || null);
              } else {
                this.drops.spawn(drop.id, drop.count, x + 0.5, y + 0.4, z + 0.5, null, true, shulkerExtra);
              }
            }
            if (def?.xp) this.projectiles.spawnXPOrb(x + 0.5, y + 0.4, z + 0.5, def.xp);
            this.inventory.damageSelectedTool(1);
          }
          this.miningTarget = null;
          this.miningProgress = 0;
          this.crackBox.visible = false;
        }
      }
    } else {
      this.miningTarget = null;
      this.miningProgress = 0;
      this.crackBox.visible = false;
    }

    // Continuous place if holding right-click? Keep single-press per cooldown for precision
    if (input.use && this.useCooldown <= 0 && !this.ui.activeModal) {
      this._handleUse();
    }

    // Entities, Projectiles, End Dragon, Wither, Beacon Beams, Remote Players & Particles
    this.mobs.update(dt, this.player, this.sky.isNight());
    this.projectiles.update(dt, this.player, this.mobs.mobs);
    this.boss.update(dt, this.player);
    this.wither.update(dt, this.player);
    this.warden.update(dt, this.player);
    this.beaconBeams.update(dt, this.world, this.player, (ef, dur, lvl) => this.applyEffect(ef, dur, lvl));
    this.drops.update(
      dt,
      this.player,
      (id, count, extra) => {
        const rem = this.inventory.addItem(
          id,
          count,
          extra?.durability ?? null,
          extra?.enchants ?? null,
          extra?.customName ?? null,
          extra?.shulkerItems ?? null
        );
        if (rem < count) this.sound.playPickup();
        return rem;
      },
      (dropId) => this.mp.sendDropPickupRequest(dropId)
    );
    this.remotePlayers.setLightLevel(this.sky.skyIntensity);
    this.remotePlayers.update(dt);
    this.particles.update(dt);

    // Ambient torch/campfire/portal/enchanting particles
    this.ambientFxTimer -= dt;
    if (this.ambientFxTimer <= 0) {
      this.ambientFxTimer = 0.35;
      const bx0 = Math.floor(this.player.pos.x), by0 = Math.floor(this.player.pos.y), bz0 = Math.floor(this.player.pos.z);
      for (let i = 0; i < 6; i++) {
        const tx = bx0 + Math.floor((Math.random() - 0.5) * 14);
        const ty = by0 + Math.floor((Math.random() - 0.5) * 8);
        const tz = bz0 + Math.floor((Math.random() - 0.5) * 14);
        const b = this.world.getBlock(tx, ty, tz);
        if (b === BLOCK.TORCH) this.particles.emit('flame', tx + 0.5, ty + 0.72, tz + 0.5, 1);
        else if (b === BLOCK.CAMPFIRE) { this.particles.emit('smoke', tx + 0.5, ty + 0.85, tz + 0.5, 1); this.particles.emit('flame', tx + 0.5, ty + 0.55, tz + 0.5, 1); }
        else if (b === BLOCK.NETHER_PORTAL || b === BLOCK.END_PORTAL) this.particles.emit('portal', tx + 0.5, ty + 0.5, tz + 0.5, 1);
        else if (b === BLOCK.ENCHANTING_TABLE) this.particles.emit('enchant', tx + 0.5, ty + 1.0, tz + 0.5, 1);
        else if (b === BLOCK.SOUL_LANTERN) this.particles.emit('sculk_soul', tx + 0.5, ty + 0.6, tz + 0.5, 1);
        else if (b === BLOCK.KELP && Math.random() < 0.35) this.particles.emit('bubble', tx + 0.5, ty + 0.8, tz + 0.5, 1);
      }
      if (biome === BIOME.CHERRY_GROVE) {
        this.particles.emit('cherry_petal', this.player.pos.x + (Math.random() - 0.5) * 18, this.player.pos.y + 5 + Math.random() * 6, this.player.pos.z + (Math.random() - 0.5) * 18, 4);
      } else if (biome === BIOME.CRIMSON_FOREST) {
        this.particles.emit('crimson_spore', this.player.pos.x + (Math.random() - 0.5) * 16, this.player.pos.y + 2 + Math.random() * 4, this.player.pos.z + (Math.random() - 0.5) * 16, 3);
      } else if (biome === BIOME.WARPED_FOREST) {
        this.particles.emit('warped_spore', this.player.pos.x + (Math.random() - 0.5) * 16, this.player.pos.y + 2 + Math.random() * 4, this.player.pos.z + (Math.random() - 0.5) * 16, 3);
      } else if (biome === BIOME.BASALT_DELTAS) {
        this.particles.emit('ash', this.player.pos.x + (Math.random() - 0.5) * 16, this.player.pos.y + 4 + Math.random() * 5, this.player.pos.z + (Math.random() - 0.5) * 16, 4);
      }
    }

    // 1.0 3D AudioListener & Proximity Voice Chat Spatial Sync
    this.sound.updateListener(
      this.player.pos.x,
      this.player.pos.y + 1.62,
      this.player.pos.z,
      this.player.yaw,
      this.player.pitch
    );

    // Multiplayer sync tick
    if (this.mp.isActive()) {
      this.mp.updateVoiceSpatialPositions((pid) => {
        const rp = this.remotePlayers.players.get(pid);
        return rp ? rp.pos : null;
      });
      const sel = this.inventory.getSelected();
      this.mp.sendLocalMove(dt, {
        x: this.player.pos.x,
        y: this.player.pos.y,
        z: this.player.pos.z,
        yaw: this.player.yaw,
        pitch: this.player.pitch,
        sneaking: this.player.sneaking,
        sprinting: this.player.sprinting,
        flying: this.player.flying,
        heldId: sel?.id || 0,
        armorMask: encodeArmorMask(this.inventory.armor),
        health: this.player.health,
        swing: this.swingTime > 0.14,
      });
      if (this.mp.isHost()) {
        this.mp.maybeBroadcastMobs(dt, () => this.mobs.exportSnapshot());
      }
      this.ui.updateMpHudBadge();
    }

    // Held item & Offhand bob, swing & ambient lighting match (warm sun + cool sky!)
    this._updateHeldItem();
    this._updateOffhandItem();
    if (this.handAmbient && this.handDir) {
      const skyI = Math.max(0.28, this.sky.skyIntensity);
      this.handAmbient.color.copy(this.sky.horizonColor).lerp(this._whiteCol, 0.35);
      this.handAmbient.intensity = skyI * 0.72;
      this.handDir.color.copy(this.sky.sunColor);
      this.handDir.intensity = skyI * 0.95;
    }
    if (this.handItemMats?.length) {
      const s = Math.max(0.36, Math.min(1.0, this.sky.skyIntensity + 0.12));
      for (const m of this.handItemMats) {
        if (m.isMeshBasicMaterial) m.color.setRGB(s, s, s);
        else m.color.setRGB(1, 1, 1);
      }
    }
    if (this.offhandItemMats?.length) {
      const s = Math.max(0.36, Math.min(1.0, this.sky.skyIntensity + 0.12));
      for (const m of this.offhandItemMats) {
        if (m.isMeshBasicMaterial) m.color.setRGB(s, s, s);
        else m.color.setRGB(1, 1, 1);
      }
    }
    const moving = this.player.onGround && Math.hypot(this.player.vel.x, this.player.vel.z) > 0.35;
    if (moving) this.bobPhase += dt * (this.player.sprinting ? 12 : 8.5);
    const bobX = moving ? Math.cos(this.bobPhase) * 0.03 : 0;
    const bobY = moving ? Math.abs(Math.sin(this.bobPhase)) * 0.04 : 0;
    let swingRot = 0;
    if (this.swingTime > 0) {
      this.swingTime = Math.max(0, this.swingTime - dt);
      swingRot = Math.sin((this.swingTime / 0.22) * Math.PI) * 0.9;
    }
    const isPortrait = window.innerWidth < window.innerHeight;
    const handX = isPortrait ? 0.24 : 0.46;
    const offX = isPortrait ? -0.24 : -0.52;
    this.handGroup.position.set(
      handX + bobX + cp.swayX,
      -0.29 - bobY + swingRot * 0.12 - cp.equipDip + cp.swayY,
      -0.94 - swingRot * 0.14
    );
    this.handGroup.rotation.set(-swingRot * 0.7, swingRot * 0.3, swingRot * 0.25);

    const raiseShield = this.player.blocking && this.offhandItemId === ITEM.SHIELD;
    this.offhandGroup.position.set(
      (raiseShield ? offX * 0.5 : offX) - bobX * 0.65 + cp.swayX * 0.8,
      (raiseShield ? -0.24 : -0.44) - bobY * 0.65 + cp.swayY * 0.8,
      raiseShield ? -0.82 : -0.98
    );
    this.offhandGroup.rotation.set(raiseShield ? -0.18 : 0, raiseShield ? 0.38 : 0, raiseShield ? -0.12 : 0);

    // Render 2-Cascade Sun/Moon Shadow Maps (O(1) distance-culled chunks) + Vibrant Post-FX + First-Person Hand
    if (this.shadows?.enabled) {
      this.shadows.render(
        this.renderer,
        this.scene,
        this.player.pos,
        this.sky.sunDir,
        this.sky.skyIntensity,
        this.chunkMats.uniforms,
        [this.sky.group, this.sky.rainPoints, this.sky.lightningBolt, this.highlightBox, this.crackBox],
        this.chunkMeshes
      );
    }
    const lowHp = this.player.mode === 'survival' && this.player.health <= 6 ? (1 - this.player.health / 6) : 0;
    const showHand = !zooming && this.cameraMode === 0;
    const tRender0 = performance.now();
    this._lastCpuTickMs = tRender0 - tCpuFrame0;
    const compositedHand = this.postfx.renderScene(this.scene, this.camera, {
      sunDir: this.sky.sunDir,
      sunColor: this.sky.sunColor,
      weather: this.sky.weather,
      underwater: this.player.headUnderwater,
      darkness: Boolean(this.player.effects?.darkness > 0),
      lowHp,
      spyglass: zooming,
      dimension: this.world.dimension,
      time: this.sky._elapsed || 0,
      handScene: this.handScene,
      handCam: this.handCam,
      showHand,
    });
    this._lastSceneCalls = this.renderer.info?.render?.drawCalls ?? this.renderer.info?.render?.calls ?? 0;
    this._lastSceneTris = this.renderer.info?.render?.triangles ?? 0;
    if (showHand && !compositedHand) {
      this.renderer.autoClear = false;
      this.renderer.clearDepth();
      this.renderer.render(this.handScene, this.handCam);
    }
    this._lastCpuRenderMs = performance.now() - tRender0;

    // Adaptive DPR + sustained low-FPS emergency Bloom shutoff
    const dprStep = this.adaptiveDpr?.step(frameMs, dt);
    if (dprStep != null) {
      const nextDpr = typeof dprStep === 'number' ? dprStep : dprStep.dpr;
      if (Number.isFinite(nextDpr)) {
        this.renderer.setPixelRatio(nextDpr);
        this.postfx?.resize(window.innerWidth * nextDpr, window.innerHeight * nextDpr);
      }
      if (typeof dprStep === 'object' && dprStep.dropPostfx && this.postfx?.enabled) {
        this.postfx.enabled = false;
        this.postfx.bloomEnabled = false;
        this.postfx.recreate();
        this.ui?.addChat?.('Auto-perf: Bloom disabled to protect mobile FPS.', 'sys');
      }
    }

    // HUD refresh
    this.ui.updateHUD(dt);

    // Passive advancement check (inventory, biome, dimension — throttled 1.5s)
    this._advCheckAccum = (this._advCheckAccum || 0) + dt;
    if (this._advCheckAccum >= 1.5) {
      this._advCheckAccum = 0;
      this._checkPassiveAdvancements();
    }
    if (zooming) this.advancements?.trigger('adv_spyglass');

    // Auto-save every 30s (singleplayer / host only)
    if (!this.mp.isClient()) {
      this.autoSaveTimer -= dt;
      if (this.autoSaveTimer <= 0) {
        this.autoSaveTimer = 30;
        this.saveCurrentWorld();
      }
    }
  }
}

new MinecraftNeonApp();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
