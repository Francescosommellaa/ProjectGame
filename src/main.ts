import './styles.css';
import * as THREE from 'three';
import { CAMERA, CHARACTER_DEFAULT, MOTION, MOVEMENT, PLATES, PVP, SIM_STEP } from './core/config';
import { angleDelta, clamp, damp } from './core/math';
import { applyViewport, computeViewport, type Viewport } from './core/viewport';
import { createCharacter, type Character } from './character/character';
import type { CharacterOptions } from './character/anatomy';
import { canSprint, speedOf, stepFacing, type MoveIntent } from './sim/sim';
import { weaponById } from './sim/weapons';
import { attackProgress, canStepNow, isAlive, isCommitted } from './sim/combat';
import { EMBERHOLD } from './sim/map';
import { queuePlayerAttack } from './sim/skirmish';
import {
  bombActionFor,
  createPvpMatch,
  enemyIntelAllowed,
  exitRequiresPenalty,
  isMatchOver,
  playerOf,
  resetPvpMatch,
  roleOfFaction,
  scoreForRole,
  stepPvpMatch,
  type CombatantStats,
  type PvpMatch,
  type RoundPhase,
} from './sim/pvp';
import type { TeamId } from './sim/teams';
import { clearAfkExpiry, createAfkState, resetAfk, stepAfk } from './core/afk';
import { canSee, isConcealed } from './sim/visibility';
import { createWorld } from './render/world';
import { materials } from './render/materials';
import { createConstruct, type Construct } from './render/construct';
import { createTelegraph, type Telegraph } from './render/telegraph';
import { createSpawnBarriers } from './render/spawnBarriers';
import { createTalisman, TALISMAN_TINT, type Talisman } from './render/talisman';
import { createCardView, type CardMode } from './render/card';
import { createBombFx } from './render/bombFx';
import { createBombAudio } from './render/bombAudio';
import { CARD, bombFeedback, spatialPan, talismanState, type TalismanState } from './sim/bomb';
import { InputController } from './input/input';
import { createHud } from './ui/hud';
import { createMinimap, type MinimapCombatant } from './ui/minimap';
import { createNameplates, type PlateEntry } from './ui/nameplates';
import { createHub } from './ui/hub';
import { createArmory } from './ui/armory';
import { createLaboratory } from './ui/lab';
import { createSettings, loadControls, saveControls } from './ui/settings';
import { createBuyPanel } from './ui/buy';
import { createAfkWarning, createPauseMenu } from './ui/pause';
import { createMatchEnd, type MatchEndView } from './ui/matchEnd';
import {
  loadPenaltyRecord,
  nextPenalty,
  penaltyMinutesForStrike,
  remainingWait,
  savePenaltyRecord,
} from './core/penalties';
import { isStandalone, canPlay, installInstructions, type BeforeInstallPromptEvent } from './pwa';

const canvas = document.getElementById('scene') as HTMLCanvasElement;
const stageElement = document.getElementById('stage') as HTMLElement;
const appElement = document.getElementById('app') as HTMLElement;
const hudElement = document.getElementById('hud') as HTMLElement;

if (!canvas || !stageElement) throw new Error('Missing game surface');

// The hub hides the HUD: an element at opacity 0 must not stay focusable or
// reachable by a screen reader. `inert` covers the whole panel.
hudElement.inert = true;

const world = createWorld(canvas, 'pvp');
world.setFraming('hub');
const hud = createHud();
const buyPanel = createBuyPanel();
const stageEl = document.getElementById('stage');
if (stageEl) stageEl.append(buyPanel.element);

/** Emberhold is the only map: data, collision, sight and navigation in one place. */
const map = EMBERHOLD;
const minimap = createMinimap(map);
hudElement.append(minimap.element);
const plates = createNameplates();
hudElement.append(plates.element);

/* The hub is a real state: the hero waits at the attacker gate until play. */
type SceneState = 'hub' | 'play';
let sceneState: SceneState = 'hub';
stageElement.dataset.scene = 'hub';

const hub = createHub({
  onPlay: () => startPlay(),
  onCharacter: () => toggleLab(),
  onArmory: () => toggleArmory(),
  onControls: () => toggleSettings(),
  onFullscreen: () => requestFullscreenMode(),
  onInstall: () => requestInstallMode(),
});

stageElement.append(hub.element);
window.setTimeout(() => {
  (hub.element.querySelector('.hub-action.primary') as HTMLButtonElement | null)?.focus();
}, 0);

const match = createPvpMatch(map);
const player = playerOf(match);
const actor = player.actor;
// The hub is a real scene: the hero waits on the dais, not at the match spawn.
actor.pos.x = map.hub.x;
actor.pos.z = map.hub.z;
actor.facing = 0;

/* ------------------------------------------------ competitive discipline */

/* One record per browser profile: abandons never reset, waits do. */
let penaltyRecord = loadPenaltyRecord();
let settingsFromPause = false;
const afkState = createAfkState();

const menuToggle = document.getElementById('menuToggle');

const PHASE_LABEL: Readonly<Record<RoundPhase, string>> = Object.freeze({
  preparation: 'Acquisti',
  combat: 'Combattimento',
  postPlant: 'Carta attivata',
  roundEnd: 'Fine round',
  sideSwap: 'Cambio lato',
  matchEnd: 'Fine partita',
});

const WIN_REASON_LABEL: Readonly<Record<string, string>> = Object.freeze({
  'attackers eliminated': 'attaccanti eliminati',
  'defenders eliminated': 'difensori eliminati',
  'round time expired': 'tempo scaduto',
  'bomb defused': 'carta disinnescata',
  'bomb exploded': 'carta detonata',
});

