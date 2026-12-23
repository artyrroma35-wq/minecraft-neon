const DB_NAME = 'MinecraftNeonDB';
const DB_VERSION = 1;
const STORE_NAME = 'worlds';
const LS_FALLBACK_KEY = 'minecraft_neon_worlds_v1';

function openDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open DB'));
  });
}

function readFallback() {
  try {
    return JSON.parse(localStorage.getItem(LS_FALLBACK_KEY) || '{}');
  } catch {
    return {};
  }
}

function writeFallback(obj) {
  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(obj));
  } catch {
    // quota exceeded silently ignored
  }
}

export async function listWorlds() {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const list = (req.result || []).map((w) => ({
          id: w.id,
          name: w.name,
          seed: w.seed,
          mode: w.mode,
          worldType: w.worldType,
          lastPlayed: w.lastPlayed || 0,
        }));
        list.sort((a, b) => b.lastPlayed - a.lastPlayed);
        resolve(list);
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
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const all = readFallback();
    all[record.id] = record;
    writeFallback(all);
    return true;
  }
}

export async function loadWorld(id) {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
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
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const all = readFallback();
    delete all[id];
    writeFallback(all);
    return true;
  }
}
