/**
 * PvP round logic: Cerca e Distruggi 4v4 with an arcano artefact (bomb).
 *
 * Pure simulation: deterministic, no DOM, no timers, no randomness. The same
 * module will run on the match server, so every transition is driven by the
 * `dt` passed to `stepPvpMatch`.
 *
 * Mechanics (founder targets):
 *  - Round lasts 2 minutes. If no bomb is planted in time, defenders win.
 *  - Planting the bomb replaces the round timer with a 50 second fuse.
 *  - Defusing takes 5 seconds and may start at the last second: if the defuse
 *    animation begins within the 50 second window the round can still be won by
 *    the defenders, even if it completes after the fuse would have expired.
 *  - The explosion kills enemies in the inner radius and damages enemies at
 *    medium distance progressively, as the shockwave expands.
 */

import { PVP, SIM_STEP } from '../core/config';
import { clamp } from '../core/math';
import { DEFAULT_WEAPON_ID, ECONOMY, SHIELDS, WEAPONS, weaponById, shieldById, abilityById } from './weapons';
import {
  isAlive,
  isCommitted,
  requestAttack,
  type Combatant,
  type Faction,
} from './combat';
import { createSkirmish, playerOf as skirmishPlayerOf, resetSkirmish, stepSkirmish, type Skirmish } from './skirmish';
import { type MoveIntent } from './sim';
import { type TacticalMap } from './map';
import { EMBERHOLD } from './map';

export type PvpTeam = 'attack' | 'defend';

export type BombStatus =
  | 'idle'
  | 'planting'
  | 'planted'
  | 'defusing'
  | 'defused'
  | 'exploded';

export interface BombState {
  status: BombStatus;
  /** Combatant that planted it, if any. */
  planterId: string | null;
  /** Combatant currently carrying the bomb (idle state). */
  carrierId: string | null;
  site: 'A' | 'B' | null;
  pos: { x: number; z: number } | null;
  plantedAt: number | null;
  /** Seconds left on the fuse while planted (frozen while defusing). */
  fuseRemaining: number;
  /** Planting hold progress, 0..1. */
  plantProgress: number;
  plantDuration: number;
  /** Defusing hold progress, 0..1. */
  defuseProgress: number;
  defuseDuration: number;
  defusingById: string | null;
  /** Site radius used for planting. */
  siteRadius: number;
  explosionKillRadius: number;
  explosionDamageRadius: number;
  explosionMaxDamage: number;
}

export interface ExplosionState {
  startedAt: number;
  origin: { x: number; z: number };
  killRadius: number;
  damageRadius: number;
  maxDamage: number;
  waveDuration: number;
  /** Combatant ids already hit by the expanding wave. */
  applied: Set<string>;
  done: boolean;
}

export interface PvpMatch {
  skirmish: Skirmish;
  roundDuration: number;
  /** Initial spawn anchors, restored on a full match reset. */
  initialAnchors: { x: number; z: number }[];
  /** 1-based round number. */
  roundNumber: number;
  /** Score for the attacking side this match. */
  scoreAttack: number;
  /** Score for the defending side this match. */
  scoreDefend: number;
  /** Whether the player/ally side is currently defending (sides swapped). */
  sideFlipped: boolean;
  /** Seconds remaining before an ended round resets and swaps sides. */
  roundEndTimer: number | null;
  bomb: BombState;
  /** Combatants that have been downed this round (no respawn in PvP). */
  dead: Set<string>;
  burns: Map<string, number>;
  explosion: ExplosionState | null;
  roundOver: boolean;
  winner: PvpTeam | null;
  winReason: string | null;
  /** Seconds of buffered attack input. */
  buffer: number;
  bufferAim: number | null;
  /** Seconds remaining of the preparation/buy phase. */
  buyRemaining: number;
  /** Target ids already rewarded for a kill this round. */
  rewardedKills: Set<string>;
  /** Consecutive round losses for economy bonus. */
  lossStreakAttack: number;
  lossStreakDefend: number;
}

export function teamOf(match: PvpMatch, faction: Faction): PvpTeam {
  const base = faction === 'enemy' ? 'defend' : 'attack';
  if (!match.sideFlipped) return base;
  return base === 'attack' ? 'defend' : 'attack';
}

