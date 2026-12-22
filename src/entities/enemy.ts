import * as THREE from "three";
import RAPIER from "@dimforge/rapier3d-compat";
import { CONFIG } from "../core/config";
import { cloneCentered } from "../assets/loaders";
import { makeMaterial } from "../core/materials";
import type { EnemySpec } from "../level/schema";

const mat = (color: number): THREE.Material => makeMaterial(color);

/**
 * Враг уровня. Три типа (ТЗ §4.2):
 * - `walker` / `spiker` — патруль по waypoints; spiker не стомпится;
 * - `flyer` — круговая орбита вокруг center с покачиванием по Y.
 * Внешность — gltf-прототип (Crab/SpikyBall/Bee), иначе примитив-фолбэк.
 */
export class Enemy {
  readonly mesh: THREE.Object3D;
  alive = true;
  readonly stompable: boolean;
  private readonly spec: EnemySpec;
  private index = 0;
  private dir = 1;
  private angle = 0;
  private phys: { body: RAPIER.RigidBody; collider: RAPIER.Collider } | null = null;
  private physWorld: RAPIER.World | null = null;

  constructor(spec: EnemySpec, proto: THREE.Object3D | null = null) {
    this.spec = spec;
    this.stompable = spec.type !== "spiker";

    if (proto !== null) {
      this.mesh = cloneCentered(proto);
      const start = spec.type === "flyer" ? spec.center : spec.waypoints[0];
      this.mesh.position.set(start[0], start[1], start[2]);
      this.angle = Math.random() * Math.PI * 2;
      return;
    }

    if (spec.type === "flyer") {
      this.mesh = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 8), mat(0x9a6fe0));
      this.mesh.position.set(spec.center[0], spec.center[1], spec.center[2]);
      this.angle = Math.random() * Math.PI * 2;
    } else {
      const geo =
        spec.type === "spiker"
          ? new THREE.ConeGeometry(0.5, 0.9, 8)
          : new THREE.BoxGeometry(0.8, 0.8, 0.8);
      this.mesh = new THREE.Mesh(geo, mat(spec.type === "spiker" ? 0x7a8a99 : 0xd05f5f));
      this.mesh.position.set(
        spec.waypoints[0][0],
        spec.waypoints[0][1],
        spec.waypoints[0][2],
      );
    }
  }

  get position(): THREE.Vector3 {
    return this.mesh.position;
  }

  /** Физическое присутствие (D21): кинематический коллайдер синхронизируется с мешом. */
  attachPhysics(world: RAPIER.World): void {
    const p = this.mesh.position;
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x, p.y, p.z),
    );
    this.physWorld = world;
    this.phys = {
      body,
      collider: world.createCollider(RAPIER.ColliderDesc.capsule(0.15, 0.45), body),
    };
  }

  syncPhysics(): void {
    if (!this.phys) return;
    const p = this.mesh.position;
    this.phys.body.setNextKinematicTranslation({ x: p.x, y: p.y, z: p.z });
  }

  disposePhysics(): void {
    if (!this.phys || !this.physWorld) return;
    this.physWorld.removeCollider(this.phys.collider, true);
    this.physWorld.removeRigidBody(this.phys.body);
    this.phys = null;
    this.physWorld = null;
  }

  kill(): void {
    this.alive = false;
    this.mesh.visible = false;
    this.disposePhysics();
  }

  update(dt: number, player: THREE.Vector3 | null = null): void {
    const s = this.spec;
    if (s.type === "flyer") {
      this.angle += s.speed * dt;
      this.mesh.position.set(
        s.center[0] + Math.cos(this.angle) * s.radius,
        s.center[1] + Math.sin(this.angle * 0.7) * 0.4,
        s.center[2] + Math.sin(this.angle) * s.radius,
      );
      return;
    }

    // Преследование (D22): walker в радиусе идёт на игрока; spiker и flyer — по маршруту/орбите.
    if (player !== null && s.type === "walker") {
      const dx = player.x - this.mesh.position.x;
      const dz = player.z - this.mesh.position.z;
      if (
        Math.hypot(dx, dz) < CONFIG.entity.chaseRadius &&
        Math.abs(player.y - this.mesh.position.y) < 1.5
      ) {
        this.moveStep(CONFIG.entity.chaseSpeed * dt, new THREE.Vector3(dx, 0, dz).normalize(), player);
        return;
      }
    }

    const wps = s.waypoints;
    const target = wps[this.index];
    const step = new THREE.Vector3(target[0], target[1], target[2]).sub(this.mesh.position);
    const dist = step.length();
    if (dist < 0.05) {
      let next = this.index + this.dir;
      if (next < 0 || next >= wps.length) {
        this.dir *= -1;
        next = this.index + this.dir;
      }
      this.index = next;
      return;
    }
    this.moveStep(Math.min(CONFIG.entity.enemySpeed * dt, dist), step.normalize(), player);
  }

  /**
   * Шаг с расталкиванием от игрока (D24): враг останавливается и скользит по окружности
   * контакта (0.45 + 0.4 = 0.85 м), а не входит в тело игрока — KCC блокирует только
   * движение игрока, встречный вход врага иначе оставлял глубокое наложение.
   */
  private moveStep(maxLen: number, dir: THREE.Vector3, player: THREE.Vector3 | null): void {
    const minD = 0.85;
    const next = this.mesh.position.clone().addScaledVector(dir, maxLen);
    if (player !== null && Math.abs(player.y - next.y) < 1.2) {
      const nx = next.x - player.x;
      const nz = next.z - player.z;
      const d = Math.hypot(nx, nz);
      if (d < minD) {
        if (d > 1e-4) {
          next.x = player.x + (nx / d) * minD;
          next.z = player.z + (nz / d) * minD;
        } else {
          next.x = player.x + minD;
        }
      }
    }
    this.mesh.position.copy(next);
  }
}
