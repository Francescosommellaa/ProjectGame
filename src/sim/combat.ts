/**
 * Combat state machine (COMBAT_SYSTEM §2). Pure simulation: no DOM, no timers,
 * no randomness. Every swing is a declared sequence of phases, and the hitbox is
 * an arc that the renderer draws from the same constants, so what the opponent
 * sees is exactly what can hit them.
 */

import { ATTACK, BUSH, DRILL, STAMINA } from '../core/config';
import {
  DEFAULT_WEAPON_ID,
  rangeFalloff,
  weaponById,
  type WeaponDef,
  type WeaponStats,
} from './weapons';
import { clamp } from '../core/math';
import { teamOfFaction, type TeamId } from './teams';
import {
  canStep,
  createActor,
  hasLineOfSight,
  stepActor,
  type ActorState,
  type MoveIntent,
  type SimWorld,
} from './sim';

export type Faction = 'player' | 'ally' | 'enemy';

export type AttackPhase = 'idle' | 'windup' | 'active' | 'recovery';

export interface AttackState {
  phase: AttackPhase;
  /** Seconds already spent inside the current phase. */
  time: number;
  cooldown: number;
  /** Targets already struck by this swing; one hit per target per swing. */
  hitIds: string[];
}

export interface Combatant {
  id: string;
  name: string;
  faction: Faction;
  /** Roster identity. Never derived from the attacking/defending role. */
  team: TeamId;
  actor: ActorState;
  /** Equipped weapon id; stats come from src/sim/weapons.ts. */
  weaponId: string;
  /** Equipped shield id. */
  shieldId: string;
  /** Equipped ability ids (max ECONOMY.maxAbilities). */
  abilities: string[];
  /** Match currency available to this combatant. */
  money: number;
  /** Rounds left in the current magazine. */
  ammo: number;
  /** Seconds left on an active reload; 0 when not reloading. */
  reloadTimer: number;
  attack: AttackState;
  /** Where the combatant respawns after being downed. */
  anchor: { x: number; z: number };
  /** Seconds left before returning to the arena; 0 while standing. */
  downed: number;
  /** Deterministic bot bookkeeping; inert for the player. */
  ai: {
    think: number;
    rank: number;
    react: number;
    track: number;
    memory: number;
    seen: boolean;
    aimAngle: number;
    lastX: number;
    lastZ: number;
  };
  /** Seconds this body is forced visible after attacking (bush rule). */
  reveal: number;
  /** Last hostile that damaged this body, for a credible retaliation. */
  lastHitBy: string | null;
  /** Seconds the damage memory lasts. */
  hitMemory: number;
  /**
   * A body that is holding a channel (plant / defuse) stands still by rule.
   * Bots read this flag; the player's own movement is read from the intent.
   */
  holding: boolean;
}

export interface HitEvent {
  attackerId: string;
  targetId: string;
  damage: number;
  /** Impact point on the walk plane. */
  x: number;
  z: number;
}

export function createCombatant(
  id: string,
  name: string,
  faction: Faction,
  x: number,
  z: number,
  hp: number,
  world: SimWorld,
  weaponId: string = DEFAULT_WEAPON_ID,
  money: number = 0,
): Combatant {
  const actor = createActor(world, x, z);
  actor.hp = hp;
  actor.maxHp = hp;
  return {
    id,
    name,
    faction,
    team: teamOfFaction(faction),
    actor,
    weaponId,
    shieldId: 'none',
    abilities: [],
    money,
    ammo: weaponById(weaponId).stats.ammo,
    reloadTimer: 0,
    attack: { phase: 'idle', time: 0, cooldown: 0, hitIds: [] },
    anchor: { x, z },
    downed: 0,
    ai: {
      think: 0,
      rank: 0,
      react: 0,
      track: 0,
      memory: 0,
      seen: false,
      aimAngle: 0,
      lastX: x,
      lastZ: z,
    },
    reveal: 0,
    lastHitBy: null,
    hitMemory: 0,
    holding: false,
  };
}

export function isAlive(combatant: Combatant): boolean {
  return combatant.downed <= 0;
}

/** During anticipation and the active window the facing is committed: no aiming out of a swing. */
export function isCommitted(phase: AttackPhase): boolean {
  return phase === 'windup' || phase === 'active';
}

