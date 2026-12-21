import * as THREE from "three";
import { quality } from "./quality";

// Единая точка выбора материала: Standard на десктопе, Lambert на мобильном (ТЗ §7 S6).
export function makeMaterial(color: number): THREE.Material {
  return quality.standardMaterials
    ? new THREE.MeshStandardMaterial({ color })
    : new THREE.MeshLambertMaterial({ color });
}
