import { CHUNK_HEIGHT, LEGACY_Y_OFFSET, WORLD_SCHEMA_VERSION } from './constants.js';

const DB_NAME = 'MinecraftNeonDB';
const DB_VERSION = 1;
const STORE_NAME = 'worlds';
const LS_FALLBACK_KEY = 'minecraft_neon_worlds_v1';

function shiftCoordKey(key, dy) {
  const parts = String(key).split(',');
  if (parts.length !== 3) return key;
  const x = Number(parts[0]);
  const y = Math.max(1, Math.min(CHUNK_HEIGHT - 2, Number(parts[1]) + dy));
  const z = Number(parts[2]);
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return key;
  return `${x},${y},${z}`;
}

function shiftDeltaEntries(entries, dy) {
  const out = [];
  for (const [idx, val] of entries) {
    const lx = idx & 15;
    const lz = (idx >> 4) & 15;
    const y = (idx >> 8) + dy;
    if (y >= 0 && y < CHUNK_HEIGHT) {
      out.push([(y << 8) | (lz << 4) | lx, val]);
    }
  }
  return out;
}

function shiftTrialSpawners(entries, dy) {
  if (!Array.isArray(entries)) return entries;
  return entries.map(([k, v]) => {
    const nk = shiftCoordKey(k, dy);
    if (v && typeof v === 'object' && typeof v.y === 'number') {
      return [nk, { ...v, y: Math.max(1, Math.min(CHUNK_HEIGHT - 2, v.y + dy)) }];
    }
    return [nk, v];
  });
}

function migrateDimPayload(dimData, dy) {
  if (!dimData || typeof dimData !== 'object') return dimData;
  const migrated = { ...dimData };
  if (dimData.deltas) {
    const nextDeltas = {};
    for (const [ck, entries] of Object.entries(dimData.deltas)) {
      nextDeltas[ck] = shiftDeltaEntries(entries, dy);
    }
    migrated.deltas = nextDeltas;
  }
  if (dimData.metaDeltas) {
    const nextMeta = {};
    for (const [ck, entries] of Object.entries(dimData.metaDeltas)) {
      nextMeta[ck] = shiftDeltaEntries(entries, dy);
    }
    migrated.metaDeltas = nextMeta;
  }
  for (const field of ['furnaces', 'chests', 'hoppers', 'brewingStands', 'beacons']) {
    if (Array.isArray(dimData[field])) {
      migrated[field] = dimData[field].map(([k, v]) => {
        const nk = shiftCoordKey(k, dy);
        if (v && typeof v === 'object' && typeof v.y === 'number') {
          return [nk, { ...v, y: Math.max(1, Math.min(CHUNK_HEIGHT - 2, v.y + dy)) }];
        }
        return [nk, v];
      });
    }
  }
  if (Array.isArray(dimData.trialSpawners)) {
    migrated.trialSpawners = shiftTrialSpawners(dimData.trialSpawners, dy);
  }
  return migrated;
}

function looksLikeDimPayload(obj) {
  if (!obj || typeof obj !== 'object') return false;
  return Boolean(
    obj.deltas ||
    obj.metaDeltas ||
    Array.isArray(obj.chests) ||
    Array.isArray(obj.furnaces) ||
    Array.isArray(obj.hoppers) ||
    Array.isArray(obj.brewingStands) ||
    Array.isArray(obj.beacons)
  );
}

/**
 * Migrates legacy H=128 saves (schemaVersion < 2, SEA_LEVEL=58) to H=256
 * (schemaVersion = 2, SEA_LEVEL=96) by offsetting Overworld Y coordinates by +38.
 * Supports real runtime layout (`player.pos.y`, `worldData.dimensions.overworld`,
 * `worldData.current`, flat v3 `worldData`, `spawnPoint.y`, `trialSpawners`) as well as
 * legacy shorthand (`player.y`, `world`, `dimensions.overworld`, `dimension`, `spawn.y`).
 * Preserves all existing block IDs (0..195) & item IDs (200..372) verbatim.
 */
