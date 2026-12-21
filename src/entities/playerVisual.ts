import * as THREE from "three";
import { CONFIG } from "../core/config";
import { makeMaterial } from "../core/materials";

export type PlayerVisualState = {
  speed: number;
  grounded: boolean;
  rising: boolean;
};

const pick = (clips: THREE.AnimationClip[], ...needles: string[]): THREE.AnimationClip | undefined => {
  for (const needle of needles) {
    const found = clips.find((c) => c.name.toLowerCase().includes(needle));
    if (found) return found;
  }
  return undefined;
};

/**
 * Визуал персонажа: gltf-риг с AnimationMixer, если модель загрузилась,
 * иначе процедурный фолбэк (bob/tilt/squash). В обоих режимах анимация
 * привязана к скорости и состоянию (ТЗ §7 S4).
 */
export class PlayerVisual {
  readonly root = new THREE.Group();
  private mixer: THREE.AnimationMixer | null = null;
  private actions = new Map<string, THREE.AnimationAction>();
  private current: string | null = null;
  private landTimer = 0;
  private time = 0;
  private fallback: THREE.Mesh;

  constructor(scene: THREE.Object3D | undefined, clips: THREE.AnimationClip[]) {
    if (scene && clips.length > 0) {
      // Нормализация: рост 1.5 м, стопы в нуле, горизонтальный центр в оси (ТЗ §7 S4).
      const box = new THREE.Box3().setFromObject(scene);
      const height = Math.max(box.max.y - box.min.y, 0.001);
      const s = 1.5 / height;
      const holder = new THREE.Group();
      scene.position.set(
        -((box.min.x + box.max.x) / 2),
        -box.min.y,
        -((box.min.z + box.max.z) / 2),
      );
      holder.scale.setScalar(s);
      holder.add(scene);
      this.root.add(holder);
      this.mixer = new THREE.AnimationMixer(scene);
      const targets: Array<[string, THREE.AnimationClip | undefined]> = [
        ["idle", pick(clips, "idle", "stand")],
        ["run", pick(clips, "run", "walk")],
        ["jump", pick(clips, "jump")],
        ["fall", pick(clips, "fall", "jump_idle")],
        ["land", pick(clips, "land")],
      ];
      for (const [name, clip] of targets) {
        if (!clip) continue;
        const action = this.mixer.clipAction(clip);
        action.enabled = true;
        action.setEffectiveWeight(0);
        this.actions.set(name, action);
      }
      const idle = this.actions.get("idle");
      if (idle) {
        idle.setEffectiveWeight(1);
        idle.play();
        this.current = "idle";
      }
      this.fallback = new THREE.Mesh();
    } else {
      this.fallback = new THREE.Mesh(
        new THREE.CapsuleGeometry(CONFIG.player.radius, CONFIG.player.halfHeight * 2, 4, 12),
        makeMaterial(0x4fc3f7),
      );
      this.root.add(this.fallback);
      this.fallback.position.y = 0;
    }
  }

  /** dt — кадр; yaw — направление взгляда игрока. */
  update(dt: number, s: PlayerVisualState, yaw: number): void {
    this.time += dt;
    this.root.rotation.y = yaw;

    if (!this.mixer) {
      this.updateFallback(dt, s);
      return;
    }

    let target = "idle";
    if (this.landTimer > 0) target = "land";
    else if (!s.grounded) target = s.rising ? "jump" : "fall";
    else if (s.speed > 0.3) target = "run";

    if (target !== this.current) {
      this.crossfade(target);
    }
    const run = this.actions.get("run");
    if (target === "run" && run) {
      // синхронизация с скоростью: темп клипа следует за скоростью бега
      run.timeScale = THREE.MathUtils.clamp(s.speed / CONFIG.player.runSpeed, 0.6, 1.4);
    }
    if (s.grounded) {
      if (this.airTime > 0.12) this.landTimer = 0.25;
      this.airTime = 0;
    } else {
      this.airTime += dt;
    }
    if (this.landTimer > 0) this.landTimer -= dt;
    this.mixer.update(dt);
  }

  private airTime = 0;

  get debugState(): { current: string | null; runTimeScale: number | null; mixer: boolean } {
    return {
      current: this.current,
      runTimeScale: this.actions.get("run")?.timeScale ?? null,
      mixer: this.mixer !== null,
    };
  }
  private crossfade(target: string): void {
    const next = this.actions.get(target);
    if (!next) return;
    const prev = this.current ? this.actions.get(this.current) : null;
    const FADE = 0.15;
    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(FADE).play();
    if (prev) prev.fadeOut(FADE);
    this.current = target;
  }

  private updateFallback(dt: number, s: PlayerVisualState): void {
    const speedNorm = THREE.MathUtils.clamp(s.speed / CONFIG.player.sprintSpeed, 0, 1);
    const bob = Math.abs(Math.sin(this.time * (4 + speedNorm * 8))) * 0.08 * speedNorm;
    this.fallback.position.y = bob;
    this.fallback.rotation.z = -Math.sin(this.time * (4 + speedNorm * 8)) * 0.06 * speedNorm;
    if (s.grounded) {
      if (this.airTime > 0.1) this.landTimer = 0.15;
      this.airTime = 0;
    } else {
      this.airTime += dt;
    }
    if (this.landTimer > 0) {
      this.landTimer -= dt;
      const k = Math.max(this.landTimer, 0) / 0.15;
      this.fallback.scale.set(1 + 0.25 * k, 1 - 0.3 * k, 1 + 0.25 * k);
    } else if (!s.grounded) {
      const stretch = s.rising ? 1.12 : 0.95;
      this.fallback.scale.set(2 - stretch, stretch, 2 - stretch);
    } else {
      this.fallback.scale.set(1, 1, 1);
    }
  }

  syncPosition(p: THREE.Vector3): void {
    this.root.position.set(p.x, p.y - 0.75, p.z);
  }
}
