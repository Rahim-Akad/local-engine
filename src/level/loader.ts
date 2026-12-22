import * as THREE from "three";
import RAPIER from "@dimforge/rapier3d-compat";
import type { LevelSpec, EnemySpec } from "./schema";
import { cloneCentered, cloneFittedToSize, type LoadedAssets } from "../assets/loaders";
import { makeMaterial } from "../core/materials";
import { quality } from "../core/quality";
import { Coin } from "../entities/coin";
import { Checkpoint } from "../entities/checkpoint";
import { Enemy } from "../entities/enemy";
import { Goal } from "../entities/goal";
import { Spring } from "../entities/spring";
import { MovingPlatform } from "../entities/platform";

export type LevelObjects = {
  group: THREE.Group;
  obstacles: THREE.Object3D[];
  spawn: THREE.Vector3;
  boundsMinY: number;
  coins: Coin[];
  checkpoints: Checkpoint[];
  enemies: Enemy[];
  springs: Spring[];
  platforms: MovingPlatform[];
  goal: Goal;
  dispose(): void;
};

const mulberry32 = (seed: number): (() => number) => {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** 2D-расстояние от точки до отрезка [a→b] в плоскости xz (коридор маршрута). */
function segDist2D(x: number, z: number, a: number[], b: number[]): number {
  const ax = a[0];
  const az = a[2];
  const bx = b[0];
  const bz = b[2];
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  let t = 0;
  if (len2 > 0) t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
  return Math.hypot(x - (ax + dx * t), z - (az + dz * t));
}

const protoForEnemy = (
  assets: LoadedAssets,
  spec: EnemySpec,
): THREE.Object3D | null => {
  if (spec.type === "flyer") return assets.scenes.get("Bee") ?? null;
  if (spec.type === "spiker") return assets.scenes.get("SpikyBall") ?? null;
  return assets.scenes.get("Crab") ?? null;
};

/** Тени ставятся всем мешам внутри группы: gltf-клоны — группы, flag на родителе ничего не даёт. */
const setShadow = (root: THREE.Object3D, cast: boolean, receive: boolean): void => {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = cast;
      m.receiveShadow = receive;
    }
  });
};

/** Разброс пропсов по большим платформам + облака в небе (детерминированный seed). */
function scatterProps(
  group: THREE.Group,
  assets: LoadedAssets,
  spec: LevelSpec,
  seed: number,
  world: RAPIER.World,
  bodies: { body: RAPIER.RigidBody; collider: RAPIER.Collider }[],
  obstacles: THREE.Object3D[],
): void {
  const rnd = mulberry32(seed * 7919 + 13);
  const propProtos = [assets.scenes.get("Tree"), assets.scenes.get("Rock_1")].filter(
    (p): p is THREE.Object3D => p !== undefined,
  );
  const grassProto = assets.scenes.get("Grass_1");
  const cloudProto = assets.scenes.get("Cloud_1");

  for (const box of spec.boxes) {
    if (box.size[0] < 4 || box.size[2] < 4) continue;
    const topY = box.pos[1] + box.size[1] / 2;
    const count =
      quality.propDensity < 1
        ? Math.round(rnd() * 2 * quality.propDensity)
        : Math.max(1, Math.round(rnd() * 2 * quality.propDensity));
    for (let i = 0; i < count; i++) {
      const proto =
        propProtos.length > 0 ? propProtos[Math.floor(rnd() * propProtos.length)] : null;
      const p = proto ?? grassProto ?? null;
      if (!p) break;
      const prop = cloneCentered(p);
      prop.scale.setScalar(0.7);
      const half = new THREE.Box3().setFromObject(prop).getSize(new THREE.Vector3()).multiplyScalar(0.5);
      // центральная колония свободна: там бег и камера
      const span = Math.max(box.size[0] / 2 - half.x - 0.6 - 2.0, 0);
      const side = rnd() < 0.5 ? -1 : 1;
      const x = box.pos[0] + side * (2.0 + rnd() * span);
      const z = box.pos[2] + (rnd() * 2 - 1) * Math.max(box.size[2] / 2 - half.z - 0.6, 0);
      // коридор маршрута (guide) свободен: бот и игрок идут по полилинии, коллайдер дерева его перекроет
      if (spec.guide && spec.guide.length > 1) {
        let onRoute = false;
        for (let s = 0; s < spec.guide.length - 1 && !onRoute; s++) {
          const a = spec.guide[s].at;
          const b = spec.guide[s + 1].at;
          onRoute = segDist2D(x, z, a, b) < 2.2;
        }
        if (onRoute) continue;
      }
      prop.position.set(x, topY + half.y, z);
      setShadow(prop, quality.shadows, quality.shadows);
      group.add(prop);
      // Пропсы — твёрдые: герой и камера не проходят сквозь деревья и камни.
      const pbox = new THREE.Box3().setFromObject(prop);
      const pc = pbox.getCenter(new THREE.Vector3());
      const ph = pbox.getSize(new THREE.Vector3()).multiplyScalar(0.5);
      const pbody = world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed().setTranslation(pc.x, pc.y, pc.z),
      );
      bodies.push({
        body: pbody,
        collider: world.createCollider(RAPIER.ColliderDesc.cuboid(ph.x, ph.y, ph.z), pbody),
      });
      obstacles.push(prop);
    }
  }

  if (cloudProto) {
    for (let i = 0; i < 3; i++) {
      const cloud = cloneCentered(cloudProto);
      cloud.position.set((rnd() * 2 - 1) * 14, 9 + rnd() * 4, (rnd() * 2 - 1) * 14);
      group.add(cloud);
    }
  }
}

