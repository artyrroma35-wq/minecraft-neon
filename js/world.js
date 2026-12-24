import {
  BIOME,
  BLOCK,
  CHUNK_HEIGHT,
  CHUNK_SIZE,
  MAX_LIGHT,
  SEA_LEVEL,
} from './constants.js';
import {
  BLOCK_DEFS,
  FUEL_VALUES,
  SMELT_RECIPES,
  getDef,
  getMaxStack,
  isSolid,
  isTransparent,
} from './blocks.js';
import { WorldNoise, hashSeed, mulberry32 } from './noise.js';
import { computeChunkLighting as runChunkLighting } from './lighting.js';

export function chunkCoord(v) {
  return Math.floor(v / CHUNK_SIZE);
}

export function localCoord(v) {
  return ((v % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
}

export function chunkKey(cx, cz) {
  return `${cx},${cz}`;
}

export function posKey(x, y, z) {
  return `${x},${y},${z}`;
}

function blockIndex(lx, y, lz) {
  return (y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx;
}

export class Chunk {
  constructor(cx, cz) {
    this.cx = cx;
    this.cz = cz;
    this.blocks = new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE);
    this.light = new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE);
    this.lightRGB = new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE * 3);
    this.biomes = new Array(CHUNK_SIZE * CHUNK_SIZE).fill(BIOME.PLAINS);
    this.dirty = true;
    this.generated = false;
    this.lightReady = false;
    this.modifiedBlocks = new Map();
  }

  getBlock(lx, y, lz) {
    if (y < 0 || y >= CHUNK_HEIGHT) return BLOCK.AIR;
    return this.blocks[blockIndex(lx, y, lz)];
  }

  setBlock(lx, y, lz, id, recordDelta = false) {
    if (y < 0 || y >= CHUNK_HEIGHT) return;
    const idx = blockIndex(lx, y, lz);
    this.blocks[idx] = id;
    if (recordDelta) {
      this.modifiedBlocks.set(idx, id);
    }
    this.dirty = true;
  }

  getSkyLight(lx, y, lz) {
    if (y >= CHUNK_HEIGHT) return MAX_LIGHT;
    if (y < 0) return 0;
    return (this.light[blockIndex(lx, y, lz)] >> 4) & 0xf;
  }

  getBlockLight(lx, y, lz) {
    if (y < 0 || y >= CHUNK_HEIGHT) return 0;
    return this.light[blockIndex(lx, y, lz)] & 0xf;
  }

  setSkyLight(lx, y, lz, val) {
    if (y < 0 || y >= CHUNK_HEIGHT) return;
    const idx = blockIndex(lx, y, lz);
    this.light[idx] = (this.light[idx] & 0x0f) | ((val & 0xf) << 4);
  }

  setBlockLight(lx, y, lz, val) {
    if (y < 0 || y >= CHUNK_HEIGHT) return;
    const idx = blockIndex(lx, y, lz);
    this.light[idx] = (this.light[idx] & 0xf0) | (val & 0xf);
  }

  getLightRGB(lx, y, lz) {
    if (y < 0 || y >= CHUNK_HEIGHT) return [0, 0, 0];
    const base = blockIndex(lx, y, lz) * 3;
    return [this.lightRGB[base], this.lightRGB[base + 1], this.lightRGB[base + 2]];
  }

  setLightRGB(lx, y, lz, r, g, b) {
    if (y < 0 || y >= CHUNK_HEIGHT) return;
    const base = blockIndex(lx, y, lz) * 3;
    this.lightRGB[base] = r & 0xf;
    this.lightRGB[base + 1] = g & 0xf;
    this.lightRGB[base + 2] = b & 0xf;
  }

  getBiomeAt(lx, lz) {
    return this.biomes[lz * CHUNK_SIZE + lx] || BIOME.PLAINS;
  }
}

export class World {
  constructor({ seed = 1337, worldType = 'default', createNoise2D = null, createNoise3D = null } = {}) {
    this.seed = hashSeed(seed);
    this.seedInput = seed;
    this.worldType = worldType; // 'default' | 'amplified' | 'islands' | 'skyblock' | 'superflat'
    this.noise = new WorldNoise(this.seed, createNoise2D, createNoise3D, worldType);
    this.chunks = new Map();
    this.savedDeltas = new Map(); // chunkKey -> Map<idx, blockId>
    this.furnaces = new Map(); // "x,y,z" -> { input, fuel, output, burnTime, burnTotal, cookTime }
    this.chests = new Map(); // "x,y,z" -> Array(27)
    this.fluidQueue = [];
    this.fluidQueuedSet = new Set();
    this.gravityQueue = [];
    this.fluidTickAccum = 0;
    this.gravityTickAccum = 0;
    this.onBlockChange = null;
  }

  getChunk(cx, cz) {
    return this.chunks.get(chunkKey(cx, cz)) || null;
  }

  ensureChunk(cx, cz) {
    const key = chunkKey(cx, cz);
    let chunk = this.chunks.get(key);
    if (!chunk) {
      chunk = this.generateChunk(cx, cz);
    }
    return chunk;
  }

  getBlock(wx, wy, wz) {
    if (wy < 0 || wy >= CHUNK_HEIGHT) return BLOCK.AIR;
    const chunk = this.chunks.get(chunkKey(chunkCoord(wx), chunkCoord(wz)));
    if (!chunk) return BLOCK.AIR;
    return chunk.getBlock(localCoord(wx), wy, localCoord(wz));
  }

