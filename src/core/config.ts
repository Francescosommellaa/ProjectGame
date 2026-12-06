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
  followLambda: 9.5,
} as const;

export const RENDER = {
  maxPixelRatio: 2,
  shadowMapSize: 2048,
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
      dais: 0xa8cbe8,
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
