/**
 * Single source for tunable values (§28: no balance numbers scattered in code).
 * Values here are pre-production defaults and must be validated by playtest.
 */

export const SIM_STEP = 1 / 60;

export const MOVEMENT = {
  /** Base locomotion speed, metres per second. */
  runSpeed: 5.1,
  /** Peak sprint speed. */
  sprintSpeed: 8.0,
  /** Acceleration toward the requested velocity. */
  accel: 34,
  /** Deceleration when the stick is released. */
  decel: 44,
  /** Extra braking when the input opposes current velocity. */
  counterAccel: 52,
  /** Vertical squash of the walk plane: top-down games read better slightly foreshortened. */
  depthScale: 1,
} as const;

export const STAMINA = {
  max: 100,
  /** Sprint is a short burst, not a hold-to-fly. */
  burst: 0.62,
  /** One-off cost to start a burst, so tapping cannot chain freely. */
  startCost: 9,
  /** Drain per second while sprinting. */
  drain: 26,
  regenIdle: 24,
  regenMoving: 13,
  /** Delay before regeneration starts after a burst. */
  regenDelay: 0.45,
  /** Cooldown between bursts. */
  restCooldown: 0.22,
  /** Stamina required to start a burst. */
  minStart: 20,
  /** Below this, the HUD warns the player. */
  low: 25,
} as const;

/**
 * Attack state machine (COMBAT_SYSTEM §2). The renderer builds the telegraph
 * from these same numbers, so the drawn area is the hit area.
 */
export const ATTACK = {
  /** Anticipation: the opponent reads the swing before it can hit. */
  windup: 0.28,
  /** Hitbox window. */
  active: 0.1,
  /** Punish window: mobility returns slowly. */
  recovery: 0.36,
  /** Minimum gap between swings after recovering. */
  cooldown: 0.12,
  /** Input buffer so a press just before readiness is not swallowed. */
  buffer: 0.2,
  /** Centre-to-target reach in metres. */
  reach: 2.35,
  /** Half of the swing arc; the full cone is twice this. */
  halfAngle: Math.PI / 3,
  damage: 18,
  /** Movement multiplier while winding up / striking / recovering. */
  windupMobility: 0.45,
  activeMobility: 0.2,
  recoveryMobility: 0.55,
} as const;

/** Training drill: bots and respawn rules. */
export const DRILL = {
  respawn: 3,
  /** Distance at which a bot stops closing and starts swinging. */
  engage: 1.45,
  /** Distance below which a bot backs off. */
  retreat: 1.0,
  /** Lateral orbit amplitude, so constructs do not stack. */
  strafe: 0.62,
  orbitSpeed: 0.8,
  /** Base think cadence per bot, plus a deterministic spread. */
  think: [0.85, 1.15, 1.4] as [number, number, number],
  thinkSpread: 0.28,
  /** Minimum centre distance between two bodies. */
  separation: 0.8,
} as const;

/**
 * Competitive map metrics. Geometry is content (see src/sim/map.ts); these are
 * the engine rules that every map shares.
 */
export const MAP_METRICS = {
  /** Authored grid resolution, in metres. */
  cell: 2,
  /** Structural wall height. Tall walls hide bodies behind them. */
  wallHeight: 3.2,
  /** Outer map rim: blocks bodies, stays below the camera and line of sight. */
  rimHeight: 0.9,
  /** Anything at least this tall blocks line of sight; low cover does not. */
  sightBlockHeight: 1.7,
  /** Navigation grid resolution, in metres. */
  navCell: 1,
  /** Clearance a nav cell must keep from solid geometry. */
  navClearance: 0.45,
} as const;

/**
 * Bush concealment. A body inside a bush is not rendered, not sent to the
 * client and not known to bots until it reveals itself or someone stands on it.
 */
export const BUSH = {
  /** An enemy this close sees through the bush. */
  proximity: 2.1,
  /** Seconds of revealed state after starting a swing. */
  attackReveal: 0.85,
  /** Seconds of revealed state after taking damage. */
  damageReveal: 1.3,
} as const;