  getBiome(wx, wz) {
    const chunk = this.chunks.get(chunkKey(chunkCoord(wx), chunkCoord(wz)));
    if (chunk) return chunk.getBiomeAt(localCoord(wx), localCoord(wz));
    if (this.worldType === 'superflat') return BIOME.PLAINS;
    return this.noise.getBiome(wx, wz);
  }

  getSkyLight(wx, wy, wz) {
    if (wy >= CHUNK_HEIGHT) return MAX_LIGHT;
    if (wy < 0) return 0;
    const chunk = this.chunks.get(chunkKey(chunkCoord(wx), chunkCoord(wz)));
    if (!chunk) return MAX_LIGHT;
    return chunk.getSkyLight(localCoord(wx), wy, localCoord(wz));
  }

  getBlockLight(wx, wy, wz) {
    if (wy < 0 || wy >= CHUNK_HEIGHT) return 0;
    const chunk = this.chunks.get(chunkKey(chunkCoord(wx), chunkCoord(wz)));
    if (!chunk) return 0;
    return chunk.getBlockLight(localCoord(wx), wy, localCoord(wz));
  }

  getLight(wx, wy, wz) {
    return { sky: this.getSkyLight(wx, wy, wz), block: this.getBlockLight(wx, wy, wz) };
  }

  getLightRGB(wx, wy, wz) {
    if (wy < 0 || wy >= CHUNK_HEIGHT) return [0, 0, 0];
    const chunk = this.chunks.get(chunkKey(chunkCoord(wx), chunkCoord(wz)));
    if (!chunk || !chunk.lightRGB) return [0, 0, 0];
    return chunk.getLightRGB(localCoord(wx), wy, localCoord(wz));
  }

  getHighestOpaqueY(wx, wz) {
    const chunk = this.chunks.get(chunkKey(chunkCoord(wx), chunkCoord(wz)));
    if (!chunk) return -1;
    const lx = localCoord(wx);
    const lz = localCoord(wz);
    for (let y = CHUNK_HEIGHT - 1; y >= 0; y--) {
      const b = chunk.getBlock(lx, y, lz);
      if (b !== BLOCK.AIR && b !== BLOCK.TALL_GRASS && b !== BLOCK.POPPY && b !== BLOCK.DANDELION && b !== BLOCK.TORCH) {
        return y + 1;
      }
    }
    return -1;
  }

  getSurfaceY(wx, wz) {
    if (this.worldType === 'superflat') return 5;
    const chunk = this.chunks.get(chunkKey(chunkCoord(wx), chunkCoord(wz)));
    if (chunk) {
      const lx = localCoord(wx);
      const lz = localCoord(wz);
      for (let y = CHUNK_HEIGHT - 1; y >= 0; y--) {
        const b = chunk.getBlock(lx, y, lz);
        if (b !== BLOCK.AIR && b !== BLOCK.TALL_GRASS && b !== BLOCK.POPPY && b !== BLOCK.DANDELION) {
          return y + 1;
        }
      }
    }
    return this.noise.getHeight(wx, wz) + 1;
  }

  findSpawnPoint() {
    if (this.worldType === 'superflat') {
      return { x: 0.5, y: 6, z: 0.5 };
    }
    if (this.worldType === 'skyblock') {
      return { x: 3.5, y: 50, z: 3.5 };
    }
    // Search outward for dry land above sea level
    for (let r = 0; r <= 96; r += 4) {
      const samples = r === 0 ? [[0, 0]] : [[r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, -r], [r, -r], [-r, r]];
      for (const [sx, sz] of samples) {
        const biome = this.noise.getBiome(sx, sz);
        if (biome === BIOME.OCEAN) continue;
        const h = this.noise.getHeight(sx, sz, biome);
        if (h >= SEA_LEVEL + 1 && h <= 64) {
          return { x: sx + 0.5, y: h + 2, z: sz + 0.5 };
        }
      }
    }
    return { x: 0.5, y: SEA_LEVEL + 8, z: 0.5 };
  }

  setBlock(wx, wy, wz, id, recordDelta = true, emitNet = true) {
    if (wy < 0 || wy >= CHUNK_HEIGHT) return false;
    const cx = chunkCoord(wx);
    const cz = chunkCoord(wz);
    const lx = localCoord(wx);
    const lz = localCoord(wz);
    const key = chunkKey(cx, cz);
    const chunk = this.chunks.get(key);
    if (!chunk) {
      if (recordDelta) {
        let deltaMap = this.savedDeltas.get(key);
        if (!deltaMap) {
          deltaMap = new Map();
          this.savedDeltas.set(key, deltaMap);
        }
        deltaMap.set(blockIndex(lx, wy, lz), id);
      }
      return false;
    }

    const prev = chunk.getBlock(lx, wy, lz);
    if (prev === id) return false;

    chunk.setBlock(lx, wy, lz, id, recordDelta);
    if (emitNet && this.onBlockChange) {
      this.onBlockChange(wx, wy, wz, id, prev);
    }

    // Clean up block entities if broken
    if (prev === BLOCK.FURNACE || prev === BLOCK.FURNACE_LIT) {
      if (id !== BLOCK.FURNACE && id !== BLOCK.FURNACE_LIT) {
        this.furnaces.delete(posKey(wx, wy, wz));
      }
    }
    if (prev === BLOCK.CHEST && id !== BLOCK.CHEST) {
      this.chests.delete(posKey(wx, wy, wz));
    }

    // Initialize block entities if placed
    if (id === BLOCK.FURNACE) {
      this.getOrCreateFurnace(wx, wy, wz);
    } else if (id === BLOCK.CHEST) {
      this.getOrCreateChest(wx, wy, wz);
    }

    // Mark neighbor chunks dirty on chunk border
    if (lx === 0) this.markDirty(cx - 1, cz);
    if (lx === CHUNK_SIZE - 1) this.markDirty(cx + 1, cz);
    if (lz === 0) this.markDirty(cx, cz - 1);
    if (lz === CHUNK_SIZE - 1) this.markDirty(cx, cz + 1);

    // Update lighting incrementally
    this.recomputeLocalLight(wx, wy, wz);

    // Check gravity blocks above / self
    if (BLOCK_DEFS[id]?.gravity) {
      this.scheduleGravity(wx, wy, wz);
    }
    if (id === BLOCK.AIR || !isSolid(id)) {
      for (let ay = wy + 1; ay < CHUNK_HEIGHT; ay++) {
        const above = this.getBlock(wx, ay, wz);
        if (BLOCK_DEFS[above]?.gravity) {
          this.scheduleGravity(wx, ay, wz);
        } else {
          break;
        }
      }
    }

    // Schedule fluid check around changed block
    if (id === BLOCK.WATER || id === BLOCK.LAVA || id === BLOCK.AIR) {
      this.scheduleFluidNeighbors(wx, wy, wz);
    }

    return true;
  }

