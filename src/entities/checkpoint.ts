import * as THREE from "three";
import { CONFIG } from "../core/config";
import { makeMaterial } from "../core/materials";

export class Checkpoint {
  readonly mesh: THREE.Group;
  active = false;
  private readonly pad: THREE.Mesh;

  constructor(pos: THREE.Vector3) {
    this.pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 0.6, 0.12, 24),
      makeMaterial(0x8899aa),
    );
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 1.2, 8),
      makeMaterial(0xdddddd),
    );
    pole.position.y = 0.6;
    this.mesh = new THREE.Group();
    this.mesh.add(this.pad, pole);
    this.mesh.position.copy(pos);
  }

  get position(): THREE.Vector3 {
    return this.mesh.position;
  }

  /**true если чекпоинт только что активирован касанием игрока. */
  activate(playerPos: THREE.Vector3): boolean {
    if (this.active) return false;
    if (this.mesh.position.distanceTo(playerPos) > CONFIG.entity.checkpointRadius) return false;
    this.active = true;
    (this.pad.material as THREE.MeshStandardMaterial).color.set(0x35d07f);
    return true;
  }
}
