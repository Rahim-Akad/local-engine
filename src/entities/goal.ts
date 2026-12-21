import * as THREE from "three";
import { cloneCentered } from "../assets/loaders";
import { makeMaterial } from "../core/materials";

export class Goal {
  readonly mesh: THREE.Object3D;

  constructor(pos: THREE.Vector3, proto: THREE.Object3D | null = null) {
    if (proto !== null) {
      this.mesh = cloneCentered(proto);
    } else {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 2, 8),
        makeMaterial(0xeeeeee),
      );
      pole.position.y = 1;
      const flag = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.5, 0.05),
        makeMaterial(0xe33c3c),
      );
      flag.position.set(0.45, 1.7, 0);
      const group = new THREE.Group();
      group.add(pole, flag);
      this.mesh = group;
    }
    this.mesh.position.copy(pos);
  }

  get position(): THREE.Vector3 {
    return this.mesh.position;
  }
}
