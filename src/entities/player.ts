import * as THREE from "three";
import RAPIER from "@dimforge/rapier3d-compat";
import { CONFIG } from "../core/config";

export type PlayerOpts = {
  sprint: boolean;
  jumpPressEdge: boolean; // сырой press прыжка с прошлого update
  jumpHeld: boolean;
  jumpCutEdge: boolean; // кнопка отпущена в этом кадре
  carry?: THREE.Vector3; // смещение движущейся платформы под ногами
  speedScale: number; // чувствительность из настроек (ТЗ §7 S5)
};

/**
 * Персонаж: kinematic-капсула на rapier character controller
 * (autostep + snap-to-ground, ТЗ §3). Гравитация и прыжок — на стороне игры.
 */
export class Player {
  readonly body: RAPIER.RigidBody;
  readonly collider: RAPIER.Collider;
  // KinematicCharacterController не реэкспортируется из корня пакета — берём тип из World.
  private readonly controller: ReturnType<RAPIER.World["createCharacterController"]>;
  private readonly vel = new THREE.Vector3();
  private grounded = false;
  private coyoteUntilMs = -Infinity;
  private bufferUntilMs = -Infinity;
  private jumpActive = false;

  constructor(world: RAPIER.World, spawn: THREE.Vector3) {
    const p = CONFIG.player;
    this.body = world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(spawn.x, spawn.y, spawn.z),
    );
    this.collider = world.createCollider(
      RAPIER.ColliderDesc.capsule(p.halfHeight, p.radius),
      this.body,
    );
    this.controller = world.createCharacterController(p.kccOffset);
    this.controller.enableAutostep(p.autostepHeight, 0.1, true);
    this.controller.enableSnapToGround(p.snapToGround);
  }

  get position(): THREE.Vector3 {
    const t = this.body.translation();
    return new THREE.Vector3(t.x, t.y, t.z);
  }

  get velocity(): THREE.Vector3 {
    return this.vel.clone();
  }

  get isGrounded(): boolean {
    return this.grounded;
  }

  reset(pos: THREE.Vector3): void {
    this.body.setTranslation({ x: pos.x, y: pos.y, z: pos.z }, true);
    this.vel.set(0, 0, 0);
    this.grounded = false;
    this.coyoteUntilMs = -Infinity;
    this.bufferUntilMs = -Infinity;
    this.jumpActive = false;
  }

  /** Сырой импульс по вертикали: стомп-батут, пружина. */
  impulseY(v: number): void {
    this.vel.y = v;
  }

  /** Отбрасывание после урона (ТЗ §4.1). */
  knockback(dirX: number, dirZ: number, up: number): void {
    this.vel.x = dirX;
    this.vel.z = dirZ;
    this.vel.y = up;
  }

  update(dt: number, nowMs: number, moveDir: THREE.Vector3, opts: PlayerOpts): void {
    const p = CONFIG.player;

    // Горизонталь: разгон/торможение к целевой скорости; в воздухе — слабее.
    const speed =
      (opts.sprint ? p.sprintSpeed : p.runSpeed) * (opts.speedScale ?? 1);
    const accel = p.accelGround * (this.grounded ? 1 : p.accelAirFactor);
    this.vel.x = approach(this.vel.x, moveDir.x * speed, accel * dt);
    this.vel.z = approach(this.vel.z, moveDir.z * speed, accel * dt);

    // Вертикаль: на земле гасим, в воздухе интегрируем гравитацию.
    if (this.grounded && this.vel.y <= 0) this.vel.y = 0;
    else this.vel.y += CONFIG.physics.gravity * dt;

    // Прыжок: coyote time + jump buffer (ТЗ §4.1). Буфер хранится в игроке:
    // press в воздухе «съедается» при приземлении, а не в первом же кадре после press.
    if (opts.jumpPressEdge) this.bufferUntilMs = nowMs + CONFIG.player.jumpBuffer * 1000;
    if (nowMs <= this.bufferUntilMs && (this.grounded || nowMs <= this.coyoteUntilMs)) {
      this.vel.y = p.jumpSpeed;
      this.bufferUntilMs = -Infinity;
      this.grounded = false;
      this.coyoteUntilMs = -Infinity;
      this.jumpActive = true;
    }
    // Variable height: раннее отпускание режет подъём один раз.
    if (opts.jumpCutEdge && this.jumpActive && this.vel.y > 0) {
      this.vel.y *= p.jumpCutFactor;
      this.jumpActive = false;
    }
    if (!opts.jumpHeld && this.vel.y <= 0) this.jumpActive = false;

    // Движение через KCC: desired delta → computed movement → next kinematic pos.
    // carry — смещение платформы под ногами, чтобы игрока «переносило» вместе с ней.
    const carry = opts.carry;
    const pos = this.body.translation();
    this.controller.computeColliderMovement(this.collider, {
      x: this.vel.x * dt + (carry?.x ?? 0),
      y: this.vel.y * dt + (carry?.y ?? 0),
      z: this.vel.z * dt + (carry?.z ?? 0),
    });
    const mv = this.controller.computedMovement();
    this.body.setNextKinematicTranslation({
      x: pos.x + mv.x,
      y: pos.y + mv.y,
      z: pos.z + mv.z,
    });

    const wasGrounded = this.grounded;
    this.grounded = this.controller.computedGrounded();
    if (this.grounded) {
      // coyote-окно отсчитывается от момента потери опоры
      this.coyoteUntilMs = nowMs + CONFIG.player.coyoteTime * 1000;
      if (this.vel.y < 0) this.vel.y = 0;
    } else if (wasGrounded) {
      this.coyoteUntilMs = nowMs + CONFIG.player.coyoteTime * 1000;
    }
  }
}

function approach(current: number, target: number, maxDelta: number): number {
  const delta = target - current;
  if (Math.abs(delta) <= maxDelta) return target;
  return current + Math.sign(delta) * maxDelta;
}
