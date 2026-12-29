/**
 * Pure Skin Studio Presets & Custom Palette Store (ZERO `three` import).
 * Supports 8 flagship presets + custom color overrides + multiplayer compact serialization.
 */
export const SKIN_PRESETS = Object.freeze([
  { id: 'steve', name: 'Classic Steve', skin: '#cfa07a', hair: '#4a301e', shirt: '#2ea8c4', pants: '#3b4a8c', accent: '#22d3ee' },
  { id: 'alex', name: 'Classic Alex', skin: '#e0b494', hair: '#c46428', shirt: '#5aa63c', pants: '#5c422c', accent: '#86efac' },
  { id: 'neon_knight', name: 'Neon Knight', skin: '#c8a084', hair: '#1e2436', shirt: '#1a2038', pants: '#121628', accent: '#00f5d4' },
  { id: 'copper_smith', name: 'Copper Smith', skin: '#b88260', hair: '#382218', shirt: '#c86c44', pants: '#465654', accent: '#52c4a0' },
  { id: 'deep_explorer', name: 'Deep Explorer', skin: '#d4aa88', hair: '#182430', shirt: '#102430', pants: '#1c2630', accent: '#20e8d4' },
  { id: 'nether_mage', name: 'Nether Mage', skin: '#c49678', hair: '#2a1016', shirt: '#7a1c28', pants: '#2a1620', accent: '#ff8a24' },
  { id: 'end_walker', name: 'End Walker', skin: '#d8c8dc', hair: '#1e1428', shirt: '#28183c', pants: '#1a1228', accent: '#d872ff' },
  { id: 'cherry_builder', name: 'Cherry Builder', skin: '#e6bc9e', hair: '#6e364c', shirt: '#e896b8', pants: '#4a4058', accent: '#ffd0e6' },
]);

const SKIN_STORAGE_KEY = 'minecraft_neon_skin_v1';

export function getSkinPreset(id) {
  return SKIN_PRESETS.find((s) => s.id === id) || SKIN_PRESETS[0];
}

export function loadSavedSkin() {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = JSON.parse(localStorage.getItem(SKIN_STORAGE_KEY) || 'null');
      if (raw && raw.shirt && raw.pants) return { ...SKIN_PRESETS[0], ...raw };
    }
  } catch {
    // ignore storage errors
  }
  return { ...SKIN_PRESETS[0] };
}

export function saveSkin(skin) {
  const clean = {
    id: String(skin?.id || 'custom').slice(0, 24),
    name: String(skin?.name || 'Custom').slice(0, 24),
    skin: String(skin?.skin || '#cfa07a').slice(0, 9),
    hair: String(skin?.hair || '#4a301e').slice(0, 9),
    shirt: String(skin?.shirt || '#2ea8c4').slice(0, 9),
    pants: String(skin?.pants || '#3b4a8c').slice(0, 9),
    accent: String(skin?.accent || '#22d3ee').slice(0, 9),
  };
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(SKIN_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // ignore storage errors
  }
  return clean;
}

export function serializeSkinCompact(skin) {
  const s = skin || SKIN_PRESETS[0];
  return [s.id || 'steve', s.skin, s.hair, s.shirt, s.pants, s.accent].join('|');
}

export function parseSkinCompact(str) {
  if (!str || typeof str !== 'string') return { ...SKIN_PRESETS[0] };
  const parts = str.split('|');
  if (parts.length < 6) return { ...getSkinPreset(parts[0]) };
  return {
    id: parts[0],
    name: getSkinPreset(parts[0]).name,
    skin: parts[1],
    hair: parts[2],
    shirt: parts[3],
    pants: parts[4],
    accent: parts[5],
  };
}
