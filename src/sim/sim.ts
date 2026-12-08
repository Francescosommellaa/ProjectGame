/**
 * Authoritative-capable simulation. Pure TypeScript: no DOM, no rendering.
 * The same module will run on the match server (§29), so nothing here may read
 * input devices, wall-clock time or randomness.
 *
 * Movement model — "fusion": intent becomes motion inside the same fixed step.
 *  - Velocity is expressed almost immediately (60 ms to full speed, three frames
 *    for a 180° reversal). There is no vehicle-like drift between stick and body.
 *  - A surface never fights the player: the blocked part of the intent is removed
 *    and the tangential part keeps full speed, so walls and corners are carved,
 *    not bumped into.
 *  - Every actor owns a steerable step: a short surge that can bend mid-flight,
 *    be used from a standstill and cancel attack recovery. It costs stamina and
 *    has a cooldown, so it is a decision rather than a second run speed.
 */

import { approach, approachAngle, clamp } from '../core/math';
import { MOVEMENT, SIM_STEP, STAMINA, STEP } from '../core/config';

export interface Vec2 {
  x: number;
  z: number;
}

export interface ActorState {
  pos: Vec2;
  vel: Vec2;
  /** Radians. 0 faces +Z. Presentation only; never feeds hit resolution. */
  facing: number;
  hp: number;
  maxHp: number;
  stamina: number;
  sprinting: boolean;
  /** Remaining seconds of the current burst. */
  sprintTime: number;
  /** Seconds until the next burst is allowed. */
  restCooldown: number;
  /** Seconds until stamina regeneration resumes. */
  regenDelay: number;
  radius: number;
  /** Seconds left of the current step. 0 while walking. */
  stepTime: number;
  /** Seconds until the next step is allowed. */
  stepCooldown: number;
  /** Committed step heading, radians. The stick bends it during the step. */
  stepAngle: number;
  /** Outward normal of the last surface contact; zero when untouched. */
  contactX: number;
  contactZ: number;
  /** Knockback impulse currently acting on the body, metres per second. */
  knockbackX: number;
  knockbackZ: number;
  /** Seconds remaining of the knockback impulse. */
  knockbackTimer: number;
}

export interface MoveIntent {
  /** Raw stick vector, any magnitude; direction is normalised. */
  x: number;
  z: number;
  sprint: boolean;
  /**
   * Edge-triggered: true only on the step that starts a step. A held value is a
   * request that the simulation may accept once, never a repeated trigger.
   */
  step?: boolean;
  /**
   * Analog walk control, 0..1. Omitted means full tilt, which is what keyboard
   * and bots use. Sim never invents a throttle of its own.
   */
  throttle?: number;
  /**
   * Locomotion scale from the equipped weapon (armory mobility stat). It scales
   * run and sprint speed, never the step surge: the step is a body action, not
   * a weapon property.
   */
  speedScale?: number;
  /** Held interact action (plant / defuse / pick up). Voluntary, never automatic. */
  interact?: boolean;
}

export interface Aabb {
  x: number;
  z: number;
  hw: number;
  hh: number;
  /** World height. Omitted means "blocks everything": the safe default. */
  h?: number;
}

export interface SimWorld {
  halfWidth: number;
  halfDepth: number;
  obstacles: readonly Aabb[];
}

export const IDLE_INTENT: MoveIntent = Object.freeze({ x: 0, z: 0, sprint: false });

export function createActor(world: SimWorld, x = 0, z = 0): ActorState {
  return {
    pos: { x: clamp(x, -world.halfWidth, world.halfWidth), z: clamp(z, -world.halfDepth, world.halfDepth) },
    vel: { x: 0, z: 0 },
    facing: 0,
    hp: 100,
    maxHp: 100,
    stamina: STAMINA.max,
    sprinting: false,
    sprintTime: 0,
    restCooldown: 0,
    regenDelay: 0,
    radius: 0.34,
    stepTime: 0,
    stepCooldown: 0,
    stepAngle: 0,
    contactX: 0,
    contactZ: 0,
    knockbackX: 0,
    knockbackZ: 0,
    knockbackTimer: 0,
  };
}

export function speedOf(actor: ActorState): number {
  return Math.hypot(actor.vel.x, actor.vel.z);
}

