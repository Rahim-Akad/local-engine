import * as THREE from "three";
import { CONFIG } from "./core/config";
import { BUILD } from "./core/build";
import { quality } from "./core/quality";
import { Input } from "./core/input";
import { Run } from "./core/run";
import { loadRecords, saveBest, type Records } from "./core/records";
import { loadSettings, saveSettings, type Settings } from "./core/settings";
import { FollowCamera } from "./camera/follow";
import { Player } from "./entities/player";
import { PlayerVisual } from "./entities/playerVisual";
import type { Enemy } from "./entities/enemy";
import { buildLevel, type LevelObjects } from "./level/loader";
import { parseLevel, type LevelSpec } from "./level/schema";
import { loadAssets, type LoadedAssets } from "./assets/loaders";
import { ASSETS } from "./assets/manifest";
import { audio } from "./audio/engine";
import { Screens, type ScreenAction } from "./ui/screens";
import { TouchControls } from "./ui/touchControls";
import { t } from "./ui/strings";
import level1 from "./level/levels/level1.json";
import level2 from "./level/levels/level2.json";
import level3 from "./level/levels/level3.json";
import level4 from "./level/levels/level4.json";
import { createWorld } from "./physics/world";

const HUD_INTERVAL_MS = 500;
const UNLOCK_KEY = "le:unlocked";

type UiState = "menu" | "play" | "pause" | "result" | "settings";

declare global {
  interface Window {
    // Точка входа для автоматических тестов (S1+).
    __game?: {
      player: Player;
      input: Input;
      camera: THREE.Camera;
      run: Run;
      level: LevelObjects;
      audio: typeof audio;
      visual: PlayerVisual;
      uiState: () => UiState;
      settings: () => Settings;
      build: string;
      quality: { shadows: boolean; propDensity: number };
      freezeEnemies: (v?: boolean) => boolean;
      setPlayer: (x: number, y: number, z: number) => void;
      startLevel: (i: number) => void;
      gotoMenu: () => void;
      currentSpec: () => LevelSpec;
      unlocked: () => number;
      assetsMissing: () => number;
    };
  }
}