/** Clock the top bar shows for the current phase. */
function roundClockText(current: PvpMatch): string {
  const seconds =
    current.phase === 'preparation'
      ? current.buyRemaining
      : current.phase === 'combat'
        ? current.roundRemaining
        : current.phase === 'postPlant'
          ? current.bomb.fuseRemaining
          : current.phaseTimer;
  const total = Math.max(0, Math.ceil(seconds));
  if (current.phase === 'preparation') return `${total}s`;
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** Result banner shown by the round overlay, or null when nothing ended. */
function roundOverlayText(current: PvpMatch): string | null {
  if (current.phase === 'roundEnd' && current.roundWinner) {
    const side = current.sides[current.roundWinner];
    const label = side === 'attack' ? 'Attaccanti vincono' : 'Difensori vincono';
    const reason = current.winReason ? WIN_REASON_LABEL[current.winReason] ?? current.winReason : '';
    return `${label}${reason ? ` · ${reason}` : ''}`;
  }
  if (current.phase === 'sideSwap') {
    return current.period === 'overtime' && current.overtimeRound === 0
      ? 'Overtime'
      : 'Cambio lato';
  }
  return null;
}

/** Builds the end-screen view from the frozen result and the per-player record. */
function matchEndView(): MatchEndView {
  const teamRows = (team: TeamId) =>
    match.skirmish.combatants
      .filter((combatant) => combatant.team === team)
      .map((combatant) => {
        const stats: CombatantStats = match.stats[combatant.id] ?? {
          kills: 0,
          deaths: 0,
          assists: 0,
        };
        return {
          id: combatant.id,
          name: combatant.name,
          kills: stats.kills,
          deaths: stats.deaths,
          assists: stats.assists,
          isPlayer: combatant.faction === 'player',
        };
      })
      .sort(
        (a, b) => b.kills - a.kills || a.deaths - b.deaths || a.name.localeCompare(b.name),
      );

  const teams = (['alpha', 'bravo'] as TeamId[]).map((team) => {
    const rows = teamRows(team);
    return {
      team,
      score: match.scores[team],
      kills: rows.reduce((total, row) => total + row.kills, 0),
      deaths: rows.reduce((total, row) => total + row.deaths, 0),
      assists: rows.reduce((total, row) => total + row.assists, 0),
      rows,
    };
  });

  return {
    won: match.winnerTeam === 'alpha',
    overtime: match.period === 'overtime',
    overtimeRounds: match.overtimeRound,
    scores: { ...match.scores },
    teams,
  };
}

const pause = createPauseMenu({
  onResume: () => setPauseOpen(false),
  onSettings: () => {
    settingsFromPause = true;
    setPauseOpen(false);
    setSettingsOpen(true);
  },
  onAbandon: () => abandonMatch('leave'),
  penalty: () => ({
    strikes: penaltyRecord.strikes,
    minutes: penaltyMinutesForStrike(penaltyRecord.strikes + 1),
  }),
});
stageElement.append(pause.element);

const afk = createAfkWarning(() => {
  resetAfk(afkState);
  afk.setRemaining(null);
});
stageElement.append(afk.element);

const matchEnd = createMatchEnd({
  onHub: () => backToHub(),
  onNewMatch: () => startNewMatch(),
});
stageElement.append(matchEnd.element);

menuToggle?.addEventListener('click', () => setPauseOpen(true));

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
  /** Weapon the arc was built for: a bought gun changes reach and cone. */
  weaponId: string;
}

const entities = new Map<string, EntityView>();
for (const combatant of match.skirmish.combatants) {
  const w = weaponById(combatant.weaponId);
  const telegraph = createTelegraph(combatant.faction, w.stats.reach, w.stats.halfAngle);
  world.scene.add(telegraph.group);

  let construct: Construct | null = null;
  if (combatant.id !== 'player') {
    construct = createConstruct(combatant.faction);
    world.scene.add(construct.root);
  }
  entities.set(combatant.id, { telegraph, construct, weaponId: combatant.weaponId });
}

interface VisualState {
  x: number;
  z: number;
  facing: number;
}

const previous = new Map<string, VisualState>();
const visual = new Map<string, VisualState>();
for (const combatant of match.skirmish.combatants) {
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
  for (const combatant of match.skirmish.combatants) {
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
  materials.get('metal', 0xffd24a),
);
facingMarker.rotation.x = Math.PI / 2;
facingMarker.castShadow = false;
world.scene.add(facingMarker);

/* Site markers for A/B card sites, each with its permanent talisman. */
const talismans = new Map<'A' | 'B', Talisman>();
const siteRings = new Map<'A' | 'B', THREE.MeshStandardMaterial>();
for (const site of map.sites) {
  const group = new THREE.Group();
  group.position.set(site.x, 0, site.z);
  // Own material: the zone ring follows its device state, so the sites cannot
  // share one colour through the material cache.
  const ringMat = materials
    .get('emissive', site.id === 'A' ? 0x4ad9e8 : 0xff7a5a, site.id === 'A' ? 0x4ad9e8 : 0xff7a5a)
    .clone();
  siteRings.set(site.id, ringMat);
  const ring = new THREE.Mesh(new THREE.RingGeometry(site.r - 0.35, site.r, 48), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  group.add(ring);
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(9, 14, 24, 0.34)';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.font = 'bold 38px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(site.id, 32, 32);
  }
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
  sprite.scale.set(1.5, 1.5, 1);
  // Off the plinth: the letter marks the site zone, it must not hide the device.
  sprite.position.set(site.r * 0.72, 2.1, site.r * 0.72);
  group.add(sprite);
  // The permanent site device: the only thing that can activate the card.
  const talisman = createTalisman(site.id);
  group.add(talisman.root);
  talismans.set(site.id, talisman);
  world.scene.add(group);
}

const playerRing = new THREE.Mesh(
  new THREE.RingGeometry(0.42, 0.48, 36),
  materials.get('metal', 0xffffff),
);
playerRing.rotation.x = -Math.PI / 2;
playerRing.position.y = 0.025;
world.scene.add(playerRing);

/* Brawl-language concealment cue: the local player knows a bush hides them. */
const concealRing = new THREE.Mesh(
  new THREE.TorusGeometry(0.62, 0.035, 5, 40),
  materials.get('emissive', 0x63d96b, 0x63d96b),
);
concealRing.rotation.x = -Math.PI / 2;
concealRing.position.y = 0.05;
concealRing.visible = false;
world.scene.add(concealRing);

/* Buy-phase gates: drawn from the same slabs the simulation collides with, and
   shown only while the round state machine says they are up. */
const spawnBarriers = createSpawnBarriers(match.barriers);
world.scene.add(spawnBarriers.group);

/* The objective card in the world: carried, dropped or inserted. */
const cardView = createCardView();
world.scene.add(cardView.root);
const bombFx = createBombFx();
world.scene.add(bombFx.group);
const bombAudio = createBombAudio();

const plantBarBg = new THREE.Mesh(
  new THREE.PlaneGeometry(0.9, 0.12),
  materials.get('metal', 0x1a3060),
);
plantBarBg.position.y = 2.35;
plantBarBg.visible = false;
world.scene.add(plantBarBg);
const plantBarFill = new THREE.Mesh(
  new THREE.PlaneGeometry(0.9, 0.12),
  materials.get('emissive', 0xffd24a, 0xffd24a),
);
plantBarFill.position.y = 2.35;
plantBarFill.visible = false;
world.scene.add(plantBarFill);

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

let audioUnlocked = false;
function unlockAudio(): void {
  if (audioUnlocked) return;
  audioUnlocked = true;
  bombAudio.unlock();
}
window.addEventListener('pointerdown', unlockAudio);
window.addEventListener('keydown', unlockAudio);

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

const armory = createArmory({
  onClose: () => setArmoryOpen(false),
});
stageElement.append(armory.element);

const lab = createLaboratory(options, {
  onChange(next) {
    const structural =
      next.side !== options.side ||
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
    if (armory.isOpen()) setArmoryOpen(false);
  }
  const opener =
    document.activeElement instanceof HTMLElement && !settings.element.contains(document.activeElement)
      ? document.activeElement
      : labToggle;
  lab.setOpen(next, next ? opener : null);
  input.cancel();
  input.setEnabled(!next && !settings.isOpen() && !pause.isOpen() && sceneState === 'play');
  if (next) hub.setOpen(false);
  else if (sceneState === 'hub' && !settings.isOpen()) hub.setOpen(true);
}

function toggleLab(): void {
  setLabOpen(!lab.isOpen());
}

function requestFullscreenMode(): void {
  const root = document.documentElement as HTMLElement & {
    requestFullscreen?: (options?: { navigationUI?: 'auto' | 'show' | 'hide' }) => Promise<void>;
    webkitRequestFullscreen?: () => void;
    mozRequestFullScreen?: () => void;
    msRequestFullscreen?: () => void;
  };
  const request =
    root.requestFullscreen?.bind(root) ??
    root.webkitRequestFullscreen?.bind(root) ??
    root.mozRequestFullScreen?.bind(root) ??
    root.msRequestFullscreen?.bind(root);
  if (!request) {
    window.alert('Il tuo browser non supporta il fullscreen. Su iPhone usa “Aggiungi a Home” per la modalità app.');
    return;
  }
  try {
    const result = request({ navigationUI: 'hide' } as any);
    if (result && typeof result.then === 'function') result.catch(() => {});
  } catch {
    try { request(); } catch { /* ignore */ }
  }
}

let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredInstallPrompt = event as BeforeInstallPromptEvent;
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
});

