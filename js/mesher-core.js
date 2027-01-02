/**
 * Pure voxel mesher core (ZERO `three` dependency — runs on main thread, Node tests & Web Workers).
 * Features:
 * - Single padded 18xHx18 scratch volume (zero bounds checks / chunk map lookups in triple loop)
 * - Precomputed 16x16 3x3-blended biome color LUTs
 * - Compact packed typed arrays (38 bytes/vert vs 92 bytes/vert legacy)
 * - Zero-GC module-level growable MeshBuilders & greedy slice masks
 * - Lossless 2D greedy meshing for uniform-AO, uniform-light static opaque & flat-lava faces
 *   (preserves 100% smooth AO, smooth vertex sky/block/RGB light, water ripples, leaf sway & custom models)
 */
import { ATLAS_GRID, BIOME_COLORS, BIOME_LIST, BLOCK, CHUNK_HEIGHT, CHUNK_SIZE, MAX_BLOCK_ID, SUBCHUNK_HEIGHT } from './constants.js';
import {
  BLOCK_DEFS,
  BIOME_TINT_LUT,
  CUSTOM_MODEL_LUT,
  IS_LEAF_LUT,
  LIGHT_LUT,
  LIGHT_RGB_B,
  LIGHT_RGB_G,
  LIGHT_RGB_R,
  LIQUID_LUT,
  OCCLUDES_AO_LUT,
  SOLID_LUT,
  TRANSPARENT_LUT,
  WATERLOGGED_LUT,
} from './blocks.js';

const PAD = 18; // CHUNK_SIZE + 2
const SLICE_STRIDE = PAD * PAD; // 324
const VOL_CAP = SLICE_STRIDE * CHUNK_HEIGHT; // 82944 at H=256

// Reusable padded scratch volume (for zero-copy main-thread meshing, Uint16 blocks!)
const SCRATCH_BLOCKS = new Uint16Array(VOL_CAP);
const SCRATCH_META = new Uint8Array(VOL_CAP);
const SCRATCH_POWER = new Uint8Array(VOL_CAP);
const SCRATCH_LIGHT = new Uint8Array(VOL_CAP);
const SCRATCH_RGB = new Uint8Array(VOL_CAP * 3);
const SCRATCH_BIOME_IDX = new Uint8Array(SLICE_STRIDE);

// Precomputed 16x16 biome-blended colors (0..1 floats)
const GRASS_BLENDED = new Float32Array(256 * 3);
const FOLIAGE_BLENDED = new Float32Array(256 * 3);
const WATER_BLENDED = new Float32Array(256 * 3);

// Biome color LUT indexed by BIOME_LIST index
const BIOME_COUNT = BIOME_LIST.length;
const BC_GRASS = new Float32Array(BIOME_COUNT * 3);
const BC_FOLIAGE = new Float32Array(BIOME_COUNT * 3);
const BC_WATER = new Float32Array(BIOME_COUNT * 3);
for (let i = 0; i < BIOME_COUNT; i++) {
  const c = BIOME_COLORS[BIOME_LIST[i]] || BIOME_COLORS.plains;
  BC_GRASS[i * 3] = c.grass[0]; BC_GRASS[i * 3 + 1] = c.grass[1]; BC_GRASS[i * 3 + 2] = c.grass[2];
  BC_FOLIAGE[i * 3] = c.foliage[0]; BC_FOLIAGE[i * 3 + 1] = c.foliage[1]; BC_FOLIAGE[i * 3 + 2] = c.foliage[2];
  BC_WATER[i * 3] = c.water[0]; BC_WATER[i * 3 + 1] = c.water[1]; BC_WATER[i * 3 + 2] = c.water[2];
}

// Per-block precomputed texture name lookups (indexed by blockId * 6 + faceIdx)
// faces: 0=top(+Y), 1=bottom(-Y), 2=east(+X), 3=west(-X), 4=front(+Z), 5=north(-Z)
const FACE_NAMES = ['top', 'bottom', 'east', 'west', 'front', 'north'];
const FACE_SHADE = [1.0, 0.56, 0.84, 0.72, 0.88, 0.76];
const FACE_NORM_I8 = [
  0, 127, 0,
  0, -127, 0,
  127, 0, 0,
  -127, 0, 0,
  0, 0, 127,
  0, 0, -127,
];
const FACE_DIR = [
  [0, 1, 0],
  [0, -1, 0],
  [1, 0, 0],
  [-1, 0, 0],
  [0, 0, 1],
  [0, 0, -1],
];
const FACE_CORNERS = [
  [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], // top
  [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], // bottom
  [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], // east (+X)
  [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], // west (-X)
  [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], // front (+Z)
  [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], // north (-Z)
];
const FACE_AO_NEIGHBORS = [
  [[[-1, 1, 0], [0, 1, 1], [-1, 1, 1]], [[1, 1, 0], [0, 1, 1], [1, 1, 1]], [[1, 1, 0], [0, 1, -1], [1, 1, -1]], [[-1, 1, 0], [0, 1, -1], [-1, 1, -1]]],
  [[[-1, -1, 0], [0, -1, -1], [-1, -1, -1]], [[1, -1, 0], [0, -1, -1], [1, -1, -1]], [[1, -1, 0], [0, -1, 1], [1, -1, 1]], [[-1, -1, 0], [0, -1, 1], [-1, -1, 1]]],
  [[[1, -1, 0], [1, 0, 1], [1, -1, 1]], [[1, -1, 0], [1, 0, -1], [1, -1, -1]], [[1, 1, 0], [1, 0, -1], [1, 1, -1]], [[1, 1, 0], [1, 0, 1], [1, 1, 1]]],
  [[[-1, -1, 0], [-1, 0, -1], [-1, -1, -1]], [[-1, -1, 0], [-1, 0, 1], [-1, -1, 1]], [[-1, 1, 0], [-1, 0, 1], [-1, 1, 1]], [[-1, 1, 0], [-1, 0, -1], [-1, 1, -1]]],
  [[[-1, 0, 1], [0, -1, 1], [-1, -1, 1]], [[1, 0, 1], [0, -1, 1], [1, -1, 1]], [[1, 0, 1], [0, 1, 1], [1, 1, 1]], [[-1, 0, 1], [0, 1, 1], [-1, 1, 1]]],
  [[[1, 0, -1], [0, -1, -1], [1, -1, -1]], [[-1, 0, -1], [0, -1, -1], [-1, -1, -1]], [[-1, 0, -1], [0, 1, -1], [-1, 1, -1]], [[1, 0, -1], [0, 1, -1], [1, 1, -1]]],
];
const UV_ORDER = [[0, 0], [1, 0], [1, 1], [0, 1]];
const AO_CURVE = [1.0, 0.78, 0.56, 0.36];

const BLOCK_FACE_TILE = new Array((MAX_BLOCK_ID + 1) * 6).fill('missing');
for (let id = 0; id <= MAX_BLOCK_ID; id++) {
  const def = BLOCK_DEFS[id];
  if (!def || !def.textures) continue;
  const t = def.textures;
  for (let f = 0; f < 6; f++) {
    const fn = FACE_NAMES[f];
    let name = t.side || t.all || 'missing';
    if (fn === 'top' && t.top) name = t.top;
    else if (fn === 'bottom' && t.bottom) name = t.bottom;
    else if (fn === 'front' && t.front) name = t.front;
    BLOCK_FACE_TILE[id * 6 + f] = name;
  }
}

// Reusable greedy slice buffers (max slice is 16 * 256 = 4096 cells)
const MAX_SLICE = CHUNK_SIZE * CHUNK_HEIGHT;
const MASK_PRESENT = new Uint8Array(MAX_SLICE);
const MASK_K1 = new Int32Array(MAX_SLICE); // (tileIdx << 18) | (flag << 12) | blockId (supports 1024 tiles & 4096 blocks)
const MASK_K2 = new Int32Array(MAX_SLICE); // (r8 << 24) | (g8 << 16) | (b8 << 8) | sky8
const MASK_K3 = new Int32Array(MAX_SLICE); // (blk8 << 24) | (lr8 << 16) | (lg8 << 8) | lb8
const MASK_K4 = new Int32Array(MAX_SLICE); // (ovR8 << 16) | (ovG8 << 8) | ovB8

// Zero-GC module-level scratch buffers for 4-corner smooth AO/light evaluation
const SCR_CR = new Uint8Array(4);
const SCR_CG = new Uint8Array(4);
const SCR_CB = new Uint8Array(4);
const SCR_CS = new Uint8Array(4);
const SCR_CK = new Uint8Array(4);
const SCR_CLR = new Uint8Array(4);
const SCR_CLG = new Uint8Array(4);
const SCR_CLB = new Uint8Array(4);
const SCR_AOS = new Float32Array(4);

class MeshBuilder {
  constructor(initQuads = 2048) {
    this.vCap = initQuads * 4;
    this.iCap = initQuads * 6;
    this.pos = new Float32Array(this.vCap * 3);
    this.norm = new Int8Array(this.vCap * 3);
    this.uv = new Float32Array(this.vCap * 2);
    this.ovTint = new Uint8Array(this.vCap * 3);
    this.col = new Uint8Array(this.vCap * 3);
    this.light = new Uint8Array(this.vCap * 2);
    this.lightRgb = new Uint8Array(this.vCap * 3);
    this.waterDepth = new Uint8Array(this.vCap);
    this.flags = new Uint8Array(this.vCap);
    this.tileIdx = new Int16Array(this.vCap);
    this.idx = new Uint32Array(this.iCap);
    this.vCount = 0;
    this.iCount = 0;
  }

  reset() {
    this.vCount = 0;
    this.iCount = 0;
  }

  _growVerts(needed) {
    let cap = this.vCap;
    while (cap < needed) cap *= 2;
    const grow = (arr, stride) => {
      const next = new arr.constructor(cap * stride);
      next.set(arr.subarray(0, this.vCount * stride));
      return next;
    };
    this.pos = grow(this.pos, 3);
    this.norm = grow(this.norm, 3);
    this.uv = grow(this.uv, 2);
    this.ovTint = grow(this.ovTint, 3);
    this.col = grow(this.col, 3);
    this.light = grow(this.light, 2);
    this.lightRgb = grow(this.lightRgb, 3);
    this.waterDepth = grow(this.waterDepth, 1);
    this.flags = grow(this.flags, 1);
    this.tileIdx = grow(this.tileIdx, 1);
    this.vCap = cap;
  }

  _growIdx(needed) {
    let cap = this.iCap;
    while (cap < needed) cap *= 2;
    const next = new Uint32Array(cap);
    next.set(this.idx.subarray(0, this.iCount));
    this.idx = next;
    this.iCap = cap;
  }

  ensureQuad() {
    if (this.vCount + 4 > this.vCap) this._growVerts(this.vCount + 4);
    if (this.iCount + 6 > this.iCap) this._growIdx(this.iCount + 6);
  }