async function main(): Promise<void> {
  const hudEl = document.querySelector<HTMLElement>("#hud");
  const overlayEl = document.querySelector<HTMLElement>("#overlay");
  if (!hudEl || !overlayEl) throw new Error("#hud/#overlay не найдены в index.html");
  const hud: HTMLElement = hudEl;

  const renderer = new THREE.WebGLRenderer({ antialias: quality.antialias });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality.pixelRatioCap));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = quality.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1c2333);
  scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x30281c, 1.1));
  const sun = new THREE.DirectionalLight(0xfff2d9, 2.0);
  sun.position.set(6, 10, 4);
  sun.castShadow = quality.shadows;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -30;
  sun.shadow.camera.right = 30;
  sun.shadow.camera.top = 30;
  sun.shadow.camera.bottom = -30;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 80;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  const world = await createWorld();
  const specs: LevelSpec[] = [level1, level2, level3, level4].map(parseLevel);

  const totalAssets = ASSETS.filter((a) => a.file.endsWith(".gltf")).length;
  const assets: LoadedAssets = await loadAssets((done, total) => {
    hud.textContent = `${t("hud.assets")}: ${done}/${total}`;
  });

  let unlocked = Number(localStorage.getItem(UNLOCK_KEY) ?? 1);
  if (!Number.isFinite(unlocked) || unlocked < 1) unlocked = 1;
  unlocked = Math.min(Math.round(unlocked), specs.length);

  let records: Records = loadRecords();
  const settings: Settings = loadSettings();
  audio.setVolumes(settings.sfx, settings.music);

  let levelIndex = -1;
  let level: LevelObjects = buildLevel(world, specs[0], assets, 1);
  scene.add(level.group);

  const player = new Player(world, level.spawn);
  const visual = new PlayerVisual(
    assets.scenes.get("Character"),
    assets.animations.get("Character") ?? [],
  );
  scene.add(visual.root);
  if (quality.shadows) {
    visual.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true;
    });
  }

  const camera = new FollowCamera(window.innerWidth / window.innerHeight);
  camera.snapTo(player.position);

  const input = new Input();
  input.attach();

  const touchRoot = document.createElement("div");
  touchRoot.id = "touch";
  document.body.appendChild(touchRoot);
  input.attachTouch(new TouchControls(touchRoot));

  const run = new Run(level.spawn, specs[0].coins.length);
  let invulnUntilMs = -Infinity;
  let visualYaw = 0;
  let prevVelY = 0;
  let impulseSfxThisStep = false;
  let uiState: UiState = "menu";
  let settingsReturn: "menu" | "pause" = "menu";

  const screens = new Screens(overlayEl);

  function secs(v: number): string {
    return `${v.toFixed(1)} ${t("units.seconds")}`;
  }

  function gotoMenu(): void {
    uiState = "menu";
    records = loadRecords();
    screens.menu(
      unlocked,
      specs.length,
      specs.map((_, i) => (records[i] !== undefined ? secs(records[i]) : null)),
      BUILD,
    );
  }

  function startLevel(i: number): void {
    scene.remove(level.group);
    level.dispose();
    level = buildLevel(world, specs[i], assets, i + 1);
    scene.add(level.group);
    levelIndex = i;
    run.reset(level.spawn);
    player.reset(level.spawn);
    invulnUntilMs = -Infinity;
    visualYaw = 0;
    uiState = "play";
    screens.hide();
    audio.startMusic(i % 3);
  }

  function pauseGame(): void {
    run.pause();
    uiState = "pause";
    screens.pause();
  }

  function resumeGame(): void {
    run.resume();
    uiState = "play";
    screens.hide();
  }

  function die(): void {
    if (run.mode !== "play") return;
    const mode = run.die();
    audio.playSfx("respawn");
    if (mode === "gameover") {
      uiState = "result";
      screens.gameover({ timeSec: run.time, deaths: run.deaths });
      return;
    }
    player.reset(new THREE.Vector3(run.respawn.x, run.respawn.y, run.respawn.z));
  }

  function damage(e: Enemy, nowMs: number): void {
    if (run.mode !== "play") return;
    invulnUntilMs = nowMs + CONFIG.player.invulnTime * 1000;
    const p = player.position;
    const dir = new THREE.Vector3(p.x - e.position.x, 0, p.z - e.position.z);
    if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1);
    dir.normalize().multiplyScalar(CONFIG.player.knockbackSpeed);
    player.knockback(dir.x, dir.z, CONFIG.player.knockbackUp);
    audio.playSfx("damage");
    const mode = run.die();
    if (mode === "gameover") {
      uiState = "result";
      screens.gameover({ timeSec: run.time, deaths: run.deaths });
    }
  }

  function win(): void {
    if (run.mode !== "play") return;
    run.win();
    audio.playSfx("flag");
    unlocked = Math.max(unlocked, Math.min(levelIndex + 2, specs.length));
    localStorage.setItem(UNLOCK_KEY, String(unlocked));
    const newRecord = saveBest(levelIndex, run.time);
    records = loadRecords();
    uiState = "result";
    screens.win({
      timeSec: run.time,
      coins: run.coins,
      coinsTotal: level.coins.length,
      deaths: run.deaths,
      bestSec: records[levelIndex] ?? null,
      newRecord,
      hasNext: levelIndex + 1 < specs.length,
      nextLevel: levelIndex + 1,
    });
  }

  function openSettings(): void {
    settingsReturn = uiState === "pause" ? "pause" : "menu";
    uiState = "settings";
    screens.settings(settings);
  }

  function closeSettings(): void {
    if (settingsReturn === "pause") {
      uiState = "pause";
      screens.pause();
    } else {
      gotoMenu();
    }
  }

  function handleAction(a: ScreenAction): void {
    switch (a.kind) {
      case "start-level":
      case "next-level":
        startLevel(a.level);
        break;
      case "resume":
        resumeGame();
        break;
      case "restart":
        startLevel(levelIndex);
        break;
      case "menu":
        gotoMenu();
        break;
      case "open-settings":
        openSettings();
        break;
      case "close-settings":
        closeSettings();
        break;
      case "settings-change":
        settings[a.key] = a.value;
        saveSettings(settings);
        if (a.key === "sfx" || a.key === "music") {
          audio.setVolumes(settings.sfx, settings.music);
        }
        break;
    }
  }

  screens.onAction(handleAction);

  const zeroCarry = new THREE.Vector3();
  let enemiesFrozen = false;

  function computeCarry(p: THREE.Vector3): THREE.Vector3 {
    for (const pl of level.platforms) {
      const onTop =
        Math.abs(p.x - pl.mesh.position.x) < pl.half.x + 0.5 &&
        Math.abs(p.z - pl.mesh.position.z) < pl.half.z + 0.5 &&
        p.y - pl.topY > 0.45 &&
        p.y - pl.topY < 0.95;
      if (onTop) return pl.delta;
    }
    return zeroCarry;
  }

  function updateEntities(dt: number, t: number): void {
    for (const coin of level.coins) if (!coin.collected) coin.update(dt, t);
    for (const enemy of level.enemies)
      if (enemy.alive && !enemiesFrozen) {
        enemy.update(dt, player.position);
        enemy.syncPhysics();
      }
    // Расталкивание врагов между собой (D25): иначе краб и пчела складываются в одну кучу.
    for (let i = 0; i < level.enemies.length; i++) {
      for (let j = i + 1; j < level.enemies.length; j++) {
        const a = level.enemies[i];
        const b = level.enemies[j];
        if (!a.alive || !b.alive || enemiesFrozen) continue;
        const dx = b.position.x - a.position.x;
        const dz = b.position.z - a.position.z;
        const d = Math.hypot(dx, dz);
        const minD = 0.95;
        if (d < minD && d > 1e-4 && Math.abs(a.position.y - b.position.y) < 1.2) {
          const nx = dx / d;
          const nz = dz / d;
          const push = (minD - d) / 2;
          a.position.x -= nx * push;
          a.position.z -= nz * push;
          b.position.x += nx * push;
          b.position.z += nz * push;
        }
      }
    }
    for (const spring of level.springs) spring.update(dt);
  }

  function checkInteractions(nowMs: number): void {
    const p = player.position;
    const vel = player.velocity;

    if (p.y < level.boundsMinY) {
      die();
      return;
    }
    for (const coin of level.coins) {
      if (!coin.collected && coin.mesh.position.distanceTo(p) < CONFIG.entity.coinRadius) {
        coin.collected = true;
        coin.mesh.visible = false;
        run.addCoin();
        audio.playSfx("coin");
      }
    }
    for (const checkpoint of level.checkpoints) {
      if (checkpoint.activate(p)) {
        run.respawn = {
          x: checkpoint.position.x,
          y: checkpoint.position.y,
          z: checkpoint.position.z,
        };
      }
    }
    for (const spring of level.springs) {
      const dxz = Math.hypot(spring.position.x - p.x, spring.position.z - p.z);
      const dy = p.y - spring.topY;
      if (dxz < 0.8 && vel.y <= 0.5 && dy > -0.4 && dy < 0.6) {
        player.impulseY(CONFIG.entity.springPower);
        spring.hit();
        impulseSfxThisStep = true;
        audio.playSfx("spring");
      }
    }
    for (const e of level.enemies) {
      if (!e.alive) continue;
      const dxz = Math.hypot(e.position.x - p.x, e.position.z - p.z);
      const dy = p.y - e.position.y;
      if (dxz < CONFIG.entity.stompRadius && dy > 0.45 && vel.y < -0.5) {
        if (e.stompable) {
          e.kill();
          player.impulseY(
            input.jumpHeld ? CONFIG.player.stompBounceHeld : CONFIG.player.stompBounce,
          );
          impulseSfxThisStep = true;
          audio.playSfx("stomp");
        } else if (nowMs >= invulnUntilMs) {
          damage(e, nowMs);
        }
      } else if (
        dxz < CONFIG.entity.enemyHitRadius &&
        Math.abs(dy) < CONFIG.entity.enemyHitHeight &&
        nowMs >= invulnUntilMs
      ) {
        damage(e, nowMs);
      }
    }
    if (level.goal.position.distanceTo(p) < CONFIG.entity.goalRadius) win();
  }

  window.__game = {
    player,
    input,
    camera: camera.camera,
    run,
    audio,
    visual,
    uiState: () => uiState,
    settings: () => settings,
    build: BUILD,
    quality: { shadows: quality.shadows, propDensity: quality.propDensity },
    freezeEnemies: (v?: boolean) => (v === undefined ? enemiesFrozen : (enemiesFrozen = v)),
    get level() {
      return level;
    },
    setPlayer: (x, y, z) => player.reset(new THREE.Vector3(x, y, z)),
    startLevel,
    gotoMenu,
    currentSpec: () => specs[levelIndex >= 0 ? levelIndex : 0],
    unlocked: () => unlocked,
    assetsMissing: () => assets.missing.length,
  };

  window.addEventListener("keydown", (e) => {
    audio.resume();
    if (e.code === "Escape" || e.code === "KeyP") {
      if (uiState === "play") pauseGame();
      else if (uiState === "pause") resumeGame();
      else if (uiState === "settings") closeSettings();
      return;
    }
    if (uiState === "menu") {
      const m = /^Digit([1-9])$/.exec(e.code);
      if (m) {
        const idx = Number(m[1]) - 1;
        if (idx < unlocked) startLevel(idx);
      }
      return;
    }
    if (uiState === "result") {
      if (e.code === "KeyR") startLevel(levelIndex);
      else if (e.code === "KeyM") gotoMenu();
    } else if (uiState === "pause" && e.code === "KeyM") {
      gotoMenu();
    }
  });
  window.addEventListener("pointerdown", () => audio.resume(), { once: true });

  window.addEventListener("resize", () => {
    camera.setAspect(window.innerWidth / window.innerHeight);
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  gotoMenu();

  const fixedDt = CONFIG.physics.fixedDt;
  let last = performance.now();
  let accumulator = 0;
  let frames = 0;
  let fpsMark = last;

  renderer.setAnimationLoop((now: number) => {
    const frameDt = Math.min((now - last) / 1000, 0.25);
    last = now;
    accumulator += frameDt;

    const moveDir = new THREE.Vector3();
    while (accumulator >= fixedDt) {
      if (levelIndex >= 0 && run.mode === "play") {
        impulseSfxThisStep = false;
        for (const pl of level.platforms) pl.update(fixedDt);
        const carry = computeCarry(player.position);
        const axis = input.axis();
        moveDir.set(axis.x, 0, axis.z);
        player.update(fixedDt, now, moveDir, {
          sprint: input.sprint(),
          jumpPressEdge: input.consumeJumpPress(),
          jumpHeld: input.jumpHeld,
          jumpCutEdge: input.consumeCutEdge(),
          carry,
          speedScale: settings.sensitivity,
        });
        const velY = player.velocity.y;
        if (!impulseSfxThisStep && velY > 5 && prevVelY <= 5) audio.playSfx("jump");
        prevVelY = velY;
        world.step();
        run.tick(fixedDt);
        updateEntities(fixedDt, now / 1000);
        checkInteractions(now);
      }
      accumulator -= fixedDt;
    }

    // Визуал: анимации и ориентация — от скорости и состояния игрока (ТЗ §7 S4).
    const vel = player.velocity;
    const speed = Math.hypot(vel.x, vel.z);
    if (speed > 0.5) {
      const targetYaw = Math.atan2(vel.x, vel.z);
      let delta = targetYaw - visualYaw;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      visualYaw += delta * Math.min(1, frameDt * 10);
    }
    visual.update(frameDt, { speed, grounded: player.isGrounded, rising: vel.y > 0.5 }, visualYaw);
    visual.syncPosition(player.position);
    visual.root.visible = now >= invulnUntilMs || Math.floor(now / 120) % 2 === 0;

    camera.update(frameDt, player.position, level.obstacles);
    renderer.render(scene, camera.camera);

    frames += 1;
    if (now - fpsMark >= HUD_INTERVAL_MS) {
      const fps = Math.round((frames * 1000) / (now - fpsMark));
      frames = 0;
      fpsMark = now;
      hud.textContent =
        `FPS: ${fps}\n` +
        `${t("hud.level")}: ${levelIndex + 1}   ${t("hud.coins")}: ${run.coins}/${level.coins.length}   ` +
        `${t("hud.lives")}: ${run.lives}   ${t("hud.time")}: ${secs(run.time)}\n` +
        `${t("hud.assets")}: ${totalAssets - assets.missing.length}/${totalAssets}   ${t("hud.grounded")}: ${player.isGrounded}\n` +
        `${t("hud.build")}: ${BUILD}`;
    }
  });
}

main().catch((error: unknown) => {
  const hud = document.querySelector<HTMLElement>("#hud");
  if (hud) hud.textContent = `BOOT ERROR: ${String(error)}`;
  console.error(error);
});
