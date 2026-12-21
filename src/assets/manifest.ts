// Asset-манифест — единственный источник правды по ассетам (ТЗ §5).
// Из него заполняется раздел «Ассеты» в CREDITS.md.
export type AssetEntry = {
  id: string;
  file: string; // путь в public/ ("" — процедурный ассет)
  author: string;
  license: string;
  source: string;
  role: string;
};

const QUATERNIUS = "Quaternius";
const PACK = "https://quaternius.com/packs/ultimateplatformer.html";
const CC0 = "CC0";

export const ASSETS: AssetEntry[] = [
  { id: "Character", file: "assets/gltf/Character.gltf", author: QUATERNIUS, license: CC0, source: PACK, role: "персонаж + анимации" },
  { id: "Crab", file: "assets/gltf/Crab.gltf", author: QUATERNIUS, license: CC0, source: PACK, role: "враг walker" },
  { id: "Bee", file: "assets/gltf/Bee.gltf", author: QUATERNIUS, license: CC0, source: PACK, role: "враг flyer" },
  { id: "SpikyBall", file: "assets/gltf/SpikyBall.gltf", author: QUATERNIUS, license: CC0, source: PACK, role: "враг spiker" },
  { id: "Coin", file: "assets/gltf/Coin.gltf", author: QUATERNIUS, license: CC0, source: PACK, role: "монета" },
  { id: "Goal_Flag", file: "assets/gltf/Goal_Flag.gltf", author: QUATERNIUS, license: CC0, source: PACK, role: "финишный флаг" },
  { id: "Bouncer", file: "assets/gltf/Bouncer.gltf", author: QUATERNIUS, license: CC0, source: PACK, role: "пружина" },
  { id: "Bridge_Modular", file: "assets/gltf/Bridge_Modular.gltf", author: QUATERNIUS, license: CC0, source: PACK, role: "движущаяся платформа" },
  { id: "Tree", file: "assets/gltf/Tree.gltf", author: QUATERNIUS, license: CC0, source: PACK, role: "пропс окружения" },
  { id: "Rock_1", file: "assets/gltf/Rock_1.gltf", author: QUATERNIUS, license: CC0, source: PACK, role: "пропс окружения" },
  { id: "Grass_1", file: "assets/gltf/Grass_1.gltf", author: QUATERNIUS, license: CC0, source: PACK, role: "пропс окружения" },
  { id: "Cloud_1", file: "assets/gltf/Cloud_1.gltf", author: QUATERNIUS, license: CC0, source: PACK, role: "облака" },
  { id: "Cube_Grass_Single", file: "assets/gltf/Cube_Grass_Single.gltf", author: QUATERNIUS, license: CC0, source: PACK, role: "тайл пола" },
  { id: "Cube_Dirt_Single", file: "assets/gltf/Cube_Dirt_Single.gltf", author: QUATERNIUS, license: CC0, source: PACK, role: "тайл стен" },
  { id: "sfx", file: "", author: "Local Engine (WebAudio)", license: CC0, source: "procedural", role: "SFX: jump/stomp/coin/damage/flag/respawn/spring" },
  { id: "music", file: "", author: "Local Engine (WebAudio)", license: CC0, source: "procedural", role: "музыка: 3 генеративных лупа" },
];

/** Относительный URL: работает при любом base (ТЗ §2, D6). */
export const gltfUrl = (id: string): string => `assets/gltf/${id}.gltf`;
