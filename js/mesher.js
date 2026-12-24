import * as THREE from 'three';
import { BIOME_COLORS, BLOCK, CHUNK_HEIGHT, CHUNK_SIZE } from './constants.js';
import { BLOCK_DEFS, isLiquid, isTransparent } from './blocks.js';

// 6 faces with CCW winding order matching exact outward normals
const FACES = [
  {
    name: 'top',
    dir: [0, 1, 0],
    shade: 1.0,
    corners: [
      [0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0],
    ],
    uvOrder: [[0, 0], [1, 0], [1, 1], [0, 1]],
    aoNeighbors: [
      [[-1, 1, 0], [0, 1, 1], [-1, 1, 1]],
      [[1, 1, 0], [0, 1, 1], [1, 1, 1]],
      [[1, 1, 0], [0, 1, -1], [1, 1, -1]],
      [[-1, 1, 0], [0, 1, -1], [-1, 1, -1]],
    ],
  },
  {
    name: 'bottom',
    dir: [0, -1, 0],
    shade: 0.56,
    corners: [
      [0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1],
    ],
    uvOrder: [[0, 0], [1, 0], [1, 1], [0, 1]],
    aoNeighbors: [
      [[-1, -1, 0], [0, -1, -1], [-1, -1, -1]],
      [[1, -1, 0], [0, -1, -1], [1, -1, -1]],
      [[1, -1, 0], [0, -1, 1], [1, -1, 1]],
      [[-1, -1, 0], [0, -1, 1], [-1, -1, 1]],
    ],
  },
  {
    name: 'east', // +X
    dir: [1, 0, 0],
    shade: 0.84,
    corners: [
      [1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1],
    ],
    uvOrder: [[0, 0], [1, 0], [1, 1], [0, 1]],
    aoNeighbors: [
      [[1, -1, 0], [1, 0, 1], [1, -1, 1]],
      [[1, -1, 0], [1, 0, -1], [1, -1, -1]],
      [[1, 1, 0], [1, 0, -1], [1, 1, -1]],
      [[1, 1, 0], [1, 0, 1], [1, 1, 1]],
    ],
  },
  {
    name: 'west', // -X
    dir: [-1, 0, 0],
    shade: 0.72,
    corners: [
      [0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0],
    ],
    uvOrder: [[0, 0], [1, 0], [1, 1], [0, 1]],
    aoNeighbors: [
      [[-1, -1, 0], [-1, 0, -1], [-1, -1, -1]],
      [[-1, -1, 0], [-1, 0, 1], [-1, -1, 1]],
      [[-1, 1, 0], [-1, 0, 1], [-1, 1, 1]],
      [[-1, 1, 0], [-1, 0, -1], [-1, 1, -1]],
    ],
  },
  {
    name: 'front', // +Z
    dir: [0, 0, 1],
    shade: 0.88,
    corners: [
      [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1],
    ],
    uvOrder: [[0, 0], [1, 0], [1, 1], [0, 1]],
    aoNeighbors: [
      [[-1, 0, 1], [0, -1, 1], [-1, -1, 1]],
      [[1, 0, 1], [0, -1, 1], [1, -1, 1]],
      [[1, 0, 1], [0, 1, 1], [1, 1, 1]],
      [[-1, 0, 1], [0, 1, 1], [-1, 1, 1]],
    ],
  },
  {
    name: 'north', // -Z
    dir: [0, 0, -1],
    shade: 0.76,
    corners: [
      [1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0],
    ],
    uvOrder: [[0, 0], [1, 0], [1, 1], [0, 1]],
    aoNeighbors: [
      [[1, 0, -1], [0, -1, -1], [1, -1, -1]],
      [[-1, 0, -1], [0, -1, -1], [-1, -1, -1]],
      [[-1, 0, -1], [0, 1, -1], [-1, 1, -1]],
      [[1, 0, -1], [0, 1, -1], [1, 1, -1]],
    ],
  },
];

// Slightly deeper AO corners for rich Vibrant Visuals contact shadows
const AO_CURVE = [1.0, 0.78, 0.56, 0.36];

function vertexAO(s1, s2, c) {
  if (s1 && s2) return AO_CURVE[3];
  return AO_CURVE[s1 + s2 + c];
}

