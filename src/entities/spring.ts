import * as THREE from "three";
import { cloneCentered } from "../assets/loaders";
import { makeMaterial } from "../core/materials";

/** Пружина-батут: подбрасывает игрока вверх (ТЗ §4.2). */
export class Spring {
  readonly mesh: THREE.Object3D;
  readonly topY: number;
  private squash = 0;

  constructor(pos: THREE.Vector3, proto: THREE.Object3D | null = null) {
    if (proto !== null) {
      this.mesh = cloneCentered(proto);
      const box = new THREE.Box3().setFromObject(this.mesh);
      this.topY = pos.y + box.max.y;
    } else {
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.5, 0.6, 0.25, 16),
        makeMaterial(0x445566),
      );
      base.position.y = 0.125;
      const top = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.55, 0.18, 16),
        makeMaterial(0x35d07f),
      );
      top.position.y = 0.45;
      const group = new THREE.Group();
      group.add(base, top);
      this.mesh = group;
      this.topY = pos.y + 0.54;
    }
    this.mesh.position.copy(pos);
  }

  get position(): THREE.Vector3 {
    return this.mesh.position;
  }

  hit(): void {
    this.squash = 0.2;
  }

  update(dt: number): void {
    if (this.squash > 0) {
      this.squash -= dt;
      const k = Math.max(this.squash, 0) / 0.2;
      this.mesh.scale.y = 1 - 0.5 * k;
    } else {
      this.mesh.scale.y = 1;
    }
  }
}
