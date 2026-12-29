<div align="center">

[English](README.md) · **Русский**

<img src="assets/logo.webp" alt="Minecraft Neon Edition 1.1.0" width="460" />

# Minecraft Neon Edition 1.1.0.1 — Пауза проекта (WebGPU 1.1.0)

> [!NOTE]
> **Статус проекта: Пауза разработки (`1.1.0.1`, 2026-12-29).** Активная разработка приостановлена на стабильном и проверенном релизе **`v1.1.0`** (WebGPU + WebGL2 fallback). Веб-версия, зеркало GitHub Pages, интерактивный Project Hub и подписанный офлайн-APK остаются в сети под лицензией MIT. Подробное прощание и хроника пути: **[`FAREWELL.md`](FAREWELL.md)**.

**Браузерный 3D воксельный движок и песочница выживания на WebGPU (с WebGL2 fallback) без сборки (`0` npm-зависимостей): Three.js 0.178 TSL, H=256 и субчанки 16³, PBR-атлас + Bloom, 48 PBR-моделей Blender, 52 достижения, 3D Voice P2P мультиплеер и dual-cache PWA.**

[![Статус: Пауза](https://img.shields.io/badge/Статус-Пауза_(1.1.0.1)-f59e0b?style=flat-square)](FAREWELL.md)
[![CI](https://github.com/artyrroma35-wq/minecraft-neon/actions/workflows/ci.yml/badge.svg)](https://github.com/artyrroma35-wq/minecraft-neon/actions/workflows/ci.yml)
[![GitHub Pages](https://github.com/artyrroma35-wq/minecraft-neon/actions/workflows/pages.yml/badge.svg)](https://artyrroma35-wq.github.io/minecraft-neon/)
[![Project Hub](https://img.shields.io/badge/Project_Hub-Интерактивный_хаб-14b8a6?style=flat-square)](https://artyrroma35-wq.github.io/minecraft-neon/docs/)
[![Release](https://img.shields.io/github/v/release/artyrroma35-wq/minecraft-neon?style=flat-square&color=00d4ff)](https://github.com/artyrroma35-wq/minecraft-neon/releases)
[![Zero Dependencies](https://img.shields.io/badge/npm_deps-0-2ea043?style=flat-square)](#быстрый-старт)
[![License: MIT](https://img.shields.io/github/license/artyrroma35-wq/minecraft-neon?style=flat-square)](LICENSE)
[![Live Demo](https://img.shields.io/badge/Live_Demo-Firebase_Hosting-ffca28?style=flat-square&logo=firebase&logoColor=000)](https://minecraft-neon-2026.web.app)
[![Android APK](https://img.shields.io/badge/Android_APK-1.1.0_(4.3_MB)-3ddc84?style=flat-square&logo=android&logoColor=000)](https://github.com/artyrroma35-wq/minecraft-neon/releases/download/v1.1.0/Minecraft-Neon-1.1.0.apk)
[![Engine](https://img.shields.io/badge/Three.js-0.178.0_WebGPU_/_WebGL2-049ef4?style=flat-square&logo=three.js&logoColor=fff)](#архитектура)

[Прощание и хроника (`1.1.0.1`)](FAREWELL.md) · [Играть онлайн](https://minecraft-neon-2026.web.app) · [Скачать Android APK](https://github.com/artyrroma35-wq/minecraft-neon/releases/download/v1.1.0/Minecraft-Neon-1.1.0.apk) · [Интерактивный Project Hub](https://artyrroma35-wq.github.io/minecraft-neon/docs/) · [Зеркало GitHub Pages](https://artyrroma35-wq.github.io/minecraft-neon/) · [Дорожная карта](ROADMAP.md) · [Скриншоты](#витрина-10) · [Архитектура](#архитектура) · [Бенчмарки](docs/BENCHMARKS.md)

<br />

<img src="assets/og-cover.jpg" alt="Minecraft Neon Edition Key Art" width="100%" />

</div>

---

## Подтверждённая статистика проекта

| Метрика | Значение |
| --- | --- |
| Рантайм и бандл | **Zero-build ESM** · `180` деплой-файлов (`4,563.9 KB`) · `0` npm-зависимостей |
| Кодовая база | `48` ES-модулей (`34,302` LOC) — **`36` pure-JS** / **`12` Three.js** (`0` циклов) |
| Текстуры и PBR | `291/1024` слотов `32×32` (`512×512`) атлас Minecraft `1.21.5+` (`albedo`, `normal`, `height`, `pbr`) + TSL height micro-shadows |
| Мир и измерения | `CHUNK_HEIGHT = 256` · `SEA_LEVEL = 96` · субчанки `16×16×16` · `Uint16Array` · `3` измерения |
| Контент | `236` блоков (без `AIR`) · `175` предметов · `21` биом · `216` рецептов · `17` чар · `52` достижения |
| Сущности и боссы | **`48` PBR-моделей `.glb` из Blender 5.2.5 LTS (`917.6 KB`)** — `44` моба (`0` заглушек) + `player` + **Warden**, **Wither** и **Ender Dragon** |
| Студийный звук (MIT) | `44` MP3-клипа (`993.0 KB`) + 3D HRTF `PannerNode` + Note Block (16 инструментов) + 6 пластинок |
| Производительность (ARM64) | `~9.1 мс/чанк` H=256 ген в Worker · `~1.19 мс/чанк` свет · `~3.54 мс` ремеш субчанка `16³` · `38 B/vert` |
| Автопроверки | `doctor` + `deps` + `stats:check` + `audit` (`95/95` тестов: `29` core · `9` MP · `48` models · `9` textures/shaders · `0` утечек) |

## Витрина 1.0

| 16 реальных чанков без LOD (Vibrant Visuals 2.0, H=256) | 12 новых PBR-мобов v1.0 (Blender 5.2.5 Vulkan Cycles + OIDN) |
| :---: | :---: |
| ![v1.0 16-Chunk Real Voxel Horizon](docs/media/v10-vibrant-16chunks.webp) | ![v1.0 12 New Blender Cycles PBR Mobs](docs/media/v10-12mobs-cycles-ultra.webp) |
| **Камера F5 от 3-го лица (`player.glb`)** | **Tricky Trials, Медный век и Redstone+** |
| ![v1.0 F5 Third-Person Camera](docs/media/v10-f5-thirdperson.webp) | ![v0.5 Tricky Trials & Copper Age Showcase](docs/media/v05-tricky-trials.webp) |
| **Оверворлд — Blender PBR GLB мобы** | **Незер, Океан и Warden GLB** |
| ![Overworld Blender GLB Mobs](docs/media/mobs-overworld-30.webp) | ![Nether, Ocean & Warden Blender GLB](docs/media/mobs-nether-bosses-30.webp) |

## Архитектура

Вся симуляция воксельного мира вынесена в чистые JS-модули без импортов `three`, благодаря чему тесты, бенчмарки и Web Workers работают без DOM и GPU. Полный интерактивный граф всех 48 модулей доступен в **[Project Hub](https://artyrroma35-wq.github.io/minecraft-neon/docs/)** и в [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

![Пайплайн движка Minecraft Neon](docs/assets/engine-pipeline.svg)

## Дорожная карта (цель: 99% копия Minecraft)

![Матрица паритета](docs/assets/parity-matrix.svg)

Подробная матрица из 12 подсистем и планы на `0.3.0 / 0.4.0 / 0.5.0 / 1.0.0`: [`ROADMAP.md`](ROADMAP.md).

## Главное в 1.1.0 — Полный перевод на WebGPU + WebGL2 fallback и фикс запуска APK

- **Полный перевод рендерера на `THREE.WebGPURenderer` (`three@0.178.0`) + TSL (`three/tsl`):** все 4 кастомных GLSL-шейдера переписаны на единые TSL Node-материалы — компилируются нативно в **WGSL на WebGPU** (Vulkan/Metal/D3D12) и автоматически откатываются на **WebGL2 (GLSL 3.00)** при отсутствии WebGPU или через `?renderer=webgl2` / Настройки (`Рендерер: Auto | WebGL2`):
  - `js/mesher.js` (PBR, overlay травы, `Discard()`, ветер, волны, RGB-свет, факел в руке, каустика, Fresnel/Beer-Lambert/пена воды, лава, туман, ACES);
  - `js/sky.js` (градиент неба, ореол солнца, Северное сияние, молнии, окно Снеллиуса под водой, ACES);
  - `js/distant-horizons.js` (TSL LOD-горизонт);
  - `js/postfx.js` (`THREE.PostProcessing` + `BloomNode` с порогом `0.86` в линейном пространстве, виньетка, подводный тинт, тьма, низкое HP, подзорная труба).
- **Исправлен критический краш запуска `1.0.3` (`js/textures.js:2417`):** заменены ошибочные вызовы `px(...)` в `FLINT_AND_STEEL` на `set(...)`, из-за которых падал `createTextureAtlas()` и не привязывались клики кнопок. Добавлен регрессионный тест #8 в `tests/textures.test.mjs`.
- **Честно о компромиссе:** старые GLSL-проходы с `scene.overrideMaterial` (каскадные тени и 12-tap God Rays/SSAO) заменены на height-map микротени + гладкий AO + нативный TSL `BloomNode`, чтобы единый шейдерный граф стабильно работал и на WGSL WebGPU, и на WebGL2 fallback.

## Главное в 1.0.3 — 10 исправлений по живой записи геймплея

- **Сброс достижений при входе в портал (`js/main.js`):** убран ошибочный вызов `this.advancements?.importState([])` внутри `switchDimension()` (из-за него `Ледяное испытание` повторно вылетало в Незере); добавлена очередь и дедупликация уведомлений (`js/ui.js`).
- **Незер и Крепость (`js/world.js`, `js/structures.js`):** убраны случайные чёрные столбы `1×1` из базальта от пола до потолка вне `Basalt Deltas` (и магмовые полосы на столбах); деревянный `OAK_FENCE` в Крепости Незера заменён на зубчатые парапеты `NETHER_BRICKS`, добавлен второй спавн ифрита (`blaze`) у спавнера.
- **Пересвеченный песок и чёрные трещины (`js/textures.js`, `js/postfx.js`, `js/main.js`):** порог Bloom поднят (`0.78 -> 0.94`), сила уменьшена (`0.34 -> 0.22`), палитра песка и песчаника откалибрована против засвета; трещины ломания перерисованы в тонкие радиальные линии; контур выделения блока сдвинут до `1.0085` без разрывов.
- **Огниво и рука от 1-го лица (`js/textures.js`, `js/main.js`):** иконка `FLINT_AND_STEEL` перерисована (кремень + изогнутая сталь + искра); рука приподнята (`y: -0.29`) и осветлена (`handAmbient: 1.32`).
- **Ландшафтные модалки, тост и RU/EN (`css/style.css`, `js/i18n.js`, `index.html`, `js/postfx.js`):** `#adv-toast` перенесён по центру под верхние кнопки (больше не перекрывает `ADV/CAM/MAP/INV/CMD/II`); добавлен `@media (max-height: 520px)` для `Game Menu`, `Settings`, `Chest`, `Inventory`, `Map`; `Ultra Iris` переименован в `Ultra`; переведены 20+ оставшихся подписей на русский.
- **Обновлён автономный Android APK (`Minecraft-Neon-1.0.3.apk`).** [Скачать APK](https://github.com/artyrroma35-wq/minecraft-neon/releases/download/v1.0.3/Minecraft-Neon-1.0.3.apk) · [SHA-256](https://github.com/artyrroma35-wq/minecraft-neon/releases/download/v1.0.3/Minecraft-Neon-1.0.3.apk.sha256).

## Главное в 1.0.2 — Чистка хвостов после аудита

- **Убран мёртвый `this.drops?.cubeMatCache` (`js/main.js`, `js/textures.js`):** из `createTextureAtlas()` проброшен `markCubeMaterialsDirty()`, и `webglcontextrestored` теперь реально обновляет материалы кубов блоков из `textures.js`.
- **Убрана повторная отправка `passHash` при миграции хоста (`js/net.js`):** удалено хранение `_lastJoinPassHash`; `migrated: true` больше не шлёт `passHash` в открытый relay (хост принимает уже известных участников из `roster`).
- **Обновлена подпись в галерее (`index.html`):** убран хвост `0.5.2 pre-release` -> `1.0.2 — Vibrant Visuals 2.0 & Living World Key Art`.
- **Строгие правила Firebase RTDB ВКЛЮЧЕНЫ В ПРОДЕ (`firebase.json` -> `database.rules.strict-auth.json`):** Anonymous Auth включён на `minecraft-neon-2026`, строгие правила с привязкой к `auth.uid` задеплоены и подтверждены **14/14 PASS** на живой RTDB (`HTTP 401` на неавторизованное чтение, спуфинг `from`, чтение чужого `relay`, перезапись/удаление чужого `meta` и чужой `state`; `HTTP 200` на легитимные операции и teardown хоста).
- **Автономный Android APK (`Minecraft-Neon-1.0.2.apk`, `4.0 MB`, подпись v2+v3):** нативная оболочка `com.minecraftneon.app` (`minSdk 26` / `targetSdk 35`) с офлайн-вендорингом `three@0.170.0`, `GLTFLoader` и `simplex-noise@4.0.3` через `shouldInterceptRequest` (`https://localhost/`), адаптивными иконками, сплэш-экраном (`359 мс` холодный старт на vivo I2508 / Android 17), полноэкранным режимом, сохранением `IndexedDB` между обновлениями, экспортом `.mcneon`/PNG в `Download/MinecraftNeon/`, выбором файлов, виброоткликом, share sheet, предиктивным Back, запросом микрофона для 3D-голоса и рабочими ярлыками Survival/Creative. [Скачать APK](https://github.com/artyrroma35-wq/minecraft-neon/releases/download/v1.0.2/Minecraft-Neon-1.0.2.apk) · [SHA-256](https://github.com/artyrroma35-wq/minecraft-neon/releases/download/v1.0.2/Minecraft-Neon-1.0.2.apk.sha256).

## Главное в 1.0.1 — Критический фикс миграции, ачивок и Trial Spawner

- **Критический баг миграции сохранений (`js/storage.js`):** `migrateWorldSave()` теперь мигрирует реальный формат `0.5.2` (`player.pos.y`, `spawnPoint.y`, `worldData.dimensions.overworld`, плоский legacy v3 `worldData`, `worldData.current` и `trialSpawners`), сохраняет `backup_<id>_v05` **до** перезаписи мира (`await`) и автоматически восстанавливает миры, ошибочно получившие `schemaVersion=2` в `1.0.0` (по флагу `migrationApplied: true` + наличию бэкапа).
- **Персистентность достижений и реальные триггеры (`js/main.js`, `js/ui.js`):** подключены `exportState()` / `importState()` в сохранение/загрузку мира (и сброс при смене мира), добавлены **`49` прямых игровых триггеров** (`51/52` с авто-открытием `adv_root`/`husb_root`; `husb_crafter` честно ждёт UI слотов Крафтера).
- **Сохранение перезарядки Trial Spawner (`js/trails-trials.js`, `js/main.js`, `js/storage.js`):** добавлены `exportState()` / `importState()`, сохранение кулдауна между перезагрузками мира и сдвиг координат `+38` при миграции.
- **Фикс импорта `.mcneon` с `seed=0` и порядок очистки strict-auth (`js/storage.js`, `js/net.js`):** разрешён числовой `seed=0` (отклоняются `null`/`undefined`/`NaN`/`''`); в `leave()` хост удаляет дочерние узлы комнаты до удаления `meta` (совместимо с `database.rules.strict-auth.json`).

## Главное в 1.0 — Флагманский релиз

- **Движок 2.0 (`CHUNK_HEIGHT = 256`, `16` реальных чанков без LOD, `Uint16`, субчанки `16³`, PBR-атлас `32×32`):** высота мира увеличена вдвое (`SEA_LEVEL = 96`), блоки переведены на `Uint16Array` (`236` блоков, `175` предметов, `216` рецептов, `21` биом включая **Mangrove Swamp** и **Ice Spikes**), дальность прорисовки по умолчанию **`16` чанков по круговому радиусу без Distant Horizons LOD** (слайдер `4–20`, `4+4` воркера с zero-copy transfer и паритетом `simplex-noise@4.0.3`, однопроходный гейт мешинга, покадровая загрузка буферов в GPU, `O(1)` отсечение теней, `matrixAutoUpdate = false`), инкрементальный ремеш субчанков `16³` (`3.54 мс`), авто-миграция сейвов `v0.5.x -> v1.0` (`Y + 38` с бэкапом) и экспорт/импорт миров в `.mcneon` (gzip).
- **Vibrant Visuals 2.0 (`v1.0 WebGL2, исторически` — `js/postfx.js`, `js/mesher.js`, `js/sky.js`):** 2-каскадные тени (CSM), WebGL2 Depth SSAO, Kawase Emissive Bloom, God Rays и 4-step POM — в `1.1.0` перенесены на единый WebGPU/TSL пайплайн (height micro-shadows + `BloomNode`; отражения/пена воды, **Северное сияние**, 3D-молнии, камера **F5** `player.glb`, `F2` и Adaptive DPR активны).
- **48 PBR `.glb`-моделей Blender 5.2.5 LTS и Живой мир 1.21.5+:** добавлены `12` новых моделей, проверенных в живом Vulkan Cycles + OIDN 2.5.1 + 2× CAS и RIFE 60 FPS (`witch`, `ravager`, `strider`, `hoglin`, `cat`, `cave_spider`, `turtle`, `pufferfish`, `wandering_trader`, `llama`, `phantom`, `allay` -> `48/48 PASS`, `0` заглушек), 6 профессий жителей, 5-волновые Рейды, рыбалка, таблички со светящимися чернилами, рамки, стойки для брони, проигрыватель (6 пластинок), музыкальные блоки (16 инструментов), Conduit, Respawn Anchor, Redstone Crafter, шахты, иглу, хижины ведьм, аметистовые жеоды, **52 достижения** и Creative **WorldEdit** (`//pos1..//undo`).
- **Mobile UX 2.0, RU/EN, Skin Studio и Мультиплеер 2.0:** безопасная зона мобильного HUD без перекрытия чата и джойстика, настройка масштаба/прозрачности/левши, локализация RU/EN (`js/i18n.js`), `Skin Studio`, протокол `v2`, **авто-миграция хоста**, опциональный **WebRTC 3D Proximity Voice Chat** (`PannerNode`), вход по `?join=CODE` + QR-код, Firebase Anonymous Auth с безопасным откатом (`database.rules.strict-auth.json`) и изолированный CI-деплой GitHub Pages (`.github/workflows/pages.yml`).

## Быстрый старт

Требуется **Node.js `>= 20.0.0`**, установка пакетов (`npm install`) не нужна.

```bash
npm run mc -- status  # Сводка по проекту, Git, модулям и весу деплоя
npm run dev           # Локальный сервер: игра (/) и Project Hub (/docs/)
npm run verify        # Полная проверка: doctor + deps + stats:check + audit
npm test              # Тесты core (29), multiplayer (9), models (48) и textures (9) (95 всего)
npm run deps          # Граф зависимостей ESM, циклы и граница 36/12
npm run stats         # Пересчёт docs/project-stats.json из исходников
npm run bench:md      # Бенчмарк CHUNK_HEIGHT=256 в формате Markdown
npm run audit:live    # Проверка Firebase Hosting, GitHub Pages и /docs/
npm run manifest      # SHA-256 манифест всех деплой-файлов
```

## Навигация по документации

| Файл / ссылка | Описание |
| --- | --- |
| [`FAREWELL.md`](FAREWELL.md) | Прощальное письмо `1.1.0.1`, полная хроника `Alpha 0.0.1 -> 1.1.0` и финальный срез проекта |
| [Интерактивный Project Hub](https://artyrroma35-wq.github.io/minecraft-neon/docs/) | Обозреватель 48 модулей, матрица паритета, бенчмарки, галерея и команды |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Архитектура движка (WebGPU/WebGL2), 48 модулей, Workers, PWA и IndexedDB |
| [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) | Настройка IDE (`jsconfig.json`, `types/`), рецепты добавления блоков, биомов и мобов |
| [`docs/COMMANDS.md`](docs/COMMANDS.md) | Управление, слэш-команды, `/locate`, `/summon` и QA-хуки `window.__MC_GAME__` |
| [`docs/BENCHMARKS.md`](docs/BENCHMARKS.md) | Воспроизводимые замеры `CHUNK_HEIGHT = 128` и разбор оптимизаций |
| [`docs/DEPLOY.md`](docs/DEPLOY.md) | Локальный сервер, Firebase Hosting/RTDB, GitHub Pages, GitHub Actions CI |
| [`ROADMAP.md`](ROADMAP.md) | Матрица паритета (12 подсистем) и вехи `0.3.0 / 0.4.0 / 0.5.0 / 1.0.0` |
| [`CHANGELOG.md`](CHANGELOG.md) | История версий от `Alpha 0.0.1` до `1.1.0.1` (пауза проекта) |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Правила контрибьюта и чеклист перед PR |
| [`.github/SUPPORT.md`](.github/SUPPORT.md) | Решение проблем с WebGL2, кэшем PWA, звуком и мультиплеером |
| [`SECURITY.md`](SECURITY.md) | Политика безопасности и проверка секретов |
| [`CITATION.cff`](CITATION.cff) | Метаданные для цитирования (CFF 1.2.0) |
| [`LICENSE`](LICENSE) | Лицензия MIT |

## Благодарности и лицензии

- **Рендеринг:** [Three.js](https://threejs.org/) `0.170.0` (MIT) через нативный ES `importmap`.
- **Шум:** [simplex-noise](https://www.npmjs.com/package/simplex-noise) `4.0.3` (MIT).
- **Аудио:** `44` MP3-клипа под лицензией MIT (`993.0 KB`) в `assets/audio/` — подробнее в [`assets/audio/LICENSE-MIT.txt`](assets/audio/LICENSE-MIT.txt).
