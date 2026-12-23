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
  isBlock,
  isInteractive,
} from './blocks.js';
import { Inventory } from './inventory.js';
import { World, chunkCoord, chunkKey } from './world.js';
import { createTextureAtlas } from './textures.js';
import { buildChunkMeshes, createChunkMaterials } from './mesher.js';
import { aabbIntersectsBlock, raycastVoxel, stepPlayerPhysics } from './physics.js';
import { SkySystem } from './sky.js';
import { DropManager, MobManager, ParticleManager } from './entities.js';
import { SoundEngine } from './audio.js';
import { loadWorld, saveWorld } from './storage.js';
import { GameControls } from './controls.js';
import { UIManager } from './ui.js';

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
    this.camera = new THREE.PerspectiveCamera(this.settings.fov, window.innerWidth / window.innerHeight, 0.08, 220);
    this.camera.rotation.order = 'YXZ';

    // Held item / hand overlay scene (never clips through world walls)
    this.handScene = new THREE.Scene();
    this.handCam = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.05, 10);
    this.handScene.add(new THREE.AmbientLight(0xffffff, 0.85));
    const hDir = new THREE.DirectionalLight(0xffffff, 0.6);
    hDir.position.set(1, 2, 1.5);
    this.handScene.add(hDir);
    this.handGroup = new THREE.Group();
    this.handGroup.position.set(0.55, -0.52, -0.95);
    this.handScene.add(this.handGroup);
    this.handItemId = -1;
    this.swingTime = 0;

    // Texture Atlas & Materials
    this.atlas = createTextureAtlas();
    this.chunkMats = createChunkMaterials(this.atlas.texture);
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
    this.sound = new SoundEngine();
    this.sound.setVolume(this.settings.volume);
    this.inventory = new Inventory();
    this.world = new World({ seed: 1337, worldType: 'default', createNoise2D, createNoise3D });
    this.worldMeta = { id: 'quick-survival', name: 'Survival World', seed: 1337, mode: 'survival', worldType: 'default' };
    this.mobs = new MobManager(this.scene, this.world, this._mobCallbacks());
    this.drops = new DropManager(this.scene, this.world, (id) => this.atlas.getItemIcon(id));
    this.particles = new ParticleManager(this.scene);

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
        this.player.yaw -= dx;
        this.player.pitch = Math.max(-Math.PI / 2 + 0.02, Math.min(Math.PI / 2 - 0.02, this.player.pitch - dy));
      },
      onHotbarSelect: (slot) => {
        this.inventory.setSelectedSlot(slot);
        const s = this.inventory.getSelected();
        this.ui.showItemToast(s ? getDef(s.id)?.name : '');
      },
      onHotbarScroll: (delta) => {
        const next = (this.inventory.selectedSlot + delta + 9) % 9;
        this.inventory.setSelectedSlot(next);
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
    });
    this.controls.sensitivity = 0.0024 * this.settings.sensitivity;

    this.ui = new UIManager(this);
    this._setupTitleBackdrop();

    window.addEventListener('resize', () => this._onResize());
    window.addEventListener('beforeunload', () => {
      if (this.running) this.saveCurrentWorld();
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
      }),
      startQuickWorld: (mode) => this.startQuickWorld(mode),
      openInventory: () => this.ui.openModal('inventory'),
      closeModals: () => this.ui.closeAllModals(),
      runCommand: (cmd) => this.ui.handleChatSubmit(cmd),
      setLook: (yaw, pitch) => { this.player.yaw = yaw; this.player.pitch = pitch; },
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
      onXP: (xp) => this.awardXP(xp),
    };
  }

  _loadSettings() {
    const defaults = { renderDistance: 4, fov: 74, sensitivity: 1.0, volume: 0.6, touchMode: 'auto', smoothAO: true };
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
      if (this.ui.activeModal === 'worlds' || (this.ui.activeModal === 'settings' && !this.running)) {
        this.ui.closeAllModals(false);
        return;
      }
      if (this.ui.activeModal) { this.ui.closeAllModals(true); return; }
      if (this.running) this.ui.openModal('pause');
      return;
    }
    if (!this.running) return;
    if (action === 'inventory') {
      if (this.ui.activeModal === 'inventory' || this.ui.activeModal === 'crafting' || this.ui.activeModal === 'furnace' || this.ui.activeModal === 'chest') {
        this.ui.closeAllModals(true);
      } else if (!this.ui.activeModal) {
        this.ui.openModal('inventory');
      }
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

    // Spawn 2 friendly nearby animals for immediate living-world feel
    this.mobs.spawnMob('sheep', sp.x + 5, this.world.getSurfaceY(Math.floor(sp.x + 5), Math.floor(sp.z - 6)), sp.z - 6);
    this.mobs.spawnMob('pig', sp.x - 6, this.world.getSurfaceY(Math.floor(sp.x - 6), Math.floor(sp.z - 7)), sp.z - 7);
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

  damagePlayer(rawDmg) {
    if (this.player.mode !== 'survival' || this.player.health <= 0) return;
    const defense = this.inventory.getArmorDefense();
    const mitigated = Math.max(1, Math.round(rawDmg * (1 - defense * 0.032)));
    this.player.health = Math.max(0, this.player.health - mitigated);
    this.player.damageFlash = 0.5;
    if (defense > 0) this.inventory.damageArmor(1);
    this.sound.playHurt();

    if (this.player.health <= 0) {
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
    this.sound.playExplosion();
    this.particles.burst(x, y, z, 0xffaa33, 24, 6.5);
    this.particles.burst(x, y, z, 0x666666, 18, 5.0);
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

  _tryAttackMob() {
    if (this.attackCooldown > 0) return false;
    const origin = new THREE.Vector3(this.player.pos.x, this.player.pos.y + PLAYER_EYE_HEIGHT, this.player.pos.z);
    const d = this._lookDir();
    const dir = new THREE.Vector3(d.x, d.y, d.z);
    const mob = this.mobs.raycastHitMob(origin, dir, 4.2);
    if (mob) {
      const sel = this.inventory.getSelected();
      const dmg = getAttackDamage(sel?.id);
      this.mobs.damageMob(mob, dmg, dir);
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

    // 1. Eating food if hungry (or always allowed in survival when hunger < 20)
    if (sel) {
      const food = getFoodInfo(sel.id);
      if (food && (this.player.hunger < 20 || this.player.mode === 'creative')) {
        if (this.player.mode === 'survival') {
          this.inventory.consumeSelected(1);
          this.player.hunger = Math.min(20, this.player.hunger + food.food);
        }
        this.sound.playEat();
        this.swingTime = 0.2;
        return;
      }
    }

    // 2. Interactive blocks (Crafting Table, Furnace, Chest, TNT)
    if (this.targetHit.hit) {
      const { x, y, z, nx, ny, nz, blockId } = this.targetHit;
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
          this.ui.openModal('chest', this.world.getOrCreateChest(x, y, z));
          return;
        }
        if (blockId === BLOCK.TNT) {
          this.world.setBlock(x, y, z, BLOCK.AIR, true);
          this.triggerExplosion(x + 0.5, y + 0.5, z + 0.5, 3.5);
          return;
        }
      }

      // 3. Bucket use (scoop or place water/lava)
      const px = x + nx;
      const py = y + ny;
      const pz = z + nz;
      if (sel?.id === ITEM.WATER_BUCKET) {
        this.world.setBlock(px, py, pz, BLOCK.WATER, true);
        if (this.player.mode === 'survival') {
          this.inventory.consumeSelected(1);
          this.inventory.addItem(ITEM.BUCKET, 1);
        }
        this.sound.playSplash();
        return;
      }
      if (sel?.id === ITEM.LAVA_BUCKET) {
        this.world.setBlock(px, py, pz, BLOCK.LAVA, true);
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
          this.world.setBlock(px, py, pz, BLOCK.AIR, true);
          if (this.player.mode === 'survival') {
            this.inventory.consumeSelected(1);
            this.inventory.addItem(tgt === BLOCK.WATER ? ITEM.WATER_BUCKET : ITEM.LAVA_BUCKET, 1);
          }
          this.sound.playSplash();
          return;
        }
      }

      // 4. Place block
      if (sel && isBlock(sel.id)) {
        const existing = this.world.getBlock(px, py, pz);
        if (existing === BLOCK.AIR || existing === BLOCK.WATER || existing === BLOCK.TALL_GRASS) {
          const def = getDef(sel.id);
          if (!def.solid || !aabbIntersectsBlock(this.player.pos, px, py, pz)) {
            if (this.world.setBlock(px, py, pz, sel.id, true)) {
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
      c.material?.dispose?.();
    }
    if (!id) {
      // Bare Steve/Neon voxel arm
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.24, 0.72),
        new THREE.MeshLambertMaterial({ color: 0xcf9b76 })
      );
      arm.rotation.set(0.35, -0.35, 0.1);
      this.handGroup.add(arm);
    } else {
      const tex = new THREE.TextureLoader().load(this.atlas.getItemIcon(id));
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide });
      const mesh = isBlock(id) && !getDef(id)?.cross
        ? new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), mat)
        : new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), mat);
      mesh.rotation.set(0.08, isBlock(id) ? 0.55 : -0.18, 0.05);
      this.handItemMat = mat;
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
      // Gentle scenic orbit on Title Screen
      const t = now * 0.00018;
      this.camera.position.set(
        this.spawnPoint.x + Math.cos(t) * 18,
        this.spawnPoint.y + 11 + Math.sin(t * 1.3) * 2,
        this.spawnPoint.z + Math.sin(t) * 18
      );
      this.camera.lookAt(this.spawnPoint.x, this.spawnPoint.y - 2, this.spawnPoint.z);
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
    if (physEv.drownDamage > 0) this.damagePlayer(physEv.drownDamage);
    if (physEv.enteredWater || physEv.exitedWater) this.sound.playSplash();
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

    // Update camera
    const eyeY = this.player.pos.y + PLAYER_EYE_HEIGHT - (this.player.sneaking ? 0.22 : 0);
    this.camera.position.set(this.player.pos.x, eyeY, this.player.pos.z);
    this.camera.rotation.y = this.player.yaw;
    this.camera.rotation.x = this.player.pitch;

    // Sky & lighting
    const biome = this.world.getBiome(Math.floor(this.player.pos.x), Math.floor(this.player.pos.z));
    this.sky.update(dt, this.player.pos, this.chunkMats.uniforms, this.settings.renderDistance, biome === BIOME.TAIGA);
    this.mobs.setLightLevel(this.sky.skyIntensity);

    // Block target raycast
    this.targetHit = raycastVoxel(this.world, { x: this.player.pos.x, y: eyeY, z: this.player.pos.z }, this._lookDir(), REACH_DISTANCE);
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
          if (this.player.mode === 'survival') {
            const drop = getBlockDrop(blockId, sel?.id);
            if (drop) this.drops.spawn(drop.id, drop.count, x + 0.5, y + 0.4, z + 0.5);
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

    // Entities & Particles
    this.mobs.update(dt, this.player, this.sky.isNight());
    this.drops.update(dt, this.player, (id, count) => {
      const rem = this.inventory.addItem(id, count);
      if (rem < count) this.sound.playClick();
      return rem;
    });
    this.particles.update(dt);

    // Held item bob, swing & ambient lighting match
    this._updateHeldItem();
    if (this.handItemMat) {
      const s = Math.max(0.35, Math.min(1.0, this.sky.skyIntensity + 0.12));
      this.handItemMat.color.setRGB(s, s, s);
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
    this.handGroup.position.set(0.46 + bobX, -0.36 - bobY + swingRot * 0.12, -0.92 - swingRot * 0.14);
    this.handGroup.rotation.set(-swingRot * 0.7, swingRot * 0.3, swingRot * 0.25);

    // Render world + hand overlay
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.renderer.clearDepth();
    this.renderer.render(this.handScene, this.handCam);

    // HUD refresh
    this.ui.updateHUD(dt);

    // Auto-save every 30s
    this.autoSaveTimer -= dt;
    if (this.autoSaveTimer <= 0) {
      this.autoSaveTimer = 30;
      this.saveCurrentWorld();
    }
  }
}

new MinecraftNeonApp();
