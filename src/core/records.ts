// Рекорды времён по уровням: localStorage, ключ «le:records» (ТЗ §7 S5).
const KEY = "le:records";

export type Records = Record<number, number>;

export function loadRecords(): Records {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}") as unknown;
    return typeof raw === "object" && raw !== null ? (raw as Records) : {};
  } catch {
    return {};
  }
}

/** true если это новый рекорд уровня. */
export function saveBest(level: number, timeSec: number): boolean {
  const records = loadRecords();
  const prev = records[level];
  if (prev !== undefined && prev <= timeSec) return false;
  records[level] = timeSec;
  localStorage.setItem(KEY, JSON.stringify(records));
  return true;
}