/** True when the actor can start a sprint burst right now. */
export function canSprint(actor: ActorState): boolean {
  return (
    !actor.sprinting &&
    actor.stepTime <= 0 &&
    actor.restCooldown <= 0 &&
    actor.stamina >= STAMINA.minStart
  );
}

/** True when the actor can start a step right now. Cooldown and stamina are the gate. */
export function canStep(actor: ActorState): boolean {
  return actor.stepTime <= 0 && actor.stepCooldown <= 0 && actor.stamina >= STEP.minStamina;
}

function beginSprint(actor: ActorState): void {
  actor.sprinting = true;
  actor.sprintTime = STAMINA.burst;
  actor.regenDelay = STAMINA.regenDelay;
  actor.stamina = Math.max(0, actor.stamina - STAMINA.startCost);
}

function endSprint(actor: ActorState): void {
  actor.sprinting = false;
  actor.sprintTime = 0;
  actor.restCooldown = STAMINA.restCooldown;
  actor.regenDelay = STAMINA.regenDelay;
}

function beginStep(actor: ActorState, angle: number): void {
  actor.stepTime = STEP.duration;
  actor.stepCooldown = STEP.cooldown;
  actor.stepAngle = angle;
  actor.stamina = Math.max(0, actor.stamina - STEP.cost);
  actor.regenDelay = STAMINA.regenDelay;
  // A step pre-empts a sprint burst but does not add the burst rest penalty:
  // press-and-hold must flow from the surge straight into the sprint.
  actor.sprinting = false;
  actor.sprintTime = 0;
}

export function stepActor(actor: ActorState, intent: MoveIntent, dt: number, world: SimWorld): void {
  const throttle = clamp(intent.throttle ?? 1, 0, 1);
  const speedScale = clamp(intent.speedScale ?? 1, 0.1, 2);
  // Normalised inline: this runs for every actor on every step, so it must not
  // allocate a vector object per call.
  const length = Math.hypot(intent.x, intent.z);
  const moving = length > 0.12 && throttle > 0;
  const intentX = moving ? intent.x / length : 0;
  const intentZ = moving ? intent.z / length : 0;

  actor.restCooldown = Math.max(0, actor.restCooldown - dt);
  actor.regenDelay = Math.max(0, actor.regenDelay - dt);
  actor.stepCooldown = Math.max(0, actor.stepCooldown - dt);

  // A contact lives for exactly one step: the resolver at the end of this step
  // records a fresh one. That makes the response local and deterministic.
  const contactX = actor.contactX;
  const contactZ = actor.contactZ;
  actor.contactX = 0;
  actor.contactZ = 0;

  if (actor.stepTime <= 0 && intent.step === true && canStep(actor)) {
    beginStep(actor, moving ? Math.atan2(intentX, intentZ) : actor.facing);
  }
  const stepping = actor.stepTime > 0;

  if (stepping) {
    actor.stepTime = Math.max(0, actor.stepTime - dt);
    // The heading is committed but not frozen: practice bends it around a corner.
    if (moving) {
      actor.stepAngle = approachAngle(actor.stepAngle, Math.atan2(intentX, intentZ), STEP.steer * dt);
    }
    if (actor.sprinting) {
      actor.sprinting = false;
      actor.sprintTime = 0;
    }
  } else {
    if (actor.sprinting) {
      actor.sprintTime -= dt;
      actor.stamina = Math.max(0, actor.stamina - STAMINA.drain * dt);
      if (actor.sprintTime <= 0 || actor.stamina <= 0 || !intent.sprint || !moving) endSprint(actor);
    } else if (intent.sprint && moving && canSprint(actor)) {
      beginSprint(actor);
    }

    if (!actor.sprinting && actor.regenDelay <= 0) {
      const regen = moving ? STAMINA.regenMoving : STAMINA.regenIdle;
      actor.stamina = Math.min(STAMINA.max, actor.stamina + regen * dt);
    }
  }

  let dirX: number;
  let dirZ: number;
  let targetSpeed: number;

  if (stepping) {
    dirX = Math.sin(actor.stepAngle);
    dirZ = Math.cos(actor.stepAngle);
    targetSpeed = STEP.speed;
  } else {
    dirX = intentX;
    dirZ = intentZ;
    targetSpeed = (actor.sprinting ? MOVEMENT.sprintSpeed : MOVEMENT.runSpeed * throttle) * speedScale;
  }

  // Surface flow. The previous step touched a surface: remove the part of the
  // request that pushes into it and keep the rest at full speed. The player's
  // direction is preserved, not replaced with an automatic one.
  if ((dirX !== 0 || dirZ !== 0) && (contactX !== 0 || contactZ !== 0)) {
    const into = dirX * contactX + dirZ * contactZ;
    if (into < 0) {
      const gx = dirX - contactX * into;
      const gz = dirZ - contactZ * into;
      const tangential = Math.hypot(gx, gz);
      if (tangential > MOVEMENT.flowMin) {
        const flow = MOVEMENT.surfaceFlow / tangential;
        dirX = gx * flow;
        dirZ = gz * flow;
        if (stepping) actor.stepAngle = Math.atan2(gx, gz);
      }
    }
  }

  let knockbackX = 0;
  let knockbackZ = 0;
  if (actor.knockbackTimer > 0) {
    knockbackX = actor.knockbackX;
    knockbackZ = actor.knockbackZ;
    actor.knockbackTimer = Math.max(0, actor.knockbackTimer - dt);
  }
  const targetX = dirX * targetSpeed + knockbackX;
  const targetZ = dirZ * targetSpeed + knockbackZ;

  const opposing = actor.vel.x * targetX + actor.vel.z * targetZ < 0;
  const overspeed = Math.hypot(actor.vel.x, actor.vel.z) > targetSpeed + 0.01;
  const rate = stepping
    ? STEP.accel
    : !moving
      ? MOVEMENT.decel
      : overspeed
        ? MOVEMENT.decel
        : opposing
          ? MOVEMENT.counterAccel
          : MOVEMENT.accel;

  actor.vel.x = approach(actor.vel.x, targetX, rate * dt);
  actor.vel.z = approach(actor.vel.z, targetZ, rate * dt);

  actor.pos.x += actor.vel.x * dt;
  actor.pos.z += actor.vel.z * dt;

  resolveCollisions(actor, world, dirX, dirZ);

  if (!moving && !stepping && Math.hypot(actor.vel.x, actor.vel.z) < 0.02) {
    actor.vel.x = 0;
    actor.vel.z = 0;
  }
}

