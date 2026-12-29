/**
 * Vibrant Visuals 2.0 — WebGL2 Renderer Suite (ZERO external dependencies).
 * Includes:
 *  - 2-Cascade Texel-Snapped Sun/Moon Shadow Maps (CSM Near 0..24m + Far 24..96m)
 *  - WebGL2 Post-Processing Pipeline (Depth-aware SSAO, Selective Emissive Bloom,
 *    Volumetric Sun Shafts / God Rays, Underwater Caustic Vignette, Spyglass Optical Mask)
 *  - 4 Graphics Quality Presets (potato / balanced / vibrant / ultra)
 *  - Adaptive DPR 60 FPS Controller
 */
import * as THREE from 'three';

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
    minDpr: 0.75,
    maxDpr: 1.0,
    renderDistance: 3,
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced',
    shadows: true,
    nearSize: 1024,
    farSize: 768,
    pom: false,
    postfx: false,
    bloom: false,
    godRays: false,
    ssao: false,
    minDpr: 0.9,
    maxDpr: 1.35,
    renderDistance: 4,
  },
  vibrant: {
    id: 'vibrant',
    label: 'Vibrant Visuals',
    shadows: true,
    nearSize: 1536,
    farSize: 1024,
    pom: true,
    postfx: true,
    bloom: true,
    godRays: true,
    ssao: false,
    minDpr: 0.85,
    maxDpr: 1.6,
    renderDistance: 5,
  },
  ultra: {
    id: 'ultra',
    label: 'Ultra Iris',
    shadows: true,
    nearSize: 2048,
    farSize: 1536,
    pom: true,
    postfx: true,
    bloom: true,
    godRays: true,
    ssao: true,
    minDpr: 1.0,
    maxDpr: 2.0,
    renderDistance: 6,
  },
});

export function getGraphicsPreset(name) {
  return GRAPHICS_PRESETS[name] || GRAPHICS_PRESETS.vibrant;
}

/**
 * 2-Cascade Texel-Snapped Sun/Moon Shadow Map System.
 * Renders depth into RGBA-packed RenderTargets for crisp mobile WebGL2 compatibility.
 */