function createBomb(): BombState {
  return {
    status: 'idle',
    planterId: null,
    carrierId: null,
    site: null,
    pos: null,
    plantedAt: null,
    fuseRemaining: PVP.bombFuse,
    plantProgress: 0,
    plantDuration: PVP.plantTime,
    defuseProgress: 0,
    defuseDuration: PVP.defuseTime,
    defusingById: null,
    siteRadius: PVP.siteRadius,
    explosionKillRadius: PVP.explosionKillRadius,
    explosionDamageRadius: PVP.explosionDamageRadius,
    explosionMaxDamage: PVP.explosionMaxDamage,
  };
}

export function createPvpMatch(map: TacticalMap = EMBERHOLD): PvpMatch {
  const skirmish = createSkirmish(map);
  for (const combatant of skirmish.combatants) {
    combatant.money = ECONOMY.startMoney;
    combatant.weaponId = 'sidearm-0';
  }
  const initialAnchors = skirmish.combatants.map((c) => ({ x: c.anchor.x, z: c.anchor.z }));
  return {
    skirmish,
    roundDuration: PVP.roundDuration,
    initialAnchors,
    roundNumber: 1,
    scoreAttack: 0,
    scoreDefend: 0,
    sideFlipped: false,
    roundEndTimer: null,
    bomb: createBomb(),
    dead: new Set<string>(),
    burns: new Map<string, number>(),
    explosion: null,
    roundOver: false,
    winner: null,
    winReason: null,
    buffer: 0,
    bufferAim: null,
    buyRemaining: ECONOMY.buyPhaseSeconds,
    rewardedKills: new Set<string>(),
    lossStreakAttack: 0,
    lossStreakDefend: 0,
  };
}

export function createPvpRound(map: TacticalMap = EMBERHOLD): PvpMatch {
  return createPvpMatch(map);
}

export function createRound(map: TacticalMap = EMBERHOLD): PvpMatch {
  return createPvpMatch(map);
}

export function createMatch(map: TacticalMap = EMBERHOLD): PvpMatch {
  return createPvpMatch(map);
}

export function resetPvpMatch(match: PvpMatch, fullReset: boolean = false): void {
  if (fullReset) {
    // Restore original spawns and scores.
    match.skirmish.combatants.forEach((c, i) => {
      const a = match.initialAnchors[i];
      if (a) {
        c.anchor.x = a.x;
        c.anchor.z = a.z;
      }
    });
    match.sideFlipped = false;
    match.roundNumber = 1;
    match.scoreAttack = 0;
    match.scoreDefend = 0;
    match.lossStreakAttack = 0;
    match.lossStreakDefend = 0;
  } else {
    // Side swap: flip roles and spawns.
    const attackers = match.skirmish.combatants.filter((c) => c.faction === 'player' || c.faction === 'ally');
    const defenders = match.skirmish.combatants.filter((c) => c.faction === 'enemy');
    for (let i = 0; i < Math.min(attackers.length, defenders.length); i += 1) {
      const a = attackers[i].anchor;
      const d = defenders[i].anchor;
      const tmpX = a.x;
      const tmpZ = a.z;
      a.x = d.x;
      a.z = d.z;
      d.x = tmpX;
      d.z = tmpZ;
    }
    match.sideFlipped = !match.sideFlipped;
  }

  // Dead combatants lose their purchased loadout but keep their money.
  for (const combatant of match.skirmish.combatants) {
    if (match.dead.has(combatant.id)) {
      combatant.weaponId = 'sidearm-0';
      combatant.shieldId = 'none';
      combatant.abilities = [];
      combatant.actor.maxHp = 100;
      combatant.actor.hp = 100;
    }
  }
  resetSkirmish(match.skirmish);
  match.roundDuration = PVP.roundDuration;
  match.buyRemaining = ECONOMY.buyPhaseSeconds;
  match.rewardedKills.clear();
  match.bomb = createBomb();
  match.dead.clear();
  match.burns.clear();
  match.explosion = null;
  match.roundOver = false;
  match.winner = null;
  match.winReason = null;
  match.roundEndTimer = null;
  match.buffer = 0;
  match.bufferAim = null;
}

export function resetPvpRound(match: PvpMatch): void {
  resetPvpMatch(match);
}

