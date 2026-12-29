import { CHUNK_HEIGHT, CHUNK_SIZE, DIMENSION, MAX_LIGHT } from './constants.js';
import {
  LEAF_DIM_LUT,
  LIGHT_LUT,
  LIGHT_RGB_B,
  LIGHT_RGB_G,
  LIGHT_RGB_R,
  TRANSPARENT_LUT,
} from './blocks.js';

// Zero-GC packed pooled BFS queues (1 Int32 per entry!) with inQueue dedup & auto-grow
// Sky / Block entry: (idx << 4) | level   (idx <= 65535 -> 16 bits, fits Int32 cleanly)
// RGB entry:         (idx << 12) | (r << 8) | (g << 4) | b (28 bits < 2^31)
const CHUNK_VOL = CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE; // 65536 at H=256
const Q_CAP = 196608;
let POOLED_SKY_Q = new Int32Array(Q_CAP);
let POOLED_BLK_Q = new Int32Array(Q_CAP);
let POOLED_RGB_Q = new Int32Array(Q_CAP);
const IN_SKY_Q = new Uint8Array(CHUNK_VOL);
const IN_BLK_Q = new Uint8Array(CHUNK_VOL);
const IN_RGB_Q = new Uint8Array(CHUNK_VOL);

function pushSky(tail, idx, lvl) {
  if (IN_SKY_Q[idx]) return tail;
  if (tail >= POOLED_SKY_Q.length) {
    const next = new Int32Array(POOLED_SKY_Q.length * 2);
    next.set(POOLED_SKY_Q);
    POOLED_SKY_Q = next;
  }
  IN_SKY_Q[idx] = 1;
  POOLED_SKY_Q[tail] = (idx << 4) | lvl;
  return tail + 1;
}

function pushBlk(tail, idx, lvl) {
  if (IN_BLK_Q[idx]) return tail;
  if (tail >= POOLED_BLK_Q.length) {
    const next = new Int32Array(POOLED_BLK_Q.length * 2);
    next.set(POOLED_BLK_Q);
    POOLED_BLK_Q = next;
  }
  IN_BLK_Q[idx] = 1;
  POOLED_BLK_Q[tail] = (idx << 4) | lvl;
  return tail + 1;
}

function pushRgb(tail, idx, r, g, b) {
  if (IN_RGB_Q[idx]) return tail;
  if (tail >= POOLED_RGB_Q.length) {
    const next = new Int32Array(POOLED_RGB_Q.length * 2);
    next.set(POOLED_RGB_Q);
    POOLED_RGB_Q = next;
  }
  IN_RGB_Q[idx] = 1;
  POOLED_RGB_Q[tail] = (idx << 12) | (r << 8) | (g << 4) | b;
  return tail + 1;
}

const MAX_Y = CHUNK_HEIGHT - 1;
const Y_STRIDE = 256; // CHUNK_SIZE * CHUNK_SIZE

