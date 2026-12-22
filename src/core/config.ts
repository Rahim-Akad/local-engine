// Все настраиваемые числа игры — в одном месте (ТЗ §5).
// Значения — старт из ТЗ §4.4, финальные подбираются на S1.
export const CONFIG = {
  physics: {
    gravity: -30, // м/с²
    fixedDt: 1 / 60,
  },
  player: {
    radius: 0.4,
    halfHeight: 0.35, // капсула: полная высота 2*(h+r) = 1.5 м
    runSpeed: 6, // м/с
    sprintSpeed: 9,
    accelGround: 60, // м/с²
    accelAirFactor: 0.6, // air control (ТЗ §4.1)
    jumpSpeed: 11, // м/с → высота ≈ 2.02 м
    jumpCutFactor: 0.5, // множитель скорости при раннем отпускании
    coyoteTime: 0.12, // с
    jumpBuffer: 0.15, // с
    kccOffset: 0.01,
    autostepHeight: 0.35,
    snapToGround: 0.35,
    livesStart: 3,
    livesMax: 5,
    livesExtraAtCoins: 100,
    stompBounce: 8,
    stompBounceHeld: 12,
    knockbackSpeed: 8,
    knockbackUp: 6,
    invulnTime: 1.5,
  },
  entity: {
    coinRadius: 0.7,
    checkpointRadius: 1.0,
    goalRadius: 1.2,
    enemyHitRadius: 0.9,
    enemyHitHeight: 1.0,
    stompRadius: 1.0,
    springPower: 14,
    enemySpeed: 2,
    chaseRadius: 4, // D22: walker преследует игрока ближе этого радиуса
    chaseSpeed: 2.6,
  },
  camera: {
    fov: 60,
    offset: { x: 0, y: 4.5, z: 7.5 },
    lookHeight: 1.2,
    damping: 10, // экспоненциальное сглаживание
    margin: 0.35, // отступ raycast-отката от препятствия
  },
} as const;
