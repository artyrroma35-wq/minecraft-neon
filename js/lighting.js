import { CHUNK_HEIGHT, CHUNK_SIZE, DIMENSION, MAX_LIGHT } from './constants.js';
import {
  LEAF_DIM_LUT,
  LIGHT_LUT,
  LIGHT_RGB_B,
  LIGHT_RGB_G,
  LIGHT_RGB_R,
  TRANSPARENT_LUT,
} from './blocks.js';

// Zero-GC packed pooled BFS queues (1 Int32 per entry!)
// Sky / Block entry: (idx << 4) | level   (idx <= 24575 -> 15 bits)
// RGB entry:         (idx << 12) | (r << 8) | (g << 4) | b (27 bits < 2^31)
const Q_CAP = 98304;
const POOLED_SKY_Q = new Int32Array(Q_CAP);
const POOLED_BLK_Q = new Int32Array(Q_CAP);
const POOLED_RGB_Q = new Int32Array(Q_CAP);

const MAX_Y = CHUNK_HEIGHT - 1;
const Y_STRIDE = 256; // CHUNK_SIZE * CHUNK_SIZE

export function computeChunkLighting(world, chunk) {
  const blocks = chunk.blocks;
  const light = chunk.light;
  const rgbArr = chunk.lightRGB;
  light.fill(0);
  if (rgbArr) rgbArr.fill(0);

  let skyTail = 0;
  let blkTail = 0;
  let rgbTail = 0;
  const isNether = world.dimension === DIMENSION.NETHER;

  const maxNonAir = Math.min(MAX_Y, (chunk.maxNonAirY || 0) + 1);
  // 1. Vertical skylight column seed & block emission seed (direct byte arrays)
  for (let col = 0; col < 256; col++) {
    let sky = MAX_LIGHT;
    for (let y = MAX_Y; y >= 0; y--) {
      const idx = (y << 8) | col;
      const b = blocks[idx];
      let skyVal = 0;
      if (isNether) {
        skyVal = TRANSPARENT_LUT[b] ? 11 : 0;
      } else {
        if (LEAF_DIM_LUT[b]) {
          sky = sky > 2 ? sky - 2 : 0;
        } else if (!TRANSPARENT_LUT[b]) {
          sky = 0;
        }
        skyVal = sky;
        if (skyVal > 1 && y <= maxNonAir && skyTail < Q_CAP) {
          POOLED_SKY_Q[skyTail++] = (idx << 4) | skyVal;
        }
      }

      const emit = LIGHT_LUT[b];
      if (emit > 0) {
        light[idx] = (skyVal << 4) | emit;
        if (blkTail < Q_CAP) POOLED_BLK_Q[blkTail++] = (idx << 4) | emit;
        if (rgbArr) {
          const r = LIGHT_RGB_R[b];
          const g = LIGHT_RGB_G[b];
          const bl = LIGHT_RGB_B[b];
          if (r | g | bl) {
            const base = idx * 3;
            rgbArr[base] = r;
            rgbArr[base + 1] = g;
            rgbArr[base + 2] = bl;
            if (rgbTail < Q_CAP) POOLED_RGB_Q[rgbTail++] = (idx << 12) | (r << 8) | (g << 4) | bl;
          }
        }
      } else if (skyVal > 0) {
        light[idx] = skyVal << 4;
      }
    }
  }

  // 2. Seed sky, block, and colored RGB light bleed from loaded neighbor chunk borders
  const nW = world.getChunk(chunk.cx - 1, chunk.cz);
  const nE = world.getChunk(chunk.cx + 1, chunk.cz);
  const nN = world.getChunk(chunk.cx, chunk.cz - 1);
  const nS = world.getChunk(chunk.cx, chunk.cz + 1);

  const seedBorder = (nc, nlx, nlz, lx, lz) => {
    if (!nc) return;
    const nLight = nc.light;
    const nRgb = nc.lightRGB;
    const lCol = (lz << 4) | lx;
    const nCol = (nlz << 4) | nlx;
    for (let y = 0; y < CHUNK_HEIGHT; y++) {
      const idx = (y << 8) | lCol;
      if (!TRANSPARENT_LUT[blocks[idx]]) continue;
      const nIdx = (y << 8) | nCol;
      const nlVal = nLight[nIdx];
      let curVal = light[idx];
      if (!isNether) {
        const ns = (nlVal >> 4) - 1;
        if (ns > (curVal >> 4)) {
          curVal = (ns << 4) | (curVal & 0xf);
          light[idx] = curVal;
          if (skyTail < Q_CAP) POOLED_SKY_Q[skyTail++] = (idx << 4) | ns;
        }
      }
      const nb = (nlVal & 0xf) - 1;
      if (nb > (curVal & 0xf)) {
        curVal = (curVal & 0xf0) | nb;
        light[idx] = curVal;
        if (blkTail < Q_CAP) POOLED_BLK_Q[blkTail++] = (idx << 4) | nb;
      }
      if (rgbArr && nRgb) {
        const nBase = nIdx * 3;
        const r = nRgb[nBase] - 1;
        const g = nRgb[nBase + 1] - 1;
        const bl = nRgb[nBase + 2] - 1;
        if (r > 0 || g > 0 || bl > 0) {
          const base = idx * 3;
          const cr = rgbArr[base];
          const cg = rgbArr[base + 1];
          const cb = rgbArr[base + 2];
          if (r > cr || g > cg || bl > cb) {
            const nr = r > cr ? r : cr;
            const ng = g > cg ? g : cg;
            const nbl = bl > cb ? bl : cb;
            rgbArr[base] = nr;
            rgbArr[base + 1] = ng;
            rgbArr[base + 2] = nbl;
            if (rgbTail < Q_CAP) POOLED_RGB_Q[rgbTail++] = (idx << 12) | (nr << 8) | (ng << 4) | nbl;
          }
        }
      }
    }
  };

  for (let i = 0; i < CHUNK_SIZE; i++) {
    seedBorder(nW, 15, i, 0, i);
    seedBorder(nE, 0, i, 15, i);
    seedBorder(nN, i, 15, i, 0);
    seedBorder(nS, i, 0, i, 15);
  }

  // 3. Skylight BFS (packed 1-int queue)
  if (!isNether) {
    let head = 0;
    while (head < skyTail) {
      const entry = POOLED_SKY_Q[head++];
      const level = entry & 0xf;
      if (level <= 1) continue;
      const next = level - 1;
      const idx = entry >> 4;
      const lx = idx & 15;
      const lz = (idx >> 4) & 15;
      const y = idx >> 8;

      if (lx < 15) {
        const n = idx + 1;
        if (TRANSPARENT_LUT[blocks[n]] && (light[n] >> 4) < next) {
          light[n] = (next << 4) | (light[n] & 0xf);
          if (skyTail < Q_CAP) POOLED_SKY_Q[skyTail++] = (n << 4) | next;
        }
      }
      if (lx > 0) {
        const n = idx - 1;
        if (TRANSPARENT_LUT[blocks[n]] && (light[n] >> 4) < next) {
          light[n] = (next << 4) | (light[n] & 0xf);
          if (skyTail < Q_CAP) POOLED_SKY_Q[skyTail++] = (n << 4) | next;
        }
      }
      if (lz < 15) {
        const n = idx + 16;
        if (TRANSPARENT_LUT[blocks[n]] && (light[n] >> 4) < next) {
          light[n] = (next << 4) | (light[n] & 0xf);
          if (skyTail < Q_CAP) POOLED_SKY_Q[skyTail++] = (n << 4) | next;
        }
      }
      if (lz > 0) {
        const n = idx - 16;
        if (TRANSPARENT_LUT[blocks[n]] && (light[n] >> 4) < next) {
          light[n] = (next << 4) | (light[n] & 0xf);
          if (skyTail < Q_CAP) POOLED_SKY_Q[skyTail++] = (n << 4) | next;
        }
      }
      if (y < MAX_Y) {
        const n = idx + Y_STRIDE;
        if (TRANSPARENT_LUT[blocks[n]] && (light[n] >> 4) < next) {
          light[n] = (next << 4) | (light[n] & 0xf);
          if (skyTail < Q_CAP) POOLED_SKY_Q[skyTail++] = (n << 4) | next;
        }
      }
      if (y > 0) {
        const n = idx - Y_STRIDE;
        if (TRANSPARENT_LUT[blocks[n]] && (light[n] >> 4) < next) {
          light[n] = (next << 4) | (light[n] & 0xf);
          if (skyTail < Q_CAP) POOLED_SKY_Q[skyTail++] = (n << 4) | next;
        }
      }
    }
  }

  // 4. Scalar blocklight BFS
  let head = 0;
  while (head < blkTail) {
    const entry = POOLED_BLK_Q[head++];
    const level = entry & 0xf;
    if (level <= 1) continue;
    const next = level - 1;
    const idx = entry >> 4;
    const lx = idx & 15;
    const lz = (idx >> 4) & 15;
    const y = idx >> 8;

    if (lx < 15) {
      const n = idx + 1;
      if (TRANSPARENT_LUT[blocks[n]] && (light[n] & 0xf) < next) {
        light[n] = (light[n] & 0xf0) | next;
        if (blkTail < Q_CAP) POOLED_BLK_Q[blkTail++] = (n << 4) | next;
      }
    }
    if (lx > 0) {
      const n = idx - 1;
      if (TRANSPARENT_LUT[blocks[n]] && (light[n] & 0xf) < next) {
        light[n] = (light[n] & 0xf0) | next;
        if (blkTail < Q_CAP) POOLED_BLK_Q[blkTail++] = (n << 4) | next;
      }
    }
    if (lz < 15) {
      const n = idx + 16;
      if (TRANSPARENT_LUT[blocks[n]] && (light[n] & 0xf) < next) {
        light[n] = (light[n] & 0xf0) | next;
        if (blkTail < Q_CAP) POOLED_BLK_Q[blkTail++] = (n << 4) | next;
      }
    }
    if (lz > 0) {
      const n = idx - 16;
      if (TRANSPARENT_LUT[blocks[n]] && (light[n] & 0xf) < next) {
        light[n] = (light[n] & 0xf0) | next;
        if (blkTail < Q_CAP) POOLED_BLK_Q[blkTail++] = (n << 4) | next;
      }
    }
    if (y < MAX_Y) {
      const n = idx + Y_STRIDE;
      if (TRANSPARENT_LUT[blocks[n]] && (light[n] & 0xf) < next) {
        light[n] = (light[n] & 0xf0) | next;
        if (blkTail < Q_CAP) POOLED_BLK_Q[blkTail++] = (n << 4) | next;
      }
    }
    if (y > 0) {
      const n = idx - Y_STRIDE;
      if (TRANSPARENT_LUT[blocks[n]] && (light[n] & 0xf) < next) {
        light[n] = (light[n] & 0xf0) | next;
        if (blkTail < Q_CAP) POOLED_BLK_Q[blkTail++] = (n << 4) | next;
      }
    }
  }

  // 5. Colored RGB blocklight BFS (packed 1-int queue, direct byte arrays)
  if (rgbArr && rgbTail > 0) {
    head = 0;
    const visit = (n, nr, ng, nb) => {
      if (!TRANSPARENT_LUT[blocks[n]]) return;
      const base = n * 3;
      const cr = rgbArr[base];
      const cg = rgbArr[base + 1];
      const cb = rgbArr[base + 2];
      if (nr > cr || ng > cg || nb > cb) {
        const mr = nr > cr ? nr : cr;
        const mg = ng > cg ? ng : cg;
        const mb = nb > cb ? nb : cb;
        rgbArr[base] = mr;
        rgbArr[base + 1] = mg;
        rgbArr[base + 2] = mb;
        if (rgbTail < Q_CAP) POOLED_RGB_Q[rgbTail++] = (n << 12) | (mr << 8) | (mg << 4) | mb;
      }
    };
    while (head < rgbTail) {
      const entry = POOLED_RGB_Q[head++];
      const sr = (entry >> 8) & 0xf;
      const sg = (entry >> 4) & 0xf;
      const sb = entry & 0xf;
      if (sr <= 1 && sg <= 1 && sb <= 1) continue;
      const nr = sr > 0 ? sr - 1 : 0;
      const ng = sg > 0 ? sg - 1 : 0;
      const nb = sb > 0 ? sb - 1 : 0;
      const idx = entry >> 12;
      const lx = idx & 15;
      const lz = (idx >> 4) & 15;
      const y = idx >> 8;

      if (lx < 15) visit(idx + 1, nr, ng, nb);
      if (lx > 0) visit(idx - 1, nr, ng, nb);
      if (lz < 15) visit(idx + 16, nr, ng, nb);
      if (lz > 0) visit(idx - 16, nr, ng, nb);
      if (y < MAX_Y) visit(idx + Y_STRIDE, nr, ng, nb);
      if (y > 0) visit(idx - Y_STRIDE, nr, ng, nb);
    }
  }

  chunk.lightReady = true;
}

