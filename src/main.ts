import './styles.css';
import * as THREE from 'three';
import { ARENA, ARENA_PROPS, CAMERA, CHARACTER_DEFAULT, MOTION, MOVEMENT, PLATES, SIM_STEP, type VisualMode } from './core/config';
import { angleDelta, clamp, damp } from './core/math';
import { applyViewport, computeViewport, type Viewport } from './core/viewport';
import { createCharacter, type Character } from './character/character';
import type { CharacterOptions } from './character/anatomy';
import { canSprint, speedOf, stepFacing, type MoveIntent, type SimWorld } from './sim/sim';
import { attackProgress, canStepNow, isAlive, isCommitted } from './sim/combat';
import { createDrill, playerOf, queuePlayerAttack, queuePlayerStep, resetDrill, stepDrill } from './sim/drill';
import { createWorld } from './render/world';
import { materials } from './render/materials';
import { createConstruct, type Construct } from './render/construct';
import { createTelegraph, type Telegraph } from './render/telegraph';
import { InputController } from './input/input';
import { createHud } from './ui/hud';
import { createMinimap, type MinimapCombatant } from './ui/minimap';
import { createNameplates, type PlateEntry } from './ui/nameplates';
import { createHub } from './ui/hub';
import { createLaboratory } from './ui/lab';
import { createSettings, loadControls, saveControls } from './ui/settings';

const canvas = document.getElementById('scene') as HTMLCanvasElement;
const stageElement = document.getElementById('stage') as HTMLElement;
const appElement = document.getElementById('app') as HTMLElement;
const hudElement = document.getElementById('hud') as HTMLElement;

if (!canvas || !stageElement) throw new Error('Missing game surface');

// The hub hides the HUD: an element at opacity 0 must not stay focusable or
// reachable by a screen reader. `inert` covers the whole panel.
hudElement.inert = true;

/* PvE sells the world; PvP protects readability. Selected by URL, never at runtime. */
const visualMode: VisualMode = new URLSearchParams(window.location.search).get('mode') === 'pvp' ? 'pvp' : 'pve';
const world = createWorld(canvas, visualMode);
world.setFraming('hub');
const hud = createHud();

const minimap = createMinimap();
hudElement.append(minimap.element);
const plates = createNameplates();
hudElement.append(plates.element);

/* The hub is a real state: the hero waits on the dais until the arena is chosen. */
type SceneState = 'hub' | 'play';
let sceneState: SceneState = 'hub';
stageElement.dataset.scene = 'hub';

const hub = createHub(visualMode, {
  onPlay: () => startPlay(),
  onCharacter: () => toggleLab(),
  onControls: () => toggleSettings(),
});
stageElement.append(hub.element);

const simWorld: SimWorld = {
  halfWidth: ARENA.halfWidth,
  halfDepth: ARENA.halfDepth,
  obstacles: ARENA_PROPS.map((prop) => ({
    x: prop.x,
    z: prop.z,
    hw: prop.w / 2,
    hh: prop.d / 2,
    h: prop.h,
  })),
};

const drill = createDrill(simWorld);
const player = playerOf(drill);
const actor = player.actor;

let options: CharacterOptions = {
  ...CHARACTER_DEFAULT,
  morphs: { ...CHARACTER_DEFAULT.morphs },
};

let character: Character = createCharacter(options);
world.scene.add(character.root);

/* ------------------------------------------------- combatant presentation */

interface EntityView {
  telegraph: Telegraph;
  construct: Construct | null;
}

const entities = new Map<string, EntityView>();
for (const combatant of drill.combatants) {
  const telegraph = createTelegraph(combatant.faction);
  world.scene.add(telegraph.group);

  let construct: Construct | null = null;
  if (combatant.id !== 'player') {
    construct = createConstruct(combatant.faction);
    world.scene.add(construct.root);
  }
  entities.set(combatant.id, { telegraph, construct });
}

interface VisualState {
  x: number;
  z: number;
  facing: number;
}

const previous = new Map<string, VisualState>();
const visual = new Map<string, VisualState>();
for (const combatant of drill.combatants) {
  previous.set(combatant.id, {
    x: combatant.actor.pos.x,
    z: combatant.actor.pos.z,
    facing: combatant.actor.facing,
  });
  visual.set(combatant.id, {
    x: combatant.actor.pos.x,
    z: combatant.actor.pos.z,
    facing: combatant.actor.facing,
  });
}