function occludesAO(id) {
  if (id === BLOCK.AIR) return 0;
  const def = BLOCK_DEFS[id];
  return def && def.solid && !def.transparent ? 1 : 0;
}

function shouldRenderFace(blockId, neighborId) {
  if (neighborId === BLOCK.AIR) return true;
  const bDef = BLOCK_DEFS[blockId];
  const nDef = BLOCK_DEFS[neighborId];
  if (!bDef || !nDef) return false;
  if (isLiquid(blockId)) {
    return neighborId !== blockId && isTransparent(neighborId) && !isLiquid(neighborId);
  }
  if (blockId === BLOCK.GLASS && neighborId === BLOCK.GLASS) return false;
  if (blockId === BLOCK.ICE && neighborId === BLOCK.ICE) return false;
  if (bDef.transparent && nDef.transparent && blockId === neighborId) {
    return false;
  }
  return nDef.transparent;
}

function faceTileName(def, faceName) {
  const t = def.textures;
  if (!t) return 'missing';
  if (faceName === 'top' && t.top) return t.top;
  if (faceName === 'bottom' && t.bottom) return t.bottom;
  if (faceName === 'front' && t.front) return t.front;
  if (t.side) return t.side;
  return t.all || 'missing';
}

function createBufferAccumulator() {
  // flags: 0=solid, 1=water, 2=lava, 3=plant sway, 4=leaf sway, 5=grass_side with overlay, 6=torch/emissive
  return { pos: [], norm: [], uv: [], ovUv: [], tint: [], col: [], light: [], flags: [], idx: [] };
}

function pushQuad(acc, verts, normal, uvs, colors, lights, flipDiag = false, extra = null) {
  const base = acc.pos.length / 3;
  const ovUvs = extra?.ovUvs || null;
  const ovTint = extra?.ovTint || [1, 1, 1];
  const flag = extra?.flag || 0;
  for (let i = 0; i < 4; i++) {
    acc.pos.push(verts[i][0], verts[i][1], verts[i][2]);
    acc.norm.push(normal[0], normal[1], normal[2]);
    acc.uv.push(uvs[i][0], uvs[i][1]);
    if (ovUvs) acc.ovUv.push(ovUvs[i][0], ovUvs[i][1]);
    else acc.ovUv.push(-1, -1);
    acc.tint.push(ovTint[0], ovTint[1], ovTint[2]);
    acc.col.push(colors[i][0], colors[i][1], colors[i][2]);
    acc.light.push(lights[i][0], lights[i][1]);
    acc.flags.push(flag);
  }
  if (flipDiag) {
    acc.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  } else {
    acc.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
  }
}

