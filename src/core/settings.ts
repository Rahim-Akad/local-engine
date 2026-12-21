// Настройки игрока: localStorage, ключ «le:settings» (ТЗ §7 S5).
const KEY = "le:settings";

export type Settings = {
  sfx: number;
  music: number;
  sensitivity: number;
};

const DEFAULTS: Settings = { sfx: 0.5, music: 0.25, sensitivity: 1 };

export function loadSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Settings> | null;
    if (!raw || typeof raw !== "object") return { ...DEFAULTS };
    return {
      sfx: clamp01(raw.sfx),
      music: clamp01(raw.music),
      sensitivity: clamp(raw.sensitivity, 0.5, 1.5),
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(s: Settings): void {
  localStorage.setItem(KEY, JSON.stringify(s));
}

const clamp01 = (v: unknown): number => clamp(v, 0, 1);

const clamp = (v: unknown, lo: number, hi: number): number => {
  const n = typeof v === "number" && Number.isFinite(v) ? v : (lo + hi) / 2;
  return Math.min(Math.max(n, lo), hi);
};