export function canSwing(combatant: Combatant): boolean {
  return (
    isAlive(combatant) &&
    combatant.attack.phase === 'idle' &&
    combatant.attack.cooldown <= 0 &&
    combatant.reloadTimer <= 0 &&
    combatant.ammo > 0
  );
}

/**
 * The single gate for "would a step press be accepted right now?".
 * HUD readiness and input buffering both read this, so the indicator can never
 * promise a step the simulation would refuse: no readiness in windup, in the
 * active window, while downed, on cooldown or without stamina.
 */
export function canStepNow(combatant: Combatant): boolean {
  return isAlive(combatant) && !isCommitted(combatant.attack.phase) && canStep(combatant.actor);
}

export function weaponOf(combatant: Combatant): WeaponDef {
  return weaponById(combatant.weaponId);
}

export function attackMobility(phase: AttackPhase, weapon: WeaponDef = weaponById(DEFAULT_WEAPON_ID)): number {
  if (phase === 'windup') return weapon.stats.windupMobility;
  if (phase === 'active') return weapon.stats.activeMobility;
  if (phase === 'recovery') return weapon.stats.recoveryMobility;
  return 1;
}

/** 0..1 across the current phase; the HUD and the telegraph both read this. */
export function attackProgress(combatant: Combatant): number {
  const attack = combatant.attack;
  const weapon = weaponOf(combatant);
  if (attack.phase === 'windup') return clamp(attack.time / weapon.stats.windup, 0, 1);
  if (attack.phase === 'active') return clamp(attack.time / weapon.stats.active, 0, 1);
  if (attack.phase === 'recovery') return clamp(attack.time / weapon.stats.recovery, 0, 1);
  return 0;
}

/**
 * Starts a swing, committing the facing to the manual aim of this instant.
 * Returns false while recovering, cooling down or downed.
 */
export function requestAttack(combatant: Combatant, facing?: number): boolean {
  if (!canSwing(combatant)) return false;
  if (facing !== undefined && Number.isFinite(facing)) combatant.actor.facing = facing;
  combatant.attack.phase = 'windup';
  combatant.attack.time = 0;
  combatant.attack.hitIds.length = 0;
  // A swing is readable, even from a bush: the attacker gives away position.
  combatant.reveal = Math.max(combatant.reveal, BUSH.attackReveal);
  return true;
}

function advanceAttack(combatant: Combatant, dt: number): void {
  const attack = combatant.attack;
  const weapon = weaponOf(combatant);
  let remaining = dt;

  for (let guard = 0; guard < 4 && remaining > 0; guard += 1) {
    if (attack.phase === 'idle') {
      // Reload handling: when the magazine is empty, refill it over reloadTime.
      if (combatant.ammo <= 0 && combatant.reloadTimer <= 0) {
        combatant.reloadTimer = weapon.stats.reloadTime;
      }
      if (combatant.reloadTimer > 0) {
        combatant.reloadTimer = Math.max(0, combatant.reloadTimer - remaining);
        if (combatant.reloadTimer <= 0) {
          combatant.ammo = weapon.stats.ammo;
        }
        return;
      }
      attack.cooldown = Math.max(0, attack.cooldown - remaining);
      return;
    }
    const duration =
      attack.phase === 'windup'
        ? weapon.stats.windup
        : attack.phase === 'active'
          ? weapon.stats.active
          : weapon.stats.recovery;
    const left = duration - attack.time;
    if (remaining < left) {
      attack.time += remaining;
      return;
    }
    remaining -= left;
    if (attack.phase === 'windup') {
      attack.phase = 'active';
      attack.time = 0;
    } else if (attack.phase === 'active') {
      // The shot fires here: consume one round.
      combatant.ammo = Math.max(0, combatant.ammo - 1);
      if (combatant.ammo <= 0) {
        combatant.reloadTimer = weapon.stats.reloadTime;
      }
      attack.phase = 'recovery';
      attack.time = 0;
    } else {
      attack.phase = 'idle';
      attack.time = 0;
      attack.cooldown = weapon.stats.cooldown;
    }
  }
}

