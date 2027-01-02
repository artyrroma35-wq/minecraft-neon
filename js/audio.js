import { BIOME, BLOCK } from './constants.js';
import { isSolid } from './blocks.js';

const AUDIO_BASE = './assets/audio';

const SAMPLE_LIST = [
  'step_dirt', 'step_glass', 'step_sand', 'step_snow', 'step_stone', 'step_water', 'step_wood',
  'dig_dirt', 'dig_gravel', 'dig_leaves', 'dig_stone', 'dig_wood',
  'place_block', 'place_metal', 'place_stone',
  'break_glass', 'break_node',
  'chest_open', 'chest_close', 'door_open', 'door_close',
  'eat', 'hurt', 'fall_land', 'splash', 'pickup', 'xp_orb', 'level_up',
  'anvil_clang', 'bow_shoot', 'enchant', 'metal_clang', 'portal',
  'tnt_explode', 'tnt_ignite', 'thunder_boom',
  'rain_storm', 'cave_ambience', 'forest_birds', 'wind_breeze', 'river_water', 'campfire_crackle',
  'calm_cube', 'ambient_piano',
];

// 14 acoustic probing rays: 8 horizontal + 4 diagonal-up + straight up + straight down
const PROBE_DIRS = [
  [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1],
  [0.707, 0, 0.707], [-0.707, 0, 0.707], [0.707, 0, -0.707], [-0.707, 0, -0.707],
  [0.6, 0.8, 0], [-0.6, 0.8, 0], [0, 0.8, 0.6], [0, 0.8, -0.6],
  [0, 1, 0], [0, -1, 0],
];

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.volume = 0.6;
    this.muted = false;
    this.musicEnabled = true;
    this.noiseBuffer = null;

    this.masterGain = null;
    this.lowpass = null;
    this.reverbNode = null;
    this.reverbGain = null;
    this.ambientGain = null;

    this.buffers = new Map(); // name -> AudioBuffer
    this.loading = new Map(); // name -> Promise
    this.warmed = false;

    this.stepSide = 1;
    this.currentZone = 'outdoor';
    this.probeTimer = 0;
    this.targetCutoff = 20000;
    this.targetReverb = 0.04;

    this.activeLoops = new Map(); // name -> { src, gain }
    this.musicTimer = 18;
    this.musicIdx = 0;
    this.musicSrc = null;
    this.musicGain = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      this._warmupCore();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;

      this.lowpass = this.ctx.createBiquadFilter();
      this.lowpass.type = 'lowpass';
      this.lowpass.frequency.value = 20000;
      this.lowpass.Q.value = 0.7;

      // Synthetic 1.3s exponential-decay stereo room/cave impulse response
      this.reverbNode = this.ctx.createConvolver();
      const irLen = Math.floor(this.ctx.sampleRate * 1.3);
      const ir = this.ctx.createBuffer(2, irLen, this.ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < irLen; i++) {
          d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / irLen, 2.8) * 0.45;
        }
      }
      this.reverbNode.buffer = ir;
      this.reverbGain = this.ctx.createGain();
      this.reverbGain.gain.value = 0.04;

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.28;
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.16 : 0;

      // Graph: sources -> masterGain -> lowpass -> destination
      //        sources -> masterGain -> reverbNode -> reverbGain -> lowpass
      this.masterGain.connect(this.lowpass);
      this.masterGain.connect(this.reverbNode);
      this.reverbNode.connect(this.reverbGain);
      this.reverbGain.connect(this.lowpass);
      this.lowpass.connect(this.ctx.destination);

      this.ambientGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);

      const length = this.ctx.sampleRate * 0.4;
      this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;

      this._warmupCore();
    } catch {
      this.ctx = null;
    }
  }

  _warmupCore() {
    if (this.warmed || !this.ctx) return;
    this.warmed = true;
    const priority = [
      'step_dirt', 'step_stone', 'step_wood', 'step_sand', 'step_snow', 'step_glass', 'step_water',
      'dig_dirt', 'dig_stone', 'dig_wood', 'place_block', 'place_stone', 'break_node',
      'hurt', 'eat', 'splash', 'pickup', 'xp_orb', 'door_open', 'door_close', 'chest_open', 'chest_close',
    ];
    for (const n of priority) this._ensureSample(n);
  }

  _ensureSample(name) {
    if (!this.ctx || !SAMPLE_LIST.includes(name)) return null;
    if (this.buffers.has(name)) return this.buffers.get(name);
    if (!this.loading.has(name)) {
      const p = fetch(`${AUDIO_BASE}/${name}.mp3`)
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((ab) => (ab && this.ctx ? this.ctx.decodeAudioData(ab) : null))
        .then((buf) => {
          if (buf) this.buffers.set(name, buf);
          return buf;
        })
        .catch(() => null);
      this.loading.set(name, p);
    }
    return null;
  }

  _playSample(name, { gain = 0.55, rate = 1.0, pan = 0, loop = false, dest = null } = {}) {
    if (!this._ready()) return null;
    const buf = this._ensureSample(name);
    if (!buf) return null;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = rate;
      src.loop = loop;
      const g = this.ctx.createGain();
      g.gain.value = gain;
      let node = src.connect(g);
      if (pan !== 0 && this.ctx.createStereoPanner) {
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = Math.max(-1, Math.min(1, pan));
        node = node.connect(panner);
      }
      node.connect(dest || this.masterGain);
      src.start();
      return { src, gain: g };
    } catch {
      return null;
    }
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = Boolean(enabled);
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicEnabled ? 0.16 : 0, this.ctx.currentTime, 0.25);
    }
    if (!this.musicEnabled && this.musicSrc) {
      try { this.musicSrc.stop(); } catch {}
      this.musicSrc = null;
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.08);
    }
    if (this.muted && this.musicSrc) {
      try { this.musicSrc.stop(); } catch {}
      this.musicSrc = null;
    }
  }

  _ready() {
    return this.ctx && !this.muted && this.volume > 0.01 && this.ctx.state === 'running';
  }

  _tone(type, freqStart, freqEnd, duration, gainVal = 0.14) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);
    }
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(g).connect(this.masterGain || this.ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  _noise(freq, q, duration, gainVal = 0.15) {
    if (!this._ready() || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, t);
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(filter).connect(g).connect(this.masterGain || this.ctx.destination);
    src.start(t);
    src.stop(t + duration + 0.02);
  }

  _matFreq(material) {
    switch (material) {
      case 'grass': return 620;
      case 'dirt': return 380;
      case 'sand': return 900;
      case 'snow': return 1100;
      case 'wood': return 460;
      case 'glass': return 2200;
      case 'water': return 520;
      default: return 820;
    }
  }

  _stepSample(material) {
    switch (material) {
      case 'stone': return 'step_stone';
      case 'wood': return 'step_wood';
      case 'sand': return 'step_sand';
      case 'snow': return 'step_snow';
      case 'glass': return 'step_glass';
      case 'water': return 'step_water';
      default: return 'step_dirt';
    }
  }

  _digSample(material) {
    switch (material) {
      case 'stone': return 'dig_stone';
      case 'wood': return 'dig_wood';
      case 'sand': return 'dig_gravel';
      case 'glass': return 'dig_stone';
      case 'grass': return 'dig_dirt';
      default: return 'dig_dirt';
    }
  }

  playStep(material = 'grass') {
    this.stepSide = -this.stepSide;
    const rate = 0.93 + Math.random() * 0.14;
    if (this._playSample(this._stepSample(material), { gain: 0.34, rate, pan: this.stepSide * 0.14 })) return;
    const f = this._matFreq(material) * rate;
    this._noise(f, 2.2, 0.06, 0.06);
  }

  playMine(material = 'stone') {
    const rate = 0.9 + Math.random() * 0.2;
    if (this._playSample(this._digSample(material), { gain: 0.40, rate })) return;
    const f = this._matFreq(material) * rate;
    this._noise(f, 3.0, 0.055, 0.09);
  }

  playBreak(material = 'stone') {
    const sName = material === 'glass' ? 'break_glass' : (material === 'grass' ? 'dig_leaves' : 'break_node');
    if (this._playSample(sName, { gain: 0.60, rate: 0.95 + Math.random() * 0.1 })) return;
    const f = this._matFreq(material);
    this._noise(f * 0.8, 1.5, 0.14, 0.18);
    this._tone('triangle', f * 0.4, f * 0.16, 0.12, 0.1);
  }

  playPlace(material = 'stone') {
    const sName = material === 'stone' ? 'place_stone' : (material === 'glass' ? 'place_metal' : 'place_block');
    if (this._playSample(sName, { gain: 0.50, rate: 0.94 + Math.random() * 0.12 })) return;
    const f = this._matFreq(material);
    this._tone('square', f * 0.35, f * 0.18, 0.07, 0.07);
    this._noise(f * 1.1, 2.0, 0.06, 0.1);
  }

  playDoor(open = true) {
    if (this._playSample(open ? 'door_open' : 'door_close', { gain: 0.55 })) return;
    this._tone('triangle', open ? 240 : 190, open ? 320 : 120, 0.12, 0.1);
  }

  playChest(open = true) {
    if (this._playSample(open ? 'chest_open' : 'chest_close', { gain: 0.5 })) return;
    this._tone('triangle', open ? 280 : 200, open ? 360 : 140, 0.14, 0.1);
  }

  playFallLand(intensity = 0.5) {
    const g = Math.min(0.75, 0.25 + intensity * 0.45);
    if (this._playSample('fall_land', { gain: g, rate: 0.95 + Math.random() * 0.1 })) return;
    this._noise(320, 1.2, 0.1, g * 0.35);
  }

  playPickup() {
    if (this._playSample('pickup', { gain: 0.38, rate: 0.95 + Math.random() * 0.18 })) return;
    this._tone('sine', 640, 960, 0.08, 0.08);
  }

  playXp() {
    if (this._playSample('xp_orb', { gain: 0.38, rate: 0.9 + Math.random() * 0.25 })) return;
    this._tone('sine', 780, 1120, 0.09, 0.08);
  }

  playAnvil() {
    if (this._playSample('anvil_clang', { gain: 0.68 })) return;
    this._tone('square', 440, 220, 0.22, 0.14);
  }

  playPortal() {
    if (this._playSample('portal', { gain: 0.52 })) return;
    this._tone('sawtooth', 180, 520, 0.28, 0.12);
  }

  playAttack() {
    if (this._playSample('bow_shoot', { gain: 0.42, rate: 1.2 })) return;
    this._noise(1200, 1.4, 0.09, 0.14);
    this._tone('sawtooth', 260, 110, 0.09, 0.08);
  }

  playHurt() {
    if (this._playSample('hurt', { gain: 0.62, rate: 0.95 + Math.random() * 0.1 })) return;
    this._tone('sawtooth', 220, 75, 0.18, 0.16);
    this._noise(400, 1.0, 0.1, 0.1);
  }

  playEat() {
    if (this._playSample('eat', { gain: 0.55 })) return;
    for (let i = 0; i < 3; i++) {
      setTimeout(() => this._noise(950 + Math.random() * 300, 3.0, 0.06, 0.09), i * 95);
    }
  }

  playSplash() {
    if (this._playSample('splash', { gain: 0.62, rate: 0.92 + Math.random() * 0.16 })) return;
    this._noise(650, 0.9, 0.25, 0.18);
  }

  playHiss() {
    if (this._playSample('tnt_ignite', { gain: 0.58 })) return;
    this._noise(3200, 1.8, 0.35, 0.16);
  }

  playExplosion() {
    if (this._playSample('tnt_explode', { gain: 0.85 })) return;
    this._noise(140, 0.6, 0.45, 0.35);
    this._tone('sawtooth', 95, 28, 0.42, 0.26);
  }

  playLevelUp() {
    if (this._playSample('level_up', { gain: 0.65 })) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      setTimeout(() => this._tone('triangle', n, n * 1.01, 0.16, 0.12), i * 70);
    });
  }

  playClick() {
    this._tone('square', 680, 480, 0.035, 0.05);
  }

  playBow() {
    if (this._playSample('bow_shoot', { gain: 0.55, rate: 0.95 + Math.random() * 0.1 })) return;
    this._noise(1100, 1.5, 0.08, 0.14);
  }

  playEnchant() {
    if (this._playSample('enchant', { gain: 0.62 })) return;
    this._tone('sine', 520, 1040, 0.25, 0.14);
  }

  playShieldBlock() {
    if (this._playSample('metal_clang', { gain: 0.58 })) return;
    this._tone('square', 220, 140, 0.1, 0.12);
  }

  playIgnite() {
    if (this._playSample('tnt_ignite', { gain: 0.56 })) return;
    this._noise(3000, 2.0, 0.25, 0.14);
  }

  playThunder() {
    if (this._playSample('thunder_boom', { gain: 0.68 })) return;
    this._noise(90, 0.5, 0.8, 0.25);
  }

  playFizz() {
    this._noise(4200, 1.2, 0.18, 0.16);
  }

  playPiston() {
    this._tone('triangle', 120, 62, 0.12, 0.14);
    this._noise(480, 1.8, 0.08, 0.1);
  }

  playLever() {
    this._tone('square', 480, 320, 0.04, 0.06);
  }

  playBrew() {
    [440, 587, 740].forEach((f, i) => setTimeout(() => this._tone('sine', f, f * 1.05, 0.12, 0.09), i * 85));
  }

  playDragonRoar() {
    this._tone('sawtooth', 98, 42, 0.65, 0.22);
    this._noise(160, 0.6, 0.6, 0.18);
  }

  playSculkShriek() {
    this._tone('sawtooth', 780, 190, 0.85, 0.22);
    this._tone('sine', 1120, 260, 0.72, 0.14);
    this._noise(1400, 1.5, 0.55, 0.12);
  }

  playWardenHeartbeat() {
    this._tone('sine', 64, 38, 0.14, 0.22);
    setTimeout(() => this._tone('sine', 54, 32, 0.16, 0.18), 160);
  }

  playSonicBoom() {
    this._tone('sawtooth', 520, 52, 0.55, 0.26);
    this._noise(420, 1.0, 0.45, 0.20);
  }

  playTridentThrow() {
    this._tone('triangle', 680, 220, 0.16, 0.16);
    this._noise(2600, 2.2, 0.14, 0.10);
  }

  playBarter() {
    this._tone('sine', 420, 620, 0.10, 0.14);
    setTimeout(() => this._tone('sine', 680, 880, 0.12, 0.14), 100);
  }

  _setLoop(name, wantOn, targetGain = 0.25) {
    if (!this._ready()) return;
    const active = this.activeLoops.get(name);
    if (wantOn && !active) {
      const buf = this._ensureSample(name);
      if (buf) {
        const res = this._playSample(name, { gain: 0.001, loop: true, dest: this.ambientGain });
        if (res) {
          res.gain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.6);
          this.activeLoops.set(name, res);
        }
      }
    } else if (active) {
      const g = wantOn ? targetGain : 0.0;
      active.gain.gain.setTargetAtTime(g, this.ctx.currentTime, 0.4);
      if (!wantOn && !active.stopping) {
        active.stopping = true;
        active.stopTimer = setTimeout(() => {
          if (active.stopping) {
            try { active.src.stop(); } catch {}
            this.activeLoops.delete(name);
          }
        }, 1200);
      } else if (wantOn && active.stopping) {
        active.stopping = false;
        clearTimeout(active.stopTimer);
      }
    }
  }

  updateAcoustics(world, pos, isUnderwater, weather, biome, dt, isNight = false) {
    if (!this._ready() || !world || !this.lowpass || !this.reverbGain) return;
    this.probeTimer -= dt;
    if (this.probeTimer <= 0) {
      this.probeTimer = 0.35;
      let hits = 0;
      let stoneHits = 0;
      let woodHits = 0;
      for (const [dx, dy, dz] of PROBE_DIRS) {
        for (let step = 1; step <= 12; step++) {
          const b = world.getBlock(
            Math.floor(pos.x + dx * step),
            Math.floor(pos.y + 1.5 + dy * step),
            Math.floor(pos.z + dz * step)
          );
          if (isSolid(b)) {
            hits++;
            if (b === BLOCK.STONE || b === BLOCK.COBBLESTONE || b === BLOCK.OBSIDIAN || b === BLOCK.AMETHYST_BLOCK || b === BLOCK.DEEPSLATE || b === BLOCK.SCULK || b === BLOCK.PRISMARINE || b === BLOCK.BLACKSTONE) stoneHits++;
            if (b === BLOCK.OAK_PLANKS || b === BLOCK.OAK_LOG || b === BLOCK.BIRCH_PLANKS || b === BLOCK.SPRUCE_PLANKS) woodHits++;
            break;
          }
        }
      }
      const enclosure = hits / PROBE_DIRS.length;
      if (isUnderwater) {
        this.currentZone = 'underwater';
        this.targetCutoff = 480;
        this.targetReverb = 0.30;
      } else if (enclosure > 0.72 && pos.y < 42 && stoneHits > hits * 0.45) {
        this.currentZone = 'deep_cavern';
        this.targetCutoff = 11000;
        this.targetReverb = 0.54;
      } else if (enclosure > 0.65 && stoneHits > woodHits) {
        this.currentZone = 'stone_cave';
        this.targetCutoff = 14000;
        this.targetReverb = 0.38;
      } else if (enclosure > 0.55) {
        this.currentZone = 'wood_room';
        this.targetCutoff = weather === 'rain' ? 4200 : 16500;
        this.targetReverb = 0.22;
      } else if (biome === BIOME.FOREST || biome === BIOME.BIRCH_FOREST || biome === BIOME.TAIGA || biome === BIOME.PALE_GARDEN || biome === BIOME.JUNGLE || biome === BIOME.CHERRY_GROVE) {
        this.currentZone = 'forest';
        this.targetCutoff = 20000;
        this.targetReverb = 0.08;
      } else {
        this.currentZone = 'outdoor';
        this.targetCutoff = 20000;
        this.targetReverb = 0.03;
      }

      const t = this.ctx.currentTime;
      this.lowpass.frequency.setTargetAtTime(this.targetCutoff, t, 0.2);
      this.reverbGain.gain.setTargetAtTime(this.targetReverb, t, 0.25);

      // Adaptive environmental ambience loops
      const inCave = this.currentZone === 'stone_cave' || this.currentZone === 'deep_cavern';
      const rainOn = weather === 'rain' && biome !== BIOME.DESERT && !isUnderwater;
      const birdsOn = !inCave && !rainOn && !isNight && !isUnderwater && this.currentZone === 'forest';
      this._setLoop('rain_storm', rainOn, enclosure > 0.55 ? 0.14 : 0.42);
      this._setLoop('cave_ambience', inCave, 0.45);
      this._setLoop('forest_birds', birdsOn, 0.28);
    }

    // Sync WebAudio 3D AudioListener to player position for spatial PannerNode sounds
    if (this.ctx?.listener && pos) {
      const l = this.ctx.listener;
      const t = this.ctx.currentTime;
      if (l.positionX) {
        l.positionX.setValueAtTime(pos.x, t);
        l.positionY.setValueAtTime(pos.y + 1.6, t);
        l.positionZ.setValueAtTime(pos.z, t);
      } else if (l.setPosition) {
        l.setPosition(pos.x, pos.y + 1.6, pos.z);
      }
    }

    // Gentle calm music cycling with long serene pauses
    if (this.musicEnabled && !this.musicSrc) {
      this.musicTimer -= dt;
      if (this.musicTimer <= 0) {
        const track = this.musicIdx % 2 === 0 ? 'calm_cube' : 'ambient_piano';
        const buf = this._ensureSample(track);
        if (buf) {
          this.musicIdx++;
          const src = this.ctx.createBufferSource();
          src.buffer = buf;
          src.connect(this.musicGain);
          src.onended = () => {
            this.musicSrc = null;
            this.musicTimer = 38 + Math.random() * 24;
          };
          src.start();
          this.musicSrc = src;
        } else {
          this.musicTimer = 8;
        }
      }
    }
  }

  playBlockBreak(material = 'stone', vol = 1) {
    return this.playBreak(material, vol);
  }

  updateListener(x, y, z, yaw = 0, pitch = 0) {
    if (!this.ctx?.listener) return;
    const l = this.ctx.listener;
    const t = this.ctx.currentTime;
    if (l.positionX) {
      l.positionX.setValueAtTime(x, t);
      l.positionY.setValueAtTime(y, t);
      l.positionZ.setValueAtTime(z, t);
    } else if (l.setPosition) {
      l.setPosition(x, y, z);
    }
    const fx = -Math.sin(yaw) * Math.cos(pitch);
    const fy = Math.sin(pitch);
    const fz = -Math.cos(yaw) * Math.cos(pitch);
    if (l.forwardX) {
      l.forwardX.setValueAtTime(fx, t);
      l.forwardY.setValueAtTime(fy, t);
      l.forwardZ.setValueAtTime(fz, t);
      l.upX.setValueAtTime(0, t);
      l.upY.setValueAtTime(1, t);
      l.upZ.setValueAtTime(0, t);
    } else if (l.setOrientation) {
      l.setOrientation(fx, fy, fz, 0, 1, 0);
    }
  }

  _connectSpatial(node, x, y, z, maxDist = 42) {
    if (!this.ctx || x == null || y == null || z == null || !this.ctx.createPanner) {
      node.connect(this.sfxGain || this.master);
      return;
    }
    const p = this.ctx.createPanner();
    p.panningModel = 'HRTF';
    p.distanceModel = 'inverse';
    p.refDistance = 3;
    p.maxDistance = maxDist;
    p.rolloffFactor = 1.2;
    if (p.positionX) {
      p.positionX.value = x;
      p.positionY.value = y;
      p.positionZ.value = z;
    } else if (p.setPosition) {
      p.setPosition(x, y, z);
    }
    node.connect(p);
    p.connect(this.sfxGain || this.master);
  }

  playNoteBlock(instrument = 'harp', freq = 330, x = null, y = null, z = null) {
    if (!this.ctx) this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = instrument === 'bass' || instrument === 'guitar' ? 'triangle' : (instrument === 'bit' || instrument === 'pling' ? 'square' : 'sine');
    const mult = instrument === 'bass' || instrument === 'basedrum' ? 0.5 : (instrument === 'bell' || instrument === 'chime' ? 2.0 : 1.0);
    osc.frequency.setValueAtTime(freq * mult, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.28, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    osc.connect(g);
    this._connectSpatial(g, x, y, z, 36);
    osc.start(t);
    osc.stop(t + 0.45);
  }

  playThunder(x = null, y = null, z = null) {
    if (!this.ctx) this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const dur = 1.6;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ch.length * 0.42));
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(220, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filt);
    filt.connect(g);
    this._connectSpatial(g, x, y, z, 120);
    src.start(t);
  }

  playMusicDisc(disc, x = null, y = null, z = null) {
    this.stopMusicDisc();
    if (!disc || !disc.scale) return;
    if (!this.ctx) this.unlock();
    if (!this.ctx) return;
    let step = 0;
    const beatMs = Math.round((60 / (disc.tempo || 100)) * 500);
    this._discTimer = setInterval(() => {
      if (!this.ctx) return;
      const scale = disc.scale;
      const freq = scale[(step * 2 + (step >> 2)) % scale.length];
      this.playNoteBlock(step % 4 === 0 ? 'bass' : 'pling', freq, x, y, z);
      step++;
      if (step >= 64) this.stopMusicDisc();
    }, beatMs);
  }

  stopMusicDisc() {
    if (this._discTimer) {
      clearInterval(this._discTimer);
      this._discTimer = null;
    }
  }

  playCrit() {
    if (!this.ctx || this.muted) return;
    this._tone('triangle', 540, 210, 0.11, 0.24);
    this._tone('sine', 960, 1280, 0.08, 0.16);
  }

  playMobSound(mobType, kind = 'idle', x = null, y = null, z = null) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const pitchJitter = 0.92 + Math.random() * 0.16;
    const hurtShift = kind === 'hurt' ? 1.24 : kind === 'death' ? 0.72 : 1.0;
    const pm = pitchJitter * hurtShift;
    const vol = kind === 'idle' ? 0.13 : 0.22;

    const voice = (type, f0, f1, dur, gain = vol) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(40, f0 * pm), t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(35, f1 * pm), t + dur);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(gain, t + Math.min(0.02, dur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g);
      this._connectSpatial(g, x, y, z, 22);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    };

    switch (mobType) {
      case 'pig':
        voice('sawtooth', 180, 125, 0.15, vol * 0.75);
        break;
      case 'cow':
        voice('sawtooth', 120, 88, 0.42, vol * 0.72);
        break;
      case 'sheep':
        voice('triangle', 310, 260, 0.34, vol * 0.8);
        break;
      case 'chicken':
        voice('triangle', 680, 480, 0.11, vol * 0.7);
        break;
      case 'wolf':
        voice('sawtooth', 340, 210, 0.14, vol * 0.85);
        break;
      case 'cat':
        voice('sine', 760, 520, 0.26, vol * 0.75);
        break;
      case 'horse':
        voice('sawtooth', 260, 175, 0.28, vol * 0.7);
        break;
      case 'villager':
      case 'wandering_trader':
        voice('triangle', 235, 195, 0.22, vol * 0.85);
        break;
      case 'zombie':
      case 'drowned':
        voice('sawtooth', 135, 82, 0.36, vol * 0.8);
        break;
      case 'skeleton':
      case 'wither_skeleton':
        voice('square', 920, 420, 0.08, vol * 0.55);
        break;
      case 'creeper':
        if (this.noiseBuffer) {
          const src = this.ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const filt = this.ctx.createBiquadFilter();
          filt.type = 'highpass';
          filt.frequency.value = 1800;
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(vol * 1.1, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
          src.connect(filt);
          filt.connect(g);
          this._connectSpatial(g, x, y, z, 22);
          src.start(t);
          src.stop(t + 0.27);
        }
        break;
      case 'enderman':
        voice('sine', 420, 180, 0.32, vol * 0.8);
        break;
      case 'slime':
        voice('sine', 240, 420, 0.12, vol * 0.7);
        break;
      case 'blaze':
      case 'ghast':
        voice('triangle', 520, 290, 0.34, vol * 0.75);
        break;
      default:
        voice('triangle', 280, 190, 0.16, vol * 0.65);
        break;
    }
  }
}