/**
 * One-hop border relight after generating a new chunk so caves/torches never show dark seams.
 */
export function relightBordersAfterGen(world, chunk) {
  const cLight = chunk.light;
  const isNether = world.dimension === DIMENSION.NETHER;
  const neighbors = [
    [chunk.cx - 1, chunk.cz, 0, 15, true],
    [chunk.cx + 1, chunk.cz, 15, 0, true],
    [chunk.cx, chunk.cz - 1, 0, 15, false],
    [chunk.cx, chunk.cz + 1, 15, 0, false],
  ];
  for (let ni = 0; ni < 4; ni++) {
    const [ncx, ncz, sl, nl, isX] = neighbors[ni];
    const nc = world.getChunk(ncx, ncz);
    if (!nc || !nc.lightReady) continue;
    const nBlocks = nc.blocks;
    const nLight = nc.light;
    let needsRelight = false;
    for (let i = 0; i < 16 && !needsRelight; i++) {
      const lCol = isX ? ((i << 4) | sl) : ((sl << 4) | i);
      const nCol = isX ? ((i << 4) | nl) : ((nl << 4) | i);
      for (let y = 0; y < CHUNK_HEIGHT; y++) {
        const nIdx = (y << 8) | nCol;
        if (!TRANSPARENT_LUT[nBlocks[nIdx]]) continue;
        const cl = cLight[(y << 8) | lCol];
        const nlVal = nLight[nIdx];
        if ((!isNether && (cl >> 4) - 1 > (nlVal >> 4)) || (cl & 0xf) - 1 > (nlVal & 0xf)) {
          needsRelight = true;
          break;
        }
      }
    }
    if (needsRelight) {
      computeChunkLighting(world, nc);
      nc.dirty = true;
    }
  }
}