function requestInstallMode(): void {
  if (isStandalone()) {
    window.alert('ProjectGame è già installato sulla schermata Home.');
    return;
  }
  if (deferredInstallPrompt) {
    const promptEvent = deferredInstallPrompt;
    deferredInstallPrompt = null;
    void promptEvent.prompt();
    promptEvent.userChoice
      .then((choice) => {
        if (choice.outcome !== 'accepted') {
          deferredInstallPrompt = promptEvent;
        }
      })
      .catch(() => {
        deferredInstallPrompt = promptEvent;
      });
    return;
  }
  window.alert(installInstructions());
}

function setArmoryOpen(next: boolean): void {
  if (next) {
    if (settings.isOpen()) setSettingsOpen(false);
    if (lab.isOpen()) setLabOpen(false);
  }
  armory.setOpen(next);
  input.cancel();
  input.setEnabled(!next && !lab.isOpen() && !settings.isOpen() && !armory.isOpen() && !pause.isOpen() && sceneState === 'play');
  if (next) hub.setOpen(false);
  else if (sceneState === 'hub' && !lab.isOpen() && !settings.isOpen()) hub.setOpen(true);
}

function toggleArmory(): void {
  setArmoryOpen(!armory.isOpen());
}

function setSettingsOpen(next: boolean): void {
  if (next === settings.isOpen()) return;
  const opener =
    document.activeElement instanceof HTMLElement && !lab.element.contains(document.activeElement)
      ? document.activeElement
      : controlsToggle;
  if (next && lab.isOpen()) setLabOpen(false);
  if (next && armory.isOpen()) setArmoryOpen(false);
  settings.setOpen(next, next ? opener : null);
  input.cancel();
  input.setEnabled(!next && !lab.isOpen() && !armory.isOpen() && !pause.isOpen() && sceneState === 'play');
  if (next) hub.setOpen(false);
  else if (sceneState === 'hub' && !lab.isOpen()) hub.setOpen(true);
  else if (sceneState === 'play' && settingsFromPause) {
    settingsFromPause = false;
    setPauseOpen(true);
  }
}

function toggleSettings(): void {
  setSettingsOpen(!settings.isOpen());
}

function setPauseOpen(next: boolean): void {
  if (next && (sceneState !== 'play' || isMatchOver(match))) return;
  if (next === pause.isOpen()) return;
  if (next) {
    settingsFromPause = false;
    if (settings.isOpen()) setSettingsOpen(false);
    if (lab.isOpen()) setLabOpen(false);
    if (armory.isOpen()) setArmoryOpen(false);
    if (buyPanel.isOpen()) buyPanel.close();
  }
  pause.setOpen(next);
  menuToggle?.setAttribute('aria-expanded', String(next));
  input.cancel();
  input.setEnabled(!next && !lab.isOpen() && !settings.isOpen() && !armory.isOpen() && sceneState === 'play');
}

/** Leave a live match: register the abandon, apply its wait, return to the hub. */
function abandonMatch(_reason: 'leave' | 'afk'): void {
  if (sceneState !== 'play') return;
  // A decided match is complete: leaving from the end screen costs nothing.
  if (!exitRequiresPenalty(match)) {
    backToHub();
    return;
  }
  const result = nextPenalty(penaltyRecord);
  penaltyRecord = result.record;
  savePenaltyRecord(penaltyRecord);
  pause.setOpen(false);
  menuToggle?.setAttribute('aria-expanded', 'false');
  backToHub();
  refreshHubPenalty();
}

function refreshHubPenalty(): void {
  hub.setPenalty({
    remainingMs: remainingWait(penaltyRecord),
    strikes: penaltyRecord.strikes,
    nextMinutes: penaltyMinutesForStrike(penaltyRecord.strikes + 1),
  });
}

