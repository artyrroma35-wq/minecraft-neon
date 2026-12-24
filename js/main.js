import * as THREE from 'three';
import { createNoise2D, createNoise3D } from 'simplex-noise';
import {
  BIOME,
  BLOCK,
  ITEM,
  PLAYER_EYE_HEIGHT,
  REACH_DISTANCE,
} from './constants.js';
import {
  getAttackDamage,
  getBlockDrop,
  getBreakTime,
  getDef,
  getFoodInfo,
  getLightRGB,
  isBlock,
  isInteractive,
} from './blocks.js';
import { Inventory } from './inventory.js';
import { World, chunkCoord, chunkKey } from './world.js';
import { createTextureAtlas } from './textures.js';
import { buildChunkMeshes, createChunkMaterials } from './mesher.js';
import { aabbIntersectsBlock, raycastVoxel, stepPlayerPhysics } from './physics.js';
import { SkySystem } from './sky.js';
import { DistantHorizons } from './distant-horizons.js';
import { WorldMapSystem } from './worldmap.js';
import { BuilderTools } from './builder.js';
import { DropManager, MobManager, ParticleManager } from './entities.js';
import { whenModelsReady } from './mob-assets.js';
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
    this.canvas = document.getElementById('game-canvas');
    this.settings = this._loadSettings();

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.autoClear = false;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(this.settings.fov, window.innerWidth / window.innerHeight, 0.08, 340);
    this.camera.rotation.order = 'YXZ';

    // Held item / hand overlay scene (never clips through world walls)
    this.handScene = new THREE.Scene();
    this.handCam = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.05, 10);
    this.handAmbient = new THREE.AmbientLight(0xeef4ff, 0.95);
    this.handScene.add(this.handAmbient);
    this.handDir = new THREE.DirectionalLight(0xfff6e8, 0.95);
    this.handDir.position.set(1.2, 2.2, 1.8);
    this.handScene.add(this.handDir);
    this.handGroup = new THREE.Group();
    this.handGroup.position.set(0.55, -0.52, -0.95);
    this.handScene.add(this.handGroup);
    this.handItemId = -1;
    this.swingTime = 0;

    // Texture Atlas & PBR Materials (albedo + normal + roughness/emissive/SSS/AO)
    this.atlas = createTextureAtlas(() => {
      this.handItemId = -1;
      if (this.ui) {
        this.ui.invalidateIcons();
      }
    });
    this.chunkMats = createChunkMaterials(this.atlas.texture, this.atlas.normalTexture, this.atlas.pbrTexture);
    this.chunkMeshes = new Map(); // key -> { opaqueMesh, transparentMesh }

    // Block highlight wireframe & progressive crack overlay
    const boxEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006));
    this.highlightBox = new THREE.LineSegments(boxEdges, new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.75 }));
    this.highlightBox.visible = false;
    this.scene.add(this.highlightBox);

    this.crackMat = new THREE.MeshBasicMaterial({
      map: this.atlas.crackTextures[0],
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    this.crackBox = new THREE.Mesh(new THREE.BoxGeometry(1.012, 1.012, 1.012), this.crackMat);
    this.crackBox.visible = false;
    this.scene.add(this.crackBox);

    // Core systems
    this.sky = new SkySystem(this.scene);
    this.distantHorizons = new DistantHorizons(this.scene);
    this.distantHorizons.enabled = this.settings.distantHorizons;
    this.worldMap = new WorldMapSystem();
    this.builder = new BuilderTools();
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
    this.world = new World({ seed: 1337, worldType: 'default', createNoise2D, createNoise3D });
    this.worldMeta = { id: 'quick-survival', name: 'Survival World', seed: 1337, mode: 'survival', worldType: 'default' };
    this.mobs = new MobManager(this.scene, this.world, this._mobCallbacks());
    this.drops = new DropManager(this.scene, this.world, (id) => this.atlas.getItemIcon(id));
    this.particles = new ParticleManager(this.scene);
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
        this.ui.showItemToast(s ? getDef(s.id)?.name : '');
      },
      onHotbarScroll: (delta) => {
        const next = (this.inventory.selectedSlot + delta + 9) % 9;
        this.inventory.setSelectedSlot(next);
        this.camPolish.equipDip = 0.22;
        const s = this.inventory.getSelected();
        this.ui.showItemToast(s ? getDef(s.id)?.name : '');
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

    // Expose read-only state & test hooks
    window.__MC_GAME__ = {
      getState: () => ({
        running: this.running,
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
      }),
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
        if (this.mp.isClient()) this.mp.sendBlockEdit(x, y, z, id);
      },
      getBlock: (x, y, z) => this.world.getBlock(x, y, z),
      setMpProfile: (name, skin) => this.mp.setProfile(name, skin),
    };

    this._lastTime = performance.now();
    this._loop(this._lastTime);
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
      onTeleportBurst: (x, y, z) => {
        this.particles.burst(x, y, z, 0xb842ff, 14, 4.0);
        this.sound.playPortal();
      },
      onXP: (xp) => this.awardXP(xp),
    };
  }

  _bindWorldNetHooks() {
    this.world.onBlockChange = (x, y, z, id) => {
      if (this.mp.isHost()) {
        this.mp.broadcast({ t: 'blk', x, y, z, id, by: this.mp.peerId }, true);
      }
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
        if (this.player.mode === 'survival' && prev === BLOCK.BEDROCK) {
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
        this.mobs.damageMob(mob, dmg, new THREE.Vector3(msg.kx || 0, msg.ky || 0, msg.kz || 0));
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
        this.world.setBlock(x, y, z, BLOCK.AIR, true);
        this.triggerExplosion(x + 0.5, y + 0.5, z + 0.5, Math.min(4.2, Number(r) || 3.5));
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
        const attackerName = attackerId === this.mp.peerId ? this.mp.playerName : (this.mp.peers.get(attackerId)?.name || 'Player');
        if (targetId === this.mp.peerId) {
          this.damagePlayer(dmg, attackerName);
          this.player.vel.x += (msg.kx || 0) * 6;
          this.player.vel.z += (msg.kz || 0) * 6;
          this.player.vel.y = Math.max(this.player.vel.y, 4.0);
          this.mp.broadcast({ t: 'hurt', id: this.mp.peerId }, false);
        } else {
          const targetPeer = this.mp.peers.get(targetId);
          if (!targetPeer) return;
          this.mp._sendToPeer(targetPeer, { t: 'dmg', dmg, kx: msg.kx || 0, ky: msg.ky || 0, kz: msg.kz || 0, byName: attackerName }, true);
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
    const defaults = {
      renderDistance: 4,
      fov: 74,
      sensitivity: 1.0,
      volume: 0.6,
      touchMode: 'auto',
      smoothAO: true,
      distantHorizons: true,
      musicEnabled: true,
      rgbLighting: true,
    };
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
      return { ...defaults, ...saved };
    } catch {
      return defaults;
    }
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
    };
  }

  _setupTitleBackdrop() {
    // Render a pleasant live rotating vista behind the title screen
    this.world = new World({ seed: 202607, worldType: 'default', createNoise2D, createNoise3D });
    this._clearChunkMeshes();
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        this.world.ensureChunk(dx, dz);
      }
    }
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        this._remeshChunk(dx, dz);
      }
    }
    const sp = this.world.findSpawnPoint();
    this.spawnPoint = sp;
    this.sky.dayTime = 5200; // crisp sunny morning for title vista
    this.camera.position.set(sp.x, sp.y + 12, sp.z);
    this.ui.showTitle();
  }

  _handleKeyAction(action) {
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
    const built = buildChunkMeshes(this.world, cx, cz, this.atlas.tileUV, this.chunkMats, {
      smoothAO: this.settings.smoothAO,
    });
    if (built.opaqueMesh) this.scene.add(built.opaqueMesh);
    if (built.transparentMesh) this.scene.add(built.transparentMesh);
    this.chunkMeshes.set(key, built);
    const chunk = this.world.getChunk(cx, cz);
    if (chunk) chunk.dirty = false;
  }

  startQuickWorld(mode = 'survival') {
    const seed = mode === 'creative' ? 7772026 : 421988;
    this.createAndStartWorld({
      id: `quick-${mode}`,
      name: mode === 'creative' ? 'Creative Sandbox' : 'Survival World',
      seed,
      mode,
      worldType: 'default',
    });
  }

  createAndStartWorld({ id = null, name = 'New World', seed = 1337, mode = 'survival', worldType = 'default' }) {
    const worldId = id || `world-${Date.now()}`;
    this.worldMeta = { id: worldId, name, seed, mode, worldType };
    this._resetSceneForWorld(seed, worldType, mode);

    // Starter kit so player immediately has tactile gameplay options
    this.inventory.clear();
    if (mode === 'creative') {
      this.inventory.addItem(BLOCK.OAK_PLANKS, 64);
      this.inventory.addItem(BLOCK.COBBLESTONE, 64);
      this.inventory.addItem(BLOCK.GLASS, 64);
      this.inventory.addItem(BLOCK.TNT, 64);
      this.inventory.addItem(BLOCK.TORCH, 64);
      this.inventory.addItem(BLOCK.GLOWSTONE, 64);
      this.inventory.addItem(BLOCK.DIAMOND_BLOCK, 64);
      this.inventory.addItem(ITEM.DIAMOND_PICKAXE, 1);
      this.inventory.addItem(ITEM.FLINT_AND_STEEL, 1);
    } else {
      this.inventory.addItem(ITEM.WOOD_PICKAXE, 1);
      this.inventory.addItem(ITEM.WOOD_AXE, 1);
      this.inventory.addItem(ITEM.WOOD_SWORD, 1);
      this.inventory.addItem(BLOCK.TORCH, 8);
      this.inventory.addItem(ITEM.BREAD, 4);
      this.inventory.addItem(BLOCK.CRAFTING_TABLE, 1);
    }

    this.running = true;
    this.ui.showHUD();
    this.ui.addChat(`Loaded "${name}" (Seed: ${seed}, Mode: ${mode}). Press E for inventory, /help for commands.`, 'sys');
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
    };
    this._resetSceneForWorld(data.seed, data.worldType || 'default', data.mode || 'survival');
    this.world.importDeltas(data.worldData);
    if (data.player) {
      Object.assign(this.player, data.player);
      this.player.vel = { x: 0, y: 0, z: 0 };
    }
    if (data.inventory) this.inventory.deserialize(data.inventory);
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
    this.mobs.clearAll();
    while (this.drops.drops.length > 0) {
      const d = this.drops.drops.pop();
      this.scene.remove(d.mesh);
    }

    this.world = new World({ seed, worldType, createNoise2D, createNoise3D });
    this.mobs.world = this.world;
    this.drops.world = this.world;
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
      worldData: this.world.exportDeltas(),
    });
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
    const defense = this.inventory.getArmorDefense();
    const mitigated = Math.max(1, Math.round(rawDmg * (1 - defense * 0.032)));
    this.player.health = Math.max(0, this.player.health - mitigated);
    this.player.damageFlash = 0.5;
    this.camPolish.damageTilt = (Math.random() < 0.5 ? -1 : 1) * 0.095;
    if (defense > 0) this.inventory.damageArmor(1);
    this.sound.playHurt();

    if (this.player.health <= 0) {
      if (this.mp.isActive()) {
        if (attackerName) this.mp.sendChat(`${this.mp.playerName} was slain by ${attackerName}`);
        else this.mp.sendDeath();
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

  _handlePickBlock() {
    if (!this.targetHit.hit) return;
    const bid = this.targetHit.blockId;
    if (this.player.mode === 'creative') {
      this.inventory.slots[this.inventory.selectedSlot] = { id: bid, count: 64 };
      this.ui.lastHotbarHash = '';
      this.ui.showItemToast(getDef(bid)?.name || '');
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
    let dmg = getAttackDamage(sel?.id);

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
      if (maceSmash) {
        this.sound.playAnvil();
        this.particles.burst(mob.pos.x, mob.pos.y + 0.5, mob.pos.z, 0x56f2ee, 18, 5.5);
        this.ui.addChat(`Mace Smash! ${dmg} dmg`, 'sys');
      }
      if (this.mp.isClient()) {
        mob.hitFlash = 0.25;
        this.sound.playAttack();
        this.mp.sendMobHit(mob.id, dmg, dir.x, dir.y, dir.z);
      } else {
        this.mobs.damageMob(mob, dmg, dir);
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

    // 0. Spyglass zooms while held (no right-click consume)
    if (sel?.id === ITEM.SPYGLASS) return;

    // 0.5. Mob interaction: tame/sit Wolf or trade with Villager
    const origin = new THREE.Vector3(this.player.pos.x, this.player.pos.y + PLAYER_EYE_HEIGHT, this.player.pos.z);
    const look = this._lookDir();
    const hitMob = this.mobs.raycastHitMob(origin, new THREE.Vector3(look.x, look.y, look.z), 4.0);
    if (hitMob) {
      if (hitMob.spec.trader) {
        this.activeTradeVillager = hitMob;
        this.ui.openModal('trade', hitMob);
        return;
      }
      if (hitMob.spec.tameable) {
        if (!hitMob.tamed && sel?.id === ITEM.BONE) {
          if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
          hitMob.tamed = true;
          this.particles.burst(hitMob.pos.x, hitMob.pos.y + 0.8, hitMob.pos.z, 0xff4455, 10, 3.0);
          this.sound.playLevelUp();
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

    // 0.8. Ender Pearl teleport
    if (sel?.id === ITEM.ENDER_PEARL) {
      const hit = raycastVoxel(this.world, { x: origin.x, y: origin.y, z: origin.z }, look, 26);
      const tx = hit.hit ? hit.x + hit.nx + 0.5 : origin.x + look.x * 16;
      const ty = hit.hit ? hit.y + hit.ny + 0.1 : Math.max(this.world.getSurfaceY(Math.floor(tx), Math.floor(origin.z + look.z * 16)), origin.y);
      const tz = hit.hit ? hit.z + hit.nz + 0.5 : origin.z + look.z * 16;
      this.particles.burst(this.player.pos.x, this.player.pos.y + 1, this.player.pos.z, 0x26a89a, 14, 3.8);
      this.player.pos.x = tx;
      this.player.pos.y = ty;
      this.player.pos.z = tz;
      this.player.vel.x = 0; this.player.vel.y = 0; this.player.vel.z = 0;
      this.particles.burst(tx, ty + 1, tz, 0x7af5e4, 16, 4.2);
      this.sound.playPortal();
      if (this.player.mode === 'survival') {
        this.inventory.consumeSelected(1);
        this.damagePlayer(2);
      }
      this.useCooldown = 0.45;
      return;
    }

    // 1. Eating food (Golden Apple also heals +6 HP!)
    if (sel) {
      const food = getFoodInfo(sel.id);
      if (food && (this.player.hunger < 20 || food.heal || this.player.mode === 'creative')) {
        if (this.player.mode === 'survival') {
          this.inventory.consumeSelected(1);
          this.player.hunger = Math.min(20, this.player.hunger + food.food);
          if (sel.id === ITEM.GOLDEN_APPLE) {
            this.player.health = Math.min(20, this.player.health + 6);
            this.particles.burst(this.player.pos.x, this.player.pos.y + 1.2, this.player.pos.z, 0xffe052, 12, 3.2);
          }
        }
        this.sound.playEat();
        this.swingTime = 0.2;
        return;
      }
    }

    // 2. Interactive blocks (Crafting Table, Furnace, Chest, Doors, TNT)
    if (this.targetHit.hit) {
      const { x, y, z, nx, ny, nz, blockId } = this.targetHit;
      if (blockId === BLOCK.OAK_DOOR_CLOSED || blockId === BLOCK.OAK_DOOR_OPEN) {
        const nextId = blockId === BLOCK.OAK_DOOR_CLOSED ? BLOCK.OAK_DOOR_OPEN : BLOCK.OAK_DOOR_CLOSED;
        this.world.setBlock(x, y, z, nextId, true);
        if (this.mp.isClient()) this.mp.sendBlockEdit(x, y, z, nextId);
        this.sound.playDoor(nextId === BLOCK.OAK_DOOR_OPEN);
        return;
      }
      if (blockId === BLOCK.TNT && sel?.id === ITEM.FLINT_AND_STEEL) {
        this.world.setBlock(x, y, z, BLOCK.AIR, true);
        this.triggerExplosion(x + 0.5, y + 0.5, z + 0.5, 3.6);
        if (this.player.mode === 'survival') this.inventory.damageSelectedTool(1);
        return;
      }
      if (isInteractive(blockId) && !this.player.sneaking) {
        if (blockId === BLOCK.CRAFTING_TABLE) { this.ui.openModal('crafting'); return; }
        if (blockId === BLOCK.FURNACE || blockId === BLOCK.FURNACE_LIT) {
          this.ui.openModal('furnace', this.world.getOrCreateFurnace(x, y, z));
          return;
        }
        if (blockId === BLOCK.CHEST) {
          this.sound.playChest(true);
          this.ui.openModal('chest', { slots: this.world.getOrCreateChest(x, y, z), pos: { x, y, z } });
          return;
        }
        if (blockId === BLOCK.TNT) {
          if (this.mp.isClient()) {
            this.mp.sendIgniteTNT(x, y, z, 3.5);
          } else {
            this.world.setBlock(x, y, z, BLOCK.AIR, true);
            this.triggerExplosion(x + 0.5, y + 0.5, z + 0.5, 3.5);
          }
          return;
        }
      }

      // 3. Bucket use (scoop or place water/lava)
      const px = x + nx;
      const py = y + ny;
      const pz = z + nz;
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

      if (sel && isBlock(sel.id)) {
        const existing = this.world.getBlock(px, py, pz);
        if (existing === BLOCK.AIR || existing === BLOCK.WATER || existing === BLOCK.TALL_GRASS) {
          const def = getDef(sel.id);
          if (!def.solid || !aabbIntersectsBlock(this.player.pos, px, py, pz)) {
            if (this.world.setBlock(px, py, pz, sel.id, true)) {
              if (this.mp.isClient()) this.mp.sendBlockEdit(px, py, pz, sel.id);
              this.mp.sendSwing();
              this.swingTime = 0.2;
              this.sound.playPlace(def.sound);
              if (this.player.mode === 'survival') this.inventory.consumeSelected(1);
            }
          }
        }
      }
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
    const pcx = chunkCoord(this.player.pos.x);
    const pcz = chunkCoord(this.player.pos.z);
    const r = this.settings.renderDistance;

    // 1. Queue missing chunks sorted closest-first
    const missing = [];
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const cx = pcx + dx;
        const cz = pcz + dz;
        if (!this.world.getChunk(cx, cz)) {
          missing.push({ cx, cz, dist: dx * dx + dz * dz });
        }
      }
    }
    missing.sort((a, b) => a.dist - b.dist);
    for (let i = 0; i < Math.min(2, missing.length); i++) {
      this.world.ensureChunk(missing[i].cx, missing[i].cz);
    }

    // 2. Remesh dirty chunks sorted closest-first
    const dirty = [];
    for (const chunk of this.world.chunks.values()) {
      if (!chunk.dirty) continue;
      const dx = chunk.cx - pcx;
      const dz = chunk.cz - pcz;
      if (Math.abs(dx) <= r && Math.abs(dz) <= r) {
        dirty.push({ cx: chunk.cx, cz: chunk.cz, dist: dx * dx + dz * dz });
      }
    }
    dirty.sort((a, b) => a.dist - b.dist);
    for (let i = 0; i < Math.min(3, dirty.length); i++) {
      this._remeshChunk(dirty[i].cx, dirty[i].cz);
    }

    // 3. Unload chunks far beyond render distance
    const unloaded = this.world.unloadDistantChunks(pcx, pcz, r + 2);
    for (const key of unloaded) {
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
    this.renderer.setSize(w, h, false);
  }

  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));
    const dt = Math.min(0.05, Math.max(0.001, (now - this._lastTime) / 1000));
    this._lastTime = now;

    // FPS counter
    this._fpsFrames++;
    this._fpsAccum += dt;
    if (this._fpsAccum >= 0.5) {
      this.fps = Math.round(this._fpsFrames / this._fpsAccum);
      this._fpsFrames = 0;
      this._fpsAccum = 0;
    }

    if (!this.running) {
      // Gentle scenic horizon orbit on Title Screen (shows crisp blue sky dome, clouds, trees & terrain!)
      const t = now * 0.00018;
      this.camera.position.set(
        this.spawnPoint.x + Math.cos(t) * 20,
        this.spawnPoint.y + 9.5 + Math.sin(t * 1.2) * 1.2,
        this.spawnPoint.z + Math.sin(t) * 20
      );
      this.camera.lookAt(this.spawnPoint.x, this.spawnPoint.y + 2.5, this.spawnPoint.z);
      this.sky.update(dt * 0.25, this.camera.position, this.chunkMats.uniforms, 5.5, false);
      this.renderer.clear();
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // Active Gameplay
    const input = this.controls.getInput();
    this.useCooldown = Math.max(0, this.useCooldown - dt);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.player.damageFlash = Math.max(0, this.player.damageFlash - dt);

    // Physics step
    const physEv = stepPlayerPhysics(this.player, input, this.world, dt);
    if (physEv.fallDamage > 0) this.damagePlayer(physEv.fallDamage);
    if (physEv.lavaDamage > 0) this.damagePlayer(physEv.lavaDamage);
    if (physEv.magmaDamage > 0) this.damagePlayer(physEv.magmaDamage);
    if (physEv.drownDamage > 0) this.damagePlayer(physEv.drownDamage);
    if (physEv.enteredWater || physEv.exitedWater) this.sound.playSplash();
    if (physEv.bounced) this.sound.playFallLand(0.8);
    if (physEv.landedSpeed > 4.2) {
      this.camPolish.landingVel -= Math.min(2.6, physEv.landedSpeed * 0.16);
      this.sound.playFallLand(Math.min(1, physEv.landedSpeed / 18));
    }
    if (physEv.steppedUp > 0) this.camPolish.stepOff -= physEv.steppedUp;
    if (physEv.steppedBlock) this.sound.playStep(getDef(physEv.steppedBlock)?.sound || 'grass');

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
      : (this.settings.fov + (this.player.sprinting ? 6 : 0) + (this.player.headUnderwater ? -5 : 0));
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 12);
      this.camera.updateProjectionMatrix();
    }
    this.ui.setSpyglassActive?.(zooming);

    const eyeY = this.player.pos.y + PLAYER_EYE_HEIGHT + cp.crouchOff + cp.stepOff + cp.landingDip;
    this.camera.position.set(this.player.pos.x, eyeY, this.player.pos.z);
    this.camera.rotation.y = this.player.yaw;
    this.camera.rotation.x = this.player.pitch;
    this.camera.rotation.z = cp.strafeRoll + cp.damageTilt;

    // Dynamic held light point source (torch, lantern, glowstone, sea lantern, campfire, lava bucket)
    const selNow = this.inventory.getSelected();
    let heldRgb = selNow ? getLightRGB(selNow.id) : null;
    if (selNow?.id === ITEM.LAVA_BUCKET) heldRgb = [15, 6, 1];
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
      isDesert: biome === BIOME.DESERT,
      isUnderwater: this.player.headUnderwater,
      world: this.world,
    });
    this.distantHorizons.update(this.world, this.player.pos, this.settings.renderDistance, this.sky);
    this.sound.updateAcoustics(this.world, this.player.pos, this.player.headUnderwater, this.sky.weather, biome, dt, this.sky.isNight());
    this.mobs.updateLighting(this.sky);

    // Block + Mob target raycast (powers WAILA pill!)
    const lookNow = this._lookDir();
    this.targetHit = raycastVoxel(this.world, { x: this.player.pos.x, y: eyeY, z: this.player.pos.z }, lookNow, REACH_DISTANCE);
    this.targetedMob = this.mobs.raycastHitMob(
      new THREE.Vector3(this.player.pos.x, eyeY, this.player.pos.z),
      new THREE.Vector3(lookNow.x, lookNow.y, lookNow.z),
      4.5
    );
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
      const breakTime = getBreakTime(blockId, sel?.id, this.player.mode === 'creative');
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
          this.particles.burst(x + 0.5, y + 0.5, z + 0.5, this.particles.blockColor(blockId), 12, 3.6);
          this.sound.playBreak(def?.sound || 'stone');
          this.world.setBlock(x, y, z, BLOCK.AIR, true);
          if (this.mp.isClient()) this.mp.sendBlockEdit(x, y, z, BLOCK.AIR);
          this.mp.sendSwing();
          if (this.player.mode === 'survival') {
            const drop = getBlockDrop(blockId, sel?.id);
            if (drop) {
              if (this.mp.isClient()) {
                this.inventory.addItem(drop.id, drop.count);
              } else {
                this.drops.spawn(drop.id, drop.count, x + 0.5, y + 0.4, z + 0.5);
              }
            }
            if (def?.xp) this.awardXP(def.xp);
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

    // Entities, Remote Players & Particles
    this.mobs.update(dt, this.player, this.sky.isNight());
    this.drops.update(
      dt,
      this.player,
      (id, count) => {
        const rem = this.inventory.addItem(id, count);
        if (rem < count) this.sound.playPickup();
        return rem;
      },
      (dropId) => this.mp.sendDropPickupRequest(dropId)
    );
    this.remotePlayers.setLightLevel(this.sky.skyIntensity);
    this.remotePlayers.update(dt);
    this.particles.update(dt);

    // Multiplayer sync tick
    if (this.mp.isActive()) {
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

    // Held item bob, swing & ambient lighting match (warm sun + cool sky!)
    this._updateHeldItem();
    if (this.handAmbient && this.handDir) {
      const skyI = Math.max(0.28, this.sky.skyIntensity);
      this.handAmbient.color.copy(this.sky.horizonColor).lerp(new THREE.Color(1, 1, 1), 0.35);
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
    const moving = this.player.onGround && Math.hypot(this.player.vel.x, this.player.vel.z) > 0.35;
    if (moving) this.bobPhase += dt * (this.player.sprinting ? 12 : 8.5);
    const bobX = moving ? Math.cos(this.bobPhase) * 0.03 : 0;
    const bobY = moving ? Math.abs(Math.sin(this.bobPhase)) * 0.04 : 0;
    let swingRot = 0;
    if (this.swingTime > 0) {
      this.swingTime = Math.max(0, this.swingTime - dt);
      swingRot = Math.sin((this.swingTime / 0.22) * Math.PI) * 0.9;
    }
    this.handGroup.position.set(
      0.46 + bobX + cp.swayX,
      -0.36 - bobY + swingRot * 0.12 - cp.equipDip + cp.swayY,
      -0.92 - swingRot * 0.14
    );
    this.handGroup.rotation.set(-swingRot * 0.7, swingRot * 0.3, swingRot * 0.25);

    // Render world + hand overlay (hide hand inside Spyglass lens)
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    if (!zooming) {
      this.renderer.clearDepth();
      this.renderer.render(this.handScene, this.handCam);
    }

    // HUD refresh
    this.ui.updateHUD(dt);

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
