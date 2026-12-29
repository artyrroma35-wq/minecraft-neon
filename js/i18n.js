/**
 * Pure Bilingual RU / EN Localization Engine (ZERO `three` import).
 * Auto-detects browser language with live runtime switching.
 */
const DICT = {
  en: {
    play: 'Singleplayer',
    play_survival: 'Quick Play Survival',
    play_creative: 'Quick Play Creative',
    multiplayer_online: 'Multiplayer Online',
    singleplayer_worlds: 'Singleplayer Worlds',
    art_gallery: 'Art Gallery',
    multiplayer: 'Multiplayer',
    worlds: 'Select World',
    settings: 'Options',
    done: 'Done',
    skin_studio: 'Skin Studio',
    advancements: 'Advancements',
    graphics_preset: 'Graphics Preset',
    language: 'Language',
    hud_scale: 'Touch HUD Scale',
    hud_opacity: 'Touch HUD Opacity',
    touch_style: 'Touch Control Style',
    left_handed: 'Left-Handed Layout',
    export_world: 'Export .mcneon',
    import_world: 'Import .mcneon',
    hardcore: 'Hardcore (1 Life)',
    survival: 'Survival',
    creative: 'Creative',
    camera_1st: 'First Person',
    camera_3rd_back: 'Third Person (Back)',
    camera_3rd_front: 'Third Person (Front)',
    adv_unlocked: 'Advancement Made!',
    raid_wave: 'Pillager Raid — Wave {wave}/{total}',
    hero_village: 'Hero of the Village! Villager discounts active.',
    voice_on: '3D Proximity Voice: ON',
    voice_off: '3D Proximity Voice: OFF',
    share_room: 'Share Invite Link & QR',
  },
  ru: {
    play: 'Одиночная игра',
    play_survival: 'Быстрый старт: Выживание',
    play_creative: 'Быстрый старт: Творчество',
    multiplayer_online: 'Сетевая игра онлайн',
    singleplayer_worlds: 'Миры одиночной игры',
    art_gallery: 'Арт-галерея',
    multiplayer: 'Сетевая игра',
    worlds: 'Выбор мира',
    settings: 'Настройки',
    done: 'Готово',
    skin_studio: 'Студия скинов',
    advancements: 'Достижения',
    graphics_preset: 'Пресет графики',
    language: 'Язык',
    hud_scale: 'Масштаб кнопок HUD',
    hud_opacity: 'Прозрачность HUD',
    touch_style: 'Тип управления',
    left_handed: 'Режим для левшей',
    export_world: 'Экспорт .mcneon',
    import_world: 'Импорт .mcneon',
    hardcore: 'Хардкор (1 жизнь)',
    survival: 'Выживание',
    creative: 'Творчество',
    camera_1st: 'От первого лица',
    camera_3rd_back: 'От третьего лица (сзади)',
    camera_3rd_front: 'От третьего лица (спереди)',
    adv_unlocked: 'Достижение получено!',
    raid_wave: 'Рейд пилладжеров — Волна {wave}/{total}',
    hero_village: 'Герой деревни! Скидки у жителей активны.',
    voice_on: '3D-голос рядом: ВКЛ',
    voice_off: '3D-голос рядом: ВЫКЛ',
    share_room: 'Ссылка-приглашение и QR',
  },
};

let currentLang = 'en';

export function detectLanguage(pref = 'auto') {
  if (pref === 'ru' || pref === 'en') {
    currentLang = pref;
    return currentLang;
  }
  const navLang = typeof navigator !== 'undefined' ? (navigator.language || 'en').toLowerCase() : 'en';
  currentLang = navLang.startsWith('ru') ? 'ru' : 'en';
  return currentLang;
}

export function getLanguage() {
  return currentLang;
}

export function setLanguage(lang) {
  return detectLanguage(lang);
}

export function t(key, params = null) {
  const table = DICT[currentLang] || DICT.en;
  let str = table[key] ?? DICT.en[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      str = str.replaceAll(`{${k}}`, String(v));
    }
  }
  return str;
}

export function applyDomI18n(root = typeof document !== 'undefined' ? document : null) {
  if (!root) return;
  const nodes = root.querySelectorAll('[data-i18n]');
  for (const el of nodes) {
    const key = el.getAttribute('data-i18n');
    if (key) el.textContent = t(key);
  }
}