let aimAngleNow: number | null = null;

function startPlay(): void {
  if (sceneState === 'play') return;
  // A penalty is a real block, not a warning: the hub button stays disabled and
  // this check closes the keyboard path (Enter) as well.
  if (remainingWait(penaltyRecord) > 0) return;
  if (!canPlay()) {
    window.alert(installInstructions());
    requestInstallMode();
    return;
  }
  // Enter fullscreen for the game: drop browser chrome/navigation/search so the
  // whole screen is available. Vendor-prefixed APIs cover older Safari/Edge.
  const root = document.documentElement as HTMLElement & {
    requestFullscreen?: () => Promise<void>;
    webkitRequestFullscreen?: () => void;
    mozRequestFullScreen?: () => void;
    msRequestFullscreen?: () => void;
  };
  const request =
    root.requestFullscreen?.bind(root) ??
    root.webkitRequestFullscreen?.bind(root) ??
    root.mozRequestFullScreen?.bind(root) ??
    root.msRequestFullscreen?.bind(root);
  if (request && !document.fullscreenElement) {
    try {
      const result = request({ navigationUI: 'hide' } as any);
      if (result && typeof result.then === 'function') result.catch(() => {});
    } catch {
      /* Fullscreen may be blocked (e.g. missing user gesture); ignore. */
    }
  }
  // On mobile browsers that don't expose the Fullscreen API, scroll the address
  // bar out of the way as a best-effort fallback.
  if (!document.fullscreenEnabled && typeof window.scrollTo === 'function') {
    window.setTimeout(() => window.scrollTo(0, 1), 50);
  }
  // Lock to landscape while playing (best-effort; requires fullscreen on some browsers).
  const orientation = screen.orientation as ScreenOrientation & { lock?: (orientation: string) => Promise<void> };
  if (typeof orientation?.lock === 'function') {
    orientation.lock('landscape').catch(() => {});
  }
  settings.setOpen(false);
  lab.setOpen(false);
  input.cancel();
  input.setEnabled(true);
  resetPvpMatch(match, true);
  blastRound = -1;
  matchEnd.setOpen(false);
  sceneState = 'play';
  stageElement.dataset.scene = 'play';
  actor.facing = Math.PI;
  syncVisual();
  world.setFraming('play');
  world.follow(new THREE.Vector3(player.anchor.x, 0, player.anchor.z), 1, true);
  hintClock = 0;
  resetAfk(afkState);
  afk.setRemaining(null);
  hud.setTouchHint(true);
  hud.setDowned(null);
  hudElement.inert = false;
  refreshVisibility();
  refreshMinimap();
  hub.setOpen(false);
}

/** Starts a fresh match from the end screen: full reset in the same arena. */
function startNewMatch(): void {
  if (sceneState !== 'play') return;
  resetPvpMatch(match, true);
  blastRound = -1;
  matchEnd.setOpen(false);
  pause.setOpen(false);
  buyPanel.close();
  resetAfk(afkState);
  afk.setRemaining(null);
  hintClock = 0;
  actor.facing = Math.PI;
  syncVisual();
  world.follow(new THREE.Vector3(player.anchor.x, 0, player.anchor.z), 1, true);
  input.cancel();
  input.setEnabled(true);
  hud.setDowned(null);
  refreshVisibility();
  refreshMinimap();
}

