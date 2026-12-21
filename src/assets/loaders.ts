import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { ASSETS, gltfUrl } from "./manifest";

export type LoadedAssets = {
  scenes: Map<string, THREE.Object3D>;
  animations: Map<string, THREE.AnimationClip[]>;
  missing: string[];
};

/**
 * Загрузка gltf из public/. Отсутствующий файл — не ошибка:
 * уезжает в `missing`, сущности получают процедурный фолбэк (ТЗ §7 S4).
 */
export async function loadAssets(
  onProgress?: (done: number, total: number) => void,
): Promise<LoadedAssets> {
  const loader = new GLTFLoader();
  const draco = new DRACOLoader();
  // Декодер тянется с CDN только если модель реально Draco-сжатая.
  draco.setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.5.7/");
  loader.setDRACOLoader(draco);

  const scenes = new Map<string, THREE.Object3D>();
  const animations = new Map<string, THREE.AnimationClip[]>();
  const missing: string[] = [];
  const gltfAssets = ASSETS.filter((a) => a.file.endsWith(".gltf"));
  let done = 0;

  await Promise.all(
    gltfAssets.map(async (a) => {
      try {
        const gltf = await loader.loadAsync(gltfUrl(a.id));
        scenes.set(a.id, gltf.scene);
        animations.set(a.id, gltf.animations);
      } catch {
        missing.push(a.id);
      }
      done += 1;
      onProgress?.(done, gltfAssets.length);
    }),
  );

  return { scenes, animations, missing };
}

/** Клон, отцентрованный по bbox — сущности ставятся позицией центра. */
export function cloneCentered(proto: THREE.Object3D): THREE.Object3D {
  const clone = proto.clone(true);
  const box = new THREE.Box3().setFromObject(clone);
  const center = box.getCenter(new THREE.Vector3());
  clone.position.sub(center);
  const holder = new THREE.Group();
  holder.add(clone);
  return holder;
}

/** Клон, растянутый ровно на заданный размер (тайлы платформ). */
export function cloneFittedToSize(proto: THREE.Object3D, size: THREE.Vector3): THREE.Object3D {
  const box = new THREE.Box3().setFromObject(proto);
  const dims = box.getSize(new THREE.Vector3());
  const holder = cloneCentered(proto);
  holder.scale.set(size.x / dims.x, size.y / dims.y, size.z / dims.z);
  return holder;
}