  pushQuadFast(
    x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3,
    nx, ny, nz,
    u0, v0, u1, v1, u2, v2, u3, v3,
    r0, g0, b0, r1, g1, b1, r2, g2, b2, r3, g3, b3,
    s0, k0, s1, k1, s2, k2, s3, k3,
    lr0, lg0, lb0, lr1, lg1, lb1, lr2, lg2, lb2, lr3, lg3, lb3,
    ovR, ovG, ovB,
    flag, wd8, tileId, flipDiag
  ) {
    this.ensureQuad();
    const base = this.vCount;
    let p3 = base * 3;
    let p2 = base * 2;
    const pos = this.pos, norm = this.norm, uv = this.uv, col = this.col;
    const ov = this.ovTint, lt = this.light, lrgb = this.lightRgb;
    const wd = this.waterDepth, fl = this.flags, ti = this.tileIdx;

    pos[p3] = x0; pos[p3 + 1] = y0; pos[p3 + 2] = z0;
    pos[p3 + 3] = x1; pos[p3 + 4] = y1; pos[p3 + 5] = z1;
    pos[p3 + 6] = x2; pos[p3 + 7] = y2; pos[p3 + 8] = z2;
    pos[p3 + 9] = x3; pos[p3 + 10] = y3; pos[p3 + 11] = z3;

    norm[p3] = nx; norm[p3 + 1] = ny; norm[p3 + 2] = nz;
    norm[p3 + 3] = nx; norm[p3 + 4] = ny; norm[p3 + 5] = nz;
    norm[p3 + 6] = nx; norm[p3 + 7] = ny; norm[p3 + 8] = nz;
    norm[p3 + 9] = nx; norm[p3 + 10] = ny; norm[p3 + 11] = nz;

    uv[p2] = u0; uv[p2 + 1] = v0;
    uv[p2 + 2] = u1; uv[p2 + 3] = v1;
    uv[p2 + 4] = u2; uv[p2 + 5] = v2;
    uv[p2 + 6] = u3; uv[p2 + 7] = v3;

    col[p3] = r0; col[p3 + 1] = g0; col[p3 + 2] = b0;
    col[p3 + 3] = r1; col[p3 + 4] = g1; col[p3 + 5] = b1;
    col[p3 + 6] = r2; col[p3 + 7] = g2; col[p3 + 8] = b2;
    col[p3 + 9] = r3; col[p3 + 10] = g3; col[p3 + 11] = b3;

    ov[p3] = ovR; ov[p3 + 1] = ovG; ov[p3 + 2] = ovB;
    ov[p3 + 3] = ovR; ov[p3 + 4] = ovG; ov[p3 + 5] = ovB;
    ov[p3 + 6] = ovR; ov[p3 + 7] = ovG; ov[p3 + 8] = ovB;
    ov[p3 + 9] = ovR; ov[p3 + 10] = ovG; ov[p3 + 11] = ovB;

    lt[p2] = s0; lt[p2 + 1] = k0;
    lt[p2 + 2] = s1; lt[p2 + 3] = k1;
    lt[p2 + 4] = s2; lt[p2 + 5] = k2;
    lt[p2 + 6] = s3; lt[p2 + 7] = k3;

    lrgb[p3] = lr0; lrgb[p3 + 1] = lg0; lrgb[p3 + 2] = lb0;
    lrgb[p3 + 3] = lr1; lrgb[p3 + 4] = lg1; lrgb[p3 + 5] = lb1;
    lrgb[p3 + 6] = lr2; lrgb[p3 + 7] = lg2; lrgb[p3 + 8] = lb2;
    lrgb[p3 + 9] = lr3; lrgb[p3 + 10] = lg3; lrgb[p3 + 11] = lb3;

    wd[base] = wd8; wd[base + 1] = wd8; wd[base + 2] = wd8; wd[base + 3] = wd8;
    fl[base] = flag; fl[base + 1] = flag; fl[base + 2] = flag; fl[base + 3] = flag;
    ti[base] = tileId; ti[base + 1] = tileId; ti[base + 2] = tileId; ti[base + 3] = tileId;

    const ic = this.iCount;
    const idx = this.idx;
    if (flipDiag) {
      idx[ic] = base; idx[ic + 1] = base + 1; idx[ic + 2] = base + 2;
      idx[ic + 3] = base; idx[ic + 4] = base + 2; idx[ic + 5] = base + 3;
    } else {
      idx[ic] = base + 1; idx[ic + 1] = base + 2; idx[ic + 2] = base + 3;
      idx[ic + 3] = base + 1; idx[ic + 4] = base + 3; idx[ic + 5] = base;
    }
    this.vCount = base + 4;
    this.iCount = ic + 6;
  }

  snapshot() {
    const vc = this.vCount;
    const ic = this.iCount;
    if (ic === 0) {
      return {
        pos: new Float32Array(0),
        norm: new Int8Array(0),
        uv: new Float32Array(0),
        ovTint: new Uint8Array(0),
        col: new Uint8Array(0),
        light: new Uint8Array(0),
        lightRgb: new Uint8Array(0),
        waterDepth: new Uint8Array(0),
        flags: new Uint8Array(0),
        tileIdx: new Int16Array(0),
        idx: new Uint16Array(0),
        vertCount: 0,
      };
    }
    const idxCopy = vc <= 65535
      ? new Uint16Array(this.idx.subarray(0, ic))
      : this.idx.subarray(0, ic).slice();
    return {
      pos: this.pos.subarray(0, vc * 3).slice(),
      norm: this.norm.subarray(0, vc * 3).slice(),
      uv: this.uv.subarray(0, vc * 2).slice(),
      ovTint: this.ovTint.subarray(0, vc * 3).slice(),
      col: this.col.subarray(0, vc * 3).slice(),
      light: this.light.subarray(0, vc * 2).slice(),
      lightRgb: this.lightRgb.subarray(0, vc * 3).slice(),
      waterDepth: this.waterDepth.subarray(0, vc).slice(),
      flags: this.flags.subarray(0, vc).slice(),
      tileIdx: this.tileIdx.subarray(0, vc).slice(),
      idx: idxCopy,
      vertCount: vc,
    };
  }
}

const OPAQUE_BUILDER = new MeshBuilder(2048);
const TRANS_BUILDER = new MeshBuilder(1024);

function toU8(v) {
  const n = (v * 255 + 0.5) | 0;
  return n < 0 ? 0 : (n > 255 ? 255 : n);
}

function pIdx(px, y, pz) {
  return y * SLICE_STRIDE + pz * PAD + px;
}

function shouldRenderFace(blockId, neighborId) {
  if (neighborId === BLOCK.AIR) return true;
  if (LIQUID_LUT[blockId]) {
    if (blockId === BLOCK.WATER && WATERLOGGED_LUT[neighborId]) return false;
    return neighborId !== blockId && TRANSPARENT_LUT[neighborId] === 1 && !LIQUID_LUT[neighborId];
  }
  if (blockId === BLOCK.GLASS && neighborId === BLOCK.GLASS) return false;
  if (blockId === BLOCK.ICE && neighborId === BLOCK.ICE) return false;
  if (TRANSPARENT_LUT[blockId] && TRANSPARENT_LUT[neighborId] && blockId === neighborId) return false;
  return TRANSPARENT_LUT[neighborId] === 1;
}

function fillVolumeFromWorld(world, cx, cz, outBlocks, outMeta, outPower, outLight, outRgb, outBiomeIdx, yStart = 0, yEnd = CHUNK_HEIGHT) {
  const center = world.getChunk(cx, cz);
  if (!center) return 0;

  let maxY = center.maxNonAirY || 0;
  const nChunks = new Array(9);
  for (let oz = -1; oz <= 1; oz++) {
    for (let ox = -1; ox <= 1; ox++) {
      const c = (ox === 0 && oz === 0) ? center : world.getChunk(cx + ox, cz + oz);
      nChunks[(oz + 1) * 3 + (ox + 1)] = c;
      if (c && (c.maxNonAirY || 0) > maxY) maxY = c.maxNonAirY;
    }
  }
  const volH = Math.min(CHUNK_HEIGHT, maxY + 2);
  const copyMinY = Math.max(0, (yStart | 0) - 1);
  const copyMaxY = Math.min(volH, (yEnd | 0) + 1);
  if (copyMinY >= copyMaxY) return volH;
  const startIdx = copyMinY * SLICE_STRIDE;
  const endIdx = copyMaxY * SLICE_STRIDE;

  // Clear only the padded vertical band needed (saves ~90% memcpy on subchunk edits!)
  outBlocks.fill(0, startIdx, endIdx);
  outMeta.fill(0, startIdx, endIdx);
  outPower.fill(0, startIdx, endIdx);
  outLight.fill(0xf0, startIdx, endIdx);
  outRgb.fill(0, startIdx * 3, endIdx * 3);
  outBiomeIdx.fill(0);

  const copyRegion = (c, srcX0, srcZ0, dstX0, dstZ0, w, d) => {
    if (!c) return;
    const cb = c.blocks, cm = c.meta, cp = c.power, cl = c.light, cr = c.lightRGB, cbi = c.biomeIdx;
    for (let dz = 0; dz < d; dz++) {
      const sz = srcZ0 + dz;
      const pz = dstZ0 + dz;
      for (let dx = 0; dx < w; dx++) {
        outBiomeIdx[pz * PAD + (dstX0 + dx)] = cbi ? cbi[(sz << 4) | (srcX0 + dx)] : 0;
      }
    }
    const chMax = Math.min(copyMaxY, (c.maxNonAirY || CHUNK_HEIGHT - 1) + 2);
    for (let y = copyMinY; y < chMax; y++) {
      const yOff = y << 8;
      const vYOff = y * SLICE_STRIDE;
      for (let dz = 0; dz < d; dz++) {
        const sRow = yOff + ((srcZ0 + dz) << 4) + srcX0;
        const vRow = vYOff + (dstZ0 + dz) * PAD + dstX0;
        outBlocks.set(cb.subarray(sRow, sRow + w), vRow);
        outMeta.set(cm.subarray(sRow, sRow + w), vRow);
        outPower.set(cp.subarray(sRow, sRow + w), vRow);
        outLight.set(cl.subarray(sRow, sRow + w), vRow);
        if (cr) {
          outRgb.set(cr.subarray(sRow * 3, (sRow + w) * 3), vRow * 3);
        }
      }
    }
  };

  // Center 16x16
  copyRegion(center, 0, 0, 1, 1, 16, 16);
  // 4 cardinal 1-block borders
  copyRegion(nChunks[1 * 3 + 0], 15, 0, 0, 1, 1, 16);  // W
  copyRegion(nChunks[1 * 3 + 2], 0, 0, 17, 1, 1, 16);  // E
  copyRegion(nChunks[0 * 3 + 1], 0, 15, 1, 0, 16, 1);  // N
  copyRegion(nChunks[2 * 3 + 1], 0, 0, 1, 17, 16, 1);  // S
  // 4 diagonal corners (needed for corner AO + 3x3 biome blend)
  copyRegion(nChunks[0 * 3 + 0], 15, 15, 0, 0, 1, 1);   // NW
  copyRegion(nChunks[0 * 3 + 2], 0, 15, 17, 0, 1, 1);   // NE
  copyRegion(nChunks[2 * 3 + 0], 15, 0, 0, 17, 1, 1);   // SW
  copyRegion(nChunks[2 * 3 + 2], 0, 0, 17, 17, 1, 1);   // SE

  // Ensure light above neighbor maxNonAirY stays skyLight=15 when chunk didn't copy up to volH
  for (let oz = -1; oz <= 1; oz++) {
    for (let ox = -1; ox <= 1; ox++) {
      const c = nChunks[(oz + 1) * 3 + (ox + 1)];
      if (!c) continue;
      const chMax = Math.min(copyMaxY, (c.maxNonAirY || CHUNK_HEIGHT - 1) + 2);
      if (chMax >= copyMaxY) continue;
      // Copy light from the remaining top rows (already 0xf0 from fill, only copy rgb/light if needed)
      const srcX0 = ox === -1 ? 15 : 0;
      const srcZ0 = oz === -1 ? 15 : 0;
      const dstX0 = ox === -1 ? 0 : (ox === 1 ? 17 : 1);
      const dstZ0 = oz === -1 ? 0 : (oz === 1 ? 17 : 1);
      const w = ox === 0 ? 16 : 1;
      const d = oz === 0 ? 16 : 1;
      const cl = c.light;
      for (let y = Math.max(copyMinY, chMax); y < copyMaxY; y++) {
        const yOff = y << 8;
        const vYOff = y * SLICE_STRIDE;
        for (let dz = 0; dz < d; dz++) {
          const sRow = yOff + ((srcZ0 + dz) << 4) + srcX0;
          const vRow = vYOff + (dstZ0 + dz) * PAD + dstX0;
          outLight.set(cl.subarray(sRow, sRow + w), vRow);
        }
      }
    }
  }

  return volH;
}

/**
 * Pack a 3x3 padded chunk volume into standalone Transferable TypedArrays for Web Workers.
 */
