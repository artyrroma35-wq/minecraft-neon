import { CHUNK_HEIGHT } from './constants.js';

// Pure multiplayer protocol helpers (browser + Node test safe, zero external imports)

export const MP_PROTOCOL_VERSION = 2;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;
export const MAX_CHAT_LEN = 200;
export const MAX_NAME_LEN = 18;
export const MAX_ROOM_NAME_LEN = 28;
export const MAX_PLAYERS_LIMIT = 12;
export const DEFAULT_MOVE_HZ = 20;
export const RELAY_MOVE_HZ = 10;

export const SKIN_PRESETS = Object.freeze([
  {
    id: 'steve',
    label: 'Steve',
    skin: '#cfa07a',
    hair: '#4a3120',
    shirt: '#2e9ca8',
    pants: '#3a469c',
    accent: '#236e78',
    eyes: '#2d3b8c',
  },
  {
    id: 'alex',
    label: 'Alex',
    skin: '#e8c09c',
    hair: '#d1782e',
    shirt: '#5d9e3c',
    pants: '#5d4a3a',
    accent: '#427528',
    eyes: '#3b7d3b',
  },
  {
    id: 'neon',
    label: 'Neon Cyber',
    skin: '#242d3f',
    hair: '#131926',
    shirt: '#172233',
    pants: '#131a29',
    accent: '#4be6df',
    eyes: '#5ef2eb',
  },
  {
    id: 'enderman',
    label: 'Ender',
    skin: '#16161c',
    hair: '#0c0c10',
    shirt: '#1f1e28',
    pants: '#15141c',
    accent: '#c044ff',
    eyes: '#d870ff',
  },
  {
    id: 'creeper',
    label: 'Creeper Hood',
    skin: '#57bd4e',
    hair: '#3e9637',
    shirt: '#378231',
    pants: '#2b5e27',
    accent: '#181818',
    eyes: '#111111',
  },
  {
    id: 'knight',
    label: 'Iron Knight',
    skin: '#d9b191',
    hair: '#6e7580',
    shirt: '#b8c0c8',
    pants: '#707882',
    accent: '#e03e3e',
    eyes: '#252930',
  },
  {
    id: 'astro',
    label: 'Astronaut',
    skin: '#2a3345',
    hair: '#e8edf2',
    shirt: '#eef2f6',
    pants: '#ccd4dc',
    accent: '#ff8a24',
    eyes: '#48c8ff',
  },
  {
    id: 'lava',
    label: 'Lava Mage',
    skin: '#3d221c',
    hair: '#24120e',
    shirt: '#4f1e1a',
    pants: '#2b1311',
    accent: '#ff7018',
    eyes: '#ffe040',
  },
]);

export function getSkinPreset(skinId) {
  return SKIN_PRESETS.find((s) => s.id === skinId) || SKIN_PRESETS[0];
}

export function generateRoomCode(randFn = Math.random) {
  let out = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    const idx = Math.floor(randFn() * ROOM_CODE_ALPHABET.length) % ROOM_CODE_ALPHABET.length;
    out += ROOM_CODE_ALPHABET[idx];
  }
  return out;
}

export function normalizeRoomCode(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, ROOM_CODE_LENGTH);
}

export function isValidRoomCode(code) {
  return typeof code === 'string' && /^[A-Z0-9]{6}$/.test(code);
}

export function sanitizeName(raw, fallback = 'Player') {
  const cleaned = String(raw || '')
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME_LEN);
  return cleaned || fallback;
}

export function sanitizeRoomName(raw, fallback = 'Neon Server') {
  const cleaned = String(raw || '')
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_ROOM_NAME_LEN);
  return cleaned || fallback;
}

export function sanitizeChatText(raw) {
  return String(raw || '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, MAX_CHAT_LEN);
}

export function generatePeerId(randFn = Math.random) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = 'p_';
  for (let i = 0; i < 12; i++) {
    out += chars[Math.floor(randFn() * chars.length) % chars.length];
  }
  return out;
}

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256FallbackHex(msg) {
  const bytes = [];
  for (let i = 0; i < msg.length; i++) {
    let c = msg.charCodeAt(i);
    if (c < 0x80) bytes.push(c);
    else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    else bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
  }
  const bitLen = bytes.length * 8;
  bytes.push(0x80);
  while ((bytes.length % 64) !== 56) bytes.push(0);
  const hi = Math.floor(bitLen / 0x100000000);
  const lo = bitLen >>> 0;
  bytes.push((hi >>> 24) & 0xff, (hi >>> 16) & 0xff, (hi >>> 8) & 0xff, hi & 0xff);
  bytes.push((lo >>> 24) & 0xff, (lo >>> 16) & 0xff, (lo >>> 8) & 0xff, lo & 0xff);

  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const w = new Uint32Array(64);

  for (let off = 0; off < bytes.length; off += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = ((bytes[off + i * 4] << 24) | (bytes[off + i * 4 + 1] << 16) | (bytes[off + i * 4 + 2] << 8) | bytes[off + i * 4 + 3]) >>> 0;
    }
    for (let i = 16; i < 64; i++) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7].map((v) => v.toString(16).padStart(8, '0')).join('');
}