export function resetRound(match: PvpMatch): void {
  resetPvpMatch(match);
}

export function playerOf(match: PvpMatch): Combatant {
  return skirmishPlayerOf(match.skirmish);
}

function combatantById(match: PvpMatch, id: string): Combatant | null {
  return match.skirmish.combatants.find((c) => c.id === id) ?? null;
}

function distance(a: { x: number; z: number }, b: { x: number; z: number }): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function markDead(match: PvpMatch, combatant: Combatant): void {
  if (match.dead.has(combatant.id)) return;
  match.dead.add(combatant.id);
  combatant.actor.hp = 0;
  combatant.downed = Number.POSITIVE_INFINITY;
}

function aliveAttackers(match: PvpMatch): Combatant[] {
  return match.skirmish.combatants.filter(
    (c) => teamOf(match, c.faction) === 'attack' && isAlive(c),
  );
}

function aliveDefenders(match: PvpMatch): Combatant[] {
  return match.skirmish.combatants.filter(
    (c) => teamOf(match, c.faction) === 'defend' && isAlive(c),
  );
}

function endRound(match: PvpMatch, winner: PvpTeam, reason: string): void {
  if (match.roundOver) return;
  match.roundOver = true;
  match.winner = winner;
  match.winReason = reason;
  if (winner === 'attack') {
    match.scoreAttack += 1;
    match.lossStreakAttack = 0;
    match.lossStreakDefend += 1;
  } else {
    match.scoreDefend += 1;
    match.lossStreakDefend = 0;
    match.lossStreakAttack += 1;
  }
  const losingStreak = winner === 'attack' ? match.lossStreakDefend : match.lossStreakAttack;
  const lossBonus = Math.min(
    ECONOMY.lossMax,
    ECONOMY.lossBase + Math.max(0, losingStreak - 1) * ECONOMY.lossStep,
  );
  for (const combatant of match.skirmish.combatants) {
    const team = teamOf(match, combatant.faction);
    if (team === winner) {
      combatant.money = moneyCap(combatant.money + ECONOMY.winRound);
    } else {
      combatant.money = moneyCap(combatant.money + lossBonus);
    }
  }
}

/** Plant instantly. Returns true on success. */
export function plantBomb(match: PvpMatch, planterId: string, site: 'A' | 'B' | null = null): boolean {
  const planter = combatantById(match, planterId);
  if (!planter || !isAlive(planter)) return false;
  if (match.bomb.status !== 'idle' && match.bomb.status !== 'planting') return false;
  if (teamOf(match, planter.faction) !== 'attack') return false;

  const pos = { x: planter.actor.pos.x, z: planter.actor.pos.z };
  match.bomb.status = 'planted';
  match.bomb.planterId = planterId;
  match.bomb.carrierId = null;
  match.bomb.site = site;
  match.bomb.pos = pos;
  match.bomb.plantedAt = match.skirmish.elapsed;
  match.bomb.fuseRemaining = match.bomb.fuseRemaining > 0 ? match.bomb.fuseRemaining : PVP.bombFuse;
  if (match.bomb.fuseRemaining <= 0) match.bomb.fuseRemaining = PVP.bombFuse;
  match.bomb.plantProgress = 1;
  match.bomb.defuseProgress = 0;
  match.bomb.defusingById = null;
  const planterCombatant = combatantById(match, planterId);
  if (planterCombatant) planterCombatant.money = moneyCap(planterCombatant.money + ECONOMY.plant);
  return true;
}

export function plant(match: PvpMatch, planterId: string, site: 'A' | 'B' | null = null): boolean {
  return plantBomb(match, planterId, site);
}

/** Begin a timed plant (hold). */
export function startPlant(match: PvpMatch, planterId: string, site: 'A' | 'B' | null = null): boolean {
  const planter = combatantById(match, planterId);
  if (!planter || !isAlive(planter)) return false;
  if (match.bomb.status !== 'idle') return false;
  if (teamOf(match, planter.faction) !== 'attack') return false;
  match.bomb.status = 'planting';
  match.bomb.planterId = planterId;
  match.bomb.site = site;
  match.bomb.pos = { x: planter.actor.pos.x, z: planter.actor.pos.z };
  match.bomb.plantProgress = 0;
  return true;
}

