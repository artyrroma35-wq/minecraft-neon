/**
 * Pure 52-Advancement Progression Tree (5 tabs: Story, Nether, The End, Adventure, Husbandry).
 * ZERO `three` dependency — deterministic, serializable, XP-rewarded.
 */
export const ADVANCEMENT_TABS = Object.freeze([
  { id: 'story', title: 'Minecraft', titleRu: 'История', icon: 'grass' },
  { id: 'nether', title: 'Nether', titleRu: 'Незер', icon: 'netherrack' },
  { id: 'end', title: 'The End', titleRu: 'Энд', icon: 'end_stone' },
  { id: 'adventure', title: 'Adventure', titleRu: 'Приключения', icon: 'map' },
  { id: 'husbandry', title: 'Husbandry', titleRu: 'Хозяйство', icon: 'wheat' },
]);

export const ADVANCEMENTS = Object.freeze([
  // --- STORY (13) ---
  { id: 'story_root', tab: 'story', parent: null, xp: 5, title: 'Minecraft', titleRu: 'Minecraft', desc: 'The heart and story of the game', descRu: 'Сердце и начало приключения' },
  { id: 'story_mine_stone', tab: 'story', parent: 'story_root', xp: 5, title: 'Stone Age', titleRu: 'Каменный век', desc: 'Mine stone with your new pickaxe', descRu: 'Добудьте камень киркой' },
  { id: 'story_upgrade_tools', tab: 'story', parent: 'story_mine_stone', xp: 8, title: 'Getting an Upgrade', titleRu: 'Обновление!', desc: 'Construct a better pickaxe', descRu: 'Создайте каменную кирку' },
  { id: 'story_smelt_iron', tab: 'story', parent: 'story_upgrade_tools', xp: 10, title: 'Acquire Hardware', titleRu: 'Куй железо', desc: 'Smelt an iron ingot', descRu: 'Выплавьте железный слиток' },
  { id: 'story_obtain_armor', tab: 'story', parent: 'story_smelt_iron', xp: 10, title: 'Suit Up', titleRu: 'Экипировка', desc: 'Protect yourself with iron armor', descRu: 'Наденьте железную броню' },
  { id: 'story_lava_bucket', tab: 'story', parent: 'story_smelt_iron', xp: 10, title: 'Hot Stuff', titleRu: 'Горячая штучка', desc: 'Fill a bucket with lava', descRu: 'Наберите лаву в ведро' },
  { id: 'story_iron_tools', tab: 'story', parent: 'story_smelt_iron', xp: 12, title: "Isn't It Iron Pick", titleRu: 'Не железная ли кирка?', desc: 'Upgrade your pickaxe to iron', descRu: 'Создайте железную кирку' },
  { id: 'story_form_obsidian', tab: 'story', parent: 'story_lava_bucket', xp: 15, title: 'Ice Bucket Challenge', titleRu: 'Ледяное испытание', desc: 'Obtain a block of obsidian', descRu: 'Добудьте блок обсидиана' },
  { id: 'story_mine_diamond', tab: 'story', parent: 'story_iron_tools', xp: 20, title: 'Diamonds!', titleRu: 'Алмазы!', desc: 'Acquire diamonds', descRu: 'Найдите алмазы' },
  { id: 'story_enter_nether', tab: 'story', parent: 'story_form_obsidian', xp: 20, title: 'We Need to Go Deeper', titleRu: 'Огненные недра', desc: 'Build, light and enter a Nether Portal', descRu: 'Войдите в портал Незера' },
  { id: 'story_enchant_item', tab: 'story', parent: 'story_mine_diamond', xp: 20, title: 'Enchanter', titleRu: 'Чародей', desc: 'Enchant an item at an Enchanting Table', descRu: 'Зачаруйте предмет на столе зачарований' },
  { id: 'story_follow_ender_eye', tab: 'story', parent: 'story_enter_nether', xp: 25, title: 'Eye Spy', titleRu: 'Недремлющее око', desc: 'Follow an Eye of Ender to a Stronghold', descRu: 'Найдите крепость по Оку Эндера' },
  { id: 'story_enter_end', tab: 'story', parent: 'story_follow_ender_eye', xp: 30, title: 'The End?', titleRu: 'Конец?', desc: 'Enter the End Portal', descRu: 'Войдите в портал Энда' },

  // --- NETHER (10) ---
  { id: 'nether_root', tab: 'nether', parent: null, xp: 10, title: 'Nether', titleRu: 'Незер', desc: 'Bring summer clothes', descRu: 'Захватите огнестойкость' },
  { id: 'nether_return_to_sender', tab: 'nether', parent: 'nether_root', xp: 35, title: 'Return to Sender', titleRu: 'Вернуть отправителю', desc: 'Destroy a Ghast with a fireball', descRu: 'Убейте гаста его же огненным шаром' },
  { id: 'nether_find_fortress', tab: 'nether', parent: 'nether_root', xp: 15, title: 'A Terrible Fortress', titleRu: 'Чертоги ужаса', desc: 'Break your way into a Nether Fortress', descRu: 'Найдите крепость Незера' },
  { id: 'nether_obtain_blaze_rod', tab: 'nether', parent: 'nether_find_fortress', xp: 20, title: 'Into Fire', titleRu: 'В пекло!', desc: 'Relieve a Blaze of its rod', descRu: 'Добудьте стержень ифрита' },
  { id: 'nether_find_bastion', tab: 'nether', parent: 'nether_root', xp: 20, title: 'Those Were the Days', titleRu: 'Былые времена', desc: 'Enter a Bastion Remnant', descRu: 'Найдите руины бастиона' },
  { id: 'nether_distract_piglin', tab: 'nether', parent: 'nether_root', xp: 15, title: 'Oh Shiny', titleRu: 'Какая прелесть!', desc: 'Barter with a Piglin using gold', descRu: 'Обменяйте золотой слиток с пиглином' },
  { id: 'nether_ride_strider', tab: 'nether', parent: 'nether_root', xp: 20, title: 'This Boat Has Legs', titleRu: 'Ногастая лодка', desc: 'Ride a Strider with a Warped Fungus on a Stick', descRu: 'Прокатитесь на лавомерке по лаве' },
  { id: 'nether_charge_anchor', tab: 'nether', parent: 'nether_find_bastion', xp: 20, title: 'Not Quite "Nine" Lives', titleRu: 'Не совсем девять жизней', desc: 'Charge a Respawn Anchor to the maximum', descRu: 'Полностью зарядите якорь возрождения' },
  { id: 'nether_netherite_armor', tab: 'nether', parent: 'nether_find_bastion', xp: 50, title: 'Cover Me in Debris', titleRu: 'Прикрой меня обломками', desc: 'Upgrade gear to Netherite', descRu: 'Улучшите снаряжение до незерита' },
  { id: 'nether_summon_wither', tab: 'nether', parent: 'nether_find_fortress', xp: 50, title: 'Withering Heights', titleRu: 'Иссушающие высоты', desc: 'Summon the Wither', descRu: 'Призовите Иссушителя' },

  // --- THE END (7) ---
  { id: 'end_root', tab: 'end', parent: null, xp: 15, title: 'The End', titleRu: 'Энд', desc: 'Or the beginning?', descRu: 'Или только начало?' },
  { id: 'end_kill_dragon', tab: 'end', parent: 'end_root', xp: 100, title: 'Free the End', titleRu: 'Освободите Энд', desc: 'Defeat the Ender Dragon', descRu: 'Победите Дракона Энда' },
  { id: 'end_dragon_egg', tab: 'end', parent: 'end_kill_dragon', xp: 30, title: 'The Next Generation', titleRu: 'Новое поколение', desc: 'Hold the Dragon Egg', descRu: 'Подберите яйцо дракона' },
  { id: 'end_find_city', tab: 'end', parent: 'end_kill_dragon', xp: 25, title: 'The City at the End of the Game', titleRu: 'Город в конце игры', desc: 'Discover an Outer End City', descRu: 'Найдите город Энда' },
  { id: 'end_elytra', tab: 'end', parent: 'end_find_city', xp: 40, title: "Sky's the Limit", titleRu: 'Небо — не предел', desc: 'Find and glide with Elytra', descRu: 'Найдите элитры и пролетите на них' },
  { id: 'end_shulker_box', tab: 'end', parent: 'end_find_city', xp: 25, title: 'Great View From Up Here', titleRu: 'Отличный вид сверху', desc: 'Craft a Shulker Box', descRu: 'Создайте шалкеровый ящик' },
  { id: 'end_beacon', tab: 'end', parent: 'end_kill_dragon', xp: 50, title: 'Beaconator', titleRu: 'Маяковский', desc: 'Power a full Beacon pyramid', descRu: 'Активируйте пирамиду маяка' },

  // --- ADVENTURE (12) ---
  { id: 'adv_root', tab: 'adventure', parent: null, xp: 5, title: 'Adventure', titleRu: 'Приключения', desc: 'Adventure, exploration and combat', descRu: 'Исследования, торговля и сражения' },
  { id: 'adv_kill_mob', tab: 'adventure', parent: 'adv_root', xp: 10, title: 'Monster Hunter', titleRu: 'Охотник на монстров', desc: 'Defeat any hostile monster', descRu: 'Победите враждебного моба' },
  { id: 'adv_trade', tab: 'adventure', parent: 'adv_root', xp: 12, title: 'What a Deal!', titleRu: 'Удачная сделка!', desc: 'Successfully trade with a Villager', descRu: 'Совершите сделку с жителем' },
  { id: 'adv_hero_village', tab: 'adventure', parent: 'adv_trade', xp: 60, title: 'Hero of the Village', titleRu: 'Герой деревни', desc: 'Successfully defend a village from a Raid', descRu: 'Отразите все волны рейда пилладжеров' },
  { id: 'adv_sleep', tab: 'adventure', parent: 'adv_root', xp: 5, title: 'Sweet Dreams', titleRu: 'Сладких снов', desc: 'Sleep in a bed to reset spawn', descRu: 'Поспите в кровати' },
  { id: 'adv_spyglass', tab: 'adventure', parent: 'adv_root', xp: 10, title: 'Is It a Bird?', titleRu: 'Это птица?', desc: 'Look through a Spyglass', descRu: 'Посмотрите в подзорную трубу' },
  { id: 'adv_deep_dark', tab: 'adventure', parent: 'adv_kill_mob', xp: 35, title: 'It Spreads', titleRu: 'Оно ползёт', desc: 'Explore the Deep Dark & face the Warden', descRu: 'Спуститесь в Deep Dark' },
  { id: 'adv_trial_chamber', tab: 'adventure', parent: 'adv_kill_mob', xp: 25, title: 'Minecraft: Trial(s) Edition', titleRu: 'Испытание пройдено', desc: 'Complete a Trial Spawner challenge', descRu: 'Пройдите волну Trial Spawner' },
  { id: 'adv_vault', tab: 'adventure', parent: 'adv_trial_chamber', xp: 25, title: 'Under Lock and Key', titleRu: 'Под замком', desc: 'Unlock a Vault using a Trial Key', descRu: 'Откройте хранилище ключом испытаний' },
  { id: 'adv_wind_charge', tab: 'adventure', parent: 'adv_trial_chamber', xp: 20, title: 'Who Needs Rockets?', titleRu: 'Кому нужны ракеты?', desc: 'Launch yourself using a Wind Charge', descRu: 'Подпрыгните зарядом ветра' },
  { id: 'adv_mace', tab: 'adventure', parent: 'adv_vault', xp: 45, title: 'Over-Overkill', titleRu: 'Сверх-удар', desc: 'Deal a massive smash attack with the Mace', descRu: 'Нанесите сокрушительный удар булавой' },
  { id: 'adv_conduit', tab: 'adventure', parent: 'adv_root', xp: 30, title: 'Heart of the Ocean', titleRu: 'Сердце океана', desc: 'Activate a Conduit underwater', descRu: 'Активируйте морской проводник под водой' },

  // --- HUSBANDRY (10) ---
  { id: 'husb_root', tab: 'husbandry', parent: null, xp: 5, title: 'Husbandry', titleRu: 'Хозяйство', desc: 'The world is full of friends and food', descRu: 'Мир полон друзей и еды' },
  { id: 'husb_breed', tab: 'husbandry', parent: 'husb_root', xp: 12, title: 'The Parrots and the Bats', titleRu: 'Птички и пчёлки', desc: 'Breed two animals together', descRu: 'Разведите двух животных' },
  { id: 'husb_tame', tab: 'husbandry', parent: 'husb_root', xp: 15, title: 'Best Friends Forever', titleRu: 'Лучшие друзья навсегда', desc: 'Tame a Wolf, Cat or Horse', descRu: 'Приручите волка, кота или лошадь' },
  { id: 'husb_fish', tab: 'husbandry', parent: 'husb_root', xp: 10, title: 'Fishy Business', titleRu: 'Рыбное дело', desc: 'Catch a fish with a Fishing Rod', descRu: 'Поймайте рыбу удочкой' },
  { id: 'husb_shear', tab: 'husbandry', parent: 'husb_root', xp: 8, title: 'Shear Brilliance', titleRu: 'Стрижка на отлично', desc: 'Shear a sheep with Shears', descRu: 'Постригите овцу ножницами' },
  { id: 'husb_milk', tab: 'husbandry', parent: 'husb_root', xp: 8, title: 'Fresh Milk', titleRu: 'Парное молоко', desc: 'Milk a cow with an empty bucket', descRu: 'Подоите корову ведром' },
  { id: 'husb_crafter', tab: 'husbandry', parent: 'husb_root', xp: 15, title: 'Crafters Crafting Crafters', titleRu: 'Крафтер крафтит крафтер', desc: 'Automate crafting with a Redstone Crafter', descRu: 'Сделайте автокрафт в Крафтере' },
  { id: 'husb_wax', tab: 'husbandry', parent: 'husb_root', xp: 10, title: 'Wax On, Wax Off', titleRu: 'Воск нанёс — воск снял', desc: 'Wax and scrape a Copper block', descRu: 'Покройте медь воском или соскоблите её' },
  { id: 'husb_jukebox', tab: 'husbandry', parent: 'husb_root', xp: 12, title: 'Sound of Music', titleRu: 'Звуки музыки', desc: 'Play a Music Disc in a Jukebox', descRu: 'Включите пластинку в проигрывателе' },
  { id: 'husb_allay', tab: 'husbandry', parent: 'husb_jukebox', xp: 20, title: 'You Got a Friend in Me', titleRu: 'Верный помощник', desc: 'Give an item to an Allay', descRu: 'Поручите сбор предмета Эллею' },
]);

