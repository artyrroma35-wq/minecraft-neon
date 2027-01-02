import * as THREE from 'three';
import { ATLAS_GRID as CONST_ATLAS_GRID, BLOCK, ITEM, SPAWN_EGG_SPECS } from './constants.js';
import { BLOCK_DEFS, ITEM_DEFS, isBlock } from './blocks.js';

const TILE_SIZE = 16;
const ATLAS_GRID = CONST_ATLAS_GRID; // 32x32 = 1024 tile slots
const ATLAS_PX = TILE_SIZE * ATLAS_GRID; // 512x512

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function clamp255(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Tileable 2D integer hash (wraps seamlessly on period `p`)
function hash2(x, y, seed, p = 16) {
  const wx = ((x % p) + p) % p;
  const wy = ((y % p) + p) % p;
  let h = (wx * 374761393 + wy * 668265263 + (seed | 0) * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Smooth tileable value noise (period in tile pixels)
function valueNoiseTile(x, y, seed, freq = 4) {
  const period = Math.max(1, Math.round(freq));
  const fx = (x / TILE_SIZE) * period;
  const fy = (y / TILE_SIZE) * period;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const tx = fx - ix;
  const ty = fy - iy;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const v00 = hash2(ix, iy, seed, period);
  const v10 = hash2(ix + 1, iy, seed, period);
  const v01 = hash2(ix, iy + 1, seed, period);
  const v11 = hash2(ix + 1, iy + 1, seed, period);
  const a = v00 + (v10 - v00) * sx;
  const b = v01 + (v11 - v01) * sx;
  return a + (b - a) * sy;
}

function fbmTile(x, y, seed, baseFreq = 4) {
  return (
    valueNoiseTile(x, y, seed, baseFreq) * 0.58 +
    valueNoiseTile(x, y, seed + 31, baseFreq * 2) * 0.30 +
    hash2(x, y, seed + 73, 16) * 0.12
  );
}

// Direct pixel writer across Albedo, Height, Roughness, Emissive, SSS/Metal, Micro-AO buffers
class TileSurface {
  constructor(albedo, height, rough, emissive, special, ao) {
    this.albedo = albedo;   // Uint8ClampedArray (ATLAS_PX^2 * 4)
    this.height = height;   // Float32Array (ATLAS_PX^2)
    this.rough = rough;     // Uint8ClampedArray (ATLAS_PX^2)
    this.emissive = emissive; // Uint8ClampedArray (ATLAS_PX^2)
    this.special = special; // Uint8ClampedArray (ATLAS_PX^2) - B channel: >180 foliage SSS, 80..170 metalness
    this.ao = ao;           // Uint8ClampedArray (ATLAS_PX^2)
    this.ox = 0;
    this.oy = 0;
  }

  begin(ox, oy, defaultHeight = 0.5, defaultRough = 210, defaultSpecial = 0) {
    this.ox = ox;
    this.oy = oy;
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const i = (oy + y) * ATLAS_PX + (ox + x);
        const i4 = i * 4;
        this.albedo[i4] = 0;
        this.albedo[i4 + 1] = 0;
        this.albedo[i4 + 2] = 0;
        this.albedo[i4 + 3] = 0;
        this.height[i] = defaultHeight;
        this.rough[i] = defaultRough;
        this.emissive[i] = 0;
        this.special[i] = defaultSpecial;
        this.ao[i] = 255;
      }
    }
  }

  px(x, y, r, g, b, a = 255, h = null, rough = null, em = null, spec = null, ao = null) {
    if (x < 0 || x >= 16 || y < 0 || y >= 16) return;
    const i = (this.oy + y) * ATLAS_PX + (this.ox + x);
    const i4 = i * 4;
    this.albedo[i4] = clamp255(r);
    this.albedo[i4 + 1] = clamp255(g);
    this.albedo[i4 + 2] = clamp255(b);
    this.albedo[i4 + 3] = clamp255(a);
    if (h !== null) this.height[i] = clamp(h, 0, 1);
    if (rough !== null) this.rough[i] = clamp255(rough);
    if (em !== null) this.emissive[i] = clamp255(em);
    if (spec !== null) this.special[i] = clamp255(spec);
    if (ao !== null) this.ao[i] = clamp255(ao);
  }

  blend(x, y, r, g, b, factor, h = null, aoMult = null) {
    if (x < 0 || x >= 16 || y < 0 || y >= 16) return;
    const i = (this.oy + y) * ATLAS_PX + (this.ox + x);
    const i4 = i * 4;
    this.albedo[i4] = clamp255(this.albedo[i4] * (1 - factor) + r * factor);
    this.albedo[i4 + 1] = clamp255(this.albedo[i4 + 1] * (1 - factor) + g * factor);
    this.albedo[i4 + 2] = clamp255(this.albedo[i4 + 2] * (1 - factor) + b * factor);
    if (h !== null) this.height[i] = clamp(h, 0, 1);
    if (aoMult !== null) this.ao[i] = clamp255(this.ao[i] * aoMult);
  }

  rect(x, y, w, h, r, g, b, a = 255, elev = null, rough = null, em = null, spec = null, ao = null) {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        this.px(x + dx, y + dy, r, g, b, a, elev, rough, em, spec, ao);
      }
    }
  }

  getA(x, y) {
    if (x < 0 || x >= 16 || y < 0 || y >= 16) return 0;
    return this.albedo[((this.oy + y) * ATLAS_PX + (this.ox + x)) * 4 + 3];
  }

  getH(x, y) {
    const wx = ((x % 16) + 16) % 16;
    const wy = ((y % 16) + 16) % 16;
    return this.height[(this.oy + wy) * ATLAS_PX + (this.ox + wx)];
  }
}

function quantizeStep(v, steps = 5) {
  return Math.round(v * steps) / steps;
}

// ---------- SHARED HIGH-CRAFT PROCEDURAL TILE HELPERS ----------

function drawStoneBase(s, seed, palette = null, rough = 216) {
  // Clean seamless Minecraft stone (pure integer-period tileable noise, gentle height so normal map never draws horizontal brick slots!)
  const pal = palette || [
    [118, 119, 121],
    [125, 126, 128],
    [131, 132, 134],
    [137, 138, 140],
    [144, 145, 147],
  ];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const macro = valueNoiseTile(x, y, seed, 2) * 0.44;
      const mid = valueNoiseTile(x, y, seed + 17, 4) * 0.34;
      const grain = hash2(x, y, seed + 53, 16) * 0.22;
      const n = clamp(macro + mid + grain, 0, 1);
      const idx = Math.min(pal.length - 1, Math.floor(n * pal.length));
      const c = pal[idx];
      // Subtle height variation prevents artificial horizontal normal-map grooves on flat cliff walls
      const h = 0.46 + n * 0.08;
      const ao = idx === 0 ? 242 : 255;
      s.px(x, y, c[0], c[1], c[2], 255, h, rough - (idx === 4 ? 6 : 0), 0, 0, ao);
    }
  }
}

function drawDirtBase(s, seed) {
  // Warm, smooth Jappa dirt (gentle contrast matching Forest_Vibrant_Visuals.png)
  const earth = [
    [116, 82, 54],
    [126, 91, 61],
    [136, 99, 68],
    [146, 108, 76],
    [154, 116, 83],
  ];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const n = fbmTile(x, y, seed, 5);
      const idx = Math.min(4, Math.floor(n * 5));
      const c = earth[idx];
      const h = 0.36 + n * 0.32;
      const ao = idx === 0 ? 236 : 255;
      s.px(x, y, c[0], c[1], c[2], 255, h, 238, 0, 0, ao);
    }
  }
  const pebbles = [
    [2, 3, 1], [11, 2, 0], [6, 7, 1], [13, 9, 0], [3, 12, 1], [9, 14, 0], [1, 8, 0],
  ];
  const rng = seededRand(seed + 41);
  for (const [bx, by, light] of pebbles) {
    const ox = (bx + Math.floor(rng() * 2)) % 16;
    const oy = (by + Math.floor(rng() * 2)) % 16;
    if (light) {
      s.px(ox, oy, 148, 138, 128, 255, 0.76, 224, 0, 0, 255);
      if (ox + 1 < 16 && rng() > 0.45) s.px(ox + 1, oy, 132, 122, 112, 255, 0.68, 228, 0, 0, 248);
    } else {
      s.px(ox, oy, 104, 72, 46, 255, 0.30, 242, 0, 0, 226);
    }
  }
  for (let i = 0; i < 6; i++) {
    const x = Math.floor(rng() * 16);
    const y = Math.floor(rng() * 16);
    s.blend(x, y, 168, 128, 92, 0.38, 0.64);
  }
}

function drawCobblestone(s, seed) {
  // Tight Jappa-style cobblestone masonry with softer mortar & natural rock hues
  const stones = [
    [2, 2, 0], [8, 2, 1], [13, 3, -1],
    [1, 7, 1], [6, 7, -1], [12, 8, 0],
    [3, 12, 0], [9, 13, 1], [14, 13, -1],
    [5, 3, -1], [10, 5, 0], [1, 14, 1],
  ];
  const stoneHue = (id) => id === 1 ? 10 : id === -1 ? -8 : 0;
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      let d1 = 999, d2 = 999, best = stones[0];
      for (const st of stones) {
        let dx = Math.abs(x - st[0]); if (dx > 8) dx = 16 - dx;
        let dy = Math.abs(y - st[1]); if (dy > 8) dy = 16 - dy;
        const d = Math.hypot(dx * 0.90, dy * 1.12);
        if (d < d1) { d2 = d1; d1 = d; best = st; }
        else if (d < d2) d2 = d;
      }
      const edge = d2 - d1;
      const micro = (hash2(x, y, seed, 16) - 0.5) * 12;
      const tint = stoneHue(best[2]);
      if (edge < 0.42) {
        // Softer realistic gray mortar (never thick black grid lines!)
        const g = 88 + micro * 0.5;
        s.px(x, y, g, g + 1, g + 2, 255, 0.22, 244, 0, 0, 186);
      } else {
        let dx = x - best[0]; if (dx > 8) dx -= 16; if (dx < -8) dx += 16;
        let dy = y - best[1]; if (dy > 8) dy -= 16; if (dy < -8) dy += 16;
        const slope = (-dx * 0.12 - dy * 0.20);
        const rim = edge < 0.95 ? -8 : 0;
        const bevel = clamp(slope * 22 + rim + (edge > 1.7 ? 12 : 4), -20, 24);
        const base = 132 + tint + bevel + micro;
        const h = clamp(0.46 + (edge - 0.42) * 0.22 - dy * 0.03, 0.30, 0.94);
        const ao = edge < 0.85 ? 222 : 255;
        s.px(x, y, base, base, base + 2, 255, h, 218, 0, 0, ao);
      }
    }
  }
}

function drawPlanks(s, baseRGB, lightRGB, darkRGB, seed) {
  // Warm, cohesive Jappa planks (soft subtle grooves, gentle wood grain — never zebra stripes!)
  const seams = [8, 3, 12, 5];
  const rowShift = [0, 4, -4, 3];
  for (let y = 0; y < 16; y++) {
    const row = y >> 2;
    const ry = y & 3;
    const seamX = seams[row];
    const tone = rowShift[row];
    for (let x = 0; x < 16; x++) {
      const grain = (valueNoiseTile(x * 0.45, y * 1.9 + row * 3, seed, 4) - 0.5) * 14;
      const micro = (hash2(x, y, seed + 11, 16) - 0.5) * 6;
      const isHSeam = ry === 3;
      const isTopBevel = ry === 0;
      const isVSeam = x === seamX;

      if (isHSeam || isVSeam) {
        // Blend seam halfway toward base color so planks stay cozy and natural
        const r = darkRGB[0] * 0.62 + baseRGB[0] * 0.38;
        const g = darkRGB[1] * 0.62 + baseRGB[1] * 0.38;
        const b = darkRGB[2] * 0.62 + baseRGB[2] * 0.38;
        s.px(x, y, r + micro * 0.3, g + micro * 0.3, b + micro * 0.3, 255, 0.32, 232, 0, 0, 198);
      } else if (isTopBevel) {
        const r = lightRGB[0] * 0.55 + baseRGB[0] * 0.45 + tone * 0.5 + grain * 0.4;
        const g = lightRGB[1] * 0.55 + baseRGB[1] * 0.45 + tone * 0.5 + grain * 0.4;
        const b = lightRGB[2] * 0.55 + baseRGB[2] * 0.45 + tone * 0.5 + grain * 0.4;
        s.px(x, y, r, g, b, 255, 0.72, 196, 0, 0, 255);
      } else {
        const lowerShade = ry === 2 ? -6 : 2;
        const d = tone + lowerShade + grain + micro;
        const nearSeam = Math.abs(x - seamX) === 1 ? -4 : 0;
        s.px(x, y, baseRGB[0] + d + nearSeam, baseRGB[1] + d + nearSeam, baseRGB[2] + d + nearSeam, 255, 0.60 + grain * 0.004, 208, 0, 0, ry === 2 ? 242 : 254);
      }
    }
  }
}

function drawLogSide(s, ridgeRGB, midRGB, grooveRGB, seed, darkBark = false) {
  // Subtle natural vertical bark plates (never harsh dark bars)
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const warp = Math.sin(y * 0.35 + x * 0.4) * 0.35;
      const ridgeNoise = valueNoiseTile(x * 1.6 + warp, y * 0.52, seed, 6);
      const colWave = Math.sin(((x + (ridgeNoise - 0.5) * 1.1) / 16) * Math.PI * 2 * (darkBark ? 5 : 4));
      const fine = (hash2(x, y, seed + 29, 16) - 0.5) * 8;
      const bark = colWave * 0.5 + 0.5;
      const groove = bark < 0.19 && ridgeNoise < 0.46;
      const highlight = bark > 0.78 && ridgeNoise > 0.45;
      if (groove) {
        s.px(x, y, grooveRGB[0] + fine * 0.4, grooveRGB[1] + fine * 0.4, grooveRGB[2] + fine * 0.4, 255, 0.28, 242, 0, 0, 198);
      } else if (highlight) {
        s.px(x, y, ridgeRGB[0] + fine * 0.5, ridgeRGB[1] + fine * 0.5, ridgeRGB[2] + fine * 0.5, 255, 0.84, 214, 0, 0, 255);
      } else {
        const mix = clamp((bark - 0.19) / 0.59, 0, 1);
        const r = midRGB[0] + (ridgeRGB[0] - midRGB[0]) * mix * 0.35 + fine;
        const g = midRGB[1] + (ridgeRGB[1] - midRGB[1]) * mix * 0.35 + fine;
        const b = midRGB[2] + (ridgeRGB[2] - midRGB[2]) * mix * 0.35 + fine;
        s.px(x, y, r, g, b, 255, 0.52 + mix * 0.24, 228, 0, 0, 232 + Math.round(mix * 22));
      }
    }
  }
}

function drawLogTop(s, barkRGB, heartRGB, ringRGB, seed) {
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const dx = Math.abs(x - 7.5);
      const dy = Math.abs(y - 7.5);
      const cheb = Math.max(dx, dy);
      const rad = Math.hypot(dx, dy);
      const noise = (hash2(x, y, seed, 16) - 0.5) * 14;
      if (cheb >= 6.4) {
        // Rough outer bark rim
        const dark = ((x + y) % 3 === 0) ? -14 : 6;
        s.px(x, y, barkRGB[0] + dark + noise * 0.6, barkRGB[1] + dark + noise * 0.6, barkRGB[2] + dark + noise * 0.6, 255, 0.82, 236, 0, 0, 230);
      } else if (cheb >= 5.3) {
        // Inner cambium ring
        s.px(x, y, ringRGB[0] - 10 + noise * 0.5, ringRGB[1] - 10 + noise * 0.5, ringRGB[2] - 10 + noise * 0.5, 255, 0.42, 218, 0, 0, 200);
      } else {
        // Concentric growth rings with warm sunlit center
        const ringBand = Math.sin(rad * 2.25) > 0.25 ? -18 : 6;
        const centerGlow = rad < 1.8 ? 14 : 0;
        const r = heartRGB[0] + ringBand + centerGlow + noise * 0.4;
        const g = heartRGB[1] + ringBand + centerGlow + noise * 0.4;
        const b = heartRGB[2] + ringBand + centerGlow + noise * 0.4;
        s.px(x, y, r, g, b, 255, ringBand < 0 ? 0.48 : 0.68, 208, 0, 0, ringBand < 0 ? 224 : 255);
      }
    }
  }
}

function drawLeavesClustered(s, seed, style = 'oak') {
  // Lush dense canopy matching Forest_Vibrant_Visuals.png (only ~10% airy peek holes!)
  s.begin(0 + s.ox, 0 + s.oy, 0.45, 204, 235);
  const rng = seededRand(seed);
  // Rich shaded foliage base filling the tile so crowns never look lacy or hollow
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const n = valueNoiseTile(x, y, seed + 13, 6);
      const holeThresh = style === 'birch' ? 0.14 : style === 'spruce' ? 0.10 : 0.08;
      if (n < holeThresh && hash2(x, y, seed + 91, 16) > 0.22) {
        s.px(x, y, 0, 0, 0, 0, 0.15, 200, 0, 240, 255);
        continue;
      }
      // Deep canopy interior shadow layer
      const base = 132 + n * 48;
      s.px(x, y, base, base, base, 255, 0.38 + n * 0.22, 206, 0, 235, 198 + Math.round(n * 30));
    }
  }
  // Crisp overlapping leaf clusters on top
  const clusters = style === 'birch'
    ? [[1, 1], [6, 0], [11, 2], [3, 5], [9, 5], [14, 7], [1, 10], [6, 10], [12, 11], [4, 14], [10, 14]]
    : style === 'spruce'
      ? [[1, 1], [6, 2], [12, 1], [3, 5], [9, 6], [14, 5], [1, 9], [7, 10], [12, 10], [4, 14], [10, 14]]
      : [[1, 1], [6, 0], [11, 2], [0, 6], [5, 5], [10, 6], [14, 8], [2, 11], [7, 10], [12, 12], [6, 14]];
  const leafStamp = style === 'spruce'
    ? [[0, 0], [1, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2]]
    : [[0, 0], [1, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2]];

  for (const [cx, cy] of clusters) {
    const shadeBase = 178 + Math.floor(rng() * 34);
    for (const [dx, dy] of leafStamp) {
      const px = (cx + dx + 16) % 16;
      const py = (cy + dy + 16) % 16;
      if (s.getA(px, py) === 0) continue;
      const isTopLeft = dx <= 0 && dy <= 0;
      const isTip = dy === 0;
      const isBottom = dy >= 2;
      const lum = shadeBase + (isTopLeft ? 44 : isTip ? 24 : isBottom ? -32 : 4) + (rng() - 0.5) * 16;
      const h = isTopLeft ? 0.92 : isTip ? 0.78 : isBottom ? 0.36 : 0.64;
      const ao = isBottom ? 186 : isTip ? 255 : 230;
      s.px(px, py, lum, lum, lum, 255, h, 192, 0, 238, ao);
    }
  }
}

function drawOre(s, oreType, seed) {
  drawStoneBase(s, seed);
  // Natural asymmetric diagonal Minecraft ore clusters (no repetitive horizontal rows!)
  const specs = {
    coal: {
      c: [34, 34, 38], hi: [72, 74, 80], lo: [18, 18, 22], rough: 218, em: 0, spec: 0,
      blobs: [
        [[2, 1], [3, 1], [3, 2], [4, 2], [5, 2], [4, 3]],
        [[11, 3], [12, 3], [11, 4], [12, 4], [13, 4]],
        [[2, 7], [3, 7], [2, 8], [3, 8], [4, 8], [3, 9]],
        [[7, 10], [8, 10], [9, 10], [8, 11], [9, 11], [10, 12], [11, 12]],
      ],
    },
    iron: {
      c: [212, 174, 142], hi: [242, 212, 184], lo: [148, 108, 80], rough: 148, em: 0, spec: 112,
      blobs: [
        [[3, 2], [4, 2], [4, 3], [5, 3]],
        [[10, 3], [11, 3], [12, 3], [11, 4]],
        [[2, 8], [3, 8], [3, 9], [4, 9], [5, 9]],
        [[8, 6], [9, 6], [8, 7], [9, 7]],
        [[10, 11], [11, 11], [12, 12], [11, 12]],
        [[4, 13], [5, 13], [6, 13]],
      ],
    },
    gold: {
      c: [244, 200, 48], hi: [255, 244, 152], lo: [182, 126, 20], rough: 86, em: 24, spec: 170,
      blobs: [
        [[2, 2], [3, 2], [3, 3], [4, 3]],
        [[10, 2], [11, 2], [11, 3], [12, 3], [12, 4]],
        [[5, 7], [6, 7], [6, 8], [7, 8], [6, 9]],
        [[10, 10], [11, 10], [12, 11], [11, 11]],
        [[2, 12], [3, 12], [3, 13], [4, 13]],
      ],
    },
    diamond: {
      c: [68, 224, 226], hi: [204, 255, 255], lo: [28, 148, 166], rough: 40, em: 48, spec: 174,
      blobs: [
        [[2, 2], [3, 2], [3, 3]],
        [[10, 2], [11, 2], [12, 3], [11, 3]],
        [[5, 7], [6, 7], [6, 8], [7, 8]],
        [[11, 10], [12, 10], [12, 11], [11, 12]],
        [[3, 11], [4, 11], [4, 12], [3, 12]],
      ],
    },
    redstone: {
      c: [218, 32, 28], hi: [255, 124, 96], lo: [130, 14, 12], rough: 112, em: 144, spec: 92,
      blobs: [
        [[2, 2], [3, 2], [3, 3]],
        [[9, 2], [10, 2], [10, 3], [11, 3]],
        [[5, 6], [6, 6], [6, 7], [7, 7]],
        [[12, 8], [13, 8], [12, 9], [13, 9]],
        [[2, 11], [3, 11], [3, 12], [4, 12]],
        [[8, 12], [9, 12], [10, 12], [9, 13]],
      ],
    },
    emerald: {
      c: [34, 214, 92], hi: [178, 255, 200], lo: [14, 122, 52], rough: 40, em: 44, spec: 168,
      blobs: [
        [[3, 2], [4, 2], [3, 3], [4, 3], [4, 4]],
        [[11, 3], [12, 3], [11, 4], [12, 4]],
        [[6, 7], [7, 7], [7, 8], [8, 8], [7, 9]],
        [[11, 11], [12, 11], [12, 12]],
        [[2, 11], [3, 11], [3, 12]],
      ],
    },
  };
  const sp = specs[oreType];
  for (const blob of sp.blobs) {
    for (const [x, y] of blob) {
      if (y + 1 < 16) s.blend(x, y + 1, 78, 79, 82, 0.35, 0.42, 0.88);
    }
    blob.forEach(([x, y], idx) => {
      const isHi = idx === 0;
      const isLo = idx === blob.length - 1;
      const col = isHi ? sp.hi : isLo ? sp.lo : sp.c;
      const h = oreType === 'coal' ? (isHi ? 0.50 : 0.40) : (isHi ? 0.72 : isLo ? 0.54 : 0.64);
      s.px(x, y, col[0], col[1], col[2], 255, h, isHi ? Math.max(20, sp.rough - 24) : sp.rough, isHi ? Math.min(255, sp.em + 20) : sp.em, sp.spec, isLo ? 228 : 255);
    });
  }
}

