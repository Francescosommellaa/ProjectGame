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
  /** Acceleration toward the requested velocity: about 30 ms to full speed. */
  accel: 180,
  /** Deceleration when the stick is released. */
  decel: 260,
  /** Braking when the input opposes current velocity: 180° in about two frames. */
  counterAccel: 360,
  /** How fast the body turns toward movement when no manual aim is active. */
  moveTurn: 22,
  /**
   * Speed kept when a surface redirects the intent along itself. 1 keeps the full
   * tangential speed: touching a wall at an angle is a carve, not a stutter.
   */
  surfaceFlow: 1,
  /** Below this tangential share the contact is head-on, so the body stops instead of sliding. */
  flowMin: 0.18,
  /** Vertical squash of the walk plane: top-down games read better slightly foreshortened. */
  depthScale: 1,
} as const;

/**
 * The step: a short, steerable surge every actor owns. It is the movement answer
 * to a dodge, not a combat ability: no damage, no invulnerability, no targeting.
 * Press starts it, holding the same control continues into a sprint burst.
 */
export const STEP = {
  /** Active steering window. */
  duration: 0.15,
  /** Surge speed, metres per second. */
  speed: 13.5,
  /** How fast the stick bends the committed heading during the step. */
  steer: 16,
  /** Velocity response, near-instant so the surge reads as the player's own body. */
  accel: 500,
  cost: 18,
  cooldown: 0.52,
  /** Stamina needed to start a step. */
  minStamina: 18,
  /** Press buffer, so a step pressed into recovery is not swallowed. */
  buffer: 0.18,
} as const;

/** Joystick shaping. Ergonomics only: it never chooses a direction for the player. */
export const INPUT = {
  /** Pushing out of the centre needs this tilt. */
  deadzone: 0.10,
  /** Returning to the centre releases below this, so the stick cannot chatter. */
  releaseDeadzone: 0.05,
  /** Expo curve: fine control near the centre, full speed at full tilt. */
  curve: 1.15,
} as const;

/** Presentation-only body language. Reading the body is part of controlling it. */
export const MOTION = {
  /** Sideways lean, radians per m/s of lateral speed. */
  lateralLean: 0.034,
  /** Forward pitch during a step. */
  stepPitch: 0.24,
  leanLambda: 20,
  /** Hard cap so the silhouette never tips over. */
  leanLimit: 0.2,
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
  /**
   * Movement multiplier while winding up / striking / recovering. The swing owns
   * the arc, never the feet: attacking must not root the player, or a trade has
   * no escape and the fight has no footwork. A small weight is kept so the body
   * still reads as committed.
   */
  windupMobility: 0.85,
  activeMobility: 0.78,
  recoveryMobility: 0.95,
  /**
   * A strike is a body-length arc at the walk plane: only cover at least this
   * tall stops it. Crates are low cover you can swing over; walls and pillars
   * block the hit, so they are real cover.
   */
  coverHeight: 1.2,
} as const;

/** Training drill: bots and respawn rules. */
export const DRILL = {
  respawn: 3,
  /** Distance at which a bot stops closing and starts swinging. */
  engage: 1.75,
  /** Distance below which a bot backs off. */
  retreat: 1.0,
  /**
   * Closing step: outside swing reach but inside this range, a bot spends its
   * step to enter attack range. Stamina, cooldown and phase gates still decide
   * whether the step is accepted, exactly as for the player.
   */
  stepEngage: 3.6,
  /** Lateral orbit amplitude, so constructs do not stack. */
  strafe: 0.62,
  orbitSpeed: 0.8,
  /** Base think cadence per bot, plus a deterministic spread. */
  think: [1.05, 1.3, 1.55] as [number, number, number],
  thinkSpread: 0.3,
  /**
   * Perception. A bot targets only what it can see: inside this radius and not
   * cut by cover. It is not omniscient, so a wall is information as well as
   * protection.
   */
  sight: 9,
  /** Cover at least this tall hides a body from a bot's sight. */
  sightCover: 0.9,
  /** How long a bot keeps walking to the last place it saw the target. */
  memory: 1.3,
  /** A human needs a beat to react: no swing and no chase before this expires. */
  reaction: 0.45,
  /** How often the aim point refreshes. Tracking is a cadence, not a servo. */
  track: 0.18,
  /** Bots walk a little slower than a player, so disengaging is always possible. */
  botThrottle: 0.82,
  /** Minimum centre distance between two bodies. */
  separation: 0.8,
} as const;

export const MINIMAP = {
  width: 178,
  height: 122,
  padding: 8,
} as const;

