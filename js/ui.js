import { BIOME_LABELS, BLOCK, DAY_TICKS, DIMENSION, ITEM, NAME_TO_ID } from './constants.js';
import { getAllPlaceableAndItems, getArmorInfo, getCreativeCategory, getDef, getMaxStack } from './blocks.js';
import { craftFromInventory, getCraftableRecipes, matchRecipe } from './crafting.js';
import { deleteWorld, exportWorldToMcNeon, importWorldFromMcNeon, listWorlds, loadWorld, saveWorld } from './storage.js';
import { SKIN_PRESETS, buildInviteUrl, generateQrMatrix, normalizeRoomCode } from './net-protocol.js';
import { renderSkinPreviewDataUrl } from './remote-players.js';
import { HUD_ICONS, EFFECT_LABELS } from './hud-icons.js';
import {
  ENCHANTS,
  applyEnchantOffer,
  computeAnvilResult,
  countNearbyBookshelves,
  formatEnchantTooltip,
  generateEnchantOffers,
} from './enchanting.js';
import {
  BEACON_PAYMENT_IDS,
  BEACON_POWERS,
  computeSmithingResult,
  evaluateBeaconPyramid,
} from './endgame.js';
import {
  applyArmorTrim,
  oxidizeCopperBlock,
} from './trails-trials.js';
import { locateFeature } from './living-world.js';
import { ADVANCEMENTS, ADVANCEMENT_TABS } from './advancements.js';
import { applyDomI18n, detectLanguage, getLanguage, getLocalizedBiomeName, getLocalizedItemName, getLocalizedMobName, setLanguage, t } from './i18n.js';
import { SKIN_PRESETS as STUDIO_SKINS, loadSavedSkin, saveSkin } from './skin-studio.js';

const TITLE_SPLASHES = [
  'Now running on WebGPU!',
  'Chunks all the way down!',
  'Zero npm dependencies!',
  'Watch out for the Warden!',
  '16x16x16 subchunks!',
  'Also try Terraria!',
  'Do not dig straight down!',
  '38 bytes per vertex!',
  'Mind the Creaking!',
  'Bring a water bucket!',
];

export class UIManager {
  constructor(app) {
    this.app = app;
    this.activeModal = null; // null | 'inventory' | 'crafting' | 'furnace' | 'chest' | 'pause' | 'settings' | 'death' | 'worlds' | 'chat'
    this.cursorItem = null; // picked-up slot item for click/tap transfer
    this.craftGrid2 = new Array(4).fill(null);
    this.craftGrid3 = new Array(9).fill(null);
    this.activeFurnace = null;
    this.activeChest = null;
    this.activeChestPos = null;
    this.activeChestIsShulker = false;
    this.activeEnchantPos = null;
    this.enchantItem = null;
    this.enchantLapis = null;
    this.anvilLeft = null;
    this.anvilRight = null;
    this.activeBrewStand = null;
    this.smithTemplate = null;
    this.smithBase = null;
    this.smithAddition = null;
    this.activeBeacon = null;
    this.beaconPay = null;
    this.beaconSelectedPower = 'speed';
    this.lastEffectsHash = '';
    this.lastBossHash = '';
    this.lastOffhandHash = '';
    this.chatOpen = false;
    this.playerListVisible = false;
    this.creativeFilter = '';
    this.creativeCategory = 'all';
    this.debugVisible = false;
    this.lastHotbarHash = '';
    this.lastStatsHash = '';
    this.lastMpBadgeHash = '';
    this.lastCompassHash = '';
    this.lastWailaHash = '';
    this.toastTimer = 0;

    this._cacheEls();
    this._bindEvents();
    this._pickTitleSplash();
    this.renderSkinPicker();
    this.applyTouchVisibility();
    this.renderCreativeCatalog();
  }

  _pickTitleSplash() {
    const el = document.getElementById('title-splash');
    if (!el) return;
    const idx = Math.floor(Math.random() * TITLE_SPLASHES.length);
    el.textContent = TITLE_SPLASHES[idx];
  }

  _cacheEls() {
    this.els = {
      titleScreen: document.getElementById('title-screen'),
      worldsModal: document.getElementById('worlds-modal'),
      worldList: document.getElementById('world-list'),
      hud: document.getElementById('hud'),
      hotbar: document.getElementById('hotbar'),
      offhandSlot: document.getElementById('offhand-slot'),
      glideIndicator: document.getElementById('glide-indicator'),
      hearts: document.getElementById('hearts-bar'),
      armor: document.getElementById('armor-bar'),
      hunger: document.getElementById('hunger-bar'),
      air: document.getElementById('air-bar'),
      xpFill: document.getElementById('xp-fill'),
      xpLevel: document.getElementById('xp-level'),
      itemToast: document.getElementById('item-toast'),
      tutorialToast: document.getElementById('tutorial-toast'),
      tutorialToastText: document.getElementById('tutorial-toast-text'),
      mineBarWrap: document.getElementById('mine-bar-wrap'),
      mineBarFill: document.getElementById('mine-bar-fill'),
      damageFlash: document.getElementById('damage-flash'),
      underwaterOverlay: document.getElementById('underwater-overlay'),
      lavaOverlay: document.getElementById('lava-overlay'),
      portalOverlay: document.getElementById('portal-overlay'),
      sleepOverlay: document.getElementById('sleep-overlay'),
      darknessOverlay: document.getElementById('darkness-overlay'),
      bossBar: document.getElementById('boss-bar'),
      bossBarTitle: document.getElementById('boss-bar-title'),
      bossBarFill: document.getElementById('boss-bar-fill'),
      effectsBar: document.getElementById('effects-bar'),
      chargeBarWrap: document.getElementById('charge-bar-wrap'),
      chargeBarFill: document.getElementById('charge-bar-fill'),
      spyglassOverlay: document.getElementById('spyglass-overlay'),
      compassBar: document.getElementById('compass-bar'),
      wailaPill: document.getElementById('waila-pill'),
      mapModal: document.getElementById('map-modal'),
      worldMapCanvas: document.getElementById('world-map-canvas'),
      mapWaypointList: document.getElementById('map-waypoint-list'),
      tradeModal: document.getElementById('trade-modal'),
      tradeList: document.getElementById('trade-list'),
      enchantModal: document.getElementById('enchant-modal'),
      enchantBooks: document.getElementById('enchant-books'),
      enchantItemSlot: document.getElementById('enchant-item-slot'),
      enchantLapisSlot: document.getElementById('enchant-lapis-slot'),
      enchantOffers: document.getElementById('enchant-offers'),
      enchantInv: document.getElementById('enchant-inv'),
      anvilModal: document.getElementById('anvil-modal'),
      anvilRename: document.getElementById('anvil-rename'),
      anvilLeftSlot: document.getElementById('anvil-left-slot'),
      anvilRightSlot: document.getElementById('anvil-right-slot'),
      anvilOutSlot: document.getElementById('anvil-out-slot'),
      anvilCost: document.getElementById('anvil-cost'),
      anvilInv: document.getElementById('anvil-inv'),
      brewingModal: document.getElementById('brewing-modal'),
      brewFuelCharges: document.getElementById('brew-fuel-charges'),
      brewFuelSlot: document.getElementById('brew-fuel-slot'),
      brewIngSlot: document.getElementById('brew-ing-slot'),
      brewProgressFill: document.getElementById('brew-progress-fill'),
      brewB0: document.getElementById('brew-b0'),
      brewB1: document.getElementById('brew-b1'),
      brewB2: document.getElementById('brew-b2'),
      brewInv: document.getElementById('brew-inv'),
      endVictoryModal: document.getElementById('end-victory-modal'),
      endVictoryStats: document.getElementById('end-victory-stats'),
      smithingModal: document.getElementById('smithing-modal'),
      smithTemplate: document.getElementById('smith-template'),
      smithBase: document.getElementById('smith-base'),
      smithAddition: document.getElementById('smith-addition'),
      smithOut: document.getElementById('smith-out'),
      smithInv: document.getElementById('smith-inv'),
      beaconModal: document.getElementById('beacon-modal'),
      beaconTierInfo: document.getElementById('beacon-tier-info'),
      beaconPowers: document.getElementById('beacon-powers'),
      beaconSecondaryRow: document.getElementById('beacon-secondary-row'),
      beaconPaySlot: document.getElementById('beacon-pay-slot'),
      btnBeaconActivate: document.getElementById('btn-beacon-activate'),
      beaconInv: document.getElementById('beacon-inv'),
      paletteModal: document.getElementById('palette-modal'),
      paletteSearch: document.getElementById('palette-search'),
      paletteList: document.getElementById('palette-list'),
      galleryModal: document.getElementById('gallery-modal'),
      galleryLightbox: document.getElementById('gallery-lightbox'),
      galleryLightboxImg: document.getElementById('gallery-lightbox-img'),
      galleryLightboxCap: document.getElementById('gallery-lightbox-cap'),
      debugOverlay: document.getElementById('debug-overlay'),
      chatLog: document.getElementById('chat-log'),
      chatInputWrap: document.getElementById('chat-input-wrap'),
      chatInput: document.getElementById('chat-input'),
      touchControls: document.getElementById('touch-controls'),
      inventoryModal: document.getElementById('inventory-modal'),
      invArmorSlots: document.getElementById('inv-armor-slots'),
      invOffhandSlot: document.getElementById('inv-offhand-slot'),
      invCraft2: document.getElementById('inv-craft-2'),
      invCraft2Out: document.getElementById('inv-craft-2-out'),
      invMainSlots: document.getElementById('inv-main-slots'),
      invHotbarSlots: document.getElementById('inv-hotbar-slots'),
      invRecipeBook: document.getElementById('inv-recipe-book'),
      creativePanel: document.getElementById('creative-panel'),
      creativeSearch: document.getElementById('creative-search'),
      creativeCatalog: document.getElementById('creative-catalog'),
      survivalPanel: document.getElementById('survival-panel'),
      craftingModal: document.getElementById('crafting-modal'),
      craft3Grid: document.getElementById('craft-3-grid'),
      craft3Out: document.getElementById('craft-3-out'),
      craft3Recipes: document.getElementById('craft-3-recipes'),
      craft3Inv: document.getElementById('craft-3-inv'),
      furnaceModal: document.getElementById('furnace-modal'),
      furnaceIn: document.getElementById('furnace-in'),
      furnaceFuel: document.getElementById('furnace-fuel'),
      furnaceOut: document.getElementById('furnace-out'),
      furnaceFlame: document.getElementById('furnace-flame'),
      furnaceArrow: document.getElementById('furnace-arrow'),
      furnaceInv: document.getElementById('furnace-inv'),
      chestModal: document.getElementById('chest-modal'),
      chestGrid: document.getElementById('chest-grid'),
      chestInv: document.getElementById('chest-inv'),
      pauseModal: document.getElementById('pause-modal'),
      pauseMpInfo: document.getElementById('pause-mp-info'),
      btnOpenOnline: document.getElementById('btn-open-online'),
      btnCopyInvite: document.getElementById('btn-copy-invite'),
      btnShareQr: document.getElementById('btn-share-qr'),
      btnToggleVoice: document.getElementById('btn-toggle-voice'),
      btnTogglePvp: document.getElementById('btn-toggle-pvp'),
      btnSaveWorld: document.getElementById('btn-save-world'),
      btnToggleMode: document.getElementById('btn-toggle-mode'),
      btnQuitTitle: document.getElementById('btn-quit-title'),
      mpModal: document.getElementById('mp-modal'),
      mpNickname: document.getElementById('mp-nickname'),
      mpSkinPicker: document.getElementById('mp-skin-picker'),
      mpStatusBar: document.getElementById('mp-status-bar'),
      mpServerList: document.getElementById('mp-server-list'),
      mpJoinCode: document.getElementById('mp-join-code'),
      mpJoinPass: document.getElementById('mp-join-pass'),
      mpHudBadge: document.getElementById('mp-hud-badge'),
      playerListOverlay: document.getElementById('player-list-overlay'),
      settingsModal: document.getElementById('settings-modal'),
      deathScreen: document.getElementById('death-screen'),
      deathScore: document.getElementById('death-score'),
      cursorItemEl: document.getElementById('cursor-item'),
    };
  }