function drawMetalBlock(s, hi, mid, lo, rim, seed, isGem = false) {
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const distEdge = Math.min(x, y, 15 - x, 15 - y);
      const n = (hash2(x, y, seed, 16) - 0.5) * 10;
      const diag = (x + y < 13) ? 1 : (x + y > 18 ? -1 : 0);
      if (distEdge === 0) {
        const isTopLeft = x === 0 || y === 0;
        const c = isTopLeft ? hi : rim;
        s.px(x, y, c[0] + n * 0.4, c[1] + n * 0.4, c[2] + n * 0.4, 255, isTopLeft ? 0.94 : 0.34, isGem ? 28 : 68, isGem ? 18 : 0, isGem ? 175 : 185, isTopLeft ? 255 : 202);
      } else if (distEdge === 1) {
        const isTopLeft = x === 1 || y === 1;
        const c = isTopLeft ? mid : lo;
        s.px(x, y, c[0] + n * 0.4, c[1] + n * 0.4, c[2] + n * 0.4, 255, isTopLeft ? 0.78 : 0.52, isGem ? 34 : 74, isGem ? 12 : 0, isGem ? 170 : 180, 240);
      } else {
        // Soft subtle sheen on inner plate (authentic 1.14+ diamond/gold/iron block look)
        const sheen = isGem
          ? ((x >= 3 && x <= 5 && y >= 3 && y <= 5) || (x === 2 && y === 6) || (x === 12 && y === 12))
          : (x + y >= 6 && x + y <= 8);
        const c = sheen ? hi : diag > 0 ? mid : (diag < 0 ? lo : mid);
        const boost = sheen ? 14 : 0;
        s.px(x, y, c[0] + boost + n, c[1] + boost + n, c[2] + boost + n, 255, sheen ? 0.90 : 0.72 + diag * 0.06, isGem ? (sheen ? 16 : 38) : (sheen ? 42 : 78), isGem && sheen ? 28 : 0, isGem ? 172 : 185, 255);
      }
    }
  }
}