function backToHub(): void {
  if (sceneState === 'hub') return;
  matchEnd.setOpen(false);
  // Release the orientation lock when leaving play.
  const orientation = screen.orientation as ScreenOrientation & { unlock?: () => void };
  if (typeof orientation?.unlock === 'function') {
    try {
      orientation.unlock();
    } catch {
      /* ignore */
    }
  }
  const fullscreenElement = document.fullscreenElement as Element | null;
  if (fullscreenElement) {
    const exit =
      document.exitFullscreen?.bind(document) ??
      (document as Document & { webkitExitFullscreen?: () => void }).webkitExitFullscreen?.bind(document) ??
      (document as Document & { mozCancelFullScreen?: () => void }).mozCancelFullScreen?.bind(document) ??
      (document as Document & { msExitFullscreen?: () => void }).msExitFullscreen?.bind(document);
    if (exit) {
      try {
        const result = exit();
        if (result && typeof (result as Promise<void>).then === 'function') (result as Promise<void>).catch(() => {});
      } catch {
        /* ignore */
      }
    }
  }
  settings.setOpen(false);
  lab.setOpen(false);
  pause.setOpen(false);
  menuToggle?.setAttribute('aria-expanded', 'false');
  settingsFromPause = false;
  resetAfk(afkState);
  afk.setRemaining(null);
  input.cancel();
  input.setEnabled(false);
  resetPvpMatch(match, true);
  blastRound = -1;
  sceneState = 'hub';
  stageElement.dataset.scene = 'hub';
  actor.pos.x = map.hub.x;
  actor.pos.z = map.hub.z;
  actor.vel.x = 0;
  actor.vel.z = 0;
  actor.facing = 0;
  syncVisual();
  world.setFraming('hub');
  world.follow(new THREE.Vector3(map.hub.x, 0, map.hub.z), 1, true);
  hud.setDowned(null);
  hud.setZone(map.calloutAt(actor.pos.x, actor.pos.z)?.name ?? 'Territorio', false);
  hudElement.inert = true;
  hub.setOpen(true);
  window.setTimeout(() => {
    (hub.element.querySelector('.hub-action.primary') as HTMLButtonElement | null)?.focus();
  }, 0);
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
    if (!pause.isOpen()) toggleLab();
  }
  if (!typing && !event.repeat && (event.code === 'KeyB' || event.key.toLowerCase() === 'b')) {
    if (!pause.isOpen() && buyPanel.toggle()) event.preventDefault();
  }
  if (!typing && !event.repeat && sceneState === 'hub' && (event.code === 'Enter' || event.code === 'Space' || event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    startPlay();
    return;
  }
  if (!event.repeat && (event.code === 'Escape' || event.key === 'Escape')) {
    if (settings.isOpen()) setSettingsOpen(false);
    else if (lab.isOpen()) setLabOpen(false);
    else if (armory.isOpen()) setArmoryOpen(false);
    else if (buyPanel.isOpen()) buyPanel.close();
    else if (pause.isOpen()) {
      if (pause.isConfirming()) pause.backToMenu();
      else setPauseOpen(false);
    } else if (sceneState === 'play') setPauseOpen(true);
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
let lastShownPhase: RoundPhase = match.phase;
let phaseFlashTimer = 0;
let fallBlend = 0;
/* Local bush feedback: 1 = solid body, lower = ghost inside the leaves. */
let concealFade = 1;
/* Presentation only: the body follows the simulation, it never changes it. */
let stepBlend = 0;
let bodyLean = 0;

const cameraTarget = new THREE.Vector3(actor.pos.x, 0, actor.pos.z);
const projected = new THREE.Vector3();
/* Rewritten in place every frame; the simulation copies what it needs. */
const frameIntent: MoveIntent = { x: 0, z: 0, sprint: false, throttle: 1 };
const plateEntries: PlateEntry[] = [];

/* Enemy ids the local player can actually see this frame. */
const visibleEnemyIds = new Set<string>();
let concealedNow = false;

function refreshVisibility(): void {
  visibleEnemyIds.clear();
  // Preparation is intel-dark: the rule lives in the simulation, and the HUD
  // obeys it here instead of inventing a second one.
  if (!enemyIntelAllowed(match)) {
    concealedNow = false;
    return;
  }
  for (const combatant of match.skirmish.combatants) {
    if (combatant.faction !== 'enemy') continue;
    if (canSee(player, combatant, map)) visibleEnemyIds.add(combatant.id);
  }
  concealedNow = isAlive(player) && isConcealed(player, map);
}

function isShown(combatantId: string, faction: string): boolean {
  return faction !== 'enemy' || visibleEnemyIds.has(combatantId);
}

/**
 * The buy window just closed. The simulation has already flipped the phase, so
 * this only mirrors it: the shop cannot stay open, and a short readable cue says
 * that the walls are down for everyone at once.
 */
function announcePhase(previous: RoundPhase, current: RoundPhase): void {
  if (previous === 'preparation') buyPanel.close();
  if (previous !== 'preparation' || current !== 'combat') return;
  const flash = document.getElementById('phaseFlash');
  if (!flash) return;
  window.clearTimeout(phaseFlashTimer);
  flash.hidden = false;
  flash.classList.remove('on');
  // Restart the animation even if a previous cue is still fading.
  void flash.offsetWidth;
  flash.classList.add('on');
  phaseFlashTimer = window.setTimeout(() => {
    flash.hidden = true;
    flash.classList.remove('on');
  }, 1600);
}

/* Presentation state is allocated once and rewritten in place. */
const plateByCombatant = new Map<string, PlateEntry>();
const minimapCombatants: MinimapCombatant[] = match.skirmish.combatants.map(() => ({
  faction: 'enemy',
  x: 0,
  z: 0,
  facing: 0,
  hp: 0,
  maxHp: 1,
  alive: false,
  phase: 'idle',
  progress: 0,
  visible: false,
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
    const combatant = match.skirmish.combatants[index];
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
    entry.visible = isShown(combatant.id, combatant.faction);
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
// Fullscreen transitions change the available viewport; recompute layout.
window.addEventListener('fullscreenchange', queueResize);
document.addEventListener('webkitfullscreenchange', queueResize);
document.addEventListener('mozfullscreenchange', queueResize);
document.addEventListener('MSFullscreenChange', queueResize);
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

/* ------------------------------------------------------- objective feedback */

let bombClock = 0;
let blastRound = -1;

/**
 * One frame of objective presentation: talisman state, the card, the beacon
 * sound and the blast. Every beat is read from the simulation state of this
 * frame, and the light pulse interval is the same value the audio uses.
 */
function updateBombPresentation(dt: number, playable: boolean): void {
  bombClock += dt;
  const bomb = match.bomb;
  const planted = bomb.status === 'planted' || bomb.status === 'defusing';
  const inserting = bomb.status === 'planted' && bomb.insertRemaining > 0;
  const state = talismanState(bomb);
  const feedback = bombFeedback(bomb.fuseRemaining);
  const inPlay = sceneState === 'play';

  for (const [id, talisman] of talismans) {
    const siteState: TalismanState = inPlay && bomb.site === id ? state : 'inactive';
    const interval =
      bomb.site === id && planted
        ? feedback.pulseInterval
        : bomb.site === id && bomb.status === 'planting'
          ? 0.9
          : 1.4;
    talisman.update(siteState, bombClock, interval, bomb.plantProgress);
    const ringMat = siteRings.get(id);
    if (ringMat) {
      const urgent = siteState === 'activated' || siteState === 'imminent';
      ringMat.color.setHex(TALISMAN_TINT[siteState]);
      ringMat.emissive.setHex(TALISMAN_TINT[siteState]);
      ringMat.emissiveIntensity = urgent
        ? 0.5 + 0.8 * (0.5 + 0.5 * Math.cos((bombClock / interval) * Math.PI * 2))
        : 0.3;
    }
  }

  const carrier = bomb.carrierId
    ? (match.skirmish.combatants.find((combatant) => combatant.id === bomb.carrierId) ?? null)
    : null;
  let mode: CardMode = 'held';
  let visible = inPlay;
  let insertProgress = 0;

  if (!inPlay || bomb.status === 'exploded' || bomb.status === 'defused') {
    visible = false;
  } else if (inserting && bomb.pos) {
    mode = 'inserting';
    insertProgress = 1 - bomb.insertRemaining / Math.max(0.01, PVP.cardInsert);
    cardView.root.position.set(bomb.pos.x, 1.2, bomb.pos.z);
  } else if (bomb.status === 'planted' || bomb.status === 'defusing') {
    visible = false;
  } else if (bomb.status === 'planting') {
    const planter = bomb.planterId
      ? (match.skirmish.combatants.find((combatant) => combatant.id === bomb.planterId) ?? null)
      : null;
    const shown = planter ? visual.get(planter.id) : null;
    const hidden = planter?.faction === 'enemy' && !visibleEnemyIds.has(planter.id);
    if (planter && shown && !hidden) {
      cardView.root.position.set(shown.x, 2.05, shown.z);
    } else {
      visible = false;
    }
  } else if (carrier) {
    const shown = visual.get(carrier.id);
    const hidden = carrier.faction === 'enemy' && !visibleEnemyIds.has(carrier.id);
    if (shown && !hidden) {
      cardView.root.position.set(shown.x, 2.05, shown.z);
    } else {
      visible = false;
    }
  } else if (bomb.pos) {
    mode = 'ground';
    cardView.root.position.set(bomb.pos.x, 0.42, bomb.pos.z);
  } else {
    visible = false;
  }

  cardView.root.visible = visible;
  if (visible) cardView.update(bombClock, mode, insertProgress);

  // Charge is a tightening glow in the last seconds, so the blast is announced.
  if (planted && !inserting && bomb.pos) {
    bombFx.charge(bomb.pos.x, bomb.pos.z, Math.max(0, Math.min(1, (2.6 - bomb.fuseRemaining) / 2.6)));
  } else {
    bombFx.charge(0, 0, 0);
  }

  if (match.explosion && blastRound !== match.roundNumber) {
    blastRound = match.roundNumber;
    bombFx.boom(match.explosion.origin.x, match.explosion.origin.z);
    const distance = Math.hypot(
      match.explosion.origin.x - actor.pos.x,
      match.explosion.origin.z - actor.pos.z,
    );
    bombAudio.detonate(
      distance,
      spatialPan(actor.pos.x, actor.pos.z, actor.facing, match.explosion.origin.x, match.explosion.origin.z),
    );
  }
  bombFx.update(dt);

  // Spatial beacon: distance attenuation plus a pan that follows the camera.
  const source = bomb.pos;
  const distance = source ? Math.hypot(source.x - actor.pos.x, source.z - actor.pos.z) : 999;
  const pan = source ? spatialPan(actor.pos.x, actor.pos.z, actor.facing, source.x, source.z) : 0;
  bombAudio.update(dt, feedback, distance, pan, inPlay && planted && playable);
}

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
  const armoryOpen = armory.isOpen();
  const pauseOpen = pause.isOpen();
  const inHub = sceneState === 'hub';
  const playable =
    !labOpen && !settingsOpen && !armoryOpen && !pauseOpen && !inHub && match.phase !== 'matchEnd';
  world.setFraming(labOpen ? 'inspect' : sceneState);

  const wantHub = inHub && !labOpen && !settingsOpen && !armoryOpen && !pauseOpen;
  if (wantHub !== hub.isOpen()) hub.setOpen(wantHub);

  let aimX = 0;
  let aimZ = 0;
  let hasAim = false;
  // Steering the body is a separate question from where the next shot goes: a
  // resting aim stick keeps its direction for the shot, not for the run.
  let aimHeld = false;

  /* AFK is the same discipline as abandoning: a real clock, a visible warning,
     and the strike only when the countdown expires. Only input counts as
     activity: the pause menu stops the simulation but must not stop this clock,
     so `inMatch` stays true while it is open. */
  const activeInput =
    snapshot.throttle > 0.15 ||
    snapshot.attackHeld ||
    snapshot.attackPressed ||
    snapshot.step ||
    snapshot.sprint ||
    snapshot.aim !== null;
  stepAfk(afkState, dt, activeInput, sceneState === 'play' && !isMatchOver(match));
  afk.setRemaining(afkState.warned ? afkState.secondsLeft : null);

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

  // A press becomes an edge-triggered step; stepCombatant decides legality.

  // Automatic here means the held input repeats the swing as soon as the actor
  // can swing. The angle is always the manual one; no target is ever chosen.
  if (playable && !buyPanel.isOpen() && (snapshot.attackPressed || snapshot.attackHeld)) {
    queuePlayerAttack(match.skirmish, aimAngleNow);
  }

  const intent = frameIntent;
  intent.x = playable ? snapshot.moveX : 0;
  intent.z = playable ? snapshot.moveZ : 0;
  intent.sprint = playable ? snapshot.sprint : false;
  intent.step = playable ? snapshot.step : false;
  intent.throttle = snapshot.throttle;

  if (playable) {
    accumulator += dt;
    let steps = 0;
    while (accumulator >= SIM_STEP && steps < 5) {
      for (const combatant of match.skirmish.combatants) {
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
      stepPvpMatch(match, intent, SIM_STEP);
      accumulator -= SIM_STEP;
      steps += 1;
    }
    if (steps === 5) accumulator = 0;

    const alpha = Math.max(0, Math.min(1, accumulator / SIM_STEP));
    for (const combatant of match.skirmish.combatants) {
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

  // The transition is detected on the state the simulation already committed:
  // the shop closes, the cue fires and the gates disappear in this same frame.
  if (match.phase !== lastShownPhase) {
    announcePhase(lastShownPhase, match.phase);
    lastShownPhase = match.phase;
  }
  spawnBarriers.setActive(match.barriersActive);

  refreshVisibility();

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
  concealRing.visible = playable && playerAlive && concealedNow;
  // Bush concealment is shown on the body itself: semi-transparent inside the
  // leaves, solid again on the first step out. The player sees the state even
  // before reading the HUD chip or the green ring.
  const concealTarget = concealedNow ? 0.5 : 1;
  concealFade += (concealTarget - concealFade) * damp(20, dt);
  character.setOpacity(concealFade);
  character.root.visible = playerAlive && (playable || inHub || labOpen);

  facingMarker.position.set(
    playerShown.x + Math.sin(playerShown.facing + inspectYaw) * 0.92,
    0.07,
    playerShown.z + Math.cos(playerShown.facing + inspectYaw) * 0.92,
  );
  facingMarker.rotation.y = playerShown.facing + inspectYaw;
  playerRing.position.set(playerShown.x, 0.025, playerShown.z);
  concealRing.position.set(playerShown.x, 0.05, playerShown.z);

  // The card rides the carrier, lies where it fell or sits in the talisman.
  updateBombPresentation(dt, playable);
  const planter = match.bomb.planterId
    ? match.skirmish.combatants.find((combatant) => combatant.id === match.bomb.planterId) ?? null
    : null;
  const plantingBar =
    playable && playerAlive && planter !== null && planter.id === player.id &&
    match.bomb.status === 'planting';
  plantBarBg.visible = plantingBar;
  plantBarFill.visible = plantingBar;
  if (plantingBar) {
    const p = Math.max(0, Math.min(1, match.bomb.plantProgress));
    plantBarBg.position.set(playerShown.x, 2.35, playerShown.z);
    plantBarFill.position.set(playerShown.x - (1 - p) * 0.45, 2.35, playerShown.z);
    plantBarFill.scale.x = p;
  }

  /* Telegraphs, constructs and plates in one pass: phase and progress are read
     once per combatant and shared by every presentation that depends on them. */
  world.camera.updateMatrixWorld();
  const stage = viewportRef.current.stage;
  // The hub is the hero's stage: no construct and no frozen telegraph there.
  const showCombatant = !inHub;
  plateEntries.length = 0;

  for (const combatant of match.skirmish.combatants) {
    const entity = entities.get(combatant.id);
    const shown = visual.get(combatant.id);
    if (!entity || !shown) continue;
    const alive = isAlive(combatant);
    const phase = combatant.attack.phase;
    const progress = attackProgress(combatant);
    const visibleToPlayer = isShown(combatant.id, combatant.faction);

    if (entity.weaponId !== combatant.weaponId) {
      const equipped = weaponById(combatant.weaponId);
      entity.telegraph.setWeapon(equipped.stats.reach, equipped.stats.halfAngle);
      entity.weaponId = combatant.weaponId;
    }

    // The telegraph uses the committed simulation facing, never the interpolated one:
    // the area shown is the area the hit test will use on this frame's step.
    const isPlayer = combatant.id === 'player';
    entity.telegraph.update(
      shown.x,
      shown.z,
      combatant.actor.facing,
      phase,
      progress,
      alive && showCombatant && visibleToPlayer,
      isPlayer ? (aimAngleNow ?? combatant.actor.facing) : undefined,
      isPlayer && playable && alive,
    );

    if (entity.construct) {
      entity.construct.root.visible = showCombatant && visibleToPlayer;
      entity.construct.root.position.set(shown.x, 0, shown.z);
      entity.construct.root.rotation.y = shown.facing;
      if (showCombatant && visibleToPlayer) {
        entity.construct.update(alive, phase, progress, speedOf(combatant.actor), dt);
      }
    }

    /* World-space plate for allies and visible enemies: the phase is always named. */
    if (!showCombatant || !visibleToPlayer || combatant.faction === 'player') continue;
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
    const ui = viewportRef.current.ui;
    const plateHalf = (PLATES.width * ui) / 2;
    entry.x = Math.max(
      plateHalf + 4,
      Math.min(stage.w - plateHalf - 4, (projected.x * 0.5 + 0.5) * stage.w),
    );
    // Keep the plate out of the top HUD (panel, callouts, minimap) and touch deck.
    const plateTop = PLATES.topInset * ui;
    entry.y = Math.max(
      plateTop,
      Math.min(stage.h - PLATES.bottomInset * ui, (-projected.y * 0.5 + 0.5) * stage.h),
    );
    /* A plate is anchored above the head, so its box extends upward: test the
       whole box against the HUD, not just the anchor point. */
    const plateBox = (PLATES.height + 4) * ui;
    const underHud =
      entry.y - plateBox < 68 * ui ||
      (entry.x < 280 * ui && entry.y - plateBox < 260 * ui) ||
      (entry.x > stage.w - 240 * ui && entry.y - plateBox < 260 * ui);
    entry.visible =
      !underHud &&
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
      stack.y = Math.max(PLATES.topInset * viewportRef.current.ui, base.y - plateStep);
    }
  }
  plates.update(plateEntries);

  const roundEndEl = document.getElementById('roundEnd');
  const roundEndText = document.getElementById('roundEndText');
  if (roundEndEl) {
    const overlay = roundOverlayText(match);
    roundEndEl.hidden = overlay === null;
    if (overlay && roundEndText) roundEndText.textContent = overlay;
  }

  world.render();

  hud.setAttack(player.attack.phase, attackProgress(player), player.attack.cooldown);
  hud.setDowned(playerAlive ? null : player.downed);
  buyPanel.update(match, player, {
    inPlay: sceneState === 'play' && !labOpen && !settingsOpen && !armoryOpen && !pauseOpen,
    walking: Math.hypot(snapshot.moveX, snapshot.moveZ) > 0.2,
  });

  // Readiness is a per-frame contract: the recovery window is shorter than the
  // vitals cadence, and a throttled indicator would lag the input it describes.
  // The setter only touches the DOM when a flag changes.
  hud.setTraversal(canStepNow(player), canSprint(actor));

  hudClock += dt;
  if (hudClock > 0.09) {
    hudClock = 0;
    hud.setVitals(actor.hp, actor.maxHp, actor.stamina);
    hud.setPerf(fpsAverage, frameMs);
    const callout = map.calloutAt(actor.pos.x, actor.pos.z);
    hud.setZone(callout?.name ?? 'Territorio', concealedNow);
    if (playable) refreshMinimap();

    const roundTimer = document.getElementById('roundTimer');
    const clockText = roundClockText(match);
    if (roundTimer) roundTimer.textContent = clockText;
    const phaseChip = document.getElementById('phaseChip');
    if (phaseChip) {
      const overtime =
        match.period === 'overtime' ? `OT${Math.max(1, match.overtimeRound)} · ` : '';
      phaseChip.textContent = `${overtime}${PHASE_LABEL[match.phase]}`;
    }
    if (inHub) refreshHubPenalty();
    if (match.bomb.status === 'planting' || match.bomb.status === 'defusing') {
      const contested = match.bomb.status === 'planting' ? match.bomb.plantContested : match.bomb.defuseContested;
      const sdPlant = document.getElementById('sdPlant');
      if (sdPlant) sdPlant.dataset.contested = contested ? 'yes' : 'no';
    }
    if (pauseOpen) {
      const sideLabel = roleOfFaction(match, 'player') === 'attack' ? 'Attaccanti' : 'Difensori';
      pause.setInfo(`Round ${match.roundNumber} · ${clockText} · ${sideLabel}`);
    }

    const sdRound = document.getElementById('sdRound');
    if (sdRound) sdRound.textContent = String(match.roundNumber);
    const sdScoreAtk = document.getElementById('sdScoreAtk');
    if (sdScoreAtk) sdScoreAtk.textContent = String(scoreForRole(match, 'attack'));
    const sdScoreDef = document.getElementById('sdScoreDef');
    if (sdScoreDef) sdScoreDef.textContent = String(scoreForRole(match, 'defend'));
    const atkAlive = match.skirmish.combatants.filter(
      (c) => roleOfFaction(match, c.faction) === 'attack' && isAlive(c),
    ).length;
    const defAlive = match.skirmish.combatants.filter(
      (c) => roleOfFaction(match, c.faction) === 'defend' && isAlive(c),
    ).length;
    const sdAtkAlive = document.getElementById('sdAtkAlive');
    if (sdAtkAlive) sdAtkAlive.textContent = String(atkAlive);
    const sdDefAlive = document.getElementById('sdDefAlive');
    if (sdDefAlive) sdDefAlive.textContent = String(defAlive);
    const sdBomb = document.getElementById('sdBomb');
    if (sdBomb) {
      const statusLabel =
        match.bomb.status === 'idle'
          ? 'in gioco'
          : match.bomb.status === 'planting'
            ? 'inserimento'
            : match.bomb.status === 'planted'
              ? 'attivata'
              : match.bomb.status === 'defusing'
                ? 'disinnesco'
                : match.bomb.status === 'defused'
                  ? 'disinnescata'
                  : 'detonata';
      const fuse = match.bomb.status === 'planted' || match.bomb.status === 'defusing'
        ? ` · ${Math.ceil(match.bomb.fuseRemaining)}s`
        : '';
      sdBomb.textContent = `${CARD.short}: ${statusLabel}${match.bomb.site ? ' ' + match.bomb.site : ''}${fuse}`;
    }

    const sdCarrier = document.getElementById('sdCarrier');
    if (sdCarrier) {
      const carrier = match.bomb.carrierId
        ? match.skirmish.combatants.find((c) => c.id === match.bomb.carrierId) ?? null
        : null;
      const carrierLabel = carrier
        ? carrier.id === 'player'
          ? 'Tu'
          : carrier.name
        : match.bomb.status === 'idle'
          ? 'A terra'
          : '—';
      sdCarrier.textContent = `Portatore: ${carrierLabel}`;
    }

    const sdPlant = document.getElementById('sdPlant');
    const sdPlantFill = document.getElementById('sdPlantFill');
    const sdPlantPct = document.getElementById('sdPlantPct');
    if (sdPlant && sdPlantFill && sdPlantPct) {
      const planting = match.bomb.status === 'planting';
      const defusing = match.bomb.status === 'defusing';
      const active = planting || defusing;
      sdPlant.hidden = !active;
      if (active) {
        const progress = planting ? match.bomb.plantProgress : match.bomb.defuseProgress;
        const clamped = Math.max(0, Math.min(1, progress));
        sdPlantFill.style.transform = `scaleX(${clamped.toFixed(3)})`;
        sdPlantPct.textContent = `${Math.round(clamped * 100)}%`;
        const label = sdPlant.querySelector<HTMLElement>('.sd-plant-label');
        if (label) label.textContent = planting ? 'Inserimento' : 'Disinnesco';
      }
    }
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
        `mappa      ${map.name} (${map.grid.cols}×${map.grid.rows})`,
        `pos        ${actor.pos.x.toFixed(2)}, ${actor.pos.z.toFixed(2)}`,
        `zona       ${map.calloutAt(actor.pos.x, actor.pos.z)?.name ?? '—'}`,
        `occultato  ${concealedNow ? 'si' : 'no'}`,
        `visibili   ${visibleEnemyIds.size}`,
        `vel        ${speedOf(actor).toFixed(2)} m/s`,
        `stamina    ${actor.stamina.toFixed(0)}`,
        `passo      ${actor.stepTime > 0 ? 'attivo' : actor.stepCooldown > 0 ? `${actor.stepCooldown.toFixed(2)} s` : 'pronto'}`,
        `attacco    ${player.attack.phase}`,
        `vita       ${actor.hp.toFixed(0)}/${actor.maxHp}`,
        `alleati    ${match.skirmish.combatants.filter((c) => c.faction === 'ally' && isAlive(c)).length}`,
        `nemici     ${match.skirmish.combatants.filter((c) => c.faction === 'enemy' && isAlive(c)).length}`,
        `mesh       ${character.stats.triangles.toLocaleString('it-IT')} tri`,
        `camera     ${CAMERA.fov}° fissa`,
      ].join('\n'),
    );
  }

  if (sceneState === 'play' && match.phase === 'matchEnd' && !matchEnd.isOpen()) {
    // The match is decided: play freezes and the result screen takes over. No
    // round starts again and nothing returns to the hub on its own; only the
    // two end-screen actions move the shell.
    input.setEnabled(false);
    if (pause.isOpen()) {
      pause.setOpen(false);
      menuToggle?.setAttribute('aria-expanded', 'false');
    }
    if (buyPanel.isOpen()) buyPanel.close();
    matchEnd.show(matchEndView());
    matchEnd.setOpen(true);
  }

  if (afkState.expired) {
    clearAfkExpiry(afkState);
    abandonMatch('afk');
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
  map,
  match,
  combatants: () => match.skirmish.combatants,
  brains: () => match.skirmish.brains,
  visibleEnemies: () => Array.from(visibleEnemyIds),
  attack: (angle?: number) => queuePlayerAttack(match.skirmish, angle ?? actor.facing),
  reset: () => resetPvpMatch(match),
  state: () => sceneState,
  phase: () => match.phase,
  barriersActive: () => match.barriersActive,
  intelAllowed: () => enemyIntelAllowed(match),
  sides: () => ({ ...match.sides }),
  scores: () => ({ ...match.scores }),
  bombAction: () => bombActionFor(match, player.id),
  bombState: () => ({ ...match.bomb }),
  controls: () => controls,
  settings: () => settings.isOpen(),
  enterArena: () => startPlay(),
  exitArena: () => backToHub(),
  pause: () => setPauseOpen(true),
  abandon: () => abandonMatch('leave'),
  penalty: () => ({ ...penaltyRecord }),
  canPlay: () => canPlay(),
  isStandalone: () => isStandalone(),
  requestInstall: () => requestInstallMode(),
};
(window as unknown as { __projectgame: typeof debugApi }).__projectgame = debugApi;

/* ---------------------------------------------------------- installability */

/*
 * The shell service worker only exists in the production build: in dev it would
 * cache Vite's module graph and serve stale code. It is what makes an installed
 * app boot without a network round trip; gameplay never depends on it.
 */
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
      console.warn('Service worker non registrato:', error);
    });
  });
}
