<div align="center">

[English](README.md) · **Русский**

<img src="assets/logo.webp" alt="Minecraft Neon Edition 0.4.5 pre-release" width="460" />

# Minecraft Neon Edition 0.4.5 pre-release — Vibrant PBR и Живой мир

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
| Рантайм и бандл | **Zero-build ESM** · `154` деплой-файлов (`4,161 KB`) · `0` npm-зависимостей |
| Кодовая база | `38` ES-модулей (`26,786` LOC) — **`27` pure-JS** / **`11` Three.js** (`0` циклов) |
| Текстуры и PBR | `207`-тайловый `16×16` атлас Minecraft `1.21.5+` (`albedo`, `normal`, `height`, `pbr`, `233 KB`) |
| Мир и измерения | `CHUNK_HEIGHT = 128` · `SEA_LEVEL = 58` · `3` измерения (`overworld`, `nether`, `end`) |
| Контент | `175` блоков (без `AIR`) · `128` предметов · `19` биомов · `163` рецепта · `17` чар |
| Сущности и боссы | **`30` PBR-моделей `.glb` из Blender 5.2.5 LTS (`615 KB`)** — `26` мобов + `player` + **Warden**, **Wither** и **Ender Dragon** (Normal + Metallic-Roughness) |
| Студийный звук (MIT) | `44` MP3-клипа (`993.0 KB`) + 14-лучевая реверберация помещений |
| Производительность (ARM64) | `~4.17 мс/чанк` ген · `~0.78 мс/чанк` свет · `~10.26 мс/чанк` greedy-меш · `38 B/vert` |
| Автопроверки | `doctor` + `deps` + `stats:check` + `audit` (`48/48` JS · `23/23` core · `8/8` MP · `30/30` models · `7/7` textures · `0` утечек) |

## Витрина 0.4.5 pre-release / Beta 0.2.5

| 30 Blender 5.2.5 LTS GLB-моделей (Оверворлд) | 30 Blender 5.2.5 LTS GLB-моделей и Warden |
| :---: | :---: |
| ![Overworld Blender GLB Mobs](docs/media/mobs-overworld-30.webp) | ![Nether, Ocean & Warden Blender GLB](docs/media/mobs-nether-bosses-30.webp) |
| **Витрина 207-тайлового PBR-атласа 1.21.5+** | **Оверворлд (вода, берёза, дуб и трава)** |
| ![PBR Material Showcase](docs/media/pbr-showcase.webp) | ![Overworld PBR](docs/media/overworld-biomes.webp) |
| **5 биомов Незера (портал, лава, wart)** | **Энд и Эндер-дракон** |
| ![Nether Biomes and Piglins](docs/media/nether-biomes.webp) | ![Ender Dragon Boss Fight](docs/media/end-dragon.webp) |

## Архитектура

