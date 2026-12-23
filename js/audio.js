export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.volume = 0.6;
    this.muted = false;
    this.noiseBuffer = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      const length = this.ctx.sampleRate * 0.4;
      this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    } catch {
      this.ctx = null;
    }
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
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
    g.gain.setValueAtTime(gainVal * this.volume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(g).connect(this.ctx.destination);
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
    g.gain.setValueAtTime(gainVal * this.volume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(filter).connect(g).connect(this.ctx.destination);
    src.start(t);
    src.stop(t + duration + 0.02);
  }

  _matFreq(material) {
    switch (material) {
      case 'grass': return 620;
      case 'dirt': return 380;
      case 'sand': return 900;
      case 'wood': return 460;
      case 'glass': return 2200;
      case 'water': return 520;
      default: return 820; // stone
    }
  }

  playStep(material = 'grass') {
    const f = this._matFreq(material) * (0.9 + Math.random() * 0.25);
    this._noise(f, 2.2, 0.06, 0.06);
  }

  playMine(material = 'stone') {
    const f = this._matFreq(material) * (0.85 + Math.random() * 0.3);
    this._noise(f, 3.0, 0.055, 0.09);
  }

  playBreak(material = 'stone') {
    const f = this._matFreq(material);
    this._noise(f * 0.8, 1.5, 0.14, 0.18);
    this._tone('triangle', f * 0.4, f * 0.16, 0.12, 0.1);
  }

  playPlace(material = 'stone') {
    const f = this._matFreq(material);
    this._tone('square', f * 0.35, f * 0.18, 0.07, 0.07);
    this._noise(f * 1.1, 2.0, 0.06, 0.1);
  }

  playAttack() {
    this._noise(1200, 1.4, 0.09, 0.14);
    this._tone('sawtooth', 260, 110, 0.09, 0.08);
  }

  playHurt() {
    this._tone('sawtooth', 220, 75, 0.18, 0.16);
    this._noise(400, 1.0, 0.1, 0.1);
  }

  playEat() {
    for (let i = 0; i < 3; i++) {
      setTimeout(() => this._noise(950 + Math.random() * 300, 3.0, 0.06, 0.09), i * 95);
    }
  }

  playSplash() {
    this._noise(650, 0.9, 0.25, 0.18);
  }

  playHiss() {
    this._noise(3200, 1.8, 0.35, 0.16);
  }

  playExplosion() {
    this._noise(140, 0.6, 0.45, 0.35);
    this._tone('sawtooth', 95, 28, 0.42, 0.26);
  }

  playLevelUp() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      setTimeout(() => this._tone('triangle', n, n * 1.01, 0.16, 0.12), i * 70);
    });
  }

  playClick() {
    this._tone('square', 680, 480, 0.035, 0.05);
  }
}