export function migrateWorldSave(saveData) {
  if (!saveData || typeof saveData !== 'object') return saveData;
  if ((saveData.schemaVersion || 1) >= WORLD_SCHEMA_VERSION) return saveData;

  const isFlatOrSky = saveData.worldType === 'superflat' || saveData.worldType === 'skyblock';
  const dy = isFlatOrSky ? 0 : LEGACY_Y_OFFSET;
  const activeDim = saveData.worldData?.current || saveData.dimension || 'overworld';
  const next = {
    ...saveData,
    schemaVersion: WORLD_SCHEMA_VERSION,
    chunkHeight: CHUNK_HEIGHT,
    migrationApplied: true,
    migratedOffsetY: dy,
    migratedFromVersion: saveData.version || '0.5.x',
    migratedAt: Date.now(),
  };

  if (dy !== 0) {
    // 1. Real production layout: saveData.worldData.dimensions.overworld (or flat legacy worldData)
    if (next.worldData && typeof next.worldData === 'object') {
      if (next.worldData.dimensions?.overworld) {
        next.worldData = {
          ...next.worldData,
          dimensions: {
            ...next.worldData.dimensions,
            overworld: migrateDimPayload(next.worldData.dimensions.overworld, dy),
          },
        };
      } else if (looksLikeDimPayload(next.worldData)) {
        next.worldData = migrateDimPayload(next.worldData, dy);
      }
    }

    // 2. Alternate/legacy layouts
    if (next.world) next.world = migrateDimPayload(next.world, dy);
    if (next.dimensions?.overworld) {
      next.dimensions = { ...next.dimensions, overworld: migrateDimPayload(next.dimensions.overworld, dy) };
    }

    // 3. Player Y (only offset when currently inside Overworld)
    if (next.player && typeof next.player === 'object' && activeDim === 'overworld') {
      let nextPlayer = { ...next.player };
      if (nextPlayer.pos && typeof nextPlayer.pos.y === 'number') {
        nextPlayer = {
          ...nextPlayer,
          pos: { ...nextPlayer.pos, y: Math.min(CHUNK_HEIGHT - 3, nextPlayer.pos.y + dy) },
        };
      }
      if (typeof nextPlayer.y === 'number') {
        nextPlayer.y = Math.min(CHUNK_HEIGHT - 3, nextPlayer.y + dy);
      }
      next.player = nextPlayer;
    }

    // 4. Spawn point (both `spawnPoint` and shorthand `spawn`)
    if (next.spawnPoint && typeof next.spawnPoint.y === 'number') {
      next.spawnPoint = { ...next.spawnPoint, y: Math.min(CHUNK_HEIGHT - 3, next.spawnPoint.y + dy) };
    }
    if (next.spawn && typeof next.spawn.y === 'number') {
      next.spawn = { ...next.spawn, y: Math.min(CHUNK_HEIGHT - 3, next.spawn.y + dy) };
    }

    // 5. Top-level Trial Spawner cooldown coordinates
    if (Array.isArray(next.trialSpawners)) {
      next.trialSpawners = shiftTrialSpawners(next.trialSpawners, dy);
    }
  }
  return next;
}

/**
 * Export a world save into a portable compressed `.mcneon` Uint8Array (native gzip if available).
 */
export async function exportWorldToMcNeon(saveData) {
  const payload = JSON.stringify({
    format: 'mcneon',
    schemaVersion: WORLD_SCHEMA_VERSION,
    exportedAt: Date.now(),
    world: saveData,
  });
  const rawBytes = new TextEncoder().encode(payload);
  if (typeof CompressionStream !== 'undefined') {
    const cs = new CompressionStream('gzip');
    const writer = cs.writable.getWriter();
    writer.write(rawBytes);
    writer.close();
    const buf = await new Response(cs.readable).arrayBuffer();
    return new Uint8Array(buf);
  }
  return rawBytes;
}

/**
 * Import a portable `.mcneon` file (gzip or plain JSON) and auto-migrate if needed.
 */
export async function importWorldFromMcNeon(input) {
  let bytes;
  if (input instanceof Uint8Array) bytes = input;
  else if (input instanceof ArrayBuffer) bytes = new Uint8Array(input);
  else if (typeof Blob !== 'undefined' && input instanceof Blob) bytes = new Uint8Array(await input.arrayBuffer());
  else if (typeof input === 'string') bytes = new TextEncoder().encode(input);
  else throw new Error('Unsupported .mcneon input');

  let text;
  const isGzip = bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
  if (isGzip && typeof DecompressionStream !== 'undefined') {
    const ds = new DecompressionStream('gzip');
    const writer = ds.writable.getWriter();
    writer.write(bytes);
    writer.close();
    text = await new Response(ds.readable).text();
  } else {
    text = new TextDecoder().decode(bytes);
  }
  const parsed = JSON.parse(text);
  const world = parsed?.format === 'mcneon' && parsed.world ? parsed.world : parsed;
  const hasValidSeed =
    Boolean(world) &&
    typeof world === 'object' &&
    ((typeof world.seed === 'number' && Number.isFinite(world.seed)) ||
      (typeof world.seed === 'string' && world.seed.length > 0));
  if (!hasValidSeed) {
    throw new Error('Invalid .mcneon archive');
  }
  return migrateWorldSave(world);
}

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  const p = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    let req;
    try {
      req = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (err) {
      reject(err);
      return;
    }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      const resetIfCurrent = () => {
        if (dbPromise === p) dbPromise = null;
      };
      db.onclose = resetIfCurrent;
      db.onversionchange = () => {
        resetIfCurrent();
        try {
          db.close();
        } catch {
          // ignore close errors
        }
      };
      resolve(db);
    };
    req.onerror = () => reject(req.error || new Error('Failed to open DB'));
    req.onblocked = () => reject(new Error('IndexedDB open blocked'));
  }).catch((err) => {
    if (dbPromise === p) dbPromise = null;
    throw err;
  });
  dbPromise = p;
  return p;
}

