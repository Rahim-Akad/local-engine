import { t } from "./strings";

export type ScreenAction =
  | { kind: "start-level"; level: number }
  | { kind: "next-level"; level: number }
  | { kind: "resume" }
  | { kind: "restart" }
  | { kind: "menu" }
  | { kind: "open-settings" }
  | { kind: "close-settings" }
  | { kind: "settings-change"; key: "sfx" | "music" | "sensitivity"; value: number };

const btn = (action: string, label: string, extra = ""): string =>
  `<button class="btn" data-action="${action}" ${extra}>${label}</button>`;

/** Оверлеи с настоящими DOM-кнопками: цикл меню/пауза/результат играется мышью (ТЗ §7 S5). */
export class Screens {
  private handler: (a: ScreenAction) => void = () => {};

  constructor(private readonly overlay: HTMLElement) {
    overlay.addEventListener("click", (e) => {
      const el = (e.target as HTMLElement).closest<HTMLButtonElement>("button");
      if (!el?.dataset.action) return;
      const level = el.dataset.level !== undefined ? Number(el.dataset.level) : 0;
      switch (el.dataset.action) {
        case "start":
          this.handler({ kind: "start-level", level });
          break;
        case "next":
          this.handler({ kind: "next-level", level });
          break;
        case "resume":
          this.handler({ kind: "resume" });
          break;
        case "restart":
          this.handler({ kind: "restart" });
          break;
        case "menu":
          this.handler({ kind: "menu" });
          break;
        case "open-settings":
          this.handler({ kind: "open-settings" });
          break;
        case "close-settings":
          this.handler({ kind: "close-settings" });
          break;
        default:
          break;
      }
    });

    overlay.addEventListener("input", (e) => {
      const el = e.target as HTMLInputElement;
      const key = el.dataset.setting;
      if (!key) return;
      this.handler({
        kind: "settings-change",
        key: key as "sfx" | "music" | "sensitivity",
        value: Number(el.value),
      });
    });
  }

  onAction(fn: (a: ScreenAction) => void): void {
    this.handler = fn;
  }

  hide(): void {
    this.overlay.style.display = "none";
    this.overlay.innerHTML = "";
  }

  menu(unlocked: number, total: number, bests: (string | null)[], build: string): void {
    const buttons = Array.from(
      { length: unlocked },
      (_, i) => btn("start", t("menu.level", { n: i + 1 }), `data-level="${i}"`),
    ).join("");
    const locked = Array.from(
      { length: Math.max(total - unlocked, 0) },
      () => `<span class="locked">${t("menu.locked")}</span>`,
    ).join("");
    const bestsRows = bests
      .map((b, i) => `<div class="row">${t("menu.level", { n: i + 1 })}: ${b ?? t("menu.noBest")}</div>`)
      .join("");
    this.render(
      `<div class="panel"><h1>${t("menu.title")}</h1>` +
        `<div class="row">${buttons}${locked}</div>` +
        `<div class="rows">${bestsRows}</div>` +
        `<div class="row">${btn("open-settings", t("menu.settings"))}</div>` +
        `<div class="row rec">${t("menu.build", { build })} · ${t("menu.buildHint")}</div></div>`,
    );
  }

  pause(): void {
    this.render(
      `<div class="panel"><h1>${t("pause.title")}</h1><div class="row">` +
        btn("resume", t("pause.resume")) +
        btn("restart", t("pause.restart")) +
        btn("open-settings", t("pause.settings")) +
        btn("menu", t("pause.menu")) +
        `</div></div>`,
    );
  }

  win(d: {
    timeSec: number;
    coins: number;
    coinsTotal: number;
    deaths: number;
    bestSec: number | null;
    newRecord: boolean;
    hasNext: boolean;
    nextLevel: number;
  }): void {
    const secs = (v: number): string => `${v.toFixed(1)} ${t("units.seconds")}`;
    this.render(
      `<div class="panel"><h1>${t("win.title")}</h1><div class="rows">` +
        `<div>${t("win.time")}: ${secs(d.timeSec)}</div>` +
        `<div>${t("win.coins")}: ${d.coins}/${d.coinsTotal}</div>` +
        `<div>${t("win.deaths")}: ${d.deaths}</div>` +
        `<div>${t("win.best")}: ${d.bestSec !== null ? secs(d.bestSec) : t("menu.noBest")}</div>` +
        (d.newRecord ? `<div class="rec">${t("win.newRecord")}</div>` : "") +
        `</div><div class="row">` +
        (d.hasNext ? btn("next", t("win.next"), `data-level="${d.nextLevel}"`) : "") +
        btn("restart", t("win.restart")) +
        btn("menu", t("win.menu")) +
        `</div></div>`,
    );
  }

  gameover(d: { timeSec: number; deaths: number }): void {
    this.render(
      `<div class="panel"><h1>${t("over.title")}</h1><div class="rows">` +
        `<div>${t("over.time")}: ${d.timeSec.toFixed(1)} ${t("units.seconds")}</div>` +
        `<div>${t("over.deaths")}: ${d.deaths}</div>` +
        `</div><div class="row">` +
        btn("restart", t("over.restart")) +
        btn("menu", t("over.menu")) +
        `</div></div>`,
    );
  }

  settings(v: { sfx: number; music: number; sensitivity: number }): void {
    const slider = (key: string, value: number): string =>
      `<label>${t(`settings.${key}`)}<input type="range" data-setting="${key}" min="${
        key === "sensitivity" ? 0.5 : 0
      }" max="${key === "sensitivity" ? 1.5 : 1}" step="0.05" value="${value}"></label>`;
    this.render(
      `<div class="panel"><h1>${t("settings.title")}</h1><div class="rows">` +
        slider("sfx", v.sfx) +
        slider("music", v.music) +
        slider("sensitivity", v.sensitivity) +
        `</div><div class="row">${btn("close-settings", t("settings.close"))}</div></div>`,
    );
  }

  private render(html: string): void {
    this.overlay.innerHTML = html;
    this.overlay.style.display = "flex";
  }
}