/**
 * Bot skirmish: the map is tested with eight bots before multiplayer exists.
 * Values are decision quality, not aim: bots never acquire a hidden target.
 */
export const SKIRMISH = {
  /** Map-test respawn; a real round will not respawn (rulebook §4). */
  respawn: 3,
  /** A visible hostile this close becomes the current engagement. */
  engageRange: 13,
  /** Stop closing at this distance and swing. */
  strikeRange: ATTACK.reach * 0.92,
  /** Back off if the target is closer than this and still swinging. */
  retreatRange: 0.95,
  /** Lateral step while duelling, so bots do not stand still trading hits. */
  strafe: 0.55,
  /** Seconds between perception/decision ticks; deterministic per bot. */
  think: 0.55,
  thinkSpread: 0.22,
  /** Extra time before the first swing after acquiring a target. */
  reaction: 0.32,
  /** Seconds between navigation recalculations. */
  repath: 1.1,
  /** A bot that has moved less than this for this long asks for a new path. */
  stuckSpeed: 0.35,
  stuckTime: 0.7,
  /** Defenders rotate only after this long without contact at their site. */
  rotateDelay: 7,
  /** Attackers seen at the other site before a rotation is called. */
  rotateTrigger: 2,
  /** Sprint only on long approaches. */
  sprintDistance: 6.5,
  /** Bodies never occupy the same point. */
  separation: 0.8,
} as const;

export const MINIMAP = {
  width: 190,
  height: 148,
  padding: 7,
} as const;

/** World-space status plates. Values are stage pixels at 720p design height. */
export const PLATES = {
  /** Anchor above the body, in metres. Clears the tallest construct silhouette. */
  anchor: 2.35,
  /** Nominal plate box, used to keep two close combatants from covering each other. */
  width: 94,
  height: 30,
  gap: 4,
  /** Never under the top bar (design px at 720p). */
  topInset: 58,
  /** Never over the touch controls. */
  bottomInset: 92,
  /** Cull margin in NDC, so a plate does not linger at the frame edge. */
  cullX: 1.15,
  cullY: 1.2,
} as const;

export const CAMERA = {
  fov: 42,
  /** Fixed rig: identical for every player, no dynamic zoom in competitive play. */
  offset: { x: 0, y: 13.9, z: 10.8 },
  lookHeight: 1.05,
  followLambda: 9.5,
} as const;

export const HUB_CAMERA = {
  /** Hub rig: a closer, lower three-quarter hero shot. Never used in a match. */
  offset: { x: 0.25, y: 4.8, z: 6.9 },
  lookHeight: 1.05,
  /** Aim left of the hero so the menu can own the left third of the frame. */
  lookX: -1.35,
  /** Slow orbit, so the hub reads as a living place instead of a static menu. */
  orbitSpeed: 0.16,
  orbitAmplitude: 0.08,
} as const;

export const RENDER = {
  maxPixelRatio: 2,
  /** Desktop shadow map. */
  shadowMapSize: 2048,
  /** Touch GPUs pay for every shadow texel: half resolution keeps the same look at this range. */
  shadowMapSizeCoarse: 1024,
} as const;

/**
 * Two presentation profiles over the same simulation and geometry.
 * PvE sells the world; PvP protects readability. Neither changes hitboxes,
 * camera fairness between players, or simulation timing.
 */
export type VisualMode = 'pve' | 'pvp';

/** Emberhold surfaces. Zone tints are competitive information: the site reads
 *  from its floor before the minimap is consulted. Team tints stay reserved. */
interface MapPalette {
  floor: {
    path: readonly [number, number, number];
    a: readonly [number, number, number];
    b: readonly [number, number, number];
    mid: readonly [number, number, number];
    attack: readonly [number, number, number];
    defend: readonly [number, number, number];
  };
  wallSide: number;
  wallTop: number;
  wallDark: number;
  trim: number;
  crate: number;
  crateBand: number;
  bush: readonly [number, number, number];
  bushDark: number;
  siteA: number;
  siteB: number;
  shrine: number;
  shrineTop: number;
  spawnAttack: number;
  spawnDefend: number;
  earth: number;
  ambient: number;
  brazier: number;
  accentGlow: boolean;
}

