/**
 * Training drill: one player, one ally construct and two enemy constructs share
 * the arena under the same combat rules. It is PvE training content, not a
 * multiplayer simulation: every brain is local, deterministic and decides only
 * from what a human in that position could see.
 *
 * Purpose: the attack telegraph and the HUD must be readable for all three
 * factions before they are worth anything in match play.
 */

import { ATTACK, DRILL, STEP } from '../core/config';
import {
  canStepNow,
  canSwing,
  createCombatant,
  isAlive,
  isCommitted,
  requestAttack,
  resetCombatant,
  resolveSwings,
  stepCombatant,
  type Combatant,
  type Faction,
  type HitEvent,
} from './combat';
import { hasLineOfSight, stepFacing, type MoveIntent, type SimWorld } from './sim';

interface RosterEntry {
  id: string;
  name: string;
  faction: Faction;
  x: number;
  z: number;
  hp: number;
}

/** Spawn layout: the player and the ally face the two sentinels across the dais. */
const ROSTER: readonly RosterEntry[] = [
  { id: 'player', name: 'Eroe', faction: 'player', x: 0, z: 4.2, hp: 100 },
  { id: 'ally', name: 'Guardiano', faction: 'ally', x: -2.6, z: 1.3, hp: 110 },
  { id: 'enemy-a', name: 'Sentinella I', faction: 'enemy', x: -4.6, z: -2.4, hp: 120 },
  { id: 'enemy-b', name: 'Sentinella II', faction: 'enemy', x: 5.8, z: -0.6, hp: 120 },
];

const IDLE: MoveIntent = Object.freeze({ x: 0, z: 0, sprint: false, throttle: 1 });
/** Bots are stepped sequentially, so one scratch intent is enough for all of them. */
const BOT_INTENT: MoveIntent = {
  x: 0,
  z: 0,
  sprint: false,
  step: false,
  throttle: DRILL.botThrottle,
};
/** Copies the frame intent so the drill can add one edge-triggered step request. */
const PLAYER_INTENT: MoveIntent = { x: 0, z: 0, sprint: false, step: false, throttle: 1 };

export interface Drill {
  combatants: Combatant[];
  elapsed: number;
  /** Seconds of buffered attack input. */
  buffer: number;
  bufferAim: number | null;
  /** Seconds of buffered step input. */
  stepBuffer: number;
}

export function createDrill(world: SimWorld): Drill {
  const combatants = ROSTER.map((entry) =>
    createCombatant(entry.id, entry.name, entry.faction, entry.x, entry.z, entry.hp, world),
  );
  combatants.forEach((combatant, index) => {
    combatant.ai.rank = index;
    combatant.ai.think = DRILL.think[index % DRILL.think.length] + index * 0.08;
  });
  return { combatants, elapsed: 0, buffer: 0, bufferAim: null, stepBuffer: 0 };
}

export function playerOf(drill: Drill): Combatant {
  return drill.combatants[0];
}

export function resetDrill(drill: Drill): void {
  for (const combatant of drill.combatants) resetCombatant(combatant);
  drill.elapsed = 0;
  drill.buffer = 0;
  drill.bufferAim = null;
  drill.stepBuffer = 0;
}

/**
 * Buffers an attack press for a short window and commits the manual aim.
 * No assist: the angle is whatever the pointer or drag points at.
 */
export function queuePlayerAttack(drill: Drill, aim: number | null): void {
  const player = playerOf(drill);
  if (!isAlive(player)) return;
  drill.buffer = ATTACK.buffer;
  drill.bufferAim = aim;
  // A held attack sends this every frame. Once the swing is committed the manual
  // aim must not keep turning it: the telegraph already shows the locked arc.
  if (aim !== null && Number.isFinite(aim) && !isCommitted(player.attack.phase)) {
    player.actor.facing = aim;
  }
}

/**
 * Buffers a step press. The gate is the same one the HUD reads, so a press that
 * would be refused (committed swing, downed, cooldown, stamina) is not queued
 * either. It can never fire the indicator and the input into disagreement.
 */
export function queuePlayerStep(drill: Drill): void {
  const player = playerOf(drill);
  if (!canStepNow(player)) return;
  drill.stepBuffer = STEP.buffer;
}