export class ShadowCascadeSystem {
  constructor() {
    this.enabled = false;
    this.nearSize = 1536;
    this.farSize = 1024;
    this.nearExtent = 26;
    this.farExtent = 88;
    this.nearRT = null;
    this.farRT = null;
    this.nearCam = new THREE.OrthographicCamera(-26, 26, 26, -26, 1, 220);
    this.farCam = new THREE.OrthographicCamera(-88, 88, 88, -88, 1, 320);
    this.nearMat = new THREE.Matrix4();
    this.farMat = new THREE.Matrix4();
    this._biasMat = new THREE.Matrix4().set(
      0.5, 0, 0, 0.5,
      0, 0.5, 0, 0.5,
      0, 0, 0.5, 0.5,
      0, 0, 0, 1
    );
    this._depthMat = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      side: THREE.FrontSide,
    });
    this._tmpLightDir = new THREE.Vector3();
    this._tmpTarget = new THREE.Vector3();
    this._tmpUp = new THREE.Vector3(0, 1, 0);
    this._tmpProj = new THREE.Matrix4();
    this._frameCounter = 0;

    // 1x1 white dummy texture when shadows are disabled
    const whitePx = new Uint8Array([255, 255, 255, 255]);
    this.dummyTex = new THREE.DataTexture(whitePx, 1, 1, THREE.RGBAFormat);
    this.dummyTex.needsUpdate = true;
  }

  configure(preset) {
    const p = typeof preset === 'string' ? getGraphicsPreset(preset) : (preset || GRAPHICS_PRESETS.vibrant);
    const want = Boolean(p.shadows && p.nearSize > 0);
    if (!want) {
      this.enabled = false;
      this._disposeTargets();
      return;
    }
    const changed = !this.nearRT || this.nearSize !== p.nearSize || this.farSize !== p.farSize;
    this.enabled = true;
    this.nearSize = p.nearSize;
    this.farSize = p.farSize;
    if (changed) this.recreate();
  }

  recreate() {
    this._disposeTargets();
    if (!this.enabled) return;
    const opts = {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
      generateMipmaps: false,
    };
    this.nearRT = new THREE.WebGLRenderTarget(this.nearSize, this.nearSize, opts);
    this.farRT = new THREE.WebGLRenderTarget(this.farSize, this.farSize, opts);
  }

  _disposeTargets() {
    if (this.nearRT) { this.nearRT.dispose(); this.nearRT = null; }
    if (this.farRT) { this.farRT.dispose(); this.farRT = null; }
  }

  dispose() {
    this._disposeTargets();
    this._depthMat.dispose();
    this.dummyTex.dispose();
  }

  _updateCascadeCamera(cam, center, lightDir, extent, mapSize, outMatrix) {
    const dist = extent * 1.45 + 32;
    this._tmpTarget.copy(center);
    cam.position.copy(center).addScaledVector(lightDir, dist);
    cam.up.copy(Math.abs(lightDir.y) > 0.96 ? new THREE.Vector3(0, 0, 1) : this._tmpUp);
    cam.left = -extent;
    cam.right = extent;
    cam.top = extent;
    cam.bottom = -extent;
    cam.near = 2;
    cam.far = dist * 2.1;
    cam.lookAt(this._tmpTarget);
    cam.updateMatrixWorld(true);
    cam.updateProjectionMatrix();

    // Texel-snap in light view space to eliminate shimmering when moving camera
    const texelWorld = (extent * 2) / mapSize;
    this._tmpProj.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const origin = new THREE.Vector3(0, 0, 0).applyMatrix4(this._tmpProj);
    const sx = origin.x * (mapSize * 0.5);
    const sy = origin.y * (mapSize * 0.5);
    const dx = (Math.round(sx) - sx) / (mapSize * 0.5);
    const dy = (Math.round(sy) - sy) / (mapSize * 0.5);
    cam.projectionMatrix.elements[12] += dx;
    cam.projectionMatrix.elements[13] += dy;

    outMatrix.copy(this._biasMat).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    void texelWorld;
  }

  render(renderer, scene, playerPos, sunDir, skyIntensity, chunkUniforms, hiddenObjects = [], chunkMeshes = null) {
    if (!this.enabled || !this.nearRT || !this.farRT || sunDir.y < -0.10) {
      if (chunkUniforms?.uShadowEnabled) chunkUniforms.uShadowEnabled.value = 0.0;
      return;
    }

    // Use sun during day, soft moonlight dir at twilight
    this._tmpLightDir.copy(sunDir).normalize();
    if (this._tmpLightDir.y < 0.14) {
      this._tmpLightDir.y = 0.14;
      this._tmpLightDir.normalize();
    }

    const prevOverride = scene.overrideMaterial;
    const prevBg = scene.background;
    const prevFog = scene.fog;
    const prevTarget = renderer.getRenderTarget();
    const prevClearColor = renderer.getClearColor(new THREE.Color());
    const prevClearAlpha = renderer.getClearAlpha();

    // Hide sky dome, clouds, rain, highlight wireframe during depth render
    const savedVis = [];
    for (const obj of hiddenObjects) {
      if (!obj) continue;
      savedVis.push([obj, obj.visible]);
      obj.visible = false;
    }

    // Distance-cull chunks during shadow passes so 16-chunk worlds have O(1) shadow draw calls!
    const pcx = Math.floor(playerPos.x / 16);
    const pcz = Math.floor(playerPos.z / 16);
    const farEligible = [];
    if (chunkMeshes) {
      for (const entry of chunkMeshes.values()) {
        if (entry.transparentMesh && entry.transparentMesh.visible) {
          savedVis.push([entry.transparentMesh, true]);
          entry.transparentMesh.visible = false;
        }
        const om = entry.opaqueMesh;
        if (!om || !om.visible) continue;
        const dx = (entry.cx ?? om.userData?.cx ?? pcx) - pcx;
        const dz = (entry.cz ?? om.userData?.cz ?? pcz) - pcz;
        const d2 = dx * dx + dz * dz;
        if (d2 > 42) {
          savedVis.push([om, true]);
          om.visible = false;
        } else if (d2 > 9) {
          savedVis.push([om, true]);
          om.visible = false;
          farEligible.push(om);
        }
      }
    }

    scene.overrideMaterial = this._depthMat;
    scene.background = null;
    scene.fog = null;
    renderer.setClearColor(0xffffff, 1);

    // Near cascade every frame (0..26m ultra crisp — only ~29 chunks rendered!)
    this._updateCascadeCamera(this.nearCam, playerPos, this._tmpLightDir, this.nearExtent, this.nearSize, this.nearMat);
    renderer.setRenderTarget(this.nearRT);
    renderer.clear(true, true, false);
    renderer.render(scene, this.nearCam);

    // Far cascade every 2nd frame (26..88m — only ~125 chunks rendered!)
    if ((this._frameCounter++ & 1) === 0 || this._frameCounter <= 2) {
      for (let i = 0; i < farEligible.length; i++) farEligible[i].visible = true;
      this._updateCascadeCamera(this.farCam, playerPos, this._tmpLightDir, this.farExtent, this.farSize, this.farMat);
      renderer.setRenderTarget(this.farRT);
      renderer.clear(true, true, false);
      renderer.render(scene, this.farCam);
    }

    // Restore scene state
    scene.overrideMaterial = prevOverride;
    scene.background = prevBg;
    scene.fog = prevFog;
    for (const [obj, vis] of savedVis) obj.visible = vis;
    renderer.setClearColor(prevClearColor, prevClearAlpha);
    renderer.setRenderTarget(prevTarget);

    if (chunkUniforms) {
      if (chunkUniforms.uShadowEnabled) chunkUniforms.uShadowEnabled.value = Math.min(1.0, Math.max(0.0, (sunDir.y + 0.06) * 4.0)) * Math.min(1.0, skyIntensity * 1.15);
      if (chunkUniforms.uShadowMapNear) chunkUniforms.uShadowMapNear.value = this.nearRT.texture;
      if (chunkUniforms.uShadowMapFar) chunkUniforms.uShadowMapFar.value = this.farRT.texture;
      if (chunkUniforms.uShadowMatNear) chunkUniforms.uShadowMatNear.value.copy(this.nearMat);
      if (chunkUniforms.uShadowMatFar) chunkUniforms.uShadowMatFar.value.copy(this.farMat);
      if (chunkUniforms.uShadowTexelNear) chunkUniforms.uShadowTexelNear.value = 1.0 / this.nearSize;
      if (chunkUniforms.uShadowTexelFar) chunkUniforms.uShadowTexelFar.value = 1.0 / this.farSize;
    }
  }
}