export const PRESENTATION = {
  pve: {
    exposure: 1.02,
    fog: { color: 0x1b2333, near: 30, far: 78 },
    hemi: { sky: 0x9a8cff, ground: 0x413050, intensity: 0.9 },
    key: { color: 0xfff1d6, intensity: 2.45 },
    fill: { color: 0x6fd8ff, intensity: 0.9 },
    rim: { color: 0xff7ae0, intensity: 0.85 },
    /** PvE is about spectacle: the camera sits closer, the hero reads bigger. */
    camera: { x: 0, y: 10.8, z: 8.2 },
    accentGlow: true,
    playerRing: false,
    map: {
      floor: {
        path: [0x3d8656, 0x357a4c, 0x47945f],
        a: [0xa96840, 0xb47248, 0x9d5f3a],
        b: [0x3f93a8, 0x37879c, 0x49a1b7],
        mid: [0x4c819c, 0x447791, 0x558da8],
        attack: [0x2f9aa2, 0x2a8d95, 0x36a8b0],
        defend: [0xb04e5b, 0xa54652, 0xbc5a67],
      },
      wallSide: 0x4d3875,
      wallTop: 0xa98cdb,
      wallDark: 0x241a3a,
      trim: 0xf0c264,
      crate: 0xc98a45,
      crateBand: 0xf0c264,
      bush: [0x439f46, 0x53b451, 0x348c3c],
      bushDark: 0x245f31,
      siteA: 0xffcb4f,
      siteB: 0x9b7bff,
      shrine: 0xb88755,
      shrineTop: 0xe0b273,
      spawnAttack: 0x7fe9f0,
      spawnDefend: 0xff7d64,
      earth: 0x141b27,
      ambient: 0.3,
      brazier: 7,
      accentGlow: true,
    } satisfies MapPalette,
  },
  pvp: {
    exposure: 1.0,
    fog: { color: 0x0d1626, near: 32, far: 82 },
    hemi: { sky: 0x7f8cff, ground: 0x35284a, intensity: 0.78 },
    key: { color: 0xffe6c4, intensity: 2.2 },
    fill: { color: 0x7f9cff, intensity: 0.68 },
    rim: { color: 0xff7ae0, intensity: 0.5 },
    /** Competitive rig: fixed for every player, no dynamic zoom. */
    camera: { x: 0, y: 13.9, z: 10.8 },
    accentGlow: false,
    playerRing: true,
    map: {
      floor: {
        path: [0x3a7b52, 0x327048, 0x43895b],
        a: [0x9f6039, 0xaa6a42, 0x955733],
        b: [0x3a879b, 0x337a8d, 0x4295aa],
        mid: [0x46778f, 0x3f6d84, 0x4e829b],
        attack: [0x2b8e95, 0x26838a, 0x319aa2],
        defend: [0xa34854, 0x99404b, 0xb0525f],
      },
      wallSide: 0x473370,
      wallTop: 0x9a7fcc,
      wallDark: 0x201631,
      trim: 0xe8b968,
      crate: 0xc08444,
      crateBand: 0xe8b968,
      bush: [0x3e9442, 0x4caa4b, 0x2f8238],
      bushDark: 0x20582c,
      siteA: 0xffc247,
      siteB: 0x9270ff,
      shrine: 0xa97b4c,
      shrineTop: 0xd3a061,
      spawnAttack: 0x74dfe8,
      spawnDefend: 0xff7259,
      earth: 0x111722,
      ambient: 0.3,
      brazier: 4,
      accentGlow: false,
    } satisfies MapPalette,
  },
} as const;

/** Character look defaults. Options are enumerated in src/character/types.ts. */
export const CHARACTER_DEFAULT = {
  sex: 'female',
  build: 'athletic',
  face: 'b',
  hair: 'fPonytail',
  skin: '#e8b48f',
  hairColor: '#2a1b33',
  eyeColor: '#3fc9ab',
  morphs: { jaw: 0.5, cheek: 0.5, brow: 0.5 },
} as const;
