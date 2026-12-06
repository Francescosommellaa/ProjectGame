import './styles.css';
import * as THREE from 'three';
import { ARENA, ARENA_PROPS, CAMERA, CHARACTER_DEFAULT, SIM_STEP, type VisualMode } from './core/config';
import { damp } from './core/math';
import { applyViewport, computeViewport, type Viewport } from './core/viewport';
import { createCharacter, type Character } from './character/character';
import type { CharacterOptions } from './character/anatomy';
import { canSprint, createActor, speedOf, stepActor, stepFacing, type SimWorld } from './sim/sim';
import { createWorld } from './render/world';
import { materials } from './render/materials';
import { InputController } from './input/input';
import { createHud } from './ui/hud';
import { createLaboratory } from './ui/lab';

const canvas = document.getElementById('scene') as HTMLCanvasElement;
const stageElement = document.getElementById('stage') as HTMLElement;
const appElement = document.getElementById('app') as HTMLElement;

if (!canvas || !stageElement) throw new Error('Missing game surface');

/* PvE sells the world; PvP protects readability. Selected by URL, never at runtime. */
const visualMode: VisualMode = new URLSearchParams(window.location.search).get('mode') === 'pvp' ? 'pvp' : 'pve';
const world = createWorld(canvas, visualMode);
const hud = createHud();

const simWorld: SimWorld = {
  halfWidth: ARENA.halfWidth,
  halfDepth: ARENA.halfDepth,
  obstacles: ARENA_PROPS.map((prop) => ({ x: prop.x, z: prop.z, hw: prop.w / 2, hh: prop.d / 2 })),
};

const actor = createActor(simWorld, 0, 4.2);
actor.facing = Math.PI;

let options: CharacterOptions = {
  ...CHARACTER_DEFAULT,
  morphs: { ...CHARACTER_DEFAULT.morphs },
};

let character: Character = createCharacter(options);
world.scene.add(character.root);

/* ------------------------------------------------------------ presentation */

const facingMarker = new THREE.Mesh(
  new THREE.ConeGeometry(0.095, 0.3, 4),
  materials.get('metal', 0xe3c98d),
);
facingMarker.rotation.x = Math.PI / 2;
facingMarker.castShadow = false;
world.scene.add(facingMarker);

const playerRing = new THREE.Mesh(
  new THREE.RingGeometry(0.42, 0.48, 36),
  materials.get('metal', 0xdfe6c8),
);
playerRing.rotation.x = -Math.PI / 2;
playerRing.position.y = 0.025;
world.scene.add(playerRing);

/* ------------------------------------------------------------------- input */

const input = new InputController(
  stageElement,
  document.getElementById('joystick') as HTMLElement,
  document.getElementById('joystickKnob') as HTMLElement,
  document.getElementById('sprintBtn') as HTMLElement,
);

const lab = createLaboratory(options, {
  onChange(next) {
    const structural =
      next.sex !== options.sex ||
      next.build !== options.build ||
      next.face !== options.face ||
      next.hair !== options.hair ||
      next.skin !== options.skin ||
      next.hairColor !== options.hairColor ||
      next.eyeColor !== options.eyeColor;

    options = next;

    if (structural) {
      rebuildCharacter(options);
    } else {
      character.setMorphs(options.morphs);
    }
  },
  onRotate(degrees) {
    targetInspectYaw = (degrees * Math.PI) / 180;
  },
});

stageElement.append(lab.element);

function toggleLab(): void {
  targetInspectYaw = 0;
  lab.setOpen(!lab.isOpen());
}

const labToggle = document.getElementById('labToggle');
labToggle?.addEventListener('click', toggleLab);

window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyC' && !event.repeat) toggleLab();
  if (event.code === 'F3' && !event.repeat) {
    event.preventDefault();
    debugVisible = !debugVisible;
    if (!debugVisible) hud.setDebug(null);
  }
});

/* ------------------------------------------------------------------- state */

const viewportRef = { current: computeViewport(window.innerWidth, window.innerHeight) };
applyViewport(viewportRef.current, appElement);
world.resize(viewportRef.current.stage.w, viewportRef.current.stage.h);
world.follow(new THREE.Vector3(actor.pos.x, 0, actor.pos.z), 1, true);

let debugVisible = new URLSearchParams(window.location.search).has('debug');
let inspectYaw = 0;
let targetInspectYaw = 0;

const pointerRaycaster = new THREE.Raycaster();
const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.95);
const ndc = new THREE.Vector2();
const aimPoint = new THREE.Vector3();

function aimFromPointer(clientX: number, clientY: number): { x: number; z: number } | null {
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1) return null;
  ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
  pointerRaycaster.setFromCamera(ndc, world.camera);
  if (!pointerRaycaster.ray.intersectPlane(aimPlane, aimPoint)) return null;
  const dx = aimPoint.x - actor.pos.x;
  const dz = aimPoint.z - actor.pos.z;
  if (Math.hypot(dx, dz) < 0.35) return null;
  return { x: dx, z: dz };
}

/* -------------------------------------------------------------------- loop */

let lastTime = performance.now();
let accumulator = 0;
let fpsAverage = 60;
let frameMs = 1000 / 60;
let hudClock = 0;
let hintClock = 0;

const previousPos = { x: actor.pos.x, z: actor.pos.z };
const visualPos = { x: actor.pos.x, z: actor.pos.z };
const cameraTarget = new THREE.Vector3(actor.pos.x, 0, actor.pos.z);

function resize(): void {
  const view = computeViewport(window.innerWidth, window.innerHeight);
  viewportRef.current = view;
  applyViewport(view, appElement);
  world.resize(view.stage.w, view.stage.h);
}

window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 120));