function syncVisual(): void {
  for (const combatant of drill.combatants) {
    const before = previous.get(combatant.id);
    const shown = visual.get(combatant.id);
    if (!before || !shown) continue;
    before.x = combatant.actor.pos.x;
    before.z = combatant.actor.pos.z;
    before.facing = combatant.actor.facing;
    shown.x = before.x;
    shown.z = before.z;
    shown.facing = before.facing;
  }
}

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

let controls = loadControls();
const input = new InputController(
  stageElement,
  {
    move: {
      base: document.getElementById('moveStick') as HTMLElement,
      knob: document.getElementById('moveKnob') as HTMLElement,
    },
    aim: {
      base: document.getElementById('aimStick') as HTMLElement,
      knob: document.getElementById('aimKnob') as HTMLElement,
    },
  },
  document.getElementById('sprintBtn') as HTMLElement,
  document.getElementById('attackBtn') as HTMLElement,
  controls,
);
input.setEnabled(false);
hud.setControls(controls.inverted);

let saveTimer = 0;
function persistControls(): void {
  if (saveTimer) window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    saveTimer = 0;
    saveControls(controls);
  }, 180);
}
window.addEventListener('pagehide', () => {
  if (!saveTimer) return;
  window.clearTimeout(saveTimer);
  saveTimer = 0;
  saveControls(controls);
});

const settings = createSettings(
  controls,
  (next) => {
    controls = next;
    input.setLayout(next);
    hud.setControls(next.inverted);
    persistControls();
  },
  () => setSettingsOpen(false),
);
stageElement.append(settings.element);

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
  onClose: () => setLabOpen(false),
});

stageElement.append(lab.element);

function setLabOpen(next: boolean): void {
  targetInspectYaw = 0;
  if (next) {
    if (settings.isOpen()) setSettingsOpen(false);
  }
  const opener =
    document.activeElement instanceof HTMLElement && !settings.element.contains(document.activeElement)
      ? document.activeElement
      : labToggle;
  lab.setOpen(next, next ? opener : null);
  input.cancel();
  input.setEnabled(!next && !settings.isOpen() && sceneState === 'play');
  if (next) hub.setOpen(false);
  else if (sceneState === 'hub' && !settings.isOpen()) hub.setOpen(true);
}

function toggleLab(): void {
  setLabOpen(!lab.isOpen());
}

function setSettingsOpen(next: boolean): void {
  if (next === settings.isOpen()) return;
  const opener =
    document.activeElement instanceof HTMLElement && !lab.element.contains(document.activeElement)
      ? document.activeElement
      : controlsToggle;
  if (next && lab.isOpen()) setLabOpen(false);
  settings.setOpen(next, next ? opener : null);
  input.cancel();
  input.setEnabled(!next && !lab.isOpen() && sceneState === 'play');
  if (next) hub.setOpen(false);
  else if (sceneState === 'hub' && !lab.isOpen()) hub.setOpen(true);
}

function toggleSettings(): void {
  setSettingsOpen(!settings.isOpen());
}

let aimAngleNow: number | null = null;

function startPlay(): void {
  if (sceneState === 'play') return;
  settings.setOpen(false);
  lab.setOpen(false);
  input.cancel();
  input.setEnabled(true);
  resetDrill(drill);
  sceneState = 'play';
  stageElement.dataset.scene = 'play';
  actor.facing = Math.PI;
  syncVisual();
  world.setFraming('play');
  world.follow(new THREE.Vector3(player.anchor.x, 0, player.anchor.z), 1, true);
  hintClock = 0;
  hud.setTouchHint(true);
  hud.setDowned(null);
  hudElement.inert = false;
  refreshMinimap();
  hub.setOpen(false);
}

