# CREDITS — Local Engine

Лицензии и авторы. Правило (ТЗ §3, §5, v1.2): код — MIT / Apache-2.0 / BSD; ассеты — CC0 (предпочтительно) / CC-BY / по разрешению владельца также «бесплатно, но не свободно». Источник правды — `src/assets/manifest.ts`.

## Код (библиотеки)

| Пакет | Версия | Лицензия | Источник |
|---|---|---|---|
| three | 0.188.0 | MIT, © 2010–2026 three.js authors | https://github.com/mrdoob/three.js |
| @dimforge/rapier3d-compat | 0.21.0 | Apache-2.0 | https://github.com/dimforge/rapier.js |
| @types/three | 0.187.0 | MIT (DefinitelyTyped) | https://github.com/DefinitelyTyped/DefinitelyTyped |
| vite | 8.4.5 | MIT | https://github.com/vitejs/vite |
| typescript | 6.0.3 | Apache-2.0 | https://github.com/microsoft/TypeScript |
| eslint | 10.17.0 | MIT | https://github.com/eslint/eslint |
| @eslint/js | 10.0.1 | MIT | составная часть eslint |
| typescript-eslint | 8.76.0 | MIT | https://github.com/typescript-eslint/typescript-eslint |
| eslint-config-prettier | 10.2.0 | MIT | https://github.com/eslint/eslint-config-prettier |
| prettier | 3.10.3 | MIT | https://github.com/prettier/prettier |

Примечания:

- WASM rapier инлайнится в бандл как base64 (`rapier3d-compat`), отдельной загрузки нет.
- Draco-декодер для сжатых glTF тянется с CDN только при наличии такой модели ( presently не использовалась).
- Полные тексты лицензий — в `node_modules/<пакет>/LICENSE*`; на S7 включить Vite `build.license`.

## Ассеты (модели)

Пакет: **Platformer Game Kit** (December 2021), автор **Quaternius**, лицензия **CC0**,
страница: https://quaternius.com/packs/ultimateplatformer.html
Скачивание выполнено через зеркало пакета на archive.org (identifier `platformer-game-kit`), Drive-квота на дату сборки была исчерпана.

| Файл | Роль | Автор | Лицензия |
|---|---|---|---|
| Character.gltf | персонаж + 18 анимаций | Quaternius | CC0 |
| Crab.gltf | враг walker | Quaternius | CC0 |
| Bee.gltf | враг flyer | Quaternius | CC0 |
| SpikyBall.gltf | враг spiker | Quaternius | CC0 |
| Coin.gltf | монета | Quaternius | CC0 |
| Goal_Flag.gltf | финишный флаг | Quaternius | CC0 |
| Bouncer.gltf | пружина | Quaternius | CC0 |
| Bridge_Modular.gltf | движущаяся платформа | Quaternius | CC0 |
| Tree.gltf / Rock_1.gltf / Grass_1.gltf | пропсы окружения | Quaternius | CC0 |
| Cloud_1.gltf | облака | Quaternius | CC0 |
| Cube_Grass_Single.gltf / Cube_Dirt_Single.gltf | тайлы пола и стен | Quaternius | CC0 |

## Ассеты (звук)

| Идентификатор | Что | Автор | Лицензия |
|---|---|---|---|
| sfx | jump/stomp/coin/damage/flag/respawn/spring — WebAudio-синты | Local Engine | CC0 (procedural) |
| music | 3 генеративных лупа (планировщик с lookahead, без щелчков) | Local Engine | CC0 (procedural) |