function respawn(combatant: Combatant): void {
  const actor = combatant.actor;
  actor.pos.x = combatant.anchor.x;
  actor.pos.z = combatant.anchor.z;
  actor.vel.x = 0;
  actor.vel.z = 0;
  actor.hp = actor.maxHp;
  actor.stamina = STAMINA.max;
  actor.sprinting = false;
  actor.sprintTime = 0;
  actor.restCooldown = 0;
  actor.regenDelay = 0;
  actor.stepTime = 0;
  actor.stepCooldown = 0;
  actor.contactX = 0;
  actor.contactZ = 0;
  actor.knockbackX = 0;
  actor.knockbackZ = 0;
  actor.knockbackTimer = 0;
  combatant.attack.phase = 'idle';
  combatant.attack.time = 0;
  combatant.attack.cooldown = 0;
  combatant.attack.hitIds.length = 0;
  combatant.ammo = weaponById(combatant.weaponId).stats.ammo;
  combatant.reloadTimer = 0;
  combatant.reveal = 0;
  combatant.lastHitBy = null;
  combatant.hitMemory = 0;
  combatant.holding = false;
  // A respawned construct starts from a clean read of the world: no stale aim
  // point and no memory of where the target was before it went down.
  const ai = combatant.ai;
  ai.think = DRILL.think[ai.rank % DRILL.think.length];
  ai.react = 0;
  ai.track = 0;
  ai.memory = 0;
  ai.seen = false;
  ai.aimAngle = actor.facing;
  ai.lastX = combatant.anchor.x;
  ai.lastZ = combatant.anchor.z;
}

function down(combatant: Combatant, respawnAfter: number): void {
  combatant.actor.hp = 0;
  combatant.downed = respawnAfter;
  combatant.actor.vel.x = 0;
  combatant.actor.vel.z = 0;
  combatant.actor.stepTime = 0;
  combatant.actor.contactX = 0;
  combatant.actor.contactZ = 0;
  combatant.actor.knockbackX = 0;
  combatant.actor.knockbackZ = 0;
  combatant.actor.knockbackTimer = 0;
  combatant.attack.phase = 'idle';
  combatant.attack.time = 0;
  combatant.attack.hitIds.length = 0;
  combatant.reveal = Math.max(combatant.reveal, BUSH.damageReveal);
  combatant.holding = false;
}

/** Advances movement plus the attack clock. Movement is slowed by the attack phase. */
/** Rewritten in place per step: stepActor reads it synchronously and retains nothing. */
const STEP_INTENT: MoveIntent = { x: 0, z: 0, sprint: false, step: false, throttle: 1 };

export function stepCombatant(combatant: Combatant, intent: MoveIntent, dt: number, world: SimWorld): void {
  if (!isAlive(combatant)) {
    combatant.downed = Math.max(0, combatant.downed - dt);
    combatant.actor.vel.x = 0;
    combatant.actor.vel.z = 0;
    if (combatant.downed <= 0) respawn(combatant);
    return;
  }

  combatant.reveal = Math.max(0, combatant.reveal - dt);
  combatant.hitMemory = Math.max(0, combatant.hitMemory - dt);
  if (combatant.hitMemory <= 0) combatant.lastHitBy = null;

  advanceAttack(combatant, dt);

  const mobility = attackMobility(combatant.attack.phase, weaponOf(combatant));
  STEP_INTENT.x = intent.x;
  STEP_INTENT.z = intent.z;
  STEP_INTENT.sprint = intent.sprint && combatant.attack.phase === 'idle';
  // A step is allowed while idle and during recovery: cutting the punish window
  // is a learned movement option, and it pays stamina. Windup and the active
  // window stay committed, or the telegraph would move with the swing.
  STEP_INTENT.step = intent.step === true && !isCommitted(combatant.attack.phase);
  STEP_INTENT.throttle = (intent.throttle ?? 1) * mobility;
  // The armory mobility stat is real: it scales locomotion for the equipped
  // weapon, so the number the bench shows is the number the body obeys.
  STEP_INTENT.speedScale = weaponOf(combatant).stats.moveSpeedMult;
  stepActor(combatant.actor, STEP_INTENT, dt, world);
}

function strikeReaches(attacker: Combatant, target: Combatant, world: SimWorld): boolean {
  const weapon = weaponOf(attacker);
  const dx = target.actor.pos.x - attacker.actor.pos.x;
  const dz = target.actor.pos.z - attacker.actor.pos.z;
  const distance = Math.hypot(dx, dz);
  if (distance > weapon.stats.reach) return false;
  if (distance < 1e-4) return true;
  // Cover is real: a wall between the two bodies stops the arc. Peeking works
  // because the same walls hide the body from a bot's sight.
  if (
    !hasLineOfSight(
      world,
      attacker.actor.pos.x,
      attacker.actor.pos.z,
      target.actor.pos.x,
      target.actor.pos.z,
      weapon.stats.coverHeight,
    )
  ) {
    return false;
  }
  const forwardX = Math.sin(attacker.actor.facing);
  const forwardZ = Math.cos(attacker.actor.facing);
  const cos = (dx * forwardX + dz * forwardZ) / distance;
  return cos >= Math.cos(weapon.stats.halfAngle);
}