export function buildChunkMeshData(world, cx, cz, tileUV, { smoothAO = true } = {}) {
  const opaque = createBufferAccumulator();
  const trans = createBufferAccumulator();
  const wx0 = cx * CHUNK_SIZE;
  const wz0 = cz * CHUNK_SIZE;
  const grassOverlayUV = tileUV('grass_side_overlay');

  const chunk = world.getChunk(cx, cz);
  if (!chunk) return { opaque, trans };

  for (let y = 0; y < CHUNK_HEIGHT; y++) {
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const id = chunk.getBlock(lx, y, lz);
        if (id === BLOCK.AIR) continue;
        const def = BLOCK_DEFS[id];
        if (!def) continue;

        const wx = wx0 + lx;
        const wz = wz0 + lz;
        const biome = chunk.getBiomeAt(lx, lz);
        const bc = BIOME_COLORS[biome] || BIOME_COLORS.plains;

        // Cross-billboard plants (Tall Grass, Flowers, Sugar Cane) with gentle wind sway
        if (def.cross) {
          const uv = tileUV(def.textures.all);
          const tint = def.biomeTint === 'grass' ? bc.grass : [1, 1, 1];
          const sl = chunk.getSkyLight(lx, y, lz) / 15;
          const bl = chunk.getBlockLight(lx, y, lz) / 15;
          // Root darker than tips for rich grounding!
          const cBot = [tint[0] * 0.72, tint[1] * 0.72, tint[2] * 0.72];
          const cTop = [tint[0] * 1.05, tint[1] * 1.05, tint[2] * 1.05];
          const qUvs = [[uv.u0, uv.v0], [uv.u1, uv.v0], [uv.u1, uv.v1], [uv.u0, uv.v1]];
          const cols = [cBot, cBot, cTop, cTop];
          const lts = [[sl, bl], [sl, bl], [sl, bl], [sl, bl]];
          const extra = { flag: 3.0 };

          const a0 = [wx + 0.14, y, wz + 0.14];
          const a1 = [wx + 0.86, y, wz + 0.86];
          const a2 = [wx + 0.86, y + 0.92, wz + 0.86];
          const a3 = [wx + 0.14, y + 0.92, wz + 0.14];
          pushQuad(trans, [a0, a1, a2, a3], [0, 1, 0], qUvs, cols, lts, true, extra);
          pushQuad(trans, [a1, a0, a3, a2], [0, 1, 0], qUvs, cols, lts, true, extra);

          const b0 = [wx + 0.86, y, wz + 0.14];
          const b1 = [wx + 0.14, y, wz + 0.86];
          const b2 = [wx + 0.14, y + 0.92, wz + 0.86];
          const b3 = [wx + 0.86, y + 0.92, wz + 0.14];
          pushQuad(trans, [b0, b1, b2, b3], [0, 1, 0], qUvs, cols, lts, true, extra);
          pushQuad(trans, [b1, b0, b3, b2], [0, 1, 0], qUvs, cols, lts, true, extra);
          continue;
        }

        // Thin 3D Torch model (mapped strictly to central 2px handle + flame pixels!)
        if (def.model === 'torch') {
          const uv = tileUV('torch');
          const bl = 1.0;
          const sl = Math.max(0.85, chunk.getSkyLight(lx, y, lz) / 15);
          const du = uv.u1 - uv.u0;
          const dv = uv.v1 - uv.v0;
          const tu0 = uv.u0 + du * (7 / 16);
          const tu1 = uv.u0 + du * (9 / 16);
          const tvTop = uv.v1 - dv * (2 / 16); // flame top (row 2)
          const qUvs = [[tu0, uv.v0], [tu1, uv.v0], [tu1, tvTop], [tu0, tvTop]];
          const fu0 = uv.u0 + du * (7 / 16);
          const fu1 = uv.u0 + du * (9 / 16);
          const fv0 = uv.v1 - dv * (4 / 16);
          const fv1 = uv.v1 - dv * (2 / 16);
          const topUvs = [[fu0, fv0], [fu1, fv0], [fu1, fv1], [fu0, fv1]];
          const cols = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]];
          const lts = [[sl, bl], [sl, bl], [sl, bl], [sl, bl]];
          const x0 = wx + 0.4375; const x1 = wx + 0.5625;
          const z0 = wz + 0.4375; const z1 = wz + 0.5625;
          const yt = y + 0.625;
          pushQuad(trans, [[x0, y, z1], [x1, y, z1], [x1, yt, z1], [x0, yt, z1]], [0, 0, 1], qUvs, cols, lts, true, { flag: 6.0 });
          pushQuad(trans, [[x1, y, z0], [x0, y, z0], [x0, yt, z0], [x1, yt, z0]], [0, 0, -1], qUvs, cols, lts, true, { flag: 6.0 });
          pushQuad(trans, [[x1, y, z1], [x1, y, z0], [x1, yt, z0], [x1, yt, z1]], [1, 0, 0], qUvs, cols, lts, true, { flag: 6.0 });
          pushQuad(trans, [[x0, y, z0], [x0, y, z1], [x0, yt, z1], [x0, yt, z0]], [-1, 0, 0], qUvs, cols, lts, true, { flag: 6.0 });
          const topCol = [[1.0, 0.96, 0.68], [1.0, 0.96, 0.68], [1.0, 0.96, 0.68], [1.0, 0.96, 0.68]];
          pushQuad(trans, [[x0, yt, z1], [x1, yt, z1], [x1, yt, z0], [x0, yt, z0]], [0, 1, 0], topUvs, topCol, lts, true, { flag: 6.0 });
          continue;
        }

        // Ladder flat quad
        if (def.model === 'ladder') {
          const uv = tileUV('ladder');
          const sl = chunk.getSkyLight(lx, y, lz) / 15;
          const bl = chunk.getBlockLight(lx, y, lz) / 15;
          const qUvs = [[uv.u0, uv.v0], [uv.u1, uv.v0], [uv.u1, uv.v1], [uv.u0, uv.v1]];
          const cols = [[0.92, 0.92, 0.92], [0.92, 0.92, 0.92], [0.92, 0.92, 0.92], [0.92, 0.92, 0.92]];
          const lts = [[sl, bl], [sl, bl], [sl, bl], [sl, bl]];
          const off = 0.08;
          pushQuad(trans, [[wx, y, wz + off], [wx + 1, y, wz + off], [wx + 1, y + 1, wz + off], [wx, y + 1, wz + off]], [0, 0, 1], qUvs, cols, lts, true);
          pushQuad(trans, [[wx + 1, y, wz + off], [wx, y, wz + off], [wx, y + 1, wz + off], [wx + 1, y + 1, wz + off]], [0, 0, -1], qUvs, cols, lts, true);
          continue;
        }

        const isWaterOrLava = isLiquid(id);
        const topLiquidAir = isWaterOrLava && world.getBlock(wx, y + 1, wz) === BLOCK.AIR;
        const acc = def.transparent ? trans : opaque;
        const isLeaves = id === BLOCK.OAK_LEAVES || id === BLOCK.BIRCH_LEAVES || id === BLOCK.SPRUCE_LEAVES;

        for (let f = 0; f < 6; f++) {
          const face = FACES[f];
          const nx = wx + face.dir[0];
          const ny = y + face.dir[1];
          const nz = wz + face.dir[2];
          const neighbor = world.getBlock(nx, ny, nz);

          if (!shouldRenderFace(id, neighbor)) continue;

          const tileName = faceTileName(def, face.name);
          const uv = tileUV(tileName);

          let tr = 1.0;
          let tg = 1.0;
          let tb = 1.0;
          let flag = 0.0;
          let ovUvs = null;
          let ovTint = [1, 1, 1];

          if (id === BLOCK.WATER) {
            tr = bc.water[0]; tg = bc.water[1]; tb = bc.water[2];
            flag = 1.0;
          } else if (id === BLOCK.LAVA) {
            flag = 2.0;
          } else if (isLeaves) {
            tr = bc.foliage[0]; tg = bc.foliage[1]; tb = bc.foliage[2];
            flag = 4.0;
          } else if (def.biomeTint === 'grass' && face.name === 'top') {
            tr = bc.grass[0]; tg = bc.grass[1]; tb = bc.grass[2];
          } else if (def.biomeTint === 'foliage') {
            tr = bc.foliage[0]; tg = bc.foliage[1]; tb = bc.foliage[2];
          } else if (id === BLOCK.GRASS && face.name !== 'top' && face.name !== 'bottom') {
            // Single-pass biome-tinted side grass overlay (zero extra geometry / z-fighting!)
            flag = 5.0;
            ovTint = [bc.grass[0], bc.grass[1], bc.grass[2]];
            ovUvs = [];
          }

          const nSky = world.getSkyLight(nx, ny, nz) / 15;
          const nBlk = Math.max(world.getBlockLight(nx, ny, nz), def.light || 0) / 15;

          const verts = [];
          const uvs = [];
          const cols = [];
          const lts = [];
          const aos = [];

          for (let ci = 0; ci < 4; ci++) {
            const c = face.corners[ci];
            let vy = y + c[1];
            if (topLiquidAir && c[1] === 1) vy = y + 0.88;
            let vx = wx + c[0];
            let vz = wz + c[2];
            if (id === BLOCK.CACTUS && face.name !== 'top' && face.name !== 'bottom') {
              if (face.dir[0] !== 0) vx += face.dir[0] > 0 ? -0.06 : 0.06;
              if (face.dir[2] !== 0) vz += face.dir[2] > 0 ? -0.06 : 0.06;
            }
            verts.push([vx, vy, vz]);

            const uo = face.uvOrder[ci];
            uvs.push([uo[0] === 0 ? uv.u0 : uv.u1, uo[1] === 0 ? uv.v0 : uv.v1]);
            if (ovUvs) {
              ovUvs.push([uo[0] === 0 ? grassOverlayUV.u0 : grassOverlayUV.u1, uo[1] === 0 ? grassOverlayUV.v0 : grassOverlayUV.v1]);
            }

            let ao = 1.0;
            if (smoothAO && !isWaterOrLava && !def.light) {
              const an = face.aoNeighbors[ci];
              const s1 = occludesAO(world.getBlock(wx + an[0][0], y + an[0][1], wz + an[0][2]));
              const s2 = occludesAO(world.getBlock(wx + an[1][0], y + an[1][1], wz + an[1][2]));
              const cn = occludesAO(world.getBlock(wx + an[2][0], y + an[2][1], wz + an[2][2]));
              ao = vertexAO(s1, s2, cn);
            }
            aos.push(ao);
            // Store AO + subtle face contrast inside vertex color; sun/normal shader handles dynamic directional light!
            const shade = face.shade * ao;
            cols.push([tr * shade, tg * shade, tb * shade]);
            lts.push([nSky, nBlk]);
          }

          const flipDiag = aos[0] + aos[2] > aos[1] + aos[3];
          pushQuad(acc, verts, face.dir, uvs, cols, lts, flipDiag, { flag, ovUvs, ovTint });
        }
      }
    }
  }

  return { opaque, trans };
}