  _bindEvents() {
    // Title screen buttons
    document.getElementById('btn-play-survival')?.addEventListener('click', () => {
      this.app.sound.unlock();
      this.app.sound.playClick();
      this.app.startQuickWorld('survival');
    });
    document.getElementById('btn-play-creative')?.addEventListener('click', () => {
      this.app.sound.unlock();
      this.app.sound.playClick();
      this.app.startQuickWorld('creative');
    });
    document.getElementById('btn-worlds-open')?.addEventListener('click', () => {
      this.app.sound.unlock();
      this.app.sound.playClick();
      this.openWorldsModal();
    });
    document.getElementById('btn-mp-open')?.addEventListener('click', () => {
      this.app.sound.unlock();
      this.app.sound.playClick();
      this.openMultiplayerModal();
    });
    document.getElementById('btn-mp-back')?.addEventListener('click', () => this.closeAllModals(false));
    document.getElementById('btn-mp-refresh')?.addEventListener('click', () => this.refreshServerList());
    document.querySelectorAll('[data-mp-tab]').forEach((btn) => {
      btn.addEventListener('click', () => this.switchMpTab(btn.dataset.mpTab));
    });
    this.els.mpJoinCode?.addEventListener('input', () => {
      this.els.mpJoinCode.value = normalizeRoomCode(this.els.mpJoinCode.value);
    });
    document.getElementById('btn-mp-join')?.addEventListener('click', async () => {
      this._syncProfileFromUI();
      const code = normalizeRoomCode(this.els.mpJoinCode?.value);
      const pass = this.els.mpJoinPass?.value || '';
      await this._runMpAction(() => this.app.joinOnlineRoom(code, pass));
    });
    document.getElementById('btn-mp-host')?.addEventListener('click', async () => {
      this._syncProfileFromUI();
      const name = document.getElementById('mp-host-name')?.value?.trim() || t('default_server_name');
      const seedRaw = document.getElementById('mp-host-seed')?.value?.trim();
      const seed = seedRaw ? seedRaw : Math.floor(Math.random() * 999999);
      const mode = document.getElementById('mp-host-mode')?.value || 'survival';
      const worldType = document.getElementById('mp-host-type')?.value || 'default';
      const maxPlayers = parseInt(document.getElementById('mp-host-max')?.value || '8', 10);
      const password = document.getElementById('mp-host-pass')?.value || '';
      const isPublic = Boolean(document.getElementById('mp-host-public')?.checked);
      const pvp = Boolean(document.getElementById('mp-host-pvp')?.checked);
      await this._runMpAction(() => this.app.hostNewOnlineWorld({ name, seed, mode, worldType, maxPlayers, password, isPublic, pvp }));
    });
    this.els.mpHudBadge?.addEventListener('click', () => {
      this.setPlayerListVisible(!this.playerListVisible);
    });
    this.els.btnOpenOnline?.addEventListener('click', async () => {
      this.closeAllModals(true);
      try {
        await this.app.openCurrentWorldOnline();
      } catch (err) {
        this.addChat(`Online failed: ${err.message || err}`, 'err');
      }
    });
    this.els.btnCopyInvite?.addEventListener('click', () => this.copyInviteLink());
    this.els.btnShareQr?.addEventListener('click', () => this.openQrModal());
    document.getElementById('btn-qr-copy')?.addEventListener('click', () => this.copyInviteLink());
    this.els.btnToggleVoice?.addEventListener('click', async () => {
      if (!this.app.mp.isActive()) return;
      try {
        this.app.sound.unlock();
        const on = await this.app.mp.toggleProximityVoice(this.app.sound.ctx);
        this.els.btnToggleVoice.textContent = `3D Voice Chat: ${on ? 'ON' : 'OFF'}`;
        this.addChat(on ? '3D Proximity Voice Chat enabled (max 36 blocks).' : '3D Proximity Voice Chat muted.', 'sys');
      } catch (err) {
        this.addChat(`Voice chat failed: ${err?.message || err}`, 'err');
      }
    });
    document.getElementById('btn-title-skin')?.addEventListener('click', () => {
      this.app.sound.unlock();
      this.app.sound.playClick();
      this.openSkinStudio();
    });
    document.getElementById('btn-title-controls')?.addEventListener('click', () => {
      this.app.sound.unlock();
      this.app.sound.playClick();
      this.openModal('controls');
    });
    document.getElementById('controls-modal')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.closeAllModals(false);
    });
    document.getElementById('btn-pause-adv')?.addEventListener('click', () => this.openAdvancements());
    document.getElementById('btn-pause-skin')?.addEventListener('click', () => this.openSkinStudio());
    document.getElementById('btn-import-mcneon')?.addEventListener('click', () => {
      document.getElementById('mcneon-file-input')?.click();
    });
    document.getElementById('mcneon-file-input')?.addEventListener('change', async (e) => {
      const file = e.target?.files?.[0];
      if (!file) return;
      try {
        const record = await importWorldFromMcNeon(file);
        await saveWorld(record);
        this.addChat(`Imported world "${record.name}" (.mcneon).`, 'sys');
        this.openWorldsModal();
      } catch (err) {
        this.addChat(`Import failed: ${err?.message || err}`, 'err');
      }
      e.target.value = '';
    });
    this.els.btnTogglePvp?.addEventListener('click', () => {
      if (!this.app.mp.isHost()) return;
      const next = !this.app.mp.roomMeta.pvp;
      this.app.mp.setPvp(next);
      this.els.btnTogglePvp.textContent = `PvP: ${next ? 'ON' : 'OFF'}`;
      this.app.mp.sendChat(`[Server] PvP is now ${next ? 'ENABLED' : 'DISABLED'}.`);
    });
    document.getElementById('btn-title-settings')?.addEventListener('click', () => {
      this.app.sound.unlock();
      this.app.sound.playClick();
      this.openModal('settings');
    });
    document.getElementById('btn-gallery-open')?.addEventListener('click', () => {
      this.app.sound.unlock();
      this.app.sound.playClick();
      this.openModal('gallery');
    });
    this.els.galleryModal?.querySelectorAll('.gallery-card').forEach((card) => {
      card.addEventListener('click', () => {
        const img = card.querySelector('img');
        const cap = card.querySelector('figcaption');
        if (!img || !this.els.galleryLightbox) return;
        this.els.galleryLightboxImg.src = img.src;
        this.els.galleryLightboxImg.alt = img.alt;
        this.els.galleryLightboxCap.textContent = cap?.textContent || '';
        this.els.galleryLightbox.classList.remove('hidden');
      });
    });
    this.els.galleryLightbox?.addEventListener('click', () => {
      this.els.galleryLightbox.classList.add('hidden');
    });

    // Worlds modal
    document.getElementById('btn-worlds-back')?.addEventListener('click', () => this.closeAllModals());
    document.getElementById('btn-create-world')?.addEventListener('click', () => {
      const name = document.getElementById('new-world-name')?.value?.trim() || t('default_world_name');
      const seedRaw = document.getElementById('new-world-seed')?.value?.trim();
      const seed = seedRaw ? seedRaw : Math.floor(Math.random() * 999999);
      const mode = document.getElementById('new-world-mode')?.value || 'survival';
      const worldType = document.getElementById('new-world-type')?.value || 'default';
      const keepInventory = document.getElementById('new-world-keep-inv')?.checked ?? true;
      const bonusChest = document.getElementById('new-world-bonus-chest')?.checked ?? true;
      this.app.sound.unlock();
      this.app.createAndStartWorld({ name, seed, mode, worldType, keepInventory, bonusChest });
    });

    // Creative category tabs
    document.querySelectorAll('.creative-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.creativeCategory = btn.dataset.creativeCat || 'all';
        document.querySelectorAll('.creative-tab').forEach((b) => b.classList.toggle('active', b === btn));
        this.renderCreativeCatalog();
      });
    });

    // Starter guide dismiss button
    document.getElementById('btn-tut-dismiss')?.addEventListener('click', () => {
      this.dismissTutorial();
    });

    // Modal close buttons
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeAllModals());
    });

    // Pause menu
    document.getElementById('btn-resume')?.addEventListener('click', () => this.closeAllModals());
    document.getElementById('btn-save-world')?.addEventListener('click', async () => {
      await this.app.saveCurrentWorld();
      this.addChat('World saved.', 'sys');
      this.closeAllModals();
    });
    document.getElementById('btn-pause-settings')?.addEventListener('click', () => this.openModal('settings'));
    document.getElementById('btn-toggle-mode')?.addEventListener('click', () => {
      const next = this.app.player.mode === 'survival' ? 'creative' : 'survival';
      this.app.setGameMode(next);
      this.addChat(`Gamemode switched to ${next}.`, 'sys');
      this.closeAllModals();
    });
    document.getElementById('btn-quit-title')?.addEventListener('click', async () => {
      if (this.app.mp.isHost()) {
        await this.app.saveCurrentWorld();
        await this.app.mp.leave(true);
      } else if (this.app.mp.isClient()) {
        await this.app.mp.leave(false);
      } else {
        await this.app.saveCurrentWorld();
      }
      this.app.returnToTitle();
    });

    // Death screen
    document.getElementById('btn-respawn')?.addEventListener('click', () => {
      this.app.respawnPlayer();
      this.closeAllModals();
    });
    document.getElementById('btn-death-title')?.addEventListener('click', () => this.app.returnToTitle());

    // Settings controls
    const bindRange = (id, valId, prop, fmt, onChange) => {
      const el = document.getElementById(id);
      const out = document.getElementById(valId);
      if (!el) return;
      el.value = this.app.settings[prop];
      if (out) out.textContent = fmt(this.app.settings[prop]);
      el.addEventListener('input', () => {
        const v = Number(el.value);
        this.app.settings[prop] = v;
        if (out) out.textContent = fmt(v);
        onChange?.(v);
        this.app.saveSettings();
      });
    };
    const formatRenderDist = (v) => t('chunks_unit', { count: v });
    bindRange('set-render-dist', 'val-render-dist', 'renderDistance', formatRenderDist, () => {
      this.app.settings.userEditedRd = true;
      this.app._syncCameraFar?.();
    });
    bindRange('set-fov', 'val-fov', 'fov', (v) => `${v}°`, (v) => {
      this.app.camera.fov = v;
      this.app.camera.updateProjectionMatrix();
    });
    bindRange('set-sens', 'val-sens', 'sensitivity', (v) => `${v.toFixed(1)}x`, (v) => {
      this.app.controls.sensitivity = 0.0024 * v;
    });
    bindRange('set-vol', 'val-vol', 'volume', (v) => `${Math.round(v * 100)}%`, (v) => {
      this.app.sound.setVolume(v);
    });
    const touchSel = document.getElementById('set-touch');
    if (touchSel) {
      touchSel.value = this.app.settings.touchMode;
      touchSel.addEventListener('change', () => {
        this.app.settings.touchMode = touchSel.value;
        this.applyTouchVisibility();
        this.app.saveSettings();
      });
    }
    const autoJumpToggle = document.getElementById('set-auto-jump');
    if (autoJumpToggle) {
      autoJumpToggle.checked = this.app.settings.autoJump !== false;
      autoJumpToggle.addEventListener('change', () => {
        this.app.settings.autoJump = autoJumpToggle.checked;
        this.app.saveSettings();
      });
    }
    const keepInvToggle = document.getElementById('set-keep-inv');
    if (keepInvToggle) {
      keepInvToggle.checked = this.app.settings.keepInventory !== false;
      keepInvToggle.addEventListener('change', () => {
        this.app.settings.keepInventory = keepInvToggle.checked;
        if (this.app.worldMeta) this.app.worldMeta.keepInventory = keepInvToggle.checked;
        this.app.saveSettings();
      });
    }
    const aoToggle = document.getElementById('set-ao');
    if (aoToggle) {
      aoToggle.checked = this.app.settings.smoothAO;
      aoToggle.addEventListener('change', () => {
        this.app.settings.smoothAO = aoToggle.checked;
        this.app.settings.userEditedAo = true;
        this.app.markAllChunksDirty();
        this.app.saveSettings();
      });
    }
    const dhToggle = document.getElementById('set-dh');
    if (dhToggle) {
      dhToggle.checked = this.app.settings.distantHorizons;
      dhToggle.addEventListener('change', () => {
        this.app.settings.distantHorizons = dhToggle.checked;
        this.app.distantHorizons.enabled = dhToggle.checked;
        this.app.distantHorizons.lastCx = 1e9;
        this.app.saveSettings();
      });
    }
    const rgbToggle = document.getElementById('set-rgb');
    if (rgbToggle) {
      rgbToggle.checked = this.app.settings.rgbLighting;
      rgbToggle.addEventListener('change', () => {
        this.app.settings.rgbLighting = rgbToggle.checked;
        this.app.saveSettings();
      });
    }
    const musicToggle = document.getElementById('set-music');
    if (musicToggle) {
      musicToggle.checked = this.app.settings.musicEnabled;
      musicToggle.addEventListener('change', () => {
        this.app.settings.musicEnabled = musicToggle.checked;
        this.app.sound.setMusicEnabled(musicToggle.checked);
        this.app.saveSettings();
      });
    }

    // Settings: Graphics Preset, Renderer, RU/EN Language, Touch HUD Scale/Opacity/Left-Handed
    const gfxSel = document.getElementById('set-gfx');
    if (gfxSel) {
      gfxSel.value = this.app.settings.graphicsPreset || 'vibrant';
      gfxSel.addEventListener('change', () => {
        this.app.applyGraphicsPreset?.(gfxSel.value, true);
        this.addChat(`Graphics preset: ${gfxSel.value}`, 'sys');
      });
    }
    const renSel = document.getElementById('set-renderer');
    if (renSel) {
      renSel.value = this.app.settings.rendererPref || 'auto';
      const ensureRenNote = (msg) => {
        let note = document.getElementById('set-renderer-note');
        if (!note) {
          note = document.createElement('div');
          note.id = 'set-renderer-note';
          note.className = 'setting-note';
          note.style.cssText = 'font-size:11px;font-weight:700;color:#0d4f58;padding:2px 0 4px;text-align:right;';
          renSel.closest('.setting-row')?.after(note);
        }
        note.textContent = msg;
      };
      const syncRenNote = () => {
        const active = (this.app.rendererBackend || 'initializing').toUpperCase();
        ensureRenNote(t('ren_active_note', { backend: active }));
      };
      this._syncRendererNote = syncRenNote;
      syncRenNote();
      renSel.addEventListener('change', () => {
        this.app.settings.rendererPref = renSel.value;
        this.app.saveSettings();
        const active = (this.app.rendererBackend || 'initializing').toUpperCase();
        const msg = t('ren_reload_note', { backend: active, pref: renSel.value });
        this.addChat(msg, 'sys');
        ensureRenNote(msg);
      });
    }
    const syncLocalizedSettings = () => {
      const rdOut = document.getElementById('val-render-dist');
      if (rdOut) rdOut.textContent = formatRenderDist(this.app.settings.renderDistance);
      this._syncRendererNote?.();
    };
    const langSel = document.getElementById('set-lang');
    detectLanguage(this.app.settings.language || 'auto');
    applyDomI18n();
    syncLocalizedSettings();
    if (langSel) {
      langSel.value = this.app.settings.language || 'auto';
      langSel.addEventListener('change', () => {
        this.app.settings.language = langSel.value;
        setLanguage(langSel.value);
        applyDomI18n();
        syncLocalizedSettings();
        this.app.saveSettings();
      });
    }
    const hudScaleEl = document.getElementById('set-hud-scale');
    const hudScaleVal = document.getElementById('val-hud-scale');
    const hudOpEl = document.getElementById('set-hud-opacity');
    const hudOpVal = document.getElementById('val-hud-opacity');
    const leftEl = document.getElementById('set-left-handed');
    this.applyTouchHudPrefs();
    if (hudScaleEl) {
      hudScaleEl.value = String(this.app.settings.hudScale ?? 1.0);
      if (hudScaleVal) hudScaleVal.textContent = `${Math.round((this.app.settings.hudScale ?? 1.0) * 100)}%`;
      hudScaleEl.addEventListener('input', () => {
        this.app.settings.hudScale = parseFloat(hudScaleEl.value) || 1.0;
        if (hudScaleVal) hudScaleVal.textContent = `${Math.round(this.app.settings.hudScale * 100)}%`;
        this.applyTouchHudPrefs();
        this.app.saveSettings();
      });
    }
    if (hudOpEl) {
      hudOpEl.value = String(this.app.settings.hudOpacity ?? 0.88);
      if (hudOpVal) hudOpVal.textContent = `${Math.round((this.app.settings.hudOpacity ?? 0.88) * 100)}%`;
      hudOpEl.addEventListener('input', () => {
        this.app.settings.hudOpacity = parseFloat(hudOpEl.value) || 0.88;
        if (hudOpVal) hudOpVal.textContent = `${Math.round(this.app.settings.hudOpacity * 100)}%`;
        this.applyTouchHudPrefs();
        this.app.saveSettings();
      });
    }
    if (leftEl) {
      leftEl.checked = Boolean(this.app.settings.leftHanded);
      leftEl.addEventListener('change', () => {
        this.app.settings.leftHanded = leftEl.checked;
        this.applyTouchHudPrefs();
        this.app.saveSettings();
      });
    }

    // 1.0 Mobile Quick Action buttons (F5 Camera, Advancements, Photo Mode)
    document.getElementById('btn-f5')?.addEventListener('click', () => this.app.cycleCameraMode?.());
    document.getElementById('btn-adv')?.addEventListener('click', () => this.toggleAdvancementsModal());
    document.getElementById('btn-photo')?.addEventListener('click', () => this.app.capturePhotoModeScreenshot?.());
    document.getElementById('btn-skin-save')?.addEventListener('click', () => this._saveCustomSkinFromModal());
    document.getElementById('btn-run-bench')?.addEventListener('click', () => {
      this.app.runMobileBenchmark?.(20);
    });
    document.getElementById('btn-bench-rerun')?.addEventListener('click', () => {
      document.getElementById('bench-modal')?.classList.add('hidden');
      this.app.runMobileBenchmark?.(20);
    });
    document.getElementById('btn-bench-copy')?.addEventListener('click', async () => {
      const text = document.getElementById('bench-json-out')?.textContent || '';
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        this.addChat(t('bench_copied'), 'sys');
      } catch {
        this.addChat(t('bench_copy_fail'), 'sys');
      }
    });

    // World Map events
    this.els.worldMapCanvas?.addEventListener('click', (e) => {
      const pt = this.app.worldMap.screenToWorld(this.els.worldMapCanvas, e.clientX, e.clientY, this.app.player);
      this.app.worldMap.addWaypoint(`Pin ${this.app.worldMap.waypoints.length + 1}`, pt.x, pt.z, '#ffe873');
      this.renderMapModal();
    });
    document.getElementById('btn-map-zoom-in')?.addEventListener('click', () => {
      this.app.worldMap.zoom = Math.max(1, this.app.worldMap.zoom / 2);
      this.renderMapModal();
    });
    document.getElementById('btn-map-zoom-out')?.addEventListener('click', () => {
      this.app.worldMap.zoom = Math.min(4, this.app.worldMap.zoom * 2);
      this.renderMapModal();
    });
    document.getElementById('btn-map-pin')?.addEventListener('click', () => {
      this.app.worldMap.addWaypoint(`Home ${this.app.worldMap.waypoints.length + 1}`, this.app.player.pos.x, this.app.player.pos.z, '#5eb355');
      this.renderMapModal();
    });
    document.getElementById('btn-map-clear')?.addEventListener('click', () => {
      this.app.worldMap.clearWaypoints();
      this.renderMapModal();
    });

    // Command Palette search
    this.els.paletteSearch?.addEventListener('input', () => {
      this.renderPaletteModal(this.els.paletteSearch.value.trim().toLowerCase());
    });
    this.els.anvilRename?.addEventListener('input', () => {
      if (this.activeModal === 'anvil') this.renderAnvilModal();
    });
    document.getElementById('btn-end-return')?.addEventListener('click', () => {
      this.closeAllModals(true);
      this.app.enterDimension(DIMENSION.OVERWORLD);
    });
    document.getElementById('btn-end-stay')?.addEventListener('click', () => {
      this.closeAllModals(true);
    });

    // Creative search
    this.els.creativeSearch?.addEventListener('input', () => {
      this.creativeFilter = this.els.creativeSearch.value.trim().toLowerCase();
      this.renderCreativeCatalog();
    });

    // Chat submit
    this.els.chatInput?.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        const txt = this.els.chatInput.value.trim();
        this.els.chatInput.value = '';
        this.closeChat();
        if (txt) this.handleChatSubmit(txt);
      } else if (e.key === 'Escape') {
        this.els.chatInput.value = '';
        this.closeChat();
      }
    });

    // Floating cursor item follows mouse pointer
    window.addEventListener('mousemove', (e) => {
      if (this.cursorItem) {
        this.els.cursorItemEl.style.left = `${e.clientX + 12}px`;
        this.els.cursorItemEl.style.top = `${e.clientY + 12}px`;
      }
    });
  }

  applyTouchVisibility() {
    const mode = this.app.settings.touchMode;
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const show = mode === 'on' || (mode === 'auto' && isTouch);
    this.els.touchControls?.classList.toggle('touch-enabled', show);
    this.applyTouchHudPrefs();
  }

  applyTouchHudPrefs() {
    const tc = this.els.touchControls;
    if (!tc) return;
    tc.style.setProperty('--hud-scale', String(this.app.settings.hudScale ?? 1.0));
    tc.style.setProperty('--hud-opacity', String(this.app.settings.hudOpacity ?? 0.88));
    tc.classList.toggle('left-handed', Boolean(this.app.settings.leftHanded));
  }

  resetAdvancementToast() {
    this._advToastQueue = [];
    this._advToastActive = false;
    this._advToastShown = new Set();
    clearTimeout(this._advToastTimer);
    document.getElementById('adv-toast')?.classList.add('hidden');
  }

  showAdvancementToast(adv) {
    const toast = document.getElementById('adv-toast');
    if (!toast || !adv) return;
    if (!this._advToastShown) this._advToastShown = new Set();
    if (!this._advToastQueue) this._advToastQueue = [];
    if (adv.id && this._advToastShown.has(adv.id)) return;
    if (adv.id) this._advToastShown.add(adv.id);
    this._advToastQueue.push(adv);
    if (!this._advToastActive) this._flushAdvancementToast();
  }

  _flushAdvancementToast() {
    const toast = document.getElementById('adv-toast');
    if (!toast || !this._advToastQueue || this._advToastQueue.length === 0) {
      this._advToastActive = false;
      return;
    }
    this._advToastActive = true;
    const adv = this._advToastQueue.shift();
    const isRu = getLanguage() === 'ru';
    const titleEl = document.getElementById('adv-toast-title');
    const descEl = document.getElementById('adv-toast-desc');
    if (titleEl) titleEl.textContent = isRu ? (adv.titleRu || adv.title) : adv.title;
    if (descEl) descEl.textContent = isRu ? (adv.descRu || adv.desc) : adv.desc;
    toast.classList.remove('hidden');
    clearTimeout(this._advToastTimer);
    this._advToastTimer = setTimeout(() => {
      toast.classList.add('hidden');
      this._advToastTimer = setTimeout(() => this._flushAdvancementToast(), 380);
    }, 3400);
  }

  openAdvancements() {
    const modal = document.getElementById('adv-modal');
    if (modal && modal.classList.contains('hidden')) {
      this.toggleAdvancementsModal();
    }
  }

  toggleAdvancementsModal() {
    const modal = document.getElementById('adv-modal');
    if (!modal) return;
    if (!modal.classList.contains('hidden')) {
      this.closeAllModals(true);
      return;
    }
    this.closeAllModals(false);
    this.activeModal = 'advancements';
    this.app.controls.setEnabled(false);
    this.app.controls.exitPointerLock();
    this._activeAdvTab = this._activeAdvTab || 'story';
    this.renderAdvancementsModal();
    modal.classList.remove('hidden');
  }

  renderAdvancementsModal() {
    const tabsEl = document.getElementById('adv-tabs');
    const gridEl = document.getElementById('adv-grid');
    const headEl = document.getElementById('adv-modal-head');
    if (!tabsEl || !gridEl) return;
    const isRu = getLanguage() === 'ru';
    const prog = this.app.advancements?.getProgress?.() || { unlocked: 0, total: ADVANCEMENTS.length, pct: 0 };
    if (headEl) headEl.textContent = `${t('advancements')} (${prog.unlocked}/${prog.total} • ${prog.pct}%)`;
    tabsEl.innerHTML = '';
    for (const tab of ADVANCEMENT_TABS) {
      const btn = document.createElement('button');
      btn.className = `mc-btn sm${this._activeAdvTab === tab.id ? ' green' : ''}`;
      btn.textContent = isRu ? tab.titleRu : tab.title;
      btn.addEventListener('click', () => {
        this._activeAdvTab = tab.id;
        this.renderAdvancementsModal();
      });
      tabsEl.appendChild(btn);
    }
    gridEl.innerHTML = '';
    const list = ADVANCEMENTS.filter((a) => a.tab === this._activeAdvTab);
    for (const adv of list) {
      const done = this.app.advancements?.has?.(adv.id);
      const card = document.createElement('div');
      card.className = `adv-card${done ? ' done' : ''}`;
      card.innerHTML = `<div class="adv-c-title">${this._escape(isRu ? adv.titleRu : adv.title)} ${done ? '[OK]' : ''}</div>
        <div class="adv-c-desc">${this._escape(isRu ? adv.descRu : adv.desc)} (+${adv.xp} XP)</div>`;
      gridEl.appendChild(card);
    }
  }

  openSkinStudio() {
    const modal = document.getElementById('skin-modal');
    if (!modal) return;
    this.closeAllModals(false);
    this.activeModal = 'skin';
    this.app.controls.setEnabled(false);
    this.app.controls.exitPointerLock();
    const cur = loadSavedSkin();
    const grid = document.getElementById('skin-presets-grid');
    if (grid) {
      grid.innerHTML = '';
      for (const p of STUDIO_SKINS) {
        const label = t(`skin_preset_${p.id}`);
        const displayName = label === `skin_preset_${p.id}` ? p.name : label;
        const card = document.createElement('div');
        card.className = `skin-card${cur.id === p.id ? ' active' : ''}`;
        card.innerHTML = `<div>${this._escape(displayName)}</div>
          <div class="skin-swatch-row">
            <span class="skin-swatch" style="background:${p.skin}"></span>
            <span class="skin-swatch" style="background:${p.shirt}"></span>
            <span class="skin-swatch" style="background:${p.pants}"></span>
            <span class="skin-swatch" style="background:${p.accent}"></span>
          </div>`;
        card.addEventListener('click', () => {
          saveSkin(p);
          this._syncSkinInputs(p);
          this.openSkinStudio();
          this.addChat(`Skin selected: ${displayName}`, 'sys');
        });
        grid.appendChild(card);
      }
    }
    this._syncSkinInputs(cur);
    modal.classList.remove('hidden');
  }

  _syncSkinInputs(s) {
    const setVal = (id, v) => { const el = document.getElementById(id); if (el && v) el.value = v; };
    setVal('skin-col-skin', s.skin);
    setVal('skin-col-hair', s.hair);
    setVal('skin-col-shirt', s.shirt);
    setVal('skin-col-pants', s.pants);
    setVal('skin-col-accent', s.accent);
  }

  _saveCustomSkinFromModal() {
    const getVal = (id, fb) => document.getElementById(id)?.value || fb;
    const saved = saveSkin({
      id: 'custom',
      name: 'Custom Studio',
      skin: getVal('skin-col-skin', '#cfa07a'),
      hair: getVal('skin-col-hair', '#4a301e'),
      shirt: getVal('skin-col-shirt', '#2ea8c4'),
      pants: getVal('skin-col-pants', '#3b4a8c'),
      accent: getVal('skin-col-accent', '#4e8fd6'),
    });
    this.app.mp?.setProfile(this.app.mp.playerName, saved.id, saved);
    this.addChat(`Custom skin saved (${saved.shirt} / ${saved.accent})!`, 'sys');
    this.closeAllModals(this.app.running);
  }

  openQrModal() {
    if (!this.app.mp.isActive()) return;
    const modal = document.getElementById('qr-modal');
    const canvas = document.getElementById('qr-canvas');
    if (!modal || !canvas) return;
    this.closeAllModals(false);
    this.activeModal = 'qr';
    const url = buildInviteUrl(this.app.mp.roomCode);
    const qr = generateQrMatrix(url);
    const ctx = canvas.getContext('2d');
    const quiet = 2;
    const total = qr.size + quiet * 2;
    const scale = Math.max(4, Math.floor(canvas.width / total));
    const offset = Math.floor((canvas.width - total * scale) / 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0d1b2a';
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) {
          ctx.fillRect(offset + (c + quiet) * scale, offset + (r + quiet) * scale, scale, scale);
        }
      }
    }
    const codeEl = document.getElementById('qr-code-label');
    const urlEl = document.getElementById('qr-url-label');
    if (codeEl) codeEl.textContent = `#${this.app.mp.roomCode}`;
    if (urlEl) urlEl.textContent = url;
    modal.classList.remove('hidden');
  }

  showTitle() {
    this.closeAllModals(false);
    this._pickTitleSplash();
    this.els.titleScreen.classList.remove('hidden');
    this.els.hud.classList.add('hidden');
    this.app.controls.setEnabled(false);
    this.app.controls.exitPointerLock();
  }

  showHUD() {
    this.els.titleScreen.classList.add('hidden');
    this.els.hud.classList.remove('hidden');
    this.lastHotbarHash = '';
    this.lastStatsHash = '';
    this.applyTouchVisibility();
    this.app.controls.setEnabled(true);
  }

  async openWorldsModal() {
    const reqId = (this._worldsReqId = (this._worldsReqId || 0) + 1);
    this.els.worldList.innerHTML = `<div class="empty-msg">${this._escape(t('worlds_loading'))}</div>`;
    this.openModal('worlds');
    let worlds = [];
    let loadErr = null;
    try {
      worlds = await listWorlds();
    } catch (err) {
      loadErr = err;
    }
    if (this._worldsReqId !== reqId || this.activeModal !== 'worlds') return;
    this.els.worldList.innerHTML = '';
    if (loadErr) {
      this.els.worldList.innerHTML = `<div class="empty-msg">${this._escape(t('worlds_storage_err', { msg: loadErr?.message || String(loadErr) }))}</div>`;
    } else if (worlds.length === 0) {
      this.els.worldList.innerHTML = `<div class="empty-msg">${this._escape(t('worlds_empty'))}</div>`;
    } else {
      for (const w of worlds) {
        const row = document.createElement('div');
        row.className = 'world-row';
        const info = document.createElement('div');
        info.className = 'world-info';
        const modeLabel = t(w.mode);
        const typeKey = `wt_${w.worldType}`;
        const typeLabel = t(typeKey) === typeKey ? w.worldType : t(typeKey);
        info.innerHTML = `<strong>${this._escape(w.name)}</strong><span>${this._escape(modeLabel)} • ${this._escape(typeLabel)} • ${this._escape(t('world_seed'))}: ${this._escape(String(w.seed))}</span>`;
        const actions = document.createElement('div');
        actions.className = 'world-actions';
        const playBtn = document.createElement('button');
        playBtn.className = 'mc-btn sm green';
        playBtn.textContent = t('world_play');
        playBtn.onclick = () => {
          this.app.sound.unlock();
          this.app.loadAndStartWorld(w.id);
        };
        const expBtn = document.createElement('button');
        expBtn.className = 'mc-btn sm cyan';
        expBtn.textContent = t('world_export');
        expBtn.onclick = async () => {
          try {
            const full = await loadWorld(w.id);
            if (!full) return;
            const blob = await exportWorldToMcNeon(full);
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `${(w.name || 'world').replace(/[^a-z0-9_-]+/gi, '_')}.mcneon`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 2000);
          } catch (err) {
            this.addChat(`Export failed: ${err?.message || err}`, 'err');
          }
        };
        const delBtn = document.createElement('button');
        delBtn.className = 'mc-btn sm red';
        delBtn.textContent = t('world_del');
        delBtn.onclick = async () => {
          await deleteWorld(w.id);
          this.openWorldsModal();
        };
        actions.append(playBtn, expBtn, delBtn);
        row.append(info, actions);
        this.els.worldList.append(row);
      }
    }
  }

  openModal(name, payload = null) {
    this._hideAllModals();
    this.activeModal = name;
    this.app.controls.setEnabled(false);
    this.app.controls.exitPointerLock();

    switch (name) {
      case 'worlds': this.els.worldsModal.classList.remove('hidden'); break;
      case 'mp': this.els.mpModal.classList.remove('hidden'); break;
      case 'settings': this._syncRendererNote?.(); this.els.settingsModal.classList.remove('hidden'); break;
      case 'pause': this._syncPauseMpUI(); this.els.pauseModal.classList.remove('hidden'); break;
      case 'death':
        this.els.deathScore.textContent = t('death_score', { xp: this.app.player.xp, level: this.app.player.level });
        this.els.deathScreen.classList.remove('hidden');
        break;
      case 'inventory': {
        const isCreative = this.app.player.mode === 'creative';
        this.els.creativePanel.classList.toggle('hidden', !isCreative);
        this.els.survivalPanel.classList.toggle('hidden', isCreative);
        this.els.inventoryModal.classList.remove('hidden');
        this.renderInventoryModal();
        break;
      }
      case 'crafting':
        this.els.craftingModal.classList.remove('hidden');
        this.renderCraftingModal();
        break;
      case 'furnace':
        this.activeFurnace = payload;
        this.els.furnaceModal.classList.remove('hidden');
        this.renderFurnaceModal();
        break;
      case 'chest': {
        this.activeChest = payload?.slots || payload;
        this.activeChestPos = payload?.pos || null;
        this.activeChestIsShulker = Boolean(payload?.isShulker);
        const h2 = this.els.chestModal.querySelector('h2');
        if (h2) h2.textContent = this.activeChestIsShulker ? 'Shulker Box' : 'Chest';
        this.els.chestModal.classList.remove('hidden');
        this.renderChestModal();
        break;
      }
      case 'map':
        this.els.mapModal.classList.remove('hidden');
        this.renderMapModal();
        break;
      case 'trade':
        this.els.tradeModal.classList.remove('hidden');
        this.renderTradeModal();
        break;
      case 'enchant':
        this.activeEnchantPos = payload || null;
        this.els.enchantModal?.classList.remove('hidden');
        this.renderEnchantModal();
        break;
      case 'anvil':
        this.els.anvilModal?.classList.remove('hidden');
        if (this.els.anvilRename) this.els.anvilRename.value = '';
        this.renderAnvilModal();
        break;
      case 'brewing':
        this.activeBrewStand = payload || null;
        this.els.brewingModal?.classList.remove('hidden');
        this.renderBrewingModal();
        break;
      case 'smithing':
        this.els.smithingModal?.classList.remove('hidden');
        this.renderSmithingModal();
        break;
      case 'beacon':
        this.activeBeacon = payload || null;
        if (this.activeBeacon?.primary) this.beaconSelectedPower = this.activeBeacon.primary;
        this.els.beaconModal?.classList.remove('hidden');
        this.renderBeaconModal();
        break;
      case 'end_victory':
        if (this.els.endVictoryStats) {
          this.els.endVictoryStats.textContent = `Level ${this.app.player.level} | ${this.app.player.xp} XP | Dragon Egg Unlocked`;
        }
        this.els.endVictoryModal?.classList.remove('hidden');
        break;
      case 'gallery':
        this.els.galleryModal?.classList.remove('hidden');
        break;
      case 'controls':
        document.getElementById('controls-modal')?.classList.remove('hidden');
        break;
      case 'palette':
        this.els.paletteModal.classList.remove('hidden');
        if (this.els.paletteSearch) {
          this.els.paletteSearch.value = '';
          setTimeout(() => this.els.paletteSearch.focus(), 20);
        }
        this.renderPaletteModal('');
        break;
    }
  }

  _hideAllModals() {
    this.els.worldsModal.classList.add('hidden');
    this.els.mpModal?.classList.add('hidden');
    this.els.settingsModal.classList.add('hidden');
    this.els.pauseModal.classList.add('hidden');
    this.els.deathScreen.classList.add('hidden');
    this.els.inventoryModal.classList.add('hidden');
    this.els.craftingModal.classList.add('hidden');
    this.els.furnaceModal.classList.add('hidden');
    this.els.chestModal.classList.add('hidden');
    this.els.mapModal?.classList.add('hidden');
    this.els.tradeModal?.classList.add('hidden');
    this.els.enchantModal?.classList.add('hidden');
    this.els.anvilModal?.classList.add('hidden');
    this.els.brewingModal?.classList.add('hidden');
    this.els.endVictoryModal?.classList.add('hidden');
    this.els.smithingModal?.classList.add('hidden');
    this.els.beaconModal?.classList.add('hidden');
    this.els.paletteModal?.classList.add('hidden');
    this.els.galleryModal?.classList.add('hidden');
    this.els.galleryLightbox?.classList.add('hidden');
    document.getElementById('adv-modal')?.classList.add('hidden');
    document.getElementById('skin-modal')?.classList.add('hidden');
    document.getElementById('qr-modal')?.classList.add('hidden');
    document.getElementById('controls-modal')?.classList.add('hidden');
    document.getElementById('bench-modal')?.classList.add('hidden');
  }

  invalidateIcons() {
    this.lastHotbarHash = '';
    if (this.activeModal === 'inventory') this.renderInventoryModal();
    else this.renderCreativeCatalog();
  }

  closeAllModals(resumeGame = true) {
    // Return cursor item & crafting grid items safely to player inventory
    if (this.cursorItem) {
      const c = this.cursorItem;
      this.app.inventory.addItem(c.id, c.count, c.durability, c.enchants, c.customName, c.shulkerItems);
      this.setCursorItem(null);
    }
    for (const grid of [this.craftGrid2, this.craftGrid3]) {
      for (let i = 0; i < grid.length; i++) {
        if (grid[i]) {
          const g = grid[i];
          this.app.inventory.addItem(g.id, g.count, g.durability, g.enchants, g.customName, g.shulkerItems);
          grid[i] = null;
        }
      }
    }
    for (const ref of ['enchantItem', 'enchantLapis', 'anvilLeft', 'anvilRight', 'smithTemplate', 'smithBase', 'smithAddition', 'beaconPay']) {
      if (this[ref]) {
        const s = this[ref];
        this.app.inventory.addItem(s.id, s.count, s.durability, s.enchants, s.customName, s.shulkerItems);
        this[ref] = null;
      }
    }
    this.activeFurnace = null;
    this.activeChest = null;
    this.activeChestPos = null;
    this.activeChestIsShulker = false;
    this.activeEnchantPos = null;
    this.activeBrewStand = null;
    this.activeBeacon = null;
    this._hideAllModals();
    this.activeModal = null;
    if (resumeGame && this.app.running) {
      this.app.controls.setEnabled(true);
    }
  }

  openChat(prefill = '') {
    if (!this.app.running || this.activeModal) return;
    this.chatOpen = true;
    this.app.controls.setEnabled(false);
    this.app.controls.exitPointerLock();
    this.els.chatInputWrap.classList.remove('hidden');
    this.els.chatInput.value = prefill;
    this.els.chatInput.focus();
  }

  closeChat() {
    this.chatOpen = false;
    this.els.chatInputWrap.classList.add('hidden');
    if (this.app.running && !this.activeModal) {
      this.app.controls.setEnabled(true);
    }
  }

  addChat(msg, kind = 'msg') {
    const line = document.createElement('div');
    line.className = `chat-line ${kind}`;
    line.textContent = msg;
    this.els.chatLog.append(line);
    while (this.els.chatLog.children.length > 6) {
      this.els.chatLog.firstChild.remove();
    }
    this.els.chatLog.scrollTop = this.els.chatLog.scrollHeight;
    setTimeout(() => {
      line.classList.add('fade');
    }, 6500);
  }

  handleChatSubmit(raw) {
    if (raw.startsWith('//')) {
      if (this.app.mp.isClient()) { this.addChat('WorldEdit is only available to host/singleplayer.', 'err'); return; }
      const wp = raw.slice(2).trim().split(/\s+/);
      const wcmd = (wp[0] || '').toLowerCase();
      const wargs = wp.slice(1);
      const we = this.app.worldEdit;
      const px = Math.floor(this.app.player.pos.x), py = Math.floor(this.app.player.pos.y), pz = Math.floor(this.app.player.pos.z);
      const hit = this.app.targetHit?.hit ? this.app.targetHit : { x: px, y: py, z: pz };
      if (wcmd === 'pos1') {
        const p = we.setPos1(hit.x, hit.y, hit.z);
        this.addChat(`WorldEdit pos1 = (${p.x}, ${p.y}, ${p.z})`, 'sys');
      } else if (wcmd === 'pos2') {
        const p = we.setPos2(hit.x, hit.y, hit.z);
        this.addChat(`WorldEdit pos2 = (${p.x}, ${p.y}, ${p.z})`, 'sys');
      } else if (wcmd === 'set' || wcmd === 'walls') {
        const bid = this.app.resolveWorldEditBlock?.(wargs[0]);
        if (bid == null) { this.addChat(`Unknown block: ${wargs[0]}`, 'err'); return; }
        const r = wcmd === 'set' ? we.set(this.app.world, bid) : we.walls(this.app.world, bid);
        this.addChat(r.ok ? `WorldEdit //${wcmd}: ${r.changed} blocks updated.` : r.error, r.ok ? 'sys' : 'err');
      } else if (wcmd === 'replace') {
        const b1 = this.app.resolveWorldEditBlock?.(wargs[0]);
        const b2 = this.app.resolveWorldEditBlock?.(wargs[1]);
        if (b1 == null || b2 == null) { this.addChat('Usage: //replace <from> <to>', 'err'); return; }
        const r = we.replace(this.app.world, b1, b2);
        this.addChat(r.ok ? `WorldEdit //replace: ${r.changed} blocks replaced.` : r.error, r.ok ? 'sys' : 'err');
      } else if (wcmd === 'sphere' || wcmd === 'hsphere') {
        const bid = this.app.resolveWorldEditBlock?.(wargs[0]);
        const rad = Number(wargs[1] || 4);
        if (bid == null) { this.addChat('Usage: //sphere <block> <radius>', 'err'); return; }
        const r = we.sphere(this.app.world, px, py + 1, pz, bid, rad, wcmd === 'hsphere');
        this.addChat(r.ok ? `WorldEdit //${wcmd}: ${r.changed} blocks.` : r.error, r.ok ? 'sys' : 'err');
      } else if (wcmd === 'cyl') {
        const bid = this.app.resolveWorldEditBlock?.(wargs[0]);
        const rad = Number(wargs[1] || 4);
        const h = Number(wargs[2] || 3);
        if (bid == null) { this.addChat('Usage: //cyl <block> <radius> [height]', 'err'); return; }
        const r = we.cyl(this.app.world, px, py, pz, bid, rad, h);
        this.addChat(r.ok ? `WorldEdit //cyl: ${r.changed} blocks.` : r.error, r.ok ? 'sys' : 'err');
      } else if (wcmd === 'copy') {
        const r = we.copy(this.app.world, px, py, pz);
        this.addChat(r.ok ? `WorldEdit //copy: ${r.copied} blocks copied.` : r.error, r.ok ? 'sys' : 'err');
      } else if (wcmd === 'paste') {
        const r = we.paste(this.app.world, px, py, pz);
        this.addChat(r.ok ? `WorldEdit //paste: ${r.pasted} blocks pasted.` : r.error, r.ok ? 'sys' : 'err');
      } else if (wcmd === 'undo') {
        const r = we.undo(this.app.world);
        this.addChat(r.ok ? `WorldEdit //undo: restored ${r.restored} blocks.` : r.error, r.ok ? 'sys' : 'err');
      } else {
        this.addChat('WorldEdit: //pos1, //pos2, //set, //walls, //replace, //sphere, //hsphere, //cyl, //copy, //paste, //undo', 'sys');
      }
      return;
    }
    if (!raw.startsWith('/')) {
      if (this.app.mp.isActive()) {
        this.app.mp.sendChat(raw);
      } else {
        this.addChat(`<${this.app.mp.playerName || 'Player'}> ${raw}`);
      }
      return;
    }
    const parts = raw.slice(1).trim().split(/\s+/);
    const cmd = (parts[0] || '').toLowerCase();
    const args = parts.slice(1);
    const isClient = this.app.mp.isClient();

    switch (cmd) {
      case 'help':
        this.addChat('/v10kit, //pos1..//undo (WorldEdit), /preset <potato|balanced|vibrant|ultra>, /raid <start|stop>, /v05kit, /trim, /oxidize, /locate, /summon, /dimension, /enchant, /effect, /tp, /give', 'sys');
        break;
      case 'v10kit': {
        if (isClient) { this.addChat('Only host can run /v10kit.', 'err'); break; }
        const items = [
          [BLOCK.CRAFTER, 2], [BLOCK.CONDUIT, 1], [BLOCK.RESPAWN_ANCHOR, 1], [BLOCK.SOUL_CAMPFIRE, 2],
          [BLOCK.JUKEBOX, 1], [BLOCK.NOTE_BLOCK, 4], [BLOCK.SIGN_OAK, 4], [BLOCK.ITEM_FRAME, 4],
          [BLOCK.ARMOR_STAND, 2], [BLOCK.LECTERN, 1], [BLOCK.BELL, 1], [BLOCK.MUD_BRICKS, 32],
          [BLOCK.BLUE_ICE, 16], [BLOCK.BUDDING_AMETHYST, 4], [BLOCK.CONCRETE_POWDER_CYAN, 16],
          [ITEM.FISHING_ROD, 1, 64], [ITEM.SHEARS, 1, 238], [ITEM.WOLF_ARMOR, 1, 64],
          [ITEM.TURTLE_HELMET, 1, 275], [ITEM.WARPED_FUNGUS_ON_STICK, 1, 100],
          [ITEM.BOOK_AND_QUILL, 1], [ITEM.GLOW_INK_SAC, 8], [ITEM.DISC_NEON_DAWN, 1],
          [ITEM.DISC_DEEP_ECHO, 1], [ITEM.OMINOUS_BOTTLE, 2],
        ];
        for (const [id, cnt, dur] of items) this.app.inventory.addItem(id, cnt, dur ?? null);
        this.lastHotbarHash = '';
        this.addChat('Granted v1.0 kit.', 'sys');
        break;
      }
      case 'preset': {
        const p = (args[0] || 'vibrant').toLowerCase();
        this.app.applyGraphicsPreset?.(p, true);
        this.addChat(`Graphics preset set to: ${this.app.settings.graphicsPreset}`, 'sys');
        break;
      }
      case 'v05kit': {
        if (isClient) { this.addChat('Only host can run /v05kit.', 'err'); break; }
        const items = [
          [ITEM.WIND_CHARGE, 32],
          [ITEM.CROSSBOW, 1, 465],
          [ITEM.SPECTRAL_ARROW, 32],
          [ITEM.TRIAL_KEY, 4],
          [ITEM.HEAVY_CORE, 1],
          [ITEM.BREEZE_ROD, 8],
          [ITEM.HONEYCOMB, 16],
          [ITEM.SADDLE, 2],
          [ITEM.OMINOUS_BOTTLE, 2],
          [ITEM.TRIM_SILENCE, 1],
          [ITEM.TRIM_BOLT, 1],
          [ITEM.TRIM_FLOW, 1],
          [BLOCK.COPPER_BLOCK, 16],
          [BLOCK.COPPER_BULB, 4],
          [BLOCK.COPPER_GRATE, 8],
          [BLOCK.TUFF_BRICKS, 16],
          [BLOCK.OBSERVER, 4],
          [BLOCK.COMPARATOR, 4],
          [BLOCK.DISPENSER, 2],
          [BLOCK.HOPPER, 2],
          [BLOCK.STONECUTTER, 1],
        ];
        for (const [id, cnt, dur] of items) this.app.inventory.addItem(id, cnt, dur ?? null);
        this.lastHotbarHash = '';
        this.addChat('Granted 0.5.2 pre-release Tricky Trials, Copper Age & Redstone+ Kit!', 'sys');
        break;
      }
      case 'raid': {
        if (isClient) { this.addChat('Only host can start a raid.', 'err'); break; }
        const sub = (args[0] || 'start').toLowerCase();
        if (sub === 'stop') {
          this.app.raid.stop();
          this.addChat('Village Raid stopped.', 'sys');
          break;
        }
        const st = this.app.raid.start(this.app.player.pos.x, this.app.player.pos.z);
        for (let i = 0; i < st.spawns.length; i++) {
          const ang = (i / st.spawns.length) * Math.PI * 2;
          const sx = Math.floor(this.app.player.pos.x + Math.cos(ang) * 14);
          const sz = Math.floor(this.app.player.pos.z + Math.sin(ang) * 14);
          const sy = this.app.world.getSurfaceY(sx, sz);
          this.app.mobs.spawnMob(st.spawns[i], sx + 0.5, sy, sz + 0.5);
        }
        this.app.sound.playPortal();
        this.addChat(`VILLAGE RAID STARTED! Wave ${st.wave}/${st.maxWaves} (${st.spawns.length} raiders spawned).`, 'sys');
        break;
      }
      case 'trim': {
        const pat = (args[0] || 'silence').toLowerCase();
        const mat = (args[1] || 'diamond').toLowerCase();
        const slotKey = this.app.inventory.armor.chestplate ? 'chestplate' : (this.app.inventory.armor.helmet ? 'helmet' : null);
        if (!slotKey) {
          this.addChat('Equip an armor piece first (chestplate or helmet), then run /trim <silence|bolt|flow> <gold|diamond|emerald|copper|redstone|amethyst|netherite>.', 'err');
          break;
        }
        const trimmed = applyArmorTrim(this.app.inventory.armor[slotKey], pat, mat);
        if (!trimmed) {
          this.addChat('Invalid trim. Patterns: silence, bolt, flow. Materials: gold, diamond, emerald, copper, redstone, amethyst, netherite.', 'err');
        } else {
          this.app.inventory.armor[slotKey] = trimmed;
          this.app.sound.playEnchant();
          this.addChat(`Applied ${trimmed.trim.label} Armor Trim to your ${slotKey}!`, 'sys');
        }
        break;
      }
      case 'oxidize': {
        if (this.app.targetHit?.hit && oxidizeCopperBlock(this.app.world, this.app.targetHit.x, this.app.targetHit.y, this.app.targetHit.z)) {
          this.addChat('Advanced Copper block oxidation by 1 stage.', 'sys');
        } else {
          this.addChat('Look at an unwaxed Copper block to oxidize it.', 'err');
        }
        break;
      }
      case 'livingkit': {
        if (isClient) { this.addChat('Only host can run /livingkit.', 'err'); break; }
        this.app.inventory.armor.helmet = { id: ITEM.GOLD_HELMET, count: 1, durability: 77 };
        const items = [
          [ITEM.TRIDENT, 1, 250, { loyalty: 3, impaling: 3, channeling: 1 }],
          [ITEM.GOLD_INGOT, 16],
          [ITEM.SNOWBALL, 16],
          [ITEM.TREASURE_MAP, 1],
          [ITEM.POTION_WATER_BREATHING, 1],
          [ITEM.RECOVERY_COMPASS, 1],
          [ITEM.GLOW_BERRIES, 8],
          [BLOCK.WOOL_BLUE, 16],
          [BLOCK.SCULK_SENSOR, 2],
        ];
        for (const [id, cnt, dur, ench] of items) this.app.inventory.addItem(id, cnt, dur ?? null, ench ?? null);
        this.lastHotbarHash = '';
        this.addChat('Granted 0.5.2 pre-release Living World Kit!', 'sys');
        break;
      }
      case 'kit': {
        if (isClient) { this.addChat('Only host can run /kit.', 'err'); break; }
        const items = [
          [ITEM.BOW, 1], [ITEM.ARROW, 32], [ITEM.SHIELD, 1], [ITEM.MACE, 1], [ITEM.DIAMOND_HOE, 1],
          [ITEM.WHEAT_SEEDS, 12], [ITEM.BONE_MEAL, 16], [BLOCK.BED, 1], [BLOCK.ENCHANTING_TABLE, 1],
          [ITEM.LAPIS_LAZULI, 16], [ITEM.OAK_BOAT, 1], [ITEM.MINECART, 1], [BLOCK.RAIL, 16],
          [BLOCK.OBSIDIAN, 14], [ITEM.FLINT_AND_STEEL, 1], [ITEM.EYE_OF_ENDER, 12],
        ];
        for (const [id, cnt] of items) this.app.inventory.addItem(id, cnt);
        this.lastHotbarHash = '';
        this.addChat('Granted Beta 0.2 Complete Sandbox Kit!', 'sys');
        break;
      }
      case 'bosskit': {
        if (isClient) { this.addChat('Only host can run /bosskit.', 'err'); break; }
        this.app.inventory.armor.helmet = { id: ITEM.DIAMOND_HELMET, count: 1, durability: 363, enchants: { protection: 3 } };
        this.app.inventory.armor.chestplate = { id: ITEM.DIAMOND_CHESTPLATE, count: 1, durability: 528, enchants: { protection: 3 } };
        this.app.inventory.armor.leggings = { id: ITEM.DIAMOND_LEGGINGS, count: 1, durability: 495, enchants: { protection: 3 } };
        this.app.inventory.armor.boots = { id: ITEM.DIAMOND_BOOTS, count: 1, durability: 429, enchants: { feather_falling: 4 } };
        this.app.inventory.addItem(ITEM.DIAMOND_SWORD, 1, 1561, { sharpness: 5, fire_aspect: 2 });
        this.app.inventory.addItem(ITEM.BOW, 1, 384, { power: 5, flame: 1, infinity: 1 });
        this.app.inventory.addItem(ITEM.ARROW, 64);
        this.app.inventory.addItem(ITEM.GOLDEN_APPLE, 8);
        this.app.inventory.addItem(ITEM.ENDER_PEARL, 16);
        this.app.inventory.addItem(ITEM.POTION_HEALING, 1);
        this.app.inventory.addItem(ITEM.POTION_FIRE_RES, 1);
        this.lastHotbarHash = '';
        this.addChat('Granted Dragon Slayer Boss Kit!', 'sys');
        break;
      }
      case 'redstonekit': {
        if (isClient) { this.addChat('Only host can run /redstonekit.', 'err'); break; }
        const items = [
          [BLOCK.REDSTONE_WIRE, 32], [BLOCK.REDSTONE_TORCH, 8], [BLOCK.LEVER, 4], [BLOCK.STONE_BUTTON, 4],
          [BLOCK.PRESSURE_PLATE, 4], [BLOCK.REPEATER, 6], [BLOCK.REDSTONE_LAMP, 6], [BLOCK.PISTON, 4],
          [BLOCK.STICKY_PISTON, 4], [BLOCK.POWERED_RAIL, 12], [BLOCK.RAIL, 24], [ITEM.MINECART, 1],
        ];
        for (const [id, cnt] of items) this.app.inventory.addItem(id, cnt);
        this.lastHotbarHash = '';
        this.addChat('Granted Redstone & Rail Kit!', 'sys');
        break;
      }
      case 'dimension':
      case 'dim': {
        if (isClient) { this.addChat('Only host can run /dimension.', 'err'); break; }
        const d = (args[0] || '').toLowerCase();
        if (!['overworld', 'nether', 'end'].includes(d)) {
          this.addChat('Usage: /dimension <overworld|nether|end>', 'err'); break;
        }
        this.app.enterDimension(d);
        this.addChat(`Entered dimension: ${d}.`, 'sys');
        break;
      }
      case 'enchant': {
        if (isClient) { this.addChat('Only host can run /enchant.', 'err'); break; }
        const eId = (args[0] || '').toLowerCase();
        const lvl = Math.max(1, Math.min(5, parseInt(args[1] || '1', 10) || 1));
        const sel = this.app.inventory.getSelected();
        if (!sel || !ENCHANTS[eId]) {
          this.addChat(`Usage: /enchant <${Object.keys(ENCHANTS).join('|')}> [1..5]`, 'err'); break;
        }
        sel.enchants = { ...(sel.enchants || {}), [eId]: Math.min(ENCHANTS[eId].max, lvl) };
        this.lastHotbarHash = '';
        this.addChat(`Applied ${ENCHANTS[eId].name} ${sel.enchants[eId]}!`, 'sys');
        break;
      }
      case 'effect': {
        if (isClient) { this.addChat('Only host can run /effect.', 'err'); break; }
        const ef = (args[0] || '').toLowerCase();
        const dur = Math.max(5, Math.min(600, parseInt(args[1] || '60', 10) || 60));
        if (ef === 'clear') {
          this.app.player.effects = {};
          this.app.player.effectLevels = {};
          this.addChat('Cleared all effects.', 'sys');
        } else if (EFFECT_LABELS[ef]) {
          this.app.applyEffect(ef, dur);
          this.addChat(`Applied ${EFFECT_LABELS[ef].label} (${dur}s).`, 'sys');
        } else {
          this.addChat(`Usage: /effect <${Object.keys(EFFECT_LABELS).join('|')}|clear> [sec]`, 'err');
        }
        break;
      }
      case 'locate': {
        const q = (args[0] || 'stronghold').toLowerCase();
        const found = locateFeature(this.app.world, q, this.app.player.pos.x, this.app.player.pos.z);
        if (found) {
          const dist = Math.round(Math.hypot(found.x - this.app.player.pos.x, found.z - this.app.player.pos.z));
          this.app.worldMap.addWaypoint(found.label, found.x, found.z, '#6aa9d8');
          this.addChat(`${found.label} is at (${found.x}, ${found.y}, ${found.z}) — ${dist}m away. Waypoint pinned!`, 'sys');
        } else {
          this.addChat(`Could not locate "${q}". Try: stronghold, ancient_city, monument, shipwreck, jungle_temple, bastion, fortress, village, cherry_grove, badlands, jungle, savanna, crimson_forest, warped_forest, soul_sand_valley, basalt_deltas, lush_caves, dripstone_caves.`, 'err');
        }
        break;
      }
      case 'summon': {
        if (isClient) { this.addChat('Only host can run /summon.', 'err'); break; }
        const mobType = (args[0] || '').toLowerCase();
        const px = Math.floor(this.app.player.pos.x) + 3;
        const pz = Math.floor(this.app.player.pos.z);
        const py = this.app.world.getSurfaceY(px, pz);
        if (mobType === 'ender_dragon') {
          this.app.enterDimension(DIMENSION.END);
          this.addChat('Entered The End — Ender Dragon awaits!', 'sys');
          break;
        }
        if (mobType === 'wither') {
          this.app.wither.summon(this.app.world, px + 0.5, py + 2.5, pz + 0.5);
          this.addChat('The Wither has been summoned!', 'sys');
          break;
        }
        if (mobType === 'warden') {
          this.app.warden.summon(this.app.world, px + 0.5, py, pz + 0.5);
          this.addChat('A Warden has emerged from the Deep Dark!', 'sys');
          break;
        }
        const ok = this.app.mobs.spawnMob(mobType, px + 0.5, mobType === 'ghast' ? py + 8 : py, pz + 0.5);
        this.addChat(ok ? `Summoned ${mobType}.` : `Unknown mob: ${mobType}. Try: breeze, creaking, pillager, vindicator, evoker, horse, warden, wither, ender_dragon, shulker, axolotl, drowned, guardian, piglin_brute, blaze, ghast, wolf, iron_golem.`, ok ? 'sys' : 'err');
        break;
      }
      case 'waypoint': {
        const name = args.join(' ') || `Pin ${this.app.worldMap.waypoints.length + 1}`;
        this.app.worldMap.addWaypoint(name, this.app.player.pos.x, this.app.player.pos.z, '#5eb355');
        this.addChat(`Pinned waypoint "${name}".`, 'sys');
        break;
      }
      case 'undo': {
        if (isClient) { this.addChat('Only host can run /undo.', 'err'); break; }
        const res = this.app.builder.undo(this.app.world);
        this.addChat(res.ok ? `Undid ${res.count} blocks.` : 'Nothing to undo.', 'sys');
        break;
      }
      case 'fill': {
        if (isClient) { this.addChat('Only host can run /fill.', 'err'); break; }
        const nums = args.slice(0, 6).map(Number);
        const bKey = (args[6] || '').toLowerCase();
        const bid = NAME_TO_ID[bKey] ?? (Number.isInteger(Number(bKey)) ? Number(bKey) : null);
        if (nums.length < 6 || nums.some(Number.isNaN) || bid == null || bid > 199) {
          this.addChat('Usage: /fill <x1> <y1> <z1> <x2> <y2> <z2> <block>', 'err');
          break;
        }
        const res = this.app.builder.fillBox(this.app.world, nums[0], nums[1], nums[2], nums[3], nums[4], nums[5], bid);
        this.addChat(res.ok ? `Filled ${res.count} blocks. (/undo to revert)` : res.error, res.ok ? 'sys' : 'err');
        break;
      }
      case 'sphere': {
        if (isClient) { this.addChat('Only host can run /sphere.', 'err'); break; }
        const r = Number(args[0] || 3);
        const bKey = (args[1] || 'glass').toLowerCase();
        const bid = NAME_TO_ID[bKey] ?? BLOCK.GLASS;
        const p = this.app.player.pos;
        const res = this.app.builder.fillSphere(this.app.world, p.x, p.y + 3, p.z + 6, r, bid);
        this.addChat(`Built sphere (${res.count} blocks). Ctrl+Z or /undo to revert.`, 'sys');
        break;
      }
      case 'pyramid': {
        if (isClient) { this.addChat('Only host can run /pyramid.', 'err'); break; }
        const r = Number(args[0] || 4);
        const bKey = (args[1] || 'sandstone').toLowerCase();
        const bid = NAME_TO_ID[bKey] ?? BLOCK.SANDSTONE;
        const p = this.app.player.pos;
        const res = this.app.builder.fillPyramid(this.app.world, p.x, p.y, p.z + r + 3, r, bid);
        this.addChat(`Built pyramid (${res.count} blocks). Ctrl+Z or /undo to revert.`, 'sys');
        break;
      }
      case 'list': {
        if (!this.app.mp.isActive()) {
          this.addChat(`Players online (1): ${this.app.mp.playerName}`, 'sys');
        } else {
          const names = this.app.mp.getRosterList().map((r) => `${r.name}${r.isHost ? ' [HOST]' : ''}`).join(', ');
          this.addChat(`Players online (${this.app.mp.getPlayerCount()}): ${names}`, 'sys');
        }
        break;
      }
      case 'pvp': {
        if (!this.app.mp.isHost()) { this.addChat('Only host can toggle PvP.', 'err'); break; }
        const on = args[0] === 'on' || args[0] === 'true' || args[0] === '1';
        const off = args[0] === 'off' || args[0] === 'false' || args[0] === '0';
        if (!on && !off) { this.addChat(`PvP is currently ${this.app.mp.roomMeta.pvp ? 'ON' : 'OFF'}. Usage: /pvp <on|off>`, 'sys'); break; }
        this.app.mp.setPvp(on);
        this.app.mp.sendChat(`[Server] PvP ${on ? 'enabled' : 'disabled'}.`);
        break;
      }
      case 'kick': {
        if (!this.app.mp.isHost()) { this.addChat('Only host can kick players.', 'err'); break; }
        const targetName = (args[0] || '').toLowerCase();
        const target = this.app.mp.getRosterList().find((r) => !r.isHost && r.name.toLowerCase() === targetName);
        if (!target) { this.addChat(`Player not found: ${args[0] || ''}`, 'err'); break; }
        this.app.mp.kickPeer(target.id, args.slice(1).join(' ') || 'Kicked by host.');
        this.addChat(`Kicked ${target.name}.`, 'sys');
        break;
      }
      case 'msg':
      case 'w': {
        const targetName = args[0] || '';
        const text = args.slice(1).join(' ');
        if (!targetName || !text) { this.addChat('Usage: /msg <player> <message>', 'err'); break; }
        if (this.app.mp.isActive()) {
          this.app.mp.sendWhisper(targetName, text);
        } else {
          this.addChat(`[whisper] ${text}`, 'sys');
        }
        break;
      }
      case 'tpa': {
        if (!this.app.mp.isActive()) { this.addChat('Join or host a multiplayer room to use /tpa.', 'err'); break; }
        const targetName = args[0] || '';
        if (!targetName) { this.addChat('Usage: /tpa <player>', 'err'); break; }
        this.app.mp.sendTpa(targetName);
        break;
      }
      case 'tpaccept': {
        if (!this.app.mp.isActive()) { this.addChat('Join or host a multiplayer room to use /tpaccept.', 'err'); break; }
        this.app.mp.sendTpAccept();
        break;
      }
      case 'gamemode':
      case 'gm': {
        if (isClient) { this.addChat('Only host can change gamemode.', 'err'); break; }
        const m = (args[0] || '').toLowerCase();
        if (m === 'survival' || m === 's' || m === '0') {
          this.app.setGameMode('survival');
          this.addChat('Gamemode set to survival.', 'sys');
        } else if (m === 'creative' || m === 'c' || m === '1') {
          this.app.setGameMode('creative');
          this.addChat('Gamemode set to creative.', 'sys');
        } else {
          this.addChat('Usage: /gamemode <survival|creative>', 'err');
        }
        break;
      }
      case 'time': {
        if (args[0] === 'set') {
          if (isClient) { this.addChat('Only host can change time.', 'err'); break; }
          const v = (args[1] || '').toLowerCase();
          const presets = { day: 2000, noon: 6000, sunset: 12200, night: 16500, midnight: 18000 };
          if (presets[v] != null) this.app.sky.dayTime = presets[v];
          else if (!Number.isNaN(Number(v))) this.app.sky.dayTime = ((Number(v) % DAY_TICKS) + DAY_TICKS) % DAY_TICKS;
          else { this.addChat('Usage: /time set <day|noon|sunset|night|0..24000>', 'err'); break; }
          if (this.app.mp.isHost()) {
            this.app.mp.broadcast({ t: 'time', dt: Math.round(this.app.sky.dayTime), w: this.app.sky.weather, pvp: this.app.mp.roomMeta.pvp }, true);
          }
          this.addChat(`Time set to ${Math.round(this.app.sky.dayTime)} ticks.`, 'sys');
        } else {
          this.addChat(`Current time: ${Math.round(this.app.sky.dayTime)} ticks.`, 'sys');
        }
        break;
      }
      case 'weather': {
        if (isClient) { this.addChat('Only host can change weather.', 'err'); break; }
        const w = (args[0] || '').toLowerCase();
        if (w === 'clear' || w === 'rain') {
          this.app.sky.weather = w;
          if (this.app.mp.isHost()) {
            this.app.mp.broadcast({ t: 'time', dt: Math.round(this.app.sky.dayTime), w, pvp: this.app.mp.roomMeta.pvp }, true);
          }
          this.addChat(`Weather set to ${w}.`, 'sys');
        } else {
          this.addChat('Usage: /weather <clear|rain>', 'err');
        }
        break;
      }
      case 'tp': {
        if (isClient) { this.addChat('Only host can run /tp (use /tpa <player>).', 'err'); break; }
        if (args.length === 1 && this.app.mp.isActive()) {
          const targetName = args[0].toLowerCase();
          const rp = this.app.remotePlayers.list().find((p) => p.name.toLowerCase() === targetName);
          if (!rp) { this.addChat(`Player not found: ${args[0]}`, 'err'); break; }
          this.app.player.pos.x = rp.pos.x;
          this.app.player.pos.y = rp.pos.y + 0.5;
          this.app.player.pos.z = rp.pos.z;
          this.app.player.vel.x = 0; this.app.player.vel.y = 0; this.app.player.vel.z = 0;
          this.addChat(`Teleported to ${rp.name}.`, 'sys');
          break;
        }
        const x = Number(args[0]), y = Number(args[1]), z = Number(args[2]);
        if ([x, y, z].every(Number.isFinite)) {
          this.app.player.pos.x = x;
          this.app.player.pos.y = y;
          this.app.player.pos.z = z;
          this.app.player.vel.x = 0;
          this.app.player.vel.y = 0;
          this.app.player.vel.z = 0;
          this.addChat(`Teleported to ${x}, ${y}, ${z}.`, 'sys');
        } else {
          this.addChat('Usage: /tp <x> <y> <z> or /tp <player>', 'err');
        }
        break;
      }
      case 'give': {
        if (isClient) { this.addChat('Only host can run /give.', 'err'); break; }
        const key = (args[0] || '').toLowerCase();
        const id = NAME_TO_ID[key] ?? (Number.isInteger(Number(key)) ? Number(key) : null);
        const count = Math.max(1, Math.min(64, parseInt(args[1] || '1', 10) || 1));
        if (!id || !getDef(id)) {
          this.addChat(`Unknown item: ${args[0] || ''}`, 'err');
          break;
        }
        this.app.inventory.addItem(id, count);
        this.addChat(`Gave ${count}x ${getDef(id).name}.`, 'sys');
        this.lastHotbarHash = '';
        break;
      }
      case 'seed':
        this.addChat(`Seed: ${this.app.worldMeta.seed}`, 'sys');
        break;
      case 'heal':
        this.app.player.health = 20;
        this.app.player.hunger = 20;
        this.app.player.air = 10;
        this.addChat('Restored health, hunger, and air.', 'sys');
        break;
      case 'kill':
        this.app.damagePlayer(999);
        break;
      default:
        this.addChat(`Unknown command: /${cmd}. Try /help`, 'err');
    }
  }

  setCursorItem(item) {
    this.cursorItem = item;
    if (!item) {
      this.els.cursorItemEl.classList.add('hidden');
      this.els.cursorItemEl.innerHTML = '';
      return;
    }
    this.els.cursorItemEl.classList.remove('hidden');
    this.els.cursorItemEl.innerHTML = `<img src="${this.app.atlas.getItemIcon(item.id)}" alt="" />${item.count > 1 ? `<span class="slot-count">${item.count}</span>` : ''}`;
  }

  _makeSlotEl(stack, onClick, onRightClick = null, extraClass = '') {
    const el = document.createElement('div');
    const isEnch = Boolean(stack?.enchants && Object.keys(stack.enchants).length > 0);
    el.className = `slot ${extraClass}${isEnch ? ' enchanted' : ''}`;
    if (stack && stack.id) {
      const def = getDef(stack.id);
      const locName = def ? getLocalizedItemName(stack.id, def.name) : '';
      el.title = formatEnchantTooltip(stack) || locName;
      const img = document.createElement('img');
      img.src = this.app.atlas.getItemIcon(stack.id);
      img.alt = def?.name || '';
      img.draggable = false;
      el.append(img);
      if (stack.count > 1) {
        const cnt = document.createElement('span');
        cnt.className = 'slot-count';
        cnt.textContent = String(stack.count);
        el.append(cnt);
      }
      if (stack.durability != null && def?.maxDurability) {
        const bar = document.createElement('div');
        bar.className = 'slot-dur';
        const fill = document.createElement('div');
        const pct = Math.max(0, Math.min(1, stack.durability / def.maxDurability));
        fill.style.width = `${Math.round(pct * 100)}%`;
        fill.style.background = pct > 0.5 ? '#2ecc40' : pct > 0.25 ? '#ffdc00' : '#ff4136';
        bar.append(fill);
        el.append(bar);
      }
    }
    if (onClick) el.addEventListener('click', (e) => { e.preventDefault(); onClick(e); });
    if (onRightClick) el.addEventListener('contextmenu', (e) => { e.preventDefault(); onRightClick(e); });
    return el;
  }

  _canStackMeta(a, b) {
    return Boolean(
      a && b && a.id === b.id && getMaxStack(a.id) > 1 &&
      !a.enchants && !b.enchants &&
      !a.customName && !b.customName &&
      !a.shulkerItems && !b.shulkerItems
    );
  }

  _tryShiftTransfer(arr, idx, e) {
    if (!e?.shiftKey || !arr[idx]) return false;
    const item = arr[idx];
    const inv = this.app.inventory.slots;
    if (arr === inv) {
      const targetStart = idx < 9 ? 9 : 0;
      const targetEnd = idx < 9 ? 36 : 9;
      for (let i = targetStart; i < targetEnd; i++) {
        const dst = inv[i];
        if (!dst) { inv[i] = item; arr[idx] = null; return true; }
        if (this._canStackMeta(dst, item) && dst.count < getMaxStack(dst.id)) {
          const mv = Math.min(getMaxStack(dst.id) - dst.count, item.count);
          dst.count += mv; item.count -= mv;
          if (item.count <= 0) { arr[idx] = null; return true; }
        }
      }
    }
    return false;
  }

  _handleSlotClick(arr, idx, rerender, filterFn = null, ev = null) {
    if (ev?.shiftKey && !filterFn && this._tryShiftTransfer(arr, idx, ev)) {
      this.lastHotbarHash = '';
      rerender();
      return;
    }
    const cur = arr[idx];
    if (!this.cursorItem) {
      if (cur) {
        this.setCursorItem(cur);
        arr[idx] = null;
      }
    } else {
      if (filterFn && !filterFn(this.cursorItem)) return;
      if (!cur) {
        arr[idx] = this.cursorItem;
        this.setCursorItem(null);
      } else if (this._canStackMeta(cur, this.cursorItem)) {
        const space = getMaxStack(cur.id) - cur.count;
        if (space > 0) {
          const move = Math.min(space, this.cursorItem.count);
          cur.count += move;
          this.cursorItem.count -= move;
          this.setCursorItem(this.cursorItem.count > 0 ? this.cursorItem : null);
        }
      } else {
        arr[idx] = this.cursorItem;
        this.setCursorItem(cur);
      }
    }
    this.lastHotbarHash = '';
    rerender();
  }

  _handleSlotRightClick(arr, idx, rerender, filterFn = null) {
    const cur = arr[idx];
    if (!this.cursorItem) {
      if (cur && cur.count > 1) {
        const half = Math.ceil(cur.count / 2);
        cur.count -= half;
        const copy = this.app.inventory.cloneStack(cur);
        copy.count = half;
        this.setCursorItem(copy);
      }
    } else {
      if (filterFn && !filterFn(this.cursorItem)) return;
      if (!cur) {
        const one = this.app.inventory.cloneStack(this.cursorItem);
        one.count = 1;
        arr[idx] = one;
        this.cursorItem.count -= 1;
        this.setCursorItem(this.cursorItem.count > 0 ? this.cursorItem : null);
      } else if (this._canStackMeta(cur, this.cursorItem) && cur.count < getMaxStack(cur.id)) {
        cur.count += 1;
        this.cursorItem.count -= 1;
        this.setCursorItem(this.cursorItem.count > 0 ? this.cursorItem : null);
      }
    }
    this.lastHotbarHash = '';
    rerender();
  }

  _renderPlayerInvSection(mainContainer, hotbarContainer, rerender) {
    mainContainer.innerHTML = '';
    for (let i = 9; i < 36; i++) {
      mainContainer.append(this._makeSlotEl(
        this.app.inventory.slots[i],
        (e) => this._handleSlotClick(this.app.inventory.slots, i, rerender, null, e),
        () => this._handleSlotRightClick(this.app.inventory.slots, i, rerender)
      ));
    }
    if (hotbarContainer) {
      hotbarContainer.innerHTML = '';
      for (let i = 0; i < 9; i++) {
        hotbarContainer.append(this._makeSlotEl(
          this.app.inventory.slots[i],
          (e) => this._handleSlotClick(this.app.inventory.slots, i, rerender, null, e),
          () => this._handleSlotRightClick(this.app.inventory.slots, i, rerender)
        ));
      }
    }
  }

  _renderRecipeBook(container, gridSize, rerender) {
    container.innerHTML = '';
    const craftable = getCraftableRecipes(this.app.inventory, gridSize);
    if (craftable.length === 0) {
      container.innerHTML = `<div class="empty-msg sm">${this._escape(t('recipes_empty'))}</div>`;
      return;
    }
    for (const r of craftable) {
      const def = getDef(r.output.id);
      const locName = def ? getLocalizedItemName(r.output.id, def.name) : '';
      const item = document.createElement('button');
      item.className = 'recipe-chip';
      item.title = locName;
      item.innerHTML = `<img src="${this.app.atlas.getItemIcon(r.output.id)}" alt="" /><span>${this._escape(locName)}${r.output.count > 1 ? ` ×${r.output.count}` : ''}</span>`;
      item.addEventListener('click', () => {
        if (craftFromInventory(r, this.app.inventory, gridSize)) {
          this.app.sound.playClick();
          this.app._advanceTutorial?.('craft');
          this.app._checkPassiveAdvancements?.();
          this.lastHotbarHash = '';
          rerender();
        }
      });
      container.append(item);
    }
  }

  _renderCraftArea(gridArr, size, gridEl, outEl, rerender) {
    gridEl.innerHTML = '';
    for (let i = 0; i < size * size; i++) {
      gridEl.append(this._makeSlotEl(
        gridArr[i],
        () => this._handleSlotClick(gridArr, i, rerender),
        () => this._handleSlotRightClick(gridArr, i, rerender)
      ));
    }
    outEl.innerHTML = '';
    const match = matchRecipe(gridArr, size);
    if (match) {
      outEl.append(this._makeSlotEl(match.output, () => {
        if (this.cursorItem && (this.cursorItem.id !== match.output.id || this.cursorItem.count + match.output.count > getMaxStack(match.output.id))) {
          return;
        }
        if (!this.cursorItem) this.setCursorItem({ ...match.output });
        else this.cursorItem.count += match.output.count;
        for (let i = 0; i < gridArr.length; i++) {
          if (gridArr[i]) {
            gridArr[i].count -= 1;
            if (gridArr[i].count <= 0) gridArr[i] = null;
          }
        }
        this.app.sound.playClick();
        this.app._checkPassiveAdvancements?.();
        rerender();
      }));
    } else {
      outEl.append(this._makeSlotEl(null));
    }
  }

  renderInventoryModal() {
    const rerender = () => this.renderInventoryModal();
    // Armor slots
    this.els.invArmorSlots.innerHTML = '';
    for (const slotKey of ['helmet', 'chestplate', 'leggings', 'boots']) {
      const stack = this.app.inventory.armor[slotKey];
      const holder = [stack];
      this.els.invArmorSlots.append(this._makeSlotEl(
        stack,
        () => {
          this._handleSlotClick(holder, 0, () => {
            this.app.inventory.armor[slotKey] = holder[0];
            rerender();
          }, (item) => {
            const info = getArmorInfo(item.id);
            return info && info.slot === slotKey;
          });
        },
        null,
        `armor-slot-${slotKey}`
      ));
    }
    if (this.els.invOffhandSlot) {
      this.els.invOffhandSlot.innerHTML = '';
      const oh = [this.app.inventory.offhand];
      this.els.invOffhandSlot.append(this._makeSlotEl(
        oh[0],
        () => this._handleSlotClick(oh, 0, () => {
          this.app.inventory.setOffhand(oh[0]);
          this.lastOffhandHash = '';
          rerender();
        }),
        () => this._handleSlotRightClick(oh, 0, () => {
          this.app.inventory.setOffhand(oh[0]);
          this.lastOffhandHash = '';
          rerender();
        }),
        'offhand-slot'
      ));
    }
    this._renderCraftArea(this.craftGrid2, 2, this.els.invCraft2, this.els.invCraft2Out, rerender);
    this._renderRecipeBook(this.els.invRecipeBook, 2, rerender);
    this._renderPlayerInvSection(this.els.invMainSlots, this.els.invHotbarSlots, rerender);
    if (this.app.player.mode === 'creative') this.renderCreativeCatalog();
  }

  renderCreativeCatalog() {
    if (!this.els.creativeCatalog) return;
    this.els.creativeCatalog.innerHTML = '';
    const ids = getAllPlaceableAndItems();
    const cat = this.creativeCategory || 'all';
    const isCoarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)')?.matches;
    for (const id of ids) {
      const def = getDef(id);
      if (!def) continue;
      if (cat !== 'all' && getCreativeCategory(id) !== cat) continue;
      const locName = getLocalizedItemName(id, def.name);
      if (this.creativeFilter) {
        const hay = `${def.name} ${locName}`.toLowerCase();
        if (!hay.includes(this.creativeFilter)) continue;
      }
      const el = this._makeSlotEl({ id, count: 1 }, () => {
        const count = getMaxStack(id);
        if (isCoarse && !this.cursorItem) {
          this.app.inventory.addItem(id, count, def.maxDurability ?? null);
          this.lastHotbarHash = '';
          this.renderInventoryModal();
          this.showItemToast(locName);
          this.app.sound.playPickup();
          return;
        }
        this.setCursorItem({ id, count, ...(def.maxDurability != null ? { durability: def.maxDurability } : {}) });
        this.app.sound.playClick();
      });
      this.els.creativeCatalog.append(el);
    }
  }

  updateTutorialToast(stepKey = null) {
    if (!this.els.tutorialToast || !this.els.tutorialToastText) return;
    if (!stepKey) {
      this.els.tutorialToast.classList.add('hidden');
      return;
    }
    this.els.tutorialToastText.textContent = t(stepKey);
    this.els.tutorialToast.classList.remove('hidden');
  }

  dismissTutorial() {
    try { localStorage.setItem('mc_neon_tut_done', '1'); } catch {}
    if (this.app) this.app.tutorialStep = 4;
    this.updateTutorialToast(null);
  }

  renderCraftingModal() {
    const rerender = () => this.renderCraftingModal();
    this._renderCraftArea(this.craftGrid3, 3, this.els.craft3Grid, this.els.craft3Out, rerender);
    this._renderRecipeBook(this.els.craft3Recipes, 3, rerender);
    const wrap = this.els.craft3Inv;
    wrap.innerHTML = '';
    const main = document.createElement('div'); main.className = 'slot-grid cols-9';
    const hot = document.createElement('div'); hot.className = 'slot-grid cols-9 hotbar-gap';
    this._renderPlayerInvSection(main, hot, rerender);
    wrap.append(main, hot);
  }

  renderFurnaceModal() {
    const f = this.activeFurnace;
    if (!f) return;
    const rerender = () => this.renderFurnaceModal();
    const bindSlot = (el, key, allowTakeOnly = false) => {
      el.innerHTML = '';
      const arr = [f[key]];
      el.append(this._makeSlotEl(
        f[key],
        () => {
          if (allowTakeOnly && this.cursorItem) return;
          this._handleSlotClick(arr, 0, () => {
            f[key] = arr[0];
            if (this.app.mp.isActive()) this.app.mp.sendFurnaceSync(f);
            rerender();
          });
        },
        () => {
          if (allowTakeOnly) return;
          this._handleSlotRightClick(arr, 0, () => {
            f[key] = arr[0];
            if (this.app.mp.isActive()) this.app.mp.sendFurnaceSync(f);
            rerender();
          });
        }
      ));
    };
    bindSlot(this.els.furnaceIn, 'input');
    bindSlot(this.els.furnaceFuel, 'fuel');
    bindSlot(this.els.furnaceOut, 'output', true);

    const flamePct = f.burnTotal > 0 ? Math.min(1, f.burnTime / f.burnTotal) : 0;
    this.els.furnaceFlame.style.height = `${Math.round(flamePct * 100)}%`;
    const arrowPct = f.cookTotal > 0 ? Math.min(1, f.cookTime / f.cookTotal) : 0;
    this.els.furnaceArrow.style.width = `${Math.round(arrowPct * 100)}%`;

    const wrap = this.els.furnaceInv;
    wrap.innerHTML = '';
    const main = document.createElement('div'); main.className = 'slot-grid cols-9';
    const hot = document.createElement('div'); hot.className = 'slot-grid cols-9 hotbar-gap';
    this._renderPlayerInvSection(main, hot, rerender);
    wrap.append(main, hot);
  }

  renderChestModal() {
    const chest = this.activeChest;
    if (!chest) return;
    const rerender = () => this.renderChestModal();
    this.els.chestGrid.innerHTML = '';
    for (let i = 0; i < 27; i++) {
      this.els.chestGrid.append(this._makeSlotEl(
        chest[i],
        () => this._handleSlotClick(chest, i, () => {
          if (this.app.mp.isActive() && this.activeChestPos) {
            this.app.mp.sendChestSync(this.activeChestPos.x, this.activeChestPos.y, this.activeChestPos.z, chest);
          }
          rerender();
        }, (item) => !(this.activeChestIsShulker && item.id === BLOCK.SHULKER_BOX)),
        () => this._handleSlotRightClick(chest, i, () => {
          if (this.app.mp.isActive() && this.activeChestPos) {
            this.app.mp.sendChestSync(this.activeChestPos.x, this.activeChestPos.y, this.activeChestPos.z, chest);
          }
          rerender();
        }, (item) => !(this.activeChestIsShulker && item.id === BLOCK.SHULKER_BOX))
      ));
    }
    const wrap = this.els.chestInv;
    wrap.innerHTML = '';
    const main = document.createElement('div'); main.className = 'slot-grid cols-9';
    const hot = document.createElement('div'); hot.className = 'slot-grid cols-9 hotbar-gap';
    this._renderPlayerInvSection(main, hot, rerender);
    wrap.append(main, hot);
  }

  showItemToast(name) {
    if (!name) return;
    this.els.itemToast.textContent = name;
    this.els.itemToast.classList.add('show');
    this.toastTimer = 2.0;
  }

  setSpyglassActive(active) {
    this.els.spyglassOverlay?.classList.toggle('hidden', !active);
  }

  renderMapModal() {
    if (!this.els.worldMapCanvas) return;
    if (!this.els.worldMapCanvas.getContext('2d')) {
      const fresh = document.createElement('canvas');
      fresh.id = 'world-map-canvas';
      fresh.width = 240;
      fresh.height = 240;
      fresh.title = 'Click anywhere to pin a Waypoint';
      fresh.addEventListener('click', (e) => {
        const pt = this.app.worldMap.screenToWorld(fresh, e.clientX, e.clientY, this.app.player);
        this.app.worldMap.addWaypoint(`Pin ${this.app.worldMap.waypoints.length + 1}`, pt.x, pt.z, '#ffe873');
        this.renderMapModal();
      });
      this.els.worldMapCanvas.replaceWith(fresh);
      this.els.worldMapCanvas = fresh;
    }
    this.app.worldMap.render(
      this.els.worldMapCanvas,
      this.app.world,
      this.app.player,
      this.app.remotePlayers.list()
    );
    if (!this.els.mapWaypointList) return;
    this.els.mapWaypointList.innerHTML = '';
    if (this.app.worldMap.waypoints.length === 0) {
      this.els.mapWaypointList.innerHTML = '<div class="empty-msg">Tap anywhere on map to pin a waypoint.</div>';
      return;
    }
    this.app.worldMap.waypoints.forEach((wp, idx) => {
      const dist = Math.round(Math.hypot(wp.x - this.app.player.pos.x, wp.z - this.app.player.pos.z));
      const row = document.createElement('div');
      row.className = 'wp-row';
      row.innerHTML = `<span>${this._escape(wp.name)} (${wp.x}, ${wp.z}) • ${dist}m</span>`;
      const del = document.createElement('button');
      del.className = 'mc-btn sm red';
      del.textContent = 'X';
      del.onclick = () => { this.app.worldMap.removeWaypoint(idx); this.renderMapModal(); };
      row.append(del);
      this.els.mapWaypointList.append(row);
    });
  }

  renderTradeModal() {
    if (!this.els.tradeList) return;
    const trades = [
      { give: [ITEM.WHEAT, 4], get: [ITEM.EMERALD, 1] },
      { give: [ITEM.COAL, 6], get: [ITEM.EMERALD, 1] },
      { give: [ITEM.EMERALD, 2], get: [ITEM.GOLDEN_APPLE, 1] },
      { give: [ITEM.EMERALD, 3], get: [ITEM.ENDER_PEARL, 2] },
      { give: [ITEM.EMERALD, 4], get: [ITEM.SPYGLASS, 1] },
      { give: [ITEM.EMERALD, 8], get: [ITEM.MACE, 1] },
    ];
    this.els.tradeList.innerHTML = '';
    for (const tr of trades) {
      const gName = getDef(tr.give[0])?.name || 'Item';
      const rName = getDef(tr.get[0])?.name || 'Item';
      const has = this.app.inventory.countItem(tr.give[0]) >= tr.give[1];
      const row = document.createElement('div');
      row.className = 'trade-row';
      row.innerHTML = `<span>${tr.give[1]}× ${this._escape(gName)} → ${tr.get[1]}× ${this._escape(rName)}</span>`;
      const btn = document.createElement('button');
      btn.className = `mc-btn sm ${has ? 'green' : ''}`;
      btn.textContent = 'Trade';
      btn.disabled = !has;
      btn.onclick = () => {
        if (this.app.inventory.countItem(tr.give[0]) < tr.give[1]) return;
        this.app.inventory.removeItem(tr.give[0], tr.give[1]);
        const rDef = getDef(tr.get[0]);
        this.app.inventory.addItem(tr.get[0], tr.get[1], rDef?.maxDurability ?? null);
        this.app.sound.playXp();
        this.app.advancements?.trigger('adv_trade');
        this.lastHotbarHash = '';
        this.renderTradeModal();
      };
      row.append(btn);
      this.els.tradeList.append(row);
    }
  }

  renderPaletteModal(filter = '') {
    if (!this.els.paletteList) return;
    const actions = [
      { label: 'Give 0.5.2 pre-release Tricky Trials & Copper Kit', run: () => this.handleChatSubmit('/v05kit') },
      { label: 'Locate Trial Chamber (1.21)', run: () => this.handleChatSubmit('/locate trial_chamber') },
      { label: 'Locate Pillager Outpost', run: () => this.handleChatSubmit('/locate pillager_outpost') },
      { label: 'Locate Woodland Mansion', run: () => this.handleChatSubmit('/locate woodland_mansion') },
      { label: 'Start 3-Wave Village Raid', run: () => this.handleChatSubmit('/raid start') },
      { label: 'Summon: Breeze (Trial Chamber)', run: () => this.handleChatSubmit('/summon breeze') },
      { label: 'Summon: Creaking (Pale Garden)', run: () => this.handleChatSubmit('/summon creaking') },
      { label: 'Summon: Horse (Tame with Saddle)', run: () => this.handleChatSubmit('/summon horse') },
      { label: 'Summon: Evoker (Drops Totem)', run: () => this.handleChatSubmit('/summon evoker') },
      { label: 'Give 0.5.2 pre-release Living World Kit (Trident + Gold Armor)', run: () => this.handleChatSubmit('/livingkit') },
      { label: 'Locate Ancient City (Deep Dark)', run: () => this.handleChatSubmit('/locate ancient_city') },
      { label: 'Locate Ocean Monument', run: () => this.handleChatSubmit('/locate monument') },
      { label: 'Locate Cherry Grove', run: () => this.handleChatSubmit('/locate cherry_grove') },
      { label: 'Summon: Warden (Deep Dark Boss)', run: () => this.handleChatSubmit('/summon warden') },
      { label: 'Summon: Elder Guardian', run: () => this.handleChatSubmit('/summon elder_guardian') },
      { label: 'Summon: Axolotl', run: () => this.handleChatSubmit('/summon axolotl') },
      { label: 'Give Beta 0.2 Complete Sandbox Kit', run: () => this.handleChatSubmit('/kit') },
      { label: 'Give Dragon Slayer Boss Kit (Enchanted)', run: () => this.handleChatSubmit('/bosskit') },
      { label: 'Give Redstone & Rail Kit', run: () => this.handleChatSubmit('/redstonekit') },
      { label: 'Travel: Overworld', run: () => this.handleChatSubmit('/dimension overworld') },
      { label: 'Travel: The Nether', run: () => this.handleChatSubmit('/dimension nether') },
      { label: 'Travel: The End (Ender Dragon Boss)', run: () => this.handleChatSubmit('/dimension end') },
      { label: 'Locate Stronghold Portal Room', run: () => this.handleChatSubmit('/locate stronghold') },
      { label: 'Open World Map (M)', run: () => this.openModal('map') },
      { label: 'Time: Day', run: () => this.handleChatSubmit('/time set day') },
      { label: 'Time: Sunset', run: () => this.handleChatSubmit('/time set sunset') },
      { label: 'Time: Night (RGB lights showcase)', run: () => this.handleChatSubmit('/time set night') },
      { label: 'Weather: Clear', run: () => this.handleChatSubmit('/weather clear') },
      { label: 'Weather: Rain (Roof-aware)', run: () => this.handleChatSubmit('/weather rain') },
      { label: 'Gamemode: Creative', run: () => this.handleChatSubmit('/gamemode creative') },
      { label: 'Gamemode: Survival', run: () => this.handleChatSubmit('/gamemode survival') },
      { label: 'Summon: Blaze (Nether)', run: () => this.handleChatSubmit('/summon blaze') },
      { label: 'Summon: Ghast (Nether)', run: () => this.handleChatSubmit('/summon ghast') },
      { label: 'Summon: Piglin (Nether)', run: () => this.handleChatSubmit('/summon piglin') },
      { label: 'Summon: Wolf (Tame with Bone)', run: () => this.handleChatSubmit('/summon wolf') },
      { label: 'Summon: Villager (Trade)', run: () => this.handleChatSubmit('/summon villager') },
      { label: 'Summon: Enderman', run: () => this.handleChatSubmit('/summon enderman') },
      { label: 'Summon: Iron Golem', run: () => this.handleChatSubmit('/summon iron_golem') },
      { label: 'Builder: Glass Sphere (r=3)', run: () => this.handleChatSubmit('/sphere 3 glass') },
      { label: 'Builder: Sandstone Pyramid (r=4)', run: () => this.handleChatSubmit('/pyramid 4 sandstone') },
      { label: 'Builder: Undo Last Build', run: () => this.handleChatSubmit('/undo') },
      { label: 'Heal & Refill Hunger', run: () => this.handleChatSubmit('/heal') },
    ];
    this.els.paletteList.innerHTML = '';
    for (const act of actions) {
      if (filter && !act.label.toLowerCase().includes(filter)) continue;
      const b = document.createElement('button');
      b.className = 'palette-btn';
      b.textContent = act.label;
      b.onclick = () => {
        this.closeAllModals(true);
        act.run();
      };
      this.els.paletteList.append(b);
    }
  }

  renderEnchantModal() {
    if (!this.els.enchantModal) return;
    const rerender = () => this.renderEnchantModal();
    const pos = this.activeEnchantPos || { x: Math.floor(this.app.player.pos.x), y: Math.floor(this.app.player.pos.y), z: Math.floor(this.app.player.pos.z) };
    const bs = countNearbyBookshelves(this.app.world, pos.x, pos.y, pos.z);
    if (this.els.enchantBooks) this.els.enchantBooks.textContent = `${bs}/15 Books`;

    const itemArr = [this.enchantItem];
    this.els.enchantItemSlot.innerHTML = '';
    this.els.enchantItemSlot.append(this._makeSlotEl(this.enchantItem, () => {
      this._handleSlotClick(itemArr, 0, () => { this.enchantItem = itemArr[0]; rerender(); });
    }));
    const lapisArr = [this.enchantLapis];
    this.els.enchantLapisSlot.innerHTML = '';
    this.els.enchantLapisSlot.append(this._makeSlotEl(this.enchantLapis, () => {
      this._handleSlotClick(lapisArr, 0, () => { this.enchantLapis = lapisArr[0]; rerender(); }, (it) => it.id === ITEM.LAPIS_LAZULI);
    }));

    this.els.enchantOffers.innerHTML = '';
    const offers = this.enchantItem && !this.enchantItem.enchants
      ? generateEnchantOffers(this.enchantItem.id, bs, this.app.worldMeta.seed + this.app.player.level)
      : [];
    if (offers.length === 0) {
      this.els.enchantOffers.innerHTML = '<div class="empty-msg">Place unenchanted weapon, tool, bow or armor + Lapis Lazuli.</div>';
    } else {
      for (const o of offers) {
        const lapisOk = this.app.player.mode === 'creative' || (this.enchantLapis?.id === ITEM.LAPIS_LAZULI && this.enchantLapis.count >= o.lapisCost);
        const xpOk = this.app.player.mode === 'creative' || this.app.player.level >= o.xpCost;
        const btn = document.createElement('button');
        btn.className = 'enchant-offer-btn';
        btn.disabled = !(lapisOk && xpOk);
        btn.innerHTML = `<span>${this._escape(o.previewName)}</span><span style="color:#7bff54;">${o.xpCost} Lvl • ${o.lapisCost} Lapis</span>`;
        btn.onclick = () => {
          if (this.app.player.mode === 'survival') {
            this.app.player.level = Math.max(0, this.app.player.level - o.xpCost);
            this.app.player.xp = Math.max(0, this.app.player.xp - o.xpCost * 20);
            this.enchantLapis.count -= o.lapisCost;
            if (this.enchantLapis.count <= 0) this.enchantLapis = null;
          }
          applyEnchantOffer(this.enchantItem, o);
          this.app.sound.playEnchant();
          this.app.advancements?.trigger('story_enchant_item');
          this.lastHotbarHash = '';
          rerender();
        };
        this.els.enchantOffers.append(btn);
      }
    }

    this.els.enchantInv.innerHTML = '';
    const main = document.createElement('div'); main.className = 'slot-grid cols-9';
    const hot = document.createElement('div'); hot.className = 'slot-grid cols-9 hotbar-gap';
    this._renderPlayerInvSection(main, hot, rerender);
    this.els.enchantInv.append(main, hot);
  }

  renderAnvilModal() {
    if (!this.els.anvilModal) return;
    const rerender = () => this.renderAnvilModal();
    const lArr = [this.anvilLeft], rArr = [this.anvilRight];
    this.els.anvilLeftSlot.innerHTML = '';
    this.els.anvilLeftSlot.append(this._makeSlotEl(this.anvilLeft, () => this._handleSlotClick(lArr, 0, () => { this.anvilLeft = lArr[0]; rerender(); })));
    this.els.anvilRightSlot.innerHTML = '';
    this.els.anvilRightSlot.append(this._makeSlotEl(this.anvilRight, () => this._handleSlotClick(rArr, 0, () => { this.anvilRight = rArr[0]; rerender(); })));
    const res = computeAnvilResult(this.anvilLeft, this.anvilRight, this.els.anvilRename?.value || '');
    this.els.anvilOutSlot.innerHTML = '';
    if (res) {
      const canPay = this.app.player.mode === 'creative' || this.app.player.level >= res.xpCost;
      this.els.anvilCost.textContent = `Enchantment Cost: ${res.xpCost} Level(s)`;
      this.els.anvilCost.style.color = canPay ? '#1e6e18' : '#a81e1e';
      this.els.anvilOutSlot.append(this._makeSlotEl(res.output, () => {
        if (!canPay || this.cursorItem) return;
        if (this.app.player.mode === 'survival') {
          this.app.player.level = Math.max(0, this.app.player.level - res.xpCost);
          this.app.player.xp = Math.max(0, this.app.player.xp - res.xpCost * 20);
        }
        this.setCursorItem(res.output);
        this.anvilLeft = null;
        if (this.anvilRight) {
          this.anvilRight.count -= 1;
          if (this.anvilRight.count <= 0) this.anvilRight = null;
        }
        if (this.els.anvilRename) this.els.anvilRename.value = '';
        this.app.sound.playAnvil();
        rerender();
      }));
    } else {
      this.els.anvilCost.textContent = '';
      this.els.anvilOutSlot.append(this._makeSlotEl(null));
    }
    this.els.anvilInv.innerHTML = '';
    const main = document.createElement('div'); main.className = 'slot-grid cols-9';
    const hot = document.createElement('div'); hot.className = 'slot-grid cols-9 hotbar-gap';
    this._renderPlayerInvSection(main, hot, rerender);
    this.els.anvilInv.append(main, hot);
  }

  renderBrewingModal() {
    const s = this.activeBrewStand;
    if (!s || !this.els.brewingModal) return;
    const rerender = () => this.renderBrewingModal();
    this.els.brewFuelCharges.textContent = `${s.fuelCharges}/20`;
    const fArr = [s.fuel], iArr = [s.ingredient];
    this.els.brewFuelSlot.innerHTML = '';
    this.els.brewFuelSlot.append(this._makeSlotEl(s.fuel, () => this._handleSlotClick(fArr, 0, () => { s.fuel = fArr[0]; rerender(); })));
    this.els.brewIngSlot.innerHTML = '';
    this.els.brewIngSlot.append(this._makeSlotEl(s.ingredient, () => this._handleSlotClick(iArr, 0, () => { s.ingredient = iArr[0]; rerender(); })));
    [this.els.brewB0, this.els.brewB1, this.els.brewB2].forEach((el, idx) => {
      el.innerHTML = '';
      el.append(this._makeSlotEl(s.bottles[idx], () => this._handleSlotClick(s.bottles, idx, rerender)));
    });
    const pct = s.brewTotal > 0 ? Math.min(1, s.brewTime / s.brewTotal) : 0;
    this.els.brewProgressFill.style.width = `${Math.round(pct * 100)}%`;
    this.els.brewInv.innerHTML = '';
    const main = document.createElement('div'); main.className = 'slot-grid cols-9';
    const hot = document.createElement('div'); hot.className = 'slot-grid cols-9 hotbar-gap';
    this._renderPlayerInvSection(main, hot, rerender);
    this.els.brewInv.append(main, hot);
  }

  renderSmithingModal() {
    if (!this.els.smithingModal) return;
    const rerender = () => this.renderSmithingModal();
    const bind = (el, key) => {
      if (!el) return;
      el.innerHTML = '';
      const arr = [this[key]];
      el.append(this._makeSlotEl(this[key], () => {
        this._handleSlotClick(arr, 0, () => { this[key] = arr[0]; rerender(); });
      }));
    };
    bind(this.els.smithTemplate, 'smithTemplate');
    bind(this.els.smithBase, 'smithBase');
    bind(this.els.smithAddition, 'smithAddition');

    const res = computeSmithingResult(this.smithTemplate, this.smithBase, this.smithAddition);
    if (this.els.smithOut) {
      this.els.smithOut.innerHTML = '';
      if (res) {
        this.els.smithOut.append(this._makeSlotEl(res.output, () => {
          if (this.cursorItem) return;
          this.setCursorItem(res.output);
          if (this.smithTemplate) {
            this.smithTemplate.count -= 1;
            if (this.smithTemplate.count <= 0) this.smithTemplate = null;
          }
          this.smithBase = null;
          if (this.smithAddition) {
            this.smithAddition.count -= 1;
            if (this.smithAddition.count <= 0) this.smithAddition = null;
          }
          this.app.sound.playAnvil();
          this.app.advancements?.trigger('nether_netherite_armor');
          this.lastHotbarHash = '';
          rerender();
        }));
      } else {
        this.els.smithOut.append(this._makeSlotEl(null));
      }
    }

    if (this.els.smithInv) {
      this.els.smithInv.innerHTML = '';
      const main = document.createElement('div'); main.className = 'slot-grid cols-9';
      const hot = document.createElement('div'); hot.className = 'slot-grid cols-9 hotbar-gap';
      this._renderPlayerInvSection(main, hot, rerender);
      this.els.smithInv.append(main, hot);
    }
  }

  renderBeaconModal() {
    const b = this.activeBeacon;
    if (!b || !this.els.beaconModal) return;
    const rerender = () => this.renderBeaconModal();
    const evalRes = evaluateBeaconPyramid(this.app.world, b.x, b.y, b.z);
    b.level = evalRes.level;

    if (this.els.beaconTierInfo) {
      if (!evalRes.skyClear) {
        this.els.beaconTierInfo.textContent = `Sky blocked above Beacon! (Pyramid Level ${evalRes.level})`;
        this.els.beaconTierInfo.classList.add('err');
      } else if (evalRes.level <= 0) {
        this.els.beaconTierInfo.textContent = 'Build a 3×3 Iron/Gold/Diamond/Emerald/Netherite base under Beacon.';
        this.els.beaconTierInfo.classList.add('err');
      } else {
        this.els.beaconTierInfo.textContent = `Pyramid Level ${evalRes.level}/4 • Radius ${evalRes.radius}m${b.primary ? ` • Active: ${EFFECT_LABELS[b.primary]?.label || b.primary}` : ''}`;
        this.els.beaconTierInfo.classList.remove('err');
      }
    }

    if (this.els.beaconPowers) {
      this.els.beaconPowers.innerHTML = '';
      for (const p of BEACON_POWERS) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `beacon-power-btn${this.beaconSelectedPower === p.id ? ' selected' : ''}`;
        btn.disabled = evalRes.level < p.minLevel;
        btn.textContent = `${p.name} (L${p.minLevel}+)`;
        btn.onclick = () => {
          this.beaconSelectedPower = p.id;
          rerender();
        };
        this.els.beaconPowers.append(btn);
      }
    }

    this.els.beaconSecondaryRow?.classList.toggle('hidden', evalRes.level < 4);
    if (this.els.beaconPaySlot) {
      this.els.beaconPaySlot.innerHTML = '';
      const arr = [this.beaconPay];
      this.els.beaconPaySlot.append(this._makeSlotEl(this.beaconPay, () => {
        this._handleSlotClick(arr, 0, () => { this.beaconPay = arr[0]; rerender(); }, (it) => BEACON_PAYMENT_IDS.includes(it.id));
      }));
    }

    if (this.els.btnBeaconActivate) {
      const pDef = BEACON_POWERS.find((p) => p.id === this.beaconSelectedPower);
      const canPay = this.app.player.mode === 'creative' || Boolean(this.beaconPay && BEACON_PAYMENT_IDS.includes(this.beaconPay.id));
      const ready = evalRes.skyClear && evalRes.level >= (pDef?.minLevel || 1) && canPay;
      this.els.btnBeaconActivate.disabled = !ready;
      this.els.btnBeaconActivate.onclick = () => {
        if (!ready) return;
        if (this.app.player.mode === 'survival' && this.beaconPay) {
          this.beaconPay.count -= 1;
          if (this.beaconPay.count <= 0) this.beaconPay = null;
        }
        b.primary = this.beaconSelectedPower;
        if (evalRes.level >= 4) {
          const checked = this.els.beaconModal.querySelector('input[name="beacon-sec"]:checked');
          b.secondary = checked?.value || 'regen';
        } else {
          b.secondary = false;
        }
        this.app.sound.playEnchant();
        this.app.advancements?.trigger('end_beacon');
        this.addChat(`Beacon activated: ${EFFECT_LABELS[b.primary]?.label || b.primary} (${evalRes.radius}m radius)!`, 'sys');
        rerender();
      };
    }

    if (this.els.beaconInv) {
      this.els.beaconInv.innerHTML = '';
      const main = document.createElement('div'); main.className = 'slot-grid cols-9';
      const hot = document.createElement('div'); hot.className = 'slot-grid cols-9 hotbar-gap';
      this._renderPlayerInvSection(main, hot, rerender);
      this.els.beaconInv.append(main, hot);
    }
  }

  updateHUD(dt) {
    const { player, inventory, world, sky, fps, miningProgress } = this.app;

    // Furnace & Brewing live progress refresh
    if (this.activeModal === 'furnace' && this.activeFurnace) {
      const f = this.activeFurnace;
      const flamePct = f.burnTotal > 0 ? Math.min(1, f.burnTime / f.burnTotal) : 0;
      this.els.furnaceFlame.style.height = `${Math.round(flamePct * 100)}%`;
      const arrowPct = f.cookTotal > 0 ? Math.min(1, f.cookTime / f.cookTotal) : 0;
      this.els.furnaceArrow.style.width = `${Math.round(arrowPct * 100)}%`;
    }
    if (this.activeModal === 'brewing' && this.activeBrewStand) {
      const s = this.activeBrewStand;
      this.els.brewFuelCharges.textContent = `${s.fuelCharges}/20`;
      const pct = s.brewTotal > 0 ? Math.min(1, s.brewTime / s.brewTotal) : 0;
      this.els.brewProgressFill.style.width = `${Math.round(pct * 100)}%`;
    }

    // Toast fade
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.els.itemToast.classList.remove('show');
    }

    // Overlays (dirty-checked to eliminate steady-state DOM writes)
    const uw = Boolean(player.headUnderwater);
    if (uw !== this._prevUnderwater) {
      this._prevUnderwater = uw;
      this.els.underwaterOverlay.classList.toggle('hidden', !uw);
    }
    const inLv = Boolean(player.headInLava || player.inLava);
    if (inLv !== this._prevLava) {
      this._prevLava = inLv;
      this.els.lavaOverlay.classList.toggle('hidden', !inLv);
    }
    if (this.els.portalOverlay) {
      const pp = player.portalProgress || 0;
      const pVis = pp > 0.02;
      if (pVis !== this._prevPortalVis) {
        this._prevPortalVis = pVis;
        this.els.portalOverlay.classList.toggle('hidden', !pVis);
      }
      if (pVis) {
        const pOp = Math.min(0.95, pp / 2.2).toFixed(2);
        if (pOp !== this._prevPortalOp) {
          this._prevPortalOp = pOp;
          this.els.portalOverlay.style.opacity = pOp;
        }
      }
    }
    if (this.els.sleepOverlay) {
      const sp = player.sleepFade || 0;
      const sVis = sp > 0.01;
      if (sVis !== this._prevSleepVis) {
        this._prevSleepVis = sVis;
        this.els.sleepOverlay.classList.toggle('hidden', !sVis);
      }
      if (sVis) {
        const sOp = Math.min(1, sp).toFixed(2);
        if (sOp !== this._prevSleepOp) {
          this._prevSleepOp = sOp;
          this.els.sleepOverlay.style.opacity = sOp;
        }
      }
    }
    if (this.els.darknessOverlay) {
      const hasDark = Boolean(player.effects?.darkness > 0);
      if (hasDark !== this._prevDarkVis) {
        this._prevDarkVis = hasDark;
        this.els.darknessOverlay.classList.toggle('hidden', !hasDark);
      }
      if (hasDark) {
        const pulse = 0.62 + Math.sin(performance.now() * 0.0028) * 0.28;
        this.els.darknessOverlay.style.opacity = pulse.toFixed(2);
      }
    }
    const dOp = player.damageFlash > 0 ? Math.min(0.65, player.damageFlash * 1.5).toFixed(2) : '0';
    if (dOp !== this._prevDmgOp) {
      this._prevDmgOp = dOp;
      this.els.damageFlash.style.opacity = dOp;
    }

    // Boss bar (Warden > Wither > Ender Dragon)
    const wds = this.app.warden?.getState?.();
    const ws = this.app.wither?.getState?.();
    const bs = this.app.boss?.getState?.();
    if (this.els.bossBar) {
      const showWarden = Boolean(wds?.active);
      const showWither = !showWarden && Boolean(ws?.active);
      const showDragon = !showWarden && !showWither && Boolean(bs?.active);
      const showBoss = showWarden || showWither || showDragon;
      if (showBoss !== this._prevBossVis) {
        this._prevBossVis = showBoss;
        this.els.bossBar.classList.toggle('hidden', !showBoss);
      }
      if (showBoss) {
        this.els.bossBar.classList.toggle('warden-boss', showWarden);
        this.els.bossBar.classList.toggle('wither-boss', showWither);
        if (showWarden) {
          const bHash = `WD|${wds.hp}|${wds.anger}|${getLanguage()}`;
          if (bHash !== this.lastBossHash) {
            this.lastBossHash = bHash;
            this.els.bossBarTitle.textContent = `${t('boss_warden')} | ${wds.hp}/${wds.maxHp} HP | ${t('boss_anger', { n: wds.anger })}`;
            this.els.bossBarFill.style.width = `${Math.max(0, Math.round((wds.hp / wds.maxHp) * 100))}%`;
          }
        } else if (showWither) {
          const bHash = `W|${ws.hp}|${ws.phase}|${ws.charging}|${getLanguage()}`;
          if (bHash !== this.lastBossHash) {
            this.lastBossHash = bHash;
            const state = ws.charging ? ` | ${t('boss_charging')}` : (ws.phase === 2 ? ` | ${t('boss_armored')}` : '');
            this.els.bossBarTitle.textContent = `${t('boss_wither')} | ${ws.hp}/${ws.maxHp} HP${state}`;
            this.els.bossBarFill.style.width = `${Math.max(0, Math.round((ws.hp / ws.maxHp) * 100))}%`;
          }
        } else {
          const bHash = `D|${bs.hp}|${bs.crystalsAlive}|${getLanguage()}`;
          if (bHash !== this.lastBossHash) {
            this.lastBossHash = bHash;
            const cr = bs.crystalsAlive > 0 ? ` | ${t('boss_crystals', { n: bs.crystalsAlive })}` : '';
            this.els.bossBarTitle.textContent = `${t('boss_dragon')} | ${bs.hp}/${bs.maxHp} HP${cr}`;
            this.els.bossBarFill.style.width = `${Math.max(0, Math.round((bs.hp / bs.maxHp) * 100))}%`;
          }
        }
      }
    }

    // Elytra glide speed pill
    if (this.els.glideIndicator) {
      const gliding = Boolean(player.gliding);
      if (gliding !== this._prevGlideVis) {
        this._prevGlideVis = gliding;
        this.els.glideIndicator.classList.toggle('hidden', !gliding);
      }
      if (gliding) {
        const spd = Math.hypot(player.vel.x, player.vel.y, player.vel.z);
        this.els.glideIndicator.textContent = `ELYTRA ${spd.toFixed(1)} m/s${player.fireworkBoostTimer > 0 ? ' • BOOST' : ''}`;
      }
    }

    // Active status effects badges (zero-array hash build)
    let eHash = '';
    const effObj = player.effects;
    if (effObj) {
      for (const k in effObj) {
        const t = effObj[k];
        if (t > 0) eHash += `${k}:${Math.ceil(t)},`;
      }
    }
    if (this.els.effectsBar && eHash !== this.lastEffectsHash) {
      this.lastEffectsHash = eHash;
      this.els.effectsBar.innerHTML = '';
      if (effObj) {
        for (const k in effObj) {
          const t = effObj[k];
          if (t <= 0) continue;
          const meta = EFFECT_LABELS[k] || { label: k, color: '#9ecbff' };
          const p = document.createElement('div');
          p.className = 'effect-pill';
          p.style.borderLeftColor = meta.color;
          p.textContent = `${meta.label} ${Math.ceil(t)}s`;
          this.els.effectsBar.append(p);
        }
      }
    }

    // Mining bar & Bow/Eat charge bar (dirty-checked)
    const mVis = miningProgress > 0.02;
    if (mVis !== this._prevMineVis) {
      this._prevMineVis = mVis;
      this.els.mineBarWrap.classList.toggle('hidden', !mVis);
    }
    if (mVis) {
      const mPct = Math.round(Math.min(1, miningProgress) * 100);
      if (mPct !== this._prevMinePct) {
        this._prevMinePct = mPct;
        this.els.mineBarFill.style.width = `${mPct}%`;
      }
    }
    const chg = Math.max(player.bowCharge || 0, player.eatProgress || 0);
    if (this.els.chargeBarWrap) {
      const cVis = chg > 0.02;
      if (cVis !== this._prevChgVis) {
        this._prevChgVis = cVis;
        this.els.chargeBarWrap.classList.toggle('hidden', !cVis);
      }
      if (cVis) {
        const cPct = Math.round(Math.min(1, chg) * 100);
        if (cPct !== this._prevChgPct) {
          this._prevChgPct = cPct;
          this.els.chargeBarFill.style.width = `${cPct}%`;
        }
      }
    }

    // Dirty-checked Hotbar (zero slice/map/join allocations!)
    let hHash = `${inventory.selectedSlot}|`;
    const slots = inventory.slots;
    for (let i = 0; i < 9; i++) {
      const s = slots[i];
      if (s) hHash += `${s.id}:${s.count}:${s.durability ?? ''}:${s.enchants ? 1 : 0}:${s.customName || ''},`;
      else hHash += ',';
    }
    if (hHash !== this.lastHotbarHash) {
      this.lastHotbarHash = hHash;
      this.els.hotbar.innerHTML = '';
      for (let i = 0; i < 9; i++) {
        const el = this._makeSlotEl(
          inventory.slots[i],
          () => {
            inventory.setSelectedSlot(i);
            const s = inventory.getSelected();
            this.showItemToast(s ? (s.customName || getDef(s.id)?.name) : '');
            this.lastHotbarHash = '';
          },
          null,
          i === inventory.selectedSlot ? 'selected' : ''
        );
        this.els.hotbar.append(el);
      }
    }

    if (this.els.offhandSlot) {
      const oh = inventory.offhand;
      const ohHash = oh ? `${oh.id}:${oh.count}:${oh.durability ?? ''}:${oh.enchants ? 1 : 0}:${oh.customName || ''}` : '';
      if (ohHash !== this.lastOffhandHash) {
        this.lastOffhandHash = ohHash;
        const fresh = this._makeSlotEl(oh, () => this.app.swapOffhand(), null, 'offhand-slot');
        fresh.id = 'offhand-slot';
        fresh.title = 'Offhand (F)';
        this.els.offhandSlot.replaceWith(fresh);
        this.els.offhandSlot = fresh;
      }
    }

    // Dirty-checked Pixel-Art Status Bars (Survival only)
    const isSurv = player.mode === 'survival';
    const armorDef = inventory.getArmorDefense();
    const showArmor = isSurv && armorDef > 0;
    const showAir = isSurv && (player.headUnderwater || player.air < 9.9);
    if (isSurv !== this._prevSurv) {
      this._prevSurv = isSurv;
      this.els.hearts.classList.toggle('hidden', !isSurv);
      this.els.hunger.classList.toggle('hidden', !isSurv);
    }
    if (showArmor !== this._prevArmorVis) {
      this._prevArmorVis = showArmor;
      this.els.armor.classList.toggle('hidden', !showArmor);
    }
    if (showAir !== this._prevAirVis) {
      this._prevAirVis = showAir;
      this.els.air.classList.toggle('hidden', !showAir);
    }

    const absorb = Math.ceil(player.absorption || 0);
    const poisoned = Boolean(player.effects?.poison > 0);
    const withered = Boolean(player.effects?.wither > 0);
    const sHash = `${isSurv}|${Math.ceil(player.health)}|${absorb}|${poisoned}|${withered}|${Math.ceil(player.hunger)}|${armorDef}|${Math.ceil(player.air)}|${player.xp}|${player.level}`;
    if (sHash !== this.lastStatsHash) {
      this.lastStatsHash = sHash;
      const drawIcons = (el, val, maxIcons, fullKey, halfKey, emptyKey, wobble = false) => {
        el.innerHTML = '';
        for (let i = 0; i < maxIcons; i++) {
          const icon = document.createElement('span');
          icon.className = `stat-icon${wobble ? ' wobble' : ''}`;
          const pts = val - i * 2;
          const src = pts >= 2 ? HUD_ICONS[fullKey] : pts === 1 ? HUD_ICONS[halfKey] : HUD_ICONS[emptyKey];
          icon.style.backgroundImage = `url("${src}")`;
          el.append(icon);
        }
      };
      const lowHp = player.health <= 6;
      const hFull = withered ? 'heart_wither_full' : (poisoned ? 'heart_poison_full' : 'heart_full');
      const hHalf = withered ? 'heart_wither_half' : (poisoned ? 'heart_poison_half' : 'heart_half');
      drawIcons(this.els.hearts, Math.ceil(player.health), 10, hFull, hHalf, 'heart_empty', lowHp);
      if (absorb > 0) {
        const absIcons = Math.ceil(absorb / 2);
        for (let i = 0; i < absIcons; i++) {
          const ic = document.createElement('span');
          ic.className = 'stat-icon';
          ic.style.backgroundImage = `url("${HUD_ICONS[absorb - i * 2 >= 2 ? 'heart_absorb_full' : 'heart_absorb_half']}")`;
          this.els.hearts.append(ic);
        }
      }
      drawIcons(this.els.hunger, Math.ceil(player.hunger), 10, 'food_full', 'food_half', 'food_empty', false);
      drawIcons(this.els.armor, armorDef, 10, 'armor_full', 'armor_half', 'armor_empty', false);

      this.els.air.innerHTML = '';
      for (let i = 0; i < 10; i++) {
        const b = document.createElement('span');
        b.className = 'stat-icon';
        b.style.backgroundImage = `url("${HUD_ICONS[i < Math.ceil(player.air) ? 'bubble_full' : 'bubble_empty']}")`;
        this.els.air.append(b);
      }

      const xpInLvl = player.xp % 20;
      this.els.xpFill.style.width = `${Math.round((xpInLvl / 20) * 100)}%`;
      this.els.xpLevel.textContent = player.level > 0 ? String(player.level) : '';
    }

    // Compact Compass + Nearest Waypoint bar
    const degC = (((player.yaw * 180 / Math.PI) % 360) + 360) % 360;
    const card = degC < 22.5 || degC >= 337.5 ? 'N' : degC < 67.5 ? 'NW' : degC < 112.5 ? 'W' : degC < 157.5 ? 'SW' : degC < 202.5 ? 'S' : degC < 247.5 ? 'SE' : degC < 292.5 ? 'E' : 'NE';
    const nearWp = this.app.worldMap.getNearestWaypoint(player.pos.x, player.pos.z);
    const wpTxt = nearWp ? ` • ${nearWp.name} ${Math.round(nearWp.dist)}m` : '';
    const pxI = Math.floor(player.pos.x);
    const pzI = Math.floor(player.pos.z);
    const cHash = `${card}|${pxI},${pzI}|${wpTxt}`;
    if (this.els.compassBar && cHash !== this.lastCompassHash) {
      this.lastCompassHash = cHash;
      this.els.compassBar.textContent = `${card} • ${pxI}, ${pzI}${wpTxt}`;
    }

    // WAILA targeted block / mob pill
    let wHtml = '';
    if (this.app.targetedMob) {
      const tm = this.app.targetedMob;
      wHtml = `${this._escape(getLocalizedMobName(tm.type))}<span>${Math.ceil(tm.hp)}/${tm.spec.hp} HP</span>`;
    } else if (this.app.targetHit?.hit) {
      const def = getDef(this.app.targetHit.blockId);
      if (def) wHtml = `${this._escape(getLocalizedItemName(this.app.targetHit.blockId, def.name))}${def.tool && def.tool !== 'none' ? `<span>${def.tool}</span>` : ''}`;
    }
    if (this.els.wailaPill && wHtml !== this.lastWailaHash) {
      this.lastWailaHash = wHtml;
      this.els.wailaPill.classList.toggle('hidden', !wHtml);
      this.els.wailaPill.innerHTML = wHtml;
    }

    // F3 Debug overlay (throttled to 0.15s)
    if (this.debugVisible !== this._prevDebugVis) {
      this._prevDebugVis = this.debugVisible;
      this.els.debugOverlay.classList.toggle('hidden', !this.debugVisible);
      this._debugTimer = 0;
    }
    if (this.debugVisible) {
      this._debugTimer = (this._debugTimer || 0) - dt;
      if (this._debugTimer <= 0) {
        this._debugTimer = 0.15;
        const bx = Math.floor(player.pos.x);
        const by = Math.floor(player.pos.y);
        const bz = Math.floor(player.pos.z);
        const biome = world.getBiome(bx, bz);
        const lt = world.getLight(bx, by + 1, bz);
        const rgb = world.getLightRGB(bx, by + 1, bz);
        const deg = (((player.yaw * 180 / Math.PI) % 360) + 360) % 360;
        const facing = deg < 45 || deg >= 315 ? 'North (-Z)' : deg < 135 ? 'West (-X)' : deg < 225 ? 'South (+Z)' : 'East (+X)';
        const calls = this.app._lastSceneCalls ?? this.app.renderer?.info?.render?.calls ?? 0;
        const tris = this.app._lastSceneTris ?? this.app.renderer?.info?.render?.triangles ?? 0;
        const backend = (this.app.rendererBackend || 'webgpu').toUpperCase();
        this.els.debugOverlay.innerHTML = [
          `Minecraft Neon 1.1.0 (${backend}) • ${fps} FPS • Dim: ${this._escape(world.dimension)} (${this._escape(this.app.worldMeta.worldType)})`,
          `Calls: ${calls} | Tris: ${tris} | Workers: ${this.app._meshWorkers?.length || 0}`,
          `XYZ: ${player.pos.x.toFixed(1)} / ${player.pos.y.toFixed(1)} / ${player.pos.z.toFixed(1)}`,
          `Chunk: ${Math.floor(bx / 16)}, ${Math.floor(bz / 16)} (${((bx % 16) + 16) % 16}, ${by}, ${((bz % 16) + 16) % 16})`,
          `Facing: ${facing} (yaw ${deg.toFixed(0)}° pitch ${(player.pitch * 180 / Math.PI).toFixed(0)}°)`,
          `Biome: ${this._escape(BIOME_LABELS[biome] || biome)}${by < 44 && world.dimension === 'overworld' ? ` (Cave: ${this._escape(world.noise.getCaveBiome?.(bx, bz) || 'std')})` : ''} | Acoustic: ${this._escape(this.app.sound.currentZone)}`,
          `Light: sky ${lt.sky} / blk ${lt.block} | RGB: ${rgb[0]},${rgb[1]},${rgb[2]}`,
          `Chunks: ${world.chunks.size} | Mobs: ${this.app.mobs.mobs.length} | Drops: ${this.app.drops.drops.length}`,
          `Mode: ${this._escape(player.mode)}${player.flying ? ' (flying)' : ''} | Time: ${Math.round(sky.dayTime)} | Seed: ${this._escape(String(this.app.worldMeta.seed))}`,
        ].join('<br/>');
      }
    }
  }

  renderSkinPicker() {
    if (!this.els.mpSkinPicker) return;
    this.els.mpSkinPicker.innerHTML = '';
    for (const s of SKIN_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `skin-chip${this.app.mp.skin === s.id ? ' selected' : ''}`;
      btn.title = s.label;
      btn.innerHTML = `<img src="${renderSkinPreviewDataUrl(s.id)}" alt="${this._escape(s.label)}" />`;
      btn.addEventListener('click', () => {
        this.app.mp.setProfile(this.els.mpNickname?.value || this.app.mp.playerName, s.id);
        this.renderSkinPicker();
      });
      this.els.mpSkinPicker.append(btn);
    }
  }

  _syncProfileFromUI() {
    this.app.mp.setProfile(this.els.mpNickname?.value || this.app.mp.playerName, this.app.mp.skin);
  }

  switchMpTab(tab) {
    document.querySelectorAll('[data-mp-tab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.mpTab === tab);
    });
    for (const name of ['servers', 'join', 'host']) {
      document.getElementById(`mp-tab-${name}`)?.classList.toggle('hidden', name !== tab);
    }
    if (tab === 'servers') this.refreshServerList();
  }

  setMpStatus(text, isErr = false) {
    if (!this.els.mpStatusBar) return;
    if (!text) {
      this.els.mpStatusBar.classList.add('hidden');
      return;
    }
    this.els.mpStatusBar.textContent = text;
    this.els.mpStatusBar.classList.toggle('err', isErr);
    this.els.mpStatusBar.classList.remove('hidden');
  }

  async _runMpAction(fn) {
    this.setMpStatus(t('mp_connecting'), false);
    try {
      await fn();
      this.setMpStatus('', false);
    } catch (err) {
      this.setMpStatus(err?.message || String(err), true);
    }
  }

  openMultiplayerModal(prefillCode = '') {
    if (this.els.mpNickname) this.els.mpNickname.value = this.app.mp.playerName;
    this.renderSkinPicker();
    this.setMpStatus('', false);
    this.openModal('mp');
    if (prefillCode) {
      const code = normalizeRoomCode(prefillCode);
      if (this.els.mpJoinCode) this.els.mpJoinCode.value = code;
      this.switchMpTab('join');
      this.setMpStatus(t('mp_invite_ready', { code }), false);
    } else {
      this.switchMpTab('servers');
    }
  }

  async refreshServerList() {
    if (!this.els.mpServerList) return;
    this.els.mpServerList.innerHTML = `<div class="empty-msg">${this._escape(t('mp_loading_servers'))}</div>`;
    try {
      const rooms = await this.app.mp.listPublicRooms();
      this.els.mpServerList.innerHTML = '';
      if (rooms.length === 0) {
        this.els.mpServerList.innerHTML = `<div class="empty-msg">${this._escape(t('mp_no_rooms'))}</div>`;
        return;
      }
      for (const r of rooms) {
        const row = document.createElement('div');
        row.className = 'world-row';
        const lock = r.hasPassword ? `<span class="mp-badge lock">${this._escape(t('mp_badge_lock'))}</span>` : '';
        const pvp = r.pvp ? '<span class="mp-badge">PvP</span>' : '';
        const modeLabel = t(r.mode);
        const typeKey = `wt_${r.worldType}`;
        const typeLabel = t(typeKey) === typeKey ? r.worldType : t(typeKey);
        row.innerHTML = `<div class="world-info"><strong>${this._escape(r.name)} ${lock}${pvp}</strong><span>#${this._escape(r.code)} • ${this._escape(r.hostName)} • ${Number(r.players) || 0}/${Number(r.maxPlayers) || 0} • ${this._escape(modeLabel)} • ${this._escape(typeLabel)}</span></div>`;
        const btn = document.createElement('button');
        btn.className = 'mc-btn sm green';
        btn.textContent = r.players >= r.maxPlayers ? t('mp_full') : t('mp_join');
        btn.disabled = r.players >= r.maxPlayers;
        btn.addEventListener('click', () => {
          this._syncProfileFromUI();
          if (r.hasPassword) {
            if (this.els.mpJoinCode) this.els.mpJoinCode.value = r.code;
            this.switchMpTab('join');
            this.els.mpJoinPass?.focus();
            this.setMpStatus(t('mp_pass_required', { code: r.code }), false);
            return;
          }
          this._runMpAction(() => this.app.joinOnlineRoom(r.code, ''));
        });
        row.append(btn);
        this.els.mpServerList.append(row);
      }
    } catch (err) {
      this.els.mpServerList.innerHTML = `<div class="empty-msg">${this._escape(t('mp_fetch_failed', { msg: err?.message || err }))}</div>`;
    }
  }

  _syncPauseMpUI() {
    const active = this.app.mp.isActive();
    const isHost = this.app.mp.isHost();
    this.els.btnOpenOnline?.classList.toggle('hidden', active);
    this.els.btnCopyInvite?.classList.toggle('hidden', !active);
    this.els.btnShareQr?.classList.toggle('hidden', !active);
    this.els.btnToggleVoice?.classList.toggle('hidden', !active);
    if (this.els.btnToggleVoice && active) {
      this.els.btnToggleVoice.textContent = t(this.app.mp.voiceEnabled ? 'voice_on' : 'voice_off');
    }
    this.els.btnTogglePvp?.classList.toggle('hidden', !isHost);
    this.els.btnSaveWorld?.classList.toggle('hidden', this.app.mp.isClient());
    this.els.btnToggleMode?.classList.toggle('hidden', this.app.mp.isClient());
    if (this.els.pauseMpInfo) {
      this.els.pauseMpInfo.classList.toggle('hidden', !active);
      if (active) {
        const stateLabel = isHost ? t('mp_hosting') : t('mp_connected');
        this.els.pauseMpInfo.innerHTML = `${this._escape(stateLabel)} • ${this._escape(t('mp_room_code_short'))}: <strong>${this._escape(this.app.mp.roomCode)}</strong><br/>${this._escape(t('mp_players_short'))}: ${this.app.mp.getPlayerCount()}/${this.app.mp.roomMeta?.maxPlayers || 8} • ${this._escape(t('mp_transport_short'))}: ${this.app.mp.getSelfTransport().toUpperCase()}`;
      }
    }
    if (this.els.btnTogglePvp && isHost) {
      this.els.btnTogglePvp.textContent = t(this.app.mp.roomMeta?.pvp ? 'pvp_on' : 'pvp_off');
    }
    if (this.els.btnQuitTitle) {
      this.els.btnQuitTitle.textContent = isHost
        ? t('mp_save_close_quit')
        : (this.app.mp.isClient() ? t('mp_disconnect') : t('save_quit'));
    }
  }

  async copyInviteLink() {
    if (!this.app.mp.isActive()) return;
    const url = buildInviteUrl(this.app.mp.roomCode);
    try {
      await navigator.clipboard.writeText(url);
      this.addChat(`Copied invite link: ${url}`, 'sys');
    } catch {
      this.addChat(`Invite code: ${this.app.mp.roomCode} (${url})`, 'sys');
    }
  }

  setPlayerListVisible(on) {
    this.playerListVisible = Boolean(on) && this.app.mp.isActive();
    this.els.playerListOverlay?.classList.toggle('hidden', !this.playerListVisible);
    if (this.playerListVisible) this.renderPlayerList();
  }

  renderPlayerList() {
    const el = this.els.playerListOverlay;
    if (!el || !this.app.mp.isActive()) return;
    const list = this.app.mp.getRosterList();
    const isHost = this.app.mp.isHost();
    const pvpBadge = this.app.mp.roomMeta?.pvp ? '<span class="mp-badge">PvP ON</span>' : '<span class="mp-badge">PvP OFF</span>';
    el.innerHTML = '';

    const head = document.createElement('div');
    head.className = 'plist-head';
    head.innerHTML = `<span>${this._escape(this.app.mp.roomMeta?.name || 'Server')} • #${this._escape(this.app.mp.roomCode)} (${list.length}/${this.app.mp.roomMeta?.maxPlayers || 8}) ${pvpBadge}</span>`;
    const copyBtn = document.createElement('button');
    copyBtn.className = 'mc-btn sm cyan';
    copyBtn.textContent = 'Copy Invite';
    copyBtn.addEventListener('click', () => this.copyInviteLink());
    head.append(copyBtn);
    el.append(head);

    for (const r of list) {
      const row = document.createElement('div');
      row.className = 'plist-row';
      const isMe = r.id === this.app.mp.peerId;
      const tr = (r.transport || 'relay').toLowerCase();
      const trBadge = tr === 'host'
        ? '<span class="mp-badge">HOST</span>'
        : `<span class="mp-badge ${tr === 'p2p' ? 'p2p' : 'relay'}">${tr.toUpperCase()}</span>`;
      const pingTxt = r.isHost && isMe ? '0ms' : `${isMe ? this.app.mp.localPing : (r.ping || 0)}ms`;
      row.innerHTML = `<img src="${this._escape(renderSkinPreviewDataUrl(r.skin))}" alt="" />
        <div class="plist-name">${this._escape(r.name)}${isMe ? ' (you)' : ''} ${trBadge}</div>
        <span style="font-size:11px;color:#ff8484;">${Math.ceil(r.health ?? 20)}HP</span>
        <span class="plist-ping">${this._escape(pingTxt)}</span>`;
      if (isHost && !isMe) {
        const acts = document.createElement('div');
        acts.className = 'plist-actions';
        const tpBtn = document.createElement('button');
        tpBtn.textContent = 'TP';
        tpBtn.addEventListener('click', () => {
          this.app.mp.teleportPeer(r.id, this.app.player.pos.x, this.app.player.pos.y + 0.5, this.app.player.pos.z);
          this.addChat(`Teleported ${r.name} to you.`, 'sys');
        });
        const kickBtn = document.createElement('button');
        kickBtn.className = 'kick';
        kickBtn.textContent = 'Kick';
        kickBtn.addEventListener('click', () => {
          this.app.mp.kickPeer(r.id);
          this.addChat(`Kicked ${r.name}.`, 'sys');
        });
        acts.append(tpBtn, kickBtn);
        row.append(acts);
      }
      el.append(row);
    }
  }

  updateMpHudBadge() {
    if (!this.els.mpHudBadge) return;
    const active = this.app.mp.isActive();
    this.els.mpHudBadge.classList.toggle('hidden', !active);
    if (!active) return;
    const count = this.app.mp.getPlayerCount();
    const max = this.app.mp.roomMeta?.maxPlayers || 8;
    const tr = this.app.mp.getSelfTransport();
    const ping = this.app.mp.isHost() ? 0 : this.app.mp.localPing;
    const hash = `${this.app.mp.roomCode}|${count}|${max}|${tr}|${ping}`;
    if (hash === this.lastMpBadgeHash) return;
    this.lastMpBadgeHash = hash;
    const trCls = tr === 'p2p' ? 'p2p' : (tr === 'relay' ? 'relay' : '');
    this.els.mpHudBadge.innerHTML = `<span class="code">#${this._escape(this.app.mp.roomCode)}</span><span>${count}/${max}</span><span class="mp-badge ${trCls}">${tr.toUpperCase()}</span>${this.app.mp.isClient() ? `<span>${ping}ms</span>` : ''}`;
    if (this.playerListVisible) this.renderPlayerList();
  }

  syncSettingsDisplay() {
    const rdEl = document.getElementById('set-render-dist');
    const rdVal = document.getElementById('val-render-dist');
    if (rdEl) rdEl.value = String(this.app.settings.renderDistance);
    if (rdVal) rdVal.textContent = t('chunks_unit', { count: this.app.settings.renderDistance });
    const gfxEl = document.getElementById('set-gfx');
    if (gfxEl) gfxEl.value = this.app.settings.graphicsPreset || 'balanced';
    const aoEl = document.getElementById('set-ao');
    if (aoEl) aoEl.checked = Boolean(this.app.settings.smoothAO);
  }

  showBenchmarkReport(res) {
    const modal = document.getElementById('bench-modal');
    const grid = document.getElementById('bench-summary-grid');
    const pre = document.getElementById('bench-json-out');
    if (!modal || !grid || !pre || !res) return;
    const cards = [
      ['AVG FPS', `${res.fpsAvg}`],
      ['1% LOW', `${res.fps1Low}`],
      ['P95 MS', `${res.frameMsP95} ms`],
      ['BACKEND', `${String(res.backend || '').toUpperCase()}`],
      ['TIER / RD', `${res.tier} / ${res.renderDistance}`],
      ['DPR', `${res.dpr}x`],
      ['CHUNKS', `${res.chunksLoaded}`],
      ['GLB LOADED', `${res.glbLoadedCount}/48`],
      ['HEAP', res.jsHeapMB != null ? `${res.jsHeapMB} MB` : 'n/a'],
      ['BOOT', `${res.coldBootMs} ms`],
      ['WORLD', `${res.worldReadyMs} ms`],
      ['JANK >33ms', `${res.jankFrames}/${res.frames}`],
    ];
    grid.innerHTML = cards
      .map(([k, v]) => `<div class="bench-stat"><span class="k">${this._escape(k)}</span><span class="v">${this._escape(v)}</span></div>`)
      .join('');
    pre.textContent = JSON.stringify(res, null, 2);
    this.activeModal = 'bench';
    modal.classList.remove('hidden');
    if (document.pointerLockElement) document.exitPointerLock?.();
  }

  _escape(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
}