  markDirty(cx, cz) {
    const c = this.chunks.get(chunkKey(cx, cz));
    if (c) c.dirty = true;
  }

  scheduleGravity(wx, wy, wz) {
    this.gravityQueue.push({ x: wx, y: wy, z: wz });
  }

  scheduleFluid(wx, wy, wz) {
    const k = posKey(wx, wy, wz);
    if (this.fluidQueuedSet.has(k) || this.fluidQueue.length > 512) return;
    this.fluidQueuedSet.add(k);
    this.fluidQueue.push({ x: wx, y: wy, z: wz });
  }

  scheduleFluidNeighbors(wx, wy, wz) {
    const coords = [
      [wx, wy, wz],
      [wx + 1, wy, wz],
      [wx - 1, wy, wz],
      [wx, wy, wz + 1],
      [wx, wy, wz - 1],
      [wx, wy + 1, wz],
      [wx, wy - 1, wz],
    ];
    for (const [x, y, z] of coords) {
      const b = this.getBlock(x, y, z);
      if (b === BLOCK.WATER || b === BLOCK.LAVA) {
        this.scheduleFluid(x, y, z);
      }
    }
  }

  generateChunk(cx, cz) {
    const key = chunkKey(cx, cz);
    const existing = this.chunks.get(key);
    if (existing && existing.generated) return existing;

    const chunk = new Chunk(cx, cz);
    const rng = mulberry32(this.seed ^ Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663));
    const wx0 = cx * CHUNK_SIZE;
    const wz0 = cz * CHUNK_SIZE;