export function packChunkVolume(world, cx, cz, yStart = 0) {
  const center = world.getChunk(cx, cz);
  if (!center) return null;
  let maxY = center.maxNonAirY || 0;
  for (let oz = -1; oz <= 1; oz++) {
    for (let ox = -1; ox <= 1; ox++) {
      const c = world.getChunk(cx + ox, cz + oz);
      if (c && (c.maxNonAirY || 0) > maxY) maxY = c.maxNonAirY;
    }
  }
  const volH = Math.min(CHUNK_HEIGHT, maxY + 2);
  const startY = Math.max(0, Math.min(volH, yStart | 0));
  const vLen = volH * SLICE_STRIDE;
  const blocks = new Uint16Array(vLen);
  const meta = new Uint8Array(vLen);
  const power = new Uint8Array(vLen);
  const light = new Uint8Array(vLen);
  const lightRGB = new Uint8Array(vLen * 3);
  const biomeIdx = new Uint8Array(SLICE_STRIDE);
  fillVolumeFromWorld(world, cx, cz, blocks, meta, power, light, lightRGB, biomeIdx, startY, volH);
  return { cx, cz, volH, yStart: startY, blocks, meta, power, light, lightRGB, biomeIdx };
}

function precomputeBlendedBiomes(biomeIdx) {
  for (let lz = 0; lz < 16; lz++) {
    for (let lx = 0; lx < 16; lx++) {
      let gr = 0, gg = 0, gb = 0;
      let fr = 0, fg = 0, fb = 0;
      let wr = 0, wg = 0, wb = 0;
      for (let dz = 0; dz <= 2; dz++) {
        const row = (lz + dz) * PAD + lx;
        for (let dx = 0; dx <= 2; dx++) {
          const bi = biomeIdx[row + dx] * 3;
          gr += BC_GRASS[bi]; gg += BC_GRASS[bi + 1]; gb += BC_GRASS[bi + 2];
          fr += BC_FOLIAGE[bi]; fg += BC_FOLIAGE[bi + 1]; fb += BC_FOLIAGE[bi + 2];
          wr += BC_WATER[bi]; wg += BC_WATER[bi + 1]; wb += BC_WATER[bi + 2];
        }
      }
      const o = ((lz << 4) | lx) * 3;
      const inv = 1 / 9;
      GRASS_BLENDED[o] = gr * inv; GRASS_BLENDED[o + 1] = gg * inv; GRASS_BLENDED[o + 2] = gb * inv;
      FOLIAGE_BLENDED[o] = fr * inv; FOLIAGE_BLENDED[o + 1] = fg * inv; FOLIAGE_BLENDED[o + 2] = fb * inv;
      WATER_BLENDED[o] = wr * inv; WATER_BLENDED[o + 1] = wg * inv; WATER_BLENDED[o + 2] = wb * inv;
    }
  }
}

function pushQuadArr(acc, verts, nrm, uvs, cols, lts, flipDiag, flag, rgb, rgbs, tileId, wd8 = 0) {
  const c0 = cols[0], c1 = cols[1], c2 = cols[2], c3 = cols[3];
  const r0 = rgbs ? rgbs[0] : rgb;
  const r1 = rgbs ? rgbs[1] : rgb;
  const r2 = rgbs ? rgbs[2] : rgb;
  const r3 = rgbs ? rgbs[3] : rgb;
  acc.pushQuadFast(
    verts[0][0], verts[0][1], verts[0][2],
    verts[1][0], verts[1][1], verts[1][2],
    verts[2][0], verts[2][1], verts[2][2],
    verts[3][0], verts[3][1], verts[3][2],
    (nrm[0] * 127) | 0, (nrm[1] * 127) | 0, (nrm[2] * 127) | 0,
    uvs[0][0], uvs[0][1], uvs[1][0], uvs[1][1], uvs[2][0], uvs[2][1], uvs[3][0], uvs[3][1],
    toU8(c0[0]), toU8(c0[1]), toU8(c0[2]),
    toU8(c1[0]), toU8(c1[1]), toU8(c1[2]),
    toU8(c2[0]), toU8(c2[1]), toU8(c2[2]),
    toU8(c3[0]), toU8(c3[1]), toU8(c3[2]),
    toU8(lts[0][0]), toU8(lts[0][1]),
    toU8(lts[1][0]), toU8(lts[1][1]),
    toU8(lts[2][0]), toU8(lts[2][1]),
    toU8(lts[3][0]), toU8(lts[3][1]),
    toU8(r0[0]), toU8(r0[1]), toU8(r0[2]),
    toU8(r1[0]), toU8(r1[1]), toU8(r1[2]),
    toU8(r2[0]), toU8(r2[1]), toU8(r2[2]),
    toU8(r3[0]), toU8(r3[1]), toU8(r3[2]),
    255, 255, 255,
    flag | 0, wd8 | 0, tileId, flipDiag
  );
}

function pushSubBox(acc, wx, y, wz, x0, y0, z0, x1, y1, z1, uv, cols, lt, rgb, flag = 0, uvScaleV = 1.0) {
  const bx0 = wx + x0, bx1 = wx + x1;
  const by0 = y + y0, by1 = y + y1;
  const bz0 = wz + z0, bz1 = wz + z1;
  const dv = (uv.v1 - uv.v0) * uvScaleV;
  const topUvs = [[uv.u0, uv.v0], [uv.u1, uv.v0], [uv.u1, uv.v1], [uv.u0, uv.v1]];
  const sideUvs = [[uv.u0, uv.v0], [uv.u1, uv.v0], [uv.u1, uv.v0 + dv], [uv.u0, uv.v0 + dv]];
  const lts = [lt, lt, lt, lt];
  pushQuadArr(acc, [[bx0, by1, bz1], [bx1, by1, bz1], [bx1, by1, bz0], [bx0, by1, bz0]], [0, 1, 0], topUvs, cols, lts, true, flag, rgb, null, -1);
  pushQuadArr(acc, [[bx0, by0, bz0], [bx1, by0, bz0], [bx1, by0, bz1], [bx0, by0, bz1]], [0, -1, 0], topUvs, cols, lts, true, flag, rgb, null, -1);
  pushQuadArr(acc, [[bx1, by0, bz1], [bx1, by0, bz0], [bx1, by1, bz0], [bx1, by1, bz1]], [1, 0, 0], sideUvs, cols, lts, true, flag, rgb, null, -1);
  pushQuadArr(acc, [[bx0, by0, bz0], [bx0, by0, bz1], [bx0, by1, bz1], [bx0, by1, bz0]], [-1, 0, 0], sideUvs, cols, lts, true, flag, rgb, null, -1);
  pushQuadArr(acc, [[bx0, by0, bz1], [bx1, by0, bz1], [bx1, by1, bz1], [bx0, by1, bz1]], [0, 0, 1], sideUvs, cols, lts, true, flag, rgb, null, -1);
  pushQuadArr(acc, [[bx1, by0, bz0], [bx0, by0, bz0], [bx0, by1, bz0], [bx1, by1, bz0]], [0, 0, -1], sideUvs, cols, lts, true, flag, rgb, null, -1);
}

function fluidCornerHeight(blocks, meta, volH, fluidId, vx, vy, vz) {
  let minLevel = 9;
  for (let i = 0; i < 4; i++) {
    const px = vx + (i === 1 || i === 3 ? -1 : 0) + 1;
    const pz = vz + (i === 2 || i === 3 ? -1 : 0) + 1;
    const pi = pIdx(px, vy, pz);
    if (blocks[pi] === fluidId) {
      if (vy + 1 < volH && blocks[pi + SLICE_STRIDE] === fluidId) return 1.0;
      const m = meta[pi];
      if (m === 8) return 0.94;
      if (m < minLevel) minLevel = m;
    }
  }
  if (minLevel > 7) return 0.88;
  return Math.max(0.14, 0.88 - minLevel * 0.105);
}

function emitGreedyQuad(acc, f, sliceCoord, u0, v0, w, h, wx0, wz0, k1, k2, k3, k4, yBase = 0) {
  const tileId = (k1 >>> 18) & 0x3ff;
  const flag = (k1 >>> 12) & 0x3f;
  const r8 = (k2 >>> 24) & 0xff;
  const g8 = (k2 >>> 16) & 0xff;
  const b8 = (k2 >>> 8) & 0xff;
  const sky8 = k2 & 0xff;
  const blk8 = (k3 >>> 24) & 0xff;
  const lr8 = (k3 >>> 16) & 0xff;
  const lg8 = (k3 >>> 8) & 0xff;
  const lb8 = k3 & 0xff;
  const ovR = (k4 >>> 16) & 0xff;
  const ovG = (k4 >>> 8) & 0xff;
  const ovB = k4 & 0xff;

  const nx = FACE_NORM_I8[f * 3];
  const ny = FACE_NORM_I8[f * 3 + 1];
  const nz = FACE_NORM_I8[f * 3 + 2];

  const eps = 0.0001;
  const uw = w - eps;
  const vh = h - eps;

  let x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3;
  if (f === 0) { // top (+Y) u=x, v=z
    const py = sliceCoord + 1;
    const ax0 = wx0 + u0, ax1 = ax0 + w;
    const az0 = wz0 + v0, az1 = az0 + h;
    x0 = ax0; y0 = py; z0 = az1;
    x1 = ax1; y1 = py; z1 = az1;
    x2 = ax1; y2 = py; z2 = az0;
    x3 = ax0; y3 = py; z3 = az0;
  } else if (f === 1) { // bottom (-Y) u=x, v=z
    const py = sliceCoord;
    const ax0 = wx0 + u0, ax1 = ax0 + w;
    const az0 = wz0 + v0, az1 = az0 + h;
    x0 = ax0; y0 = py; z0 = az0;
    x1 = ax1; y1 = py; z1 = az0;
    x2 = ax1; y2 = py; z2 = az1;
    x3 = ax0; y3 = py; z3 = az1;
  } else if (f === 2) { // east (+X) u=z, v=y
    const px = wx0 + sliceCoord + 1;
    const az0 = wz0 + u0, az1 = az0 + w;
    const ay0 = yBase + v0, ay1 = ay0 + h;
    x0 = px; y0 = ay0; z0 = az1;
    x1 = px; y1 = ay0; z1 = az0;
    x2 = px; y2 = ay1; z2 = az0;
    x3 = px; y3 = ay1; z3 = az1;
  } else if (f === 3) { // west (-X) u=z, v=y
    const px = wx0 + sliceCoord;
    const az0 = wz0 + u0, az1 = az0 + w;
    const ay0 = yBase + v0, ay1 = ay0 + h;
    x0 = px; y0 = ay0; z0 = az0;
    x1 = px; y1 = ay0; z1 = az1;
    x2 = px; y2 = ay1; z2 = az1;
    x3 = px; y3 = ay1; z3 = az0;
  } else if (f === 4) { // front (+Z) u=x, v=y
    const pz = wz0 + sliceCoord + 1;
    const ax0 = wx0 + u0, ax1 = ax0 + w;
    const ay0 = yBase + v0, ay1 = ay0 + h;
    x0 = ax0; y0 = ay0; z0 = pz;
    x1 = ax1; y1 = ay0; z1 = pz;
    x2 = ax1; y2 = ay1; z2 = pz;
    x3 = ax0; y3 = ay1; z3 = pz;
  } else { // north (-Z) u=x, v=y
    const pz = wz0 + sliceCoord;
    const ax0 = wx0 + u0, ax1 = ax0 + w;
    const ay0 = yBase + v0, ay1 = ay0 + h;
    x0 = ax1; y0 = ay0; z0 = pz;
    x1 = ax0; y1 = ay0; z1 = pz;
    x2 = ax0; y2 = ay1; z2 = pz;
    x3 = ax1; y3 = ay1; z3 = pz;
  }

  acc.pushQuadFast(
    x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3,
    nx, ny, nz,
    eps, eps, uw, eps, uw, vh, eps, vh,
    r8, g8, b8, r8, g8, b8, r8, g8, b8, r8, g8, b8,
    sky8, blk8, sky8, blk8, sky8, blk8, sky8, blk8,
    lr8, lg8, lb8, lr8, lg8, lb8, lr8, lg8, lb8, lr8, lg8, lb8,
    ovR, ovG, ovB,
    flag, 0, tileId, true
  );
}