async function runTx(mode, executor) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const db = await openDB();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, mode);
        executor(tx, tx.objectStore(STORE_NAME), resolve, reject);
      });
    } catch (err) {
      if (attempt === 0 && err?.name === 'InvalidStateError') {
        dbPromise = null;
        continue;
      }
      throw err;
    }
  }
}

function readFallback() {
  try {
    return JSON.parse(localStorage.getItem(LS_FALLBACK_KEY) || '{}');
  } catch {
    return {};
  }
}

function writeFallback(obj) {
  localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(obj));
}

export async function listWorlds() {
  try {
    return await runTx('readonly', (_tx, store, resolve, reject) => {
      const list = [];
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) {
          list.sort((a, b) => b.lastPlayed - a.lastPlayed);
          resolve(list);
          return;
        }
        const w = cursor.value;
        list.push({
          id: w.id,
          name: w.name,
          seed: w.seed,
          mode: w.mode,
          worldType: w.worldType,
          lastPlayed: w.lastPlayed || 0,
        });
        cursor.continue();
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    const all = readFallback();
    return Object.values(all)
      .map((w) => ({
        id: w.id, name: w.name, seed: w.seed, mode: w.mode, worldType: w.worldType, lastPlayed: w.lastPlayed || 0,
      }))
      .sort((a, b) => b.lastPlayed - a.lastPlayed);
  }
}

let _persistRequested = false;

export function requestPersistentStorage() {
  if (_persistRequested) return;
  _persistRequested = true;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.storage?.persist === 'function') {
      navigator.storage.persist().catch(() => {});
    }
  } catch {
    // ignore environments without StorageManager
  }
}

export async function saveWorld(data) {
  requestPersistentStorage();
  const record = { schemaVersion: WORLD_SCHEMA_VERSION, chunkHeight: CHUNK_HEIGHT, ...data, lastPlayed: Date.now() };
  try {
    return await runTx('readwrite', (tx, store, resolve, reject) => {
      store.put(record);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('IndexedDB save aborted'));
    });
  } catch (err) {
    try {
      const all = readFallback();
      all[record.id] = record;
      writeFallback(all);
      return true;
    } catch (fbErr) {
      if (fbErr?.name === 'QuotaExceededError' || err?.name === 'QuotaExceededError') {
        throw fbErr?.name === 'QuotaExceededError' ? fbErr : err;
      }
      return false;
    }
  }
}

async function readRawWorld(id) {
  try {
    return await runTx('readonly', (_tx, store, resolve, reject) => {
      const req = store.get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    const all = readFallback();
    return all[id] || null;
  }
}

export async function loadWorld(id) {
  const raw = await readRawWorld(id);
  if (!raw) return null;
  if (String(id).startsWith('backup_')) return raw;

  if ((raw.schemaVersion || 1) < WORLD_SCHEMA_VERSION) {
    const backupId = `backup_${id}_v05`;
    const existingBackup = await readRawWorld(backupId);
    if (!existingBackup) {
      await saveWorld({
        ...raw,
        schemaVersion: raw.schemaVersion || 1,
        chunkHeight: raw.chunkHeight || 128,
        id: backupId,
        name: `${raw.name || id} (v0.5 backup)`,
        isBackup: true,
      }).catch(() => {});
    }
    const migrated = migrateWorldSave(raw);
    await saveWorld(migrated).catch(() => {});
    return migrated;
  }

  // Repair saves stamped schemaVersion=2 before migrationApplied tracking existed
  if (raw.schemaVersion === WORLD_SCHEMA_VERSION && !raw.migrationApplied) {
    const backupId = `backup_${id}_v05`;
    const backup = await readRawWorld(backupId);
    if (backup && (backup.schemaVersion || 1) < WORLD_SCHEMA_VERSION) {
      const repaired = migrateWorldSave({
        ...backup,
        id,
        advancements: raw.advancements || backup.advancements,
      });
      await saveWorld(repaired).catch(() => {});
      return repaired;
    }
  }
  return raw;
}

export async function deleteWorld(id) {
  try {
    return await runTx('readwrite', (tx, store, resolve, reject) => {
      store.delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('IndexedDB delete aborted'));
    });
  } catch {
    const all = readFallback();
    delete all[id];
    writeFallback(all);
    return true;
  }
}