function backToHub(): void {
  if (sceneState === 'hub') return;
  settings.setOpen(false);
  lab.setOpen(false);
  input.cancel();
  input.setEnabled(false);
  resetDrill(drill);
  sceneState = 'hub';
  stageElement.dataset.scene = 'hub';
  actor.pos.x = 0;
  actor.pos.z = 0;
  actor.vel.x = 0;
  actor.vel.z = 0;
  actor.facing = 0;
  syncVisual();
  world.setFraming('hub');
  world.follow(new THREE.Vector3(0, 0, 0), 1, true);
  hud.setDowned(null);
  hudElement.inert = true;
  hub.setOpen(true);
}

const controlsToggle = document.getElementById('controlsToggle');
controlsToggle?.addEventListener('click', toggleSettings);

const labToggle = document.getElementById('labToggle');
labToggle?.addEventListener('click', toggleLab);

window.addEventListener('keydown', (event) => {
  // `key` fallback: some embedded browsers and remote keyboards omit `code`.
  const target = event.target instanceof Element ? event.target : null;
  const typing = !!target?.closest('input, textarea, select, [contenteditable="true"]');
  if (!typing && !event.repeat && (event.code === 'KeyC' || event.key.toLowerCase() === 'c')) {
    toggleLab();
  }
  if (!event.repeat && (event.code === 'Escape' || event.key === 'Escape')) {
    if (settings.isOpen()) setSettingsOpen(false);
    else if (lab.isOpen()) setLabOpen(false);
    else if (sceneState === 'play') backToHub();
  }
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
let debugClock = 0;
let inspectYaw = 0;
let targetInspectYaw = 0;

const pointerRaycaster = new THREE.Raycaster();
const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.95);
const ndc = new THREE.Vector2();
const aimPoint = new THREE.Vector3();
/* Written in place: pointer aim is sampled every frame and must not allocate. */
const aimDirection = { x: 0, z: 0 };

function aimFromPointer(clientX: number, clientY: number): boolean {
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1) return false;
  ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
  pointerRaycaster.setFromCamera(ndc, world.camera);
  if (!pointerRaycaster.ray.intersectPlane(aimPlane, aimPoint)) return false;
  const dx = aimPoint.x - actor.pos.x;
  const dz = aimPoint.z - actor.pos.z;
  if (Math.hypot(dx, dz) < 0.35) return false;
  aimDirection.x = dx;
  aimDirection.z = dz;
  return true;
}

/* -------------------------------------------------------------------- loop */

let lastTime = performance.now();
let accumulator = 0;
let fpsAverage = 60;
let frameMs = 1000 / 60;
let hudClock = 0;
let hintClock = 0;
let fallBlend = 0;
/* Presentation only: the body follows the simulation, it never changes it. */
let stepBlend = 0;
let bodyLean = 0;

const cameraTarget = new THREE.Vector3(actor.pos.x, 0, actor.pos.z);
const projected = new THREE.Vector3();
/* Rewritten in place every frame; the simulation copies what it needs. */
const frameIntent: MoveIntent = { x: 0, z: 0, sprint: false, throttle: 1 };
const plateEntries: PlateEntry[] = [];

/* Presentation state is allocated once and rewritten in place. */
const plateByCombatant = new Map<string, PlateEntry>();
const minimapCombatants: MinimapCombatant[] = drill.combatants.map(() => ({
  faction: 'enemy',
  x: 0,
  z: 0,
  facing: 0,
  hp: 0,
  maxHp: 1,
  alive: false,
  phase: 'idle',
  progress: 0,
}));
const minimapState = { combatants: minimapCombatants };

function plateFor(id: string): PlateEntry {
  let entry = plateByCombatant.get(id);
  if (!entry) {
    entry = {
      id,
      name: '',
      faction: 'enemy',
      hp: 0,
      maxHp: 1,
      phase: 'idle',
      progress: 0,
      alive: true,
      downed: 0,
      x: 0,
      y: 0,
      visible: false,
    };
    plateByCombatant.set(id, entry);
  }
  return entry;
}

function refreshMinimap(): void {
  for (let index = 0; index < minimapCombatants.length; index += 1) {
    const combatant = drill.combatants[index];
    const entry = minimapCombatants[index];
    entry.faction = combatant.faction;
    entry.x = combatant.actor.pos.x;
    entry.z = combatant.actor.pos.z;
    entry.facing = combatant.actor.facing;
    entry.hp = combatant.actor.hp;
    entry.maxHp = combatant.actor.maxHp;
    entry.alive = isAlive(combatant);
    entry.phase = combatant.attack.phase;
    entry.progress = attackProgress(combatant);
  }
  minimap.draw(minimapState);
}