export function beginPlant(match: PvpMatch, planterId: string, site: 'A' | 'B' | null = null): boolean {
  return startPlant(match, planterId, site);
}

export function cancelPlant(match: PvpMatch, planterId?: string): void {
  if (match.bomb.status !== 'planting') return;
  if (planterId && match.bomb.planterId !== planterId) return;
  match.bomb.status = 'idle';
  match.bomb.planterId = null;
  match.bomb.carrierId = null;
  match.bomb.site = null;
  match.bomb.pos = null;
  match.bomb.plantProgress = 0;
}

/** Begin defusing (hold). Returns true if started. */
export function startDefuse(match: PvpMatch, defuserId: string): boolean {
  if (match.bomb.status !== 'planted') return false;
  const defuser = combatantById(match, defuserId);
  if (!defuser || !isAlive(defuser)) return false;
  if (teamOf(match, defuser.faction) !== 'defend') return false;
  // Must be within fuse window: defuse may start at the last second.
  if (match.bomb.fuseRemaining <= 0 && match.explosion) return false;
  match.bomb.status = 'defusing';
  match.bomb.defusingById = defuserId;
  match.bomb.defuseProgress = 0;
  return true;
}

export function beginDefuse(match: PvpMatch, defuserId: string): boolean {
  return startDefuse(match, defuserId);
}

export function defuseBomb(match: PvpMatch, defuserId: string): boolean {
  return startDefuse(match, defuserId);
}

export function cancelDefuse(match: PvpMatch, defuserId?: string): void {
  if (match.bomb.status !== 'defusing') return;
  if (defuserId && match.bomb.defusingById !== defuserId) return;
  match.bomb.status = 'planted';
  match.bomb.defusingById = null;
  match.bomb.defuseProgress = 0;
}

export function interruptDefuse(match: PvpMatch, defuserId?: string): void {
  cancelDefuse(match, defuserId);
}

function detonate(match: PvpMatch): void {
  if (match.bomb.status === 'exploded') return;
  match.bomb.status = 'exploded';
  const origin = match.bomb.pos ?? { x: 0, z: 0 };
  match.explosion = {
    startedAt: match.skirmish.elapsed,
    origin,
    killRadius: match.bomb.explosionKillRadius,
    damageRadius: match.bomb.explosionDamageRadius,
    maxDamage: match.bomb.explosionMaxDamage,
    waveDuration: PVP.explosionWaveDuration,
    applied: new Set<string>(),
    done: false,
  };

  // Inner radius: instant death for enemies.
  for (const combatant of match.skirmish.combatants) {
    if (!isAlive(combatant)) continue;
    if (teamOf(match, combatant.faction) !== 'defend') continue;
    if (distance(combatant.actor.pos, origin) <= match.bomb.explosionKillRadius) {
      markDead(match, combatant);
      if (match.explosion) match.explosion.applied.add(combatant.id);
    }
  }

  endRound(match, 'attack', 'bomb exploded');
}

function applyExplosionWave(match: PvpMatch, dt: number): void {
  const explosion = match.explosion;
  if (!explosion || explosion.done) return;
  const elapsed = match.skirmish.elapsed - explosion.startedAt;
  const t = clamp(elapsed / Math.max(1e-4, explosion.waveDuration), 0, 1);
  const waveRadius = explosion.killRadius + (explosion.damageRadius - explosion.killRadius) * t;

  for (const combatant of match.skirmish.combatants) {
    if (!isAlive(combatant)) continue;
    if (teamOf(match, combatant.faction) !== 'defend') continue;
    if (explosion.applied.has(combatant.id)) continue;
    const d = distance(combatant.actor.pos, explosion.origin);
    if (d > explosion.damageRadius) continue;
    if (d > waveRadius) continue;
    // Progressive damage: more at closer range.
    const span = Math.max(1e-4, explosion.damageRadius - explosion.killRadius);
    const factor = 1 - clamp((d - explosion.killRadius) / span, 0, 1);
    const damage = explosion.maxDamage * (0.35 + 0.65 * factor);
    combatant.actor.hp = Math.max(0, combatant.actor.hp - damage);
    if (combatant.actor.hp <= 0) markDead(match, combatant);
    explosion.applied.add(combatant.id);
  }

  if (t >= 1) explosion.done = true;
}