function meshFromVolumeArrays(cx, cz, volH, blocks, meta, power, light, rgbArr, biomeIdx, tileUVFn, smoothAO, yStart = 0, yEnd = volH) {
  OPAQUE_BUILDER.reset();
  TRANS_BUILDER.reset();
  const y0 = Math.max(0, yStart | 0);
  const y1 = Math.min(volH, yEnd | 0);
  if (y0 >= y1) {
    return { opaque: OPAQUE_BUILDER.snapshot(), trans: TRANS_BUILDER.snapshot() };
  }
  precomputeBlendedBiomes(biomeIdx);

  const wx0 = cx * CHUNK_SIZE;
  const wz0 = cz * CHUNK_SIZE;

  const getRgbNorm = (pi, emitId = 0) => {
    const rb = pi * 3;
    let r = rgbArr[rb];
    let g = rgbArr[rb + 1];
    let b = rgbArr[rb + 2];
    if (emitId) {
      const er = LIGHT_RGB_R[emitId];
      const eg = LIGHT_RGB_G[emitId];
      const eb = LIGHT_RGB_B[emitId];
      if (er > r) r = er;
      if (eg > g) g = eg;
      if (eb > b) b = eb;
    }
    return [r / 15, g / 15, b / 15];
  };

  // --- Pass A: Emit custom 3D models, plants, water, leaves & non-uniform-AO/light cubes ---
  // Also populate per-slice greedy masks on a second tiny pass? Even faster: run greedy per face
  // over opaque static cubes by scanning the 6 directions in a tight flat loop!
  for (let y = y0; y < y1; y++) {
    const yOff = y * SLICE_STRIDE;
    for (let lz = 0; lz < 16; lz++) {
      const zOff = yOff + (lz + 1) * PAD;
      const wz = wz0 + lz;
      for (let lx = 0; lx < 16; lx++) {
        const pi = zOff + lx + 1;
        const id = blocks[pi];
        if (id === 0) continue;
        if (!CUSTOM_MODEL_LUT[id]) continue;

        const def = BLOCK_DEFS[id];
        if (!def) continue;
        const wx = wx0 + lx;
        const bi = biomeIdx[(lz + 1) * PAD + (lx + 1)] * 3;
        const lByte = light[pi];
        const sl = (lByte >> 4) / 15;
        const bl = (lByte & 0xf) / 15;

        if (def.cross) {
          const uv = tileUVFn(def.textures.all);
          const isGrass = BIOME_TINT_LUT[id] === 1;
          const tr = isGrass ? BC_GRASS[bi] : 1;
          const tg = isGrass ? BC_GRASS[bi + 1] : 1;
          const tb = isGrass ? BC_GRASS[bi + 2] : 1;
          const cBot = [tr * 0.72, tg * 0.72, tb * 0.72];
          // Top vertex normalized to <=1.0; vertex shader boosts plant top tips by 1.05x in linear space!
          const cTop = [tr, tg, tb];
          const qUvs = [[uv.u0, uv.v0], [uv.u1, uv.v0], [uv.u1, uv.v1], [uv.u0, uv.v1]];
          const cols = [cBot, cBot, cTop, cTop];
          const lts = [[sl, bl], [sl, bl], [sl, bl], [sl, bl]];
          const rgb = getRgbNorm(pi);
          const a0 = [wx + 0.14, y, wz + 0.14], a1 = [wx + 0.86, y, wz + 0.86], a2 = [wx + 0.86, y + 0.92, wz + 0.86], a3 = [wx + 0.14, y + 0.92, wz + 0.14];
          pushQuadArr(TRANS_BUILDER, [a0, a1, a2, a3], [0, 1, 0], qUvs, cols, lts, true, 3, rgb, null, -1);
          pushQuadArr(TRANS_BUILDER, [a1, a0, a3, a2], [0, 1, 0], qUvs, cols, lts, true, 3, rgb, null, -1);
          const b0 = [wx + 0.86, y, wz + 0.14], b1 = [wx + 0.14, y, wz + 0.86], b2 = [wx + 0.14, y + 0.92, wz + 0.86], b3 = [wx + 0.86, y + 0.92, wz + 0.14];
          pushQuadArr(TRANS_BUILDER, [b0, b1, b2, b3], [0, 1, 0], qUvs, cols, lts, true, 3, rgb, null, -1);
          pushQuadArr(TRANS_BUILDER, [b1, b0, b3, b2], [0, 1, 0], qUvs, cols, lts, true, 3, rgb, null, -1);
          continue;
        }

        if (id === BLOCK.CACTUS) {
          const rgb = getRgbNorm(pi);
          const cWhite = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]];
          for (let f = 0; f < 6; f++) {
            const fd = FACE_DIR[f];
            const npi = pIdx(lx + 1 + fd[0], y + fd[1], lz + 1 + fd[2]);
            const nb = (y + fd[1] < 0 || y + fd[1] >= volH) ? 0 : blocks[npi];
            if (!shouldRenderFace(id, nb)) continue;
            const uv = tileUVFn(BLOCK_FACE_TILE[id * 6 + f]);
            const nl = (y + fd[1] < 0 || y + fd[1] >= volH) ? 0xf0 : light[npi];
            const ns = (nl >> 4) / 15, nbl = (nl & 0xf) / 15;
            const fc = FACE_CORNERS[f];
            const verts = [];
            const uvs = [];
            const cols = [];
            const sh = FACE_SHADE[f];
            for (let ci = 0; ci < 4; ci++) {
              let vx = wx + fc[ci][0], vy = y + fc[ci][1], vz = wz + fc[ci][2];
              if (f >= 2) {
                if (fd[0] !== 0) vx += fd[0] > 0 ? -0.06 : 0.06;
                if (fd[2] !== 0) vz += fd[2] > 0 ? -0.06 : 0.06;
              }
              verts.push([vx, vy, vz]);
              const uo = UV_ORDER[ci];
              uvs.push([uo[0] === 0 ? uv.u0 : uv.u1, uo[1] === 0 ? uv.v0 : uv.v1]);
              cols.push([sh, sh, sh]);
            }
            pushQuadArr(TRANS_BUILDER, verts, fd, uvs, cols, [[ns, nbl], [ns, nbl], [ns, nbl], [ns, nbl]], true, 0, rgb, null, -1);
          }
          continue;
        }

        const m = def.model;
        if (m === 'torch') {
          const uv = tileUVFn('torch');
          const slT = sl > 0.85 ? sl : 0.85;
          const du = uv.u1 - uv.u0, dv = uv.v1 - uv.v0;
          const tu0 = uv.u0 + du * (7 / 16), tu1 = uv.u0 + du * (9 / 16), tvTop = uv.v1 - dv * (2 / 16);
          const qUvs = [[tu0, uv.v0], [tu1, uv.v0], [tu1, tvTop], [tu0, tvTop]];
          const topUvs = [[tu0, uv.v1 - dv * (4 / 16)], [tu1, uv.v1 - dv * (4 / 16)], [tu1, tvTop], [tu0, tvTop]];
          const cols = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]];
          const lts = [[slT, 1], [slT, 1], [slT, 1], [slT, 1]];
          const x0 = wx + 0.4375, x1 = wx + 0.5625, z0 = wz + 0.4375, z1 = wz + 0.5625, yt = y + 0.625;
          pushQuadArr(TRANS_BUILDER, [[x0, y, z1], [x1, y, z1], [x1, yt, z1], [x0, yt, z1]], [0, 0, 1], qUvs, cols, lts, true, 6, [0, 0, 0], null, -1);
          pushQuadArr(TRANS_BUILDER, [[x1, y, z0], [x0, y, z0], [x0, yt, z0], [x1, yt, z0]], [0, 0, -1], qUvs, cols, lts, true, 6, [0, 0, 0], null, -1);
          pushQuadArr(TRANS_BUILDER, [[x1, y, z1], [x1, y, z0], [x1, yt, z0], [x1, yt, z1]], [1, 0, 0], qUvs, cols, lts, true, 6, [0, 0, 0], null, -1);
          pushQuadArr(TRANS_BUILDER, [[x0, y, z0], [x0, y, z1], [x0, yt, z1], [x0, yt, z0]], [-1, 0, 0], qUvs, cols, lts, true, 6, [0, 0, 0], null, -1);
          const tc = [[1, 0.96, 0.68], [1, 0.96, 0.68], [1, 0.96, 0.68], [1, 0.96, 0.68]];
          pushQuadArr(TRANS_BUILDER, [[x0, yt, z1], [x1, yt, z1], [x1, yt, z0], [x0, yt, z0]], [0, 1, 0], topUvs, tc, lts, true, 6, [1, 0.73, 0.33], null, -1);
        } else if (m === 'slab') {
          const rgb = getRgbNorm(pi);
          const uvTop = tileUVFn(def.textures.top || def.textures.all);
          const uvSide = tileUVFn(def.textures.side || def.textures.all);
          const cols = [[0.92, 0.92, 0.92], [0.92, 0.92, 0.92], [0.92, 0.92, 0.92], [0.92, 0.92, 0.92]];
          const lts = [[sl, bl], [sl, bl], [sl, bl], [sl, bl]];
          const topUvs = [[uvTop.u0, uvTop.v0], [uvTop.u1, uvTop.v0], [uvTop.u1, uvTop.v1], [uvTop.u0, uvTop.v1]];
          const sdv = (uvSide.v1 - uvSide.v0) * 0.5;
          const sideUvs = [[uvSide.u0, uvSide.v0], [uvSide.u1, uvSide.v0], [uvSide.u1, uvSide.v0 + sdv], [uvSide.u0, uvSide.v0 + sdv]];
          pushQuadArr(TRANS_BUILDER, [[wx, y + 0.5, wz + 1], [wx + 1, y + 0.5, wz + 1], [wx + 1, y + 0.5, wz], [wx, y + 0.5, wz]], [0, 1, 0], topUvs, cols, lts, true, 0, rgb, null, -1);
          pushQuadArr(TRANS_BUILDER, [[wx, y, wz], [wx + 1, y, wz], [wx + 1, y, wz + 1], [wx, y, wz + 1]], [0, -1, 0], topUvs, cols, lts, true, 0, rgb, null, -1);
          pushQuadArr(TRANS_BUILDER, [[wx + 1, y, wz + 1], [wx + 1, y, wz], [wx + 1, y + 0.5, wz], [wx + 1, y + 0.5, wz + 1]], [1, 0, 0], sideUvs, cols, lts, true, 0, rgb, null, -1);
          pushQuadArr(TRANS_BUILDER, [[wx, y, wz], [wx, y, wz + 1], [wx, y + 0.5, wz + 1], [wx, y + 0.5, wz]], [-1, 0, 0], sideUvs, cols, lts, true, 0, rgb, null, -1);
          pushQuadArr(TRANS_BUILDER, [[wx, y, wz + 1], [wx + 1, y, wz + 1], [wx + 1, y + 0.5, wz + 1], [wx, y + 0.5, wz + 1]], [0, 0, 1], sideUvs, cols, lts, true, 0, rgb, null, -1);
          pushQuadArr(TRANS_BUILDER, [[wx + 1, y, wz], [wx, y, wz], [wx, y + 0.5, wz], [wx + 1, y + 0.5, wz]], [0, 0, -1], sideUvs, cols, lts, true, 0, rgb, null, -1);
        } else if (m === 'door_closed' || m === 'door_open') {
          const rgb = getRgbNorm(pi);
          const cols = [[0.92, 0.92, 0.92], [0.92, 0.92, 0.92], [0.92, 0.92, 0.92], [0.92, 0.92, 0.92]];
          const uv = tileUVFn('oak_door');
          if (m === 'door_closed') pushSubBox(TRANS_BUILDER, wx, y, wz, 0, 0, 0, 1, 1, 0.1875, uv, cols, [sl, bl], rgb);
          else pushSubBox(TRANS_BUILDER, wx, y, wz, 0, 0, 0, 0.1875, 1, 1, uv, cols, [sl, bl], rgb);
        } else if (m === 'fence') {
          const rgb = getRgbNorm(pi);
          const uv = tileUVFn('oak_planks');
          const cols = [[0.9, 0.9, 0.9], [0.9, 0.9, 0.9], [0.9, 0.9, 0.9], [0.9, 0.9, 0.9]];
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.375, 0, 0.375, 0.625, 1, 0.625, uv, cols, [sl, bl], rgb);
          const conn = (dx, dz) => {
            const nb = blocks[pi + dz * PAD + dx];
            return nb === BLOCK.OAK_FENCE || (SOLID_LUT[nb] && !BLOCK_DEFS[nb]?.halfHeight);
          };
          if (conn(1, 0)) {
            pushSubBox(TRANS_BUILDER, wx, y, wz, 0.625, 0.72, 0.4375, 1, 0.9, 0.5625, uv, cols, [sl, bl], rgb);
            pushSubBox(TRANS_BUILDER, wx, y, wz, 0.625, 0.35, 0.4375, 1, 0.52, 0.5625, uv, cols, [sl, bl], rgb);
          }
          if (conn(-1, 0)) {
            pushSubBox(TRANS_BUILDER, wx, y, wz, 0, 0.72, 0.4375, 0.375, 0.9, 0.5625, uv, cols, [sl, bl], rgb);
            pushSubBox(TRANS_BUILDER, wx, y, wz, 0, 0.35, 0.4375, 0.375, 0.52, 0.5625, uv, cols, [sl, bl], rgb);
          }
          if (conn(0, 1)) {
            pushSubBox(TRANS_BUILDER, wx, y, wz, 0.4375, 0.72, 0.625, 0.5625, 0.9, 1, uv, cols, [sl, bl], rgb);
            pushSubBox(TRANS_BUILDER, wx, y, wz, 0.4375, 0.35, 0.625, 0.5625, 0.52, 1, uv, cols, [sl, bl], rgb);
          }
          if (conn(0, -1)) {
            pushSubBox(TRANS_BUILDER, wx, y, wz, 0.4375, 0.72, 0, 0.5625, 0.9, 0.375, uv, cols, [sl, bl], rgb);
            pushSubBox(TRANS_BUILDER, wx, y, wz, 0.4375, 0.35, 0, 0.5625, 0.52, 0.375, uv, cols, [sl, bl], rgb);
          }
        } else if (m === 'campfire') {
          const slC = sl > 0.8 ? sl : 0.8;
          const logUv = tileUVFn('campfire_log'), fireUv = tileUVFn('campfire_fire');
          const logCols = [[0.85, 0.78, 0.72], [0.85, 0.78, 0.72], [0.85, 0.78, 0.72], [0.85, 0.78, 0.72]];
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.08, 0, 0.14, 0.92, 0.24, 0.36, logUv, logCols, [slC, 1], [1, 0.6, 0.2]);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.08, 0, 0.64, 0.92, 0.24, 0.86, logUv, logCols, [slC, 1], [1, 0.6, 0.2]);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.14, 0.18, 0.08, 0.36, 0.42, 0.92, logUv, logCols, [slC, 1], [1, 0.6, 0.2]);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.64, 0.18, 0.08, 0.86, 0.42, 0.92, logUv, logCols, [slC, 1], [1, 0.6, 0.2]);
          const fUvs = [[fireUv.u0, fireUv.v0], [fireUv.u1, fireUv.v0], [fireUv.u1, fireUv.v1], [fireUv.u0, fireUv.v1]];
          const fCols = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]];
          const fLts = [[1, 1], [1, 1], [1, 1], [1, 1]];
          pushQuadArr(TRANS_BUILDER, [[wx + 0.18, y + 0.24, wz + 0.18], [wx + 0.82, y + 0.24, wz + 0.82], [wx + 0.82, y + 0.98, wz + 0.82], [wx + 0.18, y + 0.98, wz + 0.18]], [0, 1, 0], fUvs, fCols, fLts, true, 6, [1, 0.6, 0.2], null, -1);
          pushQuadArr(TRANS_BUILDER, [[wx + 0.82, y + 0.24, wz + 0.82], [wx + 0.18, y + 0.24, wz + 0.18], [wx + 0.18, y + 0.98, wz + 0.18], [wx + 0.82, y + 0.98, wz + 0.82]], [0, 1, 0], fUvs, fCols, fLts, true, 6, [1, 0.6, 0.2], null, -1);
          pushQuadArr(TRANS_BUILDER, [[wx + 0.82, y + 0.24, wz + 0.18], [wx + 0.18, y + 0.24, wz + 0.82], [wx + 0.18, y + 0.98, wz + 0.82], [wx + 0.82, y + 0.98, wz + 0.18]], [0, 1, 0], fUvs, fCols, fLts, true, 6, [1, 0.6, 0.2], null, -1);
          pushQuadArr(TRANS_BUILDER, [[wx + 0.18, y + 0.24, wz + 0.82], [wx + 0.82, y + 0.24, wz + 0.18], [wx + 0.82, y + 0.98, wz + 0.18], [wx + 0.18, y + 0.98, wz + 0.82]], [0, 1, 0], fUvs, fCols, fLts, true, 6, [1, 0.6, 0.2], null, -1);
        } else if (m === 'lantern') {
          const isSoul = id === BLOCK.SOUL_LANTERN;
          const cols = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]];
          pushSubBox(
            TRANS_BUILDER, wx, y, wz, 0.3125, 0, 0.3125, 0.6875, 0.5, 0.6875,
            tileUVFn(isSoul ? 'soul_lantern' : 'lantern'),
            cols, [Math.max(0.85, sl), 1], isSoul ? [0.25, 0.92, 1.0] : [1, 0.8, 0.4], 6
          );
        } else if (m === 'ladder') {
          const uv = tileUVFn('ladder');
          const qUvs = [[uv.u0, uv.v0], [uv.u1, uv.v0], [uv.u1, uv.v1], [uv.u0, uv.v1]];
          const cols = [[0.92, 0.92, 0.92], [0.92, 0.92, 0.92], [0.92, 0.92, 0.92], [0.92, 0.92, 0.92]];
          const lts = [[sl, bl], [sl, bl], [sl, bl], [sl, bl]];
          const off = 0.08;
          pushQuadArr(TRANS_BUILDER, [[wx, y, wz + off], [wx + 1, y, wz + off], [wx + 1, y + 1, wz + off], [wx, y + 1, wz + off]], [0, 0, 1], qUvs, cols, lts, true, 0, [0, 0, 0], null, -1);
          pushQuadArr(TRANS_BUILDER, [[wx + 1, y, wz + off], [wx, y, wz + off], [wx, y + 1, wz + off], [wx + 1, y + 1, wz + off]], [0, 0, -1], qUvs, cols, lts, true, 0, [0, 0, 0], null, -1);
        } else if (m === 'bed') {
          const rgb = getRgbNorm(pi);
          const wCol = [[0.92, 0.92, 0.92], [0.92, 0.92, 0.92], [0.92, 0.92, 0.92], [0.92, 0.92, 0.92]];
          const woodUv = tileUVFn('oak_planks'), redUv = tileUVFn('bed_top'), pilUv = tileUVFn('wool_white');
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.04, 0, 0.04, 0.16, 0.22, 0.16, woodUv, wCol, [sl, bl], rgb);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.84, 0, 0.04, 0.96, 0.22, 0.16, woodUv, wCol, [sl, bl], rgb);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.04, 0, 0.84, 0.16, 0.22, 0.96, woodUv, wCol, [sl, bl], rgb);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.84, 0, 0.84, 0.96, 0.22, 0.96, woodUv, wCol, [sl, bl], rgb);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0, 0.2, 0, 1, 0.56, 0.72, redUv, wCol, [sl, bl], rgb);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0, 0.2, 0.72, 1, 0.56, 1, pilUv, wCol, [sl, bl], rgb);
        } else if (m === 'enchant_table') {
          const rgb = getRgbNorm(pi, id);
          const c = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]];
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0, 0, 0, 1, 0.75, 1, tileUVFn('enchant_side'), c, [sl, Math.max(0.55, bl)], rgb);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.22, 0.75, 0.22, 0.78, 0.90, 0.78, tileUVFn('enchant_top'), c, [sl, 0.8], rgb);
        } else if (m === 'anvil') {
          const rgb = getRgbNorm(pi);
          const c = [[0.9, 0.9, 0.9], [0.9, 0.9, 0.9], [0.9, 0.9, 0.9], [0.9, 0.9, 0.9]];
          const uv = tileUVFn('anvil');
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.12, 0, 0.12, 0.88, 0.25, 0.88, uv, c, [sl, bl], rgb);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.30, 0.25, 0.25, 0.70, 0.62, 0.75, uv, c, [sl, bl], rgb);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.06, 0.62, 0.18, 0.94, 1.0, 0.82, uv, c, [sl, bl], rgb);
        } else if (m === 'brewing_stand') {
          const c = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]];
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.06, 0, 0.06, 0.94, 0.14, 0.94, tileUVFn('cobblestone'), c, [sl, 0.6], [1, 0.6, 0.2]);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.42, 0.14, 0.42, 0.58, 0.88, 0.58, tileUVFn('gold_block'), c, [sl, 0.9], [1, 0.7, 0.2], 6);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.14, 0.2, 0.42, 0.86, 0.42, 0.58, tileUVFn('iron_block'), c, [sl, 0.6], [0, 0, 0]);
        } else if (m === 'redstone_wire') {
          const pwr = power[pi];
          const lit = pwr > 0;
          const rCol = lit ? 0.42 + (pwr / 15) * 0.58 : 0.26;
          const uv = tileUVFn('redstone_wire');
          const qUvs = [[uv.u0, uv.v0], [uv.u1, uv.v0], [uv.u1, uv.v1], [uv.u0, uv.v1]];
          const c = [[rCol, 0.04, 0.04], [rCol, 0.04, 0.04], [rCol, 0.04, 0.04], [rCol, 0.04, 0.04]];
          const yy = y + 0.03;
          pushQuadArr(TRANS_BUILDER, [[wx, yy, wz + 1], [wx + 1, yy, wz + 1], [wx + 1, yy, wz], [wx, yy, wz]], [0, 1, 0], qUvs, c, [[sl, lit ? 0.7 : 0], [sl, lit ? 0.7 : 0], [sl, lit ? 0.7 : 0], [sl, lit ? 0.7 : 0]], true, lit ? 6 : 0, [rCol, 0.05, 0.05], null, -1);
        } else if (m === 'redstone_torch' || m === 'redstone_torch_off') {
          const on = m === 'redstone_torch';
          const c = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]];
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.44, 0, 0.44, 0.56, 0.62, 0.56, tileUVFn(on ? 'redstone_torch' : 'redstone_torch_off'), c, [sl, on ? 1 : 0], on ? [0.9, 0.15, 0.1] : [0, 0, 0], on ? 6 : 0);
        } else if (m === 'lever') {
          const on = Boolean(meta[pi] & 1);
          const c = [[0.9, 0.9, 0.9], [0.9, 0.9, 0.9], [0.9, 0.9, 0.9], [0.9, 0.9, 0.9]];
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.30, 0, 0.30, 0.70, 0.18, 0.70, tileUVFn('cobblestone'), c, [sl, 0], [0, 0, 0]);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.44, 0.18, on ? 0.24 : 0.62, 0.56, 0.64, on ? 0.38 : 0.76, tileUVFn(on ? 'redstone_torch' : 'oak_log_side'), c, [sl, on ? 0.8 : 0], on ? [0.8, 0.1, 0.1] : [0, 0, 0], on ? 6 : 0);
        } else if (m === 'button') {
          const pressed = Boolean(meta[pi] & 1);
          const c = [[0.9, 0.9, 0.9], [0.9, 0.9, 0.9], [0.9, 0.9, 0.9], [0.9, 0.9, 0.9]];
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.32, 0, 0.38, 0.68, pressed ? 0.05 : 0.13, 0.62, tileUVFn('stone'), c, [sl, 0], [0, 0, 0]);
        } else if (m === 'pressure_plate') {
          const pressed = Boolean(meta[pi] & 1);
          const c = [[0.92, 0.92, 0.92], [0.92, 0.92, 0.92], [0.92, 0.92, 0.92], [0.92, 0.92, 0.92]];
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.06, 0, 0.06, 0.94, pressed ? 0.025 : 0.07, 0.94, tileUVFn('stone'), c, [sl, 0], [0, 0, 0]);
        } else if (m === 'repeater') {
          const mv = meta[pi];
          const lit = Boolean(mv & 16);
          const c = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]];
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0, 0, 0, 1, 0.125, 1, tileUVFn('repeater'), c, [sl, lit ? 0.6 : 0], [0, 0, 0]);
          const peg = tileUVFn(lit ? 'redstone_torch' : 'redstone_torch_off');
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.44, 0.125, 0.62, 0.56, 0.40, 0.74, peg, c, [sl, lit ? 1 : 0], [0, 0, 0], lit ? 6 : 0);
          const offZ = ((mv >> 2) & 3) * 0.08;
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.44, 0.125, 0.24 + offZ, 0.56, 0.40, 0.36 + offZ, peg, c, [sl, lit ? 1 : 0], [0, 0, 0], lit ? 6 : 0);
        } else if (m === 'piston_head') {
          const c = [[0.92, 0.92, 0.92], [0.92, 0.92, 0.92], [0.92, 0.92, 0.92], [0.92, 0.92, 0.92]];
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.375, 0, 0.375, 0.625, 0.75, 0.625, tileUVFn('oak_planks'), c, [sl, 0], [0, 0, 0]);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0, 0.75, 0, 1, 1, 1, tileUVFn('piston_top'), c, [sl, 0], [0, 0, 0]);
        } else if (m === 'rail') {
          const pwr = power[pi];
          const tName = def.poweredRail ? (pwr > 0 ? 'powered_rail_on' : 'powered_rail') : 'rail';
          const uv = tileUVFn(tName);
          const rEast = BLOCK_DEFS[blocks[pi + 1]]?.rail || BLOCK_DEFS[blocks[pi - 1]]?.rail;
          const qUvs = rEast
            ? [[uv.u0, uv.v1], [uv.u0, uv.v0], [uv.u1, uv.v0], [uv.u1, uv.v1]]
            : [[uv.u0, uv.v0], [uv.u1, uv.v0], [uv.u1, uv.v1], [uv.u0, uv.v1]];
          const c = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]];
          const lts = [[sl, bl], [sl, bl], [sl, bl], [sl, bl]];
          const yy = y + 0.04;
          pushQuadArr(TRANS_BUILDER, [[wx, yy, wz + 1], [wx + 1, yy, wz + 1], [wx + 1, yy, wz], [wx, yy, wz]], [0, 1, 0], qUvs, c, lts, true, pwr > 0 && def.poweredRail ? 6 : 0, [0, 0, 0], null, -1);
        } else if (m === 'portal') {
          const axisZ = Boolean(meta[pi] & 1);
          const uv = tileUVFn('nether_portal');
          const qUvs = [[uv.u0, uv.v0], [uv.u1, uv.v0], [uv.u1, uv.v1], [uv.u0, uv.v1]];
          const c = [[0.92, 0.56, 1], [0.92, 0.56, 1], [0.92, 0.56, 1], [0.92, 0.56, 1]];
          const lts = [[1, 1], [1, 1], [1, 1], [1, 1]];
          if (axisZ) {
            pushQuadArr(TRANS_BUILDER, [[wx + 0.45, y, wz], [wx + 0.45, y, wz + 1], [wx + 0.45, y + 1, wz + 1], [wx + 0.45, y + 1, wz]], [1, 0, 0], qUvs, c, lts, true, 6, [0.85, 0.25, 1], null, -1);
            pushQuadArr(TRANS_BUILDER, [[wx + 0.55, y, wz + 1], [wx + 0.55, y, wz], [wx + 0.55, y + 1, wz], [wx + 0.55, y + 1, wz + 1]], [-1, 0, 0], qUvs, c, lts, true, 6, [0.85, 0.25, 1], null, -1);
          } else {
            pushQuadArr(TRANS_BUILDER, [[wx, y, wz + 0.45], [wx + 1, y, wz + 0.45], [wx + 1, y + 1, wz + 0.45], [wx, y + 1, wz + 0.45]], [0, 0, 1], qUvs, c, lts, true, 6, [0.85, 0.25, 1], null, -1);
            pushQuadArr(TRANS_BUILDER, [[wx + 1, y, wz + 0.55], [wx, y, wz + 0.55], [wx, y + 1, wz + 0.55], [wx + 1, y + 1, wz + 0.55]], [0, 0, -1], qUvs, c, lts, true, 6, [0.85, 0.25, 1], null, -1);
          }
        } else if (m === 'end_frame' || m === 'end_frame_eye') {
          const rgb = getRgbNorm(pi, id);
          const c = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]];
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0, 0, 0, 1, 0.8125, 1, tileUVFn('end_frame_side'), c, [sl, Math.max(0.25, bl)], rgb);
          if (m === 'end_frame_eye') {
            pushSubBox(TRANS_BUILDER, wx, y, wz, 0.25, 0.8125, 0.25, 0.75, 1.0, 0.75, tileUVFn('end_eye'), c, [sl, 1], [0.25, 0.9, 0.75], 6);
          }
        } else if (m === 'end_portal') {
          const uv = tileUVFn('end_portal');
          const qUvs = [[uv.u0, uv.v0], [uv.u1, uv.v0], [uv.u1, uv.v1], [uv.u0, uv.v1]];
          const c = [[0.2, 0.55, 0.75], [0.2, 0.55, 0.75], [0.2, 0.55, 0.75], [0.2, 0.55, 0.75]];
          pushQuadArr(TRANS_BUILDER, [[wx, y + 0.75, wz + 1], [wx + 1, y + 0.75, wz + 1], [wx + 1, y + 0.75, wz], [wx, y + 0.75, wz]], [0, 1, 0], qUvs, c, [[1, 1], [1, 1], [1, 1], [1, 1]], true, 6, [0.3, 0.7, 0.9], null, -1);
        } else if (m === 'dragon_egg') {
          const c = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]];
          const uv = tileUVFn('dragon_egg');
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.125, 0, 0.125, 0.875, 0.35, 0.875, uv, c, [sl, 0.6], [0.7, 0.2, 0.9]);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.06, 0.35, 0.06, 0.94, 0.68, 0.94, uv, c, [sl, 0.6], [0.7, 0.2, 0.9]);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.22, 0.68, 0.22, 0.78, 0.92, 0.78, uv, c, [sl, 0.6], [0.7, 0.2, 0.9]);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.34, 0.92, 0.34, 0.66, 1.0, 0.66, uv, c, [sl, 0.6], [0.7, 0.2, 0.9]);
        } else if (m === 'spawner') {
          const c = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]];
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0, 0, 0, 1, 1, 1, tileUVFn('spawner'), c, [sl, 0.5], [0.8, 0.4, 0.1]);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.32, 0.28, 0.32, 0.68, 0.72, 0.68, tileUVFn('lava'), c, [1, 1], [1, 0.45, 0.1], 6);
        } else if (m === 'beacon') {
          const c = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]];
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.08, 0, 0.08, 0.92, 0.1875, 0.92, tileUVFn('obsidian'), c, [sl, 0.6], [0.3, 0.6, 0.8]);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.25, 0.25, 0.25, 0.75, 0.75, 0.75, tileUVFn('beacon'), c, [1, 1], [0.65, 1.0, 1.0], 6);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.04, 0.04, 0.04, 0.96, 0.96, 0.96, tileUVFn('glass'), c, [Math.max(sl, 0.8), 0.9], [0.75, 0.96, 1.0]);
        } else if (m === 'end_rod') {
          const c = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]];
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.34, 0, 0.34, 0.66, 0.12, 0.66, tileUVFn('purpur_block'), c, [sl, 0.6], [0.9, 0.7, 0.95]);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.40, 0.12, 0.40, 0.60, 1.0, 0.60, tileUVFn('end_rod'), c, [1, 1], [1.0, 0.96, 0.88], 6);
        } else if (m === 'wither_skull') {
          const c = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]];
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.25, 0, 0.25, 0.75, 0.5, 0.75, tileUVFn('wither_skull'), c, [sl, Math.max(0.2, bl)], [0.4, 0.4, 0.45]);
        } else if (m === 'end_gateway') {
          const c = [[0.75, 0.42, 0.98], [0.75, 0.42, 0.98], [0.75, 0.42, 0.98], [0.75, 0.42, 0.98]];
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.08, 0.08, 0.08, 0.92, 0.92, 0.92, tileUVFn('end_portal'), c, [1, 1], [0.72, 0.25, 0.98], 6);
        } else if (m === 'dripstone') {
          const c = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]];
          const uv = tileUVFn('pointed_dripstone');
          const hanging = (meta[pi] & 1) === 1;
          if (hanging) {
            pushSubBox(TRANS_BUILDER, wx, y, wz, 0.22, 0.62, 0.22, 0.78, 1.0, 0.78, uv, c, [sl, bl], [0, 0, 0]);
            pushSubBox(TRANS_BUILDER, wx, y, wz, 0.34, 0.28, 0.34, 0.66, 0.62, 0.66, uv, c, [sl, bl], [0, 0, 0]);
            pushSubBox(TRANS_BUILDER, wx, y, wz, 0.43, 0.0, 0.43, 0.57, 0.28, 0.57, uv, c, [sl, bl], [0, 0, 0]);
          } else {
            pushSubBox(TRANS_BUILDER, wx, y, wz, 0.22, 0.0, 0.22, 0.78, 0.38, 0.78, uv, c, [sl, bl], [0, 0, 0]);
            pushSubBox(TRANS_BUILDER, wx, y, wz, 0.34, 0.38, 0.34, 0.66, 0.72, 0.66, uv, c, [sl, bl], [0, 0, 0]);
            pushSubBox(TRANS_BUILDER, wx, y, wz, 0.43, 0.72, 0.43, 0.57, 1.0, 0.57, uv, c, [sl, bl], [0, 0, 0]);
          }
        } else if (m === 'sculk_sensor') {
          const active = (meta[pi] & 1) === 1 || power[pi] > 0;
          const c = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]];
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0, 0, 0, 1, 0.5, 1, tileUVFn('sculk_sensor'), c, [sl, Math.max(0.35, bl)], [0.1, 0.7, 0.8]);
          const tUv = tileUVFn('sculk_vein');
          const tf = active ? 6 : 0;
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.12, 0.5, 0.12, 0.28, 0.94, 0.28, tUv, c, [sl, active ? 1 : 0.6], [0.15, 0.95, 1.0], tf);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.72, 0.5, 0.12, 0.88, 0.94, 0.28, tUv, c, [sl, active ? 1 : 0.6], [0.15, 0.95, 1.0], tf);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.12, 0.5, 0.72, 0.28, 0.94, 0.88, tUv, c, [sl, active ? 1 : 0.6], [0.15, 0.95, 1.0], tf);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.72, 0.5, 0.72, 0.88, 0.94, 0.88, tUv, c, [sl, active ? 1 : 0.6], [0.15, 0.95, 1.0], tf);
        } else if (m === 'sculk_shrieker') {
          const c = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]];
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0, 0, 0, 1, 0.5, 1, tileUVFn('sculk_shrieker'), c, [sl, Math.max(0.35, bl)], [0.1, 0.8, 0.9]);
          const bUv = tileUVFn('bone_block_side');
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.08, 0.5, 0.08, 0.28, 0.86, 0.28, bUv, c, [sl, 0.5], [0.2, 0.8, 0.9]);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.72, 0.5, 0.08, 0.92, 0.86, 0.28, bUv, c, [sl, 0.5], [0.2, 0.8, 0.9]);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.08, 0.5, 0.72, 0.28, 0.86, 0.92, bUv, c, [sl, 0.5], [0.2, 0.8, 0.9]);
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.72, 0.5, 0.72, 0.92, 0.86, 0.92, bUv, c, [sl, 0.5], [0.2, 0.8, 0.9]);
        } else if (m === 'bamboo') {
          const c = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]];
          const uv = tileUVFn('bamboo');
          pushSubBox(TRANS_BUILDER, wx, y, wz, 0.36, 0, 0.36, 0.64, 1.0, 0.64, uv, c, [sl, bl], [0, 0, 0]);
        }
      }
    }
  }

  // --- Pass B: Full-cube blocks across 6 slice directions with lossless 2D greedy merging ---
  // Check whether caller provided atlas tile indices (tests using mockUV omit `idx`)
  const sampleUvTest = tileUVFn('stone');
  const canGreedy = sampleUvTest && typeof sampleUvTest.idx === 'number';

  const ySpan = y1 - y0;
  for (let f = 0; f < 6; f++) {
    const fd = FACE_DIR[f];
    const dfx = fd[0], dfy = fd[1], dfz = fd[2];
    const shade = FACE_SHADE[f];
    const fc = FACE_CORNERS[f];
    const fan = FACE_AO_NEIGHBORS[f];
    const isVertSlice = f <= 1; // top/bottom slice along y (u=x 0..15, v=z 0..15)
    const sliceStart = isVertSlice ? y0 : 0;
    const sliceEnd = isVertSlice ? y1 : 16;
    const uLen = 16;
    const vLen = isVertSlice ? 16 : ySpan;
    const nx = FACE_NORM_I8[f * 3], ny = FACE_NORM_I8[f * 3 + 1], nz = FACE_NORM_I8[f * 3 + 2];

    for (let s = sliceStart; s < sliceEnd; s++) {
      let maskCount = 0;
      const maskTotal = uLen * vLen;
      if (canGreedy) MASK_PRESENT.fill(0, 0, maskTotal);

      for (let v = 0; v < vLen; v++) {
        const vRow = v * uLen;
        for (let u = 0; u < uLen; u++) {
          let lx, y, lz;
          if (f <= 1) { lx = u; y = s; lz = v; }
          else if (f <= 3) { lx = s; lz = u; y = y0 + v; }
          else { lx = u; lz = s; y = y0 + v; }

          const pi = pIdx(lx + 1, y, lz + 1);
          const id = blocks[pi];
          if (id === 0 || CUSTOM_MODEL_LUT[id]) continue;

          const nyb = y + dfy;
          let neighbor = 0;
          let npi = -1;
          if (nyb >= 0 && nyb < volH) {
            npi = pIdx(lx + 1 + dfx, nyb, lz + 1 + dfz);
            neighbor = blocks[npi];
            // Early reject: ~90% of underground cube faces border solid opaque blocks
            if (neighbor !== 0 && TRANSPARENT_LUT[neighbor] === 0) continue;
          }
          if (!shouldRenderFace(id, neighbor)) continue;

          const isTrans = TRANSPARENT_LUT[id] === 1;
          const isLiq = LIQUID_LUT[id] === 1;
          const isWater = id === BLOCK.WATER;
          const isLava = id === BLOCK.LAVA;
          const isLeaf = IS_LEAF_LUT[id] === 1;
          const topLiquidAir = isLiq && (y + 1 >= volH || blocks[pi + SLICE_STRIDE] === 0);
          const emitLvl = LIGHT_LUT[id];

          const tileName = BLOCK_FACE_TILE[id * 6 + f];
          const uv = tileUVFn(tileName);
          const bOff = ((lz << 4) | lx) * 3;
          const tintKind = BIOME_TINT_LUT[id];

          let tr = 1.0, tg = 1.0, tb = 1.0;
          let flag = 0;
          let ovR = 255, ovG = 255, ovB = 255;

          if (isWater) {
            if (smoothAO) { tr = WATER_BLENDED[bOff]; tg = WATER_BLENDED[bOff + 1]; tb = WATER_BLENDED[bOff + 2]; }
            else { const bi = biomeIdx[(lz + 1) * PAD + (lx + 1)] * 3; tr = BC_WATER[bi]; tg = BC_WATER[bi + 1]; tb = BC_WATER[bi + 2]; }
            flag = 1;
          } else if (isLava) {
            flag = 2;
          } else if (isLeaf) {
            if (tintKind === 2) {
              if (smoothAO) { tr = FOLIAGE_BLENDED[bOff]; tg = FOLIAGE_BLENDED[bOff + 1]; tb = FOLIAGE_BLENDED[bOff + 2]; }
              else { const bi = biomeIdx[(lz + 1) * PAD + (lx + 1)] * 3; tr = BC_FOLIAGE[bi]; tg = BC_FOLIAGE[bi + 1]; tb = BC_FOLIAGE[bi + 2]; }
            }
            flag = 4;
          } else if (tintKind === 1 && f === 0) {
            if (smoothAO) { tr = GRASS_BLENDED[bOff]; tg = GRASS_BLENDED[bOff + 1]; tb = GRASS_BLENDED[bOff + 2]; }
            else { const bi = biomeIdx[(lz + 1) * PAD + (lx + 1)] * 3; tr = BC_GRASS[bi]; tg = BC_GRASS[bi + 1]; tb = BC_GRASS[bi + 2]; }
          } else if (tintKind === 2) {
            if (smoothAO) { tr = FOLIAGE_BLENDED[bOff]; tg = FOLIAGE_BLENDED[bOff + 1]; tb = FOLIAGE_BLENDED[bOff + 2]; }
            else { const bi = biomeIdx[(lz + 1) * PAD + (lx + 1)] * 3; tr = BC_FOLIAGE[bi]; tg = BC_FOLIAGE[bi + 1]; tb = BC_FOLIAGE[bi + 2]; }
          } else if (id === BLOCK.GRASS && f >= 2) {
            flag = 5;
            if (smoothAO) { ovR = toU8(GRASS_BLENDED[bOff]); ovG = toU8(GRASS_BLENDED[bOff + 1]); ovB = toU8(GRASS_BLENDED[bOff + 2]); }
            else { const bi = biomeIdx[(lz + 1) * PAD + (lx + 1)] * 3; ovR = toU8(BC_GRASS[bi]); ovG = toU8(BC_GRASS[bi + 1]); ovB = toU8(BC_GRASS[bi + 2]); }
          }

          const nlByte = npi >= 0 ? light[npi] : 0xf0;
          const nSky = (nlByte >> 4) / 15;
          let nBlkRaw = nlByte & 0xf;
          if (emitLvl > nBlkRaw) nBlkRaw = emitLvl;
          const nBlk = nBlkRaw / 15;

          let nR = 0, nG = 0, nB = 0;
          if (npi >= 0) {
            const nr3 = npi * 3;
            nR = rgbArr[nr3]; nG = rgbArr[nr3 + 1]; nB = rgbArr[nr3 + 2];
          }
          const eR = LIGHT_RGB_R[id], eG = LIGHT_RGB_G[id], eB = LIGHT_RGB_B[id];
          if (eR > nR) nR = eR;
          if (eG > nG) nG = eG;
          if (eB > nB) nB = eB;
          const nRn = nR / 15, nGn = nG / 15, nBn = nB / 15;

          // Compute 4-corner AO & smooth vertex light
          const computeAO = smoothAO && !isLiq && emitLvl === 0;
          let r0, g0, b0, r1, g1, b1, r2, g2, b2, r3, g3, b3;
          let s0, k0, s1, k1, s2, k2, s3, k3;
          let lr0, lg0, lb0, lr1, lg1, lb1, lr2, lg2, lb2, lr3, lg3, lb3;
          let uniform = true;
          let flipDiag = false;

          if (computeAO) {
            const cR = SCR_CR, cG = SCR_CG, cB = SCR_CB;
            const cS = SCR_CS, cK = SCR_CK;
            const cLR = SCR_CLR, cLG = SCR_CLG, cLB = SCR_CLB;
            const aos = SCR_AOS;
            const px = lx + 1, pz = lz + 1;

            for (let ci = 0; ci < 4; ci++) {
              const an = fan[ci];
              const s1y = y + an[0][1], s2y = y + an[1][1], cny = y + an[2][1];
              const s1pi = s1y >= 0 && s1y < volH ? pIdx(px + an[0][0], s1y, pz + an[0][2]) : -1;
              const s2pi = s2y >= 0 && s2y < volH ? pIdx(px + an[1][0], s2y, pz + an[1][2]) : -1;
              const cnpi = cny >= 0 && cny < volH ? pIdx(px + an[2][0], cny, pz + an[2][2]) : -1;
              const o1 = s1pi >= 0 ? OCCLUDES_AO_LUT[blocks[s1pi]] : 0;
              const o2 = s2pi >= 0 ? OCCLUDES_AO_LUT[blocks[s2pi]] : 0;
              const oc = cnpi >= 0 ? OCCLUDES_AO_LUT[blocks[cnpi]] : 0;
              const ao = (o1 && o2) ? AO_CURVE[3] : AO_CURVE[o1 + o2 + oc];
              aos[ci] = ao;

              let sumS = nSky, sumB = nBlk, sumR = nRn, sumG = nGn, sumBl = nBn, cnt = 1;
              if (!o1 && s1pi >= 0) {
                const l1 = light[s1pi];
                sumS += (l1 >> 4) / 15; sumB += (l1 & 0xf) / 15;
                const b3 = s1pi * 3;
                sumR += rgbArr[b3] / 15; sumG += rgbArr[b3 + 1] / 15; sumBl += rgbArr[b3 + 2] / 15;
                cnt++;
              }
              if (!o2 && s2pi >= 0) {
                const l2 = light[s2pi];
                sumS += (l2 >> 4) / 15; sumB += (l2 & 0xf) / 15;
                const b3 = s2pi * 3;
                sumR += rgbArr[b3] / 15; sumG += rgbArr[b3 + 1] / 15; sumBl += rgbArr[b3 + 2] / 15;
                cnt++;
              }
              if (!(o1 && o2) && !oc && cnpi >= 0) {
                const lc = light[cnpi];
                sumS += (lc >> 4) / 15; sumB += (lc & 0xf) / 15;
                const b3 = cnpi * 3;
                sumR += rgbArr[b3] / 15; sumG += rgbArr[b3 + 1] / 15; sumBl += rgbArr[b3 + 2] / 15;
                cnt++;
              }

              const sh = shade * ao;
              cR[ci] = toU8(tr * sh); cG[ci] = toU8(tg * sh); cB[ci] = toU8(tb * sh);
              cS[ci] = toU8(sumS / cnt); cK[ci] = toU8(sumB / cnt);
              cLR[ci] = toU8(sumR / cnt); cLG[ci] = toU8(sumG / cnt); cLB[ci] = toU8(sumBl / cnt);
            }

            r0 = cR[0]; g0 = cG[0]; b0 = cB[0]; r1 = cR[1]; g1 = cG[1]; b1 = cB[1];
            r2 = cR[2]; g2 = cG[2]; b2 = cB[2]; r3 = cR[3]; g3 = cG[3]; b3 = cB[3];
            s0 = cS[0]; k0 = cK[0]; s1 = cS[1]; k1 = cK[1]; s2 = cS[2]; k2 = cK[2]; s3 = cS[3]; k3 = cK[3];
            lr0 = cLR[0]; lg0 = cLG[0]; lb0 = cLB[0]; lr1 = cLR[1]; lg1 = cLG[1]; lb1 = cLB[1];
            lr2 = cLR[2]; lg2 = cLG[2]; lb2 = cLB[2]; lr3 = cLR[3]; lg3 = cLG[3]; lb3 = cLB[3];
            flipDiag = aos[0] + aos[2] > aos[1] + aos[3];

            uniform =
              r0 === r1 && r0 === r2 && r0 === r3 &&
              g0 === g1 && g0 === g2 && g0 === g3 &&
              b0 === b1 && b0 === b2 && b0 === b3 &&
              s0 === s1 && s0 === s2 && s0 === s3 &&
              k0 === k1 && k0 === k2 && k0 === k3 &&
              lr0 === lr1 && lr0 === lr2 && lr0 === lr3 &&
              lg0 === lg1 && lg0 === lg2 && lg0 === lg3 &&
              lb0 === lb1 && lb0 === lb2 && lb0 === lb3;
          } else {
            r0 = r1 = r2 = r3 = toU8(tr * shade);
            g0 = g1 = g2 = g3 = toU8(tg * shade);
            b0 = b1 = b2 = b3 = toU8(tb * shade);
            s0 = s1 = s2 = s3 = toU8(nSky);
            k0 = k1 = k2 = k3 = toU8(nBlk);
            lr0 = lr1 = lr2 = lr3 = toU8(nRn);
            lg0 = lg1 = lg2 = lg3 = toU8(nGn);
            lb0 = lb1 = lb2 = lb3 = toU8(nBn);
            flipDiag = false;
          }

          // Eligible for lossless 2D greedy merging?
          const greedyOk = canGreedy && uniform && !isTrans && !isWater && !isLeaf && !topLiquidAir && (!isLava || !topLiquidAir);
          if (greedyOk) {
            const mi = vRow + u;
            MASK_PRESENT[mi] = 1;
            MASK_K1[mi] = ((uv.idx & 0x3ff) << 18) | ((flag & 0x3f) << 12) | (id & 0xfff);
            MASK_K2[mi] = (r0 << 24) | (g0 << 16) | (b0 << 8) | s0;
            MASK_K3[mi] = (k0 << 24) | (lr0 << 16) | (lg0 << 8) | lb0;
            MASK_K4[mi] = (ovR << 16) | (ovG << 8) | ovB;
            maskCount++;
            continue;
          }

          // Emit exact 1x1 quad (water, leaves, glass, non-uniform AO/light, or legacy mockUV)
          const acc = isTrans ? TRANS_BUILDER : OPAQUE_BUILDER;
          const wx = wx0 + lx, wz = wz0 + lz;
          let wd8 = 0;
          if (isWater) {
            let depth = 1;
            for (let dy = 1; dy <= 7; dy++) {
              if (y - dy >= 0 && blocks[pIdx(lx + 1, y - dy, lz + 1)] === BLOCK.WATER) depth++;
              else break;
            }
            wd8 = toU8(depth / 8);
          }

          const c0 = fc[0], c1 = fc[1], c2 = fc[2], c3 = fc[3];
          let vy0 = y + c0[1], vy1 = y + c1[1], vy2 = y + c2[1], vy3 = y + c3[1];
          if (topLiquidAir) {
            if (c0[1] === 1) vy0 = y + fluidCornerHeight(blocks, meta, volH, id, lx + c0[0], y, lz + c0[2]);
            if (c1[1] === 1) vy1 = y + fluidCornerHeight(blocks, meta, volH, id, lx + c1[0], y, lz + c1[2]);
            if (c2[1] === 1) vy2 = y + fluidCornerHeight(blocks, meta, volH, id, lx + c2[0], y, lz + c2[2]);
            if (c3[1] === 1) vy3 = y + fluidCornerHeight(blocks, meta, volH, id, lx + c3[0], y, lz + c3[2]);
          }

          if (canGreedy) {
            const eps = 0.0001;
            const hi = 1 - eps;
            acc.pushQuadFast(
              wx + c0[0], vy0, wz + c0[2],
              wx + c1[0], vy1, wz + c1[2],
              wx + c2[0], vy2, wz + c2[2],
              wx + c3[0], vy3, wz + c3[2],
              nx, ny, nz,
              eps, eps, hi, eps, hi, hi, eps, hi,
              r0, g0, b0, r1, g1, b1, r2, g2, b2, r3, g3, b3,
              s0, k0, s1, k1, s2, k2, s3, k3,
              lr0, lg0, lb0, lr1, lg1, lb1, lr2, lg2, lb2, lr3, lg3, lb3,
              ovR, ovG, ovB,
              flag, wd8, uv.idx, flipDiag
            );
          } else {
            acc.pushQuadFast(
              wx + c0[0], vy0, wz + c0[2],
              wx + c1[0], vy1, wz + c1[2],
              wx + c2[0], vy2, wz + c2[2],
              wx + c3[0], vy3, wz + c3[2],
              nx, ny, nz,
              uv.u0, uv.v0, uv.u1, uv.v0, uv.u1, uv.v1, uv.u0, uv.v1,
              r0, g0, b0, r1, g1, b1, r2, g2, b2, r3, g3, b3,
              s0, k0, s1, k1, s2, k2, s3, k3,
              lr0, lg0, lb0, lr1, lg1, lb1, lr2, lg2, lb2, lr3, lg3, lb3,
              ovR, ovG, ovB,
              flag, wd8, -1, flipDiag
            );
          }
        }
      }

      // Run 2D greedy rectangle expansion on this slice
      if (canGreedy && maskCount > 0) {
        for (let v = 0; v < vLen; v++) {
          const vRow = v * uLen;
          for (let u = 0; u < uLen; ) {
            const mi = vRow + u;
            if (!MASK_PRESENT[mi]) { u++; continue; }
            const k1 = MASK_K1[mi], k2 = MASK_K2[mi], k3 = MASK_K3[mi], k4 = MASK_K4[mi];
            let w = 1;
            while (
              u + w < uLen &&
              MASK_PRESENT[mi + w] &&
              MASK_K1[mi + w] === k1 &&
              MASK_K2[mi + w] === k2 &&
              MASK_K3[mi + w] === k3 &&
              MASK_K4[mi + w] === k4
            ) {
              w++;
            }
            let h = 1;
            outer: while (v + h < vLen) {
              const rOff = (v + h) * uLen + u;
              for (let k = 0; k < w; k++) {
                const ri = rOff + k;
                if (
                  !MASK_PRESENT[ri] ||
                  MASK_K1[ri] !== k1 ||
                  MASK_K2[ri] !== k2 ||
                  MASK_K3[ri] !== k3 ||
                  MASK_K4[ri] !== k4
                ) {
                  break outer;
                }
              }
              h++;
            }
            for (let dv = 0; dv < h; dv++) {
              const rOff = (v + dv) * uLen + u;
              for (let du = 0; du < w; du++) MASK_PRESENT[rOff + du] = 0;
            }
            emitGreedyQuad(OPAQUE_BUILDER, f, s, u, v, w, h, wx0, wz0, k1, k2, k3, k4, isVertSlice ? 0 : y0);
            u += w;
          }
        }
      }
    }
  }

  return {
    opaque: OPAQUE_BUILDER.snapshot(),
    trans: TRANS_BUILDER.snapshot(),
  };
}