/**
 * Turns the actor toward a manual aim direction at a bounded angular rate.
 * No magnetism, no assist: only the ergonomics of the turn are smoothed.
 */
export function stepFacing(actor: ActorState, targetAngle: number, dt: number, turnSpeed = 16): void {
  if (!Number.isFinite(targetAngle)) return;
  actor.facing = approachAngle(actor.facing, targetAngle, turnSpeed * dt);
}

/**
 * Circle-versus-AABB resolution. Two passes settle a body wedged between two
 * props. Every contact records its outward normal; `stepActor` uses it next step
 * to flow along the surface instead of pushing into it again.
 */
function resolveCollisions(actor: ActorState, world: SimWorld, requestX: number, requestZ: number): void {
  const r = actor.radius;

  for (let pass = 0; pass < 2; pass += 1) {
    let touched = false;

    for (const box of world.obstacles) {
      const closestX = clamp(actor.pos.x, box.x - box.hw, box.x + box.hw);
      const closestZ = clamp(actor.pos.z, box.z - box.hh, box.z + box.hh);
      const dx = actor.pos.x - closestX;
      const dz = actor.pos.z - closestZ;
      const d2 = dx * dx + dz * dz;

      if (d2 > r * r) continue;
      touched = true;

      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const nz = dz / d;
        actor.pos.x += nx * (r - d);
        actor.pos.z += nz * (r - d);
        const vn = actor.vel.x * nx + actor.vel.z * nz;
        if (vn < 0) {
          actor.vel.x -= vn * nx;
          actor.vel.z -= vn * nz;
        }

        // A convex corner has a diagonal normal. Following it would send the
        // body backwards along its own approach, which is the classic corner
        // grab. Record the face the motion actually grazes instead, so the next
        // step carves around the corner at full speed.
        const outsideX = Math.abs(actor.pos.x - box.x) > box.hw;
        const outsideZ = Math.abs(actor.pos.z - box.z) > box.hh;
        if (outsideX && outsideZ) {
          // Choose from the request, not the post-impact velocity: the impulse
          // has already been redirected and would pick the wrong face.
          const shareX = Math.abs(requestX);
          const shareZ = Math.abs(requestZ);
          if (shareX >= shareZ) {
            actor.contactX = 0;
            actor.contactZ = Math.sign(actor.pos.z - box.z || 1);
          } else {
            actor.contactX = Math.sign(actor.pos.x - box.x || 1);
            actor.contactZ = 0;
          }
        } else {
          actor.contactX = nx;
          actor.contactZ = nz;
        }
      } else {
        // Centre exactly on the box: push out along the shallowest axis.
        const overX = box.hw + r - Math.abs(actor.pos.x - box.x);
        const overZ = box.hh + r - Math.abs(actor.pos.z - box.z);
        if (overX < overZ) {
          const sign = Math.sign(actor.pos.x - box.x || 1);
          actor.pos.x += sign * overX;
          if (actor.vel.x * sign < 0) actor.vel.x = 0;
          actor.contactX = sign;
          actor.contactZ = 0;
        } else {
          const sign = Math.sign(actor.pos.z - box.z || 1);
          actor.pos.z += sign * overZ;
          if (actor.vel.z * sign < 0) actor.vel.z = 0;
          actor.contactX = 0;
          actor.contactZ = sign;
        }
      }
    }

    // Inclusive comparisons: the body rests exactly on the clamp after the
    // first contact, and a strict test would drop the surface every other step.
    // Contact is only consumed by surface flow, which needs `into < 0`, so an
    // actor walking away is unaffected.
    const limitX = world.halfWidth - r;
    const limitZ = world.halfDepth - r;
    if (actor.pos.x <= -limitX) {
      actor.pos.x = -limitX;
      if (actor.vel.x < 0) actor.vel.x = 0;
      actor.contactX = 1;
      actor.contactZ = 0;
      touched = true;
    } else if (actor.pos.x >= limitX) {
      actor.pos.x = limitX;
      if (actor.vel.x > 0) actor.vel.x = 0;
      actor.contactX = -1;
      actor.contactZ = 0;
      touched = true;
    }
    if (actor.pos.z <= -limitZ) {
      actor.pos.z = -limitZ;
      if (actor.vel.z < 0) actor.vel.z = 0;
      actor.contactX = 0;
      actor.contactZ = 1;
      touched = true;
    } else if (actor.pos.z >= limitZ) {
      actor.pos.z = limitZ;
      if (actor.vel.z > 0) actor.vel.z = 0;
      actor.contactX = 0;
      actor.contactZ = -1;
      touched = true;
    }

    if (!touched) break;
  }
}