/**
 * WebGL2 Post-Processing Pipeline: SSAO + Selective Emissive Bloom + Volumetric God Rays + Spyglass/Vignette.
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
    this.sceneRT = null;
    this.bloomA = null;
    this.bloomB = null;

    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quadGeo = new THREE.PlaneGeometry(2, 2);
    this._quadGeo = quadGeo;

    const baseVert = `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `;

    // Pass 1: Bright-pass + soft Kawase extract for Selective Emissive Bloom
    this.brightMat = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tScene: { value: null },
        uTexel: { value: new THREE.Vector2(1 / 512, 1 / 512) },
        uThreshold: { value: 0.78 },
      },
      vertexShader: baseVert,
      fragmentShader: `
        uniform sampler2D tScene;
        uniform vec2 uTexel;
        uniform float uThreshold;
        varying vec2 vUv;
        void main() {
          vec3 c = texture2D(tScene, vUv).rgb * 0.4;
          c += texture2D(tScene, vUv + vec2(uTexel.x, uTexel.y)).rgb * 0.15;
          c += texture2D(tScene, vUv + vec2(-uTexel.x, uTexel.y)).rgb * 0.15;
          c += texture2D(tScene, vUv + vec2(uTexel.x, -uTexel.y)).rgb * 0.15;
          c += texture2D(tScene, vUv + vec2(-uTexel.x, -uTexel.y)).rgb * 0.15;
          float lum = max(c.r, max(c.g, c.b));
          float soft = smoothstep(uThreshold - 0.12, uThreshold + 0.25, lum);
          gl_FragColor = vec4(c * soft, 1.0);
        }
      `,
    });

    // Pass 2: Separable Blur for creamy Bloom halo
    this.blurMat = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tInput: { value: null },
        uDir: { value: new THREE.Vector2(1 / 512, 0) },
      },
      vertexShader: baseVert,
      fragmentShader: `
        uniform sampler2D tInput;
        uniform vec2 uDir;
        varying vec2 vUv;
        void main() {
          vec3 sum = texture2D(tInput, vUv).rgb * 0.227027;
          sum += texture2D(tInput, vUv + uDir * 1.384615).rgb * 0.316216;
          sum += texture2D(tInput, vUv - uDir * 1.384615).rgb * 0.316216;
          sum += texture2D(tInput, vUv + uDir * 3.230769).rgb * 0.070270;
          sum += texture2D(tInput, vUv - uDir * 3.230769).rgb * 0.070270;
          gl_FragColor = vec4(sum, 1.0);
        }
      `,
    });

    // Pass 3: Final Composite (Scene + Depth SSAO + Emissive Bloom + Volumetric God Rays + Vignette + Spyglass)
    this.compMat = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tScene: { value: null },
        tDepth: { value: null },
        tBloom: { value: null },
        uTexel: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
        uBloomStrength: { value: 0.34 },
        uGodRayStrength: { value: 0.26 },
        uSsaoStrength: { value: 0.0 },
        uSunScreen: { value: new THREE.Vector2(0.5, 0.7) },
        uSunColor: { value: new THREE.Color(1.0, 0.9, 0.72) },
        uUnderwater: { value: 0.0 },
        uDarkness: { value: 0.0 },
        uLowHp: { value: 0.0 },
        uSpyglass: { value: 0.0 },
        uTime: { value: 0.0 },
      },
      vertexShader: baseVert,
      fragmentShader: `
        uniform sampler2D tScene;
        uniform sampler2D tDepth;
        uniform sampler2D tBloom;
        uniform vec2 uTexel;
        uniform float uBloomStrength;
        uniform float uGodRayStrength;
        uniform float uSsaoStrength;
        uniform vec2 uSunScreen;
        uniform vec3 uSunColor;
        uniform float uUnderwater;
        uniform float uDarkness;
        uniform float uLowHp;
        uniform float uSpyglass;
        uniform float uTime;
        varying vec2 vUv;

        float linearDepth(float d) {
          float n = 0.08;
          float f = 380.0;
          return (2.0 * n) / (f + n - d * (f - n));
        }

        void main() {
          vec3 col = texture2D(tScene, vUv).rgb;
          float centerD = texture2D(tDepth, vUv).r;

          // Lightweight 8-tap depth-reconstructed SSAO on Ultra preset
          if (uSsaoStrength > 0.01 && centerD < 0.999) {
            float ld = linearDepth(centerD);
            float rad = clamp(0.012 / max(ld, 0.008), 1.5, 9.0);
            float occ = 0.0;
            vec2 dirs[8];
            dirs[0] = vec2(1.0, 0.0); dirs[1] = vec2(-1.0, 0.0);
            dirs[2] = vec2(0.0, 1.0); dirs[3] = vec2(0.0, -1.0);
            dirs[4] = vec2(0.707, 0.707); dirs[5] = vec2(-0.707, 0.707);
            dirs[6] = vec2(0.707, -0.707); dirs[7] = vec2(-0.707, -0.707);
            for (int i = 0; i < 8; i++) {
              float sd = linearDepth(texture2D(tDepth, vUv + dirs[i] * uTexel * rad).r);
              float diff = ld - sd;
              if (diff > 0.0005 && diff < 0.018) occ += 1.0;
            }
            float ao = 1.0 - (occ / 8.0) * uSsaoStrength;
            col *= ao;
          }

          // Selective Emissive Bloom
          if (uBloomStrength > 0.001) {
            col += texture2D(tBloom, vUv).rgb * uBloomStrength;
          }

          // Volumetric Sun Shafts (God Rays) via 12-tap depth-occluded radial march
          if (uGodRayStrength > 0.005) {
            vec2 delta = (vUv - uSunScreen) * (1.0 / 12.0) * 0.82;
            vec2 sampleUv = vUv;
            float rays = 0.0;
            float decay = 1.0;
            for (int i = 0; i < 12; i++) {
              sampleUv -= delta;
              if (sampleUv.x < 0.0 || sampleUv.x > 1.0 || sampleUv.y < 0.0 || sampleUv.y > 1.0) break;
              float sd = texture2D(tDepth, sampleUv).r;
              float skyMask = smoothstep(0.994, 0.9995, sd);
              rays += skyMask * decay;
              decay *= 0.89;
            }
            rays /= 12.0;
            float distFade = 1.0 - smoothstep(0.0, 1.25, length(vUv - uSunScreen));
            vec3 rayTint = uUnderwater > 0.5 ? vec3(0.24, 0.78, 0.95) : uSunColor;
            col += rayTint * rays * distFade * uGodRayStrength;
          }

          // Subtle cinematic vignette + underwater/darkness/low-HP feedback
          vec2 vigUv = vUv * 2.0 - 1.0;
          float vigDist = dot(vigUv, vigUv);
          float vig = 1.0 - vigDist * (0.12 + uUnderwater * 0.18 + uDarkness * 0.42);
          col *= clamp(vig, 0.12, 1.0);
          if (uLowHp > 0.01) {
            float pulse = 0.5 + 0.5 * sin(uTime * 5.2);
            col = mix(col, vec3(0.85, 0.08, 0.08), clamp(vigDist * uLowHp * (0.35 + 0.25 * pulse), 0.0, 0.55));
          }

          // Authentic Spyglass optical brass-rimmed lens mask
          if (uSpyglass > 0.5) {
            vec2 sp = vec2(vigUv.x * (uTexel.y / max(uTexel.x, 1e-5)), vigUv.y);
            float r = length(sp);
            float lens = 1.0 - smoothstep(0.68, 0.71, r);
            float rim = smoothstep(0.66, 0.69, r) * (1.0 - smoothstep(0.70, 0.73, r));
            col = col * lens + vec3(0.68, 0.48, 0.24) * rim * 0.85;
          }

          gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        }
      `,
    });

    this.brightScene = new THREE.Scene();
    this.brightScene.add(new THREE.Mesh(quadGeo, this.brightMat));
    this.blurScene = new THREE.Scene();
    this.blurScene.add(new THREE.Mesh(quadGeo, this.blurMat));
    this.compScene = new THREE.Scene();
    this.compScene.add(new THREE.Mesh(quadGeo, this.compMat));
  }

  configure(preset) {
    const p = typeof preset === 'string' ? getGraphicsPreset(preset) : (preset || GRAPHICS_PRESETS.vibrant);
    this.enabled = Boolean(p.postfx);
    this.bloomEnabled = Boolean(p.bloom);
    this.godRaysEnabled = Boolean(p.godRays);
    this.ssaoEnabled = Boolean(p.ssao);
    if (!this.enabled) {
      this._disposeTargets();
    } else if (!this.sceneRT && this.width > 1 && this.height > 1) {
      this.resize(this.width, this.height);
    }
  }

  resize(width, height) {
    this.width = Math.max(2, Math.floor(width));
    this.height = Math.max(2, Math.floor(height));
    if (!this.enabled) return;
    this.recreate();
  }

  recreate() {
    this._disposeTargets();
    if (!this.enabled) return;
    const w = Math.max(2, this.width);
    const h = Math.max(2, this.height);
    const depthTex = new THREE.DepthTexture(w, h);
    depthTex.type = THREE.UnsignedIntType;
    depthTex.format = THREE.DepthFormat;

    this.sceneRT = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
      stencilBuffer: false,
      depthTexture: depthTex,
    });
    const bw = Math.max(2, w >> 1);
    const bh = Math.max(2, h >> 1);
    const bloomOpts = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: false,
      stencilBuffer: false,
    };
    this.bloomA = new THREE.WebGLRenderTarget(bw, bh, bloomOpts);
    this.bloomB = new THREE.WebGLRenderTarget(bw, bh, bloomOpts);
  }

  _disposeTargets() {
    if (this.sceneRT) {
      this.sceneRT.depthTexture?.dispose?.();
      this.sceneRT.dispose();
      this.sceneRT = null;
    }
    if (this.bloomA) { this.bloomA.dispose(); this.bloomA = null; }
    if (this.bloomB) { this.bloomB.dispose(); this.bloomB = null; }
  }

  dispose() {
    this._disposeTargets();
    this._quadGeo.dispose();
    this.brightMat.dispose();
    this.blurMat.dispose();
    this.compMat.dispose();
  }

  renderScene(scene, camera, opts = {}) {
    if (!this.enabled || !this.sceneRT) {
      this.renderer.setRenderTarget(null);
      this.renderer.clear();
      this.renderer.render(scene, camera);
      return;
    }

    const r = this.renderer;
    // 1. Render main scene into offscreen RT with depth texture
    r.setRenderTarget(this.sceneRT);
    r.clear();
    r.render(scene, camera);

    // 2. Selective Emissive Bloom (half-res bright + separable H/V Kawase blur)
    const bw = this.bloomA.width;
    const bh = this.bloomA.height;
    if (this.bloomEnabled) {
      this.brightMat.uniforms.tScene.value = this.sceneRT.texture;
      this.brightMat.uniforms.uTexel.value.set(1 / this.width, 1 / this.height);
      r.setRenderTarget(this.bloomA);
      r.render(this.brightScene, this.quadCam);

      this.blurMat.uniforms.tInput.value = this.bloomA.texture;
      this.blurMat.uniforms.uDir.value.set(1.6 / bw, 0);
      r.setRenderTarget(this.bloomB);
      r.render(this.blurScene, this.quadCam);

      this.blurMat.uniforms.tInput.value = this.bloomB.texture;
      this.blurMat.uniforms.uDir.value.set(0, 1.6 / bh);
      r.setRenderTarget(this.bloomA);
      r.render(this.blurScene, this.quadCam);
    }

    // 3. Project sun position to screen UV for Volumetric God Rays
    let godRayStr = 0.0;
    if (this.godRaysEnabled && opts.sunDir && opts.sunDir.y > -0.05 && opts.weather !== 'rain') {
      const sunWorld = camera.position.clone().addScaledVector(opts.sunDir, 200);
      sunWorld.project(camera);
      if (sunWorld.z < 1.0) {
        const sx = sunWorld.x * 0.5 + 0.5;
        const sy = sunWorld.y * 0.5 + 0.5;
        this.compMat.uniforms.uSunScreen.value.set(sx, sy);
        const viewDot = Math.max(0, opts.sunDir.dot(camera.getWorldDirection(new THREE.Vector3())));
        godRayStr = Math.pow(viewDot, 2.2) * (opts.underwater ? 0.42 : 0.34) * Math.min(1, (opts.sunDir.y + 0.08) * 3.0);
      }
    }

    // 4. Final composite to screen framebuffer
    const cu = this.compMat.uniforms;
    cu.tScene.value = this.sceneRT.texture;
    cu.tDepth.value = this.sceneRT.depthTexture;
    cu.tBloom.value = this.bloomA.texture;
    cu.uTexel.value.set(1 / this.width, 1 / this.height);
    cu.uBloomStrength.value = this.bloomEnabled ? (opts.dimension === 'nether' ? 0.42 : 0.32) : 0.0;
    cu.uGodRayStrength.value = godRayStr;
    cu.uSsaoStrength.value = this.ssaoEnabled ? 0.36 : 0.0;
    if (opts.sunColor) cu.uSunColor.value.copy(opts.sunColor);
    cu.uUnderwater.value = opts.underwater ? 1.0 : 0.0;
    cu.uDarkness.value = opts.darkness ? 1.0 : 0.0;
    cu.uLowHp.value = opts.lowHp || 0.0;
    cu.uSpyglass.value = opts.spyglass ? 1.0 : 0.0;
    cu.uTime.value = opts.time || 0.0;

    r.setRenderTarget(null);
    r.clear();
    r.render(this.compScene, this.quadCam);
  }
}

/**
 * Adaptive DPR Controller targeting steady 60 FPS on mobile GPUs.
 */