/** World-space status plates. Values are stage pixels at 720p design height. */
export const PLATES = {
  /** Anchor above the body, in metres. Clears the tallest construct silhouette. */
  anchor: 2.35,
  /** Nominal plate box, used to keep two close combatants from covering each other. */
  width: 94,
  height: 30,
  gap: 4,
  /** Never under the top bar. */
  topInset: 58,
  /** Never over the touch controls. */
  bottomInset: 92,
  /** Cull margin in NDC, so a plate does not linger at the frame edge. */
  cullX: 1.15,
  cullY: 1.2,
} as const;

export const ARENA = {
  halfWidth: 15,
  halfDepth: 10,
  playerRadius: 0.34,
  /** Raised dais radius; purely visual, walkable. */
  daisRadius: 3.2,
} as const;

export const CAMERA = {
  fov: 42,
  /** Fixed rig: identical for every player, no dynamic zoom in competitive play. */
  offset: { x: 0, y: 13.9, z: 10.8 },
  lookHeight: 1.05,
  followLambda: 16,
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

export const PRESENTATION = {
  pve: {
    exposure: 1.1,
    fog: { color: 0x2a1b4a, near: 24, far: 68 },
    hemi: { sky: 0x9a8cff, ground: 0x2a1b3f, intensity: 0.85 },
    key: { color: 0xfff1d6, intensity: 2.9 },
    fill: { color: 0x6fd8ff, intensity: 0.85 },
    rim: { color: 0xff7ae0, intensity: 1.0 },
    /** PvE is about spectacle: the camera sits closer, the hero reads bigger. */
    camera: { x: 0, y: 10.8, z: 8.2 },
    floor: [0x7fb7d9, 0x6fa6cc, 0x8cc2e0],
    stone: {
      earth: 0x3a2a4f,
      dais: 0x86accd,
      wall: 0x8e3f86,
      coping: 0xb05aa8,
      tower: 0x7a3576,
      pillar: 0x9a4a94,
      rock: 0x7f3a78,
    },
    accentGlow: true,
    playerRing: false,
  },
  pvp: {
    exposure: 0.98,
    fog: { color: 0x0b1230, near: 30, far: 76 },
    hemi: { sky: 0x6f7dff, ground: 0x1a0f2e, intensity: 0.55 },
    key: { color: 0xffdcb5, intensity: 2.2 },
    fill: { color: 0x6f8cff, intensity: 0.5 },
    rim: { color: 0xff7ae0, intensity: 0.45 },
    /** Competitive rig: fixed for every player, no dynamic zoom. */
    camera: { x: 0, y: 13.9, z: 10.8 },
    floor: [0x3a4158, 0x333a50, 0x424a62],
    stone: {
      earth: 0x1e2233,
      dais: 0x4a5470,
      wall: 0x30384e,
      coping: 0x404962,
      tower: 0x2c3448,
      pillar: 0x39425a,
      rock: 0x353d54,
    },
    accentGlow: false,
    playerRing: true,
  },
} as const;

export type PropKind = 'wall' | 'crate' | 'pillar';

export interface ArenaProp {
  kind: PropKind;
  /** Centre on the walk plane. */
  x: number;
  z: number;
  /** Footprint, full size in metres. */
  w: number;
  d: number;
  /** Visual height. */
  h: number;
}

/**
 * Arena props are both the geometry and the collision footprint, so what the
 * player sees is exactly what blocks movement. No invisible gameplay walls.
 */
export const ARENA_PROPS: readonly ArenaProp[] = [
  { kind: 'pillar', x: -8.4, z: -5.2, w: 1.15, d: 1.15, h: 3.4 },
  { kind: 'pillar', x: 8.4, z: -5.2, w: 1.15, d: 1.15, h: 3.4 },
  { kind: 'pillar', x: -8.4, z: 5.2, w: 1.15, d: 1.15, h: 3.4 },
  { kind: 'pillar', x: 8.4, z: 5.2, w: 1.15, d: 1.15, h: 3.4 },
  { kind: 'crate', x: -4.1, z: 3.6, w: 1.5, d: 1.5, h: 1.05 },
  { kind: 'crate', x: 5.6, z: -3.4, w: 1.7, d: 1.3, h: 0.95 },
  { kind: 'crate', x: 4.9, z: -2.9, w: 1.1, d: 1.1, h: 0.7 },
  { kind: 'wall', x: -2.6, z: -6.6, w: 4.6, d: 0.7, h: 1.35 },
  { kind: 'wall', x: 3.2, z: 6.6, w: 4.2, d: 0.7, h: 1.35 },
  { kind: 'wall', x: -12.2, z: 0.4, w: 0.7, d: 3.6, h: 2.1 },
  { kind: 'wall', x: 12.2, z: -0.4, w: 0.7, d: 3.6, h: 2.1 },
] as const;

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