/** Scratch for the segment clip. The sim is single-threaded and synchronous. */
const RANGE = { t0: 0, t1: 1 };

function clipEdge(p: number, q: number): boolean {
  if (p === 0) return q >= 0;
  const r = q / p;
  if (p < 0) {
    if (r > RANGE.t1) return false;
    if (r > RANGE.t0) RANGE.t0 = r;
  } else {
    if (r < RANGE.t0) return false;
    if (r < RANGE.t1) RANGE.t1 = r;
  }
  return true;
}

/** Liang–Barsky: does the segment enter the box at all? */
function segmentHitsBox(ax: number, az: number, bx: number, bz: number, box: Aabb): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  RANGE.t0 = 0;
  RANGE.t1 = 1;
  return (
    clipEdge(-dx, ax - (box.x - box.hw)) &&
    clipEdge(dx, box.x + box.hw - ax) &&
    clipEdge(-dz, az - (box.z - box.hh)) &&
    clipEdge(dz, box.z + box.hh - az)
  );
}

/**
 * True when the straight segment between two points is not cut by cover at
 * least `minHeight` tall. Pure geometry: sight, strikes and future projectile
 * traces all read the same walls.
 */
export function hasLineOfSight(
  world: SimWorld,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  minHeight = 0,
): boolean {
  for (const box of world.obstacles) {
    if ((box.h ?? Infinity) < minHeight) continue;
    if (segmentHitsBox(ax, az, bx, bz, box)) return false;
  }
  return true;
}

/** Fixed-step advance, used by tests and by the client loop. */
export function advance(actor: ActorState, intent: MoveIntent, seconds: number, world: SimWorld): ActorState {
  const steps = Math.max(1, Math.round(seconds / SIM_STEP));
  for (let i = 0; i < steps; i += 1) stepActor(actor, intent, SIM_STEP, world);
  return actor;
}