function drawTile(s, ox, oy, name) {
  s.begin(ox, oy, 0.5, 212, 0);
  switch (name) {
    case 'bedrock': {
      // Bold high-contrast fractured dark rock
      const pal = [[34, 34, 38], [52, 52, 58], [72, 73, 78], [98, 99, 106], [126, 128, 134]];
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const n = clamp(valueNoiseTile(x, y, 11, 5) * 0.6 + hash2(x, y, 12, 16) * 0.4, 0, 1);
          const idx = Math.min(4, Math.floor(n * 5));
          const c = pal[idx];
          s.px(x, y, c[0], c[1], c[2], 255, 0.15 + n * 0.75, 232, 0, 0, idx === 0 ? 185 : 255);
        }
      }
      break;
    }
    case 'stone':
      drawStoneBase(s, 12);
      break;
    case 'cobblestone':
      drawCobblestone(s, 13);
      break;
    case 'dirt':
      drawDirtBase(s, 14);
      break;
    case 'grass_top': {
      // Smooth lush 5-tone grass texture (no patchy camo, clean like Plains_Vibrant_Visuals.png!)
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const tuft = valueNoiseTile(x * 1.15, y * 1.15, 15, 6);
          const blade = valueNoiseTile(x * 1.5, y * 1.0, 151, 8);
          const grain = hash2(x, y, 159, 16);
          const v = clamp(tuft * 0.44 + blade * 0.34 + grain * 0.22, 0, 1);
          const q = quantizeStep(v, 5);
          const lum = 188 + q * 48;
          s.px(x, y, lum, lum, lum, 255, 0.40 + q * 0.44, 224, 0, 220, 212 + Math.round(q * 43));
        }
      }
      const rng = seededRand(152);
      for (let i = 0; i < 10; i++) {
        const x = Math.floor(rng() * 16);
        const y = Math.floor(rng() * 16);
        if (i < 6) s.px(x, y, 240, 244, 238, 255, 0.86, 214, 0, 228, 255);
        else s.px(x, y, 174, 178, 172, 255, 0.34, 234, 0, 210, 204);
      }
      break;
    }
    case 'grass_side': {
      drawDirtBase(s, 14);
      const overhang = [2, 3, 2, 2, 3, 4, 3, 2, 2, 3, 4, 3, 2, 2, 3, 2];
      for (let x = 0; x < 16; x++) {
        const len = overhang[x];
        if (len < 16) s.blend(x, len, 66, 44, 28, 0.48, 0.26, 0.80);
      }
      break;
    }
    case 'grass_side_overlay': {
      s.begin(ox, oy, 0.72, 214, 225);
      const overhang = [2, 3, 2, 2, 3, 4, 3, 2, 2, 3, 4, 3, 2, 2, 3, 2];
      for (let x = 0; x < 16; x++) {
        const len = overhang[x];
        for (let y = 0; y < len; y++) {
          const grain = (hash2(x, y, 166, 16) - 0.5) * 20;
          const isTop = y === 0;
          const isTip = y === len - 1;
          const lum = (isTop ? 236 : isTip ? 186 : 212) + grain;
          const h = isTop ? 0.90 : isTip ? 0.68 : 0.80;
          s.px(x, y, lum, lum, lum, 255, h, 214, 0, 225, isTip ? 214 : 255);
        }
      }
      break;
    }
    case 'sand': {
      // Natural warm golden-beige sand (calibrated so sunlit desert never clips/blooms to white)
      const pal = [[198, 182, 132], [205, 190, 140], [211, 197, 148], [217, 204, 156], [223, 211, 165]];
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const macro = valueNoiseTile(x, y, 17, 2) * 0.42;
          const mid = valueNoiseTile(x, y, 173, 4) * 0.32;
          const grain = hash2(x, y, 171, 16) * 0.26;
          const n = clamp(macro + mid + grain, 0, 1);
          const idx = Math.min(4, Math.floor(n * 5));
          const c = pal[idx];
          s.px(x, y, c[0], c[1], c[2], 255, 0.47 + n * 0.06, 236, 0, 0, 248 + Math.round(idx * 1.5));
        }
      }
      break;
    }
    case 'sandstone_top': {
      // Clean carved sandstone cap with soft recessed border & warm bands
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const edge = Math.min(x, y, 15 - x, 15 - y);
          const n = fbmTile(x, y, 18, 5);
          const base = 198 + (n - 0.5) * 22 + (edge === 0 ? -16 : edge === 1 ? 8 : 0);
          s.px(x, y, base + 14, base - 2, base - 56, 255, edge === 0 ? 0.38 : 0.62 + (n - 0.5) * 0.2, 228, 0, 0, edge === 0 ? 210 : 255);
        }
      }
      break;
    }
    case 'sandstone_side': {
      // Warm desert sandstone (integer-period seamless, calibrated against sunlight blowout)
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const n = valueNoiseTile(x, y, 19, 4) * 0.55 + hash2(x, y, 191, 16) * 0.45;
          const band = y === 3 ? -8 : y === 2 ? 4 : y === 12 ? -6 : (y < 2 ? 4 : y > 13 ? -4 : 0);
          const base = 202 + band + (n - 0.5) * 12;
          const h = y === 3 || y === 12 ? 0.46 : y === 2 ? 0.54 : 0.50 + (n - 0.5) * 0.04;
          const ao = y === 3 ? 236 : 254;
          s.px(x, y, base + 8, base - 1, base - 44, 255, h, 232, 0, 0, ao);
        }
      }
      break;
    }
    case 'gravel': {
      // Dense rounded pebbles in warm grey, cool grey, beige, slate
      const stones = [
        [2, 2, [154, 148, 142]], [7, 1, [112, 108, 106]], [12, 2, [168, 160, 152]],
        [4, 6, [132, 130, 134]], [10, 6, [104, 96, 92]], [14, 7, [158, 150, 144]],
        [1, 11, [118, 114, 112]], [6, 11, [172, 164, 156]], [12, 11, [126, 122, 124]],
        [3, 14, [144, 136, 130]], [9, 14, [108, 106, 110]], [14, 14, [148, 142, 138]],
      ];
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          let d1 = 999, d2 = 999, best = stones[0];
          for (const st of stones) {
            let dx = Math.abs(x - st[0]); if (dx > 8) dx = 16 - dx;
            let dy = Math.abs(y - st[1]); if (dy > 8) dy = 16 - dy;
            const d = Math.hypot(dx, dy);
            if (d < d1) { d2 = d1; d1 = d; best = st; }
            else if (d < d2) d2 = d;
          }
          const edge = d2 - d1;
          const m = (hash2(x, y, 20, 16) - 0.5) * 16;
          if (edge < 0.48) {
            s.px(x, y, 76 + m * 0.4, 72 + m * 0.4, 70 + m * 0.4, 255, 0.16, 245, 0, 0, 166);
          } else {
            let dy = y - best[1]; if (dy > 8) dy -= 16; if (dy < -8) dy += 16;
            const b = clamp(-dy * 10 + 6, -16, 18);
            const c = best[2];
            s.px(x, y, c[0] + b + m, c[1] + b + m, c[2] + b + m, 255, clamp(0.45 + edge * 0.25 - dy * 0.04, 0.25, 0.94), 228, 0, 0, edge < 0.85 ? 216 : 255);
          }
        }
      }
      break;
    }
    case 'water': {
      // Soft shimmering caustics tile (further animated in WebGL2 water shader!)
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const w1 = Math.sin((x + y * 0.55) * Math.PI * 2 / 8) * 0.5 + 0.5;
          const w2 = Math.cos((x * 0.6 - y) * Math.PI * 2 / 10) * 0.5 + 0.5;
          const c = w1 * 0.55 + w2 * 0.45;
          const bright = c > 0.72 ? 26 : c < 0.28 ? -16 : 0;
          s.px(x, y, 188 + bright + c * 32, 224 + bright + c * 22, 252, 198, 0.35 + c * 0.42, 14, 0, 0, 255);
        }
      }
      break;
    }
    case 'lava': {
      // Rich high-contrast molten magma rivers with dark cooled basalt crusts
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const flow = fbmTile(x, y, 22, 5);
          if (flow > 0.74) {
            s.px(x, y, 255, 226, 78, 255, 0.86, 90, 255, 0, 255);
          } else if (flow > 0.54) {
            s.px(x, y, 242, 118, 20, 255, 0.68, 120, 220, 0, 255);
          } else if (flow > 0.36) {
            s.px(x, y, 194, 48, 16, 255, 0.46, 170, 140, 0, 255);
          } else {
            s.px(x, y, 88, 20, 14, 255, 0.22, 228, 42, 0, 220);
          }
        }
      }
      break;
    }
    case 'oak_log_side':
      drawLogSide(s, [134, 106, 66], [106, 82, 48], [62, 46, 26], 23);
      break;
    case 'oak_log_top':
      drawLogTop(s, [98, 76, 44], [182, 150, 98], [136, 106, 66], 24);
      break;
    case 'oak_planks':
      drawPlanks(s, [170, 136, 84], [198, 164, 108], [108, 80, 44], 25);
      break;
    case 'oak_leaves':
      drawLeavesClustered(s, 26, 'oak');
      break;
    case 'birch_log_side': {
      // Elegant creamy birch bark with thin realistic horizontal lenticels (like 1.21.5_fallen-tree.png!)
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const grain = (valueNoiseTile(x * 0.6, y * 1.6, 27, 5) - 0.5) * 14;
          const base = 228 + grain;
          s.px(x, y, base, base - 2, base - 6, 255, 0.72 + grain * 0.004, 212, 0, 0, 252);
        }
      }
      const marks = [
        [2, 1, 4, 1], [11, 3, 3, 1], [4, 6, 3, 1], [0, 8, 2, 1],
        [9, 9, 4, 1], [3, 11, 2, 1], [11, 13, 3, 1], [6, 14, 4, 1],
        [1, 4, 2, 1], [13, 6, 2, 1],
      ];
      for (const [mx, my, mw, mh] of marks) {
        for (let dx = -1; dx <= mw; dx++) {
          const hx = (mx + dx + 16) % 16;
          if (my > 0) s.blend(hx, my - 1, 186, 182, 174, 0.34, 0.60);
        }
        for (let dy = 0; dy < mh; dy++) {
          for (let dx = 0; dx < mw; dx++) {
            const px = (mx + dx) % 16;
            const py = (my + dy) % 16;
            const dark = dx === 0 || dx === mw - 1 ? 82 : 52;
            s.px(px, py, dark, dark - 2, dark - 4, 255, 0.28, 240, 0, 0, 192);
          }
        }
      }
      break;
    }
    case 'birch_log_top':
      drawLogTop(s, [218, 214, 206], [198, 176, 132], [148, 128, 88], 29);
      break;
    case 'birch_planks':
      drawPlanks(s, [198, 180, 132], [222, 206, 158], [136, 118, 82], 30);
      break;
    case 'birch_leaves':
      drawLeavesClustered(s, 31, 'birch');
      break;
    case 'spruce_log_side':
      drawLogSide(s, [82, 58, 36], [58, 40, 24], [34, 22, 12], 32, true);
      break;
    case 'spruce_log_top':
      drawLogTop(s, [56, 38, 22], [134, 102, 66], [90, 64, 38], 33);
      break;
    case 'spruce_planks':
      drawPlanks(s, [118, 86, 52], [144, 108, 68], [66, 46, 26], 34);
      break;
    case 'spruce_leaves':
      drawLeavesClustered(s, 35, 'spruce');
      break;
    case 'glass': {
      // Crystal clear modern Jappa glass with beveled frame & sharp specular streaks
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const edge = x === 0 || y === 0 || x === 15 || y === 15;
          if (edge) {
            const hi = x === 0 || y === 0;
            s.px(x, y, hi ? 232 : 178, hi ? 248 : 212, hi ? 255 : 228, 232, hi ? 0.9 : 0.65, 22, 0, 0, 255);
          } else {
            s.px(x, y, 220, 244, 255, 42, 0.5, 10, 0, 0, 255);
          }
        }
      }
      // Subtle diagonal glint lines (modern 1.14+ glass, clean middle!)
      for (const [gx, gy] of [[2, 4], [3, 3], [4, 2], [2, 3], [11, 13], [12, 12], [13, 11]]) {
        s.px(gx, gy, 255, 255, 255, 198, 0.85, 8, 0, 0, 255);
      }
      break;
    }
    case 'bricks': {
      // Staggered terracotta bricks with warm hue variation, top bevel, sandy mortar
      const brickPal = [
        [156, 78, 56], [144, 68, 50], [164, 88, 62], [138, 62, 46],
      ];
      for (let y = 0; y < 16; y++) {
        const row = y >> 2;
        const ry = y & 3;
        const off = (row % 2) * 4;
        for (let x = 0; x < 16; x++) {
          const mx = (x + off) & 7;
          const m = (hash2(x, y, 36, 16) - 0.5) * 14;
          if (ry === 3 || mx === 7) {
            // Textured sandy mortar
            s.px(x, y, 186 + m * 0.6, 178 + m * 0.6, 168 + m * 0.6, 255, 0.16, 242, 0, 0, 174);
          } else {
            const bid = ((row * 3) + Math.floor((x + off) / 8)) & 3;
            const bc = brickPal[bid];
            const bevel = ry === 0 ? 18 : ry === 2 ? -14 : 0;
            const sideBev = mx === 0 ? 10 : mx === 6 ? -10 : 0;
            s.px(
              x, y,
              bc[0] + bevel + sideBev + m,
              bc[1] + bevel * 0.8 + sideBev * 0.7 + m * 0.8,
              bc[2] + bevel * 0.6 + sideBev * 0.6 + m * 0.6,
              255, ry === 0 ? 0.88 : ry === 2 ? 0.54 : 0.76, 214, 0, 0, ry === 2 ? 226 : 255
            );
          }
        }
      }
      break;
    }
    case 'coal_ore': drawOre(s, 'coal', 37); break;
    case 'iron_ore': drawOre(s, 'iron', 38); break;
    case 'gold_ore': drawOre(s, 'gold', 39); break;
    case 'diamond_ore': drawOre(s, 'diamond', 40); break;
    case 'redstone_ore': drawOre(s, 'redstone', 41); break;
    case 'emerald_ore': drawOre(s, 'emerald', 42); break;
    case 'coal_block': {
      // Faceted dark anthracite blocks (clear internal grain, never pure black void)
      const pal = [[22, 22, 26], [34, 34, 40], [48, 48, 56], [66, 66, 76], [84, 84, 94]];
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const n = clamp(valueNoiseTile(x, y, 43, 5) * 0.65 + hash2(x, y, 431, 16) * 0.35, 0, 1);
          const idx = Math.min(4, Math.floor(n * 5));
          const c = pal[idx];
          const rim = x === 0 || y === 0 ? 12 : x === 15 || y === 15 ? -10 : 0;
          s.px(x, y, c[0] + rim, c[1] + rim, c[2] + rim, 255, 0.25 + n * 0.65, 192, 0, 40, idx === 0 ? 196 : 255);
        }
      }
      break;
    }
    case 'iron_block':
      drawMetalBlock(s, [242, 244, 248], [218, 222, 228], [186, 192, 200], [134, 140, 150], 44, false);
      break;
    case 'gold_block':
      drawMetalBlock(s, [255, 242, 134], [246, 202, 48], [208, 152, 24], [148, 96, 14], 45, false);
      break;
    case 'diamond_block':
      drawMetalBlock(s, [182, 255, 252], [86, 232, 226], [42, 186, 192], [22, 128, 142], 46, true);
      break;
    case 'crafting_top': {
      drawPlanks(s, [158, 114, 68], [184, 138, 86], [92, 62, 34], 47);
      // Bold beveled 3x3 carpentry grid
      const frame = (x, y) => x === 1 || y === 1 || x === 14 || y === 14 || x === 5 || x === 10 || y === 5 || y === 10;
      for (let y = 1; y <= 14; y++) {
        for (let x = 1; x <= 14; x++) {
          if (frame(x, y)) {
            s.px(x, y, 76, 48, 24, 255, 0.24, 228, 0, 0, 180);
          } else if (x >= 2 && x <= 13 && y >= 2 && y <= 13) {
            const inner = (x % 5 === 2 || y % 5 === 2);
            if (inner) s.blend(x, y, 212, 168, 112, 0.25, 0.80);
          }
        }
      }
      // Corner iron pins
      for (const [cx, cy] of [[1, 1], [14, 1], [1, 14], [14, 14]]) {
        s.px(cx, cy, 174, 178, 184, 255, 0.90, 90, 0, 160, 255);
      }
      break;
    }
    case 'crafting_side':
    case 'crafting_front': {
      drawPlanks(s, [150, 108, 64], [176, 132, 80], [88, 58, 30], 48);
      // Thick beveled dark trim top/bottom + vertical corner posts
      for (let x = 0; x < 16; x++) {
        s.px(x, 0, 88, 56, 30, 255, 0.90, 215, 0, 0, 245);
        s.px(x, 1, 66, 42, 22, 255, 0.26, 232, 0, 0, 185);
        s.px(x, 15, 78, 50, 26, 255, 0.42, 230, 0, 0, 200);
      }
      for (let y = 0; y < 16; y++) {
        s.px(0, y, 82, 52, 28, 255, 0.82, 220, 0, 0, 235);
        s.px(15, y, 70, 44, 22, 255, 0.65, 226, 0, 0, 215);
      }
      // Saw & hammer icons on sides
      s.rect(3, 5, 3, 4, 202, 208, 214, 255, 0.92, 80, 0, 175, 255);
      s.rect(3, 9, 2, 1, 134, 138, 146, 255, 0.72, 90, 0, 170, 230);
      s.rect(4, 10, 1, 4, 118, 76, 38, 255, 0.80, 210, 0, 0, 245);
      s.rect(9, 4, 4, 2, 196, 202, 210, 255, 0.94, 78, 0, 175, 255);
      s.rect(10, 6, 2, 6, 132, 86, 42, 255, 0.84, 205, 0, 0, 250);
      if (name === 'crafting_front') {
        s.rect(6, 7, 2, 5, 190, 196, 202, 255, 0.88, 86, 0, 170, 255);
        s.rect(6, 12, 2, 2, 84, 52, 26, 255, 0.68, 220, 0, 0, 240);
      }
      break;
    }
    case 'furnace_top':
      drawStoneBase(s, 49, [[86, 86, 90], [104, 104, 108], [118, 118, 122], [134, 134, 138], [148, 148, 152]]);
      for (let i = 0; i < 16; i++) {
        s.px(i, 0, 144, 144, 148, 255, 0.88, 210, 0, 0, 255);
        s.px(i, 15, 72, 72, 76, 255, 0.25, 238, 0, 0, 188);
        s.px(0, i, 138, 138, 142, 255, 0.82, 214, 0, 0, 252);
        s.px(15, i, 76, 76, 80, 255, 0.28, 236, 0, 0, 192);
      }
      break;
    case 'furnace_side':
      drawCobblestone(s, 50);
      // Dark iron trim bands
      for (let x = 0; x < 16; x++) {
        s.blend(x, 0, 88, 88, 92, 0.55, 0.78);
        s.blend(x, 7, 68, 68, 72, 0.45, 0.22, 0.82);
        s.blend(x, 15, 64, 64, 68, 0.55, 0.28, 0.80);
      }
      break;
    case 'furnace_front':
    case 'furnace_front_lit': {
      drawCobblestone(s, 51);
      // Carved stone bezel
      for (let x = 2; x <= 13; x++) {
        s.px(x, 2, 136, 136, 140, 255, 0.88, 210, 0, 0, 255);
        s.px(x, 6, 80, 80, 84, 255, 0.78, 218, 0, 0, 224);
        s.px(x, 7, 138, 138, 142, 255, 0.90, 210, 0, 0, 255);
        s.px(x, 14, 72, 72, 76, 255, 0.42, 232, 0, 0, 200);
      }
      // Top grate mouth
      s.rect(3, 3, 10, 3, 28, 28, 32, 255, 0.08, 250, 0, 0, 128);
      for (let x = 4; x <= 11; x += 2) {
        s.px(x, 3, 62, 62, 68, 255, 0.22, 235, 0, 0, 175);
      }
      // Bottom firebox
      s.rect(3, 8, 10, 6, 24, 22, 24, 255, 0.08, 250, 0, 0, 128);
      if (name === 'furnace_front_lit') {
        s.rect(4, 9, 8, 5, 224, 74, 16, 255, 0.16, 140, 210, 0, 255);
        s.rect(5, 10, 6, 4, 255, 162, 28, 255, 0.22, 100, 250, 0, 255);
        s.rect(6, 11, 4, 2, 255, 238, 112, 255, 0.26, 80, 255, 0, 255);
        // Warm glow spill on rim
        for (let x = 3; x <= 12; x++) {
          s.blend(x, 14, 255, 134, 42, 0.28);
          s.emissive[(s.oy + 14) * ATLAS_PX + s.ox + x] = 48;
        }
      } else {
        s.rect(4, 9, 8, 5, 48, 46, 48, 255, 0.12, 245, 0, 0, 152);
        s.rect(5, 12, 6, 2, 34, 34, 38, 255, 0.14, 245, 0, 0, 140);
      }
      break;
    }
    case 'chest_top': {
      drawPlanks(s, [172, 122, 54], [202, 148, 70], [92, 62, 24], 52);
      for (let i = 0; i < 16; i++) {
        s.px(i, 0, 74, 50, 22, 255, 0.88, 225, 0, 0, 235);
        s.px(i, 15, 62, 42, 18, 255, 0.80, 230, 0, 0, 220);
        s.px(0, i, 74, 50, 22, 255, 0.88, 225, 0, 0, 235);
        s.px(15, i, 62, 42, 18, 255, 0.80, 230, 0, 0, 220);
      }
      break;
    }
    case 'chest_side':
    case 'chest_front': {
      drawPlanks(s, [164, 114, 48], [194, 142, 66], [84, 56, 20], 53);
      for (let i = 0; i < 16; i++) {
        s.px(i, 0, 76, 52, 22, 255, 0.88, 222, 0, 0, 245);
        s.px(i, 5, 48, 32, 12, 255, 0.14, 242, 0, 0, 152);
        s.px(i, 6, 198, 146, 72, 255, 0.86, 200, 0, 0, 255);
        s.px(i, 15, 64, 42, 18, 255, 0.56, 230, 0, 0, 210);
        s.px(0, i, 76, 52, 22, 255, 0.86, 222, 0, 0, 240);
        s.px(15, i, 64, 42, 18, 255, 0.68, 228, 0, 0, 215);
      }
      if (name === 'chest_front') {
        s.rect(7, 4, 2, 3, 212, 216, 220, 255, 0.96, 52, 0, 185, 255);
        s.px(7, 4, 248, 250, 255, 255, 0.99, 40, 0, 190, 255);
        s.px(7, 6, 126, 130, 138, 255, 0.72, 95, 0, 170, 230);
      }
      break;
    }
    case 'tnt_top':
    case 'tnt_bottom': {
      // Bundled dynamite sticks from above with fuse hole
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const sx = x & 3;
          const sy = y & 3;
          const seam = sx === 3 || sy === 3;
          if (seam) s.px(x, y, 86, 24, 20, 255, 0.20, 238, 0, 0, 178);
          else s.px(x, y, sx === 0 ? 222 : 190, sx === 0 ? 68 : 48, sx === 0 ? 52 : 36, 255, 0.78, 215, 0, 0, 252);
        }
      }
      if (name === 'tnt_top') {
        s.rect(5, 5, 6, 6, 56, 52, 48, 255, 0.28, 240, 0, 0, 190);
        s.rect(6, 6, 4, 4, 118, 114, 108, 255, 0.36, 232, 0, 0, 210);
        s.px(7, 7, 230, 212, 168, 255, 0.92, 200, 0, 0, 255);
      }
      break;
    }
    case 'tnt_side': {
      // Classic crisp bundled sticks + white label + shaded TNT typography
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const stick = x & 3;
          const shade = stick === 0 ? 22 : stick === 3 ? -32 : stick === 1 ? 8 : -8;
          const n = (hash2(x, y, 55, 16) - 0.5) * 10;
          if (y >= 5 && y <= 10) {
            const band = y === 5 ? 242 : y === 10 ? 196 : 226;
            s.px(x, y, band + n * 0.5, band + n * 0.5, band - 2 + n * 0.5, 255, y === 5 ? 0.88 : y === 10 ? 0.62 : 0.78, 224, 0, 0, y === 10 ? 220 : 255);
          } else {
            s.px(x, y, 194 + shade + n, 48 + shade * 0.4 + n * 0.4, 38 + shade * 0.3 + n * 0.4, 255, stick === 3 ? 0.24 : 0.78 + (stick === 0 ? 0.14 : 0), 216, 0, 0, stick === 3 ? 182 : 252);
          }
        }
      }
      // Crisp pixel "TNT"
      const glyphs = [
        [2, 6], [3, 6], [4, 6], [3, 7], [3, 8], [3, 9],
        [6, 6], [6, 7], [6, 8], [6, 9], [7, 7], [8, 8], [9, 6], [9, 7], [9, 8], [9, 9],
        [11, 6], [12, 6], [13, 6], [12, 7], [12, 8], [12, 9],
      ];
      for (const [gx, gy] of glyphs) s.px(gx, gy, 28, 28, 32, 255, 0.86, 226, 0, 0, 255);
      break;
    }
    case 'obsidian': {
      // Glossy volcanic glass with sharp purple/indigo crystalline facets
      const pal = [[12, 8, 22], [24, 16, 40], [38, 24, 62], [62, 36, 96], [104, 66, 148]];
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const n = clamp(valueNoiseTile(x, y, 56, 5) * 0.68 + hash2(x, y, 561, 16) * 0.32, 0, 1);
          const idx = Math.min(4, Math.floor(n * 5));
          const c = pal[idx];
          s.px(x, y, c[0], c[1], c[2], 255, 0.25 + n * 0.68, idx === 4 ? 38 : 88, idx === 4 ? 14 : 0, 96, idx === 0 ? 185 : 255);
        }
      }
      break;
    }
    case 'netherrack': {
      const pal = [[72, 26, 26], [94, 34, 34], [116, 42, 42], [138, 56, 50], [156, 68, 58]];
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const n = clamp(fbmTile(x, y, 57, 6), 0, 1);
          const idx = Math.min(4, Math.floor(n * 5));
          const c = pal[idx];
          s.px(x, y, c[0], c[1], c[2], 255, 0.22 + n * 0.62, 232, 0, 0, idx === 0 ? 196 : 255);
        }
      }
      break;
    }
    case 'glowstone': {
      // Cluster of warm golden crystals inside amber web
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const n = valueNoiseTile(x, y, 58, 5) * 0.65 + hash2(x, y, 581, 16) * 0.35;
          if (n > 0.72) s.px(x, y, 255, 246, 178, 255, 0.92, 60, 255, 0, 255);
          else if (n > 0.48) s.px(x, y, 246, 206, 98, 255, 0.76, 86, 240, 0, 255);
          else if (n > 0.28) s.px(x, y, 194, 134, 52, 255, 0.44, 130, 185, 0, 235);
          else s.px(x, y, 138, 86, 36, 255, 0.24, 180, 120, 0, 195);
        }
      }
      break;
    }
    case 'snow': {
      // Crisp cool-white undulating snow drifts (matching 1.21.6_build_from_happy_ghast.png)
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const drift = fbmTile(x, y, 59, 4);
          const lum = 234 + drift * 20;
          s.px(x, y, lum - (1 - drift) * 10, lum - (1 - drift) * 4, Math.min(255, lum + 8), 255, 0.48 + drift * 0.34, 224, 0, 0, 246 + Math.round(drift * 9));
        }
      }
      break;
    }
    case 'ice': {
      // Translucent glacial crystal with crisp fracture gleams
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const n = valueNoiseTile(x, y, 60, 4);
          const edge = x === 0 || y === 0 || x === 15 || y === 15;
          const base = 148 + n * 44 + (edge ? 18 : 0);
          s.px(x, y, base, Math.min(255, base + 42), 252, edge ? 218 : 188, 0.50 + n * 0.3, 18, 0, 0, 255);
        }
      }
      for (const [ix, iy] of [[2, 4], [3, 3], [4, 2], [5, 2], [9, 12], [10, 11], [11, 10], [12, 9]]) {
        s.px(ix, iy, 238, 250, 255, 236, 0.92, 10, 0, 0, 255);
      }
      break;
    }
    case 'clay': {
      const pal = [[142, 148, 162], [156, 162, 176], [166, 174, 188], [176, 184, 198]];
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const n = fbmTile(x, y, 61, 4);
          const idx = Math.min(3, Math.floor(n * 4));
          const c = pal[idx];
          s.px(x, y, c[0], c[1], c[2], 255, 0.38 + n * 0.36, 204, 0, 0, 240 + idx * 5);
        }
      }
      break;
    }
    case 'cactus_top':
    case 'cactus_side': {
      // Ribbed lush green cactus columns with pale thorns
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const rib = (x & 3);
          const shade = rib === 0 ? -24 : rib === 1 ? 14 : rib === 2 ? 4 : -10;
          const m = (hash2(x, y, 62, 16) - 0.5) * 14;
          s.px(x, y, 74 + shade + m, 134 + shade + m, 46 + shade * 0.5 + m * 0.5, 255, rib === 0 ? 0.24 : rib === 1 ? 0.90 : 0.68, 218, 0, 120, rib === 0 ? 185 : 255);
        }
      }
      if (name === 'cactus_side') {
        for (const [tx, ty] of [[0, 2], [4, 6], [8, 3], [12, 9], [0, 12], [8, 13]]) {
          s.px(tx, ty, 206, 224, 152, 255, 0.98, 200, 0, 0, 255);
          s.px((tx + 15) % 16, ty, 38, 86, 24, 255, 0.35, 230, 0, 0, 200);
        }
      } else {
        // Subtle darker rim around cactus top crown
        for (let i = 0; i < 16; i++) {
          s.blend(i, 0, 42, 88, 24, 0.5, 0.35);
          s.blend(i, 15, 42, 88, 24, 0.5, 0.35);
        }
      }
      break;
    }
    case 'sugar_cane': {
      s.begin(ox, oy, 0.6, 202, 230);
      const stalks = [2, 6, 10, 13];
      for (const sx of stalks) {
        const off = (sx * 3) % 5;
        for (let y = 0; y < 16; y++) {
          const isNode = (y + off) % 5 === 0;
          s.px(sx, y, isNode ? 132 : 162, isNode ? 188 : 216, isNode ? 72 : 96, 255, 0.85, 196, 0, 235, 255);
          s.px(sx + 1, y, isNode ? 96 : 124, isNode ? 148 : 178, isNode ? 48 : 66, 255, 0.60, 210, 0, 220, 228);
          if ((y + off) % 5 === 2 && sx + 2 < 16 && sx !== 13) {
            s.px(sx + 2, y, 148, 204, 82, 255, 0.78, 198, 0, 240, 245);
          }
        }
      }
      break;
    }
    case 'tall_grass': {
      // Airy individual 1px curved blades — dark root, bright tip (matching Plains_Vibrant_Visuals.png!)
      s.begin(ox, oy, 0.5, 214, 242);
      const blades = [
        [2, 7, -1], [4, 4, 0], [5, 10, 1], [7, 2, 0],
        [9, 5, 1], [11, 4, -1], [13, 8, 1], [14, 6, 0],
      ];
      for (const [bx, top, lean] of blades) {
        for (let y = top; y < 16; y++) {
          const t = (15 - y) / Math.max(1, 15 - top);
          const xShift = t > 0.65 ? lean : 0;
          const x = clamp(bx + xShift, 0, 15);
          const lum = 152 + t * 94;
          s.px(x, y, lum, lum, lum, 255, 0.45 + t * 0.48, 208, 0, 248, Math.round(170 + t * 85));
        }
      }
      break;
    }
    case 'poppy': {
      s.begin(ox, oy, 0.6, 206, 238);
      for (let y = 7; y < 16; y++) s.px(7, y, 64, 134, 42, 255, 0.72, 212, 0, 232, 235);
      for (let y = 8; y < 16; y++) s.px(8, y, 44, 104, 28, 255, 0.55, 216, 0, 224, 215);
      s.px(5, 11, 76, 154, 48, 255, 0.76, 208, 0, 238, 245);
      s.px(6, 12, 54, 118, 34, 255, 0.62, 212, 0, 230, 225);
      s.px(9, 10, 72, 148, 46, 255, 0.76, 208, 0, 238, 245);
      // Layered red petals
      const petals = [[5, 4], [6, 3], [7, 3], [8, 3], [9, 4], [10, 4], [5, 5], [10, 5], [6, 6], [7, 7], [8, 7], [9, 6]];
      for (const [px, py] of petals) {
        const hi = py <= 4;
        s.px(px, py, hi ? 236 : 196, hi ? 44 : 24, hi ? 40 : 24, 255, hi ? 0.90 : 0.68, 198, 0, 235, 255);
      }
      s.rect(6, 4, 4, 3, 214, 28, 26, 255, 0.80, 196, 0, 225, 250);
      s.rect(7, 5, 2, 1, 34, 18, 18, 255, 0.55, 220, 0, 0, 210);
      s.px(6, 3, 255, 104, 86, 255, 0.95, 184, 0, 240, 255);
      break;
    }
    case 'dandelion': {
      s.begin(ox, oy, 0.6, 206, 238);
      for (let y = 7; y < 16; y++) s.px(7, y, 76, 152, 48, 255, 0.72, 210, 0, 234, 240);
      s.px(6, 12, 62, 134, 36, 255, 0.65, 214, 0, 226, 225);
      s.px(9, 11, 82, 162, 52, 255, 0.76, 208, 0, 238, 242);
      // Golden multi-tone blossom
      for (const [px, py, hi] of [
        [6, 3, 1], [7, 3, 1], [8, 3, 1], [5, 4, 1], [6, 4, 1], [7, 4, 1], [8, 4, 0], [9, 4, 0],
        [5, 5, 0], [6, 5, 0], [7, 5, 0], [8, 5, 0], [9, 5, 0], [6, 6, 0], [7, 6, 0], [8, 6, 0],
      ]) {
        s.px(px, py, hi ? 255 : 232, hi ? 236 : 192, hi ? 74 : 26, 255, hi ? 0.92 : 0.70, 196, 0, 240, 255);
      }
      s.px(7, 4, 255, 250, 162, 255, 0.98, 186, 0, 242, 255);
      break;
    }
    case 'bookshelf': {
      drawPlanks(s, [166, 130, 82], [194, 158, 102], [94, 66, 34], 63);
      // Deep shadowed shelves
      s.rect(0, 2, 16, 5, 44, 28, 16, 255, 0.14, 245, 0, 0, 150);
      s.rect(0, 9, 16, 5, 44, 28, 16, 255, 0.14, 245, 0, 0, 150);
      const spines = [
        [184, 48, 42], [44, 104, 182], [52, 148, 72], [216, 174, 52],
        [128, 62, 152], [164, 92, 48], [62, 144, 148],
      ];
      const rng = seededRand(633);
      for (const shelfY of [2, 9]) {
        let bx = 1;
        while (bx < 15) {
          const w = rng() > 0.65 ? 3 : 2;
          const h = rng() > 0.7 ? 4 : 5;
          if (bx + w > 15) break;
          const c = spines[Math.floor(rng() * spines.length)];
          const y0 = shelfY + (5 - h);
          s.rect(bx, y0, w, h, c[0], c[1], c[2], 255, 0.68, 210, 0, 0, 242);
          s.rect(bx, y0, 1, h, c[0] + 24, c[1] + 24, c[2] + 24, 255, 0.78, 200, 0, 0, 255);
          // Gold foil spine band
          if (rng() > 0.35) s.px(bx, y0 + 1, 224, 194, 88, 255, 0.84, 110, 0, 140, 255);
          bx += w;
        }
      }
      break;
    }
    case 'wool_white':
    case 'wool_red':
    case 'wool_blue': {
      const rgb = name === 'wool_white' ? [240, 242, 244] : name === 'wool_red' ? [182, 44, 40] : [48, 86, 184];
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const puff = valueNoiseTile(x, y, name.length * 13 + 64, 5);
          const weave = ((x + y) % 2 === 0 ? 3 : -3);
          const d = (puff - 0.5) * (name === 'wool_white' ? 12 : 24) + weave;
          const h = name === 'wool_white' ? (0.48 + puff * 0.10) : (0.44 + puff * 0.24);
          s.px(x, y, rgb[0] + d, rgb[1] + d, rgb[2] + d, 255, h, 244, 0, 0, name === 'wool_white' ? 244 : 232 + Math.round(puff * 23));
        }
      }
      break;
    }
    case 'farmland_top': {
      // Dark moist tilled furrows
      for (let y = 0; y < 16; y++) {
        const fy = y & 3;
        for (let x = 0; x < 16; x++) {
          const n = (hash2(x, y, 67, 16) - 0.5) * 16;
          const groove = fy === 0 ? -24 : fy === 1 ? 14 : fy === 2 ? 4 : -10;
          s.px(x, y, 92 + groove + n, 60 + groove * 0.8 + n * 0.7, 34 + groove * 0.6 + n * 0.5, 255, fy === 0 ? 0.16 : fy === 1 ? 0.86 : 0.62, 236, 0, 0, fy === 0 ? 174 : 252);
        }
      }
      break;
    }
    case 'ladder': {
      s.begin(ox, oy, 0.6, 215, 0);
      for (let y = 0; y < 16; y++) {
        s.px(2, y, 166, 126, 72, 255, 0.84, 208, 0, 0, 255);
        s.px(3, y, 114, 82, 44, 255, 0.62, 224, 0, 0, 225);
        s.px(12, y, 166, 126, 72, 255, 0.84, 208, 0, 0, 255);
        s.px(13, y, 114, 82, 44, 255, 0.62, 224, 0, 0, 225);
      }
      for (const ry of [2, 6, 10, 14]) {
        for (let x = 2; x <= 13; x++) {
          s.px(x, ry, 178, 136, 80, 255, 0.90, 204, 0, 0, 255);
          s.px(x, ry + 1, 106, 76, 40, 255, 0.60, 228, 0, 0, 220);
        }
      }
      break;
    }
    case 'sea_lantern': {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const border = x === 0 || y === 0 || x === 15 || y === 15;
          const inner = x >= 3 && x <= 12 && y >= 3 && y <= 12;
          const n = valueNoiseTile(x, y, 71, 4);
          if (border) s.px(x, y, 96, 146, 152, 255, 0.85, 130, 110, 0, 225);
          else if (!inner) s.px(x, y, 162, 214, 218, 255, 0.65, 92, 195, 0, 250);
          else s.px(x, y, 210 + n * 38, 248, 252, 255, 0.45 + n * 0.25, 48, 255, 0, 255);
        }
      }
      break;
    }
    case 'amethyst_block': {
      const pal = [[66, 36, 112], [104, 62, 168], [142, 94, 214], [190, 142, 246], [234, 204, 255]];
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const diag = Math.abs(((x * 2 + y) % 8) - 4) / 4;
          const n = clamp(diag * 0.55 + valueNoiseTile(x, y, 72, 5) * 0.45, 0, 1);
          const idx = Math.min(4, Math.floor(n * 5));
          const c = pal[idx];
          s.px(x, y, c[0], c[1], c[2], 255, 0.22 + n * 0.72, 42 + (4 - idx) * 26, idx >= 3 ? 135 : 42, 85, idx === 0 ? 190 : 255);
        }
      }
      break;
    }
    case 'hay_top':
    case 'hay_side': {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const band = name === 'hay_side' && (y === 4 || y === 11);
          if (band) {
            const d = (hash2(x, y, 73, 16) - 0.5) * 24;
            s.px(x, y, 168 + d, 42 + d * 0.3, 36 + d * 0.3, 255, 0.88, 224, 0, 0, 248);
          } else {
            const stripe = name === 'hay_top' ? (((x + y) & 1) ? 10 : -8) : ((x & 1) ? 12 : -8);
            const n = (valueNoiseTile(x, y, 74, 6) - 0.5) * 26;
            s.px(x, y, 206 + stripe + n, 174 + stripe * 0.8 + n * 0.8, 56 + stripe * 0.4 + n * 0.4, 255, 0.45 + (stripe > 0 ? 0.32 : 0), 232, 0, 0, stripe > 0 ? 255 : 225);
          }
        }
      }
      break;
    }
    case 'cobweb': {
      s.begin(ox, oy, 0.5, 240, 0);
      const strands = [
        [0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [7, 7],
        [8, 8], [9, 9], [10, 10], [11, 11], [12, 12], [13, 13], [14, 14], [15, 15],
        [15, 0], [14, 1], [13, 2], [12, 3], [11, 4], [10, 5], [9, 6], [8, 7],
        [7, 8], [6, 9], [5, 10], [4, 11], [3, 12], [2, 13], [1, 14], [0, 15],
        [7, 0], [7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6], [7, 8], [7, 9], [7, 10], [7, 11], [7, 12], [7, 13], [7, 14], [7, 15],
        [0, 7], [1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7], [8, 7], [9, 7], [10, 7], [11, 7], [12, 7], [13, 7], [14, 7], [15, 7],
        [4, 3], [5, 2], [6, 2], [9, 2], [10, 2], [11, 3], [2, 5], [2, 6], [2, 9], [2, 10],
        [13, 5], [13, 6], [13, 9], [13, 10], [4, 12], [5, 13], [6, 13], [9, 13], [10, 13], [11, 12],
      ];
      for (const [wx, wy] of strands) s.px(wx, wy, 238, 240, 244, 224, 0.72, 230, 0, 0, 255);
      break;
    }
    case 'soul_sand': {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const n = fbmTile(x, y, 75, 5);
          s.px(x, y, 64 + n * 38, 48 + n * 28, 38 + n * 24, 255, 0.30 + n * 0.42, 242, 0, 0, 220 + Math.round(n * 35));
        }
      }
      for (const [fx, fy] of [[3, 4], [5, 4], [4, 6], [10, 10], [12, 10], [11, 12], [10, 3], [12, 3]]) {
        s.px(fx, fy, 32, 24, 20, 255, 0.14, 250, 0, 0, 155);
      }
      break;
    }
    case 'magma_block': {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const crack = valueNoiseTile(x, y, 76, 5);
          if (crack > 0.74) s.px(x, y, 255, 198, 52, 255, 0.18, 120, 245, 0, 255);
          else if (crack > 0.62) s.px(x, y, 232, 96, 22, 255, 0.25, 155, 190, 0, 250);
          else {
            const g = (hash2(x, y, 77, 16) - 0.5) * 18;
            s.px(x, y, 62 + g, 34 + g * 0.6, 28 + g * 0.5, 255, 0.78, 228, 0, 0, 215);
          }
        }
      }
      break;
    }
    case 'campfire_log': {
      drawPlanks(s, [96, 62, 34], [124, 82, 46], [42, 26, 14], 78);
      break;
    }
    case 'campfire_fire': {
      s.begin(ox, oy, 0.5, 120, 0);
      for (let y = 2; y < 16; y++) {
        for (let x = 3; x < 13; x++) {
          const d = Math.abs(x - 7.5) / 5 + (15 - y) / 14;
          if (d < 1.18 + hash2(x, y, 79, 16) * 0.25) {
            if (y > 10 && Math.abs(x - 7.5) < 2.2) s.px(x, y, 255, 248, 178, 255, 0.9, 60, 255, 0, 255);
            else if (y > 6) s.px(x, y, 255, 172, 42, 245, 0.75, 80, 245, 0, 255);
            else s.px(x, y, 236, 88, 20, 215, 0.6, 95, 215, 0, 255);
          }
        }
      }
      break;
    }
    case 'stone_slab_top':
    case 'stone_slab_side': {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const seam = name === 'stone_slab_side' && (y === 7 || y === 8 || y === 0 || y === 15);
          const n = (fbmTile(x, y, 80, 4) - 0.5) * 20;
          const b = seam ? 116 : 162;
          s.px(x, y, b + n, b + n, b + n + 2, 255, seam ? 0.3 : 0.74, 212, 0, 0, seam ? 195 : 250);
        }
      }
      break;
    }
    case 'oak_door': {
      drawPlanks(s, [154, 114, 62], [182, 138, 82], [86, 58, 28], 81);
      for (let i = 0; i < 16; i++) {
        s.px(0, i, 108, 76, 38, 255, 0.85, 218, 0, 0, 235);
        s.px(15, i, 108, 76, 38, 255, 0.85, 218, 0, 0, 235);
        s.px(i, 0, 108, 76, 38, 255, 0.85, 218, 0, 0, 235);
        s.px(i, 15, 108, 76, 38, 255, 0.85, 218, 0, 0, 235);
      }
      for (const [wx, wy] of [[3, 3], [4, 3], [5, 3], [3, 4], [4, 4], [5, 4], [10, 3], [11, 3], [12, 3], [10, 4], [11, 4], [12, 4]]) {
        s.px(wx, wy, 190, 224, 240, 96, 0.25, 24, 0, 0, 255);
      }
      s.px(12, 8, 234, 198, 74, 255, 0.96, 80, 0, 160, 255);
      s.px(12, 9, 174, 134, 44, 255, 0.90, 96, 0, 160, 245);
      break;
    }
    case 'lantern': {
      s.begin(ox, oy, 0.6, 120, 110);
      for (let y = 2; y < 14; y++) {
        for (let x = 4; x < 12; x++) {
          const iron = y <= 3 || y >= 12 || x === 4 || x === 11;
          if (iron) s.px(x, y, 64, 72, 84, 255, 0.88, 125, 0, 165, 230);
          else {
            const core = x >= 6 && x <= 9 && y >= 5 && y <= 10;
            s.px(x, y, core ? 255 : 242, core ? 236 : 168, core ? 142 : 52, 255, 0.55, 65, 255, 0, 255);
          }
        }
      }
      break;
    }
    case 'pale_oak_log_top': {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const dist = Math.hypot(x - 7.5, y - 7.5);
          const bark = x === 0 || y === 0 || x === 15 || y === 15;
          const ring = Math.sin(dist * 2.2) * 14;
          if (bark) s.px(x, y, 92, 88, 86, 255, 0.84, 236, 0, 0, 215);
          else s.px(x, y, 206 + ring, 196 + ring, 190 + ring, 255, 0.58 + ring * 0.008, 214, 0, 0, 245);
        }
      }
      break;
    }
    case 'pale_oak_log_side': {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const groove = (x % 4 === 0) ? -20 : ((x % 4 === 2) ? 10 : 0);
          const n = (fbmTile(x, y, 82, 5) - 0.5) * 20;
          s.px(x, y, 98 + groove + n, 94 + groove + n, 92 + groove + n, 255, groove < 0 ? 0.25 : 0.78, 234, 0, 0, groove < 0 ? 185 : 252);
        }
      }
      break;
    }
    case 'pale_oak_leaves': {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const hole = hash2(x, y, 83, 16) < 0.24;
          if (hole) s.px(x, y, 0, 0, 0, 0, 0.1, 240, 0, 215, 255);
          else {
            const lum = 186 + (fbmTile(x, y, 84, 5) - 0.5) * 44;
            s.px(x, y, lum, lum + 4, lum + 2, 255, 0.55 + (lum - 180) * 0.008, 216, 0, 215, 240);
          }
        }
      }
      break;
    }
    case 'slime_block': {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const inner = x >= 4 && x <= 11 && y >= 4 && y <= 11;
          const n = (valueNoiseTile(x, y, 85, 4) - 0.5) * 24;
          if (inner) s.px(x, y, 92 + n, 188 + n, 76 + n * 0.6, 238, 0.85, 68, 0, 0, 255);
          else s.px(x, y, 122 + n, 224 + n * 0.8, 98 + n * 0.6, 178, 0.45, 52, 0, 0, 235);
        }
      }
      break;
    }
    case 'torch': {
      s.begin(ox, oy, 0.7, 212, 0);
      // Shaded wood handle
      for (let y = 6; y < 16; y++) {
        const d = (y % 3 === 0) ? -14 : 6;
        s.px(7, y, 138 + d, 98 + d, 54 + d, 255, 0.84, 218, 0, 0, 255);
        s.px(8, y, 98 + d, 68 + d, 36 + d, 255, 0.66, 226, 0, 0, 228);
      }
      // Coal ember collar
      s.px(7, 6, 62, 54, 48, 255, 0.86, 220, 80, 0, 255);
      s.px(8, 6, 42, 34, 30, 255, 0.72, 220, 50, 0, 230);
      // Bright emissive multi-tone flame
      s.rect(6, 4, 4, 2, 255, 162, 32, 255, 0.92, 70, 245, 0, 255);
      s.rect(7, 2, 2, 4, 255, 236, 118, 255, 0.98, 50, 255, 0, 255);
      s.px(7, 3, 255, 255, 218, 255, 1.0, 30, 255, 0, 255);
      break;
    }
    // Farming, Stations, Redstone, Rails, Nether & End Tiles
    case 'wheat_0': case 'wheat_1': case 'wheat_2': case 'wheat_3': {
      const stage = Number(name.split('_')[1]);
      s.begin(ox, oy, 0.5, 220, 195);
      const h = 4 + stage * 4;
      const col = stage === 3 ? [218, 178, 52] : stage === 2 ? [168, 178, 54] : [82, 164, 48];
      for (const sx of [2, 6, 10, 13]) {
        for (let y = 15; y >= 16 - h; y--) {
          const d = ((y + sx) % 3) * 10 - 8;
          s.px(sx, y, col[0] + d, col[1] + d, col[2] + d, 255, 0.65, 215, 0, 195, 255);
          if (y < 14 && (stage >= 2 || y % 2 === 0)) {
            s.px(sx + 1, y, col[0] - 18, col[1] - 18, col[2] - 10, 255, 0.55, 220, 0, 195, 235);
          }
        }
      }
      break;
    }
    case 'oak_sapling': case 'birch_sapling': case 'spruce_sapling': {
      s.begin(ox, oy, 0.5, 220, 200);
      const trunk = name === 'birch_sapling' ? [228, 226, 218] : name === 'spruce_sapling' ? [76, 52, 34] : [116, 82, 46];
      const leaf = name === 'spruce_sapling' ? [48, 96, 62] : name === 'birch_sapling' ? [102, 178, 62] : [68, 148, 42];
      s.rect(7, 8, 2, 8, trunk[0], trunk[1], trunk[2], 255, 0.6, 225, 0, 0, 240);
      s.rect(4, 5, 8, 4, leaf[0], leaf[1], leaf[2], 255, 0.72, 210, 0, 210, 255);
      s.rect(5, 3, 6, 3, leaf[0] + 20, leaf[1] + 24, leaf[2] + 10, 255, 0.8, 205, 0, 210, 255);
      break;
    }
    case 'farmland_wet': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const furrow = y % 4 === 0 ? -18 : 6;
        const n = (hash2(x, y, 401, 16) - 0.5) * 16;
        s.px(x, y, 72 + furrow + n, 44 + furrow * 0.7 + n, 24 + furrow * 0.5 + n, 255, furrow < 0 ? 0.35 : 0.68, 155, 0, 0, furrow < 0 ? 200 : 255);
      }
      break;
    }
    case 'bed_top': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const n = (hash2(x, y, 402, 16) - 0.5) * 18;
        const hem = y >= 13 ? 1 : 0;
        if (hem) s.px(x, y, 228 + n, 224 + n, 216 + n, 255, 0.6, 225, 0, 0, 250);
        else s.px(x, y, 194 + n, 42 + n * 0.5, 42 + n * 0.5, 255, 0.55 + n * 0.006, 232, 0, 0, 248);
      }
      break;
    }
    case 'bed_side': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const n = (hash2(x, y, 403, 16) - 0.5) * 16;
        if (y < 8) s.px(x, y, 186 + n, 38 + n * 0.5, 38 + n * 0.5, 255, 0.6, 230, 0, 0, 250);
        else s.px(x, y, 142 + n, 102 + n * 0.7, 56 + n * 0.5, 255, 0.5, 215, 0, 0, 240);
      }
      break;
    }
    case 'enchant_top': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const corner = (x < 3 || x > 12) && (y < 3 || y > 12);
        const edge = x === 0 || y === 0 || x === 15 || y === 15;
        if (corner) s.px(x, y, 82, 238, 228, 255, 0.85, 80, 140, 120, 255);
        else if (edge) s.px(x, y, 36, 24, 52, 255, 0.7, 160, 0, 0, 220);
        else s.px(x, y, 152 + ((x ^ y) & 1) * 18, 28, 38, 255, 0.55, 220, 0, 0, 248);
      }
      break;
    }
    case 'enchant_side': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        if (y < 4) s.px(x, y, (x < 3 || x > 12) ? 82 : 162, (x < 3 || x > 12) ? 236 : 32, (x < 3 || x > 12) ? 228 : 42, 255, 0.72, 180, (x < 3 || x > 12) ? 90 : 0, 0, 250);
        else {
          const n = (hash2(x, y, 405, 16) - 0.5) * 18;
          s.px(x, y, 28 + n, 20 + n, 42 + n, 255, 0.5, 140, 0, 0, 230);
        }
      }
      break;
    }
    case 'enchant_bottom':
      drawStoneBase(s, 406, [[24, 18, 36], [30, 22, 46], [38, 28, 56], [46, 34, 68], [56, 42, 80]], 140);
      break;
    case 'anvil':
      drawStoneBase(s, 407, [[48, 50, 56], [62, 66, 72], [74, 78, 86], [86, 92, 100], [98, 104, 114]], 135);
      break;
    case 'brewing_stand':
      drawStoneBase(s, 408, [[76, 78, 84], [92, 94, 100], [112, 114, 120], [134, 136, 140], [156, 152, 142]], 180);
      break;
    case 'lapis_ore': {
      drawStoneBase(s, 409);
      const spots = [[3, 3, 2, 2], [9, 2, 3, 2], [5, 7, 3, 3], [11, 8, 2, 3], [3, 12, 3, 2], [10, 12, 2, 2]];
      for (const [sx, sy, w, h] of spots) {
        s.rect(sx, sy, w, h, 28, 68, 186, 255, 0.78, 120, 10, 90, 255);
        s.px(sx, sy, 92, 148, 248, 255, 0.88, 90, 24, 110, 255);
      }
      break;
    }
    case 'mossy_cobblestone': {
      drawStoneBase(s, 410, [[78, 80, 82], [96, 98, 100], [112, 114, 116], [128, 130, 132], [142, 144, 146]], 224);
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        if (fbmTile(x, y, 411, 4) > 0.56) s.blend(x, y, 74, 124, 52, 0.72, 0.62, 0.94);
      }
      break;
    }
    case 'spawner': {
      s.begin(ox, oy, 0.6, 115, 140);
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const bar = x < 2 || x > 13 || y < 2 || y > 13 || x === 7 || x === 8 || y === 7 || y === 8;
        if (bar) s.px(x, y, 46, 56, 68, 255, 0.85, 110, 0, 150, 240);
      }
      break;
    }
    case 'redstone_wire': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const d = (hash2(x, y, 412, 16) - 0.5) * 32;
        s.px(x, y, 224 + d, 210 + d, 210 + d, 255, 0.5, 180, 0, 0, 255);
      }
      break;
    }
    case 'redstone_torch': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const core = x >= 4 && x <= 11 && y >= 4 && y <= 11;
        s.px(x, y, core ? 255 : 210, core ? 96 : 24, core ? 48 : 24, 255, 0.9, 60, 255, 0, 255);
      }
      break;
    }
    case 'redstone_torch_off': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) s.px(x, y, 88, 26, 26, 255, 0.5, 210, 0, 0, 230);
      break;
    }
    case 'lever':
      drawStoneBase(s, 413);
      break;
    case 'repeater': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const track = x >= 6 && x <= 9;
        const border = x === 0 || y === 0 || x === 15 || y === 15;
        if (border) s.px(x, y, 108, 108, 112, 255, 0.4, 220, 0, 0, 220);
        else if (track) s.px(x, y, 152, 42, 42, 255, 0.65, 180, 0, 0, 245);
        else s.px(x, y, 174, 176, 178, 255, 0.55, 210, 0, 0, 250);
      }
      break;
    }
    case 'redstone_lamp':
    case 'redstone_lamp_lit': {
      const lit = name === 'redstone_lamp_lit';
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const frame = x < 2 || x > 13 || y < 2 || y > 13 || ((x === 7 || x === 8 || y === 7 || y === 8) && (x < 4 || x > 11 || y < 4 || y > 11));
        if (frame) s.px(x, y, 76, 52, 34, 255, 0.82, 180, 0, 0, 225);
        else if (lit) {
          const glow = 255 - Math.round(Math.hypot(x - 7.5, y - 7.5) * 14);
          s.px(x, y, 255, clamp255(glow), clamp255(glow * 0.52), 255, 0.6, 65, 255, 0, 255);
        } else {
          const dim = 112 - Math.round(Math.hypot(x - 7.5, y - 7.5) * 6);
          s.px(x, y, dim + 28, dim, dim * 0.52, 255, 0.5, 165, 0, 0, 240);
        }
      }
      break;
    }
    case 'piston_top':
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const plank = (y % 4 === 0) ? -18 : 6;
        s.px(x, y, 164 + plank, 128 + plank, 78 + plank, 255, 0.62, 210, 0, 0, 248);
      }
      break;
    case 'piston_sticky_top':
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const inSlime = x >= 2 && x <= 13 && y >= 2 && y <= 13;
        if (inSlime) s.px(x, y, 118, 208, 86, 255, 0.78, 72, 0, 0, 255);
        else s.px(x, y, 162, 126, 76, 255, 0.62, 210, 0, 0, 245);
      }
      break;
    case 'piston_side':
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        if (y < 4) s.px(x, y, 158, 122, 74, 255, 0.72, 210, 0, 0, 250);
        else if (y === 4) s.px(x, y, 64, 66, 70, 255, 0.35, 190, 0, 0, 200);
        else {
          const n = (hash2(x, y, 414, 16) - 0.5) * 20;
          s.px(x, y, 118 + n, 120 + n, 122 + n, 255, 0.55, 220, 0, 0, 242);
        }
      }
      break;
    case 'piston_bottom':
      drawStoneBase(s, 415);
      break;
    case 'rail':
    case 'powered_rail':
    case 'powered_rail_on': {
      s.begin(ox, oy, 0.4, 140, 120);
      const isP = name !== 'rail';
      const isOn = name === 'powered_rail_on';
      for (let y = 1; y < 16; y += 4) s.rect(1, y, 14, 2, 118, 86, 48, 255, 0.45, 220, 0, 0, 240);
      s.rect(2, 0, 2, 16, isP ? 228 : 168, isP ? 186 : 172, isP ? 56 : 178, 255, 0.78, 95, 0, 160, 255);
      s.rect(12, 0, 2, 16, isP ? 228 : 168, isP ? 186 : 172, isP ? 56 : 178, 255, 0.78, 95, 0, 160, 255);
      if (isP) s.rect(7, 0, 2, 16, isOn ? 255 : 122, isOn ? 46 : 24, isOn ? 38 : 24, 255, 0.65, 90, isOn ? 255 : 0, 0, 255);
      break;
    }
    case 'nether_portal': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const w = Math.sin((x + y) * 0.7) * 0.5 + 0.5;
        s.px(x, y, 148 + w * 92, 32 + w * 64, 232 + w * 23, 210, 0.5, 45, 235, 0, 255);
      }
      break;
    }
    case 'nether_bricks': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const off = (y >> 2) & 1 ? 4 : 0;
        const mortar = (y % 4 === 0) || ((x + off) % 8 === 0);
        const n = (hash2(x, y, 416, 16) - 0.5) * 14;
        if (mortar) s.px(x, y, 28, 14, 18, 255, 0.3, 235, 0, 0, 195);
        else s.px(x, y, 56 + n, 26 + n * 0.5, 32 + n * 0.6, 255, 0.66, 218, 0, 0, 250);
      }
      break;
    }
    case 'nether_quartz_ore': {
      drawStoneBase(s, 417, [[76, 30, 30], [92, 38, 36], [108, 44, 42], [118, 50, 48], [128, 56, 52]], 225);
      for (const [sx, sy] of [[3, 4], [9, 3], [5, 10], [11, 11]]) {
        s.rect(sx, sy, 3, 2, 238, 230, 222, 255, 0.85, 115, 0, 0, 255);
        s.px(sx, sy, 255, 252, 248, 255, 0.92, 95, 0, 0, 255);
      }
      break;
    }
    case 'quartz_block': {
      drawStoneBase(s, 418, [[222, 218, 210], [230, 226, 220], [238, 235, 230], [244, 242, 238], [250, 249, 246]], 135);
      break;
    }
    case 'basalt_top':
      drawStoneBase(s, 419, [[48, 48, 54], [62, 62, 68], [76, 76, 82], [92, 92, 98], [106, 106, 112]], 230);
      break;
    case 'basalt_side': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const ridge = (x % 3 === 0) ? -14 : 8;
        const n = (hash2(x, y, 420, 16) - 0.5) * 16;
        s.px(x, y, 72 + ridge + n, 72 + ridge + n, 80 + ridge + n, 255, ridge < 0 ? 0.3 : 0.72, 230, 0, 0, ridge < 0 ? 200 : 250);
      }
      break;
    }
    case 'nether_wart':
    case 'nether_wart_block': {
      drawStoneBase(s, 421, [[82, 11, 18], [109, 16, 24], [132, 21, 30], [158, 30, 38], [174, 42, 42]], 215);
      break;
    }
    case 'end_frame_top': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const inner = x >= 4 && x <= 11 && y >= 4 && y <= 11;
        if (inner) s.px(x, y, 52, 86, 78, 255, 0.35, 195, 0, 0, 215);
        else s.px(x, y, 92, 146, 126, 255, 0.78, 165, 0, 0, 250);
      }
      break;
    }
    case 'end_frame_side': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        if (y < 5) s.px(x, y, 78, 134, 114, 255, 0.78, 165, 0, 0, 250);
        else {
          const n = (hash2(x, y, 422, 16) - 0.5) * 18;
          s.px(x, y, 222 + n, 224 + n, 174 + n, 255, 0.55, 225, 0, 0, 242);
        }
      }
      break;
    }
    case 'end_eye': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const d = Math.hypot(x - 7.5, y - 7.5);
        if (d < 3.0) s.px(x, y, 18, 26, 32, 255, 0.9, 60, 40, 0, 255);
        else if (d < 5.5) s.px(x, y, 44, 196, 168, 255, 0.85, 65, 210, 0, 255);
        else s.px(x, y, 18, 96, 86, 255, 0.75, 80, 120, 0, 255);
      }
      break;
    }
    case 'end_portal': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const spark = hash2(x, y, 423, 16) > 0.88;
        s.px(x, y, spark ? 112 : 8, spark ? 240 : 12, spark ? 216 : 28, 255, 0.5, 40, spark ? 255 : 40, 0, 255);
      }
      break;
    }
    case 'end_stone':
      drawStoneBase(s, 424, [[204, 206, 152], [216, 218, 164], [226, 228, 176], [234, 236, 186], [242, 244, 198]], 225);
      break;
    case 'end_stone_bricks': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const mortar = (y % 8 === 0) || (((x + ((y >> 3) & 1) * 8) % 16) === 0);
        const n = (hash2(x, y, 425, 16) - 0.5) * 14;
        if (mortar) s.px(x, y, 164, 166, 118, 255, 0.35, 230, 0, 0, 205);
        else s.px(x, y, 224 + n, 226 + n, 176 + n, 255, 0.68, 216, 0, 0, 250);
      }
      break;
    }
    case 'purpur_block': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const seam = x % 8 === 0 || y % 8 === 0;
        const n = (hash2(x, y, 426, 16) - 0.5) * 14;
        if (seam) s.px(x, y, 134, 88, 138, 255, 0.4, 220, 0, 0, 210);
        else s.px(x, y, 172 + n, 124 + n, 174 + n, 255, 0.65, 198, 0, 0, 250);
      }
      break;
    }
    case 'dragon_egg': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const spot = hash2(x, y, 427, 16) > 0.78;
        s.px(x, y, spot ? 132 : 18, spot ? 38 : 14, spot ? 168 : 26, 255, 0.6, 140, spot ? 140 : 0, 0, 255);
      }
      break;
    }
    case 'wool_orange':
      drawStoneBase(s, 428, [[204, 102, 24], [220, 114, 30], [234, 126, 38], [244, 138, 48], [250, 152, 62]], 242);
      break;
    case 'chiseled_sandstone': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const band = y < 2 || y > 13 || (x > 4 && x < 11 && y > 4 && y < 11 && (x === 5 || x === 10 || y === 5 || y === 10));
        const n = (hash2(x, y, 429, 16) - 0.5) * 14;
        if (band) s.px(x, y, 194 + n, 172 + n, 118 + n, 255, 0.42, 226, 0, 0, 215);
        else s.px(x, y, 224 + n, 206 + n, 150 + n, 255, 0.72, 218, 0, 0, 250);
      }
      break;
    }
    // Endgame Block Textures
    case 'ancient_debris_top': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
        const ring = d > 6.5 || (d > 3.2 && d < 4.8);
        const n = (hash2(x, y, 501, 16) - 0.5) * 18;
        if (ring) s.px(x, y, 108 + n, 76 + n, 64 + n, 255, 0.78, 175, 0, 110, 255);
        else s.px(x, y, 68 + n, 48 + n, 42 + n, 255, 0.45, 215, 0, 85, 215);
      }
      break;
    }
    case 'ancient_debris_side': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const seam = y === 0 || y === 15 || y === 7 || y === 8;
        const metalPlate = !seam && ((x + y * 3) % 7 === 0 || (x > 2 && x < 13 && (y === 3 || y === 12)));
        const n = (hash2(x, y, 502, 16) - 0.5) * 16;
        if (seam) s.px(x, y, 58 + n, 40 + n, 35 + n, 255, 0.35, 224, 0, 60, 200);
        else if (metalPlate) s.px(x, y, 128 + n, 92 + n, 78 + n, 255, 0.82, 155, 0, 130, 255);
        else s.px(x, y, 92 + n, 64 + n, 54 + n, 255, 0.62, 192, 0, 95, 240);
      }
      break;
    }
    case 'netherite_block': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const border = x === 0 || y === 0 || x === 15 || y === 15;
        const groove = x === 1 || y === 1 || x === 14 || y === 14 || x === 7 || x === 8 || y === 7 || y === 8;
        const n = (hash2(x, y, 503, 16) - 0.5) * 12;
        if (border) s.px(x, y, 86 + n, 78 + n, 88 + n, 255, 0.86, 118, 0, 155, 255);
        else if (groove) s.px(x, y, 42 + n, 38 + n, 44 + n, 255, 0.32, 168, 0, 120, 195);
        else s.px(x, y, 66 + n, 60 + n, 68 + n, 255, 0.72, 128, 0, 148, 248);
      }
      break;
    }
    case 'emerald_block': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const rim = x === 0 || y === 0 || x === 15 || y === 15;
        const step = x === 3 || y === 3 || x === 12 || y === 12;
        const hi = x <= 2 || y <= 2 || (x === 4 && y >= 4 && y <= 11);
        const n = (hash2(x, y, 504, 16) - 0.5) * 10;
        if (rim) s.px(x, y, 16 + n, 128 + n, 48 + n, 255, 0.45, 92, 0, 110, 215);
        else if (step) s.px(x, y, 36 + n, 186 + n, 74 + n, 255, 0.78, 72, 0, 120, 250);
        else if (hi) s.px(x, y, 110 + n, 240 + n, 134 + n, 255, 0.88, 60, 12, 130, 255);
        else s.px(x, y, 44 + n, 214 + n, 92 + n, 255, 0.74, 70, 0, 118, 255);
      }
      break;
    }
    case 'smithing_table_top': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const rim = x === 0 || y === 0 || x === 15 || y === 15;
        const grid = x === 7 || y === 7;
        const n = (hash2(x, y, 505, 16) - 0.5) * 12;
        if (rim) s.px(x, y, 52 + n, 54 + n, 68 + n, 255, 0.72, 128, 0, 140, 235);
        else if (grid) s.px(x, y, 34 + n, 36 + n, 46 + n, 255, 0.40, 160, 0, 120, 200);
        else s.px(x, y, 68 + n, 70 + n, 86 + n, 255, 0.65, 135, 0, 145, 250);
      }
      break;
    }
    case 'smithing_table_front':
    case 'smithing_table_side': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const n = (hash2(x, y, 506, 16) - 0.5) * 14;
        if (y < 4) {
          s.px(x, y, 62 + n, 64 + n, 80 + n, 255, 0.78, 128, 0, 142, 250);
        } else if (x === 0 || x === 15 || y === 15) {
          s.px(x, y, 54 + n, 38 + n, 30 + n, 255, 0.45, 210, 0, 0, 215);
        } else if (name === 'smithing_table_front' && y >= 6 && y <= 12 && x >= 4 && x <= 11 && (y >= 10 || (x >= 6 && x <= 9))) {
          s.px(x, y, 162, 168, 178, 255, 0.85, 105, 0, 155, 255);
        } else {
          s.px(x, y, 78 + n, 52 + n, 42 + n, 255, 0.58, 204, 0, 0, 245);
        }
      }
      break;
    }
    case 'shulker_box_top': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const rim = x === 0 || y === 0 || x === 15 || y === 15;
        const inner = x >= 4 && x <= 11 && y >= 4 && y <= 11 && (x === 4 || x === 11 || y === 4 || y === 11);
        const n = (hash2(x, y, 507, 16) - 0.5) * 10;
        if (rim) s.px(x, y, 118 + n, 76 + n, 122 + n, 255, 0.52, 205, 0, 0, 215);
        else if (inner) s.px(x, y, 134 + n, 92 + n, 138 + n, 255, 0.46, 202, 0, 0, 225);
        else s.px(x, y, 158 + n, 108 + n, 158 + n, 255, 0.72, 192, 0, 0, 252);
      }
      break;
    }
    case 'shulker_box_side': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const rim = x === 0 || x === 15 || y === 0 || y === 15;
        const lidSeam = y === 7 || y === 8;
        const n = (hash2(x, y, 508, 16) - 0.5) * 10;
        if (lidSeam) s.px(x, y, 104 + n, 64 + n, 108 + n, 255, 0.34, 218, 0, 0, 195);
        else if (rim) s.px(x, y, 122 + n, 78 + n, 126 + n, 255, 0.54, 204, 0, 0, 220);
        else s.px(x, y, 152 + n, 104 + n, 152 + n, 255, 0.72, 192, 0, 0, 252);
      }
      break;
    }
    case 'beacon': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const rim = x === 0 || y === 0 || x === 15 || y === 15;
        const innerCore = x >= 4 && x <= 11 && y >= 4 && y <= 11;
        if (rim) s.px(x, y, 196, 236, 246, 210, 0.75, 42, 60, 0, 255);
        else if (innerCore) s.px(x, y, 146, 250, 246, 255, 0.90, 28, 255, 0, 255);
        else s.px(x, y, 92, 204, 214, 150, 0.65, 36, 175, 0, 255);
      }
      break;
    }
    case 'end_rod': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const base = y >= 13;
        if (base) s.px(x, y, 148, 106, 152, 255, 0.62, 185, 0, 0, 240);
        else s.px(x, y, 250, 248, 232, 255, 0.85, 45, 255, 0, 255);
      }
      break;
    }
    case 'wither_skull': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const eye = (y >= 6 && y <= 8) && ((x >= 3 && x <= 5) || (x >= 10 && x <= 12));
        const nose = y >= 9 && y <= 10 && x >= 7 && x <= 8;
        const teeth = y >= 12 && y <= 13 && x >= 4 && x <= 11 && x % 2 === 0;
        const n = (hash2(x, y, 509, 16) - 0.5) * 14;
        if (eye || nose || teeth) s.px(x, y, 14, 14, 16, 255, 0.25, 235, 0, 0, 185);
        else s.px(x, y, 56 + n, 52 + n, 58 + n, 255, 0.72, 200, 0, 0, 248);
      }
      break;
    }
    // 0.3 pre-release Living World 1.18-1.21 Procedural Tiles
    case 'deepslate_top': {
      drawStoneBase(s, 610, [[66, 68, 76], [76, 78, 88], [86, 88, 98], [98, 100, 110], [54, 56, 64]], 228);
      break;
    }
    case 'deepslate_side': {
      drawStoneBase(s, 611, [[62, 64, 72], [74, 76, 84], [84, 86, 96], [96, 98, 108], [52, 54, 62]], 228);
      for (let y = 0; y < 16; y += 4) for (let x = 0; x < 16; x++) s.blend(x, y, 42, 44, 50, 0.35, 0.34, 212);
      break;
    }
    case 'deepslate_bricks': {
      drawStoneBase(s, 612, [[64, 66, 74], [76, 78, 86], [88, 90, 98], [96, 98, 108], [56, 58, 66]], 224);
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const mortar = (y % 8 === 0) || ((y < 8 ? x : x + 4) % 8 === 0);
          if (mortar) s.px(x, y, 40, 42, 48, 255, 0.25, 240, 0, 0, 180);
        }
      }
      break;
    }
    case 'reinforced_deepslate_top': {
      drawStoneBase(s, 613, [[58, 66, 70], [68, 76, 80], [82, 92, 96], [96, 106, 108], [48, 56, 58]], 210);
      for (let i = 0; i < 16; i++) {
        s.px(i, 0, 134, 146, 128, 255, 0.72, 190);
        s.px(i, 15, 134, 146, 128, 255, 0.72, 190);
        s.px(0, i, 134, 146, 128, 255, 0.72, 190);
        s.px(15, i, 134, 146, 128, 255, 0.72, 190);
      }
      break;
    }
    case 'reinforced_deepslate_side': {
      drawStoneBase(s, 614, [[50, 56, 60], [62, 68, 72], [74, 82, 84], [86, 94, 96], [42, 46, 50]], 205);
      for (let x = 0; x < 16; x++) { s.px(x, 0, 138, 148, 126, 255, 0.76, 188); s.px(x, 1, 108, 120, 104, 255, 0.65, 198); }
      for (const bx of [2, 13]) for (let y = 3; y < 14; y++) s.px(bx, y, 128, 140, 124, 255, 0.7, 192);
      break;
    }
    case 'deepslate_coal_ore':
    case 'deepslate_iron_ore':
    case 'deepslate_gold_ore':
    case 'deepslate_diamond_ore':
    case 'deepslate_redstone_ore':
    case 'deepslate_lapis_ore': {
      drawStoneBase(s, 615 + name.length, [[62, 64, 72], [74, 76, 84], [84, 86, 96], [94, 96, 106], [52, 54, 62]], 228);
      const oreCols = {
        deepslate_coal_ore: [28, 28, 34, 0],
        deepslate_iron_ore: [204, 168, 144, 0],
        deepslate_gold_ore: [248, 206, 62, 24],
        deepslate_diamond_ore: [84, 238, 234, 48],
        deepslate_redstone_ore: [228, 42, 34, 96],
        deepslate_lapis_ore: [44, 88, 212, 16],
      }[name];
      const rngO = seededRand(640 + name.charCodeAt(10) * 13);
      for (let i = 0; i < 6; i++) {
        const ox = 1 + Math.floor(rngO() * 12);
        const oy = 1 + Math.floor(rngO() * 12);
        s.px(ox, oy, oreCols[0], oreCols[1], oreCols[2], 255, 0.82, 140, oreCols[3], 120, 255);
        s.px(ox + 1, oy, oreCols[0] * 0.82, oreCols[1] * 0.82, oreCols[2] * 0.82, 255, 0.72, 155, oreCols[3] * 0.7, 100, 245);
        s.px(ox, oy + 1, Math.min(255, oreCols[0] + 28), Math.min(255, oreCols[1] + 28), Math.min(255, oreCols[2] + 28), 255, 0.88, 128, oreCols[3], 130, 255);
      }
      break;
    }
    case 'moss_block': {
      drawStoneBase(s, 622, [[76, 118, 44], [88, 132, 52], [98, 146, 58], [112, 158, 66], [64, 100, 36]], 242);
      break;
    }
    case 'glow_berries_vine': {
      for (let y = 0; y < 16; y++) {
        const sway = Math.round(Math.sin(y * 0.55));
        s.px(7 + sway, y, 64, 124, 42, 255, 0.55, 224, 0, 195);
        s.px(8 + sway, y, 78, 144, 52, 255, 0.6, 224, 0, 195);
      }
      for (const [bx, by] of [[5, 4], [10, 8], [6, 12], [9, 14]]) {
        s.rect(bx, by, 2, 2, 252, 188, 54, 255, 0.78, 110, 255, 0, 255);
      }
      break;
    }
    case 'dripstone_block': {
      drawStoneBase(s, 624, [[118, 94, 78], [134, 108, 90], [148, 120, 102], [160, 132, 112], [104, 82, 68]], 230);
      break;
    }
    case 'pointed_dripstone': {
      drawStoneBase(s, 625, [[122, 98, 82], [138, 112, 94], [152, 124, 104], [166, 138, 118], [108, 86, 72]], 228);
      break;
    }
    case 'sculk': {
      drawStoneBase(s, 626, [[8, 22, 28], [12, 32, 40], [16, 42, 50], [22, 56, 66], [6, 16, 22]], 210);
      const rngS = seededRand(627);
      for (let i = 0; i < 18; i++) {
        s.px(Math.floor(rngS() * 16), Math.floor(rngS() * 16), 34, 214, 222, 255, 0.65, 130, 180, 0, 255);
      }
      break;
    }
    case 'sculk_vein': {
      const rngS = seededRand(628);
      for (let i = 0; i < 42; i++) {
        const x = Math.floor(rngS() * 16), y = Math.floor(rngS() * 16);
        s.px(x, y, rngS() < 0.45 ? 42 : 16, rngS() < 0.45 ? 218 : 68, rngS() < 0.45 ? 228 : 82, 255, 0.55, 150, 140);
      }
      break;
    }
    case 'sculk_sensor': {
      drawStoneBase(s, 629, [[10, 28, 34], [14, 42, 50], [20, 58, 68], [26, 72, 82], [8, 20, 26]], 190);
      for (let x = 2; x < 14; x++) { s.px(x, 2, 48, 226, 232, 255, 0.72, 120, 220); s.px(x, 13, 48, 226, 232, 255, 0.72, 120, 220); }
      s.rect(6, 6, 4, 4, 62, 246, 250, 255, 0.85, 100, 255);
      break;
    }
    case 'sculk_shrieker': {
      drawStoneBase(s, 630, [[8, 22, 28], [16, 40, 48], [28, 64, 72], [208, 212, 198], [10, 26, 32]], 196);
      s.rect(4, 4, 8, 8, 24, 158, 172, 255, 0.55, 120, 195);
      s.rect(6, 6, 4, 4, 12, 34, 44, 255, 0.35, 160, 80);
      break;
    }
    case 'soul_lantern': {
      s.rect(4, 3, 8, 10, 52, 56, 66, 255, 0.7, 130, 0, 140);
      s.rect(5, 4, 6, 8, 72, 232, 246, 255, 0.82, 80, 255, 0);
      s.rect(6, 6, 4, 4, 178, 255, 255, 255, 0.9, 60, 255, 0);
      s.rect(6, 1, 4, 2, 72, 76, 88, 255, 0.75, 130, 0, 140);
      break;
    }
    case 'kelp': {
      for (let y = 0; y < 16; y++) {
        const sx = Math.round(Math.sin(y * 0.65) * 1.4);
        s.rect(6 + sx, y, 4, 1, y % 3 === 0 ? 52 : 68, y % 3 === 0 ? 114 : 138, 38, 255, 0.55, 210, 0, 195);
      }
      break;
    }
    case 'seagrass': {
      for (const bx of [3, 6, 10, 12]) {
        const h = 7 + (bx % 5);
        for (let y = 15; y >= 15 - h; y--) {
          s.px(bx + ((y >> 2) & 1), y, 48, 144, 64, 255, 0.55, 215, 0, 195);
        }
      }
      break;
    }
    case 'coral_pink': drawStoneBase(s, 635, [[204, 86, 144], [224, 106, 166], [238, 128, 184], [182, 68, 126], [244, 154, 198]], 218); break;
    case 'coral_blue': drawStoneBase(s, 636, [[42, 86, 204], [58, 106, 224], [74, 128, 238], [32, 68, 178], [98, 152, 246]], 218); break;
    case 'coral_yellow': drawStoneBase(s, 637, [[218, 184, 42], [234, 202, 58], [246, 218, 78], [192, 156, 28], [252, 232, 108]], 218); break;
    case 'coral_red': drawStoneBase(s, 638, [[192, 48, 52], [216, 62, 66], [234, 78, 82], [164, 34, 38], [246, 106, 102]], 218); break;
    case 'coral_fan': {
      for (const [x, y, h] of [[3, 15, 8], [6, 15, 11], [9, 15, 11], [12, 15, 8]]) {
        for (let k = 0; k < h; k++) s.px(x, y - k, 242, 118, 178, 255, 0.65, 205, 0, 180);
      }
      s.rect(3, 12, 10, 3, 228, 92, 158, 255, 0.6, 210);
      break;
    }
    case 'prismarine': {
      drawStoneBase(s, 640, [[82, 148, 138], [96, 168, 156], [114, 184, 172], [68, 128, 122], [130, 198, 184]], 205);
      for (let i = 0; i < 16; i += 4) for (let x = 0; x < 16; x += 5) s.blend(x, i, 56, 112, 106, 0.35, 0.35);
      break;
    }
    case 'dark_prismarine': {
      drawStoneBase(s, 641, [[38, 68, 66], [48, 82, 78], [58, 96, 92], [32, 56, 54], [70, 112, 108]], 200);
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if ((x % 4 === 0) || (y % 4 === 0)) s.blend(x, y, 22, 42, 40, 0.4, 0.32, 190);
      break;
    }
    case 'sponge': {
      drawStoneBase(s, 642, [[196, 190, 68], [212, 204, 78], [224, 216, 92], [166, 156, 48], [234, 226, 110]], 240);
      for (const [px, py] of [[3, 3], [11, 2], [7, 8], [2, 12], [12, 11], [9, 5]]) s.rect(px, py, 2, 2, 136, 124, 34, 255, 0.25, 248, 0, 0, 170);
      break;
    }
    case 'crimson_nylium_top': drawStoneBase(s, 645, [[122, 26, 28], [148, 34, 36], [168, 42, 46], [102, 20, 22], [186, 56, 54]], 222); break;
    case 'crimson_nylium_side': {
      drawStoneBase(s, 646, [[92, 34, 32], [104, 38, 36], [116, 44, 42], [78, 28, 26], [128, 48, 46]], 228);
      for (let x = 0; x < 16; x++) {
        const d = 3 + (x * 7 % 4);
        for (let y = 0; y < d; y++) s.px(x, y, 158, 36, 38, 255, 0.65, 218);
      }
      break;
    }
    case 'warped_nylium_top': drawStoneBase(s, 647, [[26, 112, 108], [34, 136, 130], [44, 158, 150], [22, 92, 88], [58, 178, 166]], 222); break;
    case 'warped_nylium_side': {
      drawStoneBase(s, 648, [[92, 34, 32], [104, 38, 36], [116, 44, 42], [78, 28, 26], [128, 48, 46]], 228);
      for (let x = 0; x < 16; x++) {
        const d = 3 + (x * 5 % 4);
        for (let y = 0; y < d; y++) s.px(x, y, 36, 150, 142, 255, 0.65, 218);
      }
      break;
    }
    case 'crimson_stem_top': drawStoneBase(s, 649, [[104, 46, 62], [124, 56, 74], [84, 34, 48], [142, 66, 86], [70, 26, 38]], 224); break;
    case 'crimson_stem_side': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const band = ((x + Math.floor(y / 3)) % 4 === 0);
        s.px(x, y, band ? 152 : 96, band ? 54 : 36, band ? 76 : 52, 255, band ? 0.62 : 0.42, 224);
      }
      break;
    }
    case 'warped_stem_top': drawStoneBase(s, 650, [[34, 108, 104], [46, 130, 124], [24, 82, 80], [58, 148, 140], [20, 68, 66]], 224); break;
    case 'warped_stem_side': {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const band = ((x + Math.floor(y / 3)) % 4 === 0);
        s.px(x, y, band ? 48 : 30, band ? 158 : 94, band ? 148 : 92, 255, band ? 0.62 : 0.42, 224);
      }
      break;
    }
    case 'warped_wart_block': drawStoneBase(s, 651, [[16, 118, 118], [22, 140, 136], [28, 158, 152], [14, 96, 98], [40, 174, 166]], 230); break;
    case 'shroomlight': {
      drawStoneBase(s, 652, [[242, 148, 54], [252, 178, 72], [255, 208, 104], [220, 122, 40], [255, 232, 148]], 140);
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) s.emissive[(s.oy + y) * ATLAS_PX + (s.ox + x)] = 255;
      break;
    }
    case 'soul_soil': drawStoneBase(s, 653, [[62, 48, 40], [74, 58, 48], [86, 66, 56], [52, 40, 34], [96, 76, 64]], 240); break;
    case 'blackstone': drawStoneBase(s, 654, [[36, 32, 38], [46, 42, 48], [56, 52, 60], [66, 60, 68], [28, 24, 30]], 228); break;
    case 'gilded_blackstone': {
      drawStoneBase(s, 655, [[38, 34, 40], [48, 44, 50], [58, 54, 62], [30, 26, 32], [68, 62, 70]], 220);
      for (const [gx, gy] of [[2, 3], [8, 2], [5, 9], [12, 7], [3, 13], [11, 12]]) {
        s.rect(gx, gy, 2, 2, 244, 198, 52, 255, 0.85, 110, 48, 180);
      }
      break;
    }
    case 'bone_block_top': drawStoneBase(s, 656, [[218, 212, 192], [230, 224, 206], [198, 192, 174], [240, 234, 218], [184, 178, 160]], 220); break;
    case 'bone_block_side': {
      drawStoneBase(s, 657, [[218, 212, 192], [230, 224, 206], [202, 196, 178], [238, 232, 216], [192, 186, 168]], 220);
      for (let y = 0; y < 16; y++) { s.blend(4, y, 176, 168, 148, 0.45, 0.36); s.blend(11, y, 176, 168, 148, 0.45, 0.36); }
      break;
    }
    case 'jungle_log_top': drawStoneBase(s, 658, [[142, 108, 68], [162, 126, 82], [118, 86, 52], [86, 66, 36], [174, 138, 92]], 228); break;
    case 'jungle_log_side': drawStoneBase(s, 659, [[76, 60, 32], [88, 70, 38], [64, 52, 28], [102, 82, 46], [56, 46, 24]], 234); break;
    case 'jungle_leaves': drawStoneBase(s, 660, [[118, 164, 84], [136, 184, 96], [154, 202, 112], [96, 138, 68], [172, 218, 128]], 215); break;
    case 'bamboo': {
      drawStoneBase(s, 661, [[92, 142, 44], [108, 164, 52], [124, 182, 62], [78, 122, 36], [142, 198, 76]], 208);
      for (const y of [4, 10, 15]) for (let x = 0; x < 16; x++) s.blend(x, y, 64, 96, 26, 0.5, 0.35);
      break;
    }
    case 'acacia_log_top': drawStoneBase(s, 662, [[168, 98, 56], [186, 112, 68], [138, 78, 44], [106, 100, 92], [198, 122, 78]], 228); break;
    case 'acacia_log_side': drawStoneBase(s, 663, [[96, 92, 84], [112, 106, 96], [82, 78, 72], [124, 118, 108], [68, 64, 58]], 232); break;
    case 'acacia_leaves': drawStoneBase(s, 664, [[132, 168, 98], [148, 184, 112], [164, 198, 124], [114, 146, 82], [180, 212, 140]], 218); break;
    case 'red_sand': drawStoneBase(s, 665, [[184, 102, 48], [198, 112, 54], [212, 126, 62], [170, 92, 42], [224, 138, 72]], 236); break;
    case 'terracotta': drawStoneBase(s, 666, [[146, 88, 64], [156, 94, 68], [164, 102, 74], [134, 80, 58], [172, 110, 80]], 228); break;
    case 'orange_terracotta': drawStoneBase(s, 667, [[156, 80, 36], [168, 88, 40], [180, 98, 46], [142, 72, 30], [190, 106, 52]], 228); break;
    case 'yellow_terracotta': drawStoneBase(s, 668, [[180, 130, 36], [192, 140, 42], [204, 152, 50], [164, 116, 30], [214, 162, 58]], 228); break;
    case 'red_terracotta': drawStoneBase(s, 669, [[136, 58, 46], [148, 64, 52], [160, 72, 58], [122, 50, 40], [170, 80, 64]], 228); break;
    case 'cherry_log_top': drawStoneBase(s, 670, [[216, 158, 148], [228, 174, 164], [182, 122, 118], [76, 48, 56], [238, 188, 178]], 226); break;
    case 'cherry_log_side': {
      drawStoneBase(s, 671, [[56, 36, 44], [68, 44, 54], [80, 52, 62], [46, 28, 36], [92, 60, 72]], 230);
      for (const [hx, hy] of [[3, 2], [9, 6], [2, 10], [11, 13]]) s.rect(hx, hy, 4, 1, 126, 86, 98, 255, 0.65, 224);
      break;
    }
    case 'cherry_leaves': {
      drawStoneBase(s, 672, [[242, 164, 198], [248, 184, 212], [252, 206, 226], [224, 134, 176], [255, 224, 238]], 218);
      for (let i = 0; i < 6; i++) s.px((i * 5 + 2) % 16, (i * 7 + 1) % 16, 255, 232, 244, 255, 0.85, 190, 0, 195);
      break;
    }
    case 'cherry_planks': {
      drawStoneBase(s, 673, [[222, 162, 158], [232, 176, 172], [210, 148, 144], [240, 188, 184], [198, 136, 134]], 218);
      for (let y = 0; y < 16; y += 4) for (let x = 0; x < 16; x++) s.blend(x, y, 162, 102, 102, 0.42, 0.34, 202);
      break;
    }
    case 'pink_petals': {
      for (const [px, py] of [[2, 12], [5, 10], [8, 13], [11, 11], [13, 14], [4, 14], [9, 11]]) {
        s.rect(px, py, 2, 2, 248, 176, 208, 255, 0.62, 200, 0, 185);
        s.px(px, py, 255, 218, 236, 255, 0.72, 190, 0, 185);
      }
      break;
    }
    default:
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const m = ((x >> 3) ^ (y >> 3)) & 1;
          s.px(x, y, m ? 255 : 24, 0, m ? 255 : 24, 255, 0.5, 220, 0, 0, 255);
        }
      }
      break;
  }
}

