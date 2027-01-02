/**
 * Graphics presets, adaptive DPR, and WebGPU/WebGL2 TSL post-processing.
 * Runs natively on WebGPU (WGSL) with automatic WebGL2 (GLSL 3.00) fallback via Three.js TSL.
 */
import * as THREE from 'three';
import {
  pass,
  uniform,
  screenUV,
  vec2,
  vec3,
  vec4,
  float,
  mix,
  clamp,
  smoothstep,
  length,
  max,
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';

export const GRAPHICS_PRESETS = Object.freeze({
  potato: {
    id: 'potato',
    label: 'Potato (Fastest)',
    shadows: false,
    nearSize: 0,
    farSize: 0,
    pom: false,
    postfx: false,
    bloom: false,
    godRays: false,
    ssao: false,
    pbr: false,
    shaderDetail: 0,
    minDpr: 0.6,
    maxDpr: 0.85,
    renderDistance: 4,
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced (Fast)',
    shadows: false,
    nearSize: 0,
    farSize: 0,
    pom: false,
    postfx: false,
    bloom: false,
    godRays: false,
    ssao: false,
    pbr: true,
    shaderDetail: 0,
    minDpr: 0.65,
    maxDpr: 1.25,
    renderDistance: 6,
  },
  vibrant: {
    id: 'vibrant',
    label: 'Vibrant (PBR + Bloom)',
    shadows: false,
    nearSize: 0,
    farSize: 0,
    pom: false,
    postfx: true,
    bloom: true,
    godRays: false,
    ssao: false,
    pbr: true,
    shaderDetail: 1,
    minDpr: 0.8,
    maxDpr: 1.6,
    renderDistance: 12,
  },
  ultra: {
    id: 'ultra',
    label: 'Ultra (Max DPR + High Bloom)',
    shadows: false,
    nearSize: 0,
    farSize: 0,
    pom: false,
    postfx: true,
    bloom: true,
    godRays: false,
    ssao: false,
    pbr: true,
    shaderDetail: 1,
    minDpr: 1.0,
    maxDpr: 2.0,
    renderDistance: 16,
  },
});

export function getGraphicsPreset(name) {
  return GRAPHICS_PRESETS[name] || GRAPHICS_PRESETS.vibrant;
}

/**
 * Dynamic Adaptive DPR + sustained-low-FPS watchdog targeting smooth gameplay on budget & flagship mobile GPUs.
 */
export class AdaptiveDPR {
  constructor() {
    this.enabled = true;
    this.minDpr = 0.65;
    this.maxDpr = 1.6;
    this.currentDpr = 1.0;
    this._samples = 0;
    this._sumMs = 0;
    this._cooldown = 0;
    this._slowStreaks = 0;
  }

  configure(preset, tierCap = null) {
    const p = typeof preset === 'string' ? getGraphicsPreset(preset) : (preset || GRAPHICS_PRESETS.vibrant);
    const nativeDpr = Math.min(window.devicePixelRatio || 1, 2.0);
    const capMin = tierCap?.minDpr != null ? Math.min(p.minDpr, tierCap.minDpr) : p.minDpr;
    const capMax = tierCap?.maxDpr != null ? Math.min(p.maxDpr, tierCap.maxDpr) : p.maxDpr;
    this.minDpr = Math.min(capMin, nativeDpr);
    this.maxDpr = Math.max(this.minDpr, Math.min(capMax, nativeDpr));
    this.currentDpr = this.enabled ? Math.min(this.maxDpr, Math.max(this.minDpr, nativeDpr * 0.9)) : this.maxDpr;
    this._samples = 0;
    this._sumMs = 0;
    this._slowStreaks = 0;
    return this.currentDpr;
  }

  step(frameMs, dt) {
    if (!this.enabled) return null;
    if (this._cooldown > 0) {
      this._cooldown -= dt;
      return null;
    }
    this._sumMs += Math.min(frameMs, 100);
    this._samples++;
    if (this._samples < 24) return null;

    const avgMs = this._sumMs / this._samples;
    this._samples = 0;
    this._sumMs = 0;

    if (avgMs > 25.0) {
      if (this.currentDpr > this.minDpr + 0.04) {
        const drop = avgMs > 38.0 ? 0.18 : 0.12;
        this.currentDpr = Math.max(this.minDpr, +(this.currentDpr - drop).toFixed(2));
        this._cooldown = 1.0;
        this._slowStreaks = 0;
        return { dpr: this.currentDpr, dropPostfx: false };
      }
      if (avgMs > 36.0) {
        this._slowStreaks++;
        if (this._slowStreaks >= 3) {
          this._slowStreaks = 0;
          this._cooldown = 2.0;
          return { dpr: this.currentDpr, dropPostfx: true };
        }
      }
      return null;
    }
    this._slowStreaks = 0;
    if (avgMs < 14.5 && this.currentDpr < this.maxDpr - 0.04) {
      this.currentDpr = Math.min(this.maxDpr, +(this.currentDpr + 0.08).toFixed(2));
      this._cooldown = 1.6;
      return { dpr: this.currentDpr, dropPostfx: false };
    }
    return null;
  }
}

/**
 * WebGPU-compatible Shadow Cascade state manager.
 * Keeps the legacy public API so main.js stays clean while WebGPU chunk shaders
 * use micro-shadows + smooth vertex AO + cool shadow hemisphere without GLSL overrideMaterial crashes.
 */
export class ShadowCascadeSystem {
  constructor() {
    this.enabled = false;
    this.nearSize = 1536;
    this.farSize = 1024;
  }

  configure(preset) {
    const p = typeof preset === 'string' ? getGraphicsPreset(preset) : (preset || GRAPHICS_PRESETS.vibrant);
    this.enabled = Boolean(p.shadows);
    this.nearSize = p.nearSize || 0;
    this.farSize = p.farSize || 0;
  }

  recreate() {}

  dispose() {}

  render(_renderer, _scene, _playerPos, _sunDir, _skyIntensity, chunkUniforms) {
    if (chunkUniforms?.uShadowEnabled) {
      chunkUniforms.uShadowEnabled.value = 0.0;
    }
  }
}

/**
 * Unified WebGPU / WebGL2 Post-Processing Pipeline using Three.js TSL PostProcessing + BloomNode.
 * Handles selective emissive bloom, underwater tint, darkness, low-HP pulse, spyglass vignette.
 */
export class VibrantPostFX {
  constructor(renderer) {
    this.renderer = renderer;
    this.enabled = true;
    this.bloomEnabled = true;
    this.godRaysEnabled = true;
    this.ssaoEnabled = false;
    this.width = 1;
    this.height = 1;

    this.postProcessing = null;
    this._builtFor = null; // { scene, camera }
    this._uBloomStrength = uniform(0.20);
    this._uUnderwater = uniform(0.0);
    this._uDarkness = uniform(0.0);
    this._uLowHp = uniform(0.0);
    this._uSpyglass = uniform(0.0);
    this._uShowHand = uniform(1.0);
    this._bloomNode = null;
  }

  configure(preset) {
    const p = typeof preset === 'string' ? getGraphicsPreset(preset) : (preset || GRAPHICS_PRESETS.vibrant);
    this.enabled = Boolean(p.postfx);
    this.bloomEnabled = Boolean(p.bloom);
    this.godRaysEnabled = Boolean(p.godRays);
    this.ssaoEnabled = Boolean(p.ssao);
    this._uBloomStrength.value = this.bloomEnabled ? (p.id === 'ultra' ? 0.22 : 0.16) : 0.0;
    if (this._bloomNode) {
      this._bloomNode.strength.value = this._uBloomStrength.value;
    }
    if (!this.enabled) {
      this.recreate();
    }
  }

  resize(width, height) {
    this.width = Math.max(2, Math.floor(width));
    this.height = Math.max(2, Math.floor(height));
  }

  recreate() {
    if (this.postProcessing?.dispose) {
      try { this.postProcessing.dispose(); } catch (_) {}
    }
    this.postProcessing = null;
    this._builtFor = null;
    this._bloomNode = null;
  }

  dispose() {
    this.recreate();
  }

  _ensurePipeline(scene, camera, handScene = null, handCam = null) {
    if (
      this.postProcessing &&
      this._builtFor?.scene === scene &&
      this._builtFor?.camera === camera &&
      this._builtFor?.handScene === handScene &&
      this._builtFor?.handCam === handCam
    ) {
      return true;
    }
    if (typeof THREE.PostProcessing !== 'function') return false;
    try {
      this.recreate();
      const pp = new THREE.PostProcessing(this.renderer);
      const scenePass = pass(scene, camera);
      const sceneColor = scenePass.getTextureNode('output');

      // High-threshold selective emissive bloom in linear space (never blows out sunlit desert sand)
      const bNode = bloom(sceneColor, this._uBloomStrength.value, 0.35, 0.86);
      this._bloomNode = bNode;
      let col = sceneColor.rgb.add(bNode.rgb);

      // Subtle screen vignette + underwater blue tint + darkness + low-HP pulse + spyglass mask
      const dCenter = length(screenUV.sub(vec2(0.5, 0.5)));
      const vig = float(1.0).sub(smoothstep(0.45, 0.85, dCenter).mul(0.24));
      col = col.mul(vig);

      const uwTint = mix(vec3(1.0), vec3(0.72, 0.92, 1.08), this._uUnderwater);
      col = col.mul(uwTint);

      const darkMask = float(1.0).sub(smoothstep(0.18, 0.62, dCenter).mul(0.88).mul(this._uDarkness));
      col = col.mul(darkMask);

      const hpBorder = smoothstep(0.26, 0.68, dCenter).mul(this._uLowHp).mul(0.62);
      col = mix(col, vec3(0.78, 0.06, 0.06), clamp(hpBorder, 0.0, 0.72));

      const spyEdge = smoothstep(0.32, 0.34, dCenter).mul(this._uSpyglass);
      col = col.mul(float(1.0).sub(spyEdge));

      // Composite first-person hand pass inside PostProcessing so WebGPU never clears
      // the swapchain color buffer via a post-PostProcessing clearDepth() + render().
      if (handScene && handCam) {
        const handPass = pass(handScene, handCam);
        const origUpdate = handPass.updateBefore.bind(handPass);
        handPass.updateBefore = (frame) => {
          const r = frame.renderer;
          const prevAlpha = r.getClearAlpha();
          const prevAuto = r.autoClear;
          r.autoClear = true;
          r.setClearAlpha(0);
          origUpdate(frame);
          r.setClearAlpha(prevAlpha);
          r.autoClear = prevAuto;
        };
        const handColor = handPass.getTextureNode('output');
        col = mix(col, handColor.rgb, handColor.a.mul(this._uShowHand));
      }

      pp.outputNode = vec4(max(col, vec3(0.0)), float(1.0));
      this.postProcessing = pp;
      this._builtFor = { scene, camera, handScene, handCam };
      return true;
    } catch (err) {
      console.warn('[VibrantPostFX] TSL PostProcessing fallback to direct render:', err?.message || err);
      this.postProcessing = null;
      this._builtFor = null;
      this._bloomNode = null;
      return false;
    }
  }

  renderScene(scene, camera, opts = {}) {
    this._uUnderwater.value = opts.underwater ? 1.0 : 0.0;
    this._uDarkness.value = opts.darkness ? 1.0 : 0.0;
    this._uLowHp.value = opts.lowHp || 0.0;
    this._uSpyglass.value = opts.spyglass ? 1.0 : 0.0;
    this._uShowHand.value = opts.showHand ? 1.0 : 0.0;
    if (this._bloomNode) {
      this._bloomNode.strength.value = this.bloomEnabled ? (opts.dimension === 1 ? 0.24 : this._uBloomStrength.value) : 0.0;
    }

    if (this.enabled && this._ensurePipeline(scene, camera, opts.handScene || null, opts.handCam || null)) {
      const prevAuto = this.renderer.autoClear;
      this.renderer.autoClear = true;
      this.postProcessing.render();
      this.renderer.autoClear = prevAuto;
      return true;
    }

    this.renderer.clear();
    this.renderer.render(scene, camera);
    return false;
  }
}