export function buildChunkMeshData(world, cx, cz, tileUV, { smoothAO = true, yStart = 0, yEnd = CHUNK_HEIGHT } = {}) {
  const volH = fillVolumeFromWorld(
    world, cx, cz,
    SCRATCH_BLOCKS, SCRATCH_META, SCRATCH_POWER, SCRATCH_LIGHT, SCRATCH_RGB, SCRATCH_BIOME_IDX,
    yStart, yEnd
  );
  if (volH === 0) {
    OPAQUE_BUILDER.reset();
    TRANS_BUILDER.reset();
    return { opaque: OPAQUE_BUILDER.snapshot(), trans: TRANS_BUILDER.snapshot() };
  }
  return meshFromVolumeArrays(
    cx, cz, volH,
    SCRATCH_BLOCKS, SCRATCH_META, SCRATCH_POWER, SCRATCH_LIGHT, SCRATCH_RGB, SCRATCH_BIOME_IDX,
    tileUV, smoothAO, yStart, Math.min(volH, yEnd)
  );
}

/**
 * Incremental 16x16x16 vertical subchunk mesher (Sodium-style <0.8ms edit response).
 */
export function buildSubchunkMeshData(world, cx, cz, subY, tileUV, { smoothAO = true } = {}) {
  const yStart = subY * SUBCHUNK_HEIGHT;
  return buildChunkMeshData(world, cx, cz, tileUV, { smoothAO, yStart, yEnd: yStart + SUBCHUNK_HEIGHT });
}