export async function sha256Hex(str, salt = '') {
  const input = String(str || '');
  if (!input) return '';
  const salted = salt ? `mc-neon:${salt}:${input}` : `mc-neon:${input}`;
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salted));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  return sha256FallbackHex(salted);
}

export function packMove(p) {
  return {
    t: 'mv',
    x: round2(p.x),
    y: round2(p.y),
    z: round2(p.z),
    yaw: round3(p.yaw),
    pitch: round3(p.pitch),
    sn: p.sneaking ? 1 : 0,
    sp: p.sprinting ? 1 : 0,
    fl: p.flying ? 1 : 0,
    hd: p.heldId | 0,
    ar: p.armorMask | 0,
    hp: Math.max(0, Math.min(20, Math.round(p.health ?? 20))),
    sw: p.swing ? 1 : 0,
  };
}

export function unpackMove(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const x = Number(raw.x), y = Number(raw.y), z = Number(raw.z);
  const yaw = Number(raw.yaw), pitch = Number(raw.pitch);
  if (![x, y, z, yaw, pitch].every(Number.isFinite)) return null;
  if (Math.abs(x) > 1e6 || Math.abs(z) > 1e6 || y < -64 || y > 512) return null;
  return {
    x, y, z,
    yaw,
    pitch: Math.max(-Math.PI / 2, Math.min(Math.PI / 2, pitch)),
    sneaking: Boolean(raw.sn),
    sprinting: Boolean(raw.sp),
    flying: Boolean(raw.fl),
    heldId: Number.isInteger(raw.hd) ? raw.hd : 0,
    armorMask: Number.isInteger(raw.ar) ? raw.ar : 0,
    health: Number.isFinite(raw.hp) ? Math.max(0, Math.min(20, Math.round(raw.hp))) : 20,
    swing: Boolean(raw.sw),
  };
}

export function encodeArmorMask(armorObj) {
  if (!armorObj) return 0;
  // 2 bits per slot: 0=none, 1=iron, 2=diamond
  const tier = (stack) => {
    if (!stack || !stack.id) return 0;
    if (stack.id >= 290 && stack.id <= 293) return 2;
    if (stack.id >= 280 && stack.id <= 283) return 1;
    return 0;
  };
  return (
    tier(armorObj.helmet) |
    (tier(armorObj.chestplate) << 2) |
    (tier(armorObj.leggings) << 4) |
    (tier(armorObj.boots) << 6)
  );
}

export function decodeArmorMask(mask) {
  const m = mask | 0;
  return {
    helmet: m & 0x3,
    chestplate: (m >> 2) & 0x3,
    leggings: (m >> 4) & 0x3,
    boots: (m >> 6) & 0x3,
  };
}

export function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export function round2(v) {
  return Math.round(Number(v || 0) * 100) / 100;
}

export function round3(v) {
  return Math.round(Number(v || 0) * 1000) / 1000;
}

export function chunkDeltaEntries(worldData, maxEntriesPerPacket = 400) {
  const chunks = [];
  if (!worldData || !worldData.deltas) return chunks;
  let batch = {};
  let count = 0;
  for (const [ckey, entries] of Object.entries(worldData.deltas)) {
    if (!Array.isArray(entries) || entries.length === 0) continue;
    for (let i = 0; i < entries.length; i += maxEntriesPerPacket) {
      const slice = entries.slice(i, i + maxEntriesPerPacket);
      if (count > 0 && count + slice.length > maxEntriesPerPacket) {
        chunks.push(batch);
        batch = {};
        count = 0;
      }
      if (!batch[ckey]) batch[ckey] = [];
      batch[ckey].push(...slice);
      count += slice.length;
    }
  }
  if (count > 0) chunks.push(batch);
  return chunks;
}

