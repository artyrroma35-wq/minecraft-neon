<div align="center">

[English](README.md) · **Русский**

<img src="assets/logo.webp" alt="Minecraft Neon Edition 0.5.2 pre-release" width="460" />

# Minecraft Neon Edition 0.5.2 pre-release — Vibrant PBR и Живой мир

**Браузерный 3D воксельный движок и песочница выживания на WebGL2 без сборки (`0` npm-зависимостей): Three.js, greedy-мешинг в Web Worker, 3 измерения, P2P мультиплеер и dual-cache PWA.**

[![CI](https://github.com/artyrroma35-wq/minecraft-neon/actions/workflows/ci.yml/badge.svg)](https://github.com/artyrroma35-wq/minecraft-neon/actions/workflows/ci.yml)
[![GitHub Pages](https://github.com/artyrroma35-wq/minecraft-neon/actions/workflows/pages/pages-build-deployment/badge.svg)](https://artyrroma35-wq.github.io/minecraft-neon/)
[![Project Hub](https://img.shields.io/badge/Project_Hub-Интерактивный_хаб-14b8a6?style=flat-square)](https://artyrroma35-wq.github.io/minecraft-neon/docs/)
[![Pre-Release](https://img.shields.io/github/v/release/artyrroma35-wq/minecraft-neon?include_prereleases&style=flat-square&color=00d4ff)](https://github.com/artyrroma35-wq/minecraft-neon/releases)
[![Zero Dependencies](https://img.shields.io/badge/npm_deps-0-2ea043?style=flat-square)](#быстрый-старт)
[![License: MIT](https://img.shields.io/github/license/artyrroma35-wq/minecraft-neon?style=flat-square)](LICENSE)
[![Live Demo](https://img.shields.io/badge/Live_Demo-Firebase_Hosting-ffca28?style=flat-square&logo=firebase&logoColor=000)](https://minecraft-neon-2026.web.app)
[![Engine](https://img.shields.io/badge/Three.js-0.170.0_WebGL2-049ef4?style=flat-square&logo=three.js&logoColor=fff)](#архитектура)

[Играть онлайн](https://minecraft-neon-2026.web.app) · [Интерактивный Project Hub](https://artyrroma35-wq.github.io/minecraft-neon/docs/) · [Зеркало GitHub Pages](https://artyrroma35-wq.github.io/minecraft-neon/) · [Дорожная карта](ROADMAP.md) · [Скриншоты](#витрина-04-pre-release--beta-025) · [Архитектура](#архитектура) · [Бенчмарки](docs/BENCHMARKS.md)

<br />

<img src="assets/og-cover.jpg" alt="Minecraft Neon Edition Key Art" width="100%" />

</div>

---

## Подтверждённая статистика проекта

| Метрика | Значение |
| --- | --- |
| Рантайм и бандл | **Zero-build ESM** · `159` деплой-файлов (`4,060 KB`) · `0` npm-зависимостей |
| Кодовая база | `39` ES-модулей (`27,700+` LOC) — **`28` pure-JS** / **`11` Three.js** (`0` циклов) |
| Текстуры и PBR | `234`-тайловый `16×16` атлас Minecraft `1.21.5+` (`albedo`, `normal`, `height`, `pbr`, `264 KB`) |
| Мир и измерения | `CHUNK_HEIGHT = 128` · `SEA_LEVEL = 58` · `3` измерения (`overworld`, `nether`, `end`) |
| Контент | `195` блоков (без `AIR`) · `142` предметов · `19` биомов · `179` рецептов · `17` чар |
| Сущности и боссы | **`36` PBR-моделей `.glb` из Blender 5.2.5 LTS (`727 KB`)** — `32` моба (**Breeze**, **Creaking**, **Horse**, **Илладжеры**) + `player` + **Warden**, **Wither** и **Ender Dragon** |
| Студийный звук (MIT) | `44` MP3-клипа (`993.0 KB`) + 14-лучевая реверберация помещений |
| Производительность (ARM64) | `~4.17 мс/чанк` ген · `~0.78 мс/чанк` свет · `~10.26 мс/чанк` greedy-меш · `38 B/vert` |
| Автопроверки | `doctor` + `deps` + `stats:check` + `audit` (`49/49` JS · `24/24` core · `8/8` MP · `36/36` models · `7/7` textures · `0` утечек) |

## Витрина 0.5.2 pre-release

| Tricky Trials, Медный век и 6 новых PBR-мобов (`v0.5`) | 36 PBR-моделей Blender 5.2.5 LTS и Warden |
| :---: | :---: |
| ![v0.5 Tricky Trials & Copper Age Showcase](docs/media/v05-tricky-trials.webp) | ![Nether, Ocean & Warden Blender GLB](docs/media/mobs-nether-bosses-30.webp) |
| **Оверворлд — Blender PBR GLB мобы** | **234-тайловый PBR-атлас 1.21.5+** |
| ![Overworld Blender GLB Mobs](docs/media/mobs-overworld-30.webp) | ![PBR Material Showcase](docs/media/pbr-showcase.webp) |
| **5 биомов Незера (портал, лава, wart)** | **Энд и Эндер-дракон** |
| ![Nether Biomes and Piglins](docs/media/nether-biomes.webp) | ![Ender Dragon Boss Fight](docs/media/end-dragon.webp) |

## Архитектура

Вся симуляция воксельного мира вынесена в чистые JS-модули без импортов `three`, благодаря чему тесты, бенчмарки и Web Workers работают без DOM и GPU. Полный интерактивный граф всех 38 модулей доступен в **[Project Hub](https://artyrroma35-wq.github.io/minecraft-neon/docs/)** и в [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

![Пайплайн движка Minecraft Neon](docs/assets/engine-pipeline.svg)

## Дорожная карта (цель: 99% копия Minecraft)

![Матрица паритета](docs/assets/parity-matrix.svg)

Подробная матрица из 12 подсистем и планы на `0.3.0 / 0.4.0 / 0.5.0 / 1.0.0`: [`ROADMAP.md`](ROADMAP.md).

## Главное в 0.5.2 pre-release — Tricky Trials, Медный век, Redstone+ и 36 PBR-моделей Blender

- **Tricky Trials (`1.21`), Медный век и Redstone+ (`js/trails-trials.js`, `js/redstone.js`, `js/structures.js`):** добавлены `20` новых блоков (`195` всего), `14` предметов (`142` всего), `16` рецептов (`179` всего) и `27` PBR-тайлов (`234/256`): **Trial Chamber**, **Trial Spawner**, **Trial Vault** (`TRIAL_KEY` -> `HEAVY_CORE` + Armor Trims), **Pillager Outpost**, **Woodland Mansion**, 4 стадии окисления меди + вощение сотами + зачистка топором, **Медная лампа** (T-триггер), **Observer**, **Comparator**, **Dispenser**, **Hopper**, **Stonecutter**, **Арбалет**, **Спектральные стрелы**, **Заряды ветра** (рокет-джамп!), **3-волновые Рейды деревни** (`/raid start`) и **Отделка брони** (`/trim`).
- **36 PBR `.glb`-моделей в Blender 5.2.5 LTS (`tools/build_models_blender.py`, `assets/models/`):** добавлены `6` новых моделей (**`breeze`**, **`creaking`** со стоп-кадром при взгляде игрока, приручаемый **`horse`** с седлом, **`pillager`**, **`vindicator`**, **`evoker`**) поверх `30` PBR-моделей (`727 KB`, `36/36 PASS`).
- **Кинорендеры, тесты и PWA (`75/75 PASS`):** обложка и фоны отрендерены в **Blender Cycles + Intel OIDN 2.5.1 + Real-ESRGAN 4×**, 360° turntable **RIFE 60 FPS** (`docs/media/showcase-turntable-60fps.mp4`), новый логотип `0.5 PRE-RELEASE` и кэш `sw.js` `mc-neon-shell-v20` / `mc-neon-media-v10`.
- **Полная база из `0.3.5 pre-release` и `0.3 pre-release`:** `CHUNK_HEIGHT = 128`, Deepslate, Deep Dark & **Warden**, Lush/Dripstone Caves, Ocean Monument & **Trident**, 5 биомов Незера и бартер с Пиглинами, Jungle/Savanna/Badlands/Cherry Grove и все исправления EGM-аудита.

## Быстрый старт

Требуется **Node.js `>= 20.0.0`**, установка пакетов (`npm install`) не нужна.

```bash
npm run mc -- status  # Сводка по проекту, Git, модулям и весу деплоя
npm run dev           # Локальный сервер: игра (/) и Project Hub (/docs/)
npm run verify        # Полная проверка: doctor + deps + stats:check + audit
npm test              # Тесты core (24), multiplayer (8), models (36) и textures (7)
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
| [`CHANGELOG.md`](CHANGELOG.md) | История версий от `Alpha 0.0.1` до `0.5.2 pre-release` |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Правила контрибьюта и чеклист перед PR |
| [`.github/SUPPORT.md`](.github/SUPPORT.md) | Решение проблем с WebGL2, кэшем PWA, звуком и мультиплеером |
| [`SECURITY.md`](SECURITY.md) | Политика безопасности и проверка секретов |
| [`CITATION.cff`](CITATION.cff) | Метаданные для цитирования (CFF 1.2.0) |
| [`LICENSE`](LICENSE) | Лицензия MIT |

## Благодарности и лицензии

- **Рендеринг:** [Three.js](https://threejs.org/) `0.170.0` (MIT) через нативный ES `importmap`.
- **Шум:** [simplex-noise](https://www.npmjs.com/package/simplex-noise) `4.0.3` (MIT).
- **Аудио:** `44` MP3-клипа под лицензией MIT (`993.0 KB`) в `assets/audio/` — подробнее в [`assets/audio/LICENSE-MIT.txt`](assets/audio/LICENSE-MIT.txt).
