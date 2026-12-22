# Local Engine

3D low-poly платформер в браузере, в духе Mario 64: 4 уровня, 3 типа врагов, монеты, чекпоинты, пружины и движущиеся платформы. Открывается по ссылке без установки — играется с клавиатуры и с тач-экрана. Звук и музыка генерируются процедурно (WebAudio), рекорды и настройки живут в `localStorage`.

## Запуск

Нужен Node.js 20+ и только HTTP(S)-сервер — `file://` не поддерживается (ES-модули и WASM).

```powershell
npm ci          # установка зависимостей
npm run dev     # dev-сервер → http://localhost:5173/
```

Продакшен-сборка и проверка:

```powershell
npm run build   # tsc --noEmit + vite build → dist/
npm run preview # раздать dist/ локально
npm run lint    # ESLint
```

Собранный `dist/` кладётся на любой статический хостинг (`base: "./"` — работает и из подкаталога).

## Управление

| Устройство | Действия |
|---|---|
| Клавиатура | WASD / стрелки — движение; Space — прыжок (variable height: короткое нажатие = низкий прыжок); Shift — спринт; Esc / P — пауза; R — рестарт с чекпоинта |
| Touch | левая половина экрана — виртуальный джойстик ( величение отклонения = скорость); правая половина — прыжок |

Механики прыжка: coyote time 0.12 с, jump buffer 0.15 с, air control 60 %. Стомп врага сверху отпрыгивает игрока (с зажатой кнопкой прыжка — выше).

## Стек

- [Vite](https://vite.dev/) 8.4.5 (MIT) — сборка
- [TypeScript](https://www.typescriptlang.org/) 6.0.3, `strict` (MIT)
- [three.js](https://threejs.org/) 0.188 (MIT) — рендер, GLTFLoader
- [@dimforge/rapier3d-compat](https://rapier.rs/) 0.21 (Apache-2.0/MIT) — физика: kinematic character controller (autostep, snap-to-ground)
- WebAudio (нативно) — 7 SFX + 3 генеративных музыкальных лупа
- `localStorage` — рекорды (`le:records`), настройки (`le:settings`), прогресс (`le:unlocked`)
- Модель-ассеты: Quaternius «Platformer Game Kit» (CC0)

## Структура

```
src/
  core/      цикл (fixed timestep 60 Гц + rAF), input, run-состояние, quality-пресеты, config.ts
  physics/   обёртка rapier
  entities/  player, enemies, coins, checkpoint, platforms, spring, goal
  level/     JSON-схема уровня (level/README.md), loader, levels/*.json
  camera/    follow-камера с raycast-откатом
  ui/        экраны (screens.ts), строки локализации (strings.ts), touch-слой
  audio/     процедурный WebAudio-движок
  assets/    манифест ассетов (manifest.ts) — источник правды для CREDITS.md
public/assets/gltf/   CC0-модели
evidence/            скриншоты и JSON-результаты авто-тестов
TZ.md                спецификация (этапы S0–S7, критерии приёмки)
STATUS.md            живой статус: таблица этапов, лог, решения, замеры
CREDITS.md            библиотеки, ассеты, лицензии
```

## Приёмка

Критерии готовности — [`TZ.md`](TZ.md) §7–§9; доказательства по этапам и метрики (вес, FPS, плейтесты) — в [`STATUS.md`](STATUS.md) и `evidence/`. Сводный отчёт по работам — [`REPORT.md`](REPORT.md), аудит проверок и обоснования решений — [`AUDIT.md`](AUDIT.md). Известные открытые пункты вынесены в «Backlog» `STATUS.md` (real-device FPS-тест).
