import * as THREE from "three";
import { CONFIG } from "../core/config";

/**
 * Follow-камера от третьего лица (ТЗ §4.1): смещение за спиной,
 * экспоненциальное сглаживание, raycast-откат при препятствиях.
 * Yaw зафиксирован на 0 — камера стоит на +Z и смотрит вдоль −Z.
 */
export class FollowCamera {
  readonly camera: THREE.PerspectiveCamera;
  private readonly current = new THREE.Vector3();
  private initialized = false;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, aspect, 0.1, 200);
  }

  setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  snapTo(target: THREE.Vector3): void {
    this.current.copy(this.desiredPosition(target));
    this.initialized = true;
    this.camera.position.copy(this.current);
    this.camera.lookAt(this.lookTarget(target));
  }

  update(dt: number, target: THREE.Vector3, obstacles: THREE.Object3D[]): void {
    const look = this.lookTarget(target);
    const desired = this.desiredPosition(target);
    const dir = desired.clone().sub(look);
    const distance = dir.length();
    dir.normalize();

    // Откат камеры, между ней и игроком что-то есть.
    let finalDistance = distance;
    const ray = new THREE.Raycaster(look, dir, 0, distance);
    const hits = ray.intersectObjects(obstacles, true);
    if (hits.length > 0) {
      finalDistance = Math.max(hits[0].distance - CONFIG.camera.margin, 1.2);
    }

    const finalPosition = look.clone().addScaledVector(dir, finalDistance);
    if (!this.initialized) {
      this.current.copy(finalPosition);
      this.initialized = true;
    } else {
      const k = 1 - Math.exp(-CONFIG.camera.damping * dt);
      this.current.lerp(finalPosition, k);
    }

    this.camera.position.copy(this.current);
    this.camera.lookAt(look);
  }

  private desiredPosition(target: THREE.Vector3): THREE.Vector3 {
    const o = CONFIG.camera.offset;
    return new THREE.Vector3(target.x + o.x, target.y + o.y, target.z + o.z);
  }

  private lookTarget(target: THREE.Vector3): THREE.Vector3 {
    return new THREE.Vector3(target.x, target.y + CONFIG.camera.lookHeight, target.z);
  }
}
