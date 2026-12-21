import * as THREE from "three";
import RAPIER from "@dimforge/rapier3d-compat";
import { cloneFittedToSize } from "../assets/loaders";
import { makeMaterial } from "../core/materials";
import type { PlatformSpec } from "../level/schema";

/**
 * Движущаяся платформа: kinematic-тело на rapier, едет по waypoints
 * туда-обратно; delta — смещение за кадр (для переноса игрока, ТЗ §4.2).
 */
export class MovingPlatform {
  readonly mesh: THREE.Object3D;
  readonly body: RAPIER.RigidBody;
  readonly collider: RAPIER.Collider;
  readonly half: THREE.Vector3;
  readonly delta = new THREE.Vector3();
  private readonly waypoints: THREE.Vector3[];
  private readonly speed: number;
  private index = 0;
  private dir = 1;

  constructor(
    world: RAPIER.World,
    spec: PlatformSpec,
    proto: THREE.Object3D | null = null,
  ) {
    this.speed = spec.speed;
    this.half = new THREE.Vector3(spec.size[0] / 2, spec.size[1] / 2, spec.size[2] / 2);
    const size = new THREE.Vector3(...spec.size);
    this.mesh =
      proto !== null
        ? cloneFittedToSize(proto, size)
        : new THREE.Mesh(
            new THREE.BoxGeometry(size.x, size.y, size.z),
            makeMaterial(spec.color),
          );
    const start = spec.waypoints[0];
    this.mesh.position.set(start[0], start[1], start[2]);
    this.body = world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(start[0], start[1], start[2]),
    );
    this.collider = world.createCollider(
      RAPIER.ColliderDesc.cuboid(this.half.x, this.half.y, this.half.z),
      this.body,
    );
    this.waypoints = spec.waypoints.map((w) => new THREE.Vector3(w[0], w[1], w[2]));
  }

  get topY(): number {
    return this.mesh.position.y + this.half.y;
  }

  update(dt: number): void {
    const target = this.waypoints[this.index];
    const step = target.clone().sub(this.mesh.position);
    const dist = step.length();
    if (dist < 0.05) {
      let next = this.index + this.dir;
      if (next < 0 || next >= this.waypoints.length) {
        this.dir *= -1;
        next = this.index + this.dir;
      }
      this.index = next;
      return;
    }
    step.normalize().multiplyScalar(Math.min(this.speed * dt, dist));
    this.delta.copy(step);
    this.mesh.position.add(step);
    this.body.setNextKinematicTranslation({
      x: this.mesh.position.x,
      y: this.mesh.position.y,
      z: this.mesh.position.z,
    });
  }

  dispose(world: RAPIER.World): void {
    world.removeCollider(this.collider, true);
    world.removeRigidBody(this.body);
  }
}