    if (this.worldType === 'superflat') {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          chunk.biomes[lz * CHUNK_SIZE + lx] = BIOME.PLAINS;
          chunk.setBlock(lx, 0, lz, BLOCK.BEDROCK);
          chunk.setBlock(lx, 1, lz, BLOCK.DIRT);
          chunk.setBlock(lx, 2, lz, BLOCK.DIRT);
          chunk.setBlock(lx, 3, lz, BLOCK.DIRT);
          chunk.setBlock(lx, 4, lz, BLOCK.GRASS);
        }
      }
    } else if (this.worldType === 'skyblock') {
      // Void skyblock with rich starter floating island in chunk (0, 0)
      if (cx === 0 && cz === 0) {
        for (let lz = 1; lz <= 6; lz++) {
          for (let lx = 1; lx <= 6; lx++) {
            chunk.setBlock(lx, 46, lz, BLOCK.STONE);
            chunk.setBlock(lx, 47, lz, BLOCK.DIRT);
            chunk.setBlock(lx, 48, lz, BLOCK.GRASS);
          }
        }
        chunk.setBlock(3, 46, 3, BLOCK.BEDROCK);
        this._placeOakTree(chunk, 5, 49, 5, rng);
        chunk.setBlock(2, 49, 2, BLOCK.CHEST);
        chunk.setBlock(2, 49, 3, BLOCK.LANTERN);
        const chest = this.getOrCreateChest(2, 49, 2);
        chest[0] = { id: BLOCK.ICE, count: 2 };
        chest[1] = { id: 228, count: 1 }; // Lava bucket
        chest[2] = { id: 211, count: 6 }; // Bread
        chest[3] = { id: 221, count: 4 }; // Bones
        chest[4] = { id: 236, count: 1 }; // Golden Apple
        chest[5] = { id: BLOCK.OAK_LOG, count: 8 };
      }
    } else {
      const heights = new Int16Array(CHUNK_SIZE * CHUNK_SIZE);
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const wx = wx0 + lx;
          const wz = wz0 + lz;
          const biome = this.noise.getBiome(wx, wz);
          const h = this.noise.getHeight(wx, wz, biome);
          chunk.biomes[lz * CHUNK_SIZE + lx] = biome;
          heights[lz * CHUNK_SIZE + lx] = h;

          // Bedrock floor (y=0 solid + jagged y=1..2)
          chunk.setBlock(lx, 0, lz, BLOCK.BEDROCK);
          if (rng() < 0.65) chunk.setBlock(lx, 1, lz, BLOCK.BEDROCK);

          for (let y = 1; y <= h; y++) {
            if (chunk.getBlock(lx, y, lz) === BLOCK.BEDROCK) continue;

            // Surface & subsurface layers
            if (y === h) {
              if (biome === BIOME.DESERT || biome === BIOME.BEACH) {
                chunk.setBlock(lx, y, lz, BLOCK.SAND);
              } else if (biome === BIOME.OCEAN && h < SEA_LEVEL - 2) {
                chunk.setBlock(lx, y, lz, rng() < 0.25 ? BLOCK.GRAVEL : (rng() < 0.15 ? BLOCK.CLAY : BLOCK.SAND));
              } else if (biome === BIOME.MOUNTAINS && h >= 58) {
                chunk.setBlock(lx, y, lz, BLOCK.SNOW_BLOCK);
              } else if (biome === BIOME.MOUNTAINS && h >= 50) {
                chunk.setBlock(lx, y, lz, BLOCK.STONE);
              } else if (h < SEA_LEVEL - 1) {
                chunk.setBlock(lx, y, lz, rng() < 0.35 ? BLOCK.SAND : BLOCK.DIRT);
              } else {
                chunk.setBlock(lx, y, lz, BLOCK.GRASS);
              }
            } else if (y >= h - 3) {
              if (biome === BIOME.DESERT) {
                chunk.setBlock(lx, y, lz, y >= h - 2 ? BLOCK.SAND : BLOCK.SANDSTONE);
              } else if (biome === BIOME.BEACH) {
                chunk.setBlock(lx, y, lz, BLOCK.SAND);
              } else if (biome === BIOME.MOUNTAINS && h >= 52) {
                chunk.setBlock(lx, y, lz, BLOCK.STONE);
              } else {
                chunk.setBlock(lx, y, lz, BLOCK.DIRT);
              }
            } else {
              // Stone with stratified ores
              let block = BLOCK.STONE;
              if (!this.noise.isCave(wx, y, wz, h)) {
                const oreRoll = rng();
                if (y <= 15 && oreRoll < 0.0045) block = BLOCK.DIAMOND_ORE;
                else if (y <= 20 && oreRoll < 0.011) block = BLOCK.REDSTONE_ORE;
                else if (y <= 32 && biome === BIOME.MOUNTAINS && oreRoll < 0.0135) block = BLOCK.EMERALD_ORE;
                else if (y <= 28 && oreRoll < 0.019) block = BLOCK.GOLD_ORE;
                else if (y <= 52 && oreRoll < 0.036) block = BLOCK.IRON_ORE;
                else if (y <= 68 && oreRoll < 0.056) block = BLOCK.COAL_ORE;
                else if (oreRoll > 0.985) block = BLOCK.GRAVEL;
                else if (oreRoll > 0.972) block = BLOCK.DIRT;
                chunk.setBlock(lx, y, lz, block);
              } else if (y <= 7) {
                chunk.setBlock(lx, y, lz, BLOCK.LAVA);
              }
            }
          }

          // Water up to sea level (ice on frozen taiga surface)
          if (h < SEA_LEVEL) {
            for (let y = h + 1; y <= SEA_LEVEL; y++) {
              if (y === SEA_LEVEL && biome === BIOME.TAIGA && rng() < 0.45) {
                chunk.setBlock(lx, y, lz, BLOCK.ICE);
              } else {
                chunk.setBlock(lx, y, lz, BLOCK.WATER);
              }
            }
          }
        }
      }

      // Surface flora & trees (safe interior placement to avoid heavy border tearing)
      for (let lz = 2; lz < CHUNK_SIZE - 2; lz++) {
        for (let lx = 2; lx < CHUNK_SIZE - 2; lx++) {
          const h = heights[lz * CHUNK_SIZE + lx];
          if (h <= SEA_LEVEL) continue;
          const biome = chunk.getBiomeAt(lx, lz);
          const surface = chunk.getBlock(lx, h, lz);
          const roll = rng();

          if (surface === BLOCK.GRASS) {
            let treeChance = 0;
            if (biome === BIOME.FOREST) treeChance = 0.045;
            else if (biome === BIOME.BIRCH_FOREST) treeChance = 0.042;
            else if (biome === BIOME.TAIGA) treeChance = 0.042;
            else if (biome === BIOME.SWAMP) treeChance = 0.024;
            else if (biome === BIOME.PLAINS) treeChance = 0.006;

            if (roll < treeChance) {
              if (biome === BIOME.BIRCH_FOREST) {
                this._placeBirchTree(chunk, lx, h + 1, lz, rng);
              } else if (biome === BIOME.TAIGA) {
                this._placeSpruceTree(chunk, lx, h + 1, lz, rng);
              } else if (biome === BIOME.PALE_GARDEN) {
                this._placePaleOakTree(chunk, lx, h + 1, lz, rng);
              } else {
                this._placeOakTree(chunk, lx, h + 1, lz, rng);
              }
            } else if (roll < treeChance + 0.14) {
              chunk.setBlock(lx, h + 1, lz, BLOCK.TALL_GRASS);
            } else if (roll < treeChance + 0.156) {
              chunk.setBlock(lx, h + 1, lz, rng() < 0.5 ? BLOCK.POPPY : BLOCK.DANDELION);
            }
          } else if (surface === BLOCK.SAND && biome === BIOME.DESERT) {
            if (roll < 0.012) {
              const cactusH = 2 + Math.floor(rng() * 2);
              for (let dy = 1; dy <= cactusH; dy++) {
                chunk.setBlock(lx, h + dy, lz, BLOCK.CACTUS);
              }
            }
          }

          // Sugar cane near water at sea level edge
          if (h === SEA_LEVEL + 1 && (surface === BLOCK.SAND || surface === BLOCK.GRASS) && roll > 0.94) {
            const nearWater =
              chunk.getBlock(lx + 1, SEA_LEVEL, lz) === BLOCK.WATER ||
              chunk.getBlock(lx - 1, SEA_LEVEL, lz) === BLOCK.WATER ||
              chunk.getBlock(lx, SEA_LEVEL, lz + 1) === BLOCK.WATER ||
              chunk.getBlock(lx, SEA_LEVEL, lz - 1) === BLOCK.WATER;
            if (nearWater && chunk.getBlock(lx, h + 1, lz) === BLOCK.AIR) {
              const ch = 2 + Math.floor(rng() * 2);
              for (let dy = 1; dy <= ch; dy++) {
                chunk.setBlock(lx, h + dy, lz, BLOCK.SUGAR_CANE);
              }
            }
          }
        }
      }

      // Rare desert/plains wooden shelter with crafting table + chest + torch
      if (Math.abs(cx) >= 1 && Math.abs(cz) >= 1 && rng() < 0.035) {
        const hx = 6;
        const hz = 6;
        const groundY = heights[hz * CHUNK_SIZE + hx];
        const biome = chunk.getBiomeAt(hx, hz);
        if (groundY >= SEA_LEVEL + 2 && groundY <= 48 && biome !== BIOME.OCEAN && biome !== BIOME.MOUNTAINS) {
          this._placeStarterHut(chunk, wx0, wz0, hx, groundY, hz, rng);
        }
      }

      // Cozy campsites with Campfire, Log seats, Lantern & loot Chest
      if (Math.abs(cx) >= 1 && Math.abs(cz) >= 1 && rng() < 0.03) {
        const hx = 7;
        const hz = 7;
        const gy = heights[hz * CHUNK_SIZE + hx];
        const biome = chunk.getBiomeAt(hx, hz);
        if (gy >= SEA_LEVEL + 2 && gy <= 46 && biome !== BIOME.OCEAN && biome !== BIOME.DESERT) {
          this._placeCampsite(chunk, wx0, wz0, hx, gy, hz, rng);
        }
      }

      // Underground glowing Amethyst Geode
      if (rng() < 0.045) {
        this._placeAmethystGeode(chunk, 8, 13 + Math.floor(rng() * 8), 8, rng);
      }
    }

    // Re-apply saved player modifications
    const saved = this.savedDeltas.get(key);
    if (saved) {
      for (const [idx, bid] of saved.entries()) {
        chunk.blocks[idx] = bid;
        chunk.modifiedBlocks.set(idx, bid);
      }
    }

    chunk.generated = true;
    chunk.dirty = true;
    this.chunks.set(key, chunk);
    this.computeChunkLighting(chunk);

    // Mark neighbors dirty so border faces cull properly
    this.markDirty(cx - 1, cz);
    this.markDirty(cx + 1, cz);
    this.markDirty(cx, cz - 1);
    this.markDirty(cx, cz + 1);

    return chunk;
  }

  _placeOakTree(chunk, lx, y0, lz, rng) {
    const trunkH = 4 + Math.floor(rng() * 2);
    if (y0 + trunkH + 2 >= CHUNK_HEIGHT) return;
    for (let y = 0; y < trunkH; y++) {
      chunk.setBlock(lx, y0 + y, lz, BLOCK.OAK_LOG);
    }
    for (let dy = -1; dy <= 2; dy++) {
      const r = dy >= 1 ? 1 : 2;
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) === r && Math.abs(dz) === r && (dy === 2 || rng() < 0.45)) continue;
          const nx = lx + dx;
          const nz = lz + dz;
          const ny = y0 + trunkH - 1 + dy;
          if (nx < 0 || nx >= CHUNK_SIZE || nz < 0 || nz >= CHUNK_SIZE || ny >= CHUNK_HEIGHT) continue;
          if (chunk.getBlock(nx, ny, nz) === BLOCK.AIR) {
            chunk.setBlock(nx, ny, nz, BLOCK.OAK_LEAVES);
          }
        }
      }
    }
  }

  _placeBirchTree(chunk, lx, y0, lz, rng) {
    const trunkH = 5 + Math.floor(rng() * 2);
    if (y0 + trunkH + 2 >= CHUNK_HEIGHT) return;
    for (let y = 0; y < trunkH; y++) {
      chunk.setBlock(lx, y0 + y, lz, BLOCK.BIRCH_LOG);
    }
    for (let dy = -1; dy <= 2; dy++) {
      const r = dy >= 1 ? 1 : 2;
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) === r && Math.abs(dz) === r && (dy === 2 || rng() < 0.4)) continue;
          const nx = lx + dx;
          const nz = lz + dz;
          const ny = y0 + trunkH - 1 + dy;
          if (nx < 0 || nx >= CHUNK_SIZE || nz < 0 || nz >= CHUNK_SIZE || ny >= CHUNK_HEIGHT) continue;
          if (chunk.getBlock(nx, ny, nz) === BLOCK.AIR) {
            chunk.setBlock(nx, ny, nz, BLOCK.BIRCH_LEAVES);
          }
        }
      }
    }
  }

  _placeSpruceTree(chunk, lx, y0, lz, rng) {
    const trunkH = 6 + Math.floor(rng() * 2);
    if (y0 + trunkH + 2 >= CHUNK_HEIGHT) return;
    for (let y = 0; y < trunkH; y++) {
      chunk.setBlock(lx, y0 + y, lz, BLOCK.SPRUCE_LOG);
    }
    for (let dy = 0; dy <= trunkH - 1; dy++) {
      const r = dy === trunkH - 1 ? 0 : dy % 2 === 0 ? 2 : 1;
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (r === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
          const nx = lx + dx;
          const nz = lz + dz;
          const ny = y0 + 2 + dy;
          if (nx < 0 || nx >= CHUNK_SIZE || nz < 0 || nz >= CHUNK_SIZE || ny >= CHUNK_HEIGHT) continue;
          if (chunk.getBlock(nx, ny, nz) === BLOCK.AIR) {
            chunk.setBlock(nx, ny, nz, BLOCK.SPRUCE_LEAVES);
          }
        }
      }
    }
  }

  _placeStarterHut(chunk, wx0, wz0, x0, y0, z0, rng) {
    if (y0 + 6 >= CHUNK_HEIGHT || x0 + 4 >= CHUNK_SIZE || z0 + 4 >= CHUNK_SIZE) return;
    for (let dz = 0; dz < 5; dz++) {
      for (let dx = 0; dx < 5; dx++) {
        chunk.setBlock(x0 + dx, y0, z0 + dz, BLOCK.OAK_PLANKS);
        for (let dy = 1; dy <= 3; dy++) {
          const edge = dx === 0 || dx === 4 || dz === 0 || dz === 4;
          const corner = (dx === 0 || dx === 4) && (dz === 0 || dz === 4);
          if (edge) {
            if (dx === 2 && dz === 0 && dy <= 2) {
              chunk.setBlock(x0 + dx, y0 + dy, z0 + dz, BLOCK.AIR); // doorway
            } else if (corner) {
              chunk.setBlock(x0 + dx, y0 + dy, z0 + dz, BLOCK.OAK_LOG);
            } else if (dy === 2 && (dx === 2 || dz === 2)) {
              chunk.setBlock(x0 + dx, y0 + dy, z0 + dz, BLOCK.GLASS);
            } else {
              chunk.setBlock(x0 + dx, y0 + dy, z0 + dz, BLOCK.OAK_PLANKS);
            }
          } else {
            chunk.setBlock(x0 + dx, y0 + dy, z0 + dz, BLOCK.AIR);
          }
        }
        chunk.setBlock(x0 + dx, y0 + 4, z0 + dz, BLOCK.COBBLESTONE);
      }
    }
    chunk.setBlock(x0 + 1, y0 + 1, z0 + 3, BLOCK.CRAFTING_TABLE);
    chunk.setBlock(x0 + 3, y0 + 1, z0 + 3, BLOCK.CHEST);
    chunk.setBlock(x0 + 2, y0 + 2, z0 + 3, BLOCK.TORCH);
    const chest = this.getOrCreateChest(wx0 + x0 + 3, y0 + 1, wz0 + z0 + 3);
    chest[0] = { id: 211, count: 4 }; // Bread
    chest[1] = { id: 36, count: 8 }; // Torches
    chest[2] = { id: 203, count: 3 + Math.floor(rng() * 4) }; // Iron ingots
  }

  _placePaleOakTree(chunk, lx, y0, lz, rng) {
    const trunkH = 5 + Math.floor(rng() * 2);
    if (y0 + trunkH + 2 >= CHUNK_HEIGHT) return;
    for (let y = 0; y < trunkH; y++) chunk.setBlock(lx, y0 + y, lz, BLOCK.PALE_OAK_LOG);
    for (let dy = -1; dy <= 2; dy++) {
      const r = dy >= 1 ? 1 : 2;
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) === r && Math.abs(dz) === r && rng() < 0.4) continue;
          const nx = lx + dx;
          const nz = lz + dz;
          const ny = y0 + trunkH - 1 + dy;
          if (nx < 0 || nx >= CHUNK_SIZE || nz < 0 || nz >= CHUNK_SIZE || ny >= CHUNK_HEIGHT) continue;
          if (chunk.getBlock(nx, ny, nz) === BLOCK.AIR) chunk.setBlock(nx, ny, nz, BLOCK.PALE_OAK_LEAVES);
        }
      }
    }
  }

  _placeCampsite(chunk, wx0, wz0, hx, y0, hz, rng) {
    if (y0 + 3 >= CHUNK_HEIGHT) return;
    chunk.setBlock(hx, y0 + 1, hz, BLOCK.CAMPFIRE);
    chunk.setBlock(hx - 2, y0 + 1, hz, BLOCK.OAK_LOG);
    chunk.setBlock(hx + 2, y0 + 1, hz, BLOCK.OAK_LOG);
    chunk.setBlock(hx, y0 + 1, hz + 2, BLOCK.HAY_BALE);
    chunk.setBlock(hx + 1, y0 + 1, hz - 2, BLOCK.LANTERN);
    chunk.setBlock(hx - 1, y0 + 1, hz - 2, BLOCK.CHEST);
    const chest = this.getOrCreateChest(wx0 + hx - 1, y0 + 1, wz0 + hz - 2);
    chest[0] = { id: 236, count: 1 }; // Golden apple
    chest[1] = { id: 235, count: 1 }; // Spyglass
    chest[2] = { id: 206, count: 2 + Math.floor(rng() * 3) }; // Emeralds
    chest[3] = { id: 221, count: 4 }; // Bones
    chest[4] = { id: BLOCK.SEA_LANTERN, count: 2 };
  }

  _placeAmethystGeode(chunk, cx0, cy0, cz0, rng) {
    const r = 3;
    for (let dy = -r; dy <= r; dy++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          const d = Math.hypot(dx, dy, dz);
          const lx = cx0 + dx;
          const ly = cy0 + dy;
          const lz = cz0 + dz;
          if (lx < 1 || lx >= CHUNK_SIZE - 1 || lz < 1 || lz >= CHUNK_SIZE - 1 || ly < 2 || ly >= CHUNK_HEIGHT - 4) continue;
          if (d <= 1.75) chunk.setBlock(lx, ly, lz, BLOCK.AIR);
          else if (d <= 2.55) chunk.setBlock(lx, ly, lz, rng() < 0.78 ? BLOCK.AMETHYST_BLOCK : BLOCK.OBSIDIAN);
          else if (d <= 3.15) chunk.setBlock(lx, ly, lz, BLOCK.OBSIDIAN);
        }
      }
    }
  }

  computeChunkLighting(chunk) {
    runChunkLighting(this, chunk);
  }

  recomputeLocalLight(wx, wy, wz) {
    // Re-light affected chunk + adjacent border chunks cleanly for 100% accurate torch/skylight updates
    const cx = chunkCoord(wx);
    const cz = chunkCoord(wz);
    const lx = localCoord(wx);
    const lz = localCoord(wz);
    const toRelight = [[cx, cz]];
    if (lx <= 2) toRelight.push([cx - 1, cz]);
    if (lx >= CHUNK_SIZE - 3) toRelight.push([cx + 1, cz]);
    if (lz <= 2) toRelight.push([cx, cz - 1]);
    if (lz >= CHUNK_SIZE - 3) toRelight.push([cx, cz + 1]);
    for (const [rcx, rcz] of toRelight) {
      const c = this.chunks.get(chunkKey(rcx, rcz));
      if (c) {
        this.computeChunkLighting(c);
        c.dirty = true;
      }
    }
  }

  getOrCreateFurnace(wx, wy, wz) {
    const key = posKey(wx, wy, wz);
    let f = this.furnaces.get(key);
    if (!f) {
      f = {
        x: wx, y: wy, z: wz,
        input: null,
        fuel: null,
        output: null,
        burnTime: 0,
        burnTotal: 0,
        cookTime: 0,
        cookTotal: 5.0,
      };
      this.furnaces.set(key, f);
    }
    return f;
  }

  getOrCreateChest(wx, wy, wz) {
    const key = posKey(wx, wy, wz);
    let c = this.chests.get(key);
    if (!c) {
      c = new Array(27).fill(null);
      this.chests.set(key, c);
    }
    return c;
  }

  tick(dt) {
    // 1. Tick all active furnaces
    for (const f of this.furnaces.values()) {
      const wasLit = f.burnTime > 0;
      const recipe = f.input ? SMELT_RECIPES[f.input.id] : null;
      const canOutput =
        recipe &&
        (!f.output || (f.output.id === recipe.output && f.output.count + recipe.count <= getMaxStack(recipe.output)));

      if (f.burnTime > 0) {
        f.burnTime = Math.max(0, f.burnTime - dt);
      }

      if (canOutput && f.burnTime <= 0 && f.fuel) {
        const fuelSec = FUEL_VALUES[f.fuel.id] || 0;
        if (fuelSec > 0) {
          f.burnTime = fuelSec;
          f.burnTotal = fuelSec;
          const isLavaBucket = f.fuel.id === 228;
          f.fuel.count -= 1;
          if (f.fuel.count <= 0) f.fuel = isLavaBucket ? { id: 226, count: 1 } : null;
        }
      }

      if (canOutput && f.burnTime > 0) {
        f.cookTime += dt;
        if (f.cookTime >= f.cookTotal) {
          f.cookTime = 0;
          f.input.count -= 1;
          if (f.input.count <= 0) f.input = null;
          if (!f.output) {
            f.output = { id: recipe.output, count: recipe.count };
          } else {
            f.output.count += recipe.count;
          }
        }
      } else {
        f.cookTime = Math.max(0, f.cookTime - dt * 1.5);
      }

      const isLit = f.burnTime > 0;
      if (isLit !== wasLit) {
        const blockNow = this.getBlock(f.x, f.y, f.z);
        if (blockNow === BLOCK.FURNACE || blockNow === BLOCK.FURNACE_LIT) {
          this.setBlock(f.x, f.y, f.z, isLit ? BLOCK.FURNACE_LIT : BLOCK.FURNACE, true);
        }
      }
    }

    // 2. Sand & Gravel gravity ticks
    if (this.gravityQueue.length > 0) {
      this.gravityTickAccum += dt;
      if (this.gravityTickAccum >= 0.08) {
        this.gravityTickAccum = 0;
        const batch = this.gravityQueue.splice(0, 16);
        for (const p of batch) {
          if (p.y <= 1) continue;
          const b = this.getBlock(p.x, p.y, p.z);
          if (!BLOCK_DEFS[b]?.gravity) continue;
          const below = this.getBlock(p.x, p.y - 1, p.z);
          if (below === BLOCK.AIR || below === BLOCK.WATER || below === BLOCK.LAVA || below === BLOCK.TALL_GRASS) {
            this.setBlock(p.x, p.y, p.z, BLOCK.AIR, true);
            this.setBlock(p.x, p.y - 1, p.z, b, true);
            this.scheduleGravity(p.x, p.y - 1, p.z);
          }
        }
      }
    }

    // 3. Bounded Water / Lava simple flow step
    if (this.fluidQueue.length > 0) {
      this.fluidTickAccum += dt;
      if (this.fluidTickAccum >= 0.28) {
        this.fluidTickAccum = 0;
        const batch = this.fluidQueue.splice(0, 18);
        for (const p of batch) {
          this.fluidQueuedSet.delete(posKey(p.x, p.y, p.z));
          const b = this.getBlock(p.x, p.y, p.z);
          if (b !== BLOCK.WATER && b !== BLOCK.LAVA) continue;
          if (p.y > 1) {
            const below = this.getBlock(p.x, p.y - 1, p.z);
            if (below === BLOCK.AIR) {
              this.setBlock(p.x, p.y - 1, p.z, b, true);
              continue;
            }
            // Lava + Water reaction = Obsidian/Cobblestone
            if ((b === BLOCK.WATER && below === BLOCK.LAVA) || (b === BLOCK.LAVA && below === BLOCK.WATER)) {
              this.setBlock(p.x, p.y - 1, p.z, BLOCK.OBSIDIAN, true);
              continue;
            }
          }
          // Lateral spread strictly on loaded chunks and limited depth to avoid flooding oceans
          if (this.getBlock(p.x, p.y + 1, p.z) !== b) {
            const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
            for (const [dx, dz] of dirs) {
              const nx = p.x + dx;
              const nz = p.z + dz;
              if (!this.chunks.has(chunkKey(chunkCoord(nx), chunkCoord(nz)))) continue;
              const nb = this.getBlock(nx, p.y, nz);
              if ((b === BLOCK.WATER && nb === BLOCK.LAVA) || (b === BLOCK.LAVA && nb === BLOCK.WATER)) {
                this.setBlock(nx, p.y, nz, BLOCK.COBBLESTONE, true);
              }
            }
          }
        }
      }
    }
  }

  explode(cx, cy, cz, radius = 3.5) {
    const drops = [];
    const chain = [];
    const queue = [{ x: Math.floor(cx), y: Math.floor(cy), z: Math.floor(cz), r: radius }];
    const visited = new Set();

    while (queue.length > 0) {
      const epic = queue.shift();
      const key = posKey(epic.x, epic.y, epic.z);
      if (visited.has(key)) continue;
      visited.add(key);

      const ri = Math.ceil(epic.r);
      for (let dy = -ri; dy <= ri; dy++) {
        const y = epic.y + dy;
        if (y <= 0 || y >= CHUNK_HEIGHT) continue;
        for (let dz = -ri; dz <= ri; dz++) {
          for (let dx = -ri; dx <= ri; dx++) {
            const dist = Math.hypot(dx, dy, dz);
            if (dist > epic.r) continue;
            const wx = epic.x + dx;
            const wz = epic.z + dz;
            const b = this.getBlock(wx, y, wz);
            if (b === BLOCK.AIR || b === BLOCK.BEDROCK || b === BLOCK.OBSIDIAN) continue;
            if (b === BLOCK.TNT && !(dx === 0 && dy === 0 && dz === 0)) {
              this.setBlock(wx, y, wz, BLOCK.AIR, true);
              queue.push({ x: wx, y, z: wz, r: radius });
              chain.push({ x: wx + 0.5, y: y + 0.5, z: wz + 0.5 });
              continue;
            }
            const def = getDef(b);
            this.setBlock(wx, y, wz, BLOCK.AIR, true);
            if (def && !def.liquid && Math.random() < 0.25) {
              const dropId = typeof def.drop === 'number' ? def.drop : def.drop?.id;
              if (dropId) drops.push({ id: dropId, count: 1, x: wx + 0.5, y: y + 0.5, z: wz + 0.5 });
            }
          }
        }
      }
    }

    return { drops, chain };
  }

  unloadDistantChunks(centerCx, centerCz, keepRadius) {
    const unloaded = [];
    for (const [key, chunk] of this.chunks.entries()) {
      if (Math.abs(chunk.cx - centerCx) > keepRadius || Math.abs(chunk.cz - centerCz) > keepRadius) {
        if (chunk.modifiedBlocks.size > 0) {
          this.savedDeltas.set(key, new Map(chunk.modifiedBlocks));
        }
        this.chunks.delete(key);
        unloaded.push(key);
      }
    }
    return unloaded;
  }

  exportDeltas() {
    const deltas = {};
    for (const [key, map] of this.savedDeltas.entries()) {
      if (map.size > 0) deltas[key] = Array.from(map.entries());
    }
    for (const [key, chunk] of this.chunks.entries()) {
      if (chunk.modifiedBlocks.size > 0) {
        deltas[key] = Array.from(chunk.modifiedBlocks.entries());
      }
    }
    return {
      deltas,
      furnaces: Array.from(this.furnaces.entries()),
      chests: Array.from(this.chests.entries()),
    };
  }

  importDeltas(data, merge = false) {
    if (!data) return;
    if (data.deltas) {
      for (const [key, entries] of Object.entries(data.deltas)) {
        const existing = merge ? this.savedDeltas.get(key) : null;
        const map = existing || new Map();
        for (const [idx, bid] of entries) map.set(idx, bid);
        this.savedDeltas.set(key, map);
        const chunk = this.chunks.get(key);
        if (chunk) {
          for (const [idx, bid] of map.entries()) {
            chunk.blocks[idx] = bid;
            chunk.modifiedBlocks.set(idx, bid);
          }
          this.computeChunkLighting(chunk);
          chunk.dirty = true;
        }
      }
    }
    if (Array.isArray(data.furnaces)) {
      if (merge) {
        for (const [k, v] of data.furnaces) this.furnaces.set(k, v);
      } else {
        this.furnaces = new Map(data.furnaces);
      }
    }
    if (Array.isArray(data.chests)) {
      if (merge) {
        for (const [k, v] of data.chests) this.chests.set(k, v);
      } else {
        this.chests = new Map(data.chests);
      }
    }
  }
}

export { isSolid, isTransparent };
