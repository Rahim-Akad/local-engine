export type Vec3 = [number, number, number];
export type BoxSpec = { size: Vec3; pos: Vec3; color: number };

export type EnemySpec =
  | { type: "walker" | "spiker"; waypoints: Vec3[] }
  | { type: "flyer"; center: Vec3; radius: number; speed: number };

export type PlatformSpec = { size: Vec3; waypoints: Vec3[]; speed: number; color: number };

/** Маршрут для автоматических бот-плейтестов (ТЗ §7 S3); на геймплей не влияет. */
export type GuideEntry = { at: Vec3; jump?: boolean; cut?: boolean; wait?: "docked" };

export type LevelSpec = {
  spawn: Vec3;
  bounds: { minY: number };
  boxes: BoxSpec[];
  coins: Vec3[];
  checkpoints: Vec3[];
  springs: Vec3[];
  platforms: PlatformSpec[];
  enemies: EnemySpec[];
  goal: Vec3;
  guide: GuideEntry[];
};

const isVec3 = (v: unknown): v is Vec3 =>
  Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === "number");

const isVec3List = (v: unknown, min: number): v is Vec3[] =>
  Array.isArray(v) && v.length >= min && v.every(isVec3);

/** Валидация сырого JSON уровня; кривой файл — ошибка на старте, а не в рантайме. */
export function parseLevel(raw: unknown): LevelSpec {
  if (typeof raw !== "object" || raw === null) throw new Error("level: не объект");
  const r = raw as Record<string, unknown>;

  if (!isVec3(r.spawn)) throw new Error("level: spawn");
  if (!isVec3(r.goal)) throw new Error("level: goal");

  const bounds = r.bounds as { minY?: unknown } | undefined;
  if (!bounds || typeof bounds.minY !== "number") throw new Error("level: bounds.minY");

  const boxes = r.boxes;
  const boxesOk =
    Array.isArray(boxes) &&
    boxes.every(
      (b) =>
        typeof b === "object" &&
        b !== null &&
        isVec3((b as BoxSpec).size) &&
        isVec3((b as BoxSpec).pos) &&
        typeof (b as BoxSpec).color === "number",
    );
  if (!boxesOk) throw new Error("level: boxes");

  const coins = r.coins;
  if (!Array.isArray(coins) || !coins.every(isVec3)) throw new Error("level: coins");

  const checkpoints = r.checkpoints;
  if (!Array.isArray(checkpoints) || !checkpoints.every(isVec3)) throw new Error("level: checkpoints");

  const springs = Array.isArray(r.springs) && r.springs.every(isVec3) ? (r.springs as Vec3[]) : [];

  const platformsRaw = Array.isArray(r.platforms) ? (r.platforms as unknown[]) : [];
  const platformsOk = platformsRaw.every(
    (p) =>
      typeof p === "object" &&
      p !== null &&
      isVec3((p as PlatformSpec).size) &&
      isVec3List((p as PlatformSpec).waypoints, 2) &&
      typeof (p as PlatformSpec).speed === "number" &&
      typeof (p as PlatformSpec).color === "number",
  );
  if (!platformsOk) throw new Error("level: platforms");

  const enemies = r.enemies;
  const enemiesOk =
    Array.isArray(enemies) &&
    enemies.every((e) => {
      if (typeof e !== "object" || e === null) return false;
      const t = (e as EnemySpec).type;
      if (t === "flyer") {
        const f = e as Extract<EnemySpec, { type: "flyer" }>;
        return isVec3(f.center) && typeof f.radius === "number" && typeof f.speed === "number";
      }
      if (t === "walker" || t === "spiker") {
        return isVec3List((e as { waypoints: Vec3[] }).waypoints, 2);
      }
      return false;
    });
  if (!enemiesOk) throw new Error("level: enemies");

  const guide = Array.isArray(r.guide)
    ? (r.guide as unknown[]).every(
        (g) =>
          typeof g === "object" &&
          g !== null &&
          isVec3((g as GuideEntry).at) &&
          ((g as GuideEntry).jump === undefined || typeof (g as GuideEntry).jump === "boolean") &&
          ((g as GuideEntry).cut === undefined || typeof (g as GuideEntry).cut === "boolean") &&
          ((g as GuideEntry).wait === undefined || (g as GuideEntry).wait === "docked"),
      )
    : false;
  if (!guide) throw new Error("level: guide");

  return {
    spawn: r.spawn,
    bounds: { minY: bounds.minY },
    boxes: boxes as BoxSpec[],
    coins: coins as Vec3[],
    checkpoints: checkpoints as Vec3[],
    springs,
    platforms: platformsRaw as PlatformSpec[],
    enemies: enemies as EnemySpec[],
    goal: r.goal,
    guide: (r.guide as GuideEntry[]) ?? [],
  };
}
