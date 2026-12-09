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
  /** Anticipation: aim before the shot fires. */
  windup: 0.14,
  /** Hitbox window (instant hitscan). */
  active: 0.04,
  /** Punish window: recoil. */
  recovery: 0.18,
  /** Minimum gap between shots. */
  cooldown: 0.28,
  /** Knockback applied to the struck target, metres per second of impulse. */
  knockbackForce: 0.6,
  /** Seconds over which the knockback impulse decays. */
  knockbackTime: 0.08,
  /** Input buffer so a press just before readiness is not swallowed. */
  buffer: 0.2,
  /** Centre-to-target reach in metres. */
  reach: 8.0,
  /** Half of the aim cone; the full cone is twice this. */
  halfAngle: 0.04,
  damage: 20,
  damageFalloff: 0.55,
  /**
   * Movement multiplier while winding up / striking / recovering. The swing owns
   * the arc, never the feet: attacking must not root the player, or a trade has
   * no escape and the fight has no footwork. A small weight is kept so the body
   * still reads as committed.
   */
  windupMobility: 0.9,
  activeMobility: 0.85,
  recoveryMobility: 0.96,
  /**
   * A strike is a body-length arc at the walk plane: only cover at least this
   * tall stops it. Crates are low cover you can swing over; walls and pillars
   * block the hit, so they are real cover.
   */
  coverHeight: 1.2,
  /**
   * Share of reach that deals full damage. Falloff starts after it, so a weapon
   * has a real optimal band instead of losing damage from the first metre.
   */
  optimalRangeShare: 0.35,
  /**
   * Angular radius a target presents to a spread weapon at 1 m. Shotgun pellets
   * are counted against this circle, so a point-blank blast lands its full
   * payload and a long shot lands only the pellets that still cover the body.
   */
  bodyRadius: 0.45,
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
  /** Concealment footprint is the leaf silhouette plus this margin, metres. */
  footprintPad: 0.2,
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
  engageRange: 9,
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

/**
 * PvP round / card (Cerca e Distruggi) logic. These are the founder's timings
 * and they live only here: buy 10 s, round 90 s, plant 3 s, fuse 40 s,
 * defuse 5 s. Plant and defuse are automatic: standing in the zone is the
 * whole action. The match format (halves, overtime) is data, so changing it
 * never touches the engine.
 */
export const PVP = {
  /** Buy phase, seconds. The only source of the preparation clock. */
  buyPhase: 10,
  /** Round duration without a planted card, seconds. */
  roundDuration: 90,
  /** Card fuse after planting, seconds. */
  bombFuse: 40,
  /** Planting time, seconds (automatic, interrupted by leaving or contest). */
  plantTime: 3,
  /** Card handoff into the talisman, seconds: the fuse waits for it. */
  cardInsert: 0.5,
  /** Defusing time, seconds (automatic, interrupted by leaving or contest). */
  defuseTime: 5,
  /** Defusing reach from the active talisman, metres. */
  defuseRadius: 2.5,
  /**
   * Buy-phase spawn gate: slab thickness and height, metres. The gate is a real
   * collision box for the whole preparation, so sprint and step cannot cross it.
   */
  spawnBarrierThickness: 0.6,
  spawnBarrierHeight: 3.2,
  /** Dropped-bomb pickup reach, metres. */
  pickupRadius: 2.0,
  /** Inner explosion radius: instant death. */
  explosionKillRadius: 3.5,
  /** Outer explosion radius: progressive damage. */
  explosionDamageRadius: 9,
  /** Maximum damage dealt at the edge of the kill radius to medium distance. */
  explosionMaxDamage: 60,
  /** Seconds over which the explosion wave expands. */
  explosionWaveDuration: 1.0,
  /** Freeze after a round is decided, seconds. */
  roundEndSeconds: 3,
  /** Side-change freeze at halftime and after every overtime round, seconds. */
  sideSwapSeconds: 2.5,
  /**
   * Competitive format (search & destroy) for short mobile sessions: first
   * roster to 5 rounds wins. The sides switch once after four rounds played,
   * whatever the score. A 4-4 regulation goes to overtime: sides switch after
   * every overtime round and two rounds of advantage win the match.
   */
  roundsToWin: 5,
  /** Sides switch after this many rounds played, once, during regulation. */
  sideSwitchAfterRounds: 4,
  /** Longest regulation: 4-4 is the only score that cannot reach 5 in time. */
  regulationRounds: 8,
  /** Overtime advantage that closes the match. */
  overtimeWinBy: 2,
} as const;

