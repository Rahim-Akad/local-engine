import RAPIER from "@dimforge/rapier3d-compat";
import { CONFIG } from "../core/config";

/** Init rapier и физический мир с гравитацией из конфига (ТЗ §3, §4.4). */
export async function createWorld(): Promise<RAPIER.World> {
  await RAPIER.init();
  return new RAPIER.World({ x: 0, y: CONFIG.physics.gravity, z: 0 });
}
