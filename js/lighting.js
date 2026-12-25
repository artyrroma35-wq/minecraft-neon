import { BLOCK, CHUNK_HEIGHT, CHUNK_SIZE, DIMENSION, MAX_LIGHT } from './constants.js';
import { BLOCK_DEFS, getLightRGB, isTransparent } from './blocks.js';

// Zero-GC pooled BFS buffers reused across all chunk lighting passes
const MAX_Q_INTS = 131072; // 32768 nodes * 4 ints (lx, y, lz, val)
const POOLED_SKY_Q = new Int32Array(MAX_Q_INTS);
const POOLED_BLK_Q = new Int32Array(MAX_Q_INTS);
const POOLED_RGB_Q = new Int32Array(MAX_Q_INTS); // (lx, y, lz, packedRGB: r<<8 | g<<4 | b)

const DIRS = [
  [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
];

function isLeafOrWaterDimmer(b) {
  return (
    b === BLOCK.WATER ||
    b === BLOCK.ICE ||
    b === BLOCK.OAK_LEAVES ||
    b === BLOCK.BIRCH_LEAVES ||
    b === BLOCK.SPRUCE_LEAVES ||
    b === BLOCK.PALE_OAK_LEAVES
  );
}

export function computeChunkLighting(world, chunk) {
  chunk.light.fill(0);
  if (chunk.lightRGB) chunk.lightRGB.fill(0);

  let skyTail = 0;
  let blkTail = 0;
  let rgbTail = 0;

  const pushSky = (lx, y, lz, v) => {
    if (skyTail + 4 >= MAX_Q_INTS) return;
    POOLED_SKY_Q[skyTail++] = lx;
    POOLED_SKY_Q[skyTail++] = y;
    POOLED_SKY_Q[skyTail++] = lz;
    POOLED_SKY_Q[skyTail++] = v;
  };
  const pushBlk = (lx, y, lz, v) => {
    if (blkTail + 4 >= MAX_Q_INTS) return;
    POOLED_BLK_Q[blkTail++] = lx;
    POOLED_BLK_Q[blkTail++] = y;
    POOLED_BLK_Q[blkTail++] = lz;
    POOLED_BLK_Q[blkTail++] = v;
  };
  const pushRgb = (lx, y, lz, r, g, b) => {
    if (rgbTail + 4 >= MAX_Q_INTS) return;
    POOLED_RGB_Q[rgbTail++] = lx;
    POOLED_RGB_Q[rgbTail++] = y;
    POOLED_RGB_Q[rgbTail++] = lz;
    POOLED_RGB_Q[rgbTail++] = ((r & 0xf) << 8) | ((g & 0xf) << 4) | (b & 0xf);
  };

  const isNether = world.dimension === DIMENSION.NETHER;

  // 1. Vertical skylight column seed & block emission seed
  for (let lz = 0; lz < CHUNK_SIZE; lz++) {
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      let sky = MAX_LIGHT;
      for (let y = CHUNK_HEIGHT - 1; y >= 0; y--) {
        const b = chunk.getBlock(lx, y, lz);
        if (isNether) {
          sky = isTransparent(b) ? 11 : 0;
          chunk.setSkyLight(lx, y, lz, sky);
        } else {
          if (isLeafOrWaterDimmer(b)) {
            sky = Math.max(0, sky - 2);
          } else if (!isTransparent(b)) {
            sky = 0;
          }
          chunk.setSkyLight(lx, y, lz, sky);
          if (sky > 1) pushSky(lx, y, lz, sky);
        }

        const rgb = getLightRGB(b);
        if (rgb) {
          const scalar = Math.max(rgb[0], rgb[1], rgb[2]);
          const emitScalar = BLOCK_DEFS[b]?.light || Math.min(15, scalar);
          chunk.setBlockLight(lx, y, lz, emitScalar);
          pushBlk(lx, y, lz, emitScalar);
          if (chunk.lightRGB) {
            chunk.setLightRGB(lx, y, lz, rgb[0], rgb[1], rgb[2]);
            pushRgb(lx, y, lz, rgb[0], rgb[1], rgb[2]);
          }
        }
      }
    }
  }

  // 2. Seed sky, block, and colored RGB light bleed from loaded neighbor chunk border cells
  const nW = world.getChunk(chunk.cx - 1, chunk.cz);
  const nE = world.getChunk(chunk.cx + 1, chunk.cz);
  const nN = world.getChunk(chunk.cx, chunk.cz - 1);
  const nS = world.getChunk(chunk.cx, chunk.cz + 1);
  const seedBorder = (nc, nlx, nlz, lx, lz) => {
    if (!nc) return;
    for (let y = 0; y < CHUNK_HEIGHT; y++) {
      if (!isTransparent(chunk.getBlock(lx, y, lz))) continue;
      const ns = nc.getSkyLight(nlx, y, nlz) - 1;
      if (ns > chunk.getSkyLight(lx, y, lz)) {
        chunk.setSkyLight(lx, y, lz, ns);
        pushSky(lx, y, lz, ns);
      }
      const nbVal = nc.getBlockLight(nlx, y, nlz) - 1;
      if (nbVal > chunk.getBlockLight(lx, y, lz)) {
        chunk.setBlockLight(lx, y, lz, nbVal);
        pushBlk(lx, y, lz, nbVal);
      }
      if (chunk.lightRGB && nc.lightRGB) {
        const base = ((y * CHUNK_SIZE + nlz) * CHUNK_SIZE + nlx) * 3;
        const r = nc.lightRGB[base] - 1;
        const g = nc.lightRGB[base + 1] - 1;
        const b = nc.lightRGB[base + 2] - 1;
        if (r > 0 || g > 0 || b > 0) {
          const cur = ((y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx) * 3;
          const nr = Math.max(chunk.lightRGB[cur], r);
          const ng = Math.max(chunk.lightRGB[cur + 1], g);
          const nb = Math.max(chunk.lightRGB[cur + 2], b);
          if (nr > chunk.lightRGB[cur] || ng > chunk.lightRGB[cur + 1] || nb > chunk.lightRGB[cur + 2]) {
            chunk.lightRGB[cur] = nr;
            chunk.lightRGB[cur + 1] = ng;
            chunk.lightRGB[cur + 2] = nb;
            pushRgb(lx, y, lz, nr, ng, nb);
          }
        }
      }
    }
  };
  for (let i = 0; i < CHUNK_SIZE; i++) {
    seedBorder(nW, CHUNK_SIZE - 1, i, 0, i);
    seedBorder(nE, 0, i, CHUNK_SIZE - 1, i);
    seedBorder(nN, i, CHUNK_SIZE - 1, i, 0);
    seedBorder(nS, i, 0, i, CHUNK_SIZE - 1);
  }

  // 3. Skylight BFS
  let head = 0;
  while (head < skyTail) {
    const lx = POOLED_SKY_Q[head++];
    const y = POOLED_SKY_Q[head++];
    const lz = POOLED_SKY_Q[head++];
    const level = POOLED_SKY_Q[head++];
    if (level <= 1) continue;
    const next = level - 1;
    for (let d = 0; d < 6; d++) {
      const nx = lx + DIRS[d][0];
      const ny = y + DIRS[d][1];
      const nz = lz + DIRS[d][2];
      if (nx < 0 || nx >= CHUNK_SIZE || nz < 0 || nz >= CHUNK_SIZE || ny < 0 || ny >= CHUNK_HEIGHT) continue;
      if (!isTransparent(chunk.getBlock(nx, ny, nz))) continue;
      if (chunk.getSkyLight(nx, ny, nz) < next) {
        chunk.setSkyLight(nx, ny, nz, next);
        pushSky(nx, ny, nz, next);
      }
    }
  }

  // 4. Scalar blocklight BFS
  head = 0;
  while (head < blkTail) {
    const lx = POOLED_BLK_Q[head++];
    const y = POOLED_BLK_Q[head++];
    const lz = POOLED_BLK_Q[head++];
    const level = POOLED_BLK_Q[head++];
    if (level <= 1) continue;
    const next = level - 1;
    for (let d = 0; d < 6; d++) {
      const nx = lx + DIRS[d][0];
      const ny = y + DIRS[d][1];
      const nz = lz + DIRS[d][2];
      if (nx < 0 || nx >= CHUNK_SIZE || nz < 0 || nz >= CHUNK_SIZE || ny < 0 || ny >= CHUNK_HEIGHT) continue;
      if (!isTransparent(chunk.getBlock(nx, ny, nz))) continue;
      if (chunk.getBlockLight(nx, ny, nz) < next) {
        chunk.setBlockLight(nx, ny, nz, next);
        pushBlk(nx, ny, nz, next);
      }
    }
  }

  // 5. Colored RGB blocklight BFS (separate max per channel for natural amber/cyan/violet mixing!)
  if (chunk.lightRGB) {
    const rgbArr = chunk.lightRGB;
    head = 0;
    while (head < rgbTail) {
      const lx = POOLED_RGB_Q[head++];
      const y = POOLED_RGB_Q[head++];
      const lz = POOLED_RGB_Q[head++];
      const packed = POOLED_RGB_Q[head++];
      const sr = (packed >> 8) & 0xf;
      const sg = (packed >> 4) & 0xf;
      const sb = packed & 0xf;
      if (sr <= 1 && sg <= 1 && sb <= 1) continue;
      const nr = sr > 0 ? sr - 1 : 0;
      const ng = sg > 0 ? sg - 1 : 0;
      const nb = sb > 0 ? sb - 1 : 0;
      for (let d = 0; d < 6; d++) {
        const nx = lx + DIRS[d][0];
        const ny = y + DIRS[d][1];
        const nz = lz + DIRS[d][2];
        if (nx < 0 || nx >= CHUNK_SIZE || nz < 0 || nz >= CHUNK_SIZE || ny < 0 || ny >= CHUNK_HEIGHT) continue;
        if (!isTransparent(chunk.getBlock(nx, ny, nz))) continue;
        const base = ((ny * CHUNK_SIZE + nz) * CHUNK_SIZE + nx) * 3;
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
          pushRgb(nx, ny, nz, mr, mg, mb);
        }
      }
    }
  }

  chunk.lightReady = true;
}