export function collectAllTileNames() {
  const names = new Set();
  for (const def of Object.values(BLOCK_DEFS)) {
    if (!def.textures) continue;
    for (const v of Object.values(def.textures)) {
      if (v) names.add(v);
    }
  }
  names.add('grass_side_overlay');
  return Array.from(names);
}

// Sobel height-to-normal generator wrapping seamlessly inside each 16x16 tile
function buildNormalAndPbr(tileMap, surface) {
  const normalData = new Uint8ClampedArray(ATLAS_PX * ATLAS_PX * 4);
  const pbrData = new Uint8ClampedArray(ATLAS_PX * ATLAS_PX * 4);
  const strength = 2.6;

  for (const { col, row } of tileMap.values()) {
    const ox = col * TILE_SIZE;
    const oy = row * TILE_SIZE;
    const hAt = (lx, ly) => {
      const wx = ((lx % 16) + 16) % 16;
      const wy = ((ly % 16) + 16) % 16;
      return surface.height[(oy + wy) * ATLAS_PX + (ox + wx)];
    };

    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const tl = hAt(x - 1, y - 1), tc = hAt(x, y - 1), tr = hAt(x + 1, y - 1);
        const ml = hAt(x - 1, y), mr = hAt(x + 1, y);
        const bl = hAt(x - 1, y + 1), bc = hAt(x, y + 1), br = hAt(x + 1, y + 1);
        // Right-handed tangent space (+X right, +Y up on UV, +Z out)
        const dx = (tr + 2 * mr + br) - (tl + 2 * ml + bl);
        const dy = (bl + 2 * bc + br) - (tl + 2 * tc + tr);
        let nx = -dx * strength;
        let ny = dy * strength;
        let nz = 1.0;
        const len = Math.hypot(nx, ny, nz) || 1;
        nx /= len; ny /= len; nz /= len;

        const i = (oy + y) * ATLAS_PX + (ox + x);
        const i4 = i * 4;
        normalData[i4] = clamp255((nx * 0.5 + 0.5) * 255);
        normalData[i4 + 1] = clamp255((ny * 0.5 + 0.5) * 255);
        normalData[i4 + 2] = clamp255((nz * 0.5 + 0.5) * 255);
        normalData[i4 + 3] = 255;

        pbrData[i4] = surface.rough[i];
        pbrData[i4 + 1] = surface.emissive[i];
        pbrData[i4 + 2] = surface.special[i];
        pbrData[i4 + 3] = surface.ao[i];
      }
    }
  }
  return { normalData, pbrData };
}