export function createChunkMaterials(atlasTexture, normalTexture = null, pbrTexture = null) {
  const vertexShader = `
    attribute vec2 aLight;
    attribute vec2 aOverlayUv;
    attribute vec3 aOvTint;
    attribute float aFlag;
    uniform float uTime;
    varying vec2 vUv;
    varying vec2 vOvUv;
    varying vec3 vOvTint;
    varying vec3 vColor;
    varying vec2 vLight;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying float vFogDist;
    varying float vFlag;
    void main() {
      vec3 p = position;
      // Subtle Vibrant Visuals wind sway on plants (flag=3) and foliage (flag=4)
      if (aFlag > 2.5 && aFlag < 3.5) {
        float topWeight = step(0.3, fract(p.y));
        float wave = sin(uTime * 1.9 + p.x * 0.72 + p.z * 0.56);
        float flutter = cos(uTime * 3.1 + p.z * 1.2 - p.x * 0.4) * 0.35;
        p.x += (wave + flutter) * 0.045 * topWeight;
        p.z += (wave * 0.6) * 0.03 * topWeight;
      } else if (aFlag > 3.5 && aFlag < 4.5) {
        float sway = sin(uTime * 1.25 + p.x * 0.45 + p.z * 0.4 + p.y * 0.35);
        p.x += sway * 0.016;
        p.y += cos(uTime * 1.6 + p.x * 0.6) * 0.008;
      } else if (aFlag > 0.5 && aFlag < 1.5) {
        // Gentle water surface ripple
        float ripple = sin(uTime * 1.6 + p.x * 0.9 + p.z * 0.7) * 0.018;
        if (abs(normal.y) > 0.5) p.y += ripple;
      }

      vUv = uv;
      vOvUv = aOverlayUv;
      vOvTint = aOvTint;
      vColor = color;
      vLight = aLight;
      vNormal = normal;
      vWorldPos = p;
      vFlag = aFlag;
      vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
      vFogDist = -mvPos.z;
      gl_Position = projectionMatrix * mvPos;
    }
  `;

  const makeFragment = (isTransparentPass) => `
    uniform sampler2D uAtlas;
    uniform sampler2D uNormalAtlas;
    uniform sampler2D uPbrAtlas;
    uniform float uHasPbr;
    uniform float uTime;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    uniform vec3 uSkyLightColor;
    uniform vec3 uZenithColor;
    uniform vec3 uHorizonColor;
    uniform vec3 uFogColor;
    uniform float uFogNear;
    uniform float uFogFar;
    uniform float uSkyIntensity;

    varying vec2 vUv;
    varying vec2 vOvUv;
    varying vec3 vOvTint;
    varying vec3 vColor;
    varying vec2 vLight;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying float vFogDist;
    varying float vFlag;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float macroNoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    vec3 acesFilm(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    void main() {
      bool isWater = vFlag > 0.5 && vFlag < 1.5;
      bool isLava = vFlag > 1.5 && vFlag < 2.5;
      bool isPlant = vFlag > 2.5 && vFlag < 3.5;
      bool isLeaves = vFlag > 3.5 && vFlag < 4.5;
      bool isGrassSide = vFlag > 4.5 && vFlag < 5.5;
      bool isTorch = vFlag > 5.5 && vFlag < 6.5;

      vec2 sampleUv = vUv;
      vec4 tex = texture2D(uAtlas, sampleUv);
      vec4 pbr = uHasPbr > 0.5 ? texture2D(uPbrAtlas, sampleUv) : vec4(0.82, 0.0, 0.0, 1.0);
      vec3 tn = uHasPbr > 0.5 ? (texture2D(uNormalAtlas, sampleUv).xyz * 2.0 - 1.0) : vec3(0.0, 0.0, 1.0);

      // Single-pass biome-tinted side grass overlay (matches biome top seamlessly!)
      vec3 vCol = vColor;
      if (isGrassSide && vOvUv.x >= 0.0) {
        vec4 ov = texture2D(uAtlas, vOvUv);
        if (ov.a > 0.5) {
          tex = vec4(ov.rgb, 1.0);
          if (uHasPbr > 0.5) {
            pbr = texture2D(uPbrAtlas, vOvUv);
            tn = texture2D(uNormalAtlas, vOvUv).xyz * 2.0 - 1.0;
          }
          vCol *= vOvTint;
        }
      }

      ${isTransparentPass ? 'if (!isWater && tex.a < 0.18) discard;' : 'if (tex.a < 0.5) discard;'}

      vec3 albedo = tex.rgb;

      // World-space macro breakup (gentle ±4.5% so plains/cliffs feel organic, never patchy)
      if (!isWater && !isLava && !isTorch) {
        float m1 = macroNoise(vWorldPos.xz * 0.14 + vWorldPos.y * 0.12);
        float m2 = macroNoise(vWorldPos.xz * 0.05 - vWorldPos.y * 0.04);
        float breakup = 0.955 + (m1 * 0.6 + m2 * 0.4) * 0.09;
        albedo *= breakup;
      }

      // Analytical voxel TBN mapping (zero derivative artifacts on pixel edges!)
      vec3 N = normalize(vNormal);
      // Avoid NaN normalize when a vertex normal is degenerate
      vec3 T = vec3(1.0, 0.0, 0.0);
      vec3 B = vec3(0.0, 1.0, 0.0);
      if (abs(N.y) > 0.5) {
        T = vec3(1.0, 0.0, 0.0);
        B = vec3(0.0, 0.0, N.y > 0.0 ? -1.0 : 1.0);
      } else if (abs(N.x) > 0.5) {
        T = vec3(0.0, 0.0, N.x > 0.0 ? -1.0 : 1.0);
        B = vec3(0.0, 1.0, 0.0);
      } else {
        T = vec3(N.z > 0.0 ? 1.0 : -1.0, 0.0, 0.0);
        B = vec3(0.0, 1.0, 0.0);
      }

      // Crisp pixel-art bump strength (stronger up close, softens subtly into the distance)
      float bumpFade = 1.0 - smoothstep(10.0, 56.0, vFogDist);
      float bumpStrength = isPlant ? 0.25 : 0.72 * bumpFade;
      vec3 worldN = normalize(T * (tn.x * bumpStrength) + B * (tn.y * bumpStrength) + N);

      vec3 sunDir = normalize(uSunDir);
      vec3 viewDir = normalize(cameraPosition - vWorldPos);
      float sky = vLight.x * uSkyIntensity;
      float blk = vLight.y;

      float rough = clamp(pbr.r, 0.08, 1.0);
      float emissive = pbr.g;
      float special = pbr.b;
      float microAO = mix(0.68, 1.0, pbr.a);
      float isSSS = smoothstep(0.68, 0.90, special);
      float isMetal = smoothstep(0.32, 0.72, special) * (1.0 - isSSS);

      // Balanced Vibrant Visuals sunlight + clean neutral-cool shadow fill (no purple cast!)
      float ndotl = max(dot(worldN, sunDir), 0.0);
      float wrapNdotL = clamp((dot(worldN, sunDir) + 0.48) / 1.48, 0.0, 1.0);
      float daySun = smoothstep(-0.08, 0.25, sunDir.y) * uSkyIntensity;
      vec3 coolShadow = mix(vec3(0.42, 0.46, 0.54), uHorizonColor * 0.62 + vec3(0.18), 0.28);
      vec3 sunTerm = uSunColor * mix(wrapNdotL * 0.52, ndotl * 1.05, 0.58) * daySun;
      vec3 hemiTerm = mix(coolShadow, vec3(0.68, 0.74, 0.84), 0.5 + 0.5 * worldN.y) * (0.58 * sky + 0.14);

      // Subtle torch/blocklight warm orange pool
      vec3 blkTerm = vec3(1.0, 0.74, 0.38) * pow(blk, 1.32) * 1.42;
      // Night/cave floor so silhouettes stay readable
      vec3 ambientFloor = vec3(0.055, 0.072, 0.11);

      // Subtle subsurface scattering for backlit foliage & grass (never washes canopies yellow!)
      float sssAmt = pow(max(dot(-viewDir, sunDir), 0.0), 3.4) * isSSS * daySun * (0.18 + 0.65 * vLight.x);
      vec3 sssCol = vec3(0.55, 0.86, 0.24) * sssAmt * 0.16;

      // Specular glint on shiny metals, gems, glass, ice, polished edges
      vec3 H = normalize(sunDir + viewDir);
      float shininess = mix(14.0, 96.0, 1.0 - rough);
      float specPow = pow(max(dot(worldN, H), 0.0), shininess);
      vec3 specCol = mix(uSunColor, albedo * uSunColor, isMetal) * specPow * (1.0 - rough) * (0.24 + 0.58 * isMetal) * daySun * (0.25 + 0.75 * vLight.x);

      vec3 vColLin = pow(max(vCol, 0.0), vec3(2.2));
      vec3 finalLight = max(max(sunTerm + hemiTerm, blkTerm), ambientFloor);
      vec3 emitCol = albedo * (emissive * 1.75);

      vec3 col = albedo * vColLin * finalLight * microAO + sssCol + specCol + emitCol;
      float alpha = ${isTransparentPass ? 'tex.a' : '1.0'};

      // Animated Vibrant Visuals Water (rich sapphire/turquoise, true night darkening, crisp pixel ripples)
      if (isWater) {
        vec2 wp = floor(vWorldPos.xz * 8.0) / 8.0;
        float w1 = sin(wp.x * 1.9 + uTime * 2.1 + wp.y * 0.8);
        float w2 = cos(wp.y * 2.3 - uTime * 1.7 + wp.x * 1.1);
        float w3 = sin((wp.x - wp.y) * 3.1 + uTime * 2.6);
        vec3 waterN = normalize(vec3((w1 + w3 * 0.5) * 0.14, 1.0, (w2 - w3 * 0.5) * 0.14));
        float fresnel = pow(1.0 - max(dot(waterN, viewDir), 0.0), 3.4);
        vec3 reflDir = reflect(-viewDir, waterN);
        float skyGrad = clamp(reflDir.y * 1.2 + 0.1, 0.0, 1.0);
        vec3 skyRefl = mix(uHorizonColor, uZenithColor, skyGrad) * vec3(0.62, 0.78, 1.0);
        float glint = pow(max(dot(waterN, normalize(sunDir + viewDir)), 0.0), 72.0) * daySun * 1.9;
        float caustic = smoothstep(0.54, 0.94, (w1 * 0.5 + 0.5) * (w2 * 0.5 + 0.5)) * 0.34 * sky;
        vec3 biomeWater = pow(vec3(vCol), vec3(2.2));
        vec3 deepWater = mix(vec3(0.015, 0.16, 0.52), biomeWater, 0.45) * (0.08 + 0.92 * sky) + vec3(0.08, 0.36, 0.68) * caustic;
        vec3 crest = vec3(0.32, 0.68, 0.98) * smoothstep(0.80, 0.96, (w1 + w2) * 0.5) * 0.24 * sky;
        float reflMix = clamp(0.08 + fresnel * 0.28, 0.0, 0.38) * (0.25 + 0.75 * uSkyIntensity);
        col = mix(deepWater, skyRefl * (0.22 + 0.78 * uSkyIntensity), reflMix) + uSunColor * glint + crest;
        alpha = clamp(0.68 + fresnel * 0.22, 0.64, 0.90);
      }

      // Animated Glowing Lava
      if (isLava) {
        vec2 lp = floor((vWorldPos.xz + vWorldPos.y) * 6.0) / 6.0;
        float pulse = sin(uTime * 1.4 + lp.x * 1.3 + lp.y * 0.9) * 0.5 + 0.5;
        vec3 magma = mix(albedo * 0.85, vec3(1.0, 0.62, 0.10), pulse * 0.42);
        col = magma * (1.25 + pulse * 0.45);
        alpha = 1.0;
      }

      // Bright flame glow for torches
      if (isTorch && tex.r > 0.85 && tex.g > 0.55) {
        float flicker = 0.92 + sin(uTime * 14.0 + vWorldPos.x * 7.0) * 0.08;
        col = albedo * 1.7 * flicker;
      }

      // Soft Aerial Perspective + horizon sun haze (matches skyDome scattering)
      float fogFactor = smoothstep(uFogNear, uFogFar, vFogDist);
      float sunHaze = pow(max(dot(-viewDir, sunDir), 0.0), 7.0) * daySun * 0.28;
      vec3 fogTint = mix(uFogColor, uSunColor, sunHaze);
      col = mix(col, fogTint, fogFactor);

      // Gentle saturation + ACES filmic tone map -> crisp sRGB output
      col = acesFilm(col * 1.12);
      col = pow(max(col, 0.0), vec3(1.0 / 2.2));
      gl_FragColor = vec4(col, alpha);
    }
  `;

  const sharedUniforms = {
    uAtlas: { value: atlasTexture },
    uNormalAtlas: { value: normalTexture || atlasTexture },
    uPbrAtlas: { value: pbrTexture || atlasTexture },
    uHasPbr: { value: normalTexture && pbrTexture ? 1.0 : 0.0 },
    uTime: { value: 0.0 },
    uSunDir: { value: new THREE.Vector3(0.55, 0.72, -0.38).normalize() },
    uSunColor: { value: new THREE.Color(1.0, 0.95, 0.84) },
    uSkyLightColor: { value: new THREE.Color(1.0, 0.97, 0.90) },
    uZenithColor: { value: new THREE.Color(0.24, 0.54, 0.94) },
    uHorizonColor: { value: new THREE.Color(0.70, 0.85, 0.99) },
    uFogColor: { value: new THREE.Color(0.70, 0.85, 0.99) },
    uFogNear: { value: 48.0 },
    uFogFar: { value: 108.0 },
    uSkyIntensity: { value: 1.0 },
  };

  const opaqueMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    vertexShader,
    fragmentShader: makeFragment(false),
    vertexColors: true,
    side: THREE.FrontSide,
  });

  const transMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    vertexShader,
    fragmentShader: makeFragment(true),
    vertexColors: true,
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
  });

  return { opaqueMat, transMat, uniforms: sharedUniforms };
}