export function isValidBlockCoord(x, y, z) {
  return (
    Number.isInteger(x) &&
    Number.isInteger(y) &&
    Number.isInteger(z) &&
    y >= 0 &&
    y < CHUNK_HEIGHT &&
    Math.abs(x) <= 100000 &&
    Math.abs(z) <= 100000
  );
}

export function isValidPacket(msg) {
  return Boolean(msg && typeof msg === 'object' && typeof msg.t === 'string' && msg.t.length <= 24);
}

export function makeUniqueName(desired, existingNames) {
  const base = sanitizeName(desired);
  const taken = new Set(existingNames.map((n) => String(n).toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  for (let i = 2; i < 99; i++) {
    const suffix = `_${i}`;
    const candidate = `${base.slice(0, MAX_NAME_LEN - suffix.length)}${suffix}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
  return `${base.slice(0, 12)}_${Math.floor(Math.random() * 9999)}`;
}

export class SlidingRateLimiter {
  constructor(maxCount, windowMs) {
    this.maxCount = maxCount;
    this.windowMs = windowMs;
    this.buckets = new Map();
  }

  allow(key, now = Date.now()) {
    let arr = this.buckets.get(key);
    if (!arr) {
      arr = [];
      this.buckets.set(key, arr);
    }
    const cutoff = now - this.windowMs;
    while (arr.length > 0 && arr[0] <= cutoff) arr.shift();
    if (arr.length >= this.maxCount) return false;
    arr.push(now);
    return true;
  }

  clearKey(key) {
    this.buckets.delete(key);
  }
}

export function buildInviteUrl(roomCode, loc = typeof window !== 'undefined' ? window.location : null) {
  const code = normalizeRoomCode(roomCode);
  if (!loc) return `?join=${code}`;
  const url = new URL(loc.href);
  url.searchParams.delete('room');
  url.searchParams.set('join', code);
  url.hash = '';
  return url.toString();
}

export function readRoomParamFromUrl(loc = typeof window !== 'undefined' ? window.location : null) {
  if (!loc) return '';
  try {
    const sp = new URL(loc.href).searchParams;
    const raw = sp.get('join') || sp.get('room');
    const code = normalizeRoomCode(raw);
    return isValidRoomCode(code) ? code : '';
  } catch {
    return '';
  }
}

export function electNextHost(rosterList, deadHostId) {
  if (!Array.isArray(rosterList) || rosterList.length === 0) return null;
  const candidates = rosterList
    .filter((r) => r && r.id && r.id !== deadHostId)
    .sort((a, b) => {
      const ja = Number.isFinite(Number(a.joinedAt)) ? Number(a.joinedAt) : Number.MAX_SAFE_INTEGER;
      const jb = Number.isFinite(Number(b.joinedAt)) ? Number(b.joinedAt) : Number.MAX_SAFE_INTEGER;
      if (ja !== jb) return ja - jb;
      return String(a.id).localeCompare(String(b.id));
    });
  return candidates[0] || null;
}

export function sanitizeSkinPayload(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const hex = (v, fb) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : fb);
  return {
    id: sanitizeName(raw.id || 'custom', 'custom').slice(0, 16),
    skin: hex(raw.skin, '#cfa07a'),
    hair: hex(raw.hair, '#4a3120'),
    shirt: hex(raw.shirt, '#2e9ca8'),
    pants: hex(raw.pants, '#3a469c'),
    accent: hex(raw.accent, '#22d3ee'),
  };
}

// Pure zero-dependency QR Code encoder (Versions 1..4, Byte mode, ECC Level L, up to 78 bytes)
const QR_VERSIONS_L = [
  { v: 1, size: 21, dataBytes: 19, eccBytes: 7, align: [] },
  { v: 2, size: 25, dataBytes: 34, eccBytes: 10, align: [6, 18] },
  { v: 3, size: 29, dataBytes: 55, eccBytes: 15, align: [6, 22] },
  { v: 4, size: 33, dataBytes: 80, eccBytes: 20, align: [6, 26] },
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  return (a === 0 || b === 0) ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data, eccLen) {
  const gen = rsGeneratorPoly(eccLen);
  const res = new Uint8Array(eccLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ res[0];
    res.copyWithin(0, 1);
    res[eccLen - 1] = 0;
    for (let j = 0; j < eccLen; j++) {
      res[j] ^= gfMul(gen[j + 1], factor);
    }
  }
  return res;
}

export function generateQrMatrix(text) {
  const str = String(text || '');
  const rawBytes = [];
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    if (c < 0x80) rawBytes.push(c);
    else if (c < 0x800) rawBytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    else rawBytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
  }
  const spec = QR_VERSIONS_L.find((s) => rawBytes.length + 2 <= s.dataBytes) || QR_VERSIONS_L[QR_VERSIONS_L.length - 1];
  const payload = rawBytes.slice(0, spec.dataBytes - 2);

  // Bit stream: 0100 (byte mode) + 8-bit length + bytes + terminator + pad bytes
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(payload.length, 8);
  for (const b of payload) pushBits(b, 8);
  const maxBits = spec.dataBytes * 8;
  for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  const padBytes = [0xec, 0x11];
  let pi = 0;
  while (bits.length < maxBits) {
    pushBits(padBytes[pi++ & 1], 8);
  }

  const data = new Uint8Array(spec.dataBytes);
  for (let i = 0; i < spec.dataBytes; i++) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i * 8 + j];
    data[i] = b;
  }
  const ecc = rsEncode(data, spec.eccBytes);
  const codewords = new Uint8Array(data.length + ecc.length);
  codewords.set(data, 0);
  codewords.set(ecc, data.length);

  const N = spec.size;
  const mat = Array.from({ length: N }, () => new Int8Array(N).fill(-1));
  const reserved = Array.from({ length: N }, () => new Uint8Array(N));

  const setMod = (r, c, dark, isFunc = true) => {
    if (r < 0 || c < 0 || r >= N || c >= N) return;
    mat[r][c] = dark ? 1 : 0;
    if (isFunc) reserved[r][c] = 1;
  };

  // Finder patterns + separators
  const drawFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr;
        const c = c0 + dc;
        if (r < 0 || c < 0 || r >= N || c >= N) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const dark = inOuter && (
          dr === 0 || dr === 6 || dc === 0 || dc === 6 ||
          (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)
        );
        setMod(r, c, dark, true);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, N - 7);
  drawFinder(N - 7, 0);

  // Alignment pattern (V2..V4)
  if (spec.align.length === 2) {
    const ar = spec.align[1];
    const ac = spec.align[1];
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
        setMod(ar + dr, ac + dc, dark, true);
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < N - 8; i++) {
    setMod(6, i, (i & 1) === 0, true);
    setMod(i, 6, (i & 1) === 0, true);
  }
  // Dark module
  setMod(N - 8, 8, true, true);

  // Reserve format info strips
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      reserved[8][i] = 1;
      reserved[i][8] = 1;
    }
  }
  for (let i = N - 8; i < N; i++) {
    reserved[8][i] = 1;
    reserved[i][8] = 1;
  }

  // Place data + ECC bits in upward/downward 2-col zigzag with mask 0 ((r + c) % 2 === 0)
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  let upward = true;
  for (let col = N - 1; col >= 1; col -= 2) {
    if (col === 6) col = 5;
    for (let step = 0; step < N; step++) {
      const r = upward ? (N - 1 - step) : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx;
        if (reserved[r][c]) continue;
        let bit = 0;
        if (bitIdx < totalBits) {
          bit = (codewords[bitIdx >> 3] >>> (7 - (bitIdx & 7))) & 1;
          bitIdx++;
        }
        // Mask pattern 0: (r + c) % 2 === 0
        if (((r + c) & 1) === 0) bit ^= 1;
        mat[r][c] = bit;
      }
    }
    upward = !upward;
  }

  // Write format info for ECC Level L (01) + Mask 0 (000) -> 15-bit BCH + XOR 0x5412 = 0x77C4
  const fmt = 0x77c4;
  const fmtBit = (i) => (fmt >>> i) & 1;
  const coordsA = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  ];
  const coordsB = [
    [N - 1, 8], [N - 2, 8], [N - 3, 8], [N - 4, 8], [N - 5, 8], [N - 6, 8], [N - 7, 8],
    [8, N - 8], [8, N - 7], [8, N - 6], [8, N - 5], [8, N - 4], [8, N - 3], [8, N - 2], [8, N - 1],
  ];
  for (let i = 0; i < 15; i++) {
    const bit = fmtBit(14 - i);
    mat[coordsA[i][0]][coordsA[i][1]] = bit;
    mat[coordsB[i][0]][coordsB[i][1]] = bit;
  }

  return { size: N, version: spec.v, modules: mat.map((row) => Array.from(row, (v) => v === 1)) };
}