function nearestOpponent(combatants: readonly Combatant[], self: Combatant): Combatant | null {
  let best: Combatant | null = null;
  let bestDistance = Infinity;
  const selfHostile = self.faction === 'enemy';
  for (const other of combatants) {
    if (other === self || !isAlive(other)) continue;
    if ((other.faction === 'enemy') === selfHostile) continue;
    const distance = Math.hypot(other.actor.pos.x - self.actor.pos.x, other.actor.pos.z - self.actor.pos.z);
    if (distance < bestDistance) {
      best = other;
      bestDistance = distance;
    }
  }
  return best;
}

/** A bot targets only what a body in its place could see: range plus line of sight. */
function canSee(bot: Combatant, target: Combatant, world: SimWorld): boolean {
  const distance = Math.hypot(
    target.actor.pos.x - bot.actor.pos.x,
    target.actor.pos.z - bot.actor.pos.z,
  );
  if (distance > DRILL.sight) return false;
  return hasLineOfSight(
    world,
    bot.actor.pos.x,
    bot.actor.pos.z,
    target.actor.pos.x,
    target.actor.pos.z,
    DRILL.sightCover,
  );
}

function stepBot(drill: Drill, bot: Combatant, dt: number, world: SimWorld): void {
  if (!isAlive(bot)) {
    stepCombatant(bot, IDLE, dt, world);
    return;
  }

  const ai = bot.ai;
  ai.track = Math.max(0, ai.track - dt);
  ai.react = Math.max(0, ai.react - dt);
  ai.memory = Math.max(0, ai.memory - dt);
  ai.think -= dt;

  const target = nearestOpponent(drill.combatants, bot);
  const visible = target !== null && canSee(bot, target, world);
  let targetDistance = Infinity;

  if (target && visible) {
    targetDistance = Math.hypot(
      target.actor.pos.x - bot.actor.pos.x,
      target.actor.pos.z - bot.actor.pos.z,
    );
    ai.lastX = target.actor.pos.x;
    ai.lastZ = target.actor.pos.z;
    ai.memory = DRILL.memory;
    // Tracking is a cadence, not a servo: the body aims where the target was a
    // moment ago, so a sidestep is a real dodge and a bot is not born locked on.
    if (ai.track <= 0) {
      ai.aimAngle = Math.atan2(target.actor.pos.x - bot.actor.pos.x, target.actor.pos.z - bot.actor.pos.z);
      ai.track = DRILL.track;
    }
    if (!ai.seen) {
      // New contact: a human needs a beat before acting on it.
      ai.seen = true;
      ai.react = DRILL.reaction;
    }
  } else {
    ai.seen = false;
  }

  // No target in sight: walk to the last place it was seen, then back to the post.
  // It cannot track a body behind a wall, which is what makes cover information.
  const goalX = visible ? ai.lastX : ai.memory > 0 ? ai.lastX : bot.anchor.x;
  const goalZ = visible ? ai.lastZ : ai.memory > 0 ? ai.lastZ : bot.anchor.z;
  const goalDx = goalX - bot.actor.pos.x;
  const goalDz = goalZ - bot.actor.pos.z;
  const goalDistance = Math.hypot(goalDx, goalDz) || 1e-4;
  const dirX = goalDx / goalDistance;
  const dirZ = goalDz / goalDistance;

  let ax = 0;
  let az = 0;
  const walkingHome = !visible && ai.memory <= 0;
  if (goalDistance > 0.12) {
    if (walkingHome) {
      ax += dirX;
      az += dirZ;
    } else if (goalDistance > DRILL.engage) {
      ax += dirX;
      az += dirZ;
    } else if (goalDistance < DRILL.retreat) {
      ax -= dirX * 0.9;
      az -= dirZ * 0.9;
    }
  }

  // Each construct circles on its own phase so the two never stack up. Only a
  // tracked body is worth orbiting: circling a remembered point reads as noise.
  if (visible) {
    const orbit = Math.sin(drill.elapsed * DRILL.orbitSpeed + ai.rank * 1.7) * DRILL.strafe;
    ax -= dirZ * orbit;
    az += dirX * orbit;
  }

  // The sentinels own the same movement verb as the player and pay through the
  // same gate: stamina, cooldown, windup/active refusal, the recovery window and
  // the downed state. They spend it to enter swing reach from outside it, and to
  // break an opponent that got inside their retreat band. A step needs a target
  // it can see: no dashing at a memory.
  // With ranged weapons reach exceeds the engage band, so a step closes gaps
  // whenever the target is inside the engage band but outside the retreat band.
  const closing = targetDistance > DRILL.retreat && targetDistance <= DRILL.stepEngage;
  const retreating = targetDistance < DRILL.retreat;
  BOT_INTENT.step = visible && (closing || retreating) && canStepNow(bot);
  BOT_INTENT.x = ax;
  BOT_INTENT.z = az;
  // Returning to the post is a walk, not a hunt.
  BOT_INTENT.throttle = walkingHome ? DRILL.botThrottle * 0.6 : DRILL.botThrottle;

  // Facing follows the last refreshed aim point, never the live body.
  if (!isCommitted(bot.attack.phase)) {
    const faceAngle = visible || ai.memory > 0 ? ai.aimAngle : Math.atan2(ax, az);
    if (ax !== 0 || az !== 0 || visible || ai.memory > 0) stepFacing(bot.actor, faceAngle, dt);
  }

  if (
    visible &&
    targetDistance <= ATTACK.reach * 0.9 &&
    ai.think <= 0 &&
    ai.react <= 0 &&
    requestAttack(bot, ai.aimAngle)
  ) {
    const base = DRILL.think[ai.rank % DRILL.think.length];
    ai.think = base + DRILL.thinkSpread * (0.5 + 0.5 * Math.sin(drill.elapsed * 0.9));
  }

  stepCombatant(bot, BOT_INTENT, dt, world);
}