export function computeChunkLighting(world, chunk) {
  const blocks = chunk.blocks;
  const light = chunk.light;
  const rgbArr = chunk.lightRGB;
  light.fill(0);
  if (rgbArr) rgbArr.fill(0);
  IN_SKY_Q.fill(0);
  IN_BLK_Q.fill(0);
  IN_RGB_Q.fill(0);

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
        if (skyVal > 1 && y <= maxNonAir) {
          skyTail = pushSky(skyTail, idx, skyVal);
        }
      }

      const emit = LIGHT_LUT[b];
      if (emit > 0) {
        light[idx] = (skyVal << 4) | emit;
        blkTail = pushBlk(blkTail, idx, emit);
        if (rgbArr) {
          const r = LIGHT_RGB_R[b];
          const g = LIGHT_RGB_G[b];
          const bl = LIGHT_RGB_B[b];
          if (r | g | bl) {
            const base = idx * 3;
            rgbArr[base] = r;
            rgbArr[base + 1] = g;
            rgbArr[base + 2] = bl;
            rgbTail = pushRgb(rgbTail, idx, r, g, bl);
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
          skyTail = pushSky(skyTail, idx, ns);
        }
      }
      const nb = (nlVal & 0xf) - 1;
      if (nb > (curVal & 0xf)) {
        curVal = (curVal & 0xf0) | nb;
        light[idx] = curVal;
        blkTail = pushBlk(blkTail, idx, nb);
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
            rgbTail = pushRgb(rgbTail, idx, nr, ng, nbl);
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
      const idx = entry >> 4;
      IN_SKY_Q[idx] = 0;
      const level = (light[idx] >> 4) & 0xf;
      if (level <= 1) continue;
      const next = level - 1;
      const lx = idx & 15;
      const lz = (idx >> 4) & 15;
      const y = idx >> 8;

      if (lx < 15) {
        const n = idx + 1;
        if (TRANSPARENT_LUT[blocks[n]] && (light[n] >> 4) < next) {
          light[n] = (next << 4) | (light[n] & 0xf);
          skyTail = pushSky(skyTail, n, next);
        }
      }
      if (lx > 0) {
        const n = idx - 1;
        if (TRANSPARENT_LUT[blocks[n]] && (light[n] >> 4) < next) {
          light[n] = (next << 4) | (light[n] & 0xf);
          skyTail = pushSky(skyTail, n, next);
        }
      }
      if (lz < 15) {
        const n = idx + 16;
        if (TRANSPARENT_LUT[blocks[n]] && (light[n] >> 4) < next) {
          light[n] = (next << 4) | (light[n] & 0xf);
          skyTail = pushSky(skyTail, n, next);
        }
      }
      if (lz > 0) {
        const n = idx - 16;
        if (TRANSPARENT_LUT[blocks[n]] && (light[n] >> 4) < next) {
          light[n] = (next << 4) | (light[n] & 0xf);
          skyTail = pushSky(skyTail, n, next);
        }
      }
      if (y < MAX_Y) {
        const n = idx + Y_STRIDE;
        if (TRANSPARENT_LUT[blocks[n]] && (light[n] >> 4) < next) {
          light[n] = (next << 4) | (light[n] & 0xf);
          skyTail = pushSky(skyTail, n, next);
        }
      }
      if (y > 0) {
        const n = idx - Y_STRIDE;
        if (TRANSPARENT_LUT[blocks[n]] && (light[n] >> 4) < next) {
          light[n] = (next << 4) | (light[n] & 0xf);
          skyTail = pushSky(skyTail, n, next);
        }
      }
    }
  }

  // 4. Scalar blocklight BFS
  let head = 0;
  while (head < blkTail) {
    const entry = POOLED_BLK_Q[head++];
    const idx = entry >> 4;
    IN_BLK_Q[idx] = 0;
    const level = light[idx] & 0xf;
    if (level <= 1) continue;
    const next = level - 1;
    const lx = idx & 15;
    const lz = (idx >> 4) & 15;
    const y = idx >> 8;

    if (lx < 15) {
      const n = idx + 1;
      if (TRANSPARENT_LUT[blocks[n]] && (light[n] & 0xf) < next) {
        light[n] = (light[n] & 0xf0) | next;
        blkTail = pushBlk(blkTail, n, next);
      }
    }
    if (lx > 0) {
      const n = idx - 1;
      if (TRANSPARENT_LUT[blocks[n]] && (light[n] & 0xf) < next) {
        light[n] = (light[n] & 0xf0) | next;
        blkTail = pushBlk(blkTail, n, next);
      }
    }
    if (lz < 15) {
      const n = idx + 16;
      if (TRANSPARENT_LUT[blocks[n]] && (light[n] & 0xf) < next) {
        light[n] = (light[n] & 0xf0) | next;
        blkTail = pushBlk(blkTail, n, next);
      }
    }
    if (lz > 0) {
      const n = idx - 16;
      if (TRANSPARENT_LUT[blocks[n]] && (light[n] & 0xf) < next) {
        light[n] = (light[n] & 0xf0) | next;
        blkTail = pushBlk(blkTail, n, next);
      }
    }
    if (y < MAX_Y) {
      const n = idx + Y_STRIDE;
      if (TRANSPARENT_LUT[blocks[n]] && (light[n] & 0xf) < next) {
        light[n] = (light[n] & 0xf0) | next;
        blkTail = pushBlk(blkTail, n, next);
      }
    }
    if (y > 0) {
      const n = idx - Y_STRIDE;
      if (TRANSPARENT_LUT[blocks[n]] && (light[n] & 0xf) < next) {
        light[n] = (light[n] & 0xf0) | next;
        blkTail = pushBlk(blkTail, n, next);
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
        rgbTail = pushRgb(rgbTail, n, mr, mg, mb);
      }
    };
    while (head < rgbTail) {
      const entry = POOLED_RGB_Q[head++];
      const idx = entry >> 12;
      IN_RGB_Q[idx] = 0;
      const base = idx * 3;
      const sr = rgbArr[base];
      const sg = rgbArr[base + 1];
      const sb = rgbArr[base + 2];
      if (sr <= 1 && sg <= 1 && sb <= 1) continue;
      const nr = sr > 0 ? sr - 1 : 0;
      const ng = sg > 0 ? sg - 1 : 0;
      const nb = sb > 0 ? sb - 1 : 0;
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
    const cRgb = chunk.lightRGB;
    const nRgb = nc.lightRGB;
    let needsRelight = false;
    for (let i = 0; i < 16 && !needsRelight; i++) {
      const lCol = isX ? ((i << 4) | sl) : ((sl << 4) | i);
      const nCol = isX ? ((i << 4) | nl) : ((nl << 4) | i);
      for (let y = 0; y < CHUNK_HEIGHT; y++) {
        const nIdx = (y << 8) | nCol;
        if (!TRANSPARENT_LUT[nBlocks[nIdx]]) continue;
        const lIdx = (y << 8) | lCol;
        const cl = cLight[lIdx];
        const nlVal = nLight[nIdx];
        if ((!isNether && (cl >> 4) - 1 > (nlVal >> 4)) || (cl & 0xf) - 1 > (nlVal & 0xf)) {
          needsRelight = true;
          break;
        }
        if (cRgb && nRgb) {
          const cb = lIdx * 3;
          const nb = nIdx * 3;
          if (cRgb[cb] - 1 > nRgb[nb] || cRgb[cb + 1] - 1 > nRgb[nb + 1] || cRgb[cb + 2] - 1 > nRgb[nb + 2]) {
            needsRelight = true;
            break;
          }
        }
      }
    }
    if (needsRelight) {
      computeChunkLighting(world, nc);
      nc.dirty = true;
    }
  }
}