function moneyCap(value: number): number {
  return clamp(value, 0, ECONOMY.maxMoney);
}

/** Buy a weapon during the preparation phase. Returns true on success. */
export function buyWeapon(match: PvpMatch, buyerId: string, weaponId: string): boolean {
  const buyer = combatantById(match, buyerId);
  if (!buyer || !isAlive(buyer)) return false;
  if (match.buyRemaining <= 0) return false;
  const weapon = WEAPONS.find((w) => w.id === weaponId);
  if (!weapon) return false;
  const buyerSide = teamOf(match, buyer.faction);
  if (weapon.side !== 'both' && weapon.side !== buyerSide) return false;
  if (buyer.money < weapon.price) return false;
  buyer.money = moneyCap(buyer.money - weapon.price);
  buyer.weaponId = weapon.id;
  return true;
}

/** Buy a shield during the preparation phase. Returns true on success. */
export function buyShield(match: PvpMatch, buyerId: string, shieldId: string): boolean {
  const buyer = combatantById(match, buyerId);
  if (!buyer || !isAlive(buyer)) return false;
  if (match.buyRemaining <= 0) return false;
  const shield = SHIELDS.find((s) => s.id === shieldId);
  if (!shield) return false;
  if (buyer.money < shield.price) return false;
  const oldMax = buyer.actor.maxHp;
  buyer.money = moneyCap(buyer.money - shield.price);
  buyer.shieldId = shield.id;
  const newMax = 100 + shield.hp;
  const delta = newMax - oldMax;
  buyer.actor.maxHp = newMax;
  buyer.actor.hp = clamp(buyer.actor.hp + delta, 0, newMax);
  return true;
}

/** Buy an ability during the preparation phase. Returns true on success. */
export function buyAbility(match: PvpMatch, buyerId: string, abilityId: string): boolean {
  const buyer = combatantById(match, buyerId);
  if (!buyer || !isAlive(buyer)) return false;
  if (match.buyRemaining <= 0) return false;
  const ability = abilityById(abilityId);
  if (!ability) return false;
  const buyerSide = teamOf(match, buyer.faction);
  if (ability.side !== 'both' && ability.side !== buyerSide) return false;
  if (buyer.abilities.includes(abilityId)) return false;
  if (buyer.abilities.length >= ECONOMY.maxAbilities) return false;
  if (buyer.money < ability.price) return false;
  buyer.money = moneyCap(buyer.money - ability.price);
  buyer.abilities.push(abilityId);
  return true;
}

/** Sell the currently equipped weapon during the preparation phase. */
export function sellWeapon(match: PvpMatch, buyerId: string): boolean {
  const buyer = combatantById(match, buyerId);
  if (!buyer || !isAlive(buyer)) return false;
  if (match.buyRemaining <= 0) return false;
  if (buyer.weaponId === DEFAULT_WEAPON_ID) return false;
  const weapon = weaponById(buyer.weaponId);
  buyer.money = moneyCap(buyer.money + weapon.price);
  buyer.weaponId = DEFAULT_WEAPON_ID;
  return true;
}

/** Sell the currently equipped shield during the preparation phase. */
export function sellShield(match: PvpMatch, buyerId: string): boolean {
  const buyer = combatantById(match, buyerId);
  if (!buyer || !isAlive(buyer)) return false;
  if (match.buyRemaining <= 0) return false;
  if (buyer.shieldId === 'none') return false;
  const shield = shieldById(buyer.shieldId);
  buyer.money = moneyCap(buyer.money + shield.price);
  buyer.shieldId = 'none';
  buyer.actor.maxHp = 100;
  buyer.actor.hp = Math.min(buyer.actor.hp, 100);
  return true;
}

/** Sell one purchased ability during the preparation phase. */
export function sellAbility(match: PvpMatch, buyerId: string, abilityId: string): boolean {
  const buyer = combatantById(match, buyerId);
  if (!buyer || !isAlive(buyer)) return false;
  if (match.buyRemaining <= 0) return false;
  const index = buyer.abilities.indexOf(abilityId);
  if (index < 0) return false;
  const ability = abilityById(abilityId);
  if (!ability) return false;
  buyer.abilities.splice(index, 1);
  buyer.money = moneyCap(buyer.money + ability.price);
  return true;
}