/** Собирает уровень из JSON-спека: меши + коллайдеры + сущности. */
export function buildLevel(
  world: RAPIER.World,
  spec: LevelSpec,
  assets: LoadedAssets,
  seed = 1,
): LevelObjects {
  const group = new THREE.Group();
  const obstacles: THREE.Object3D[] = [];
  const bodies: { body: RAPIER.RigidBody; collider: RAPIER.Collider }[] = [];
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];

  const grassProto = assets.scenes.get("Cube_Grass_Single") ?? null;
  const dirtProto = assets.scenes.get("Cube_Dirt_Single") ?? null;

  for (const box of spec.boxes) {
    const size = new THREE.Vector3(...box.size);
    const proto = box.color === 9068351 ? dirtProto : grassProto;
    let mesh: THREE.Object3D;
    if (proto !== null) {
      mesh = cloneFittedToSize(proto, size);
    } else {
      const geo = new THREE.BoxGeometry(size.x, size.y, size.z);
      ownedGeos.push(geo);
      const mat = makeMaterial(box.color);
      ownedMats.push(mat);
      mesh = new THREE.Mesh(geo, mat);
    }
    mesh.position.set(box.pos[0], box.pos[1], box.pos[2]);
    setShadow(mesh, quality.shadows, quality.shadows);
    group.add(mesh);
    obstacles.push(mesh);

    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(box.pos[0], box.pos[1], box.pos[2]),
    );
    const collider = world.createCollider(
      RAPIER.ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2),
      body,
    );
    bodies.push({ body, collider });
  }

  const platforms = spec.platforms.map(
    (p) => new MovingPlatform(world, p, assets.scenes.get("Bridge_Modular") ?? null),
  );
  for (const platform of platforms) group.add(platform.mesh);

  const springs = spec.springs.map(
    (s) => new Spring(new THREE.Vector3(...s), assets.scenes.get("Bouncer") ?? null),
  );
  for (const spring of springs) group.add(spring.mesh);

  const coins = spec.coins.map(
    (c) => new Coin(new THREE.Vector3(...c), assets.scenes.get("Coin") ?? null),
  );
  for (const coin of coins) {
    coin.mesh.scale.setScalar(0.5);
    group.add(coin.mesh);
  }

  const checkpoints = spec.checkpoints.map(
    (c) => new Checkpoint(new THREE.Vector3(...c)),
  );
  for (const checkpoint of checkpoints) group.add(checkpoint.mesh);

  const enemies = spec.enemies.map(
    (e) => new Enemy(e, protoForEnemy(assets, e)),
  );
  for (const enemy of enemies) {
    group.add(enemy.mesh);
    setShadow(enemy.mesh, quality.shadows, false);
    enemy.attachPhysics(world);
  }

  const goal = new Goal(new THREE.Vector3(...spec.goal), assets.scenes.get("Goal_Flag") ?? null);
  group.add(goal.mesh);

  scatterProps(group, assets, spec, seed, world, bodies, obstacles);

  return {
    group,
    obstacles,
    spawn: new THREE.Vector3(...spec.spawn),
    boundsMinY: spec.bounds.minY,
    coins,
    checkpoints,
    enemies,
    springs,
    platforms,
    goal,
    dispose(): void {
      for (const platform of platforms) platform.dispose(world);
      for (const enemy of enemies) enemy.disposePhysics();
      for (const { body, collider } of bodies) {
        world.removeCollider(collider, true);
        world.removeRigidBody(body);
      }
      // Диспоузим только то, что создали сами: gltf-прототипы переиспользуются.
      for (const geo of ownedGeos) geo.dispose();
      for (const mat of ownedMats) mat.dispose();
      group.removeFromParent();
    },
  };
}