function hostile(a: Combatant, b: Combatant): boolean {
  return (a.faction === 'enemy') !== (b.faction === 'enemy');
}

/**
 * Resolves every active swing for one simulation step. One hit per target per
 * swing, no friendly fire, no target acquisition: the arc and the facing decide.
 */
export function resolveSwings(
  combatants: readonly Combatant[],
  respawnAfter: number,
  world: SimWorld,
): HitEvent[] {
  const hits: HitEvent[] = [];

  for (const attacker of combatants) {
    if (attacker.attack.phase !== 'active' || !isAlive(attacker)) continue;
    for (const target of combatants) {
      if (target === attacker || !isAlive(target) || !hostile(attacker, target)) continue;
      if (attacker.attack.hitIds.includes(target.id)) continue;
      if (!strikeReaches(attacker, target, world)) continue;

      const weapon = weaponOf(attacker);
      attacker.attack.hitIds.push(target.id);
      const dx = target.actor.pos.x - attacker.actor.pos.x;
      const dz = target.actor.pos.z - attacker.actor.pos.z;
      const dist = Math.hypot(dx, dz);
      const reach = weapon.stats.reach;
      const t = Math.min(1, dist / Math.max(1e-4, reach));
      const factor = rangeFalloff(weapon.stats, t);

      let dmg = 0;
      if (weapon.stats.pellets <= 1) {
        dmg = Math.max(1, Math.round(weapon.stats.damage * factor));
      } else {
        const perPellet = Math.max(1, Math.round((weapon.stats.damage / weapon.stats.pellets) * factor));
        const targetAng = dist < 1e-4 ? 0 : Math.atan2(dx, dz);
        const facing = attacker.actor.facing;
        let angDelta = targetAng - facing;
        while (angDelta > Math.PI) angDelta -= Math.PI * 2;
        while (angDelta < -Math.PI) angDelta += Math.PI * 2;
        const spread = Math.max(0.01, weapon.stats.spread);
        const halfSpread = Math.min(spread, weapon.stats.halfAngle);
        // The body has a real angular size: at close range every pellet covers
        // it, at long range only the ones whose cone still meets the silhouette.
        const bodyAngle = Math.atan2(ATTACK.bodyRadius, Math.max(0.6, dist));
        let hits = 0;
        const n = weapon.stats.pellets;
        for (let k = 0; k < n; k += 1) {
          const pelletAng = n === 1 ? 0 : -halfSpread + (2 * halfSpread * k) / (n - 1);
          if (Math.abs(angDelta - pelletAng) <= bodyAngle + 0.01) hits += 1;
        }
        if (hits === 0 && Math.abs(angDelta) <= weapon.stats.halfAngle) hits = 1;
        dmg = Math.max(1, hits * perPellet);
      }
      target.actor.hp = Math.max(0, target.actor.hp - dmg);
      target.reveal = Math.max(target.reveal, BUSH.damageReveal);
      // Controlled knockback: creates space for a counter-attack instead of
      // a static trade. Decays through the normal movement step.
      const kdx = target.actor.pos.x - attacker.actor.pos.x;
      const kdz = target.actor.pos.z - attacker.actor.pos.z;
      const kd = Math.hypot(kdx, kdz) || 1;
      target.actor.knockbackX = (kdx / kd) * weapon.stats.knockbackForce;
      target.actor.knockbackZ = (kdz / kd) * weapon.stats.knockbackForce;
      target.actor.knockbackTimer = weapon.stats.knockbackTime;
      target.lastHitBy = attacker.id;
      target.hitMemory = 2.6;
      hits.push({
        attackerId: attacker.id,
        targetId: target.id,
        damage: dmg,
        x: target.actor.pos.x,
        z: target.actor.pos.z,
      });

      if (target.actor.hp <= 0) down(target, respawnAfter);
    }
  }

  return hits;
}

/** Full heal and return to the anchor, used when a drill starts or restarts. */
export function resetCombatant(combatant: Combatant): void {
  combatant.downed = 0;
  respawn(combatant);
}
