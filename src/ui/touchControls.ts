// Touch-слой (ТЗ §7 S6): левая половина экрана — виртуальный джойстик (magnitude = скорость),
// правая — прыжок. preventDefault + touch-action: none — против скролла и жестов браузера.
export type TouchAxis = { x: number; z: number };

const STICK_MAX_PX = 60;

export class TouchControls {
  private readonly base: HTMLElement;
  private readonly knob: HTMLElement;
  private readonly jumpBtn: HTMLElement;

  private axisValue: TouchAxis = { x: 0, z: 0 };
  private jumpHeldValue = false;
  private pressEdge = false;
  private cutEdge = false;
  private stickTouch: number | null = null;
  private origin = { x: 0, y: 0 };

  constructor(root: HTMLElement) {
    root.innerHTML =
      `<div class="stick"><div class="knob"></div></div>` + `<div class="jump">JUMP</div>`;
    this.base = root.querySelector<HTMLElement>(".stick")!;
    this.knob = root.querySelector<HTMLElement>(".knob")!;
    this.jumpBtn = root.querySelector<HTMLElement>(".jump")!;

    window.addEventListener("touchstart", this.onDown, { passive: false });
    window.addEventListener("touchmove", this.onMove, { passive: false });
    window.addEventListener("touchend", this.onEnd, { passive: false });
    window.addEventListener("touchcancel", this.onEnd, { passive: false });
  }

  get axis(): TouchAxis {
    return this.axisValue;
  }

  get jumpHeld(): boolean {
    return this.jumpHeldValue;
  }

  consumePress(): boolean {
    const v = this.pressEdge;
    this.pressEdge = false;
    return v;
  }

  consumeCut(): boolean {
    const v = this.cutEdge;
    this.cutEdge = false;
    return v;
  }

  private onDown = (e: TouchEvent): void => {
    for (const t of Array.from(e.changedTouches)) {
      if (t.clientX < window.innerWidth * 0.5) {
        if (this.stickTouch === null) {
          this.stickTouch = t.identifier;
          this.origin = { x: t.clientX, y: t.clientY };
          this.base.style.display = "block";
          this.base.style.left = `${t.clientX}px`;
          this.base.style.top = `${t.clientY}px`;
          this.knob.style.transform = "translate(-50%, -50%)";
        }
      } else if (!this.jumpHeldValue) {
        this.jumpHeldValue = true;
        this.pressEdge = true;
        this.jumpBtn.classList.add("pressed");
      }
      e.preventDefault();
    }
  };

  private onMove = (e: TouchEvent): void => {
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier !== this.stickTouch) continue;
      const dx = t.clientX - this.origin.x;
      const dy = t.clientY - this.origin.y;
      const len = Math.hypot(dx, dy);
      const clamped = Math.min(len, STICK_MAX_PX) / STICK_MAX_PX;
      const nx = len > 1 ? (dx / len) * clamped : 0;
      const ny = len > 1 ? (dy / len) * clamped : 0;
      this.axisValue = { x: nx, z: ny };
      this.knob.style.transform = `translate(calc(-50% + ${nx * STICK_MAX_PX}px), calc(-50% + ${ny * STICK_MAX_PX}px))`;
      e.preventDefault();
    }
  };

  private onEnd = (e: TouchEvent): void => {
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === this.stickTouch) {
        this.stickTouch = null;
        this.axisValue = { x: 0, z: 0 };
        this.base.style.display = "none";
      } else {
        this.jumpHeldValue = false;
        this.cutEdge = true;
        this.jumpBtn.classList.remove("pressed");
      }
    }
    e.preventDefault();
  };
}