const ADV_MAP = new Map(ADVANCEMENTS.map((a) => [a.id, a]));

export class AdvancementTracker {
  constructor(onUnlock = null) {
    this.unlocked = new Map(); // id -> timestamp
    this.onUnlock = onUnlock;
  }

  has(id) {
    return this.unlocked.has(id);
  }

  trigger(id) {
    const def = ADV_MAP.get(id);
    if (!def || this.unlocked.has(id)) return null;
    // Automatically unlock tab root when any child advancement on that tab is reached
    if (def.parent !== null) {
      const rootDef = ADVANCEMENTS.find((a) => a.tab === def.tab && a.parent === null);
      if (rootDef && !this.unlocked.has(rootDef.id)) {
        this.unlocked.set(rootDef.id, Date.now());
      }
    }
    const ts = Date.now();
    this.unlocked.set(id, ts);
    if (this.onUnlock) this.onUnlock(def);
    return def;
  }

  getProgress() {
    return {
      unlocked: this.unlocked.size,
      total: ADVANCEMENTS.length,
      pct: Math.round((this.unlocked.size / ADVANCEMENTS.length) * 100),
    };
  }

  exportState() {
    return Array.from(this.unlocked.entries());
  }

  importState(entries) {
    this.unlocked.clear();
    if (!Array.isArray(entries)) return;
    for (const [id, ts] of entries) {
      if (ADV_MAP.has(id)) this.unlocked.set(id, ts || Date.now());
    }
  }
}
