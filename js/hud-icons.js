function svgUrl(inner) {
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9" shape-rendering="crispEdges">${inner}</svg>`)}`;
}

const HEART_FRAME = `<path d="M1 1h2v1h1v1h1V2h1V1h2v1h1v3H8v1H7v1H6v1H5v1H4V8H3V7H2V6H1V5H0V2h1z" fill="#181010"/>`;
const HEART_INNER_EMPTY = `<path d="M1 2h2v1h1v1h1V3h1V2h2v3H7v1H6v1H5v1H4V7H3V6H2V5H1z" fill="#3a2828"/>`;
const HEART_LEFT = (c, hi) => `<path d="M1 2h2v1h1v1h1v4H4V7H3V6H2V5H1z" fill="${c}"/><rect x="2" y="2" width="1" height="1" fill="${hi}"/>`;
const HEART_FULL = (c, hi, dk) => `<path d="M1 2h2v1h1v1h1V3h1V2h2v3H7v1H6v1H5v1H4V7H3V6H2V5H1z" fill="${c}"/><rect x="2" y="2" width="1" height="1" fill="${hi}"/><rect x="6" y="5" width="1" height="1" fill="${dk}"/>`;

const FOOD_FRAME = `<path d="M2 1h4v1h1v1h1v2H7v1H6v1H4v1H2V7H1V6H0V3h1V2h1z" fill="#1a120a"/><rect x="6" y="6" width="2" height="2" fill="#e6e2d4"/><rect x="7" y="7" width="2" height="2" fill="#1a120a"/>`;
const ARMOR_FRAME = `<path d="M0 1h3v1h3V1h3v5H8v1H7v1H5v1H4V8H2V7H1V6H0z" fill="#181a20"/>`;
const BUBBLE_FRAME = `<path d="M2 0h5v1h1v1h1v5H8v1H7v1H2V8H1V7H0V2h1V1h1z" fill="#123a64"/>`;

export const HUD_ICONS = {
  heart_empty: svgUrl(`${HEART_FRAME}${HEART_INNER_EMPTY}`),
  heart_half: svgUrl(`${HEART_FRAME}${HEART_INNER_EMPTY}${HEART_LEFT('#d92424', '#ff9898')}`),
  heart_full: svgUrl(`${HEART_FRAME}${HEART_FULL('#d92424', '#ff9898', '#8f0d0d')}`),
  heart_absorb_half: svgUrl(`${HEART_FRAME}${HEART_INNER_EMPTY}${HEART_LEFT('#f2c028', '#fff4a0')}`),
  heart_absorb_full: svgUrl(`${HEART_FRAME}${HEART_FULL('#f2c028', '#fff4a0', '#b87c0e')}`),
  heart_poison_full: svgUrl(`${HEART_FRAME}${HEART_FULL('#5c8c26', '#b8f062', '#324e12')}`),
  heart_poison_half: svgUrl(`${HEART_FRAME}${HEART_INNER_EMPTY}${HEART_LEFT('#5c8c26', '#b8f062')}`),
  heart_wither_full: svgUrl(`${HEART_FRAME}${HEART_FULL('#262426', '#726c72', '#100e10')}`),
  heart_wither_half: svgUrl(`${HEART_FRAME}${HEART_INNER_EMPTY}${HEART_LEFT('#262426', '#726c72')}`),
  food_empty: svgUrl(`${FOOD_FRAME}<path d="M2 2h4v1h1v2H6v1H4v1H2V6H1V3h1z" fill="#3a2c20"/>`),
  food_half: svgUrl(`${FOOD_FRAME}<path d="M2 2h4v1h1v2H6v1H4v1H2V6H1V3h1z" fill="#3a2c20"/><path d="M2 2h3v4H2V5H1V3h1z" fill="#c26e28"/><rect x="2" y="3" width="1" height="1" fill="#f0a856"/>`),
  food_full: svgUrl(`${FOOD_FRAME}<path d="M2 2h4v1h1v2H6v1H4v1H2V6H1V3h1z" fill="#c26e28"/><rect x="2" y="3" width="2" height="1" fill="#f0a856"/><rect x="5" y="4" width="1" height="1" fill="#824014"/>`),
  armor_empty: svgUrl(`${ARMOR_FRAME}<path d="M1 2h2v1h3V2h2v4H7v1H5v1H4V7H2V6H1z" fill="#2d3038"/>`),
  armor_half: svgUrl(`${ARMOR_FRAME}<path d="M1 2h2v1h3V2h2v4H7v1H5v1H4V7H2V6H1z" fill="#2d3038"/><path d="M1 2h2v1h2v5H4V7H2V6H1z" fill="#cfd8e0"/><rect x="1" y="2" width="1" height="2" fill="#ffffff"/>`),
  armor_full: svgUrl(`${ARMOR_FRAME}<path d="M1 2h2v1h3V2h2v4H7v1H5v1H4V7H2V6H1z" fill="#cfd8e0"/><rect x="1" y="2" width="2" height="2" fill="#ffffff"/><rect x="6" y="4" width="2" height="2" fill="#8c94a0"/>`),
  bubble_full: svgUrl(`${BUBBLE_FRAME}<path d="M2 1h5v1h1v5H7v1H2V7H1V2h1z" fill="#4ec6ff"/><rect x="2" y="2" width="2" height="2" fill="#e6faff"/>`),
  bubble_empty: svgUrl(`${BUBBLE_FRAME}<path d="M2 1h5v1h1v5H7v1H2V7H1V2h1z" fill="rgba(20,60,100,0.35)"/>`),
};

export const EFFECT_LABELS = {
  regen: { label: 'Regen', color: '#ff70c8' },
  absorption: { label: 'Absorb', color: '#f2c836' },
  speed: { label: 'Speed', color: '#6be6ff' },
  fire_res: { label: 'Fire Res', color: '#ff9224' },
  strength: { label: 'Strength', color: '#e63946' },
  night_vision: { label: 'Night Vis', color: '#5868ff' },
  hunger: { label: 'Hunger', color: '#9c7830' },
  poison: { label: 'Poison', color: '#70b828' },
  wither: { label: 'Wither', color: '#565056' },
  levitation: { label: 'Levitate', color: '#e6d8ff' },
  haste: { label: 'Haste', color: '#ffd84a' },
  resistance: { label: 'Resist', color: '#9ea8bd' },
  jump_boost: { label: 'Jump+', color: '#58f288' },
  darkness: { label: 'Darkness', color: '#246670' },
  mining_fatigue: { label: 'Fatigue', color: '#8c9482' },
  dolphins_grace: { label: 'Dolphin', color: '#5ae0ff' },
  water_breathing: { label: 'Water Br', color: '#3898ff' },
};
