const DB_NAME = 'MinecraftNeonDB';
const DB_VERSION = 1;
const STORE_NAME = 'worlds';
const LS_FALLBACK_KEY = 'minecraft_neon_worlds_v1';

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

export async function saveWorld(data) {
  const record = { ...data, lastPlayed: Date.now() };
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

export async function loadWorld(id) {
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