/**
 * One-hop border relight after generating a new chunk so caves/torches never show dark seams.
 */
export function relightBordersAfterGen(world, chunk) {
  const neighbors = [
    [chunk.cx - 1, chunk.cz, 0, CHUNK_SIZE - 1, true],
    [chunk.cx + 1, chunk.cz, CHUNK_SIZE - 1, 0, true],
    [chunk.cx, chunk.cz - 1, 0, CHUNK_SIZE - 1, false],
    [chunk.cx, chunk.cz + 1, CHUNK_SIZE - 1, 0, false],
  ];
  for (const [ncx, ncz, sl, nl, isX] of neighbors) {
    const nc = world.getChunk(ncx, ncz);
    if (!nc || !nc.lightReady) continue;
    let needsRelight = false;
    for (let i = 0; i < CHUNK_SIZE && !needsRelight; i++) {
      const lx = isX ? sl : i;
      const lz = isX ? i : sl;
      const nlx = isX ? nl : i;
      const nlz = isX ? i : nl;
      for (let y = 0; y < CHUNK_HEIGHT; y++) {
        if (!isTransparent(nc.getBlock(nlx, y, nlz))) continue;
        if (chunk.getSkyLight(lx, y, lz) - 1 > nc.getSkyLight(nlx, y, nlz) ||
            chunk.getBlockLight(lx, y, lz) - 1 > nc.getBlockLight(nlx, y, nlz)) {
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
