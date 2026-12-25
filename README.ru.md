<div align="center">

[English](README.md) · **Русский**

<img src="assets/logo.webp" alt="Minecraft Neon Edition 0.3.5 pre-release" width="460" />

# Minecraft Neon Edition 0.3.5 pre-release — Живой мир и EGM Hardening

**Браузерный 3D воксельный движок и песочница выживания на WebGL2 без сборки (`0` npm-зависимостей): Three.js, greedy-мешинг в Web Worker, 3 измерения, P2P мультиплеер и dual-cache PWA.**

[![CI](https://github.com/artyrroma35-wq/minecraft-neon/actions/workflows/ci.yml/badge.svg)](https://github.com/artyrroma35-wq/minecraft-neon/actions/workflows/ci.yml)
[![GitHub Pages](https://github.com/artyrroma35-wq/minecraft-neon/actions/workflows/pages/pages-build-deployment/badge.svg)](https://artyrroma35-wq.github.io/minecraft-neon/)
[![Project Hub](https://img.shields.io/badge/Project_Hub-Интерактивный_хаб-14b8a6?style=flat-square)](https://artyrroma35-wq.github.io/minecraft-neon/docs/)
[![Pre-Release](https://img.shields.io/github/v/release/artyrroma35-wq/minecraft-neon?include_prereleases&style=flat-square&color=00d4ff)](https://github.com/artyrroma35-wq/minecraft-neon/releases)
[![Zero Dependencies](https://img.shields.io/badge/npm_deps-0-2ea043?style=flat-square)](#быстрый-старт)
[![License: MIT](https://img.shields.io/github/license/artyrroma35-wq/minecraft-neon?style=flat-square)](LICENSE)
[![Live Demo](https://img.shields.io/badge/Live_Demo-Firebase_Hosting-ffca28?style=flat-square&logo=firebase&logoColor=000)](https://minecraft-neon-2026.web.app)
[![Engine](https://img.shields.io/badge/Three.js-0.170.0_WebGL2-049ef4?style=flat-square&logo=three.js&logoColor=fff)](#архитектура)

[Играть онлайн](https://minecraft-neon-2026.web.app) · [Интерактивный Project Hub](https://artyrroma35-wq.github.io/minecraft-neon/docs/) · [Зеркало GitHub Pages](https://artyrroma35-wq.github.io/minecraft-neon/) · [Дорожная карта](ROADMAP.md) · [Скриншоты](#витрина-03-pre-release--beta-025) · [Архитектура](#архитектура) · [Бенчмарки](docs/BENCHMARKS.md)

<br />

<img src="assets/og-cover.jpg" alt="Minecraft Neon Edition Key Art" width="100%" />

</div>

---

## Подтверждённая статистика проекта

| Метрика | Значение |
| --- | --- |
| Рантайм и бандл | **Zero-build ESM** · `132` деплой-файла (`3,456.9 KB`) · `0` npm-зависимостей |
| Кодовая база | `38` ES-модулей (`26,353` LOC) — **`27` pure-JS** / **`11` Three.js** (`0` циклов) |
| Мир и измерения | `CHUNK_HEIGHT = 128` · `SEA_LEVEL = 58` · `3` измерения (`overworld`, `nether`, `end`) |
| Контент | `175` блоков (без `AIR`) · `128` предметов · `19` биомов · `163` рецепта · `17` чар |
| Сущности и боссы | `15` `.glb` моделей (`226.9 KB`) + `12` процедурных мобов + **Warden**, **Wither** и **Ender Dragon** |
| Студийный звук (MIT) | `44` MP3-клипа (`993.0 KB`) + 14-лучевая реверберация помещений |
| Производительность (ARM64) | `~4.17 мс/чанк` ген · `~0.78 мс/чанк` свет · `~10.26 мс/чанк` greedy-меш · `38 B/vert` |
| Автопроверки | `doctor` + `deps` + `stats:check` + `audit` (`38/38` JS · `22/22` core · `8/8` MP · `15/15` models · `0` утечек) |

## Витрина 0.3.5 pre-release / Beta 0.2.5

| Древний город и Warden | Биомы Оверворлда (Cherry Grove и Badlands) |
| :---: | :---: |
| ![Ancient City and Warden](docs/media/ancient-city-warden.webp) | ![Cherry Grove and Badlands](docs/media/overworld-biomes.webp) |
| **Океанский мир и трезубец** | **5 биомов Незера и Пиглины** |
| ![Ocean World and Trident](docs/media/ocean-world.webp) | ![Nether Biomes and Piglins](docs/media/nether-biomes.webp) |
| **Wither и пирамида Маяка** | **Энд и Эндер-дракон** |
| ![Wither Boss and Beacon](docs/media/wither-beacon.webp) | ![Ender Dragon Boss Fight](docs/media/end-dragon.webp) |

## Архитектура

Вся симуляция воксельного мира вынесена в чистые JS-модули без импортов `three`, благодаря чему тесты, бенчмарки и Web Workers работают без DOM и GPU. Полный интерактивный граф всех 38 модулей доступен в **[Project Hub](https://artyrroma35-wq.github.io/minecraft-neon/docs/)** и в [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

![Пайплайн движка Minecraft Neon](docs/assets/engine-pipeline.svg)

## Дорожная карта (цель: 99% копия Minecraft)

![Матрица паритета](docs/assets/parity-matrix.svg)

Подробная матрица из 12 подсистем и планы на `0.3.0 / 0.4.0 / 0.5.0 / 1.0.0`: [`ROADMAP.md`](ROADMAP.md).

## Главное в 0.3.5 pre-release — Живой мир и EGM Hardening

- **Глубокие пещеры и Deep Dark (`js/living-world.js`, `js/noise.js`, `js/world.js`, `js/boss.js`):** высота мира `128` блоков (`SEA_LEVEL = 58`), слой `Deepslate` (`y <= 23`) и глубинные руды, **Lush Caves**, **Dripstone Caves** (`2.0x` урон от падения) и **Deep Dark** (Sculk, сенсоры, шрикеры, **Древний город**, **Warden** `500 HP`, эффект Darkness и Sonic Boom).
- **Настоящий подводный мир:** waterlogged `Kelp`, `Seagrass`, коралловые рифы (`WATERLOGGED_LUT`), **Затонувшие корабли** с картами кладов, **Ocean Monument** со Стражами, утопленники, кальмары, дельфины (`Dolphin's Grace`) и метательный **Трезубец** (`Impaling`, `Loyalty`, `Riptide`, `Channeling`).
- **5 биомов Незера и бартер с Пиглинами:** `Nether Wastes`, `Crimson Forest`, `Warped Forest`, `Soul Sand Valley`, `Basalt Deltas`, структура **Bastion Remnant**, `piglin_brute` и бартер на золотые слитки (золотая броня даёт нейтралитет).
- **4 новых биома Оверворлда:** `Jungle` (бамбук и храм), `Savanna` (акация), `Badlands` (терракотовые каньоны) и `Cherry Grove` (розовая листва и падающие лепестки).

## Быстрый старт

Требуется **Node.js `>= 20.0.0`**, установка пакетов (`npm install`) не нужна.

```bash
npm run mc -- status  # Сводка по проекту, Git, модулям и весу деплоя
npm run dev           # Локальный сервер: игра (/) и Project Hub (/docs/)
npm run verify        # Полная проверка: doctor + deps + stats:check + audit
npm test              # Тесты core (22), multiplayer (8) и models (15)
npm run deps          # Граф зависимостей ESM, циклы и граница 27/11
npm run stats         # Пересчёт docs/project-stats.json из исходников
npm run bench:md      # Бенчмарк CHUNK_HEIGHT=128 в формате Markdown
npm run audit:live    # Проверка Firebase Hosting, GitHub Pages и /docs/
npm run manifest      # SHA-256 манифест всех деплой-файлов
```

## Навигация по документации

| Файл / ссылка | Описание |
| --- | --- |
| [Интерактивный Project Hub](https://artyrroma35-wq.github.io/minecraft-neon/docs/) | Обозреватель 38 модулей, матрица паритета, бенчмарки, галерея и команды |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Архитектура движка, таблица 38 модулей, Workers, PWA и IndexedDB |
| [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) | Настройка IDE (`jsconfig.json`, `types/`), рецепты добавления блоков, биомов и мобов |
| [`docs/COMMANDS.md`](docs/COMMANDS.md) | Управление, слэш-команды, `/locate`, `/summon` и QA-хуки `window.__MC_GAME__` |
| [`docs/BENCHMARKS.md`](docs/BENCHMARKS.md) | Воспроизводимые замеры `CHUNK_HEIGHT = 128` и разбор оптимизаций |
| [`docs/DEPLOY.md`](docs/DEPLOY.md) | Локальный сервер, Firebase Hosting/RTDB, GitHub Pages, GitHub Actions CI |
| [`ROADMAP.md`](ROADMAP.md) | Матрица паритета (12 подсистем) и вехи `0.3.0 / 0.4.0 / 0.5.0 / 1.0.0` |
| [`CHANGELOG.md`](CHANGELOG.md) | История версий от `Alpha 0.0.1` до `0.3.5 pre-release` |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Правила контрибьюта и чеклист перед PR |
| [`.github/SUPPORT.md`](.github/SUPPORT.md) | Решение проблем с WebGL2, кэшем PWA, звуком и мультиплеером |
| [`SECURITY.md`](SECURITY.md) | Политика безопасности и проверка секретов |
| [`CITATION.cff`](CITATION.cff) | Метаданные для цитирования (CFF 1.2.0) |
| [`LICENSE`](LICENSE) | Лицензия MIT |

## Благодарности и лицензии

- **Рендеринг:** [Three.js](https://threejs.org/) `0.170.0` (MIT) через нативный ES `importmap`.
- **Шум:** [simplex-noise](https://www.npmjs.com/package/simplex-noise) `4.0.3` (MIT).
- **Аудио:** `44` MP3-клипа под лицензией MIT (`993.0 KB`) в `assets/audio/` — подробнее в [`assets/audio/LICENSE-MIT.txt`](assets/audio/LICENSE-MIT.txt).