function makeCanvasFromRGBA(data) {
  const c = document.createElement('canvas');
  c.width = ATLAS_PX;
  c.height = ATLAS_PX;
  const ctx = c.getContext('2d');
  ctx.putImageData(new ImageData(data, ATLAS_PX, ATLAS_PX), 0, 0);
  return c;
}

// ---------- HIGH-CRAFT 16x16 ITEM SPRITES (OUTLINED, SHADED, SPECULAR) ----------

function renderItemPixels16(id) {
  const grid = Array.from({ length: 16 }, () => new Array(16).fill(null));
  const set = (x, y, hex) => {
    if (x >= 0 && x < 16 && y >= 0 && y < 16) grid[y][x] = hex;
  };
  const rect = (x, y, w, h, hex) => {
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) set(x + dx, y + dy, hex);
  };

  const matPal = {
    wood: { hi: '#d4a66a', mid: '#a87a42', lo: '#785228', out: '#462d16' },
    stone: { hi: '#c2c6cc', mid: '#92969c', lo: '#666a70', out: '#36383e' },
    iron: { hi: '#f6f8fb', mid: '#d0d6dc', lo: '#929aa4', out: '#40464e' },
    diamond: { hi: '#c8ffff', mid: '#52e8e2', lo: '#24aba8', out: '#15595e' },
    netherite: { hi: '#827886', mid: '#574e59', lo: '#3b353c', out: '#221d24' },
    gold: { hi: '#fff288', mid: '#f2c230', lo: '#b88418', out: '#5a3a08' },
  };

  const addOutline = (color) => {
    const copy = grid.map((r) => [...r]);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        if (copy[y][x]) continue;
        if ((x > 0 && copy[y][x - 1]) || (x < 15 && copy[y][x + 1]) || (y > 0 && copy[y - 1][x]) || (y < 15 && copy[y + 1][x])) {
          grid[y][x] = color;
        }
      }
    }
  };

  const drawTool = (type, mat) => {
    const p = matPal[mat];
    // Rich diagonal wooden handle with shading
    for (let i = 3; i <= 10; i++) {
      set(i, 15 - i, i % 2 === 0 ? '#8c6132' : '#a87840');
      if (i > 3 && i < 10) set(i, 16 - i, '#5f3f1e');
    }
    if (type === 'pickaxe') {
      // Classic arched pickaxe blade with specular crest & shadowed edge
      rect(6, 2, 6, 1, p.hi);
      rect(5, 3, 2, 1, p.mid);
      rect(7, 3, 4, 1, p.mid);
      rect(11, 2, 2, 2, p.hi);
      rect(11, 4, 2, 4, p.mid);
      rect(12, 4, 1, 5, p.lo);
      rect(11, 8, 2, 2, p.lo);
      set(12, 3, p.hi);
      set(4, 4, p.lo);
      set(10, 9, p.lo);
    } else if (type === 'axe') {
      rect(7, 2, 4, 1, p.hi);
      rect(6, 3, 5, 2, p.mid);
      rect(8, 5, 3, 2, p.mid);
      rect(9, 7, 2, 1, p.lo);
      rect(11, 2, 1, 4, p.hi);
      rect(12, 3, 1, 3, p.lo);
      set(6, 4, p.lo);
    } else if (type === 'shovel') {
      rect(10, 2, 3, 3, p.mid);
      rect(10, 1, 2, 1, p.hi);
      set(11, 1, p.hi);
      set(12, 2, p.hi);
      set(13, 2, p.lo);
      set(12, 4, p.lo);
    } else if (type === 'sword') {
      // Guard & pommel
      set(2, 13, '#4c3217');
      set(3, 12, '#8c6132');
      set(4, 11, '#a87840');
      rect(4, 8, 2, 1, p.lo);
      rect(5, 9, 2, 1, '#684624');
      rect(6, 10, 1, 2, p.lo);
      // Tapered gleaming blade
      for (let i = 6; i <= 12; i++) {
        set(i, 15 - i, p.hi);
        set(i + 1, 15 - i, p.mid);
        set(i + 1, 16 - i, p.lo);
      }
      set(13, 2, p.hi);
      set(14, 1, p.hi);
    }
    addOutline(p.out);
  };

  const name = ITEM_DEFS[id]?.name || '';
  const pickMat = () => name.startsWith('Wood') ? 'wood' : name.startsWith('Stone') ? 'stone' : name.startsWith('Iron') ? 'iron' : name.startsWith('Gold') ? 'gold' : name.startsWith('Netherite') ? 'netherite' : 'diamond';
  if (name.includes('Pickaxe')) {
    drawTool('pickaxe', pickMat());
    return grid;
  }
  if (name.includes('Axe')) {
    drawTool('axe', pickMat());
    return grid;
  }
  if (name.includes('Shovel')) {
    drawTool('shovel', pickMat());
    return grid;
  }
  if (name.includes('Sword')) {
    drawTool('sword', pickMat());
    return grid;
  }
  if (name.includes('Hoe')) {
    const p = matPal[pickMat()];
    for (let i = 3; i <= 11; i++) set(i, 15 - i, i % 2 === 0 ? '#8c6132' : '#a87840');
    rect(7, 3, 6, 2, p.mid); rect(8, 2, 5, 1, p.hi); rect(11, 5, 2, 2, p.lo);
    addOutline(p.out);
    return grid;
  }
  if (name.includes('Helmet') || name.includes('Chestplate') || name.includes('Leggings') || name.includes('Boots')) {
    const p = name.startsWith('Iron') ? matPal.iron : name.startsWith('Gold') ? matPal.gold : name.startsWith('Netherite') ? matPal.netherite : matPal.diamond;
    if (name.includes('Helmet')) {
      rect(3, 4, 10, 5, p.mid); rect(4, 3, 8, 2, p.hi); rect(3, 8, 3, 3, p.lo); rect(10, 8, 3, 3, p.lo); rect(5, 7, 6, 2, p.lo);
    } else if (name.includes('Chestplate')) {
      rect(2, 3, 4, 4, p.hi); rect(10, 3, 4, 4, p.mid); rect(4, 5, 8, 8, p.mid); rect(5, 5, 6, 2, p.hi); rect(5, 11, 6, 2, p.lo);
    } else if (name.includes('Leggings')) {
      rect(4, 3, 8, 4, p.hi); rect(4, 7, 3, 6, p.mid); rect(9, 7, 3, 6, p.lo); rect(4, 3, 8, 1, p.lo);
    } else {
      rect(3, 7, 4, 5, p.mid); rect(9, 7, 4, 5, p.mid); rect(2, 11, 5, 2, p.lo); rect(9, 11, 5, 2, p.lo); set(3, 7, p.hi); set(9, 7, p.hi);
    }
    addOutline(p.out);
    return grid;
  }

  switch (id) {
    case ITEM.STICK:
      for (let i = 3; i <= 12; i++) {
        set(i, 15 - i, i % 2 === 0 ? '#8c6132' : '#ab7b42');
      }
      addOutline('#3b2511');
      break;
    case ITEM.COAL:
    case ITEM.CHARCOAL:
      rect(4, 4, 8, 8, '#26262c'); rect(5, 3, 6, 10, '#36363e'); rect(6, 5, 2, 2, '#62626e'); rect(8, 9, 3, 2, '#1a1a1f');
      addOutline('#0c0c0f');
      break;
    case ITEM.IRON_INGOT:
      rect(3, 6, 10, 4, '#cfd5dc'); rect(4, 5, 8, 2, '#f8fafc'); rect(3, 10, 10, 1, '#848b94');
      addOutline('#343940');
      break;
    case ITEM.GOLD_INGOT:
      rect(3, 6, 10, 4, '#f2be2e'); rect(4, 5, 8, 2, '#fff496'); rect(3, 10, 10, 1, '#b67d14');
      addOutline('#4d3006');
      break;
    case ITEM.DIAMOND:
      rect(5, 3, 6, 10, '#4beae4'); rect(3, 5, 10, 6, '#2ec2c0'); rect(6, 4, 3, 3, '#d4ffff'); rect(8, 9, 3, 3, '#1e8a92');
      addOutline('#0c444c');
      break;
    case ITEM.EMERALD:
      rect(5, 3, 6, 10, '#2cd858'); rect(4, 5, 8, 6, '#1fa644'); rect(6, 4, 2, 3, '#bcffcc');
      addOutline('#0c421c');
      break;
    case ITEM.REDSTONE:
    case ITEM.GLOWSTONE_DUST:
      rect(5, 6, 6, 6, id === ITEM.REDSTONE ? '#d82222' : '#f4cf4a');
      rect(4, 8, 8, 3, id === ITEM.REDSTONE ? '#ff5448' : '#fff08e');
      addOutline(id === ITEM.REDSTONE ? '#4e0a0a' : '#634808');
      break;
    case ITEM.APPLE:
      rect(7, 2, 2, 2, '#6c4922'); set(9, 2, '#4ea232'); set(10, 3, '#64bc42');
      rect(4, 4, 8, 8, '#d22424'); rect(5, 5, 6, 6, '#e63430'); rect(5, 5, 2, 2, '#ff9892'); rect(8, 10, 3, 2, '#9a1414');
      addOutline('#460c0c');
      break;
    case ITEM.BREAD:
      rect(2, 6, 12, 5, '#c68a32'); rect(3, 5, 10, 2, '#e8ae54'); rect(5, 6, 1, 2, '#7c5018'); rect(9, 6, 1, 2, '#7c5018');
      addOutline('#4c2e0c');
      break;
    case ITEM.RAW_PORK:
    case ITEM.COOKED_PORK:
    case ITEM.RAW_BEEF:
    case ITEM.COOKED_BEEF:
    case ITEM.RAW_CHICKEN:
    case ITEM.COOKED_CHICKEN:
    case ITEM.ROTTEN_FLESH: {
      const col = id === ITEM.RAW_PORK ? '#f29ea0' : id === ITEM.COOKED_PORK ? '#b66e46' : id === ITEM.RAW_BEEF ? '#c23e3e' : id === ITEM.COOKED_BEEF ? '#6c3e26' : id === ITEM.ROTTEN_FLESH ? '#6c7c32' : '#f2c89c';
      rect(3, 5, 10, 6, col); rect(5, 4, 6, 8, col); rect(5, 6, 2, 2, '#ffe8e0');
      addOutline('#341612');
      break;
    }
    case ITEM.BUCKET:
    case ITEM.WATER_BUCKET:
    case ITEM.LAVA_BUCKET:
      rect(3, 4, 10, 9, '#b8bec6'); rect(4, 5, 8, 7, '#7e848c');
      if (id === ITEM.WATER_BUCKET) rect(4, 5, 8, 4, '#2c82f4');
      if (id === ITEM.LAVA_BUCKET) rect(4, 5, 8, 4, '#ff7218');
      addOutline('#30343a');
      break;
    case ITEM.WHEAT:
      for (let i = 3; i < 13; i += 3) { rect(i, 4, 2, 8, '#e6b834'); rect(i + 1, 3, 1, 2, '#fce268'); }
      addOutline('#58420c');
      break;
    case ITEM.GUNPOWDER:
      rect(4, 7, 8, 5, '#525256'); rect(6, 5, 4, 2, '#7e7e86');
      addOutline('#1f1f24');
      break;
    case ITEM.BONE:
      rect(4, 7, 8, 2, '#e6e4d8'); rect(3, 6, 2, 4, '#f8f6ec'); rect(11, 6, 2, 4, '#f8f6ec');
      addOutline('#6c685c');
      break;
    case ITEM.STRING:
      rect(5, 4, 6, 2, '#ececec'); rect(4, 6, 2, 5, '#d2d2d2'); rect(6, 9, 5, 2, '#f4f4f4');
      addOutline('#646464');
      break;
    case ITEM.FEATHER:
      rect(4, 11, 2, 2, '#d8d8d2'); rect(6, 7, 4, 4, '#f8f8f4'); rect(8, 3, 4, 5, '#ecece6');
      addOutline('#686862');
      break;
    case ITEM.FLINT:
      rect(5, 4, 6, 8, '#38383e'); rect(4, 7, 8, 4, '#56565e');
      addOutline('#141418');
      break;
    case ITEM.FLINT_AND_STEEL: {
      // Crisp Minecraft Flint & Steel: dark faceted flint (bottom-left) + curved silver striker (top-right)
      const f = '#303138', f2 = '#494b54', f3 = '#626570';
      const s1 = '#9aa3ad', s2 = '#cbd3dc', s3 = '#eef3f8';
      // Flint piece (bottom-left diagonal)
      rect(3, 10, 4, 3, f); rect(4, 9, 4, 3, f2); rect(5, 8, 2, 2, f3);
      rect(4, 11, 2, 1, f);
      // Curved steel striker C-loop (top-right)
      rect(7, 3, 5, 2, s2); rect(6, 4, 2, 3, s2); rect(11, 4, 2, 4, s1);
      rect(10, 7, 2, 2, s2); rect(8, 8, 3, 2, s1);
      rect(8, 3, 3, 1, s3); rect(11, 4, 1, 2, s3);
      // Tiny spark glint in center gap
      set(8, 6, '#ffcf5c'); set(9, 5, '#ff8f2c');
      addOutline('#1b1c20');
      break;
    }
    case ITEM.BRICK:
      rect(2, 5, 12, 6, '#a44a38'); rect(3, 6, 10, 2, '#c6644e');
      addOutline('#481c14');
      break;
    case ITEM.CLAY_BALL:
      rect(4, 4, 8, 8, '#9aa2b2'); rect(5, 5, 3, 3, '#c8d0de');
      addOutline('#404652');
      break;
    case ITEM.BOOK:
      rect(4, 3, 8, 10, '#6e3c24'); rect(5, 4, 6, 8, '#eee8d8'); rect(4, 3, 2, 10, '#502818');
      addOutline('#28140c');
      break;
    case ITEM.PAPER:
      rect(4, 3, 8, 10, '#f4f2ec'); rect(5, 5, 6, 1, '#c8c4bc'); rect(5, 8, 6, 1, '#c8c4bc');
      addOutline('#7c7870');
      break;
    case ITEM.DYE_RED:
      rect(5, 5, 6, 7, '#dc2c2c'); addOutline('#4a0c0c');
      break;
    case ITEM.DYE_BLUE:
      rect(5, 5, 6, 7, '#2c68dc'); addOutline('#0c2052');
      break;
    case ITEM.MACE:
      for (let i = 3; i <= 10; i++) set(i, 15 - i, i % 2 === 0 ? '#6e7c8a' : '#8da0b2');
      rect(9, 2, 5, 5, '#646e78'); rect(10, 3, 3, 3, '#b8c8d8'); set(11, 4, '#56f2ee');
      rect(8, 3, 1, 3, '#464e56'); rect(10, 1, 3, 1, '#464e56');
      addOutline('#1d242c');
      break;
    case ITEM.SPYGLASS:
      for (let i = 3; i <= 11; i++) {
        const col = i >= 10 ? '#66c8e6' : (i % 3 === 0 ? '#f0ba38' : '#b87c24');
        rect(i, 14 - i, 2, 2, col);
      }
      set(12, 2, '#d4f8ff');
      addOutline('#3a240c');
      break;
    case ITEM.GOLDEN_APPLE:
      rect(7, 2, 2, 2, '#6c4922'); set(9, 2, '#4ea232');
      rect(4, 4, 8, 8, '#f0b828'); rect(5, 5, 6, 6, '#ffe052'); rect(5, 5, 2, 2, '#fff8c8');
      addOutline('#5c3c08');
      break;
    case ITEM.ENDER_PEARL:
      rect(5, 3, 6, 10, '#105450'); rect(3, 5, 10, 6, '#146862');
      rect(5, 5, 6, 6, '#26a89a'); rect(6, 5, 3, 3, '#7af5e4');
      addOutline('#082624');
      break;
    case ITEM.SLIME_BALL:
      rect(5, 4, 6, 8, '#66be48'); rect(4, 5, 8, 6, '#7ce058'); rect(6, 5, 2, 2, '#c8ffa8');
      addOutline('#264c1a');
      break;
    // Items
    case ITEM.WHEAT_SEEDS:
      set(4, 10, '#6aa832'); set(6, 9, '#88c842'); set(9, 10, '#6aa832'); set(11, 8, '#9cd856');
      set(5, 6, '#88c842'); set(8, 7, '#589426'); set(10, 11, '#589426');
      addOutline('#2c4c12');
      break;
    case ITEM.BONE_MEAL:
      rect(4, 6, 8, 6, '#eae8de'); rect(5, 4, 6, 9, '#f6f5ef'); set(6, 6, '#cfcdc2'); set(9, 9, '#cfcdc2');
      addOutline('#7c7a72');
      break;
    case ITEM.MILK_BUCKET:
      rect(3, 4, 10, 9, '#b8bec6'); rect(4, 5, 8, 7, '#7e848c'); rect(4, 5, 8, 4, '#f8faff');
      addOutline('#30343a');
      break;
    case ITEM.BOW:
      for (let i = 3; i <= 11; i++) set(i, 15 - i, '#a8a8a8'); // bowstring
      rect(3, 3, 2, 2, '#9a6e38'); rect(5, 2, 4, 2, '#b88648'); rect(9, 2, 3, 2, '#9a6e38');
      rect(2, 5, 2, 4, '#b88648'); rect(2, 9, 2, 3, '#7c5628');
      addOutline('#3b2410');
      break;
    case ITEM.ARROW:
      for (let i = 3; i <= 11; i++) set(i, 15 - i, '#9a6e38');
      rect(11, 2, 3, 3, '#c8d0d8'); rect(2, 11, 3, 3, '#f0eee8');
      addOutline('#383a40');
      break;
    case ITEM.SHIELD:
      rect(4, 2, 8, 12, '#a87a42'); rect(3, 3, 10, 10, '#8c6232');
      rect(3, 2, 10, 1, '#c8d0d8'); rect(3, 13, 10, 1, '#c8d0d8');
      rect(3, 3, 1, 10, '#c8d0d8'); rect(12, 3, 1, 10, '#c8d0d8');
      rect(7, 6, 2, 4, '#d8e0e8');
      addOutline('#34383e');
      break;
    case ITEM.SNOWBALL:
      rect(4, 4, 8, 8, '#e8f0fa'); rect(5, 3, 6, 10, '#f8fbff'); rect(5, 5, 2, 2, '#ffffff');
      addOutline('#9ab0c8');
      break;
    case ITEM.EGG:
      rect(5, 4, 6, 8, '#eee6d4'); rect(4, 6, 8, 5, '#e2d8c2'); rect(6, 5, 2, 2, '#ffffff');
      addOutline('#8a806c');
      break;
    case ITEM.LAPIS_LAZULI:
      rect(5, 4, 6, 8, '#2656d8'); rect(4, 6, 8, 5, '#1e42a8'); rect(6, 5, 2, 3, '#6e9eff');
      addOutline('#0e1c54');
      break;
    case ITEM.QUARTZ:
      rect(5, 4, 6, 8, '#e8e4dc'); rect(4, 6, 8, 4, '#f8f6f2'); rect(6, 5, 2, 2, '#ffffff');
      addOutline('#8c8478');
      break;
    case ITEM.BLAZE_ROD:
      for (let i = 3; i <= 12; i++) { set(i, 15 - i, i % 2 === 0 ? '#ffbc22' : '#ffe458'); set(i - 1, 15 - i, '#f07c12'); }
      addOutline('#6c2e08');
      break;
    case ITEM.BLAZE_POWDER:
      rect(5, 5, 6, 6, '#ff981a'); rect(4, 8, 8, 3, '#ffd838'); addOutline('#6c2c06');
      break;
    case ITEM.GHAST_TEAR:
      rect(6, 4, 4, 8, '#e6f6ff'); rect(5, 7, 6, 4, '#c4e6f8'); set(7, 5, '#ffffff'); addOutline('#688ca0');
      break;
    case ITEM.MAGMA_CREAM:
      rect(4, 5, 8, 7, '#d85c18'); rect(5, 4, 6, 8, '#ff8e1e'); rect(6, 6, 2, 2, '#ffe85c'); addOutline('#581e06');
      break;
    case ITEM.NETHER_WART:
      rect(5, 5, 6, 7, '#a61c24'); rect(4, 7, 8, 4, '#c82e36'); set(6, 6, '#ff5e62'); addOutline('#440a0c');
      break;
    case ITEM.SUGAR:
      rect(4, 7, 8, 5, '#f2f2f2'); rect(6, 5, 4, 3, '#ffffff'); addOutline('#a0a0a4');
      break;
    case ITEM.EYE_OF_ENDER:
      rect(4, 4, 8, 8, '#28a894'); rect(5, 3, 6, 10, '#38ccb2'); rect(7, 5, 2, 6, '#141820'); set(6, 5, '#c4fff4'); addOutline('#0c3832');
      break;
    case ITEM.GLASS_BOTTLE:
    case ITEM.WATER_BOTTLE:
    case ITEM.AWKWARD_POTION:
    case ITEM.POTION_HEALING:
    case ITEM.POTION_SWIFTNESS:
    case ITEM.POTION_FIRE_RES:
    case ITEM.POTION_STRENGTH:
    case ITEM.POTION_REGEN:
    case ITEM.POTION_NIGHT_VISION: {
      const pCols = {
        [ITEM.GLASS_BOTTLE]: null,
        [ITEM.WATER_BOTTLE]: '#3888ff',
        [ITEM.AWKWARD_POTION]: '#466ee8',
        [ITEM.POTION_HEALING]: '#f82848',
        [ITEM.POTION_SWIFTNESS]: '#74e8ff',
        [ITEM.POTION_FIRE_RES]: '#ff9c28',
        [ITEM.POTION_STRENGTH]: '#b62436',
        [ITEM.POTION_REGEN]: '#ff68c4',
        [ITEM.POTION_NIGHT_VISION]: '#3644d8',
      };
      rect(6, 2, 4, 2, '#9a6e38'); // cork
      rect(6, 4, 4, 2, '#d8eef8');
      rect(4, 6, 8, 7, '#cce4f0');
      const fill = pCols[id];
      if (fill) rect(5, 7, 6, 5, fill);
      set(5, 7, '#ffffff');
      addOutline('#465864');
      break;
    }
    case ITEM.OAK_BOAT:
      rect(2, 7, 12, 4, '#a87840'); rect(3, 11, 10, 2, '#7c5628'); rect(4, 6, 8, 2, '#c89656');
      addOutline('#402810');
      break;
    case ITEM.MINECART:
      rect(2, 6, 12, 6, '#848a94'); rect(3, 7, 10, 4, '#4e545e'); rect(2, 6, 12, 1, '#cfd5de');
      addOutline('#26282e');
      break;
    // Endgame Item Sprites
    case ITEM.NETHERITE_SCRAP:
      rect(3, 5, 10, 6, '#6e4e44'); rect(4, 4, 8, 8, '#8a6254'); rect(5, 6, 5, 2, '#b08270'); rect(4, 9, 6, 2, '#4a322c');
      addOutline('#2c1c18');
      break;
    case ITEM.NETHERITE_INGOT:
      rect(3, 6, 10, 5, '#4c444e'); rect(4, 5, 8, 5, '#685e6a'); rect(5, 6, 5, 1, '#8c8290'); rect(3, 10, 10, 1, '#2a242c');
      addOutline('#1b161d');
      break;
    case ITEM.NETHERITE_UPGRADE:
      rect(3, 2, 10, 12, '#72282a'); rect(4, 3, 8, 10, '#8e3838'); rect(6, 5, 4, 6, '#48c8c0'); rect(7, 6, 2, 4, '#92fff6');
      addOutline('#341214');
      break;
    case ITEM.NETHERITE_PICKAXE:
      for (let i = 3; i <= 11; i++) set(i, 15 - i, '#704e2e');
      rect(4, 3, 7, 2, '#574e59'); rect(10, 4, 2, 7, '#574e59'); rect(5, 3, 5, 1, '#827886'); set(11, 5, '#827886'); set(9, 6, '#3b353c');
      addOutline('#221d24');
      break;
    case ITEM.NETHERITE_AXE:
      for (let i = 3; i <= 12; i++) set(i, 15 - i, '#704e2e');
      rect(6, 2, 6, 5, '#574e59'); rect(9, 6, 3, 2, '#3b353c'); rect(7, 3, 3, 2, '#827886');
      addOutline('#221d24');
      break;
    case ITEM.NETHERITE_SHOVEL:
      for (let i = 3; i <= 10; i++) set(i, 15 - i, '#704e2e');
      rect(9, 2, 5, 5, '#574e59'); set(10, 3, '#827886'); set(11, 4, '#827886');
      addOutline('#221d24');
      break;
    case ITEM.NETHERITE_HOE:
      for (let i = 3; i <= 11; i++) set(i, 15 - i, '#704e2e');
      rect(5, 2, 7, 2, '#574e59'); rect(10, 3, 2, 2, '#3b353c'); set(6, 2, '#827886');
      addOutline('#221d24');
      break;
    case ITEM.NETHERITE_SWORD:
      set(3, 12, '#704e2e'); set(4, 11, '#704e2e');
      rect(4, 9, 4, 2, '#3b353c'); rect(5, 8, 2, 4, '#3b353c');
      for (let i = 6; i <= 12; i++) { set(i, 15 - i, '#574e59'); set(i - 1, 15 - i, '#827886'); }
      set(13, 2, '#827886');
      addOutline('#221d24');
      break;
    case ITEM.NETHERITE_HELMET:
      rect(4, 4, 8, 7, '#4c444e'); rect(5, 5, 6, 3, '#6e6472'); rect(5, 8, 6, 3, null); set(5, 8, '#3b353c'); set(10, 8, '#3b353c');
      addOutline('#221d24');
      break;
    case ITEM.NETHERITE_CHESTPLATE:
      rect(3, 3, 10, 10, '#4c444e'); rect(5, 3, 6, 2, null); rect(5, 5, 6, 5, '#6e6472'); rect(3, 10, 10, 3, '#3b353c');
      addOutline('#221d24');
      break;
    case ITEM.NETHERITE_LEGGINGS:
      rect(4, 3, 8, 4, '#4c444e'); rect(4, 7, 3, 6, '#3b353c'); rect(9, 7, 3, 6, '#3b353c'); rect(5, 4, 6, 2, '#6e6472');
      addOutline('#221d24');
      break;
    case ITEM.NETHERITE_BOOTS:
      rect(3, 8, 4, 5, '#4c444e'); rect(9, 8, 4, 5, '#4c444e'); rect(4, 9, 2, 2, '#6e6472'); rect(10, 9, 2, 2, '#6e6472');
      addOutline('#221d24');
      break;
    case ITEM.ELYTRA:
      rect(2, 4, 5, 9, '#7a7e8a'); rect(9, 4, 5, 9, '#7a7e8a');
      rect(3, 5, 3, 6, '#9ca0ac'); rect(10, 5, 3, 6, '#9ca0ac');
      rect(6, 3, 4, 3, '#4c505c');
      addOutline('#2c2e36');
      break;
    case ITEM.FIREWORK_ROCKET:
      rect(6, 5, 4, 8, '#f0f0f0'); rect(6, 7, 4, 2, '#d83838'); rect(6, 10, 4, 2, '#d83838');
      rect(5, 3, 6, 2, '#c82828'); rect(7, 2, 2, 1, '#f44c4c');
      addOutline('#481414');
      break;
    case ITEM.SHULKER_SHELL:
      rect(3, 4, 10, 8, '#966698'); rect(4, 3, 8, 5, '#b684b8'); rect(3, 9, 10, 3, '#724874');
      addOutline('#3e2240');
      break;
    case ITEM.NETHER_STAR:
      rect(7, 2, 2, 12, '#f8f8ff'); rect(2, 7, 12, 2, '#f8f8ff');
      rect(5, 5, 6, 6, '#d8f4ff'); rect(6, 6, 4, 4, '#ffffff');
      addOutline('#7c9cb8');
      break;
    case ITEM.TOTEM_OF_UNDYING:
      rect(5, 3, 6, 4, '#f0be38'); rect(4, 7, 8, 4, '#d8a224'); rect(5, 11, 6, 3, '#c08a18');
      rect(2, 7, 2, 2, '#f4ca4c'); rect(12, 7, 2, 2, '#f4ca4c');
      set(6, 5, '#28c852'); set(9, 5, '#28c852'); set(7, 8, '#ffe678'); set(8, 8, '#ffe678');
      addOutline('#6c4608');
      break;
    // 0.3 pre-release Living World Item Sprites
    case ITEM.GLOW_BERRIES:
      set(8, 2, '#5a9436'); set(8, 3, '#5a9436'); set(7, 4, '#4c802e'); set(9, 4, '#4c802e');
      rect(5, 5, 4, 4, '#f6a828'); rect(6, 6, 2, 2, '#ffe878');
      rect(8, 8, 4, 4, '#f6a828'); rect(9, 9, 2, 2, '#ffe878');
      addOutline('#7c4608');
      break;
    case ITEM.TRIDENT:
      for (let i = 2; i <= 11; i++) set(i, 15 - i, '#4ea8a6');
      set(11, 3, '#6cf2ec'); set(12, 2, '#aafffa');
      set(9, 3, '#6cf2ec'); set(9, 2, '#aafffa');
      set(12, 6, '#6cf2ec'); set(13, 6, '#aafffa');
      rect(10, 4, 2, 2, '#348888');
      addOutline('#133a3c');
      break;
    case ITEM.PRISMARINE_SHARD:
      rect(5, 4, 6, 8, '#5eb4a8'); rect(6, 3, 4, 10, '#88d6ca'); set(7, 4, '#c4fff6');
      addOutline('#244e4a');
      break;
    case ITEM.PRISMARINE_CRYSTALS:
      rect(5, 4, 6, 8, '#a6ece4'); rect(4, 6, 8, 4, '#c8fff8'); rect(6, 6, 4, 4, '#ffffff');
      addOutline('#467c76');
      break;
    case ITEM.HEART_OF_THE_SEA:
      rect(4, 4, 8, 8, '#1e84d8'); rect(5, 3, 6, 10, '#2ca8f6'); rect(5, 5, 4, 4, '#8ee8ff'); set(6, 5, '#ffffff');
      addOutline('#0e325c');
      break;
    case ITEM.TREASURE_MAP:
      rect(2, 2, 12, 12, '#e8d8b0'); rect(3, 3, 10, 10, '#d8c494');
      rect(4, 5, 8, 5, '#6cb0d8'); rect(6, 6, 3, 3, '#e2c874');
      set(9, 5, '#d82828'); set(11, 7, '#d82828'); set(10, 6, '#d82828'); set(9, 7, '#d82828'); set(11, 5, '#d82828');
      addOutline('#584828');
      break;
    case ITEM.KELP:
      rect(7, 2, 2, 12, '#4a8a34'); rect(5, 5, 2, 3, '#62a846'); rect(9, 8, 2, 3, '#62a846');
      addOutline('#1e3a14');
      break;
    case ITEM.DRIED_KELP:
      rect(3, 4, 10, 8, '#384828'); rect(4, 5, 8, 6, '#4a5c34'); rect(5, 6, 6, 2, '#627848');
      addOutline('#1c2414');
      break;
    case ITEM.INK_SAC:
      rect(5, 3, 6, 10, '#262432'); rect(6, 4, 3, 5, '#3e3a4c'); set(6, 5, '#5a566c');
      addOutline('#100e18');
      break;
    case ITEM.ECHO_SHARD:
      rect(5, 3, 6, 10, '#143844'); rect(6, 4, 4, 8, '#28b8c8'); set(7, 5, '#82ffff');
      addOutline('#081a22');
      break;
    case ITEM.RECOVERY_COMPASS:
      rect(4, 4, 8, 8, '#46525c'); rect(5, 3, 6, 10, '#5a6874'); rect(5, 5, 6, 6, '#122228');
      rect(7, 6, 2, 4, '#42f6ff'); set(8, 5, '#b8ffff');
      addOutline('#1e242a');
      break;
    case ITEM.GOLD_HELMET:
      rect(4, 4, 8, 7, '#e2b224'); rect(5, 5, 6, 3, '#ffe868'); rect(5, 8, 6, 3, null); set(5, 8, '#b88212'); set(10, 8, '#b88212');
      addOutline('#5c3e08');
      break;
    case ITEM.GOLD_CHESTPLATE:
      rect(3, 3, 10, 10, '#e2b224'); rect(5, 3, 6, 2, null); rect(5, 5, 6, 5, '#ffe868'); rect(3, 10, 10, 3, '#b88212');
      addOutline('#5c3e08');
      break;
    case ITEM.GOLD_LEGGINGS:
      rect(4, 3, 8, 4, '#e2b224'); rect(4, 7, 3, 6, '#b88212'); rect(9, 7, 3, 6, '#b88212'); rect(5, 4, 6, 2, '#ffe868');
      addOutline('#5c3e08');
      break;
    case ITEM.GOLD_BOOTS:
      rect(3, 8, 4, 5, '#e2b224'); rect(9, 8, 4, 5, '#e2b224'); rect(4, 9, 2, 2, '#ffe868'); rect(10, 9, 2, 2, '#ffe868');
      addOutline('#5c3e08');
      break;
    case ITEM.POTION_WATER_BREATHING:
      rect(6, 2, 4, 2, '#a88652'); rect(5, 4, 6, 2, '#dce8f4');
      rect(4, 6, 8, 7, '#2c78e8'); rect(5, 7, 6, 5, '#46a8ff'); set(6, 8, '#b8f0ff');
      addOutline('#14284c');
      break;
    // 0.5 pre-release Items
    case ITEM.RAW_COPPER:
      rect(4, 5, 8, 6, '#d06c44'); rect(5, 4, 6, 2, '#e88b5a'); rect(6, 7, 3, 2, '#4ea88e'); set(9, 8, '#62c4a6');
      addOutline('#5a2c1c');
      break;
    case ITEM.COPPER_INGOT:
      rect(3, 6, 10, 5, '#d67448'); rect(4, 5, 8, 2, '#f09a6a'); rect(4, 9, 8, 2, '#a64f2c');
      addOutline('#522414');
      break;
    case ITEM.WIND_CHARGE:
      rect(5, 4, 6, 8, '#b8e8ff'); rect(4, 5, 8, 6, '#d8f4ff'); rect(6, 6, 4, 4, '#ffffff');
      set(4, 6, '#7cb8e8'); set(11, 9, '#7cb8e8'); set(7, 4, '#8cc8f2');
      addOutline('#3a688c');
      break;
    case ITEM.BREEZE_ROD:
      for (let i = 0; i < 10; i++) {
        rect(3 + i, 12 - i, 2, 2, i % 2 === 0 ? '#a8c6f0' : '#d6e6ff');
      }
      set(12, 3, '#ffffff');
      addOutline('#3e4e72');
      break;
    case ITEM.TRIAL_KEY:
      rect(6, 2, 4, 4, '#d87646'); rect(7, 3, 2, 2, '#42b89c');
      rect(7, 6, 2, 7, '#c8683a'); rect(9, 10, 3, 1, '#e8905c'); rect(9, 12, 2, 1, '#e8905c');
      addOutline('#4a2212');
      break;
    case ITEM.HEAVY_CORE:
      rect(4, 4, 8, 8, '#4e545c'); rect(5, 5, 6, 6, '#6e7680'); rect(6, 6, 4, 4, '#2a2e34'); set(7, 7, '#98a2ac');
      addOutline('#1e2024');
      break;
    case ITEM.HONEYCOMB:
      rect(4, 4, 8, 8, '#f0a820'); rect(5, 5, 6, 6, '#ffca3a');
      set(6, 6, '#b86c08'); set(9, 6, '#b86c08'); set(7, 9, '#b86c08'); set(10, 9, '#b86c08');
      addOutline('#6c3e06');
      break;
    case ITEM.SADDLE:
      rect(3, 5, 10, 6, '#8a461e'); rect(4, 4, 8, 2, '#a85a28'); rect(5, 11, 2, 2, '#c8c8cc'); rect(9, 11, 2, 2, '#c8c8cc');
      addOutline('#3c1c0a');
      break;
    case ITEM.CROSSBOW:
      rect(3, 4, 10, 2, '#7a4e26'); rect(7, 3, 2, 10, '#8e5c2e'); rect(4, 5, 8, 1, '#c8ced6');
      rect(6, 6, 4, 2, '#9ea4ac'); set(7, 2, '#5ce6ff');
      addOutline('#2c1a0c');
      break;
    case ITEM.SPECTRAL_ARROW:
      for (let i = 0; i < 10; i++) set(3 + i, 12 - i, '#f8d442');
      rect(11, 2, 3, 3, '#fff6a0'); rect(2, 11, 3, 3, '#ffe474');
      addOutline('#7c5a10');
      break;
    case ITEM.OMINOUS_BOTTLE:
      rect(6, 2, 4, 2, '#5c4230'); rect(5, 4, 6, 2, '#8a929e');
      rect(4, 6, 8, 7, '#222634'); rect(5, 7, 6, 5, '#4c5a74'); set(7, 8, '#a8d8ff'); set(9, 10, '#8844c8');
      addOutline('#10121a');
      break;
    case ITEM.TRIM_SILENCE:
      rect(4, 2, 8, 12, '#183844'); rect(5, 3, 6, 10, '#225866'); rect(6, 5, 4, 6, '#4cf4ec');
      addOutline('#0a1820');
      break;
    case ITEM.TRIM_BOLT:
      rect(4, 2, 8, 12, '#a85432'); rect(5, 3, 6, 10, '#d87848'); rect(6, 5, 4, 6, '#50cca8');
      addOutline('#461e10');
      break;
    case ITEM.TRIM_FLOW:
      rect(4, 2, 8, 12, '#4a627c'); rect(5, 3, 6, 10, '#6e8eb0'); rect(6, 5, 4, 6, '#c8ecff');
      addOutline('#1e2a38');
      break;
    case ITEM.AMETHYST_SHARD:
      rect(6, 2, 4, 12, '#b87cff'); rect(7, 3, 2, 8, '#e6c8ff'); addOutline('#4a2078');
      break;
    case ITEM.NAUTILUS_SHELL:
      rect(4, 4, 8, 8, '#e8dcc4'); rect(6, 6, 4, 4, '#c49468'); addOutline('#5c422c');
      break;
    case ITEM.WOLF_ARMOR:
    case ITEM.ARMADILLO_SCUTE:
      rect(3, 5, 10, 6, '#c48674'); rect(5, 6, 6, 4, '#e0a896'); addOutline('#5e382c');
      break;
    case ITEM.WARPED_FUNGUS_ON_STICK:
    case ITEM.CARROT_ON_STICK:
    case ITEM.FISHING_ROD:
      for (let i = 2; i <= 12; i++) set(i, 15 - i, '#8c6238');
      set(12, 4, '#e0e4ec'); set(12, 6, '#e0e4ec'); set(12, 8, '#e0e4ec');
      rect(11, 9, 3, 3, id === ITEM.WARPED_FUNGUS_ON_STICK ? '#24c4b4' : (id === ITEM.CARROT_ON_STICK ? '#f08424' : '#d83a2c'));
      break;
    case ITEM.SHEARS:
      rect(4, 3, 3, 7, '#cfd6de'); rect(9, 3, 3, 7, '#cfd6de'); rect(5, 9, 6, 4, '#686e78'); addOutline('#242830');
      break;
    case ITEM.GLOW_INK_SAC:
      rect(5, 4, 6, 8, '#20e8d4'); rect(6, 5, 4, 5, '#9efcf4'); addOutline('#0c5454');
      break;
    case ITEM.RAW_MUTTON:
    case ITEM.COOKED_MUTTON:
      rect(4, 5, 8, 6, id === ITEM.RAW_MUTTON ? '#d85858' : '#8a5232'); rect(5, 6, 3, 3, '#f0d8c8'); addOutline('#3e1e18');
      break;
    case ITEM.RAW_COD:
    case ITEM.COOKED_COD:
    case ITEM.RAW_SALMON:
    case ITEM.COOKED_SALMON:
      rect(3, 6, 9, 4, id === ITEM.RAW_SALMON ? '#b8423e' : (id === ITEM.COOKED_SALMON ? '#c46c44' : (id === ITEM.RAW_COD ? '#b8a888' : '#9c7848')));
      rect(12, 5, 2, 6, '#7a8a96'); addOutline('#2e2a24');
      break;
    case ITEM.BOOK_AND_QUILL:
    case ITEM.WRITTEN_BOOK:
      rect(3, 3, 9, 10, id === ITEM.WRITTEN_BOOK ? '#7c3aed' : '#8c522c'); rect(5, 5, 5, 6, '#f4eedc');
      if (id === ITEM.BOOK_AND_QUILL) { rect(11, 2, 2, 7, '#f8fafc'); }
      addOutline('#2e1c14');
      break;
    case ITEM.LEAD:
      rect(4, 4, 8, 8, '#b89462'); rect(6, 6, 4, 4, null); addOutline('#5e4628');
      break;
    case ITEM.NAME_TAG:
      rect(4, 5, 9, 6, '#e2d4b0'); rect(6, 7, 5, 2, '#5c5244'); set(3, 4, '#a0a6b0'); addOutline('#4a3c28');
      break;
    case ITEM.PHANTOM_MEMBRANE:
      rect(3, 4, 10, 8, '#c8d4e8'); rect(5, 5, 6, 5, '#e8f0ff'); addOutline('#58647c');
      break;
    case ITEM.TURTLE_SCUTE:
    case ITEM.TURTLE_HELMET:
      rect(3, 4, 10, 8, '#46a846'); rect(5, 5, 6, 5, '#68cc58'); addOutline('#1e4c22');
      break;
    case ITEM.PUFFERFISH:
      rect(4, 4, 8, 8, '#e8c448'); rect(5, 8, 6, 3, '#f4ecd0'); set(6, 6, '#1a1c20'); set(9, 6, '#1a1c20'); addOutline('#7c601c');
      break;
    case ITEM.CHEST_BOAT:
      rect(2, 8, 12, 4, '#9a7242'); rect(5, 4, 6, 5, '#c49444'); addOutline('#4a341c');
      break;
    case ITEM.CHEST_MINECART:
    case ITEM.TNT_MINECART:
      rect(2, 8, 12, 5, '#787e88'); rect(5, 4, 6, 5, id === ITEM.TNT_MINECART ? '#d83828' : '#c49444'); addOutline('#282c34');
      break;
    case ITEM.DISC_NEON_DAWN:
    case ITEM.DISC_DEEP_ECHO:
    case ITEM.DISC_NETHER_PULSE:
    case ITEM.DISC_PALE_WALTZ:
    case ITEM.DISC_OCEAN_DRIFT:
    case ITEM.DISC_END_HORIZON: {
      const lbl = {
        [ITEM.DISC_NEON_DAWN]: '#38f4e8',
        [ITEM.DISC_DEEP_ECHO]: '#20a8b8',
        [ITEM.DISC_NETHER_PULSE]: '#ff5a24',
        [ITEM.DISC_PALE_WALTZ]: '#d8dce4',
        [ITEM.DISC_OCEAN_DRIFT]: '#3498f4',
        [ITEM.DISC_END_HORIZON]: '#c458ff',
      }[id];
      rect(3, 4, 10, 8, '#202228'); rect(4, 3, 8, 10, '#202228'); rect(6, 6, 4, 4, lbl); set(7, 7, '#101216');
      addOutline('#0e1014');
      break;
    }
    case ITEM.CARROT:
      rect(4, 9, 4, 4, '#f07820'); rect(6, 6, 4, 4, '#f48a2c'); rect(9, 3, 3, 4, '#3ca038'); addOutline('#5e2e10');
      break;
    default: {
      const egg = SPAWN_EGG_SPECS[id];
      if (egg) {
        // Classic Minecraft 16x16 oval Spawn Egg with base shade and contrasting spots
        const rows = [
          [6, 4], [5, 6], [4, 8], [4, 8], [3, 10], [3, 10],
          [3, 10], [3, 10], [3, 10], [4, 8], [4, 8], [5, 6],
        ];
        for (let i = 0; i < rows.length; i++) {
          rect(rows[i][0], 2 + i, rows[i][1], 1, egg.base);
        }
        // Subtle top-left highlight & bottom shade
        set(6, 3, '#ffffff');
        set(5, 4, '#ffffff');
        // Iconic speckles
        rect(6, 5, 2, 2, egg.spot);
        rect(9, 7, 2, 2, egg.spot);
        rect(5, 9, 2, 2, egg.spot);
        set(10, 4, egg.spot);
        set(8, 11, egg.spot);
        set(4, 7, egg.spot);
        addOutline('#1d1d21');
      } else {
        rect(4, 4, 8, 8, '#ff00ff');
      }
      break;
    }
  }
  return grid;
}