function rebuildCharacter(next: CharacterOptions): void {
  const position = character.root.position.clone();
  const rotation = character.root.rotation.y;
  world.scene.remove(character.root);
  character.dispose();
  character = createCharacter(next);
  character.root.position.copy(position);
  character.root.rotation.y = rotation;
  world.scene.add(character.root);
  lab.setReadout(readout(character));
}

function readout(current: Character): string {
  const stats = current.stats;
  return [
    `triangoli  ${stats.triangles.toLocaleString('it-IT')}`,
    `vertici    ${stats.vertices.toLocaleString('it-IT')}`,
    `ossa       ${stats.bones}`,
    `draw call  ${stats.drawCalls}`,
    `altezza    ${stats.height.toFixed(2)} m`,
  ].join('\n');
}

lab.setReadout(readout(character));

function frame(now: number): void {
  const rawDelta = (now - lastTime) / 1000;
  lastTime = now;
  const dt = Math.min(0.1, Math.max(0, rawDelta));

  frameMs += ((rawDelta * 1000 || 16.7) - frameMs) * 0.1;
  // FPS and frame time come from the same sample so the HUD can never contradict itself.
  fpsAverage = 1000 / Math.max(frameMs, 0.1);

  const snapshot = input.snapshot();
  const labOpen = lab.isOpen();
  world.setFraming(labOpen ? 'inspect' : 'play');

  let aimX = 0;
  let aimZ = 0;
  let hasAim = false;

  if (!labOpen) {
    if (snapshot.touchAim) {
      aimX = snapshot.touchAim.x;
      aimZ = snapshot.touchAim.z;
      hasAim = Math.hypot(aimX, aimZ) > 0.08;
    } else if (snapshot.pointer) {
      const direction = aimFromPointer(snapshot.pointer.clientX, snapshot.pointer.clientY);
      if (direction) {
        aimX = direction.x;
        aimZ = direction.z;
        hasAim = true;
      }
    }
  }

  const moveX = labOpen ? 0 : snapshot.moveX;
  const moveZ = labOpen ? 0 : snapshot.moveZ;
  const sprint = labOpen ? false : snapshot.sprint;

  previousPos.x = actor.pos.x;
  previousPos.z = actor.pos.z;

  accumulator += dt;
  let steps = 0;
  while (accumulator >= SIM_STEP && steps < 5) {
    previousPos.x = actor.pos.x;
    previousPos.z = actor.pos.z;
    stepActor(actor, { x: moveX, z: moveZ, sprint }, SIM_STEP, simWorld);
    if (hasAim) stepFacing(actor, Math.atan2(aimX, aimZ), SIM_STEP);
    accumulator -= SIM_STEP;
    steps += 1;
  }
  if (steps === 5) accumulator = 0;

  const alpha = accumulator / SIM_STEP;
  visualPos.x = previousPos.x + (actor.pos.x - previousPos.x) * alpha;
  visualPos.z = previousPos.z + (actor.pos.z - previousPos.z) * alpha;

  const moving = Math.hypot(moveX, moveZ) > 0.2 || speedOf(actor) > 0.3;
  if (moving && !labOpen) targetInspectYaw = 0;
  inspectYaw += (targetInspectYaw - inspectYaw) * damp(labOpen ? 10 : 7, dt);

  character.root.position.set(visualPos.x, 0, visualPos.z);
  // During inspection the model faces the camera and ignores movement facing.
  character.root.rotation.y = labOpen ? inspectYaw : actor.facing + inspectYaw;
  character.setLocomotion(speedOf(actor), actor.sprinting, dt);

  cameraTarget.set(visualPos.x, 0, visualPos.z);
  world.follow(cameraTarget, dt);

  facingMarker.position.set(
    visualPos.x + Math.sin(actor.facing + inspectYaw) * 0.92,
    0.07,
    visualPos.z + Math.cos(actor.facing + inspectYaw) * 0.92,
  );
  facingMarker.rotation.y = actor.facing + inspectYaw;
  playerRing.position.set(visualPos.x, 0.025, visualPos.z);

  world.render();

  hudClock += dt;
  if (hudClock > 0.09) {
    hudClock = 0;
    hud.setVitals(actor.hp, actor.maxHp, actor.stamina);
    hud.setPerf(fpsAverage, frameMs);
    hud.setSprintAvailable(canSprint(actor));
  }

  hintClock += dt;
  if (hintClock > 7 || moving) hud.setTouchHint(false);

  if (debugVisible) {
    const info = world.info();
    hud.setDebug(
      [
        `fps        ${fpsAverage.toFixed(0)} (${frameMs.toFixed(1)} ms)`,
        `draw calls ${info.drawCalls}`,
        `triangoli  ${info.triangles.toLocaleString('it-IT')}`,
        `pos        ${actor.pos.x.toFixed(2)}, ${actor.pos.z.toFixed(2)}`,
        `vel        ${speedOf(actor).toFixed(2)} m/s`,
        `stamina    ${actor.stamina.toFixed(0)}`,
        `sprint     ${actor.sprinting ? 'attivo' : canSprint(actor) ? 'pronto' : 'recupero'}`,
        `mesh       ${character.stats.triangles.toLocaleString('it-IT')} tri`,
        `camera     ${CAMERA.fov}° fissa`,
      ].join('\n'),
    );
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame((time) => {
  lastTime = time;
  frame(time);
});

const debugApi = {
  actor,
  character: () => character,
  options: () => options,
  rebuild: (next: CharacterOptions) => {
    options = next;
    rebuildCharacter(next);
    lab.sync(next);
  },
  world,
  simWorld,
  ARENA_PROPS,
};
(window as unknown as { __projectgame: typeof debugApi }).__projectgame = debugApi;