Вся симуляция воксельного мира вынесена в чистые JS-модули без импортов `three`, благодаря чему тесты, бенчмарки и Web Workers работают без DOM и GPU. Полный интерактивный граф всех 38 модулей доступен в **[Project Hub](https://artyrroma35-wq.github.io/minecraft-neon/docs/)** и в [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

![Пайплайн движка Minecraft Neon](docs/assets/engine-pipeline.svg)

## Дорожная карта (цель: 99% копия Minecraft)

![Матрица паритета](docs/assets/parity-matrix.svg)

Подробная матрица из 12 подсистем и планы на `0.3.0 / 0.4.0 / 0.5.0 / 1.0.0`: [`ROADMAP.md`](ROADMAP.md).

## Главное в 0.4.5 pre-release — Vibrant 1.21.5+ PBR-атлас и 30 Blender GLB-моделей

- **30 шарнирных `.glb`-моделей в Blender 5.2.5 LTS (`tools/build_models_blender.py`, `assets/models/`):** все `15` старых моделей пересобраны, а все `12` бывших процедурных мобов (`blaze`, `ghast`, `piglin`, `piglin_brute`, `wither_skeleton`, `shulker`, `axolotl`, `drowned`, `squid`, `dolphin`, `guardian`, `elder_guardian`) и все `3` босса (`ender_dragon`, `wither`, `warden`) переведены в точные Minecraft 1.21.5+ `.glb`-ассеты (`463.2 KB`, `30/30` тестов в `tests/models.test.mjs`, полная привязка в `js/mob-assets.js` и `js/boss.js`).
- **207-тайловый PBR-атлас Minecraft 1.21.5–1.21.6+ (`tools/build_texture_atlas.py`, `assets/textures/`):** все 207 тайлов пересобраны с нуля по **50 официальным скриншотам Minecraft 1.21.4–1.21.6+ / Vibrant Visuals** — 4 детерминированные карты (`atlas_albedo.png`, непрозрачный `atlas_normal.png` с `A=255`, `atlas_height.png`, `atlas_pbr.png` и `atlas_manifest.json`, суммарно `233 KB`).
- **Попиксельный рельеф и микро-тени (`js/mesher.js`, `js/textures.js`, `js/main.js`):** атомарная загрузка мастер-атласа (`?v=16`), фаски на гранях текселей + направленное tangent-space самозатенение от солнца с жёстким clamp внутри тайла, исправленный UV `grass_side_overlay` на non-greedy гранях, чистая вода (без сетки точек), глубокая лава (без выгорания в белый), плазма `nether_portal`, цельный `nether_wart_block` и откалиброванные `BIOME_COLORS`.
- **Автотесты (`68/68 PASS`) и синхронизация брендинга:** `tests/models.test.mjs` (`30/30`) + `tests/textures.test.mjs` (`7/7`), обновлённый логотип `0.4.5 PRE-RELEASE`, ключевой арт, фоны, живые WebGL2-скриншоты в `docs/media/` и кэш `sw.js` (`mc-neon-shell-v18` / `mc-neon-media-v8`).
- **Полная база из `0.3.5 pre-release` и `0.3 pre-release`:** `CHUNK_HEIGHT = 128`, Deepslate, Deep Dark & **Warden**, Lush/Dripstone Caves, Ocean Monument & **Trident**, 5 биомов Незера и бартер с Пиглинами, Jungle/Savanna/Badlands/Cherry Grove и все исправления EGM-аудита.

## Быстрый старт

Требуется **Node.js `>= 20.0.0`**, установка пакетов (`npm install`) не нужна.

```bash
npm run mc -- status  # Сводка по проекту, Git, модулям и весу деплоя
npm run dev           # Локальный сервер: игра (/) и Project Hub (/docs/)
npm run verify        # Полная проверка: doctor + deps + stats:check + audit
npm test              # Тесты core (23), multiplayer (8), models (30) и textures (7)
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
| [`CHANGELOG.md`](CHANGELOG.md) | История версий от `Alpha 0.0.1` до `0.4.5 pre-release` |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Правила контрибьюта и чеклист перед PR |
| [`.github/SUPPORT.md`](.github/SUPPORT.md) | Решение проблем с WebGL2, кэшем PWA, звуком и мультиплеером |
| [`SECURITY.md`](SECURITY.md) | Политика безопасности и проверка секретов |
| [`CITATION.cff`](CITATION.cff) | Метаданные для цитирования (CFF 1.2.0) |
| [`LICENSE`](LICENSE) | Лицензия MIT |

## Благодарности и лицензии

- **Рендеринг:** [Three.js](https://threejs.org/) `0.170.0` (MIT) через нативный ES `importmap`.
- **Шум:** [simplex-noise](https://www.npmjs.com/package/simplex-noise) `4.0.3` (MIT).
- **Аудио:** `44` MP3-клипа под лицензией MIT (`993.0 KB`) в `assets/audio/` — подробнее в [`assets/audio/LICENSE-MIT.txt`](assets/audio/LICENSE-MIT.txt).