function accToGeometry(acc) {
  if (acc.idx.length === 0) return null;
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(acc.pos, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(acc.norm, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(acc.uv, 2));
  geom.setAttribute('aOverlayUv', new THREE.Float32BufferAttribute(acc.ovUv, 2));
  geom.setAttribute('aOvTint', new THREE.Float32BufferAttribute(acc.tint, 3));
  geom.setAttribute('color', new THREE.Float32BufferAttribute(acc.col, 3));
  geom.setAttribute('aLight', new THREE.Float32BufferAttribute(acc.light, 2));
  geom.setAttribute('aFlag', new THREE.Float32BufferAttribute(acc.flags, 1));
  geom.setIndex(acc.idx);
  geom.computeBoundingSphere();
  return geom;
}

export function buildChunkMeshes(world, cx, cz, tileUV, materials, options = {}) {
  const { opaque, trans } = buildChunkMeshData(world, cx, cz, tileUV, options);
  const opaqueGeom = accToGeometry(opaque);
  const transGeom = accToGeometry(trans);
  const opaqueMesh = opaqueGeom ? new THREE.Mesh(opaqueGeom, materials.opaqueMat) : null;
  const transparentMesh = transGeom ? new THREE.Mesh(transGeom, materials.transMat) : null;
  if (transparentMesh) transparentMesh.renderOrder = 2;
  return { opaqueMesh, transparentMesh };
}