export function buildChunkMeshDataFromVolume(vol, tileUVTable, { smoothAO = true, yStart = vol.yStart || 0, yEnd = vol.volH } = {}) {
  const cell = 1 / ATLAS_GRID;
  const fallback = { u0: 0, v0: 0, u1: cell, v1: cell, idx: 0 };
  const tileUVFn = (name) => tileUVTable[name] || fallback;
  return meshFromVolumeArrays(
    vol.cx, vol.cz, vol.volH,
    vol.blocks, vol.meta, vol.power, vol.light, vol.lightRGB, vol.biomeIdx,
    tileUVFn, smoothAO, yStart, Math.min(vol.volH, yEnd)
  );
}

export function buildSubchunkMeshDataFromVolume(vol, subY, tileUVTable, { smoothAO = true } = {}) {
  const yStart = subY * SUBCHUNK_HEIGHT;
  return buildChunkMeshDataFromVolume(vol, tileUVTable, { smoothAO, yStart, yEnd: yStart + SUBCHUNK_HEIGHT });
}

/**
 * Packs compact mesher buffers into WebGPU/WebGL2-ready Float32 vertex buffers
 * plus an exact bounding sphere inside the mesh worker so main-thread upload
 * performs zero per-vertex loops.
 */
export function packAccForGPU(acc) {
  if (!acc || !acc.idx || acc.idx.length === 0) return null;
  const pos = acc.pos;
  const vCount = (pos.length / 3) | 0;
  const normF = new Float32Array(vCount * 3);
  const ovF = new Float32Array(vCount * 3);
  const colF = new Float32Array(vCount * 3);
  const lrgbF = new Float32Array(vCount * 3);
  const metaF = new Float32Array(vCount * 4);
  const tileF = new Float32Array(vCount);

  const norm = acc.norm;
  const ovTint = acc.ovTint;
  const col = acc.col;
  const lightRgb = acc.lightRgb;
  const light = acc.light;
  const waterDepth = acc.waterDepth;
  const flags = acc.flags;
  const tileIdx = acc.tileIdx;

  const inv127 = 1 / 127;
  const inv255 = 1 / 255;

  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

  for (let i = 0; i < vCount; i++) {
    const i2 = i * 2;
    const i3 = i * 3;
    const i4 = i * 4;
    const px = pos[i3];
    const py = pos[i3 + 1];
    const pz = pos[i3 + 2];
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
    if (pz < minZ) minZ = pz;
    if (pz > maxZ) maxZ = pz;

    normF[i3] = norm[i3] * inv127;
    normF[i3 + 1] = norm[i3 + 1] * inv127;
    normF[i3 + 2] = norm[i3 + 2] * inv127;
    ovF[i3] = ovTint[i3] * inv255;
    ovF[i3 + 1] = ovTint[i3 + 1] * inv255;
    ovF[i3 + 2] = ovTint[i3 + 2] * inv255;
    colF[i3] = col[i3] * inv255;
    colF[i3 + 1] = col[i3 + 1] * inv255;
    colF[i3 + 2] = col[i3 + 2] * inv255;
    lrgbF[i3] = lightRgb[i3] * inv255;
    lrgbF[i3 + 1] = lightRgb[i3 + 1] * inv255;
    lrgbF[i3 + 2] = lightRgb[i3 + 2] * inv255;
    metaF[i4] = light[i2] * inv255;
    metaF[i4 + 1] = light[i2 + 1] * inv255;
    metaF[i4 + 2] = waterDepth[i] * inv255;
    metaF[i4 + 3] = flags[i];
    tileF[i] = tileIdx[i];
  }

  const scx = (minX + maxX) * 0.5;
  const scy = (minY + maxY) * 0.5;
  const scz = (minZ + maxZ) * 0.5;
  let maxR2 = 0;
  for (let i = 0; i < vCount; i++) {
    const i3 = i * 3;
    const dx = pos[i3] - scx;
    const dy = pos[i3 + 1] - scy;
    const dz = pos[i3 + 2] - scz;
    const r2 = dx * dx + dy * dy + dz * dz;
    if (r2 > maxR2) maxR2 = r2;
  }

  return {
    gpuPacked: true,
    pos,
    normF,
    uv: acc.uv,
    ovF,
    colF,
    lrgbF,
    metaF,
    tileF,
    idx: acc.idx,
    sphere: [scx, scy, scz, Math.sqrt(maxR2)],
  };
}