/** Keeps bodies from occupying the same space. Deterministic pairwise pass. */
function separate(combatants: readonly Combatant[]): void {
  for (let i = 0; i < combatants.length; i += 1) {
    const a = combatants[i];
    if (!isAlive(a)) continue;
    for (let j = i + 1; j < combatants.length; j += 1) {
      const b = combatants[j];
      if (!isAlive(b)) continue;
      const dx = b.actor.pos.x - a.actor.pos.x;
      const dz = b.actor.pos.z - a.actor.pos.z;
      const distance = Math.hypot(dx, dz);
      if (distance >= DRILL.separation) continue;
      const nx = distance > 1e-4 ? dx / distance : 1;
      const nz = distance > 1e-4 ? dz / distance : 0;
      const push = (DRILL.separation - distance) / 2;
      a.actor.pos.x -= nx * push;
      a.actor.pos.z -= nz * push;
      b.actor.pos.x += nx * push;
      b.actor.pos.z += nz * push;
    }
  }
}

/**
 * One simulation step. `intent` is the player's movement for this step; the
 * player's attack is queued separately so presses are buffered, never repeated.
 */
export function stepDrill(drill: Drill, intent: MoveIntent, dt: number, world: SimWorld): HitEvent[] {
  drill.elapsed += dt;
  drill.buffer = Math.max(0, drill.buffer - dt);
  drill.stepBuffer = Math.max(0, drill.stepBuffer - dt);

  const player = playerOf(drill);
  if (drill.buffer > 0 && canSwing(player)) {
    requestAttack(player, drill.bufferAim ?? player.actor.facing);
    drill.buffer = 0;
    // The swing owns the body from this step on. A step queued just before it
    // must not survive and fire out of the attack it was pressed alongside.
    drill.stepBuffer = 0;
  }

  PLAYER_INTENT.x = intent.x;
  PLAYER_INTENT.z = intent.z;
  PLAYER_INTENT.sprint = intent.sprint;
  PLAYER_INTENT.throttle = intent.throttle;
  PLAYER_INTENT.step = false;
  if (drill.stepBuffer > 0 && canStepNow(player)) {
    PLAYER_INTENT.step = true;
    drill.stepBuffer = 0;
  }

  stepCombatant(player, PLAYER_INTENT, dt, world);
  for (const combatant of drill.combatants) {
    if (combatant !== player) stepBot(drill, combatant, dt, world);
  }

  const hits = resolveSwings(drill.combatants, DRILL.respawn, world);
  separate(drill.combatants);
  return hits;
}