export function createTextureAtlas(onAssetsUpdated = null) {
  const albedoData = new Uint8ClampedArray(ATLAS_PX * ATLAS_PX * 4);
  const heightData = new Float32Array(ATLAS_PX * ATLAS_PX);
  const roughData = new Uint8ClampedArray(ATLAS_PX * ATLAS_PX);
  const emData = new Uint8ClampedArray(ATLAS_PX * ATLAS_PX);
  const specData = new Uint8ClampedArray(ATLAS_PX * ATLAS_PX);
  const aoData = new Uint8ClampedArray(ATLAS_PX * ATLAS_PX);
  const surface = new TileSurface(albedoData, heightData, roughData, emData, specData, aoData);

  const tileNames = collectAllTileNames();
  const tileMap = new Map();

  tileNames.forEach((name, idx) => {
    const col = idx % ATLAS_GRID;
    const row = Math.floor(idx / ATLAS_GRID);
    drawTile(surface, col * TILE_SIZE, row * TILE_SIZE, name);
    tileMap.set(name, { col, row });
  });

  const canvas = makeCanvasFromRGBA(albedoData);
  const { normalData, pbrData } = buildNormalAndPbr(tileMap, surface);
  const normalCanvas = makeCanvasFromRGBA(normalData);
  const pbrCanvas = makeCanvasFromRGBA(pbrData);
  const heightRGBA = new Uint8ClampedArray(ATLAS_PX * ATLAS_PX * 4);
  for (let i = 0; i < ATLAS_PX * ATLAS_PX; i++) {
    const hv = clamp255(surface.height[i] * 255);
    const i4 = i * 4;
    heightRGBA[i4] = hv;
    heightRGBA[i4 + 1] = hv;
    heightRGBA[i4 + 2] = hv;
    heightRGBA[i4 + 3] = 255;
  }
  const heightCanvas = makeCanvasFromRGBA(heightRGBA);

  const makeTex = (c, isColor) => {
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const texture = makeTex(canvas, true);
  const normalTexture = makeTex(normalCanvas, false);
  const pbrTexture = makeTex(pbrCanvas, false);
  const heightTexture = makeTex(heightCanvas, false);

  const inset = 0.0004;
  const tileUVCache = new Map();
  const tileUVTable = {};
  for (const [name, pos] of tileMap.entries()) {
    const entry = {
      u0: pos.col / ATLAS_GRID + inset,
      u1: (pos.col + 1) / ATLAS_GRID - inset,
      v1: 1 - pos.row / ATLAS_GRID - inset,
      v0: 1 - (pos.row + 1) / ATLAS_GRID + inset,
      idx: pos.row * ATLAS_GRID + pos.col,
    };
    tileUVCache.set(name, entry);
    tileUVTable[name] = entry;
  }
  const fallbackUV = { u0: 0, v0: 0, u1: 1 / ATLAS_GRID, v1: 1 / ATLAS_GRID, idx: 0 };
  function tileUV(name) {
    return tileUVCache.get(name) || fallbackUV;
  }

  // Generate 10 progressive authentic Minecraft radial block-breaking crack overlays
  const crackTextures = [];
  const crackBranches = [
    [[7, 7], [8, 6], [9, 5], [10, 4], [11, 3], [12, 2], [13, 1]],
    [[7, 8], [6, 9], [5, 10], [4, 11], [3, 12], [2, 13], [1, 14]],
    [[8, 8], [9, 9], [10, 10], [11, 11], [12, 12], [13, 13], [14, 14]],
    [[7, 7], [6, 6], [5, 5], [4, 4], [3, 3], [2, 2], [1, 1]],
    [[8, 7], [10, 7], [12, 6], [14, 6], [15, 5]],
    [[7, 8], [5, 8], [3, 9], [1, 9], [0, 10]],
    [[8, 9], [8, 11], [9, 13], [9, 15]],
    [[7, 6], [7, 4], [6, 2], [6, 0]],
    [[9, 5], [11, 5], [13, 4]],
    [[5, 10], [3, 10], [2, 11]],
    [[10, 10], [10, 12], [11, 14]],
    [[5, 5], [5, 3], [4, 1]],
  ];
  for (let stage = 0; stage < 10; stage++) {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    const cctx = c.getContext('2d');
    const branchCount = 2 + Math.floor((stage / 9) * (crackBranches.length - 2));
    const maxPts = 2 + Math.floor((stage / 9) * 5);
    for (let b = 0; b < branchCount; b++) {
      const pts = crackBranches[b];
      const take = Math.min(pts.length, maxPts);
      for (let i = 0; i < take; i++) {
        const [x, y] = pts[i];
        cctx.fillStyle = 'rgba(255,255,255,0.16)';
        cctx.fillRect(Math.min(15, x + 1), y, 1, 1);
        cctx.fillStyle = 'rgba(12,12,14,0.58)';
        cctx.fillRect(x, y, 1, 1);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    crackTextures.push(tex);
  }

  const iconCache = new Map();
  const itemGridCache = new Map();

  const miniTmpCanvas = document.createElement('canvas');
  miniTmpCanvas.width = TILE_SIZE;
  miniTmpCanvas.height = TILE_SIZE;
  const miniTmpCtx = miniTmpCanvas.getContext('2d');
  miniTmpCtx.imageSmoothingEnabled = false;

  function drawMiniTile(targetCtx, tileName, dx, dy, w, h, tint = null) {
    const pos = tileMap.get(tileName);
    if (!pos) return;
    targetCtx.imageSmoothingEnabled = false;
    if (!tint) {
      targetCtx.drawImage(canvas, pos.col * TILE_SIZE, pos.row * TILE_SIZE, TILE_SIZE, TILE_SIZE, dx, dy, w, h);
      return;
    }
    miniTmpCtx.globalCompositeOperation = 'source-over';
    miniTmpCtx.clearRect(0, 0, TILE_SIZE, TILE_SIZE);
    miniTmpCtx.drawImage(canvas, pos.col * TILE_SIZE, pos.row * TILE_SIZE, TILE_SIZE, TILE_SIZE, 0, 0, TILE_SIZE, TILE_SIZE);
    miniTmpCtx.globalCompositeOperation = 'multiply';
    miniTmpCtx.fillStyle = tint;
    miniTmpCtx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
    miniTmpCtx.globalCompositeOperation = 'destination-in';
    miniTmpCtx.drawImage(canvas, pos.col * TILE_SIZE, pos.row * TILE_SIZE, TILE_SIZE, TILE_SIZE, 0, 0, TILE_SIZE, TILE_SIZE);
    miniTmpCtx.globalCompositeOperation = 'source-over';
    targetCtx.drawImage(miniTmpCanvas, 0, 0, TILE_SIZE, TILE_SIZE, dx, dy, w, h);
  }

  function drawGrassSideComposite(targetCtx, tint = '#88c448') {
    drawMiniTile(targetCtx, 'grass_side', 0, 0, 16, 16, null);
    drawMiniTile(targetCtx, 'grass_side_overlay', 0, 0, 16, 16, tint);
  }

  function drawIsoBlockIcon(ictx, def) {
    const t = def.textures || {};
    const topName = t.top || t.all;
    const leftName = t.front || t.side || t.all;
    const rightName = t.side || t.all;
    const tmp = document.createElement('canvas');
    tmp.width = 16; tmp.height = 16;
    const tctx = tmp.getContext('2d');
    tctx.imageSmoothingEnabled = false;

    const topTint = def.biomeTint === 'grass' ? '#88c84e' : def.biomeTint === 'foliage' ? '#6db83a' : def.biomeTint === 'water' ? '#3d82ea' : null;
    const sideTint = def.biomeTint === 'foliage' ? '#62a434' : def.biomeTint === 'water' ? '#3d82ea' : null;

    // Top diamond
    ictx.save();
    ictx.beginPath();
    ictx.moveTo(16, 3); ictx.lineTo(29, 10); ictx.lineTo(16, 17); ictx.lineTo(3, 10);
    ictx.closePath();
    ictx.clip();
    drawMiniTile(tctx, topName, 0, 0, 16, 16, topTint);
    ictx.transform(0.82, 0.44, -0.82, 0.44, 16, 3);
    ictx.drawImage(tmp, 0, 0, 16, 16);
    ictx.restore();

    // Left face
    tctx.clearRect(0, 0, 16, 16);
    if (leftName === 'grass_side') drawGrassSideComposite(tctx, '#80be48');
    else drawMiniTile(tctx, leftName, 0, 0, 16, 16, sideTint);
    ictx.save();
    ictx.beginPath();
    ictx.moveTo(3, 10); ictx.lineTo(16, 17); ictx.lineTo(16, 30); ictx.lineTo(3, 23);
    ictx.closePath();
    ictx.clip();
    ictx.transform(0.82, 0.44, 0, 0.82, 3, 10);
    ictx.drawImage(tmp, 0, 0, 16, 16);
    ictx.fillStyle = 'rgba(0,0,0,0.16)';
    ictx.fillRect(0, 0, 16, 16);
    ictx.restore();

    // Right face
    tctx.clearRect(0, 0, 16, 16);
    if (rightName === 'grass_side') drawGrassSideComposite(tctx, '#70a83e');
    else drawMiniTile(tctx, rightName, 0, 0, 16, 16, def.biomeTint === 'foliage' ? '#508c28' : sideTint);
    ictx.save();
    ictx.beginPath();
    ictx.moveTo(16, 17); ictx.lineTo(29, 10); ictx.lineTo(29, 23); ictx.lineTo(16, 30);
    ictx.closePath();
    ictx.clip();
    ictx.transform(0.82, -0.44, 0, 0.82, 16, 17);
    ictx.drawImage(tmp, 0, 0, 16, 16);
    ictx.fillStyle = 'rgba(0,0,0,0.32)';
    ictx.fillRect(0, 0, 16, 16);
    ictx.restore();
  }

  const externalItemIcons = new Map(); // id -> relative URL
  const externalItemGrids = new Map(); // id -> 16x16 hex grid for 3D held mesh

  function getItemGrid(id) {
    if (externalItemGrids.has(id)) return externalItemGrids.get(id);
    if (itemGridCache.has(id)) return itemGridCache.get(id);
    const g = renderItemPixels16(id);
    itemGridCache.set(id, g);
    return g;
  }

  function getItemIcon(id) {
    if (!id) return '';
    if (externalItemIcons.has(id)) return externalItemIcons.get(id);
    if (iconCache.has(id)) return iconCache.get(id);

    const ic = document.createElement('canvas');
    ic.width = 32;
    ic.height = 32;
    const ictx = ic.getContext('2d');
    ictx.imageSmoothingEnabled = false;

    if (isBlock(id)) {
      const def = BLOCK_DEFS[id];
      if (def.cross || def.model === 'torch' || def.model === 'ladder') {
        drawMiniTile(ictx, def.textures.all, 2, 2, 28, 28, def.biomeTint === 'grass' ? '#82c44a' : null);
      } else {
        drawIsoBlockIcon(ictx, def);
      }
    } else {
      const grid = getItemGrid(id);
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          if (grid[y][x]) {
            ictx.fillStyle = grid[y][x];
            ictx.fillRect(x * 2, y * 2, 2, 2);
          }
        }
      }
    }

    const url = ic.toDataURL();
    iconCache.set(id, url);
    return url;
  }

  // Real 3D extruded voxel mesh for first-person held tools/items!
  function buildHeldItemMesh(id) {
    const grid = getItemGrid(id);
    const pos = [];
    const norm = [];
    const col = [];
    const idx = [];
    const px = 0.029;
    const thick = 0.032;
    const tmpCol = new THREE.Color();

    const solid = (x, y) => x >= 0 && x < 16 && y >= 0 && y < 16 && Boolean(grid[y][x]);
    const pushFace = (verts, n, hex, shade) => {
      const b = pos.length / 3;
      tmpCol.set(hex).multiplyScalar(shade);
      for (const v of verts) {
        pos.push(v[0], v[1], v[2]);
        norm.push(n[0], n[1], n[2]);
        col.push(tmpCol.r, tmpCol.g, tmpCol.b);
      }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    };

    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const hex = grid[y][x];
        if (!hex) continue;
        const x0 = (x - 8) * px;
        const x1 = x0 + px;
        const y0 = (7 - y) * px;
        const y1 = y0 + px;
        const z0 = -thick * 0.5;
        const z1 = thick * 0.5;
        // Front & Back
        pushFace([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], hex, 1.0);
        pushFace([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], hex, 0.85);
        // Exposed voxel edges
        if (!solid(x - 1, y)) pushFace([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], hex, 0.78);
        if (!solid(x + 1, y)) pushFace([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], hex, 0.84);
        if (!solid(x, y - 1)) pushFace([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], hex, 0.96);
        if (!solid(x, y + 1)) pushFace([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], hex, 0.62);
      }
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geom.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geom.setIndex(idx);
    geom.computeBoundingSphere();
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    return { mesh: new THREE.Mesh(geom, mat), mats: [mat] };
  }

  const cubeMatCache = new Map();
  function _makeFaceMat(tileName, tint = null, shade = 1.0, transparent = false) {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    const fctx = c.getContext('2d');
    fctx.imageSmoothingEnabled = false;
    if (tileName === 'grass_side') drawGrassSideComposite(fctx, '#88c448');
    else drawMiniTile(fctx, tileName, 0, 0, 16, 16, tint);
    if (shade < 0.999) {
      fctx.globalCompositeOperation = 'source-atop';
      fctx.fillStyle = `rgba(0,0,0,${(1 - shade).toFixed(2)})`;
      fctx.fillRect(0, 0, 16, 16);
      fctx.globalCompositeOperation = 'source-over';
    }
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map: tex, transparent, side: transparent ? THREE.DoubleSide : THREE.FrontSide });
  }

  function getBlockCubeMaterials(id) {
    if (!isBlock(id)) return null;
    if (cubeMatCache.has(id)) return cubeMatCache.get(id);
    const def = BLOCK_DEFS[id];
    const t = def.textures || {};
    const topName = t.top || t.all;
    const botName = t.bottom || t.all;
    const frontName = t.front || t.side || t.all;
    const sideName = t.side || t.all;
    const topTint = def.biomeTint === 'grass' ? '#88c84e' : def.biomeTint === 'foliage' ? '#6db83a' : def.biomeTint === 'water' ? '#3d82ea' : null;
    const sideTint = def.biomeTint === 'foliage' ? '#62a434' : def.biomeTint === 'water' ? '#3d82ea' : null;
    const trans = Boolean(def.transparent);
    const mats = [
      _makeFaceMat(sideName, sideTint, 0.86, trans),
      _makeFaceMat(sideName, sideTint, 0.80, trans),
      _makeFaceMat(topName, topTint, 1.0, trans),
      _makeFaceMat(botName, sideTint, 0.64, trans),
      _makeFaceMat(frontName, sideTint, 0.94, trans),
      _makeFaceMat(sideName, sideTint, 0.78, trans),
    ];
    cubeMatCache.set(id, mats);
    return mats;
  }

  // Load upgraded PNG block textures & item icons asynchronously (procedural stays synchronous fallback)
  if (typeof Image !== 'undefined' && typeof document !== 'undefined') {
    let notifyTimer = null;
    const scheduleNotify = () => {
      if (!onAssetsUpdated || notifyTimer) return;
      notifyTimer = setTimeout(() => {
        notifyTimer = null;
        onAssetsUpdated();
      }, 60);
    };

    // Atomic master 1.21.5+ Jappa PBR atlas loader (albedo + opaque normal + height + PBR)
    const loadImg = (url) => new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = (err) => reject(err);
      img.src = url;
    });

    const atlasVer = '?v=18';
    Promise.all([
      fetch(`./assets/textures/atlas_manifest.json${atlasVer}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`manifest ${r.status}`)))),
      loadImg(`./assets/textures/atlas_albedo.png${atlasVer}`),
      loadImg(`./assets/textures/atlas_normal.png${atlasVer}`),
      loadImg(`./assets/textures/atlas_height.png${atlasVer}`),
      loadImg(`./assets/textures/atlas_pbr.png${atlasVer}`),
    ]).then(([manifest, aImg, nImg, hImg, pImg]) => {
      const mainCtx = canvas.getContext('2d');
      const normCtx = normalCanvas.getContext('2d');
      const hCtx = heightCanvas.getContext('2d');
      const pbrCtx = pbrCanvas.getContext('2d');
      mainCtx.imageSmoothingEnabled = false;
      normCtx.imageSmoothingEnabled = false;
      hCtx.imageSmoothingEnabled = false;
      pbrCtx.imageSmoothingEnabled = false;

      const mTiles = manifest?.tiles || {};
      const srcTile = Number(manifest?.tileSize) || TILE_SIZE;
      let orderMatch = true;
      for (const [name, pos] of tileMap.entries()) {
        const mp = mTiles[name];
        if (!mp || mp.col !== pos.col || mp.row !== pos.row) { orderMatch = false; break; }
      }

      if (orderMatch && srcTile === TILE_SIZE && aImg.width === ATLAS_PX && aImg.height === ATLAS_PX) {
        mainCtx.clearRect(0, 0, ATLAS_PX, ATLAS_PX);
        mainCtx.drawImage(aImg, 0, 0);
        normCtx.drawImage(nImg, 0, 0);
        hCtx.drawImage(hImg, 0, 0);
        pbrCtx.drawImage(pImg, 0, 0);
      } else {
        for (const [name, dst] of tileMap.entries()) {
          const src = mTiles[name];
          if (!src) continue;
          const sx = src.col * srcTile, sy = src.row * srcTile;
          const dx = dst.col * TILE_SIZE, dy = dst.row * TILE_SIZE;
          mainCtx.clearRect(dx, dy, TILE_SIZE, TILE_SIZE);
          mainCtx.drawImage(aImg, sx, sy, srcTile, srcTile, dx, dy, TILE_SIZE, TILE_SIZE);
          normCtx.drawImage(nImg, sx, sy, srcTile, srcTile, dx, dy, TILE_SIZE, TILE_SIZE);
          hCtx.drawImage(hImg, sx, sy, srcTile, srcTile, dx, dy, TILE_SIZE, TILE_SIZE);
          pbrCtx.drawImage(pImg, sx, sy, srcTile, srcTile, dx, dy, TILE_SIZE, TILE_SIZE);
        }
      }

      texture.needsUpdate = true;
      normalTexture.needsUpdate = true;
      heightTexture.needsUpdate = true;
      pbrTexture.needsUpdate = true;
      iconCache.clear();
      for (const mats of cubeMatCache.values()) {
        if (Array.isArray(mats)) mats.forEach((m) => { m?.map?.dispose?.(); m?.dispose?.(); });
      }
      cubeMatCache.clear();
      if (onAssetsUpdated) onAssetsUpdated();
    }).catch(() => {
      // Keep synchronous procedural atlas fallback if assets fail offline
    });

    const itemOverrides = [
      [ITEM.MACE, 'mace'],
      [ITEM.SPYGLASS, 'spyglass'],
      [ITEM.GOLDEN_APPLE, 'golden_apple'],
      [ITEM.ENDER_PEARL, 'ender_pearl'],
      [ITEM.SLIME_BALL, 'slime_ball'],
      [ITEM.DIAMOND_PICKAXE, 'diamond_pickaxe'],
    ];
    const tmpItemCanvas = document.createElement('canvas');
    tmpItemCanvas.width = 16;
    tmpItemCanvas.height = 16;
    const tiCtx = tmpItemCanvas.getContext('2d', { willReadFrequently: true });
    const toHex = (r, g, b) => `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;

    for (const [id, file] of itemOverrides) {
      const url = `./assets/textures/items/${file}.png`;
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        externalItemIcons.set(id, url);
        tiCtx.clearRect(0, 0, 16, 16);
        tiCtx.imageSmoothingEnabled = false;
        tiCtx.drawImage(img, 0, 0, 16, 16);
        const px = tiCtx.getImageData(0, 0, 16, 16).data;
        const grid = [];
        for (let y = 0; y < 16; y++) {
          const row = [];
          for (let x = 0; x < 16; x++) {
            const p4 = (y * 16 + x) * 4;
            row.push(px[p4 + 3] >= 128 ? toHex(px[p4], px[p4 + 1], px[p4 + 2]) : null);
          }
          grid.push(row);
        }
        externalItemGrids.set(id, grid);
        iconCache.delete(id);
        scheduleNotify();
      };
      img.src = url;
    }
  }

  return {
    canvas,
    normalCanvas,
    pbrCanvas,
    heightCanvas,
    texture,
    normalTexture,
    pbrTexture,
    heightTexture,
    tileMap,
    tileUV,
    tileUVTable,
    crackTextures,
    getItemIcon,
    getBlockCubeMaterials,
    markCubeMaterialsDirty: () => {
      for (const mats of cubeMatCache.values()) {
        if (!Array.isArray(mats)) continue;
        for (const m of mats) {
          if (m?.map) m.map.needsUpdate = true;
          if (m) m.needsUpdate = true;
        }
      }
    },
    buildHeldItemMesh,
  };
}
