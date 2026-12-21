import type { TouchControls } from "../ui/touchControls";

const FORWARD_KEYS = new Set(["KeyW", "ArrowUp"]);
const BACK_KEYS = new Set(["KeyS", "ArrowDown"]);
const LEFT_KEYS = new Set(["KeyA", "ArrowLeft"]);
const RIGHT_KEYS = new Set(["KeyD", "ArrowRight"]);
const JUMP_KEYS = new Set(["Space"]);
const SPRINT_KEYS = new Set(["ShiftLeft", "ShiftRight"]);
const GAME_KEYS = new Set([...FORWARD_KEYS, ...BACK_KEYS, ...LEFT_KEYS, ...RIGHT_KEYS, ...JUMP_KEYS, ...SPRINT_KEYS]);

/**
 * Ввод с клавиатуры (ТЗ §4.3). Jump buffer и cut-edge реализованы как
 * одноразовые события: игрок «съедает» их в update (ТЗ §4.1).
 */
export class Input {
  private touch: TouchControls | null = null;
  private jumpHeldKb = false;
  private pressEdge = false;
  private cutEdge = false;

  attachTouch(t: TouchControls): void {
    this.touch = t;
  }

  get jumpHeld(): boolean {
    return this.jumpHeldKb || (this.touch?.jumpHeld ?? false);
  }
  private readonly keys = new Set<string>();

  attach(): void {
    window.addEventListener("keydown", (e) => this.handle(e, true));
    window.addEventListener("keyup", (e) => this.handle(e, false));
  }

  private handle(
    e: { code: string; repeat: boolean; preventDefault?: () => void },
    down: boolean,
  ): void {
    if (GAME_KEYS.has(e.code)) e.preventDefault?.();
    const code = e.code;
    if (down) {
      if (JUMP_KEYS.has(code) && !e.repeat) {
        this.jumpHeldKb = true;
        this.pressEdge = true;
      }
      this.keys.add(code);
    } else {
      this.keys.delete(code);
      if (JUMP_KEYS.has(code)) {
        this.jumpHeldKb = false;
        this.cutEdge = true;
      }
    }
  }

  /** Ось движения в мире: +x вправо, −z вперёд (камера смотрит вдоль −Z). */
  axis(): { x: number; z: number } {
    const fwd = (this.anyOf(FORWARD_KEYS) ? 1 : 0) - (this.anyOf(BACK_KEYS) ? 1 : 0);
    const right = (this.anyOf(RIGHT_KEYS) ? 1 : 0) - (this.anyOf(LEFT_KEYS) ? 1 : 0);
    let x = right;
    let z = -fwd;
    const touch = this.touch?.axis;
    if (touch) {
      x += touch.x;
      z += touch.z;
    }
    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }
    return { x, z };
  }

  sprint(): boolean {
    return this.anyOf(SPRINT_KEYS);
  }

  /** Сырой press с прошлой проверки (клавиатура или touch); буфер живёт в Player. */
  consumeJumpPress(): boolean {
    const kb = this.pressEdge;
    this.pressEdge = false;
    return kb || (this.touch?.consumePress() ?? false);
  }

  consumeCutEdge(): boolean {
    const kb = this.cutEdge;
    this.cutEdge = false;
    return kb || (this.touch?.consumeCut() ?? false);
  }

  // Точки входа для автоматических тестов (эмулируют KeyboardEvent).
  debugPress(code: string): void {
    this.handle({ code, repeat: false } as KeyboardEvent, true);
  }

  debugRelease(code: string): void {
    this.handle({ code } as KeyboardEvent, false);
  }

  private anyOf(codes: Set<string>): boolean {
    for (const code of codes) if (this.keys.has(code)) return true;
    return false;
  }
}
