import { CHUNK_HEIGHT } from './constants.js';

// Pure multiplayer protocol helpers (browser + Node test safe, zero external imports)

export const MP_PROTOCOL_VERSION = 1;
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

export async function sha256Hex(str) {
  const input = String(str || '');
  if (!input) return '';
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`mc-neon:${input}`));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Minimal deterministic non-crypto fallback only for ancient environments
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return `fnv_${h.toString(16).padStart(8, '0')}`;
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
  if (!loc) return `?room=${code}`;
  const url = new URL(loc.href);
  url.searchParams.set('room', code);
  url.hash = '';
  return url.toString();
}

export function readRoomParamFromUrl(loc = typeof window !== 'undefined' ? window.location : null) {
  if (!loc) return '';
  try {
    const raw = new URL(loc.href).searchParams.get('room');
    const code = normalizeRoomCode(raw);
    return isValidRoomCode(code) ? code : '';
  } catch {
    return '';
  }
}
