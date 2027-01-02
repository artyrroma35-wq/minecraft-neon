# Minecraft Neon Edition 1.1.0

[English](README.md) | [Играть в браузере](https://minecraft-neon-2026.web.app) | [Скачать Android APK](https://github.com/artyrroma35-wq/minecraft-neon/releases/download/v1.1.0/Minecraft-Neon-1.1.0.apk) | [Документация](https://artyrroma35-wq.github.io/minecraft-neon/docs/)

[![CI](https://github.com/artyrroma35-wq/minecraft-neon/actions/workflows/ci.yml/badge.svg)](https://github.com/artyrroma35-wq/minecraft-neon/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/artyrroma35-wq/minecraft-neon?style=flat-square)](https://github.com/artyrroma35-wq/minecraft-neon/releases)
[![License: MIT](https://img.shields.io/github/license/artyrroma35-wq/minecraft-neon?style=flat-square)](LICENSE)

Браузерный 3D воксельный движок и песочница выживания на чистых ES-модулях (`0` npm-зависимостей, без этапа сборки) на базе Three.js `0.178.0` (`WebGPURenderer` + TSL-шейдеры с автоматическим откатом на WebGL2). Работает на десктопе и мобильных устройствах, а также собирается в автономный Android APK.

![Minecraft Neon Edition — диорама](assets/og-cover.jpg)

## Основные показатели

| Параметр | Значение |
| --- | --- |
| Сборка и рантайм | Нативный ESM, `0` npm-зависимостей, `179` файлов рантайма (`4,945.8 KB`) |
| Кодовая база | `48` модулей (`36,223` LOC): `36` pure-JS / `12` Three.js, `0` циклов |
| Мир и измерения | `CHUNK_HEIGHT = 256`, `SEA_LEVEL = 96`, субчанки `16×16×16`, блоки `Uint16Array`, `3` измерения |
| Текстуры и свет | Атлас `32×32` (`512×512`, `291/1024` тайлов: `albedo`, `normal`, `height`, `pbr`), TSL микротени и `BloomNode` |
| Контент | `236` блоков (без `AIR`), `199` предметов (вкл. `24` яйца призыва), `21` биом, `216` рецептов, `17` чар, `52` достижения |
| Модели и звук | `48` скелетных PBR-моделей `.glb` (`917.6 KB`: `44` моба + `player` + `Warden`, `Wither`, `Ender Dragon`), `44` MP3-клипа MIT (`993.0 KB`) + голоса мобов |
| Замеры CPU (ARM64) | `~9.1 мс/чанк` генерация H=256 в воркере, `~1.19 мс/чанк` свет BFS, `~3.54 мс` ремеш субчанка `16³`, `38 B/vert` |
| Автопроверки | `npm run verify`: `doctor` + `deps` + `stats:check` + `audit` (`97/97` тестов: `31` core, `9` MP, `48` models, `9` textures/shaders) |

## Скриншоты

| Горизонт на 16 чанков (`H=256`, без LOD) | Скелетные PBR-модели (`48` `.glb`) |
| :---: | :---: |
| ![16-Chunk Voxel Horizon](docs/media/v10-vibrant-16chunks.webp) | ![Rigged PBR Mob Models](docs/media/v10-12mobs-cycles-ultra.webp) |
| **Камера F5 от 3-го лица (`player.glb`)** | **Tricky Trials, медь и редстоун** |
| ![F5 Third-Person Camera](docs/media/v10-f5-thirdperson.webp) | ![Tricky Trials and Copper](docs/media/v05-tricky-trials.webp) |
| **Мобы верхнего мира** | **Незер, океан и Warden** |
| ![Overworld Mobs](docs/media/mobs-overworld-30.webp) | ![Nether, Ocean and Warden](docs/media/mobs-nether-bosses-30.webp) |

## Архитектура

Симуляция мира, генерация ландшафта, освещение, жадный мешинг и сетевой протокол не импортируют `three`. Благодаря этому тесты, бенчмарки и Web Workers (`world-worker.js` + `mesh-worker.js`) запускаются без DOM и GPU. Интерактивный граф всех 48 модулей доступен в [веб-справочнике](https://artyrroma35-wq.github.io/minecraft-neon/docs/) и в [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

![Пайплайн движка Minecraft Neon](docs/assets/engine-pipeline.svg)

## Паритет и план развития

![Прогресс паритета](docs/assets/parity-matrix.svg)

Оценочный паритет — **~33%** относительно ванильного Minecraft Java Edition `1.21.5` (от `55%` по браузерному движку WebGPU/WebGL2 до `20%` по редстоуну и жидкостям; с опорой на реальные цифры: `236/1 070` блоков, `216/1 400` рецептов, `21/64` биомов, `47/85` видов мобов). Подробная таблица из 12 подсистем, список пробелов и планы на `1.2.0`: [`ROADMAP.md`](ROADMAP.md).

## Последние релизы

### 1.1.0 — WebGPU / TSL движок и откат на WebGL2

- **Переход на Three.js `0.178.0` `WebGPURenderer` + TSL:** шейдеры `mesher.js`, `sky.js`, `distant-horizons.js` и `postfx.js` переписаны на единые TSL Node-материалы с нативной компиляцией в WGSL на WebGPU и автоматическим откатом на WebGL2 (плюс переключение через `?renderer=webgl2` или Настройки).
- **Освещение и постобработка:** линейный PBR без двойной гамма-коррекции, height-map микротени, гладкий AO, RGB-свет блоков, свет факела в руке, подводная каустика, Fresnel/Beer-Lambert/пена воды, северное сияние и `THREE.PostProcessing` + `BloomNode` (`threshold: 0.86`, без засвета песка).
- **Исправление краша запуска `1.0.3` (`js/textures.js`):** убран вызов несуществующей `px()` в иконке `ITEM.FLINT_AND_STEEL`, добавлен регрессионный тест в `tests/textures.test.mjs`.
- **Android APK (`4.6 MB`):** обновлён офлайн-APK с локальным бандлом `three@0.178.0` и `simplex-noise@4.0.3`.

### 1.0.0–1.0.3 — Мир H=256, 48 PBR-моделей и строгая авторизация RTDB

- **Мир и мешинг:** `CHUNK_HEIGHT = 256` (`SEA_LEVEL = 96`), чанки `Uint16Array`, инкрементальный ремеш субчанков `16×16×16` (`~3.54 мс`), `4+4` воркера с zero-copy буферами, 16 чанков без LOD, миграция старых сохранений (`Y + 38` с резервной копией) и gzip экспорт/импорт `.mcneon`.
- **Контент:** `48` скелетных `.glb`-моделей (`0` заглушек), `21` биом, `236` блоков, `175` предметов, `216` рецептов, `52` достижения, 6 профессий жителей, 5-волновые рейды, рыбалка, таблички, рамки, стойки брони, проигрыватель, музыкальные блоки, Conduit, Respawn Anchor, Crafter и WorldEdit (`//pos1..//undo`).
- **Мультиплеер и безопасность:** протокол `v2`, WebRTC P2P + Firebase RTDB relay, автоматическая миграция хоста, опциональный 3D-голос (`PannerNode`), приглашение по `?join=CODE` + QR-код и строгие правила `auth.uid` в `database.rules.strict-auth.json`.

Полная история версий — в [`CHANGELOG.md`](CHANGELOG.md).

## Быстрый старт

Требуется **Node.js `>= 20.0.0`**, `npm install` не нужен:

```bash
npm run dev           # Локальный сервер: игра (/) и документация (/docs/)
npm run verify        # Полная проверка: doctor + deps + stats:check + audit
npm test              # Все 97 юнит- и ассет-тестов
npm run deps          # Проверка графа модулей и границы 36/12
npm run stats         # Пересчёт docs/project-stats.json
npm run bench:md      # Бенчмарк CHUNK_HEIGHT=256 в Markdown
npm run mc -- status  # Сводка по репозиторию, Git и весу рантайма
npm run audit:live    # Проверка Firebase Hosting и GitHub Pages
```

## Документация

| Файл | Содержание |
| --- | --- |
| [Технический справочник (`docs/`)](https://artyrroma35-wq.github.io/minecraft-neon/docs/) | Обозреватель 48 модулей, матрица паритета, бенчмарки, ассеты и команды |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | 48 модулей, пайплайн WebGPU/WebGL2, воркеры, PWA и IndexedDB |
| [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) | Настройка IDE и инструкции по добавлению блоков, биомов, мобов и команд |
| [`docs/COMMANDS.md`](docs/COMMANDS.md) | Управление, слэш-команды, `/locate`, `/summon` и хуки `window.__MC_GAME__` |
| [`docs/BENCHMARKS.md`](docs/BENCHMARKS.md) | Воспроизводимые замеры `CHUNK_HEIGHT = 256` и список оптимизаций |
| [`docs/DEPLOY.md`](docs/DEPLOY.md) | Локальный сервер, Firebase Hosting/RTDB, GitHub Pages и CI |
| [`docs/DESIGN.md`](docs/DESIGN.md) | Токены интерфейса, типографика, отступы и правила анимаций |
| [`ROADMAP.md`](ROADMAP.md) | Матрица из 12 подсистем и планы на `1.2.0` |
| [`CHANGELOG.md`](CHANGELOG.md) | История релизов от `0.0.1` до `1.1.0` |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Границы архитектуры, стиль кода и чеклист перед PR |
| [`SECURITY.md`](SECURITY.md) | Политика безопасности и правила Firebase RTDB |
| [`LICENSE`](LICENSE) | Лицензия MIT |

## Сторонние библиотеки и ассеты

- [Three.js](https://threejs.org/) `0.178.0` (MIT) — рендеринг WebGPU/TSL и WebGL2 через браузерный `importmap`.
- [simplex-noise](https://www.npmjs.com/package/simplex-noise) `4.0.3` (MIT) — процедурный шум.
- Аудио: `44` MP3-клипа под лицензией MIT в `assets/audio/` (см. [`assets/audio/LICENSE-MIT.txt`](assets/audio/LICENSE-MIT.txt)).
