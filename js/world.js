import {
  BIOME,
  BIOME_LIST,
  BIOME_TO_IDX,
  BLOCK,
  CHUNK_HEIGHT,
  CHUNK_SIZE,
  DIMENSION,
  MAX_LIGHT,
  SEA_LEVEL,
  SUBCHUNK_COUNT,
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
import { computeChunkLighting as runChunkLighting, relightBordersAfterGen } from './lighting.js';
import { stepFluids } from './fluids.js';
import { tickRedstone, triggerNearbyObservers, updateRedstoneNetwork } from './redstone.js';
import { oxidizeCopperBlock, tickHoppers } from './trails-trials.js';
import {
  generateEndIslandChunk,
  placeAncientCity,
  placeBastionRemnant,
  placeDesertTemple,
  placeDungeon,
  placeIgloo,
  placeJungleTemple,
  placeMineshaft,
  placeNetherFortress,
  placeOceanMonument,
  placePillagerOutpost,
  placeRuinedPortal,
  placeShipwreck,
  placeStrongholdPortalRoom,
  placeSwampHut,
  placeTrialChamber,
  placeVillage,
  placeWoodlandMansion,
} from './structures.js';

export function chunkCoord(v) {
  return Math.floor(v / CHUNK_SIZE);
}

export function localCoord(v) {
  return ((v % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
}

export function chunkKey(cx, cz) {
  return `${cx},${cz}`;
}

export function packChunkKey(cx, cz) {
  return ((cx + 0x8000) << 16) | ((cz + 0x8000) & 0xffff);
}

export function posKey(x, y, z) {
  return `${x},${y},${z}`;
}

function blockIndex(lx, y, lz) {
  return (y << 8) | (lz << 4) | lx;
}

const CHUNK_CAVE_MASK = new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE);

export class Chunk {
  constructor(cx, cz, skipAlloc = false) {
    this.cx = cx;
    this.cz = cz;
    this.blocks = skipAlloc ? null : new Uint16Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE);
    this.meta = skipAlloc ? null : new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE);
    this.power = skipAlloc ? null : new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE);
    this.light = skipAlloc ? null : new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE);
    this.lightRGB = skipAlloc ? null : new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE * 3);
    this.biomes = new Array(CHUNK_SIZE * CHUNK_SIZE).fill(BIOME.PLAINS);
    this.biomeIdx = skipAlloc ? null : new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
    this._dirty = true;
    this.dirtySubchunks = (1 << SUBCHUNK_COUNT) - 1; // 16-bit mask for incremental 16^3 remesh
    this.meshVersion = 0;
    this.maxNonAirY = 0;
    this.generated = false;
    this.lightReady = false;
    this.modifiedBlocks = new Map();
    this.modifiedMeta = new Map();
    this.structureSpawns = [];
  }

  get dirty() {
    return this._dirty;
  }

  set dirty(v) {
    this._dirty = v;
    if (v) {
      this.dirtySubchunks = (1 << SUBCHUNK_COUNT) - 1;
      this.meshVersion++;
    } else {
      this.dirtySubchunks = 0;
    }
  }

  markSubchunkDirty(y) {
    const sy = Math.max(0, Math.min(SUBCHUNK_COUNT - 1, y >> 4));
    this.dirtySubchunks |= (1 << sy);
    if ((y & 15) === 0 && sy > 0) this.dirtySubchunks |= (1 << (sy - 1));
    if ((y & 15) === 15 && sy < SUBCHUNK_COUNT - 1) this.dirtySubchunks |= (1 << (sy + 1));
    this._dirty = true;
    this.meshVersion++;
  }

  recalcMaxNonAirY() {
    const blocks = this.blocks;
    for (let y = CHUNK_HEIGHT - 1; y >= 0; y--) {
      const start = y << 8;
      const end = start + 256;
      for (let i = start; i < end; i++) {
        if (blocks[i] !== 0) {
          this.maxNonAirY = y;
          return y;
        }
      }
    }
    this.maxNonAirY = 0;
    return 0;
  }

  getBlock(lx, y, lz) {
    if (y < 0 || y >= CHUNK_HEIGHT) return BLOCK.AIR;
    return this.blocks[(y << 8) | (lz << 4) | lx];
  }

  setBlock(lx, y, lz, id, recordDelta = false) {
    if (y < 0 || y >= CHUNK_HEIGHT) return;
    const idx = (y << 8) | (lz << 4) | lx;
    this.blocks[idx] = id;
    if (id !== 0 && y > this.maxNonAirY) this.maxNonAirY = y;
    if (recordDelta) {
      this.modifiedBlocks.set(idx, id);
    }
    this.markSubchunkDirty(y);
  }

  getMeta(lx, y, lz) {
    if (y < 0 || y >= CHUNK_HEIGHT) return 0;
    return this.meta[blockIndex(lx, y, lz)];
  }

  setMeta(lx, y, lz, val, recordDelta = false) {
    if (y < 0 || y >= CHUNK_HEIGHT) return;
    const idx = blockIndex(lx, y, lz);
    this.meta[idx] = val & 0xff;
    if (recordDelta) {
      this.modifiedMeta.set(idx, val & 0xff);
    }
    this.markSubchunkDirty(y);
  }

  getPower(lx, y, lz) {
    if (y < 0 || y >= CHUNK_HEIGHT) return 0;
    return this.power[blockIndex(lx, y, lz)];
  }

  setPower(lx, y, lz, val) {
    if (y < 0 || y >= CHUNK_HEIGHT) return;
    this.power[blockIndex(lx, y, lz)] = val & 0xf;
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
  constructor({ seed = 1337, worldType = 'default', dimension = DIMENSION.OVERWORLD, createNoise2D = null, createNoise3D = null } = {}) {
    this.seed = hashSeed(seed);
    this.seedInput = seed;
    this.worldType = worldType; // 'default' | 'amplified' | 'islands' | 'skyblock' | 'superflat'
    this.dimension = dimension; // 'overworld' | 'nether' | 'end'
    this.noise = new WorldNoise(this.seed, createNoise2D, createNoise3D, worldType);
    this.chunks = new Map();
    this.chunkGrid = new Map(); // packed int key -> Chunk (zero string alloc)
    this._chunkList = [];
    this.savedDeltas = new Map(); // chunkKey -> Map<idx, blockId>
    this.savedMetaDeltas = new Map(); // chunkKey -> Map<idx, meta>
    this.furnaces = new Map(); // "x,y,z" -> { input, fuel, output, burnTime, burnTotal, cookTime }
    this.chests = new Map(); // "x,y,z" -> Array(27)
    this.hoppers = new Map(); // "x,y,z" -> { x, y, z, slots: Array(5), cooldown }
    this.brewingStands = new Map(); // "x,y,z" -> { ingredient, fuel, bottles[3], brewTime, brewTotal, fuelCharges }
    this.beacons = new Map(); // "x,y,z" -> { x, y, z, primary, secondary, level }
    this.fluidQueue = [];
    this.fluidQueuedSet = new Set();
    this.gravityQueue = [];
    this.redstoneTimers = [];
    this.fluidTickAccum = 0;
    this.lavaTickAccum = 0;
    this.gravityTickAccum = 0;
    this.randomTickAccum = 0;
    this.strongholdPos = { x: 6 * 16 + 8, y: 26, z: -5 * 16 + 8 };
    this.ancientCityPos = { x: -5 * 16 + 8, y: 12, z: 6 * 16 + 8 };
    this.trialChamberPos = { x: 4 * 16 + 8, y: 26, z: 5 * 16 + 8 };
    this.outpostPos = { x: -4 * 16 + 8, y: SEA_LEVEL + 8, z: -4 * 16 + 8 };
    this.mansionPos = { x: 7 * 16 + 8, y: SEA_LEVEL + 8, z: 7 * 16 + 8 };
    this.endCrystals = [];
    this.endPillarsInit = false;
    this.dragonDefeated = false;
    this.onBlockChange = null;
    this.onFluidReaction = null;
    this.onFallingBlockSpawn = null;
    this.onIgniteTNT = null;
    this.onPiston = null;
    this.onDoorToggle = null;
    this.onSpawnerTick = null;
    this.onStructureSpawn = null;
    this.onBrewTick = null;
  }

  getChunk(cx, cz) {
    return this.chunkGrid.get(packChunkKey(cx, cz)) || null;
  }

  ensureChunk(cx, cz) {
    let chunk = this.chunkGrid.get(packChunkKey(cx, cz));
    if (!chunk) {
      chunk = this.generateChunk(cx, cz);
    }
    return chunk;
  }

  getBlock(wx, wy, wz) {
    if (wy < 0 || wy >= CHUNK_HEIGHT) return BLOCK.AIR;
    const chunk = this.chunkGrid.get(packChunkKey(wx >> 4, wz >> 4));
    if (!chunk) return BLOCK.AIR;
    return chunk.blocks[(wy << 8) | ((wz & 15) << 4) | (wx & 15)];
  }

  getMeta(wx, wy, wz) {
    if (wy < 0 || wy >= CHUNK_HEIGHT) return 0;
    const chunk = this.chunkGrid.get(packChunkKey(wx >> 4, wz >> 4));
    if (!chunk) return 0;
    return chunk.meta[(wy << 8) | ((wz & 15) << 4) | (wx & 15)];
  }

  setMeta(wx, wy, wz, val, recordDelta = true) {
    if (wy < 0 || wy >= CHUNK_HEIGHT) return false;
    const chunk = this.chunkGrid.get(packChunkKey(wx >> 4, wz >> 4));
    if (!chunk) return false;
    chunk.setMeta(wx & 15, wy, wz & 15, val, recordDelta);
    return true;
  }

  getPower(wx, wy, wz) {
    if (wy < 0 || wy >= CHUNK_HEIGHT) return 0;
    const chunk = this.chunkGrid.get(packChunkKey(wx >> 4, wz >> 4));
    if (!chunk) return 0;
    return chunk.power[(wy << 8) | ((wz & 15) << 4) | (wx & 15)];
  }

  setPower(wx, wy, wz, val) {
    if (wy < 0 || wy >= CHUNK_HEIGHT) return false;
    const chunk = this.chunkGrid.get(packChunkKey(wx >> 4, wz >> 4));
    if (!chunk) return false;
    chunk.power[(wy << 8) | ((wz & 15) << 4) | (wx & 15)] = val & 0xf;
    return true;
  }

  setBlockWithMeta(wx, wy, wz, id, meta = 0, recordDelta = true, emitNet = true) {
    const prevMeta = this.getMeta(wx, wy, wz);
    const changed = this.setBlock(wx, wy, wz, id, recordDelta, emitNet, meta);
    if (changed || prevMeta !== meta) {
      this.setMeta(wx, wy, wz, meta, recordDelta);
      return true;
    }
    return false;
  }

  getBiome(wx, wz) {
    const chunk = this.chunkGrid.get(packChunkKey(wx >> 4, wz >> 4));
    if (chunk) return chunk.biomes[((wz & 15) << 4) | (wx & 15)] || BIOME.PLAINS;
    if (this.worldType === 'superflat') return BIOME.PLAINS;
    return this.noise.getBiome(wx, wz);
  }

  getSkyLight(wx, wy, wz) {
    if (wy >= CHUNK_HEIGHT) return MAX_LIGHT;
    if (wy < 0) return 0;
    const chunk = this.chunkGrid.get(packChunkKey(wx >> 4, wz >> 4));
    if (!chunk) return MAX_LIGHT;
    return (chunk.light[(wy << 8) | ((wz & 15) << 4) | (wx & 15)] >> 4) & 0xf;
  }

  getBlockLight(wx, wy, wz) {
    if (wy < 0 || wy >= CHUNK_HEIGHT) return 0;
    const chunk = this.chunkGrid.get(packChunkKey(wx >> 4, wz >> 4));
    if (!chunk) return 0;
    return chunk.light[(wy << 8) | ((wz & 15) << 4) | (wx & 15)] & 0xf;
  }

  getLight(wx, wy, wz) {
    return { sky: this.getSkyLight(wx, wy, wz), block: this.getBlockLight(wx, wy, wz) };
  }

  getLightRGB(wx, wy, wz) {
    if (wy < 0 || wy >= CHUNK_HEIGHT) return [0, 0, 0];
    const chunk = this.chunkGrid.get(packChunkKey(wx >> 4, wz >> 4));
    if (!chunk || !chunk.lightRGB) return [0, 0, 0];
    const base = ((wy << 8) | ((wz & 15) << 4) | (wx & 15)) * 3;
    return [chunk.lightRGB[base], chunk.lightRGB[base + 1], chunk.lightRGB[base + 2]];
  }

  getHighestOpaqueY(wx, wz) {
    const chunk = this.chunkGrid.get(packChunkKey(wx >> 4, wz >> 4));
    if (!chunk) return -1;
    const lx = wx & 15;
    const lz = wz & 15;
    const blocks = chunk.blocks;
    const col = (lz << 4) | lx;
    for (let y = chunk.maxNonAirY; y >= 0; y--) {
      const b = blocks[(y << 8) | col];
      if (b !== BLOCK.AIR && b !== BLOCK.TALL_GRASS && b !== BLOCK.POPPY && b !== BLOCK.DANDELION && b !== BLOCK.TORCH) {
        return y + 1;
      }
    }
    return -1;
  }

  getSurfaceY(wx, wz) {
    if (this.worldType === 'superflat') return 5;
    if (this.dimension === DIMENSION.NETHER) {
      const chunk = this.chunkGrid.get(packChunkKey(wx >> 4, wz >> 4));
      if (chunk) {
        const lx = wx & 15;
        const lz = wz & 15;
        const blocks = chunk.blocks;
        const col = (lz << 4) | lx;
        for (let y = 60; y >= 2; y--) {
          const b = blocks[(y << 8) | col];
          if (
            b !== BLOCK.AIR && b !== BLOCK.LAVA && b !== BLOCK.BEDROCK &&
            blocks[((y + 1) << 8) | col] === BLOCK.AIR &&
            blocks[((y + 2) << 8) | col] === BLOCK.AIR
          ) {
            return y + 1;
          }
        }
      }
      return 36;
    }
    const chunk = this.chunkGrid.get(packChunkKey(wx >> 4, wz >> 4));
    if (chunk) {
      const lx = wx & 15;
      const lz = wz & 15;
      const blocks = chunk.blocks;
      const col = (lz << 4) | lx;
      for (let y = chunk.maxNonAirY; y >= 0; y--) {
        const b = blocks[(y << 8) | col];
        if (b !== BLOCK.AIR && b !== BLOCK.TALL_GRASS && b !== BLOCK.POPPY && b !== BLOCK.DANDELION) {
          return y + 1;
        }
      }
    }
    return this.noise.getHeight(wx, wz) + 1;
  }

  findSpawnPoint() {
    if (this.dimension === DIMENSION.END) {
      return { x: 0.5, y: 52, z: 10.5 };
    }
    if (this.dimension === DIMENSION.NETHER) {
      return { x: 0.5, y: 36, z: 0.5 };
    }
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
        if (h >= SEA_LEVEL + 1 && h <= SEA_LEVEL + 30) {
          return { x: sx + 0.5, y: h + 2, z: sz + 0.5 };
        }
      }
    }
    return { x: 0.5, y: SEA_LEVEL + 8, z: 0.5 };
  }

  setBlock(wx, wy, wz, id, recordDelta = true, emitNet = true, metaOverride = null) {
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
        if (metaOverride != null) {
          let mMap = this.savedMetaDeltas.get(key);
          if (!mMap) { mMap = new Map(); this.savedMetaDeltas.set(key, mMap); }
          mMap.set(blockIndex(lx, wy, lz), metaOverride);
        }
      }
      return false;
    }

    const prev = chunk.getBlock(lx, wy, lz);
    if (prev === id && metaOverride == null) return false;

    chunk.setBlock(lx, wy, lz, id, recordDelta);
    if (metaOverride != null) {
      chunk.setMeta(lx, wy, lz, metaOverride, recordDelta);
    } else if (id !== prev) {
      chunk.setMeta(lx, wy, lz, 0, recordDelta);
    }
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
    if (prev === BLOCK.HOPPER && id !== BLOCK.HOPPER) {
      this.hoppers.delete(posKey(wx, wy, wz));
    }
    if (prev === BLOCK.BREWING_STAND && id !== BLOCK.BREWING_STAND) {
      this.brewingStands.delete(posKey(wx, wy, wz));
    }
    if (prev === BLOCK.BEACON && id !== BLOCK.BEACON) {
      this.beacons.delete(posKey(wx, wy, wz));
    }

    // Initialize block entities if placed
    if (id === BLOCK.FURNACE) {
      this.getOrCreateFurnace(wx, wy, wz);
    } else if (id === BLOCK.CHEST) {
      this.getOrCreateChest(wx, wy, wz);
    } else if (id === BLOCK.HOPPER) {
      this.getOrCreateHopper(wx, wy, wz);
    } else if (id === BLOCK.BREWING_STAND) {
      this.getOrCreateBrewingStand(wx, wy, wz);
    } else if (id === BLOCK.SPONGE) {
      // Absorb surrounding water blocks within radius 3
      for (let dy = -3; dy <= 3; dy++) {
        for (let dz = -3; dz <= 3; dz++) {
          for (let dx = -3; dx <= 3; dx++) {
            if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > 4) continue;
            const nx = wx + dx, ny = wy + dy, nz = wz + dz;
            if (this.getBlock(nx, ny, nz) === BLOCK.WATER) {
              const nch = this.chunkGrid.get(packChunkKey(nx >> 4, nz >> 4));
              if (nch) nch.setBlock(nx & 15, ny, nz & 15, BLOCK.AIR, recordDelta);
            }
          }
        }
      }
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
    if (id === BLOCK.WATER || id === BLOCK.LAVA || id === BLOCK.AIR || prev === BLOCK.WATER || prev === BLOCK.LAVA) {
      this.scheduleFluidNeighbors(wx, wy, wz);
    }

    // Update local redstone network if a redstone component or neighbor changed
    if (!this._inRedstonePass) {
      const def = BLOCK_DEFS[id];
      const pDef = BLOCK_DEFS[prev];
      if (def?.redstone || pDef?.redstone || this._hasAdjacentRedstone(wx, wy, wz)) {
        updateRedstoneNetwork(this, wx, wy, wz);
        triggerNearbyObservers(this, wx, wy, wz);
      }
    }

    return true;
  }

  _hasAdjacentRedstone(wx, wy, wz) {
    const offs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (const [dx, dy, dz] of offs) {
      if (BLOCK_DEFS[this.getBlock(wx + dx, wy + dy, wz + dz)]?.redstone) return true;
    }
    return false;
  }

  markDirty(cx, cz) {
    const c = this.chunkGrid.get(packChunkKey(cx, cz));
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

    if (this.dimension === DIMENSION.END) {
      generateEndIslandChunk(this, chunk, cx, cz, rng);
    } else if (this.dimension === DIMENSION.NETHER) {
      const netherFloors = new Int16Array(CHUNK_SIZE * CHUNK_SIZE);
      const netherCeils = new Int16Array(CHUNK_SIZE * CHUNK_SIZE);
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const wx = wx0 + lx;
          const wz = wz0 + lz;
          const ci = (lz << 4) | lx;
          const nb = this.noise.getNetherBiome(wx, wz);
          chunk.biomes[ci] = nb;
          chunk.biomeIdx[ci] = BIOME_TO_IDX[nb] ?? 0;
          chunk.setBlock(lx, 0, lz, BLOCK.BEDROCK);
          chunk.setBlock(lx, 87, lz, BLOCK.BEDROCK);
          const floorH = 26 + Math.round(this.noise.fbm2D(this.noise.terrain, wx * 0.02, wz * 0.02, 3) * 14);
          const ceilH = 68 + Math.round(this.noise.fbm2D(this.noise.detail, wx * 0.02, wz * 0.02, 2) * 10);
          netherFloors[ci] = floorH;
          netherCeils[ci] = ceilH;
          for (let y = 1; y <= floorH; y++) {
            const cval = this.noise.caveA(wx * 0.045, y * 0.06, wz * 0.045);
            if (y > 22 && y <= floorH - 2 && cval > 0.58) continue;
            const ore = rng();
            if (y <= floorH && ore < 0.024) {
              chunk.setBlock(lx, y, lz, BLOCK.NETHER_QUARTZ_ORE);
            } else if (y >= 8 && y <= 22 && y < floorH && ore < 0.030) {
              chunk.setBlock(lx, y, lz, BLOCK.ANCIENT_DEBRIS);
            } else if (y === floorH && floorH > 24) {
              if (nb === BIOME.CRIMSON_FOREST) chunk.setBlock(lx, y, lz, BLOCK.CRIMSON_NYLIUM);
              else if (nb === BIOME.WARPED_FOREST) chunk.setBlock(lx, y, lz, BLOCK.WARPED_NYLIUM);
              else if (nb === BIOME.SOUL_SAND_VALLEY) chunk.setBlock(lx, y, lz, rng() < 0.5 ? BLOCK.SOUL_SOIL : BLOCK.SOUL_SAND);
              else if (nb === BIOME.BASALT_DELTAS) chunk.setBlock(lx, y, lz, rng() < 0.55 ? BLOCK.BLACKSTONE : BLOCK.BASALT);
              else chunk.setBlock(lx, y, lz, BLOCK.NETHERRACK);
            } else if (y === floorH && y <= 25) {
              chunk.setBlock(lx, y, lz, rng() < 0.55 ? BLOCK.SOUL_SAND : BLOCK.MAGMA_BLOCK);
            } else if (nb === BIOME.BASALT_DELTAS && y >= floorH - 3) {
              chunk.setBlock(lx, y, lz, rng() < 0.25 ? BLOCK.BLACKSTONE : BLOCK.BASALT);
            } else if (nb === BIOME.SOUL_SAND_VALLEY && y >= floorH - 2) {
              chunk.setBlock(lx, y, lz, rng() < 0.5 ? BLOCK.SOUL_SOIL : BLOCK.SOUL_SAND);
            } else {
              chunk.setBlock(lx, y, lz, BLOCK.NETHERRACK);
            }
          }
          for (let y = ceilH; y <= 86; y++) {
            const ceilMat = nb === BIOME.BASALT_DELTAS ? BLOCK.BASALT : BLOCK.NETHERRACK;
            chunk.setBlock(lx, y, lz, rng() < 0.015 && y === ceilH ? BLOCK.GLOWSTONE : ceilMat);
          }
          for (let y = floorH + 1; y <= 24; y++) {
            if (chunk.getBlock(lx, y, lz) === BLOCK.AIR) chunk.setBlock(lx, y, lz, BLOCK.LAVA);
          }
          // Biome-specific basalt pillars
          if (nb === BIOME.BASALT_DELTAS && rng() < 0.045 && floorH >= 24 && ceilH - floorH > 14) {
            const pH = Math.min(ceilH - floorH - 2, 4 + Math.floor(rng() * 14));
            for (let y = floorH + 1; y <= floorH + pH; y++) {
              chunk.setBlock(lx, y, lz, rng() < 0.22 ? BLOCK.MAGMA_BLOCK : BLOCK.BASALT);
            }
          } else if (rng() < 0.006 && floorH >= 24 && ceilH - floorH > 20) {
            for (let y = floorH + 1; y < ceilH; y++) chunk.setBlock(lx, y, lz, BLOCK.BASALT);
          }
        }
      }
      // Huge Crimson/Warped Fungi & Soul Sand Valley Fossils
      for (let lz = 2; lz < CHUNK_SIZE - 2; lz++) {
        for (let lx = 2; lx < CHUNK_SIZE - 2; lx++) {
          const ci = (lz << 4) | lx;
          const nb = chunk.biomes[ci];
          const fh = netherFloors[ci];
          const ch = netherCeils[ci];
          if (fh <= 25 || ch - fh < 10) continue;
          const r = rng();
          if (nb === BIOME.CRIMSON_FOREST && r < 0.032) {
            this._placeNetherFungus(chunk, lx, fh + 1, lz, true, rng);
          } else if (nb === BIOME.WARPED_FOREST && r < 0.032) {
            this._placeNetherFungus(chunk, lx, fh + 1, lz, false, rng);
          } else if (nb === BIOME.SOUL_SAND_VALLEY && r < 0.012 && lx >= 3 && lx <= 12) {
            for (let y = fh + 1; y <= fh + 4; y++) chunk.setBlock(lx, y, lz, BLOCK.BONE_BLOCK);
            for (let dx = 0; dx <= 3; dx++) chunk.setBlock(lx + dx, fh + 4, lz, BLOCK.BONE_BLOCK);
            chunk.setBlock(lx + 1, fh + 1, lz, BLOCK.SOUL_LANTERN);
          }
        }
      }
      if (Math.abs(cx) >= 1 || Math.abs(cz) >= 1) {
        const sr = rng();
        if (sr < 0.075) placeNetherFortress(this, chunk, wx0, wz0, rng);
        else if (sr < 0.140) placeBastionRemnant(this, chunk, wx0, wz0, rng);
      }
    } else if (this.worldType === 'superflat') {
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
      const caveBiomes = new Array(CHUNK_SIZE * CHUNK_SIZE);
      const deepFlags = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
      const blocks = chunk.blocks;
      const bIdxs = chunk.biomeIdx;
      const TERRA_BANDS = [
        BLOCK.TERRACOTTA,
        BLOCK.ORANGE_TERRACOTTA,
        BLOCK.YELLOW_TERRACOTTA,
        BLOCK.RED_TERRACOTTA,
        BLOCK.ORANGE_TERRACOTTA,
        BLOCK.TERRACOTTA,
      ];
      // Sample caveBiome & deepDark on 4x4 subgrid (16 calls/chunk instead of 256)
      for (let gz = 0; gz < 4; gz++) {
        for (let gx = 0; gx < 4; gx++) {
          const sx = wx0 + gx * 4 + 2;
          const sz = wz0 + gz * 4 + 2;
          const cb = this.noise.getCaveBiome(sx, sz);
          const dd = this.noise.isDeepDarkColumn(sx, sz) ? 1 : 0;
          for (let dz = 0; dz < 4; dz++) {
            for (let dx = 0; dx < 4; dx++) {
              const ci = ((gz * 4 + dz) << 4) | (gx * 4 + dx);
              caveBiomes[ci] = cb;
              deepFlags[ci] = dd;
            }
          }
        }
      }
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const col = this.noise.sampleColumn(wx0 + lx, wz0 + lz);
          const ci = (lz << 4) | lx;
          chunk.biomes[ci] = col.biome;
          bIdxs[ci] = col.biomeIdx;
          heights[ci] = col.height;
        }
      }
      this.noise.fillChunkCaveMask(wx0, wz0, heights, deepFlags, CHUNK_CAVE_MASK);

      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const wx = wx0 + lx;
          const ci = (lz << 4) | lx;
          const biome = chunk.biomes[ci];
          const h = heights[ci];

          // Bedrock floor (y=0 solid + jagged y=1)
          blocks[ci] = BLOCK.BEDROCK;
          if (rng() < 0.65) blocks[256 | ci] = BLOCK.BEDROCK;

          for (let y = 1; y <= h; y++) {
            const idx = (y << 8) | ci;
            if (blocks[idx] === BLOCK.BEDROCK) continue;

            // Surface & subsurface layers
            if (y === h) {
              if (biome === BIOME.DESERT || biome === BIOME.BEACH) {
                blocks[idx] = BLOCK.SAND;
              } else if (biome === BIOME.BADLANDS) {
                blocks[idx] = h <= SEA_LEVEL + 6 ? BLOCK.RED_SAND : TERRA_BANDS[y % TERRA_BANDS.length];
              } else if (biome === BIOME.MANGROVE_SWAMP) {
                blocks[idx] = rng() < 0.72 ? BLOCK.MUD : BLOCK.GRASS;
              } else if (biome === BIOME.ICE_SPIKES) {
                blocks[idx] = BLOCK.SNOW_BLOCK;
              } else if (biome === BIOME.OCEAN && h < SEA_LEVEL - 2) {
                blocks[idx] = rng() < 0.25 ? BLOCK.GRAVEL : (rng() < 0.15 ? BLOCK.CLAY : BLOCK.SAND);
              } else if (biome === BIOME.MOUNTAINS && h >= SEA_LEVEL + 48) {
                blocks[idx] = BLOCK.SNOW_BLOCK;
              } else if (biome === BIOME.MOUNTAINS && h >= SEA_LEVEL + 32) {
                blocks[idx] = BLOCK.STONE;
              } else if (h < SEA_LEVEL - 1) {
                blocks[idx] = rng() < 0.35 ? BLOCK.SAND : BLOCK.DIRT;
              } else {
                blocks[idx] = BLOCK.GRASS;
              }
            } else if (y >= h - 3) {
              if (biome === BIOME.DESERT) {
                blocks[idx] = y >= h - 2 ? BLOCK.SAND : BLOCK.SANDSTONE;
              } else if (biome === BIOME.BADLANDS) {
                blocks[idx] = TERRA_BANDS[y % TERRA_BANDS.length];
              } else if (biome === BIOME.MANGROVE_SWAMP) {
                blocks[idx] = BLOCK.MUD;
              } else if (biome === BIOME.ICE_SPIKES) {
                blocks[idx] = y >= h - 1 ? BLOCK.SNOW_BLOCK : BLOCK.PACKED_ICE;
              } else if (biome === BIOME.BEACH) {
                blocks[idx] = BLOCK.SAND;
              } else if (biome === BIOME.MOUNTAINS && h >= SEA_LEVEL + 34) {
                blocks[idx] = BLOCK.STONE;
              } else {
                blocks[idx] = BLOCK.DIRT;
              }
            } else if (biome === BIOME.BADLANDS && y >= SEA_LEVEL - 2 && CHUNK_CAVE_MASK[idx] === 0) {
              blocks[idx] = rng() < 0.018 ? BLOCK.GOLD_ORE : TERRA_BANDS[y % TERRA_BANDS.length];
            } else {
              // H=256 Stratigraphy: Stone above y=56, Deepslate below y=56 (smooth blend at y=55..60)
              if (CHUNK_CAVE_MASK[idx] === 0) {
                const isDeep = y <= 55 || (y <= 60 && rng() < (61 - y) * 0.2);
                const oreRoll = rng();
                let block = isDeep ? BLOCK.DEEPSLATE : BLOCK.STONE;
                if (isDeep) {
                  if (y <= 46 && oreRoll < 0.0085) block = BLOCK.DEEPSLATE_DIAMOND_ORE;
                  else if (y <= 54 && oreRoll < 0.013) block = BLOCK.DEEPSLATE_REDSTONE_ORE;
                  else if (oreRoll < 0.020) block = BLOCK.DEEPSLATE_LAPIS_ORE;
                  else if (oreRoll < 0.030) block = BLOCK.DEEPSLATE_GOLD_ORE;
                  else if (oreRoll < 0.044) block = BLOCK.DEEPSLATE_IRON_ORE;
                  else if (oreRoll < 0.056) block = BLOCK.DEEPSLATE_COPPER_ORE;
                  else if (oreRoll < 0.066) block = BLOCK.DEEPSLATE_COAL_ORE;
                  else if (oreRoll > 0.92) block = BLOCK.TUFF;
                } else {
                  if (y <= 66 && oreRoll < 0.003) block = BLOCK.DIAMOND_ORE;
                  else if (y <= 74 && oreRoll < 0.010) block = BLOCK.REDSTONE_ORE;
                  else if (y <= 88 && oreRoll < 0.016) block = BLOCK.LAPIS_ORE;
                  else if (y <= 160 && biome === BIOME.MOUNTAINS && oreRoll < 0.020) block = BLOCK.EMERALD_ORE;
                  else if (y <= 86 && oreRoll < 0.026) block = BLOCK.GOLD_ORE;
                  else if (y <= 150 && oreRoll < 0.044) block = BLOCK.IRON_ORE;
                  else if (y <= 140 && oreRoll < 0.058) block = BLOCK.COPPER_ORE;
                  else if (y <= 176 && oreRoll < 0.072) block = BLOCK.COAL_ORE;
                  else if (oreRoll > 0.985) block = BLOCK.GRAVEL;
                  else if (oreRoll > 0.972) block = BLOCK.DIRT;
                  else if (y <= 72 && oreRoll > 0.945) block = BLOCK.TUFF;
                }
                blocks[idx] = block;
              } else if (y <= 14) {
                blocks[idx] = BLOCK.LAVA;
              }
            }
          }

          // Water up to sea level (ice on frozen taiga / ice spikes surface)
          if (h < SEA_LEVEL) {
            for (let y = h + 1; y <= SEA_LEVEL; y++) {
              const idx = (y << 8) | ci;
              if (y === SEA_LEVEL && (biome === BIOME.ICE_SPIKES || (biome === BIOME.TAIGA && rng() < 0.45))) {
                blocks[idx] = BLOCK.ICE;
              } else {
                blocks[idx] = BLOCK.WATER;
              }
            }
          }
        }
      }

      // Underground Cave Biome decoration (Lush Caves, Dripstone Caves, Deep Dark)
      for (let lz = 1; lz < CHUNK_SIZE - 1; lz++) {
        for (let lx = 1; lx < CHUNK_SIZE - 1; lx++) {
          const ci = (lz << 4) | lx;
          const h = heights[ci];
          const cb = caveBiomes[ci];
          const isDD = deepFlags[ci] === 1;
          if (cb === 'standard' && !isDD) continue;
          const maxCaveY = Math.min(h - 6, 86);
          for (let y = 15; y <= maxCaveY; y++) {
            const idx = (y << 8) | ci;
            if (blocks[idx] !== BLOCK.AIR) continue;
            const below = blocks[((y - 1) << 8) | ci];
            const above = blocks[((y + 1) << 8) | ci];
            const floorSolid = below !== BLOCK.AIR && below !== BLOCK.WATER && below !== BLOCK.LAVA && below !== BLOCK.BEDROCK;
            const ceilSolid = above !== BLOCK.AIR && above !== BLOCK.WATER && above !== BLOCK.LAVA;

            if (isDD && y <= 44) {
              if (floorSolid && (below === BLOCK.DEEPSLATE || below === BLOCK.STONE)) {
                blocks[((y - 1) << 8) | ci] = BLOCK.SCULK;
                const r = rng();
                if (r < 0.006) blocks[idx] = BLOCK.SCULK_SHRIEKER;
                else if (r < 0.025) blocks[idx] = BLOCK.SCULK_SENSOR;
                else if (r < 0.14) blocks[idx] = BLOCK.SCULK_VEIN;
              }
            } else if (cb === 'lush_caves' && y >= 42) {
              if (floorSolid && (below === BLOCK.STONE || below === BLOCK.DEEPSLATE || below === BLOCK.DIRT)) {
                blocks[((y - 1) << 8) | ci] = BLOCK.MOSS_BLOCK;
                if (rng() < 0.025) chunk.structureSpawns.push({ type: 'axolotl', x: wx0 + lx + 0.5, y, z: wz0 + lz + 0.5 });
              }
              if (ceilSolid && (above === BLOCK.STONE || above === BLOCK.DEEPSLATE)) {
                blocks[((y + 1) << 8) | ci] = BLOCK.MOSS_BLOCK;
                if (rng() < 0.032) {
                  const vLen = 1 + Math.floor(rng() * 3);
                  for (let k = 0; k < vLen && y - k > 15; k++) {
                    const vi = ((y - k) << 8) | ci;
                    if (blocks[vi] === BLOCK.AIR) blocks[vi] = BLOCK.GLOW_BERRIES_VINE;
                    else break;
                  }
                }
              }
            } else if (cb === 'dripstone_caves' && y >= 32) {
              if (ceilSolid && (above === BLOCK.STONE || above === BLOCK.DEEPSLATE)) {
                blocks[((y + 1) << 8) | ci] = BLOCK.DRIPSTONE_BLOCK;
                if (rng() < 0.12) {
                  const dLen = 1 + Math.floor(rng() * 3);
                  for (let k = 0; k < dLen && y - k > 9; k++) {
                    const di = ((y - k) << 8) | ci;
                    if (blocks[di] === BLOCK.AIR) {
                      blocks[di] = BLOCK.POINTED_DRIPSTONE;
                      chunk.meta[di] = 1; // hanging stalactite
                    } else break;
                  }
                }
              }
              if (floorSolid && (below === BLOCK.STONE || below === BLOCK.DEEPSLATE)) {
                blocks[((y - 1) << 8) | ci] = BLOCK.DRIPSTONE_BLOCK;
                if (rng() < 0.10) {
                  const dLen = 1 + Math.floor(rng() * 2);
                  for (let k = 0; k < dLen && y + k < maxCaveY; k++) {
                    const di = ((y + k) << 8) | ci;
                    if (blocks[di] === BLOCK.AIR) {
                      blocks[di] = BLOCK.POINTED_DRIPSTONE;
                      chunk.meta[di] = 0; // rising stalagmite
                    } else break;
                  }
                }
              }
            }
          }
        }
      }

      // Underwater World decoration (Kelp, Seagrass & Warm Coral Reefs)
      const CORALS = [BLOCK.CORAL_PINK, BLOCK.CORAL_BLUE, BLOCK.CORAL_YELLOW, BLOCK.CORAL_RED];
      for (let lz = 1; lz < CHUNK_SIZE - 1; lz++) {
        for (let lx = 1; lx < CHUNK_SIZE - 1; lx++) {
          const ci = (lz << 4) | lx;
          if (chunk.biomes[ci] !== BIOME.OCEAN) continue;
          const h = heights[ci];
          if (h >= SEA_LEVEL - 2 || h < 20) continue;
          const r = rng();
          const warm = ((cx * 7 + cz * 13) & 3) === 0;
          if (warm && h >= SEA_LEVEL - 12 && r < 0.16) {
            const cBlock = CORALS[Math.floor(rng() * CORALS.length)];
            const ch = 1 + Math.floor(rng() * 2);
            for (let dy = 1; dy <= ch && h + dy < SEA_LEVEL - 1; dy++) {
              chunk.setBlock(lx, h + dy, lz, cBlock);
            }
            if (h + ch + 1 < SEA_LEVEL && rng() < 0.55) {
              chunk.setBlock(lx, h + ch + 1, lz, BLOCK.CORAL_FAN);
            }
          } else if (r < 0.14) {
            const kLen = 2 + Math.floor(rng() * 5);
            for (let dy = 1; dy <= kLen && h + dy < SEA_LEVEL - 1; dy++) {
              chunk.setBlock(lx, h + dy, lz, BLOCK.KELP);
            }
          } else if (r < 0.36) {
            chunk.setBlock(lx, h + 1, lz, BLOCK.SEAGRASS);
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
            else if (biome === BIOME.JUNGLE) treeChance = 0.055;
            else if (biome === BIOME.SAVANNA) treeChance = 0.020;
            else if (biome === BIOME.CHERRY_GROVE) treeChance = 0.048;
            else if (biome === BIOME.PALE_GARDEN) treeChance = 0.040;
            else if (biome === BIOME.PLAINS) treeChance = 0.006;

            if (roll < treeChance) {
              if (biome === BIOME.BIRCH_FOREST) {
                this._placeBirchTree(chunk, lx, h + 1, lz, rng);
              } else if (biome === BIOME.TAIGA) {
                this._placeSpruceTree(chunk, lx, h + 1, lz, rng);
              } else if (biome === BIOME.PALE_GARDEN) {
                this._placePaleOakTree(chunk, lx, h + 1, lz, rng);
              } else if (biome === BIOME.JUNGLE) {
                this._placeJungleTree(chunk, lx, h + 1, lz, rng);
              } else if (biome === BIOME.SAVANNA) {
                this._placeAcaciaTree(chunk, lx, h + 1, lz, rng);
              } else if (biome === BIOME.CHERRY_GROVE) {
                this._placeCherryTree(chunk, lx, h + 1, lz, rng);
              } else {
                this._placeOakTree(chunk, lx, h + 1, lz, rng);
              }
            } else if (biome === BIOME.JUNGLE && roll < treeChance + 0.10) {
              const bh = 4 + Math.floor(rng() * 5);
              for (let dy = 1; dy <= bh && h + dy < CHUNK_HEIGHT - 1; dy++) {
                chunk.setBlock(lx, h + dy, lz, BLOCK.BAMBOO);
              }
            } else if (biome === BIOME.CHERRY_GROVE && roll < treeChance + 0.22) {
              chunk.setBlock(lx, h + 1, lz, BLOCK.PINK_PETALS);
            } else if (roll < treeChance + 0.14) {
              chunk.setBlock(lx, h + 1, lz, BLOCK.TALL_GRASS);
            } else if (roll < treeChance + 0.156) {
              chunk.setBlock(lx, h + 1, lz, rng() < 0.5 ? BLOCK.POPPY : BLOCK.DANDELION);
            }
          } else if (surface === BLOCK.MUD && biome === BIOME.MANGROVE_SWAMP) {
            if (roll < 0.046) {
              this._placeMangroveTree(chunk, lx, h + 1, lz, rng);
            }
          } else if (surface === BLOCK.SNOW_BLOCK && biome === BIOME.ICE_SPIKES) {
            if (roll < 0.024) {
              this._placeIceSpike(chunk, lx, h + 1, lz, rng);
            }
          } else if ((surface === BLOCK.SAND && biome === BIOME.DESERT) || (surface === BLOCK.RED_SAND && biome === BIOME.BADLANDS)) {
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
        if (groundY >= SEA_LEVEL + 2 && groundY <= SEA_LEVEL + 16 && biome !== BIOME.OCEAN && biome !== BIOME.MOUNTAINS) {
          this._placeStarterHut(chunk, wx0, wz0, hx, groundY, hz, rng);
        }
      }

      // Cozy campsites with Campfire, Log seats, Lantern & loot Chest
      if (Math.abs(cx) >= 1 && Math.abs(cz) >= 1 && rng() < 0.03) {
        const hx = 7;
        const hz = 7;
        const gy = heights[hz * CHUNK_SIZE + hx];
        const biome = chunk.getBiomeAt(hx, hz);
        if (gy >= SEA_LEVEL + 2 && gy <= SEA_LEVEL + 14 && biome !== BIOME.OCEAN && biome !== BIOME.DESERT) {
          this._placeCampsite(chunk, wx0, wz0, hx, gy, hz, rng);
        }
      }

      // Underground glowing Amethyst Geode (scaled for H=256)
      if (rng() < 0.05) {
        this._placeAmethystGeode(chunk, 8, 38 + Math.floor(rng() * 32), 8, rng);
      }
      // 1.0 Flagship Underground Abandoned Mineshaft
      if (rng() < 0.045) {
        placeMineshaft(this, chunk, wx0, wz0, 52 + Math.floor(rng() * 26), rng);
      }

      // v4.0 + 0.3 + 0.5 pre-release Procedural Overworld Structures
      const centerH0 = heights[7 * CHUNK_SIZE + 7];
      if (cx === 6 && cz === -5) {
        placeStrongholdPortalRoom(this, chunk, wx0, wz0);
      } else if (cx === -5 && cz === 6) {
        placeAncientCity(this, chunk, wx0, wz0, rng);
      } else if (cx === 4 && cz === 5) {
        placeTrialChamber(this, chunk, wx0, wz0, rng);
      } else if (cx === -4 && cz === -4) {
        placePillagerOutpost(this, chunk, wx0, wz0, Math.max(SEA_LEVEL + 2, centerH0), rng);
      } else if (cx === 7 && cz === 7) {
        placeWoodlandMansion(this, chunk, wx0, wz0, Math.max(SEA_LEVEL + 2, centerH0), rng);
      } else if (Math.abs(cx) + Math.abs(cz) >= 2) {
        const sRoll = rng();
        const centerH = heights[7 * CHUNK_SIZE + 7];
        const centerBiome = chunk.getBiomeAt(7, 7);
        if (centerBiome === BIOME.OCEAN) {
          if (centerH <= SEA_LEVEL - 10 && sRoll < 0.045) {
            placeOceanMonument(this, chunk, wx0, wz0, centerH, rng);
          } else if (centerH <= SEA_LEVEL - 7 && sRoll < 0.115) {
            placeShipwreck(this, chunk, wx0, wz0, centerH, rng);
          }
        } else if (centerBiome === BIOME.JUNGLE && sRoll < 0.065) {
          placeJungleTemple(this, chunk, wx0, wz0, centerH, rng);
        } else if ((centerBiome === BIOME.TAIGA || centerBiome === BIOME.ICE_SPIKES) && sRoll < 0.065) {
          placeIgloo(this, chunk, wx0, wz0, centerH, rng);
        } else if ((centerBiome === BIOME.SWAMP || centerBiome === BIOME.MANGROVE_SWAMP) && sRoll < 0.075) {
          placeSwampHut(this, chunk, wx0, wz0, centerH, rng);
        } else if (sRoll < 0.025) {
          placeVillage(this, chunk, wx0, wz0, heights, rng);
        } else if (centerBiome === BIOME.DESERT && sRoll < 0.05) {
          placeDesertTemple(this, chunk, wx0, wz0, centerH, rng);
        } else if (sRoll < 0.072) {
          placeRuinedPortal(this, chunk, wx0, wz0, centerH, rng);
        } else if (sRoll < 0.115) {
          placeDungeon(this, chunk, wx0, wz0, rng);
        }
      }

      // Support floating sand overhangs with sandstone (sand-bearing columns only)
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const ci = (lz << 4) | lx;
          const bName = chunk.biomes[ci];
          const ch = heights[ci];
          if (bName !== BIOME.DESERT && bName !== BIOME.BEACH && bName !== BIOME.OCEAN && ch >= SEA_LEVEL) continue;
          const yStart = Math.max(2, ch - 4);
          for (let y = yStart; y <= ch; y++) {
            const idx = (y << 8) | ci;
            if (blocks[idx] === BLOCK.SAND && blocks[((y - 1) << 8) | ci] === BLOCK.AIR) {
              blocks[((y - 1) << 8) | ci] = BLOCK.SANDSTONE;
            }
          }
        }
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
    const savedM = this.savedMetaDeltas.get(key);
    if (savedM) {
      for (const [idx, mv] of savedM.entries()) {
        chunk.meta[idx] = mv;
        chunk.modifiedMeta.set(idx, mv);
      }
    }

    chunk.recalcMaxNonAirY();
    chunk.generated = true;
    chunk.dirty = true;
    this.chunks.set(key, chunk);
    this.chunkGrid.set(packChunkKey(cx, cz), chunk);
    this._chunkList.push(chunk);
    this.computeChunkLighting(chunk);
    relightBordersAfterGen(this, chunk);

    if (chunk.structureSpawns.length > 0 && this.onStructureSpawn) {
      const spawns = chunk.structureSpawns.splice(0);
      for (const sp of spawns) this.onStructureSpawn(sp);
    }

    // Mark neighbors dirty so border faces cull properly
    this.markDirty(cx - 1, cz);
    this.markDirty(cx + 1, cz);
    this.markDirty(cx, cz - 1);
    this.markDirty(cx, cz + 1);

    return chunk;
  }

  _placeOakTree(chunk, lx, y0, lz, rng, recordDelta = false) {
    const trunkH = 4 + Math.floor(rng() * 2);
    if (y0 + trunkH + 2 >= CHUNK_HEIGHT) return;
    for (let y = 0; y < trunkH; y++) {
      chunk.setBlock(lx, y0 + y, lz, BLOCK.OAK_LOG, recordDelta);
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
            chunk.setBlock(nx, ny, nz, BLOCK.OAK_LEAVES, recordDelta);
          }
        }
      }
    }
  }

  _placeBirchTree(chunk, lx, y0, lz, rng, recordDelta = false) {
    const trunkH = 5 + Math.floor(rng() * 2);
    if (y0 + trunkH + 2 >= CHUNK_HEIGHT) return;
    for (let y = 0; y < trunkH; y++) {
      chunk.setBlock(lx, y0 + y, lz, BLOCK.BIRCH_LOG, recordDelta);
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
            chunk.setBlock(nx, ny, nz, BLOCK.BIRCH_LEAVES, recordDelta);
          }
        }
      }
    }
  }

  _placeSpruceTree(chunk, lx, y0, lz, rng, recordDelta = false) {
    const trunkH = 6 + Math.floor(rng() * 2);
    if (y0 + trunkH + 2 >= CHUNK_HEIGHT) return;
    for (let y = 0; y < trunkH; y++) {
      chunk.setBlock(lx, y0 + y, lz, BLOCK.SPRUCE_LOG, recordDelta);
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
            chunk.setBlock(nx, ny, nz, BLOCK.SPRUCE_LEAVES, recordDelta);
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

  _placeJungleTree(chunk, lx, y0, lz, rng) {
    const trunkH = 7 + Math.floor(rng() * 5);
    if (y0 + trunkH + 2 >= CHUNK_HEIGHT) return;
    for (let y = 0; y < trunkH; y++) chunk.setBlock(lx, y0 + y, lz, BLOCK.JUNGLE_LOG);
    for (let dy = -1; dy <= 2; dy++) {
      const r = dy >= 1 ? 2 : 3;
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) === r && Math.abs(dz) === r && rng() < 0.55) continue;
          const nx = lx + dx, nz = lz + dz, ny = y0 + trunkH - 1 + dy;
          if (nx < 0 || nx >= CHUNK_SIZE || nz < 0 || nz >= CHUNK_SIZE || ny >= CHUNK_HEIGHT) continue;
          if (chunk.getBlock(nx, ny, nz) === BLOCK.AIR) chunk.setBlock(nx, ny, nz, BLOCK.JUNGLE_LEAVES);
        }
      }
    }
  }

  _placeAcaciaTree(chunk, lx, y0, lz, rng) {
    const trunkH = 4 + Math.floor(rng() * 2);
    if (y0 + trunkH + 4 >= CHUNK_HEIGHT) return;
    const dirX = rng() < 0.5 ? 1 : -1;
    let tx = lx;
    for (let y = 0; y < trunkH; y++) {
      if (y === trunkH - 2 && tx + dirX >= 1 && tx + dirX < CHUNK_SIZE - 1) tx += dirX;
      chunk.setBlock(tx, y0 + y, lz, BLOCK.ACACIA_LOG);
    }
    for (let dy = 0; dy <= 1; dy++) {
      const r = dy === 0 ? 3 : 2;
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) === r && Math.abs(dz) === r) continue;
          const nx = tx + dx, nz = lz + dz, ny = y0 + trunkH + dy;
          if (nx < 0 || nx >= CHUNK_SIZE || nz < 0 || nz >= CHUNK_SIZE || ny >= CHUNK_HEIGHT) continue;
          if (chunk.getBlock(nx, ny, nz) === BLOCK.AIR) chunk.setBlock(nx, ny, nz, BLOCK.ACACIA_LEAVES);
        }
      }
    }
  }

  _placeCherryTree(chunk, lx, y0, lz, rng) {
    const trunkH = 5 + Math.floor(rng() * 2);
    if (y0 + trunkH + 4 >= CHUNK_HEIGHT) return;
    const lean = rng() < 0.5 ? 1 : -1;
    let tx = lx;
    for (let y = 0; y < trunkH; y++) {
      if (y === 2 && tx + lean >= 2 && tx + lean < CHUNK_SIZE - 2) tx += lean;
      chunk.setBlock(tx, y0 + y, lz, BLOCK.CHERRY_LOG);
    }
    for (let dy = -1; dy <= 2; dy++) {
      const r = dy === 2 ? 1 : (dy === -1 ? 2 : 3);
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) === r && Math.abs(dz) === r && rng() < 0.5) continue;
          const nx = tx + dx, nz = lz + dz, ny = y0 + trunkH - 1 + dy;
          if (nx < 0 || nx >= CHUNK_SIZE || nz < 0 || nz >= CHUNK_SIZE || ny >= CHUNK_HEIGHT) continue;
          if (chunk.getBlock(nx, ny, nz) === BLOCK.AIR) chunk.setBlock(nx, ny, nz, BLOCK.CHERRY_LEAVES);
        }
      }
    }
  }

  _placeNetherFungus(chunk, lx, y0, lz, isCrimson, rng) {
    const stem = isCrimson ? BLOCK.CRIMSON_STEM : BLOCK.WARPED_STEM;
    const cap = isCrimson ? BLOCK.NETHER_WART_BLOCK : BLOCK.WARPED_WART_BLOCK;
    const h = 4 + Math.floor(rng() * 3);
    if (y0 + h + 2 >= 86) return;
    for (let y = 0; y < h; y++) chunk.setBlock(lx, y0 + y, lz, stem);
    for (let dy = -1; dy <= 1; dy++) {
      const r = dy === 1 ? 1 : 2;
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          const nx = lx + dx, nz = lz + dz, ny = y0 + h + dy;
          if (nx < 0 || nx >= CHUNK_SIZE || nz < 0 || nz >= CHUNK_SIZE || ny >= 86) continue;
          if (Math.abs(dx) === r && Math.abs(dz) === r && rng() < 0.35) continue;
          if (chunk.getBlock(nx, ny, nz) === BLOCK.AIR) {
            chunk.setBlock(nx, ny, nz, dy === -1 && rng() < 0.08 ? BLOCK.SHROOMLIGHT : cap);
          }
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

  _placeMangroveTree(chunk, lx, y0, lz, rng) {
    const rootH = 2 + Math.floor(rng() * 2);
    const trunkH = 4 + Math.floor(rng() * 3);
    if (y0 + rootH + trunkH + 3 >= CHUNK_HEIGHT) return;
    // Prop roots
    for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const rx = lx + dx, rz = lz + dz;
      if (rx >= 0 && rx < CHUNK_SIZE && rz >= 0 && rz < CHUNK_SIZE) {
        for (let dy = 0; dy < rootH; dy++) chunk.setBlock(rx, y0 + dy, rz, BLOCK.MANGROVE_ROOTS);
      }
    }
    for (let dy = rootH - 1; dy < rootH + trunkH; dy++) chunk.setBlock(lx, y0 + dy, lz, BLOCK.MANGROVE_LOG);
    const topY = y0 + rootH + trunkH;
    for (let dy = -2; dy <= 1; dy++) {
      const r = dy === 1 ? 1 : 2;
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          const nx = lx + dx, nz = lz + dz, ny = topY + dy;
          if (nx < 0 || nx >= CHUNK_SIZE || nz < 0 || nz >= CHUNK_SIZE || ny >= CHUNK_HEIGHT) continue;
          if (Math.abs(dx) === r && Math.abs(dz) === r && rng() < 0.4) continue;
          if (chunk.getBlock(nx, ny, nz) === BLOCK.AIR) chunk.setBlock(nx, ny, nz, BLOCK.MANGROVE_LEAVES);
        }
      }
    }
  }

  _placeIceSpike(chunk, lx, y0, lz, rng) {
    const spikeH = 9 + Math.floor(rng() * 14);
    if (y0 + spikeH + 2 >= CHUNK_HEIGHT) return;
    for (let dy = 0; dy < spikeH; dy++) {
      const r = dy < 3 ? 2 : (dy < spikeH - 4 ? 1 : 0);
      const blk = dy >= spikeH - 3 ? BLOCK.BLUE_ICE : BLOCK.PACKED_ICE;
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) + Math.abs(dz) > r + (r > 1 ? 0 : 0)) continue;
          const nx = lx + dx, nz = lz + dz;
          if (nx >= 0 && nx < CHUNK_SIZE && nz >= 0 && nz < CHUNK_SIZE) {
            chunk.setBlock(nx, y0 + dy, nz, blk);
          }
        }
      }
    }
  }

  _placeAmethystGeode(chunk, cx0, cy0, cz0, rng) {
    const r = 4;
    for (let dy = -r; dy <= r; dy++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          const d = Math.hypot(dx, dy, dz);
          const lx = cx0 + dx;
          const ly = cy0 + dy;
          const lz = cz0 + dz;
          if (lx < 1 || lx >= CHUNK_SIZE - 1 || lz < 1 || lz >= CHUNK_SIZE - 1 || ly < 4 || ly >= CHUNK_HEIGHT - 4) continue;
          if (d <= 2.1) {
            chunk.setBlock(lx, ly, lz, BLOCK.AIR);
          } else if (d <= 2.85) {
            chunk.setBlock(lx, ly, lz, rng() < 0.24 ? BLOCK.BUDDING_AMETHYST : BLOCK.AMETHYST_BLOCK);
          } else if (d <= 3.55) {
            chunk.setBlock(lx, ly, lz, BLOCK.CALCITE);
          } else if (d <= 4.15) {
            chunk.setBlock(lx, ly, lz, BLOCK.SMOOTH_BASALT);
          }
        }
      }
    }
    // Seed initial glowing amethyst buds/clusters on inner walls
    for (let dy = -2; dy <= 2; dy++) {
      for (let dz = -2; dz <= 2; dz++) {
        for (let dx = -2; dx <= 2; dx++) {
          const lx = cx0 + dx, ly = cy0 + dy, lz = cz0 + dz;
          if (lx < 1 || lx >= CHUNK_SIZE - 1 || lz < 1 || lz >= CHUNK_SIZE - 1 || ly < 4 || ly >= CHUNK_HEIGHT - 4) continue;
          if (chunk.getBlock(lx, ly, lz) === BLOCK.AIR && rng() < 0.22) {
            const adjBud =
              chunk.getBlock(lx + 1, ly, lz) === BLOCK.BUDDING_AMETHYST ||
              chunk.getBlock(lx - 1, ly, lz) === BLOCK.BUDDING_AMETHYST ||
              chunk.getBlock(lx, ly - 1, lz) === BLOCK.BUDDING_AMETHYST ||
              chunk.getBlock(lx, ly + 1, lz) === BLOCK.BUDDING_AMETHYST ||
              chunk.getBlock(lx, ly, lz + 1) === BLOCK.BUDDING_AMETHYST ||
              chunk.getBlock(lx, ly, lz - 1) === BLOCK.BUDDING_AMETHYST;
            if (adjBud) {
              chunk.setBlock(lx, ly, lz, rng() < 0.45 ? BLOCK.AMETHYST_CLUSTER : BLOCK.LARGE_AMETHYST_BUD);
            }
          }
        }
      }
    }
  }

  /**
   * Ingest an off-thread generated chunk from world-worker.js (zero-copy buffer swap).
   */
  ingestWorkerChunk(payload) {
    const { cx, cz, blocks, meta, power, light, lightRGB, biomeIdx, maxNonAirY, structureSpawns, chests } = payload;
    const key = chunkKey(cx, cz);
    if (this.chunks.has(key)) return this.chunks.get(key);
    const chunk = new Chunk(cx, cz, true);
    chunk.blocks = blocks;
    chunk.meta = meta;
    chunk.power = power;
    chunk.light = light;
    chunk.lightRGB = lightRGB;
    chunk.biomeIdx = biomeIdx;
    for (let i = 0; i < 256; i++) chunk.biomes[i] = BIOME_LIST[biomeIdx[i]] || BIOME.PLAINS;
    chunk.maxNonAirY = maxNonAirY;
    chunk.structureSpawns = structureSpawns || [];
    chunk.generated = true;
    chunk.lightReady = true;
    chunk.dirty = true;
    if (Array.isArray(chests)) {
      for (const [k, slots] of chests) {
        if (!this.chests.has(k)) this.chests.set(k, slots);
      }
    }
    const saved = this.savedDeltas.get(key);
    if (saved) {
      for (const [idx, bid] of saved.entries()) {
        chunk.blocks[idx] = bid;
        chunk.modifiedBlocks.set(idx, bid);
      }
      chunk.recalcMaxNonAirY();
    }
    const savedMeta = this.savedMetaDeltas.get(key);
    if (savedMeta) {
      for (const [idx, mv] of savedMeta.entries()) {
        chunk.meta[idx] = mv;
        chunk.modifiedMeta.set(idx, mv);
      }
    }
    this.chunks.set(key, chunk);
    this.chunkGrid.set(packChunkKey(cx, cz), chunk);
    this._chunkList.push(chunk);
    if (saved) this.computeChunkLighting(chunk);
    relightBordersAfterGen(this, chunk);
    return chunk;
  }

  computeChunkLighting(chunk) {
    runChunkLighting(this, chunk);
  }

  recomputeLocalLight(wx, wy, wz) {
    // Re-light affected chunk + adjacent border chunks and mark only affected vertical subchunks dirty
    const cx = chunkCoord(wx);
    const cz = chunkCoord(wz);
    const lx = localCoord(wx);
    const lz = localCoord(wz);
    const toRelight = [[cx, cz]];
    if (lx <= 2) toRelight.push([cx - 1, cz]);
    if (lx >= CHUNK_SIZE - 3) toRelight.push([cx + 1, cz]);
    if (lz <= 2) toRelight.push([cx, cz - 1]);
    if (lz >= CHUNK_SIZE - 3) toRelight.push([cx, cz + 1]);
    const maxSy = Math.min(SUBCHUNK_COUNT - 1, (wy >> 4) + 1);
    for (const [rcx, rcz] of toRelight) {
      const c = this.chunks.get(chunkKey(rcx, rcz));
      if (c) {
        this.computeChunkLighting(c);
        for (let sy = 0; sy <= maxSy; sy++) c.dirtySubchunks |= (1 << sy);
        c._dirty = true;
        c.meshVersion++;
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

  getOrCreateBrewingStand(wx, wy, wz) {
    const key = posKey(wx, wy, wz);
    let b = this.brewingStands.get(key);
    if (!b) {
      b = { x: wx, y: wy, z: wz, ingredient: null, fuel: null, bottles: [null, null, null], brewTime: 0, brewTotal: 4.0, fuelCharges: 0 };
      this.brewingStands.set(key, b);
    }
    return b;
  }

  getOrCreateBeacon(wx, wy, wz) {
    const key = posKey(wx, wy, wz);
    let b = this.beacons.get(key);
    if (!b) {
      b = { x: wx, y: wy, z: wz, primary: null, secondary: false, level: 0 };
      this.beacons.set(key, b);
    }
    return b;
  }

  getOrCreateHopper(wx, wy, wz) {
    const key = posKey(wx, wy, wz);
    let h = this.hoppers.get(key);
    if (!h) {
      h = { x: wx, y: wy, z: wz, slots: new Array(5).fill(null), cooldown: 0.4 };
      this.hoppers.set(key, h);
    }
    return h;
  }

  randomTickBlock(wx, y, wz, rng = Math.random) {
    const cx = chunkCoord(wx);
    const cz = chunkCoord(wz);
    const ch = this.chunkGrid.get(packChunkKey(cx, cz));
    if (!ch || y < 1 || y >= CHUNK_HEIGHT - 1) return false;
    const lx = localCoord(wx);
    const lz = localCoord(wz);
    const b = ch.getBlock(lx, y, lz);
    if (b === BLOCK.FARMLAND || b === BLOCK.FARMLAND_WET) {
      let nearWater = false;
      for (let dz = -4; dz <= 4 && !nearWater; dz++) {
        for (let dx = -4; dx <= 4 && !nearWater; dx++) {
          if (this.getBlock(wx + dx, y, wz + dz) === BLOCK.WATER) nearWater = true;
        }
      }
      if (nearWater && b === BLOCK.FARMLAND) return this.setBlock(wx, y, wz, BLOCK.FARMLAND_WET, true);
      if (!nearWater && b === BLOCK.FARMLAND_WET && rng() < 0.25) return this.setBlock(wx, y, wz, BLOCK.FARMLAND, true);
    } else if (b === BLOCK.WHEAT_0 || b === BLOCK.WHEAT_1 || b === BLOCK.WHEAT_2) {
      const wet = this.getBlock(wx, y - 1, wz) === BLOCK.FARMLAND_WET;
      if (rng() < (wet ? 0.6 : 0.28)) return this.setBlock(wx, y, wz, b + 1, true);
    } else if (b === BLOCK.OAK_SAPLING || b === BLOCK.BIRCH_SAPLING || b === BLOCK.SPRUCE_SAPLING) {
      if (rng() < 0.22 && ch.getSkyLight(lx, y, lz) >= 10) return this.growSapling(wx, y, wz, b);
    } else if (b === BLOCK.DIRT && ch.getSkyLight(lx, y + 1, lz) >= 9 && this.getBlock(wx, y + 1, wz) === BLOCK.AIR) {
      if (this.getBlock(wx + 1, y, wz) === BLOCK.GRASS || this.getBlock(wx - 1, y, wz) === BLOCK.GRASS ||
          this.getBlock(wx, y, wz + 1) === BLOCK.GRASS || this.getBlock(wx, y, wz - 1) === BLOCK.GRASS) {
        if (rng() < 0.15) return this.setBlock(wx, y, wz, BLOCK.GRASS, true);
      }
    } else if (b === BLOCK.COPPER_BLOCK || b === BLOCK.EXPOSED_COPPER || b === BLOCK.WEATHERED_COPPER) {
      if (!(ch.getMeta(lx, y, lz) & 1) && rng() < 0.06) {
        return oxidizeCopperBlock(this, wx, y, wz);
      }
    } else if (b === BLOCK.BUDDING_AMETHYST && rng() < 0.20) {
      const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
      const [dx, dy, dz] = dirs[Math.floor(rng() * dirs.length)];
      const nx = wx + dx, ny = y + dy, nz = wz + dz;
      const nb = this.getBlock(nx, ny, nz);
      if (nb === BLOCK.AIR) return this.setBlock(nx, ny, nz, BLOCK.SMALL_AMETHYST_BUD, true);
      if (nb === BLOCK.SMALL_AMETHYST_BUD) return this.setBlock(nx, ny, nz, BLOCK.MEDIUM_AMETHYST_BUD, true);
      if (nb === BLOCK.MEDIUM_AMETHYST_BUD) return this.setBlock(nx, ny, nz, BLOCK.LARGE_AMETHYST_BUD, true);
      if (nb === BLOCK.LARGE_AMETHYST_BUD) return this.setBlock(nx, ny, nz, BLOCK.AMETHYST_CLUSTER, true);
    } else if (b === BLOCK.SOUL_SAND || b === BLOCK.MAGMA_BLOCK) {
      const colBlock = b === BLOCK.SOUL_SAND ? BLOCK.BUBBLE_COLUMN_UP : BLOCK.BUBBLE_COLUMN_DOWN;
      const above = this.getBlock(wx, y + 1, wz);
      if (above === BLOCK.WATER) {
        for (let by = y + 1; by < Math.min(CHUNK_HEIGHT - 1, y + 24); by++) {
          const wb = this.getBlock(wx, by, wz);
          if (wb === BLOCK.WATER) this.setBlock(wx, by, wz, colBlock, true);
          else if (wb !== colBlock) break;
        }
        return true;
      }
    } else if (b === BLOCK.SPAWNER && this.onSpawnerTick) {
      this.onSpawnerTick(wx, y, wz);
      return true;
    }
    return false;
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

    // 1b. Tick Brewing Stands
    if (this.onBrewTick) {
      for (const stand of this.brewingStands.values()) this.onBrewTick(stand, dt);
    }

    // 1c. Tick Hoppers (2.5 items/sec transfer between Chests, Furnaces & Hoppers)
    if (this.hoppers.size > 0) {
      tickHoppers(this, dt);
    }

    // 2. Sand, Gravel & Anvil gravity ticks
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
            if (this.onFallingBlockSpawn) {
              this.setBlock(p.x, p.y, p.z, BLOCK.AIR, true);
              this.onFallingBlockSpawn(p.x, p.y, p.z, b);
            } else {
              this.setBlock(p.x, p.y, p.z, BLOCK.AIR, true);
              this.setBlock(p.x, p.y - 1, p.z, b, true);
              this.scheduleGravity(p.x, p.y - 1, p.z);
            }
          }
        }
      }
    }

    // 3. Flowing Water / Lava simulation (levels 0..7, infinite source, lava+water reaction)
    stepFluids(this, dt);

    // 4. Redstone delayed timers (buttons, pressure plates, repeaters, torch inversion)
    tickRedstone(this, dt);

    // 5. Random block ticks (farmland hydration, wheat crops, saplings, grass spread, copper oxidation, spawners)
    this.randomTickAccum += dt;
    if (this.randomTickAccum >= 0.6) {
      this.randomTickAccum = 0;
      const loaded = this._chunkList;
      if (loaded.length > 0) {
        for (let t = 0; t < 10; t++) {
          const ch = loaded[Math.floor(Math.random() * loaded.length)];
          const lx = Math.floor(Math.random() * CHUNK_SIZE);
          const lz = Math.floor(Math.random() * CHUNK_SIZE);
          const y = 2 + Math.floor(Math.random() * (CHUNK_HEIGHT - 4));
          this.randomTickBlock(ch.cx * CHUNK_SIZE + lx, y, ch.cz * CHUNK_SIZE + lz);
        }
      }
    }
  }

  growSapling(wx, wy, wz, saplingId) {
    const cx = chunkCoord(wx), cz = chunkCoord(wz);
    const ch = this.chunks.get(chunkKey(cx, cz));
    if (!ch) return false;
    const lx = localCoord(wx), lz = localCoord(wz);
    ch.setBlock(lx, wy, lz, BLOCK.AIR, true);
    const rng = mulberry32(this.seed ^ Math.imul(wx, 17) ^ Math.imul(wz, 31) ^ wy);
    if (saplingId === BLOCK.BIRCH_SAPLING) this._placeBirchTree(ch, lx, wy, lz, rng, true);
    else if (saplingId === BLOCK.SPRUCE_SAPLING) this._placeSpruceTree(ch, lx, wy, lz, rng, true);
    else this._placeOakTree(ch, lx, wy, lz, rng, true);
    this.computeChunkLighting(ch);
    ch.dirty = true;
    return true;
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
            if (
              b === BLOCK.AIR || b === BLOCK.BEDROCK || b === BLOCK.OBSIDIAN ||
              b === BLOCK.ANCIENT_DEBRIS || b === BLOCK.NETHERITE_BLOCK ||
              b === BLOCK.END_GATEWAY || b === BLOCK.END_PORTAL ||
              b === BLOCK.END_PORTAL_FRAME || b === BLOCK.END_PORTAL_FRAME_EYE
            ) continue;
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
    const r2 = keepRadius * keepRadius + 1;
    for (const [key, chunk] of this.chunks.entries()) {
      const dx = chunk.cx - centerCx;
      const dz = chunk.cz - centerCz;
      if (dx * dx + dz * dz > r2) {
        if (chunk.modifiedBlocks.size > 0) {
          this.savedDeltas.set(key, new Map(chunk.modifiedBlocks));
        }
        if (chunk.modifiedMeta.size > 0) {
          this.savedMetaDeltas.set(key, new Map(chunk.modifiedMeta));
        }
        this.chunks.delete(key);
        this.chunkGrid.delete(packChunkKey(chunk.cx, chunk.cz));
        const li = this._chunkList.indexOf(chunk);
        if (li !== -1) {
          this._chunkList[li] = this._chunkList[this._chunkList.length - 1];
          this._chunkList.pop();
        }
        unloaded.push(key);
      }
    }
    return unloaded;
  }

  exportDeltas() {
    const deltas = {};
    const metaDeltas = {};
    for (const [key, map] of this.savedDeltas.entries()) {
      if (map.size > 0) deltas[key] = Array.from(map.entries());
    }
    for (const [key, map] of this.savedMetaDeltas.entries()) {
      if (map.size > 0) metaDeltas[key] = Array.from(map.entries());
    }
    for (const [key, chunk] of this.chunks.entries()) {
      if (chunk.modifiedBlocks.size > 0) {
        deltas[key] = Array.from(chunk.modifiedBlocks.entries());
      }
      if (chunk.modifiedMeta.size > 0) {
        metaDeltas[key] = Array.from(chunk.modifiedMeta.entries());
      }
    }
    return {
      deltas,
      metaDeltas,
      furnaces: Array.from(this.furnaces.entries()),
      chests: Array.from(this.chests.entries()),
      hoppers: Array.from(this.hoppers.entries()),
      brewingStands: Array.from(this.brewingStands.entries()),
      beacons: Array.from(this.beacons.entries()),
      dragonDefeated: this.dragonDefeated,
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
          chunk.recalcMaxNonAirY();
          this.computeChunkLighting(chunk);
          chunk.dirty = true;
        }
      }
    }
    if (data.metaDeltas) {
      for (const [key, entries] of Object.entries(data.metaDeltas)) {
        const existing = merge ? this.savedMetaDeltas.get(key) : null;
        const map = existing || new Map();
        for (const [idx, mv] of entries) map.set(idx, mv);
        this.savedMetaDeltas.set(key, map);
        const chunk = this.chunks.get(key);
        if (chunk) {
          for (const [idx, mv] of map.entries()) {
            chunk.meta[idx] = mv;
            chunk.modifiedMeta.set(idx, mv);
          }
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
    if (Array.isArray(data.hoppers)) {
      if (merge) {
        for (const [k, v] of data.hoppers) this.hoppers.set(k, v);
      } else {
        this.hoppers = new Map(data.hoppers);
      }
    }
    if (Array.isArray(data.brewingStands)) {
      if (merge) {
        for (const [k, v] of data.brewingStands) this.brewingStands.set(k, v);
      } else {
        this.brewingStands = new Map(data.brewingStands);
      }
    }
    if (Array.isArray(data.beacons)) {
      if (merge) {
        for (const [k, v] of data.beacons) this.beacons.set(k, v);
      } else {
        this.beacons = new Map(data.beacons);
      }
    }
    if (typeof data.dragonDefeated === 'boolean') this.dragonDefeated = data.dragonDefeated;
  }
}

export { isSolid, isTransparent };
