// Единственный источник UI-строк (ТЗ §7 S5): RU сейчас, файл готов под вторую локаль.
type Vars = Record<string, string | number>;

const RU: Record<string, string> = {
  "menu.title": "LOCAL ENGINE",
  "menu.level": "Уровень {n}",
  "menu.locked": "•",
  "menu.noBest": "—",
  "menu.settings": "Настройки",
  "menu.build": "сборка: {build}",
  "menu.buildHint": "если старая — Ctrl+F5",
  "pause.title": "Пауза",
  "pause.resume": "Продолжить",
  "pause.restart": "Заново",
  "pause.menu": "Меню",
  "pause.settings": "Настройки",
  "win.title": "Уровень пройден",
  "win.time": "Время",
  "win.coins": "Монеты",
  "win.deaths": "Смерти",
  "win.best": "Рекорд",
  "win.newRecord": "Новый рекорд!",
  "win.next": "Следующий уровень",
  "win.restart": "Ещё раз",
  "win.menu": "Меню",
  "over.title": "Игра окончена",
  "over.time": "Время",
  "over.deaths": "Смерти",
  "over.restart": "Ещё раз",
  "over.menu": "Меню",
  "settings.title": "Настройки",
  "settings.sfx": "Звуковые эффекты",
  "settings.music": "Музыка",
  "settings.sensitivity": "Чувствительность",
  "settings.close": "Закрыть",
  "units.seconds": "с",
  "hud.level": "уровень",
  "hud.coins": "монеты",
  "hud.lives": "жизни",
  "hud.time": "время",
  "hud.assets": "ассеты",
  "hud.build": "сборка",
  "hud.grounded": "на земле",
};

export function t(key: string, vars?: Vars): string {
  let text = RU[key] ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}