export class AdaptiveDPR {
  constructor() {
    this.enabled = true;
    this.currentScale = 1.0;
    this.minDpr = 0.85;
    this.maxDpr = 1.6;
    this.emaMs = 16.6;
    this.cooldown = 0;
  }

  configure(preset) {
    const p = typeof preset === 'string' ? getGraphicsPreset(preset) : (preset || GRAPHICS_PRESETS.vibrant);
    this.minDpr = p.minDpr;
    this.maxDpr = Math.min(window.devicePixelRatio || 1, p.maxDpr);
    this.currentScale = Math.max(this.minDpr, Math.min(this.maxDpr, this.maxDpr));
    this.cooldown = 0.8;
    return this.currentScale;
  }

  step(frameMs, dt) {
    if (!this.enabled) return null;
    this.emaMs = this.emaMs * 0.92 + Math.min(80, frameMs) * 0.08;
    this.cooldown -= dt;
    if (this.cooldown > 0) return null;
    if (this.emaMs > 22.5 && this.currentScale > this.minDpr + 0.02) {
      this.currentScale = Math.max(this.minDpr, this.currentScale - 0.12);
      this.cooldown = 1.4;
      return this.currentScale;
    }
    if (this.emaMs < 13.5 && this.currentScale < this.maxDpr - 0.02) {
      this.currentScale = Math.min(this.maxDpr, this.currentScale + 0.08);
      this.cooldown = 2.0;
      return this.currentScale;
    }
    return null;
  }
}