function resize(): void {
  const view: Viewport = computeViewport(window.innerWidth, window.innerHeight);
  viewportRef.current = view;
  applyViewport(view, appElement);
  world.resize(view.stage.w, view.stage.h);
}

let resizeQueued = false;
function queueResize(): void {
  if (resizeQueued) return;
  resizeQueued = true;
  requestAnimationFrame(() => {
    resizeQueued = false;
    resize();
  });
}
window.addEventListener('resize', queueResize);
// Mobile browsers report the final size only after the rotation settles.
window.addEventListener('orientationchange', () => setTimeout(queueResize, 120));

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
  const settingsOpen = settings.isOpen();
  const inHub = sceneState === 'hub';
  const playable = !labOpen && !settingsOpen && !inHub;
  world.setFraming(labOpen ? 'inspect' : sceneState);

  const wantHub = inHub && !labOpen && !settingsOpen;
  if (wantHub !== hub.isOpen()) hub.setOpen(wantHub);

  let aimX = 0;
  let aimZ = 0;
  let hasAim = false;
  // Steering the body is a separate question from where the next shot goes: a
  // resting aim stick keeps its direction for the shot, not for the run.
  let aimHeld = false;

  if (playable) {
    if (snapshot.aim) {
      aimX = snapshot.aim.x;
      aimZ = snapshot.aim.z;
      hasAim = Math.hypot(aimX, aimZ) > 0.08;
      aimHeld = hasAim;
    } else if (snapshot.pointer && aimFromPointer(snapshot.pointer.clientX, snapshot.pointer.clientY)) {
      aimX = aimDirection.x;
      aimZ = aimDirection.z;
      hasAim = true;
      aimHeld = true;
    }
  }

  aimAngleNow = hasAim ? Math.atan2(aimX, aimZ) : null;

  // A press is queued once per frame; the drill decides whether the step is legal.
  if (playable && snapshot.step) queuePlayerStep(drill);

  // Automatic here means the held input repeats the swing as soon as the actor
  // can swing. The angle is always the manual one; no target is ever chosen.
  if (playable && (snapshot.attackPressed || snapshot.attackHeld)) {
    queuePlayerAttack(drill, aimAngleNow);
  }

  const intent = frameIntent;
  intent.x = playable ? snapshot.moveX : 0;
  intent.z = playable ? snapshot.moveZ : 0;
  intent.sprint = playable ? snapshot.sprint : false;
  intent.throttle = snapshot.throttle;

  if (playable) {
    accumulator += dt;
    let steps = 0;
    while (accumulator >= SIM_STEP && steps < 5) {
      for (const combatant of drill.combatants) {
        const before = previous.get(combatant.id);
        if (!before) continue;
        before.x = combatant.actor.pos.x;
        before.z = combatant.actor.pos.z;
        before.facing = combatant.actor.facing;
      }
      if (!isCommitted(player.attack.phase) && isAlive(player)) {
        if (aimHeld && aimAngleNow !== null) {
          stepFacing(actor, aimAngleNow, SIM_STEP);
        } else if (Math.hypot(intent.x, intent.z) > 0.2) {
          // Without a manual aim the body turns into the run: the player is the
          // character, not a puppet sliding sideways.
          stepFacing(actor, Math.atan2(intent.x, intent.z), SIM_STEP, MOVEMENT.moveTurn);
        }
      }
      stepDrill(drill, intent, SIM_STEP, simWorld);
      accumulator -= SIM_STEP;
      steps += 1;
    }
    if (steps === 5) accumulator = 0;

    const alpha = Math.max(0, Math.min(1, accumulator / SIM_STEP));
    for (const combatant of drill.combatants) {
      const before = previous.get(combatant.id);
      const shown = visual.get(combatant.id);
      if (!before || !shown) continue;
      shown.x = before.x + (combatant.actor.pos.x - before.x) * alpha;
      shown.z = before.z + (combatant.actor.pos.z - before.z) * alpha;
      shown.facing = before.facing + angleDelta(before.facing, combatant.actor.facing) * alpha;
    }
  } else {
    // A paused scene must not accumulate simulation debt, and the hero keeps the
    // last rendered position instead of snapping back by one step.
    accumulator = 0;
  }

  const playerShown = visual.get('player') as VisualState;
  const playerAlive = isAlive(player);

  const moving = Math.hypot(intent.x, intent.z) > 0.2 || speedOf(actor) > 0.3;
  if (moving && !labOpen) targetInspectYaw = 0;
  inspectYaw += (targetInspectYaw - inspectYaw) * damp(labOpen ? 10 : 7, dt);

  fallBlend += ((playerAlive ? 0 : 1) - fallBlend) * damp(9, dt);
  stepBlend += ((actor.stepTime > 0 && playable ? 1 : 0) - stepBlend) * damp(20, dt);

  // Lateral speed in the body's own frame drives the roll: hard cuts are visible
  // in the shoulders before they are visible in the position.
  const rightX = Math.cos(playerShown.facing);
  const rightZ = -Math.sin(playerShown.facing);
  const lateral = actor.vel.x * rightX + actor.vel.z * rightZ;
  const leanTarget = playable
    ? clamp(-lateral * MOTION.lateralLean, -MOTION.leanLimit, MOTION.leanLimit)
    : 0;
  bodyLean += (leanTarget - bodyLean) * damp(MOTION.leanLambda, dt);

  character.root.position.set(playerShown.x, 0, playerShown.z);
  // During inspection the model faces the camera and ignores movement facing.
  character.root.rotation.y = labOpen ? inspectYaw : playerShown.facing + inspectYaw;
  character.root.rotation.z = fallBlend * 1.3 + bodyLean;
  character.setLocomotion(playerAlive ? speedOf(actor) : 0, actor.sprinting, dt, stepBlend);
  character.setAttack(playerAlive ? player.attack.phase : 'idle', attackProgress(player));
  // setAttack owns the pitch; the step is added on top, fast and small.
  character.root.rotation.x += MOTION.stepPitch * stepBlend;

  cameraTarget.set(playerShown.x, 0, playerShown.z);
  world.follow(cameraTarget, dt);

  facingMarker.visible = playable && playerAlive;
  playerRing.visible = playable && playerAlive;

  facingMarker.position.set(
    playerShown.x + Math.sin(playerShown.facing + inspectYaw) * 0.92,
    0.07,
    playerShown.z + Math.cos(playerShown.facing + inspectYaw) * 0.92,
  );
  facingMarker.rotation.y = playerShown.facing + inspectYaw;
  playerRing.position.set(playerShown.x, 0.025, playerShown.z);

  /* Telegraphs, constructs and plates in one pass: phase and progress are read
     once per combatant and shared by every presentation that depends on them. */
  world.camera.updateMatrixWorld();
  const stage = viewportRef.current.stage;
  // The hub is the hero's stage: no construct and no frozen telegraph there.
  const showCombatant = !inHub;
  plateEntries.length = 0;

  for (const combatant of drill.combatants) {
    const entity = entities.get(combatant.id);
    const shown = visual.get(combatant.id);
    if (!entity || !shown) continue;
    const alive = isAlive(combatant);
    const phase = combatant.attack.phase;
    const progress = attackProgress(combatant);

    // The telegraph uses the committed simulation facing, never the interpolated one:
    // the area shown is the area the hit test will use on this frame's step.
    const isPlayer = combatant.id === 'player';
    entity.telegraph.update(
      shown.x,
      shown.z,
      combatant.actor.facing,
      phase,
      progress,
      alive && showCombatant,
      isPlayer ? (aimAngleNow ?? combatant.actor.facing) : undefined,
      isPlayer && playable && alive,
    );

    if (entity.construct) {
      entity.construct.root.visible = showCombatant;
      entity.construct.root.position.set(shown.x, 0, shown.z);
      entity.construct.root.rotation.y = shown.facing;
      entity.construct.update(alive, phase, progress, speedOf(combatant.actor), dt);
    }

    /* World-space plate for allies and enemies: the phase is always named. */
    if (!showCombatant || combatant.faction === 'player') continue;
    projected.set(shown.x, PLATES.anchor, shown.z).project(world.camera);
    const entry = plateFor(combatant.id);
    entry.name = combatant.name;
    entry.faction = combatant.faction;
    entry.hp = combatant.actor.hp;
    entry.maxHp = combatant.actor.maxHp;
    entry.phase = phase;
    entry.progress = progress;
    entry.alive = alive;
    entry.downed = combatant.downed;
    entry.x = (projected.x * 0.5 + 0.5) * stage.w;
    // Keep the plate inside the stage: never under the top bar or off the top edge.
    entry.y = Math.max(
      PLATES.topInset,
      Math.min(stage.h - PLATES.bottomInset, (-projected.y * 0.5 + 0.5) * stage.h),
    );
    entry.visible =
      projected.z < 1 &&
      projected.x > -PLATES.cullX &&
      projected.x < PLATES.cullX &&
      projected.y > -PLATES.cullY &&
      projected.y < PLATES.cullY;
    plateEntries.push(entry);
  }

  /* Two bodies standing together would print two plates on the same pixels:
     lift the later one by one plate box, never above the top bar. */
  const plateWidth = PLATES.width * viewportRef.current.ui;
  const plateStep = (PLATES.height + PLATES.gap) * viewportRef.current.ui;
  for (let i = 0; i < plateEntries.length; i += 1) {
    const base = plateEntries[i];
    if (!base.visible) continue;
    for (let j = i + 1; j < plateEntries.length; j += 1) {
      const stack = plateEntries[j];
      if (!stack.visible) continue;
      if (Math.abs(stack.x - base.x) >= plateWidth) continue;
      if (Math.abs(stack.y - base.y) >= plateStep) continue;
      stack.y = Math.max(PLATES.topInset, base.y - plateStep);
    }
  }
  plates.update(plateEntries);

  world.render();

  hud.setAttack(player.attack.phase, attackProgress(player), player.attack.cooldown);
  hud.setDowned(playerAlive ? null : player.downed);
  // Readiness is a per-frame contract: the recovery window is shorter than the
  // vitals cadence, and a throttled indicator would lag the input it describes.
  // The setter only touches the DOM when a flag changes.
  hud.setTraversal(canStepNow(player), canSprint(actor));

  hudClock += dt;
  if (hudClock > 0.09) {
    hudClock = 0;
    hud.setVitals(actor.hp, actor.maxHp, actor.stamina);
    hud.setPerf(fpsAverage, frameMs);
    if (playable) refreshMinimap();
  }

  hintClock += dt;
  if (hintClock > 7 || moving) hud.setTouchHint(false);

  debugClock += dt;
  if (debugVisible && debugClock >= 0.2) {
    debugClock = 0;
    const info = world.info();
    hud.setDebug(
      [
        `fps        ${fpsAverage.toFixed(0)} (${frameMs.toFixed(1)} ms)`,
        `draw calls ${info.drawCalls}`,
        `triangoli  ${info.triangles.toLocaleString('it-IT')}`,
        `pos        ${actor.pos.x.toFixed(2)}, ${actor.pos.z.toFixed(2)}`,
        `vel        ${speedOf(actor).toFixed(2)} m/s`,
        `stamina    ${actor.stamina.toFixed(0)}`,
        `passo      ${actor.stepTime > 0 ? 'attivo' : actor.stepCooldown > 0 ? `${actor.stepCooldown.toFixed(2)} s` : 'pronto'}`,
        `attacco    ${player.attack.phase}`,
        `vita       ${actor.hp.toFixed(0)}/${actor.maxHp}`,
        `alleati    ${drill.combatants.filter((c) => c.faction === 'ally' && isAlive(c)).length}`,
        `nemici     ${drill.combatants.filter((c) => c.faction === 'enemy' && isAlive(c)).length}`,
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
  drill,
  combatants: () => drill.combatants,
  attack: (angle?: number) => queuePlayerAttack(drill, angle ?? actor.facing),
  reset: () => resetDrill(drill),
  state: () => sceneState,
  controls: () => controls,
  settings: () => settings.isOpen(),
  enterArena: () => startPlay(),
  exitArena: () => backToHub(),
};
(window as unknown as { __projectgame: typeof debugApi }).__projectgame = debugApi;