/** One simulation step. */
export function stepPvpMatch(match: PvpMatch, intent: MoveIntent, dt: number): void {
  if (match.roundOver) {
    if (match.roundEndTimer === null) match.roundEndTimer = 3;
    match.roundEndTimer = Math.max(0, match.roundEndTimer - dt);
    if (match.roundEndTimer <= 0) {
      match.roundNumber += 1;
      resetPvpMatch(match);
    }
    return;
  }

  const skirmish = match.skirmish;
  const beforeElapsed = skirmish.elapsed;

  if (match.buyRemaining > 0) {
    match.buyRemaining = Math.max(0, match.buyRemaining - dt);
  }

  // Bomb pickup / drop while idle: an attacker can pick up a dropped bomb by
  // walking over it; a dead carrier drops it where they fell.
  if (match.bomb.status === 'idle') {
    if (match.bomb.carrierId) {
      const carrier = combatantById(match, match.bomb.carrierId);
      if (!carrier || !isAlive(carrier)) {
        if (carrier) match.bomb.pos = { x: carrier.actor.pos.x, z: carrier.actor.pos.z };
        match.bomb.carrierId = null;
      }
    }
    if (match.bomb.pos && !match.bomb.carrierId) {
      for (const combatant of skirmish.combatants) {
        if (!isAlive(combatant)) continue;
        if (teamOf(match, combatant.faction) !== 'attack') continue;
        if (distance(combatant.actor.pos, match.bomb.pos) <= 2.0) {
          match.bomb.carrierId = combatant.id;
          match.bomb.pos = null;
          break;
        }
      }
    }
  }

  // Auto-interactions: attackers plant when standing on a site; defenders defuse
  // when standing next to the planted bomb. Keeps the round playable for bots.
  if (!match.roundOver) {
    if (match.bomb.status === 'idle' || match.bomb.status === 'planting') {
      if (match.bomb.status === 'idle') {
        for (const combatant of skirmish.combatants) {
          if (!isAlive(combatant)) continue;
          if (teamOf(match, combatant.faction) !== 'attack') continue;
          // Only the bomb carrier (or anyone, when no carrier tracking) may plant.
          if (match.bomb.carrierId && match.bomb.carrierId !== combatant.id) continue;
          const site = skirmish.map.siteAt(combatant.actor.pos.x, combatant.actor.pos.z);
          if (site) {
            startPlant(match, combatant.id, site.id as 'A' | 'B');
            break;
          }
        }
      }
    }
    if (match.bomb.status === 'planted') {
      for (const combatant of skirmish.combatants) {
        if (!isAlive(combatant)) continue;
        if (teamOf(match, combatant.faction) !== 'defend') continue;
        if (!match.bomb.pos) continue;
        if (distance(combatant.actor.pos, match.bomb.pos) <= 2.5) {
          startDefuse(match, combatant.id);
          break;
        }
      }
    }
  }

  // Cancel plant if planter leaves the site.
  if (match.bomb.status === 'planting' && match.bomb.planterId) {
    const planter = combatantById(match, match.bomb.planterId);
    if (planter && isAlive(planter)) {
      const site = match.bomb.site ? skirmish.map.siteAt(planter.actor.pos.x, planter.actor.pos.z) : null;
      if (!site || site.id !== match.bomb.site) cancelPlant(match);
    }
  }
  // Cancel defuse only if the defuser is downed.
  if (match.bomb.status === 'defusing' && match.bomb.defusingById) {
    const defuser = combatantById(match, match.bomb.defusingById);
    if (!defuser || !isAlive(defuser)) cancelDefuse(match);
  }

  // Buffer attack input for the player.
  match.buffer = Math.max(0, match.buffer - dt);
  // We delegate movement/combat to stepSkirmish, which also buffers player
  // attacks internally. Mirror its buffer fields is not required; we keep our
  // own for API parity but rely on skirmish's.
  const hits = stepSkirmish(skirmish, intent, dt);

  // Economy: kill rewards.
  for (const hit of hits) {
    const target = combatantById(match, hit.targetId);
    if (!target || !match.dead.has(target.id)) continue;
    if (match.rewardedKills.has(target.id)) continue;
    match.rewardedKills.add(target.id);
    const killer = combatantById(match, hit.attackerId);
    if (killer) killer.money = moneyCap(killer.money + ECONOMY.kill);
  }

  // Re-apply no-respawn: stepSkirmish respawns after SKIRMISH.respawn seconds.
  for (const combatant of skirmish.combatants) {
    if (match.dead.has(combatant.id)) {
      combatant.actor.hp = 0;
      combatant.downed = Number.POSITIVE_INFINITY;
    }
    if (combatant.actor.hp <= 0 && !match.dead.has(combatant.id)) {
      match.dead.add(combatant.id);
      combatant.downed = Number.POSITIVE_INFINITY;
    }
  }

  const elapsed = skirmish.elapsed;

  // Timed plant progression.
  if (match.bomb.status === 'planting') {
    const planter = match.bomb.planterId ? combatantById(match, match.bomb.planterId) : null;
    if (!planter || !isAlive(planter)) {
      cancelPlant(match);
    } else {
      match.bomb.plantProgress = clamp(
        match.bomb.plantProgress + dt / Math.max(1e-4, match.bomb.plantDuration),
        0,
        1,
      );
      match.bomb.pos = { x: planter.actor.pos.x, z: planter.actor.pos.z };
      if (match.bomb.plantProgress >= 1) {
        plantBomb(match, match.bomb.planterId! , match.bomb.site);
      }
    }
  }

  // Bomb logic.
  if (match.bomb.status === 'planted') {
    match.bomb.fuseRemaining = Math.max(0, match.bomb.fuseRemaining - dt);
    if (match.bomb.fuseRemaining <= 0) {
      detonate(match);
    }
  } else if (match.bomb.status === 'defusing') {
    // Freeze fuse while defusing.
    match.bomb.defuseProgress = clamp(
      match.bomb.defuseProgress + dt / Math.max(1e-4, match.bomb.defuseDuration),
      0,
      1,
    );
    const defuser = match.bomb.defusingById ? combatantById(match, match.bomb.defusingById) : null;
    if (!defuser || !isAlive(defuser)) {
      cancelDefuse(match);
    } else if (match.bomb.defuseProgress >= 1) {
      match.bomb.status = 'defused';
      const defuserId = match.bomb.defusingById;
      match.bomb.defusingById = null;
      if (defuserId) {
        const defuser = combatantById(match, defuserId);
        if (defuser) defuser.money = moneyCap(defuser.money + ECONOMY.defuse);
      }
      endRound(match, 'defend', 'bomb defused');
    }
  }

  // Explosion wave progression.
  if (match.explosion) {
    applyExplosionWave(match, dt);
  }

  // Burns (none currently, kept for compatibility).

  // Win conditions by elimination.
  if (!match.roundOver) {
    if (aliveAttackers(match).length === 0) {
      endRound(match, 'defend', 'all attackers eliminated');
    } else if (aliveDefenders(match).length === 0) {
      endRound(match, 'attack', 'all defenders eliminated');
    }
  }

  // Time out without planted bomb.
  if (!match.roundOver && match.bomb.status === 'idle') {
    if (elapsed >= ECONOMY.buyPhaseSeconds + match.roundDuration) {
      endRound(match, 'defend', 'round time expired');
    }
  }
  if (!match.roundOver && match.bomb.status === 'planting') {
    if (elapsed >= ECONOMY.buyPhaseSeconds + match.roundDuration) {
      endRound(match, 'defend', 'round time expired');
    }
  }
}

export function stepPvp(match: PvpMatch, intent: MoveIntent, dt: number): void {
  stepPvpMatch(match, intent, dt);
}

export function stepPvpRound(match: PvpMatch, intent: MoveIntent, dt: number): void {
  stepPvpMatch(match, intent, dt);
}

export function stepRound(match: PvpMatch, intent: MoveIntent, dt: number): void {
  stepPvpMatch(match, intent, dt);
}

// Convenience exports for tests using Skirmish-shaped access.
export { isAlive };
export type { Combatant, Faction, MoveIntent, TacticalMap };
export { EMBERHOLD };
export { PVP };
export type { Skirmish };
export { createSkirmish, resetSkirmish, stepSkirmish };
