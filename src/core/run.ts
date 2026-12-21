import { CONFIG } from "./config";

export type RunMode = "play" | "pause" | "win" | "gameover";
export type Point = { x: number; y: number; z: number };

/** Состояние одного забега по уровню: монеты, жизни, смерти, таймер. */
export class Run {
  mode: RunMode = "play";
  coins = 0;
  lives: number = CONFIG.player.livesStart;
  deaths = 0;
  time = 0;
  respawn: Point;

  constructor(
    spawn: Point,
    readonly coinsTotal: number,
  ) {
    this.respawn = { ...spawn };
  }

  reset(spawn: Point): void {
    this.mode = "play";
    this.coins = 0;
    this.lives = CONFIG.player.livesStart;
    this.deaths = 0;
    this.time = 0;
    this.respawn = { ...spawn };
  }

  tick(dt: number): void {
    if (this.mode === "play") this.time += dt;
  }

  addCoin(): void {
    this.coins += 1;
    if (this.coins % CONFIG.player.livesExtraAtCoins === 0) {
      this.lives = Math.min(this.lives + 1, CONFIG.player.livesMax);
    }
  }

  die(): RunMode {
    this.deaths += 1;
    this.lives -= 1;
    if (this.lives <= 0) this.mode = "gameover";
    return this.mode;
  }

  win(): void {
    this.mode = "win";
  }

  pause(): void {
    if (this.mode === "play") this.mode = "pause";
  }

  resume(): void {
    if (this.mode === "pause") this.mode = "play";
  }
}