/** Warm-up before the first competitive round (D21). */
export const WARMUP = {
  /** Automatic respawn while players familiarise with the map. */
  respawnSeconds: 2,
  /** Loading cap; the session cancels if not every participant is ready. */
  readyTimeoutSeconds: 45,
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
  followLambda: 16,
} as const;

export const HUB_CAMERA = {
  /**
   * Hub rig: a closer hero shot from inside the spawn, so the outer gate wall
   * never cuts the body in half. Never used in a match.
   */
  offset: { x: 3.1, y: 2.55, z: 3.5 },
  lookHeight: 1.15,
  /** Centre the hero so the hub reads as a character-first menu. */
  lookX: 0,
  /** Slow orbit, so the hub reads as a living place instead of a static menu. */
  orbitSpeed: 0.16,
  orbitAmplitude: 0.12,
} as const;

export const RENDER = {
  maxPixelRatio: 2,
  /** Desktop shadow map. */
  shadowMapSize: 2048,
  /** Touch GPUs pay for every shadow texel: half resolution keeps the same look at this range. */
  shadowMapSizeCoarse: 1024,
} as const;

/**
 * Single competitive presentation profile. The game is PvP-only; there is no
 * PvE presentation profile anymore.
 */
export type VisualMode = 'pvp';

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
  pvp: {
    /** Brawl Stars style: bright, sunny, readable. */
    exposure: 1.18,
    fog: { color: 0xbfe7ff, near: 46, far: 110 },
    hemi: { sky: 0x87ceeb, ground: 0x7a9a5a, intensity: 0.95 },
    key: { color: 0xfff4d6, intensity: 2.7 },
    fill: { color: 0x9ec5ff, intensity: 0.72 },
    rim: { color: 0xffffff, intensity: 0.45 },
    /** Competitive rig: fixed for every player, no dynamic zoom. */
    camera: { x: 0, y: 13.9, z: 10.8 },
    accentGlow: false,
    playerRing: true,
    map: {
      floor: {
        path: [0x6bcf4a, 0x5fbe3f, 0x76d855],
        a: [0xe8c97a, 0xf0d38a, 0xdcb86a],
        b: [0x5bb8e8, 0x4faee0, 0x66c2f0],
        mid: [0x9aa6b8, 0x8e9aaa, 0xa6b2c4],
        attack: [0x4ad9e8, 0x3fcfe0, 0x55e2f0],
        defend: [0xff7a5a, 0xf06a4a, 0xff8a6a],
      },
      wallSide: 0xc46a4a,
      wallTop: 0xf0a080,
      wallDark: 0x5a3a2a,
      trim: 0xffd24a,
      crate: 0xc08444,
      crateBand: 0xffd24a,
      bush: [0x4aa84a, 0x55b855, 0x3f9a3f],
      bushDark: 0x2a6a2a,
      siteA: 0xffd24a,
      siteB: 0x7c5cff,
      shrine: 0xb8a07a,
      shrineTop: 0xe0c89a,
      spawnAttack: 0x4ad9e8,
      spawnDefend: 0xff7a5a,
      earth: 0x4a7a3a,
      ambient: 0.45,
      brazier: 6,
      accentGlow: false,
    } satisfies MapPalette,
  },
} as const;

/** Character look defaults. Options are enumerated in src/character/types.ts. */
export const CHARACTER_DEFAULT = {
  side: 'defense',
  build: 'athletic',
  face: 'b',
  hair: 'fPonytail',
  skin: '#e8b48f',
  hairColor: '#3a2a1a',
  eyeColor: '#3fc9ab',
  morphs: { jaw: 0.5, cheek: 0.5, brow: 0.5 },
} as const;

/**
 * Competitive discipline. The founder schedule is fixed: the first abandon is
 * free, then 5, 10, 20 minutes and doubling. AFK is the same penalty: the
 * warning starts after `afkWarnSeconds` without input and removal follows
 * `afkKickSeconds` later if the player never comes back.
 */
export const PENALTY = {
  firstAbandonMinutes: 0,
  baseMinutes: 5,
  afkWarnSeconds: 60,
  afkKickSeconds: 20,
} as const;
