import * as THREE from "three";
import { cloneCentered } from "../assets/loaders";
import { makeMaterial } from "../core/materials";

export class Coin {
  readonly mesh: THREE.Object3D;
  collected = false;
  private readonly baseY: number;
  private readonly phase: number;

  constructor(pos: THREE.Vector3, proto: THREE.Object3D | null = null) {
    this.mesh =
      proto !== null
        ? cloneCentered(proto)
        : new THREE.Mesh(
            new THREE.CylinderGeometry(0.35, 0.35, 0.08, 16),
            makeMaterial(0xffd23d),
          );
    this.mesh.position.copy(pos);
    this.baseY = pos.y;
    this.phase = Math.random() * Math.PI * 2;
  }

  update(dt: number, t: number): void {
    this.mesh.rotation.y += dt * 3;
    this.mesh.position.y = this.baseY + Math.sin(t * 3 + this.phase) * 0.15;
  }
}
