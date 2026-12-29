<div align="center">

# Minecraft Neon Edition — 1.1.0.1

### Пауза разработки · Project On Hiatus

**Дата заморозки / Date:** `2026-12-29`  
**Последний игровой билд / Final playable build:** [`v1.1.0`](https://github.com/artyrroma35-wq/minecraft-neon/releases/tag/v1.1.0) (`924875d`)  
**Лицензия / License:** [MIT](LICENSE)

</div>

---

## Русский

### Почему `1.1.0.1`

Активная разработка **Minecraft Neon Edition** поставлена на паузу.

Мы не бросаем проект в сломанном состоянии и не удаляем инфраструктуру. `1.1.0.1` — это честная точка паузы после большого пути, который начался с одного файла на `WebGL2` и дошёл до полноценного **WebGPU + TSL** воксельного движка с нулём npm-зависимостей, `48` моделями из Blender 5.2.5 LTS, тремя измерениями, мультиплеером с 3D-голосом и подписанным офлайн-APK для Android.

Это не прощание навсегда — это сохранённый мир. Чанки записаны на диск и будут ждать.

---

### Хроника пути (`Alpha 0.0.1` → `1.1.0.1`)

| Версия | Коммит | Что стало реальностью |
| --- | --- | --- |
| **Alpha 0.0.1** | `5e7ecf4` | Первый браузерный воксельный прототип: `16×96×16`, `54` блока, `9` биомов, `8` угловатых мобов, `IndexedDB` и сенсорное управление. |
| **Alpha 0.0.2** | `aede1c8` | Настоящий двухтранспортный мультиплеер: WebRTC P2P DataChannels + Firebase RTDB relay, коды комнат и пароли. |
| **Alpha 0.0.3–0.0.5** | `d02f158`..`aa52f3b` | Первые PBR-шейдеры, переход на бинарные `.glb`-модели (`9` ригов), фикс клифов между биомами и первый `tools/audit.mjs`. |
| **Beta 0.1.0–0.2.5** | `a8fe209`..`80ea1ca` | Оптика воды (Beer-Lambert, Френель, окно Снеллиуса), `44` студийных MIT-звука, 2D greedy meshing (`38 B/vert`) + Web Workers, Незер, Край, Дракон, Визер, Незерит, Элитры и Маяк. |
| **0.3–0.3.5 pre-release** | `ce5120d`..`54d1839` | Мир 1.18–1.21 (`H=128`, Deep Dark и Warden, 5 биомов Незера, океаны и трезубец), большой аудит архитектуры и CI. |
| **0.4–0.4.5 pre-release** | `858d1b7`..`b6bdebf` | Полная перестройка PBR-атласа по эталонам `1.21.5+` и пересборка `30` моделей в Blender 5.2.5 LTS с запечёнными Normal/Roughness картами. |
| **0.5–0.5.2 pre-release** | `e3856c7`..`8348b29` | Tricky Trials, Медный век, Redstone+, 3-волновые Рейды, верховая езда, `36` GLB-моделей, реальная логика Воронок, Trial Spawner и Creaking Heart. |
| **1.0.0–1.0.3** | `0dcefff`..`935aca3` | Флагман: `H=256`, субчанки `16³`, `16` реальных чанков без LOD, `32×32` PBR-атлас (`291` тайл), `48` PBR GLB-моделей, `52` достижения, строгие правила Firebase Auth (`14/14 PASS`), автономный подписанный Android APK и 10 исправлений по живой записи. |
| **1.1.0** | `924875d` | Полный переход на **`THREE.WebGPURenderer` (`three@0.178.0`) + TSL** с автоматическим откатом на **WebGL2**, живая проверка нативного Vulkan WebGPU на Adreno 829 и обновлённый офлайн-APK (`4.3 MB`, v2+v3). |
| **1.1.0.1** | `HEAD` | Фиксация паузы проекта, синхронизация документации, архивная хроника и открытый финал. |

---

### Итоговый срез проекта (подтверждено `npm run verify`)

- **Движок:** Zero-build ESM (`0` npm-зависимостей), **`48` ES-модулей** (`34 302` LOC), строгая граница **`36` pure-JS / `12` Three.js** (`0` циклов).
- **Рендер:** Нативный **WebGPU (`three@0.178.0` + TSL / WGSL)** с автоматическим откатом на **WebGL2**, линейный ACES, `BloomNode`, `291/1024` PBR-тайлов (`32×32`), `48` PBR `.glb`-моделей Blender 5.2.5 LTS (`917.6 KB`, `0` заглушек).
- **Мир и контент:** `CHUNK_HEIGHT = 256`, `SEA_LEVEL = 96`, `16×16×16` субчанки, `3` измерения, `236` блоков, `175` предметов, `216` рецептов, `21` биом, `17` чар, `52` достижения, `44` MIT-аудиоклипа (`993.0 KB`).
- **Качество:** `95/95` автотестов (`29` core · `9` multiplayer · `48` GLB models · `9` textures/shaders) и `16/16` проверок аудита репозитория.

---

### Что остаётся работать

Ничего не отключается:

- **Веб-версия (Firebase Hosting):** [minecraft-neon-2026.web.app](https://minecraft-neon-2026.web.app)
- **Зеркало (GitHub Pages):** [artyrroma35-wq.github.io/minecraft-neon](https://artyrroma35-wq.github.io/minecraft-neon/)
- **Интерактивный Project Hub:** [artyrroma35-wq.github.io/minecraft-neon/docs](https://artyrroma35-wq.github.io/minecraft-neon/docs/)
- **Подписанный офлайн Android APK (`v1.1.0`):** [Minecraft-Neon-1.1.0.apk](https://github.com/artyrroma35-wq/minecraft-neon/releases/download/v1.1.0/Minecraft-Neon-1.1.0.apk) · [SHA-256](https://github.com/artyrroma35-wq/minecraft-neon/releases/download/v1.1.0/Minecraft-Neon-1.1.0.apk.sha256)
- **Исходный код (MIT):** полностью открыт для изучения, модификаций и форков.

Спасибо всем, кто запускал миры, ломал блоки, искал баги и дошёл с этим проектом до `v1.1.0`.

> *Мир сохранён. Чанки ждут.*

---

## English

### Why `1.1.0.1`

Active development of **Minecraft Neon Edition** is now **on hiatus**.

Rather than letting the repository quietly rot, `1.1.0.1` marks a clean, verified pause on top of a complete and playable release. What started as a single-file `WebGL2` voxel experiment grew into a zero-build **WebGPU + TSL** sandbox engine (`0` npm dependencies) with `48` Blender 5.2.5 LTS PBR `.glb` rigs, `H=256` subchunk streaming, 3D proximity voice multiplayer, strict Firebase Auth rules, and a standalone signed offline Android APK.

This is a pause, not a shutdown. The world is saved cleanly on disk.

### Final Verified Snapshot (`v1.1.0` / `1.1.0.1`)

| Pillar | Final State |
| --- | --- |
| **Runtime & Architecture** | Zero-build ESM (`0` npm deps) · `48` modules (`34,302` LOC) · `36` pure-JS / `12` Three.js (`0` cycles) · `180` deployable files (`4,563.9 KB`) |
| **Rendering** | `THREE.WebGPURenderer` (`three@0.178.0` + TSL/WGSL) with automatic WebGL2 fallback, linear ACES, `BloomNode`, `291/1024` PBR tiles |
| **World & Gameplay** | `CHUNK_HEIGHT = 256`, `16×16×16` subchunks, `3` dimensions, `236` blocks, `175` items, `216` recipes, `21` biomes, `17` enchants, `52` Advancements |
| **Models & Audio** | `48` Blender 5.2.5 LTS PBR `.glb` rigs (`917.6 KB`, `0` procedural stubs) · `44` MIT audio clips (`993.0 KB`) + 3D HRTF spatial audio |
| **Quality & Platforms** | `95/95` automated tests · `16/16` repository audit checks · Firebase Hosting · GitHub Pages · Signed Offline Android APK (`4.3 MB`) |

### What Remains Online

- **Play Live (Firebase Hosting):** [https://minecraft-neon-2026.web.app](https://minecraft-neon-2026.web.app)
- **GitHub Pages Mirror:** [https://artyrroma35-wq.github.io/minecraft-neon/](https://artyrroma35-wq.github.io/minecraft-neon/)
- **Interactive Project Hub:** [https://artyrroma35-wq.github.io/minecraft-neon/docs/](https://artyrroma35-wq.github.io/minecraft-neon/docs/)
- **Final Signed Android APK (`v1.1.0`):** [Download APK](https://github.com/artyrroma35-wq/minecraft-neon/releases/download/v1.1.0/Minecraft-Neon-1.1.0.apk) · [SHA-256](https://github.com/artyrroma35-wq/minecraft-neon/releases/download/v1.1.0/Minecraft-Neon-1.1.0.apk.sha256)
- **Forks & Reuse:** Released under the [MIT License](LICENSE). Everything works out of the box with Node.js `>= 20` and zero build steps (`npm run dev`, `npm run verify`).

Thank you to everyone who explored these worlds, reported bugs, and followed the project all the way to `v1.1.0`.

> *The world is saved. The chunks will wait.*
