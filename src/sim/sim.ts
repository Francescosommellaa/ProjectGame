/**
 * Authoritative-capable simulation. Pure TypeScript: no DOM, no rendering.
 * The same module will run on the match server (§29), so nothing here may read
 * input devices, wall-clock time or randomness.
 */

import { approach, approachAngle, clamp } from '../core/math';
import { MOVEMENT, SIM_STEP, STAMINA } from '../core/config';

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
}

export interface MoveIntent {
  /** Raw stick vector, any magnitude; direction is normalised. */
  x: number;
  z: number;
  sprint: boolean;
  /**
   * Analog walk control, 0..1. Omitted means full tilt, which is what keyboard
   * and bots use. Sim never invents a throttle of its own.
   */
  throttle?: number;
}

export interface Aabb {
  x: number;
  z: number;
  hw: number;
  hh: number;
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
  };
}

export function speedOf(actor: ActorState): number {
  return Math.hypot(actor.vel.x, actor.vel.z);
}

/** True when the actor can start a sprint burst right now. */
export function canSprint(actor: ActorState): boolean {
  return !actor.sprinting && actor.restCooldown <= 0 && actor.stamina >= STAMINA.minStart;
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

export function stepActor(actor: ActorState, intent: MoveIntent, dt: number, world: SimWorld): void {
  const throttle = clamp(intent.throttle ?? 1, 0, 1);
  // Normalised inline: this runs for every actor on every step, so it must not
  // allocate a vector object per call.
  const length = Math.hypot(intent.x, intent.z);
  const moving = length > 0.12 && throttle > 0;
  const dirX = moving ? intent.x / length : 0;
  const dirZ = moving ? intent.z / length : 0;

  actor.restCooldown = Math.max(0, actor.restCooldown - dt);
  actor.regenDelay = Math.max(0, actor.regenDelay - dt);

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

  // Sprint stays a committed full burst; normal locomotion follows the stick.
  const targetSpeed = actor.sprinting ? MOVEMENT.sprintSpeed : MOVEMENT.runSpeed * throttle;
  const targetX = moving ? dirX * targetSpeed : 0;
  const targetZ = moving ? dirZ * targetSpeed : 0;

  const opposing = actor.vel.x * targetX + actor.vel.z * targetZ < 0;
  const rate = !moving ? MOVEMENT.decel : opposing ? MOVEMENT.counterAccel : MOVEMENT.accel;

  actor.vel.x = approach(actor.vel.x, targetX, rate * dt);
  actor.vel.z = approach(actor.vel.z, targetZ, rate * dt);

  const nextX = actor.pos.x + actor.vel.x * dt;
  const nextZ = actor.pos.z + actor.vel.z * dt;
  actor.pos.x = nextX;
  actor.pos.z = nextZ;

  resolveCollisions(actor, world);

  if (!moving && Math.hypot(actor.vel.x, actor.vel.z) < 0.02) {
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

function resolveCollisions(actor: ActorState, world: SimWorld): void {
  const r = actor.radius;

  for (const box of world.obstacles) {
    const closestX = clamp(actor.pos.x, box.x - box.hw, box.x + box.hw);
    const closestZ = clamp(actor.pos.z, box.z - box.hh, box.z + box.hh);
    const dx = actor.pos.x - closestX;
    const dz = actor.pos.z - closestZ;
    const d2 = dx * dx + dz * dz;

    if (d2 > r * r) continue;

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
    } else {
      const overX = box.hw + r - Math.abs(actor.pos.x - box.x);
      const overZ = box.hh + r - Math.abs(actor.pos.z - box.z);
      if (overX < overZ) {
        actor.pos.x += Math.sign(actor.pos.x - box.x || 1) * overX;
        actor.vel.x = 0;
      } else {
        actor.pos.z += Math.sign(actor.pos.z - box.z || 1) * overZ;
        actor.vel.z = 0;
      }
    }
  }

  const limitX = world.halfWidth - r;
  const limitZ = world.halfDepth - r;
  if (actor.pos.x < -limitX) {
    actor.pos.x = -limitX;
    actor.vel.x = Math.max(0, actor.vel.x);
  } else if (actor.pos.x > limitX) {
    actor.pos.x = limitX;
    actor.vel.x = Math.min(0, actor.vel.x);
  }
  if (actor.pos.z < -limitZ) {
    actor.pos.z = -limitZ;
    actor.vel.z = Math.max(0, actor.vel.z);
  } else if (actor.pos.z > limitZ) {
    actor.pos.z = limitZ;
    actor.vel.z = Math.min(0, actor.vel.z);
  }
}

/** Fixed-step advance, used by tests and by the client loop. */
export function advance(actor: ActorState, intent: MoveIntent, seconds: number, world: SimWorld): ActorState {
  const steps = Math.max(1, Math.round(seconds / SIM_STEP));
  for (let i = 0; i < steps; i += 1) stepActor(actor, intent, SIM_STEP, world);
  return actor;
}
