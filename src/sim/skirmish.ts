/**
 * Bot skirmish on the competitive map: four attackers (the player plus three
 * allies) against four defenders.
 *
 * The bots exist to test the map before multiplayer: they walk the lanes, take
 * the sites, hold angles, use bushes and rotate on team information. Their
 * knowledge comes from `visibility.ts` only — a bot cannot chase a body behind
 * a wall or inside a bush it has not entered. Reactions are deliberately slow.
 *
 * Pure simulation: deterministic, no DOM, no timers, no randomness.
 */

import { ATTACK, SKIRMISH } from '../core/config';
import { angleDelta } from '../core/math';
import {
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
import { HOLD_POINTS, type TacticalMap } from './map';
import { stepFacing, type MoveIntent, type SimWorld, type Vec2 } from './sim';
import { canSee, teamOf, visibleEnemies, type Team } from './visibility';
import type { SideRole } from './teams';

export type BotRole = 'entry' | 'anchor' | 'lurk';

interface BotSpec {
  team: Team;
  site: 'A' | 'B';
  role: BotRole;
  hold: number;
  rotator: boolean;
}

/**
 * Three attackers cover both sites; two defenders hold each site, one of them
 * inside the bush. The two lurkers are the designated rotators.
 */
const BOT_SPECS: readonly BotSpec[] = Object.freeze([
  { team: 'attack', site: 'A', role: 'entry', hold: 0, rotator: false },
  { team: 'attack', site: 'A', role: 'entry', hold: 1, rotator: false },
  { team: 'attack', site: 'B', role: 'entry', hold: 0, rotator: false },
  { team: 'defend', site: 'A', role: 'anchor', hold: 1, rotator: false },
  { team: 'defend', site: 'A', role: 'lurk', hold: 0, rotator: true },
  { team: 'defend', site: 'B', role: 'anchor', hold: 0, rotator: false },
  { team: 'defend', site: 'B', role: 'lurk', hold: 1, rotator: true },
]);

const ALLY_NAMES = ['Lama I', 'Lama II', 'Lama III'] as const;
const ENEMY_NAMES = ['Sentinella I', 'Sentinella II', 'Sentinella III', 'Sentinella IV'] as const;

export interface BotBrain {
  id: string;
  combatantIndex: number;
  team: Team;
  site: 'A' | 'B';
  homeSite: 'A' | 'B';
  role: BotRole;
  rotator: boolean;
  seed: number;
  /** Seconds until the next perception tick. */
  think: number;
  /** Seconds until the first swing after acquiring a target. */
  reaction: number;
  /** Seconds of target memory after losing sight. */
  targetTimer: number;
  targetId: string | null;
  targetX: number;
  targetZ: number;
  path: Vec2[];
  pathIndex: number;
  repath: number;
  hold: number;
  initialHold: number;
  holdTimer: number;
  rotation: number;
  stuck: number;
  detour: number;
  detourSign: number;
  lastX: number;
  lastZ: number;
}

/**
 * Read-only view of the objective (the carried card and the active talisman).
 * The PvP layer keeps one live reference on the skirmish, so a bot can protect
 * a carrier, hold an active talisman or interrupt a defuse without owning bomb
 * state itself. Positions here are team knowledge, never enemy intel.
 */
export interface SkirmishObjective {
  status: 'idle' | 'planting' | 'planted' | 'defusing' | 'defused' | 'exploded';
  carrierId: string | null;
  planterId: string | null;
  defusingById: string | null;
  site: 'A' | 'B' | null;
  pos: { x: number; z: number } | null;
}

export interface Skirmish {
  map: TacticalMap;
  /**
   * Collision world for this skirmish. It is the map world, plus the temporary
   * buy-phase gates while preparation is running: the same body code resolves
   * against it, so the gates stop sprint and step exactly like a wall.
   */
  world: SimWorld;
  combatants: Combatant[];
  brains: BotBrain[];
  elapsed: number;
  /** Seconds of buffered player attack input. */
  buffer: number;
  bufferAim: number | null;
  /**
   * Combat gate. The competitive match disarms it during the buy phase, when
   * nobody may swing, hit or be hit; the drill and the skirmish bench keep it
   * armed at all times.
   */
  armed: boolean;
  /** Objective view for bot decisions; null in a plain map skirmish. */
  objective: SkirmishObjective | null;
}

const IDLE: MoveIntent = Object.freeze({ x: 0, z: 0, sprint: false, throttle: 1 });
const BOT_INTENT: MoveIntent = { x: 0, z: 0, sprint: false, throttle: 1 };

function spawnRoster(map: TacticalMap): Combatant[] {
  const combatants: Combatant[] = [];
  const playerSpawn = map.spawnPoint('attack', 0);
  combatants.push(createCombatant('player', 'Eroe', 'player', playerSpawn.x, playerSpawn.z, 100, map.world));

  for (let index = 0; index < 3; index += 1) {
    const spawn = map.spawnPoint('attack', index + 1);
    combatants.push(
      createCombatant(`ally-${index + 1}`, ALLY_NAMES[index], 'ally' as Faction, spawn.x, spawn.z, 100, map.world),
    );
  }
  for (let index = 0; index < 4; index += 1) {
    const spawn = map.spawnPoint('defend', index);
    combatants.push(
      createCombatant(`enemy-${index + 1}`, ENEMY_NAMES[index], 'enemy' as Faction, spawn.x, spawn.z, 100, map.world),
    );
  }
  return combatants;
}

function createBrain(spec: BotSpec, combatant: Combatant, index: number): BotBrain {
  return {
    id: combatant.id,
    combatantIndex: index,
    team: spec.team,
    site: spec.site,
    homeSite: spec.site,
    role: spec.role,
    rotator: spec.rotator,
    seed: index * 1.37 + 0.41,
    think: 0.1 + index * 0.045,
    reaction: SKIRMISH.reaction,
    targetTimer: 0,
    targetId: null,
    targetX: combatant.actor.pos.x,
    targetZ: combatant.actor.pos.z,
    path: [],
    pathIndex: 0,
    repath: 0,
    hold: spec.hold,
    initialHold: spec.hold,
    holdTimer: 3.5,
    rotation: SKIRMISH.rotateDelay,
    stuck: 0,
    detour: 0,
    detourSign: index % 2 === 0 ? 1 : -1,
    lastX: combatant.actor.pos.x,
    lastZ: combatant.actor.pos.z,
  };
}

function resetBrain(brain: BotBrain, combatant: Combatant): void {
  brain.site = brain.homeSite;
  brain.think = 0.1 + brain.combatantIndex * 0.045;
  brain.reaction = SKIRMISH.reaction;
  brain.targetTimer = 0;
  brain.targetId = null;
  brain.targetX = combatant.actor.pos.x;
  brain.targetZ = combatant.actor.pos.z;
  brain.path = [];
  brain.pathIndex = 0;
  brain.repath = 0;
  brain.hold = brain.initialHold;
  brain.holdTimer = 3.5;
  brain.rotation = SKIRMISH.rotateDelay;
  brain.stuck = 0;
  brain.detour = 0;
  brain.lastX = combatant.actor.pos.x;
  brain.lastZ = combatant.actor.pos.z;
}

export function createSkirmish(map: TacticalMap): Skirmish {
  const combatants = spawnRoster(map);
  const brains = BOT_SPECS.map((spec, index) => createBrain(spec, combatants[index + 1], index + 1));
  return {
    map,
    world: map.world,
    combatants,
    brains,
    elapsed: 0,
    buffer: 0,
    bufferAim: null,
    armed: true,
    objective: null,
  };
}

export function playerOf(match: Skirmish): Combatant {
  return match.combatants[0];
}

export function resetSkirmish(match: Skirmish): void {
  for (const combatant of match.combatants) resetCombatant(combatant);
  for (const brain of match.brains) resetBrain(brain, match.combatants[brain.combatantIndex]);
  match.elapsed = 0;
  match.buffer = 0;
  match.bufferAim = null;
}

/**
 * Re-assigns each bot its role for the current side assignment, without
 * resetting the body. Called on a side swap: a roster keeps its identity while
 * attack and defence trade places, so the bots must trade their plan too.
 */
export function assignRoles(match: Skirmish, roleOf: (combatant: Combatant) => SideRole): void {
  for (const brain of match.brains) {
    const combatant = match.combatants[brain.combatantIndex];
    const role = roleOf(combatant);
    if (brain.team === role) continue;
    brain.team = role;
    brain.site = brain.homeSite;
    brain.hold = brain.initialHold;
    brain.path = [];
    brain.pathIndex = 0;
    brain.repath = 0;
    brain.targetId = null;
    brain.targetTimer = 0;
    brain.stuck = 0;
    brain.detour = 0;
    brain.rotation = SKIRMISH.rotateDelay;
  }
}

/**
 * Buffers an attack press for a short window and commits the manual aim.
 * No assist: the angle is whatever the pointer or stick points at.
 */
export function queuePlayerAttack(match: Skirmish, aim: number | null): void {
  if (!match.armed) return;
  const player = playerOf(match);
  if (!isAlive(player)) return;
  match.buffer = ATTACK.buffer;
  match.bufferAim = aim;
  if (aim !== null && Number.isFinite(aim) && !isCommitted(player.attack.phase)) {
    player.actor.facing = aim;
  }
}

function holdPointOf(brain: BotBrain): Vec2 {
  const points =
    brain.team === 'attack'
      ? brain.site === 'A'
        ? HOLD_POINTS.attackA
        : HOLD_POINTS.attackB
      : brain.site === 'A'
        ? HOLD_POINTS.defendA
        : HOLD_POINTS.defendB;
  return points[brain.hold % points.length];
}

/** Unique visible hostiles per site, from what the whole team can see. */
function sitePressure(match: Skirmish, team: Team): { A: number; B: number } {
  const pressure = { A: 0, B: 0 };
  const seen = new Set<string>();
  for (const observer of match.combatants) {
    if (!isAlive(observer) || teamOf(observer.faction) !== team) continue;
    for (const enemy of visibleEnemies(observer, match.combatants, match.map)) {
      if (seen.has(enemy.id)) continue;
      const site = match.map.siteAt(enemy.actor.pos.x, enemy.actor.pos.z);
      if (!site) continue;
      seen.add(enemy.id);
      pressure[site.id] += 1;
    }
  }
  return pressure;
}

function perceive(match: Skirmish, brain: BotBrain, self: Combatant): void {
  brain.think = SKIRMISH.think + (brain.combatantIndex % 5) * 0.045;

  const visible = visibleEnemies(self, match.combatants, match.map);
  let best: Combatant | null = null;
  let bestDistance = Infinity;
  for (const enemy of visible) {
    const distance = Math.hypot(
      enemy.actor.pos.x - self.actor.pos.x,
      enemy.actor.pos.z - self.actor.pos.z,
    );
    if (distance > SKIRMISH.engageRange || distance >= bestDistance) continue;
    best = enemy;
    bestDistance = distance;
  }

  if (best) {
    if (brain.targetId !== best.id) {
      brain.reaction = SKIRMISH.reaction + (brain.combatantIndex % 3) * 0.05;
    }
    brain.targetId = best.id;
    brain.targetTimer = 1.7;
    brain.targetX = best.actor.pos.x;
    brain.targetZ = best.actor.pos.z;
  } else if (brain.targetTimer <= 0) {
    brain.targetId = null;
  }

  // Rotation is a team call, not a reaction: only a lurker with a quiet site
  // answers pressure at the other one.
  if (brain.rotator && brain.rotation <= 0 && brain.targetId === null) {
    const pressure = sitePressure(match, 'defend');
    const other = brain.site === 'A' ? 'B' : 'A';
    if (pressure[other] >= SKIRMISH.rotateTrigger && pressure[brain.site] === 0) {
      brain.site = other;
      brain.hold = brain.role === 'lurk' ? (other === 'A' ? 0 : 1) : other === 'A' ? 1 : 0;
      brain.path = [];
      brain.repath = 0;
      brain.rotation = SKIRMISH.rotateDelay;
    }
  }
}

/** Direction toward `goal`, following a nav path and recovering from walls. */
function followPath(
  match: Skirmish,
  brain: BotBrain,
  self: Combatant,
  goal: Vec2,
): { x: number; z: number } | null {
  const last = brain.path[brain.path.length - 1];
  if (!last || Math.hypot(last.x - goal.x, last.z - goal.z) > 2.6) brain.repath = 0;

  if (brain.repath <= 0 || brain.path.length === 0) {
    brain.path = match.map.nav.findPath(self.actor.pos, goal);
    brain.pathIndex = 0;
    brain.repath = SKIRMISH.repath;
    if (brain.path.length === 0) {
      const dx = goal.x - self.actor.pos.x;
      const dz = goal.z - self.actor.pos.z;
      const distance = Math.hypot(dx, dz);
      return distance > 1e-4 ? { x: dx / distance, z: dz / distance } : null;
    }
  }

  const path = brain.path;
  while (brain.pathIndex < path.length - 1) {
    const point = path[brain.pathIndex];
    if (Math.hypot(point.x - self.actor.pos.x, point.z - self.actor.pos.z) >= 0.55) break;
    brain.pathIndex += 1;
  }
  if (brain.pathIndex >= path.length) {
    brain.path = [];
    const dx = goal.x - self.actor.pos.x;
    const dz = goal.z - self.actor.pos.z;
    const distance = Math.hypot(dx, dz);
    return distance > 0.25 ? { x: dx / distance, z: dz / distance } : null;
  }

  const waypoint = path[brain.pathIndex];
  const dx = waypoint.x - self.actor.pos.x;
  const dz = waypoint.z - self.actor.pos.z;
  const distance = Math.hypot(dx, dz);
  if (distance < 1e-4) return null;
  return { x: dx / distance, z: dz / distance };
}

/**
 * Objective-driven goal for a bot, or null when the objective asks nothing.
 * Attackers keep the carrier moving to its site and guard the inserted card;
 * they converge on a defender that is defusing. Defenders approach an active
 * talisman to defuse it. Nothing here reveals an enemy the bot cannot see.
 */
function objectiveGoal(
  match: Skirmish,
  brain: BotBrain,
  self: Combatant,
  objective: SkirmishObjective,
): Vec2 | null {
  const attack = brain.team === 'attack';
  const planted = objective.status === 'planted' || objective.status === 'defusing';

  if (attack) {
    if (planted) {
      if (!objective.pos) return null;
      if (objective.defusingById) {
        const defuser = match.combatants.find((combatant) => combatant.id === objective.defusingById);
        if (defuser && isAlive(defuser)) {
          return { x: defuser.actor.pos.x, z: defuser.actor.pos.z };
        }
      }
      // Guard ring around the talisman, not a stack on the card.
      return {
        x: objective.pos.x + Math.cos(brain.seed) * 1.7,
        z: objective.pos.z + Math.sin(brain.seed) * 1.7,
      };
    }
    if (objective.carrierId === self.id) {
      const site = match.map.sites.find((entry) => entry.id === brain.site);
      return site ? { x: site.x, z: site.z } : null;
    }
    if (objective.status === 'planting' && objective.pos) {
      return { x: objective.pos.x, z: objective.pos.z };
    }
    return null;
  }

  if (planted && objective.pos) return { x: objective.pos.x, z: objective.pos.z };
  return null;
}

function stepBot(match: Skirmish, brain: BotBrain, dt: number): void {
  const self = match.combatants[brain.combatantIndex];
  if (!isAlive(self)) {
    brain.path = [];
    brain.targetId = null;
    brain.targetTimer = 0;
    stepCombatant(self, IDLE, dt, match.world);
    return;
  }
  // A channel (plant or defuse) owns the body: the bot stops, and does not
  // swing, exactly like a player holding the action control.
  if (self.holding) {
    brain.path = [];
    brain.repath = 0;
    stepCombatant(self, IDLE, dt, match.world);
    return;
  }
  if (!match.armed) {
    // Buy phase: the same gates as the player. Perception is cut entirely, so no
    // enemy position can reach a brain, and the body simply waits in its spawn
    // instead of walking a lane it cannot enter yet.
    brain.targetId = null;
    brain.targetTimer = 0;
    brain.path = [];
    brain.pathIndex = 0;
    brain.repath = 0;
    stepCombatant(self, IDLE, dt, match.world);
    return;
  }

  brain.think -= dt;
  brain.repath -= dt;
  brain.reaction -= dt;
  brain.targetTimer -= dt;
  brain.holdTimer -= dt;
  brain.rotation -= dt;
  brain.detour -= dt;

  if (brain.think <= 0) perceive(match, brain, self);

  const target = brain.targetId
    ? (match.combatants.find((combatant) => combatant.id === brain.targetId) ?? null)
    : null;
  const targetVisible = target !== null && canSee(self, target, match.map);
  let targetAngle = self.actor.facing;
  let targetDistance = Infinity;

  if (target && targetVisible) {
    const dx = target.actor.pos.x - self.actor.pos.x;
    const dz = target.actor.pos.z - self.actor.pos.z;
    targetDistance = Math.hypot(dx, dz);
    targetAngle = Math.atan2(dx, dz);
    brain.targetX = target.actor.pos.x;
    brain.targetZ = target.actor.pos.z;
  }

  let goal: Vec2 | null = null;
  let direct = false;
  let facing = self.actor.facing;
  let wantSprint = false;

  if (target && targetVisible) {
    if (targetDistance > SKIRMISH.strikeRange) {
      goal = { x: target.actor.pos.x, z: target.actor.pos.z };
      wantSprint = targetDistance > SKIRMISH.sprintDistance;
    } else if (targetDistance < SKIRMISH.retreatRange) {
      const dx = target.actor.pos.x - self.actor.pos.x;
      const dz = target.actor.pos.z - self.actor.pos.z;
      const length = Math.max(1e-4, Math.hypot(dx, dz));
      goal = { x: self.actor.pos.x - (dx / length) * 1.4, z: self.actor.pos.z - (dz / length) * 1.4 };
      direct = true;
    }
    facing = targetAngle;

    if (
      match.armed &&
      targetDistance <= SKIRMISH.strikeRange &&
      brain.reaction <= 0 &&
      Math.abs(angleDelta(self.actor.facing, targetAngle)) < 0.35
    ) {
      requestAttack(self, targetAngle);
    }
  } else if (brain.targetTimer > 0 && brain.targetId !== null) {
    goal = { x: brain.targetX, z: brain.targetZ };
    facing = Math.atan2(brain.targetX - self.actor.pos.x, brain.targetZ - self.actor.pos.z);
  } else {
    goal = holdPointOf(brain);
    const distance = Math.hypot(goal.x - self.actor.pos.x, goal.z - self.actor.pos.z);
    if (brain.team === 'attack' && distance < 1.4 && brain.holdTimer <= 0) {
      brain.hold = (brain.hold + 1) % (brain.site === 'A' ? HOLD_POINTS.attackA.length : HOLD_POINTS.attackB.length);
      brain.holdTimer = 4 + (brain.combatantIndex % 3) * 0.5;
      brain.path = [];
      brain.repath = 0;
      goal = holdPointOf(brain);
    }
  }

  // The objective outranks a hold point: a carrier walks its site, a planted
  // talisman is retaken or defended, and a defuser is interrupted. Combat above
  // still owns the body while a target is in reach.
  const objective = match.objective;
  if (objective) {
    const planned = objectiveGoal(match, brain, self, objective);
    if (planned) {
      goal = planned;
      direct = false;
      wantSprint =
        brain.role !== 'lurk' &&
        Math.hypot(planned.x - self.actor.pos.x, planned.z - self.actor.pos.z) >
          SKIRMISH.sprintDistance;
    }
  }

  let moveX = 0;
  let moveZ = 0;

  if (target && targetVisible && targetDistance <= SKIRMISH.strikeRange && targetDistance >= SKIRMISH.retreatRange) {
    // Hold the ring, do not stand still: a body that strafes is harder to read.
    const orbit = Math.sin(match.elapsed * 1.6 + brain.seed) * SKIRMISH.strafe;
    moveX = -Math.cos(targetAngle) * orbit;
    moveZ = Math.sin(targetAngle) * orbit;
  } else if (goal) {
    if (direct) {
      const dx = goal.x - self.actor.pos.x;
      const dz = goal.z - self.actor.pos.z;
      const distance = Math.hypot(dx, dz);
      if (distance > 0.2) {
        moveX = dx / distance;
        moveZ = dz / distance;
      }
    } else {
      const direction = followPath(match, brain, self, goal);
      if (direction) {
        moveX = direction.x;
        moveZ = direction.z;
      }
      wantSprint = wantSprint || Math.hypot(goal.x - self.actor.pos.x, goal.z - self.actor.pos.z) > 5;
      if (brain.role === 'lurk') wantSprint = false;
    }
  }

  if (!(target && targetVisible)) {
    if (moveX !== 0 || moveZ !== 0) facing = Math.atan2(moveX, moveZ);
  }

  // Stuck on a corner: drop the path and sidestep for a moment.
  const moved = Math.hypot(self.actor.pos.x - brain.lastX, self.actor.pos.z - brain.lastZ);
  if (dt > 0 && moved / dt < SKIRMISH.stuckSpeed && (moveX !== 0 || moveZ !== 0)) {
    brain.stuck += dt;
  } else {
    brain.stuck = 0;
  }
  brain.lastX = self.actor.pos.x;
  brain.lastZ = self.actor.pos.z;

  if (brain.stuck > SKIRMISH.stuckTime) {
    brain.stuck = 0;
    brain.path = [];
    brain.repath = 0;
    brain.detour = 0.35;
    brain.detourSign = brain.detourSign === 1 ? -1 : 1;
  }
  if (brain.detour > 0 && (moveX !== 0 || moveZ !== 0)) {
    const px = -moveZ * brain.detourSign;
    const pz = moveX * brain.detourSign;
    moveX = moveX * 0.45 + px;
    moveZ = moveZ * 0.45 + pz;
  }

  const magnitude = Math.hypot(moveX, moveZ);
  if (magnitude > 1) {
    moveX /= magnitude;
    moveZ /= magnitude;
  }

  BOT_INTENT.x = moveX;
  BOT_INTENT.z = moveZ;
  BOT_INTENT.sprint = wantSprint && brain.detour <= 0 && magnitude > 0.2;
  BOT_INTENT.throttle = 1;

  if (!isCommitted(self.attack.phase)) stepFacing(self.actor, facing, dt);

  stepCombatant(self, BOT_INTENT, dt, match.world);
}

/** Keeps bodies from occupying the same space, without pushing into walls. */
function separate(match: Skirmish): void {
  const combatants = match.combatants;
  for (let i = 0; i < combatants.length; i += 1) {
    const a = combatants[i];
    if (!isAlive(a)) continue;
    for (let j = i + 1; j < combatants.length; j += 1) {
      const b = combatants[j];
      if (!isAlive(b)) continue;
      const dx = b.actor.pos.x - a.actor.pos.x;
      const dz = b.actor.pos.z - a.actor.pos.z;
      const distance = Math.hypot(dx, dz);
      if (distance >= SKIRMISH.separation) continue;
      const nx = distance > 1e-4 ? dx / distance : 1;
      const nz = distance > 1e-4 ? dz / distance : 0;
      const push = (SKIRMISH.separation - distance) / 2;
      const ax = a.actor.pos.x - nx * push;
      const az = a.actor.pos.z - nz * push;
      const bx = b.actor.pos.x + nx * push;
      const bz = b.actor.pos.z + nz * push;
      if (match.map.isFree(ax, az, a.actor.radius)) {
        a.actor.pos.x = ax;
        a.actor.pos.z = az;
      }
      if (match.map.isFree(bx, bz, b.actor.radius)) {
        b.actor.pos.x = bx;
        b.actor.pos.z = bz;
      }
    }
  }
}

/**
 * One simulation step. `intent` is the player's movement for this step; bot
 * decisions run at their own think cadence. The player's attack is buffered so
 * presses are never swallowed.
 */
export function stepSkirmish(
  match: Skirmish,
  intent: MoveIntent,
  dt: number,
  /** Respawn delay for a warm-up body; ignored by the competitive round. */
  respawnAfter: number = SKIRMISH.respawn,
): HitEvent[] {
  match.elapsed += dt;
  match.buffer = Math.max(0, match.buffer - dt);

  const player = playerOf(match);
  if (match.armed && match.buffer > 0 && canSwing(player)) {
    requestAttack(player, match.bufferAim ?? player.actor.facing);
    match.buffer = 0;
  }
  if (!match.armed) match.buffer = 0;

  stepCombatant(player, intent, dt, match.world);
  for (const brain of match.brains) stepBot(match, brain, dt);

  // A disarmed round resolves no hits at all, so no stale swing can land when
  // the buy phase ends.
  const hits = match.armed ? resolveSwings(match.combatants, respawnAfter, match.world) : [];
  separate(match);
  return hits;
}
