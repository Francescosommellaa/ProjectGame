/**
 * PvP round logic: Cerca e Distruggi 4v4 with a planted artefact (bomb).
 *
 * Pure simulation: deterministic, no DOM, no timers, no randomness. The same
 * module will run on the match server, so every transition is driven by the
 * `dt` passed to `stepPvpMatch`.
 *
 * Structure (docs/COMPETITIVE_RULEBOOK.md):
 *  - preparation: buy window. Nobody fights, nobody touches the bomb, every
 *    body is confined to its own spawn. Ends on the buy clock.
 *  - combat: live round. A plant, the elimination of a whole roster or the end
 *    of the round clock closes it.
 *  - postPlant: the fuse is running. Eliminating the attackers no longer wins
 *    the round for the defenders: only a defuse or the detonation decides it.
 *  - roundEnd / sideSwap / matchEnd: freeze frames with their own clock.
 *
 * Team identity (`alpha` / `bravo`) is separate from the role a team plays
 * (`attack` / `defend`): the roles swap at halftime and in overtime, the
 * rosters never do.
 */

import { PVP, WARMUP } from '../core/config';
import { clamp } from '../core/math';
import {
  DEFAULT_WEAPON_ID,
  ECONOMY,
  SHIELDS,
  WEAPONS,
  abilityById,
  shieldById,
  weaponById,
} from './weapons';
import { isAlive, type Combatant, type Faction } from './combat';
import {
  assignRoles,
  createSkirmish,
  playerOf as skirmishPlayerOf,
  resetSkirmish,
  stepSkirmish,
  type Skirmish,
} from './skirmish';
import { type Aabb, type MoveIntent, type SimWorld } from './sim';
import { EMBERHOLD, type TacticalMap } from './map';
import {
  otherTeam,
  roleOf,
  teamOfFaction,
  teamPlaying,
  type SideRole,
  type TeamId,
} from './teams';

export type { SideRole, TeamId } from './teams';

/** Explicit round/match state. Every transition is listed here. */
export type RoundPhase =
  | 'preparation'
  | 'combat'
  | 'postPlant'
  | 'roundEnd'
  | 'sideSwap'
  | 'matchEnd';

export type MatchPeriod = 'regulation' | 'overtime';

export type BombStatus =
  | 'idle'
  | 'planting'
  | 'planted'
  | 'defusing'
  | 'defused'
  | 'exploded';

/** What the local player may do with the bomb right now, if anything. */
export type BombAction = 'grab' | 'plant' | 'defuse';

export interface BombState {
  status: BombStatus;
  /** Combatant carrying the bomb while idle, if any. */
  carrierId: string | null;
  /** Combatant that planted it, if any. */
  planterId: string | null;
  /** Site the plant started on. */
  site: 'A' | 'B' | null;
  /** Dropped position, while the bomb lies on the ground. */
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
  explosionKillRadius: number;
  explosionDamageRadius: number;
  explosionMaxDamage: number;
  /** Seconds left of the card handoff into the talisman; the fuse waits for it. */
  insertRemaining: number;
  /** True while a living defender stands in the plant site. */
  plantContested: boolean;
  /** True while a living attacker stands in the defuse zone. */
  defuseContested: boolean;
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

/** Per-player competitive record. Lives for the whole match, feeds the end screen. */
export interface CombatantStats {
  kills: number;
  deaths: number;
  assists: number;
}

/**
 * One slab of a spawn gate. The four slabs of a ring sit on the spawn bounds,
 * so the whole spawn is closed: sprints and steps collide with them like walls.
 */
export interface SpawnBarrier {
  /** Role that spawns behind this gate, so it follows the side swap. */
  role: SideRole;
  /** Centre of the slab, world metres. */
  x: number;
  z: number;
  /** Half extents on the ground plane. */
  hw: number;
  hh: number;
  /** World height, metres. */
  h: number;
}

/** Final, immutable result of a decided match. */
export interface MatchResult {
  winner: TeamId;
  scores: Record<TeamId, number>;
  period: MatchPeriod;
  /** Overtime rounds played, 0 when the match ended in regulation. */
  overtimeRounds: number;
}

export interface PvpMatch {
  skirmish: Skirmish;
  /**
   * Pre-match warm-up. Movement and shooting run, but no round, economy,
   * statistics, plant or score is touched. The competitive match starts from a
   * full reset after this flag is cleared.
   */
  warmup: boolean;
  /**
   * Temporary buy-phase gates: one closed ring per spawn. Present in the
   * collision world only while the round is in preparation.
   */
  barriers: SpawnBarrier[];
  /** True while the gates are part of the collision world. */
  barriersActive: boolean;
  /** Initial spawn anchors, restored on a full match reset. */
  initialAnchors: { x: number; z: number }[];
  /** 1-based number of the round being played (or about to be). */
  roundNumber: number;
  /** Rounds already decided in this match. */
  roundsPlayed: number;
  phase: RoundPhase;
  /** Seconds left in a freeze phase (roundEnd, sideSwap, matchEnd). */
  phaseTimer: number;
  period: MatchPeriod;
  /** 1-based overtime round; 0 during regulation and at overtime entry. */
  overtimeRound: number;
  /** Per-combatant kills, deaths and assists for the whole match. */
  stats: Record<string, CombatantStats>;
  /** Damage dealers per victim in the current round, for assist credit. */
  damageBy: Map<string, Set<string>>;
  /** Set once the match is decided; null while it is still being played. */
  result: MatchResult | null;
  /** Which role each roster plays this round. */
  sides: Record<TeamId, SideRole>;
  scores: Record<TeamId, number>;
  /** Seconds left in the round clock; frozen once the bomb is planted. */
  roundRemaining: number;
  bomb: BombState;
  /** Combatants that have been downed this round (no respawn in PvP). */
  dead: Set<string>;
  burns: Map<string, number>;
  explosion: ExplosionState | null;
  /** Team that won the round that just ended. */
  roundWinner: TeamId | null;
  /** Final winner once the match is over. */
  winnerTeam: TeamId | null;
  winReason: string | null;
  /** Seconds of buffered attack input. */
  buffer: number;
  bufferAim: number | null;
  /** Seconds remaining of the preparation/buy phase. */
  buyRemaining: number;
  /** Target ids already rewarded for a kill this round. */
  rewardedKills: Set<string>;
  /** True once the plant credit has been paid this round. */
  plantRewarded: boolean;
  /** Consecutive rounds lost, per roster. */
  lossStreak: Record<TeamId, number>;
}

/* ------------------------------------------------------------------ helpers */

function combatantById(match: PvpMatch, id: string): Combatant | null {
  return match.skirmish.combatants.find((c) => c.id === id) ?? null;
}

function distance(a: { x: number; z: number }, b: { x: number; z: number }): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function moneyCap(value: number): number {
  return clamp(value, 0, ECONOMY.maxMoney);
}

export function roleOfTeam(match: PvpMatch, team: TeamId): SideRole {
  return roleOf(match.sides, team);
}

export function roleOfFaction(match: PvpMatch, faction: Faction): SideRole {
  return roleOf(match.sides, teamOfFaction(faction));
}

/** Kept for the existing call sites: the role the faction plays this round. */
export function teamOf(match: PvpMatch, faction: Faction): SideRole {
  return roleOfFaction(match, faction);
}

export function teamOfRole(match: PvpMatch, side: SideRole): TeamId {
  return teamPlaying(match.sides, side);
}

export function scoreForRole(match: PvpMatch, side: SideRole): number {
  return match.scores[teamPlaying(match.sides, side)];
}

export function matchWinner(match: PvpMatch): TeamId | null {
  if (match.scores.alpha === match.scores.bravo) return null;
  return match.scores.alpha > match.scores.bravo ? 'alpha' : 'bravo';
}

function aliveByRole(match: PvpMatch, side: SideRole): Combatant[] {
  return match.skirmish.combatants.filter(
    (c) => roleOfTeam(match, c.team) === side && isAlive(c),
  );
}

function createBomb(): BombState {
  return {
    status: 'idle',
    carrierId: null,
    planterId: null,
    site: null,
    pos: null,
    plantedAt: null,
    fuseRemaining: PVP.bombFuse,
    plantProgress: 0,
    plantDuration: PVP.plantTime,
    defuseProgress: 0,
    defuseDuration: PVP.defuseTime,
    defusingById: null,
    explosionKillRadius: PVP.explosionKillRadius,
    explosionDamageRadius: PVP.explosionDamageRadius,
    explosionMaxDamage: PVP.explosionMaxDamage,
    insertRemaining: 0,
    plantContested: false,
    defuseContested: false,
  };
}

function markDead(match: PvpMatch, combatant: Combatant): void {
  if (match.dead.has(combatant.id)) return;
  match.dead.add(combatant.id);
  const stats = match.stats[combatant.id];
  if (stats) stats.deaths += 1;
  combatant.actor.hp = 0;
  combatant.downed = Number.POSITIVE_INFINITY;
  combatant.holding = false;
}

function clearChannels(match: PvpMatch): void {
  for (const combatant of match.skirmish.combatants) combatant.holding = false;
}

/**
 * The buy-phase gate ring, built from the spawn data so it can never drift from
 * the map or from the side assignment: each role is fenced inside its own zone.
 */
function buildBarriers(map: TacticalMap): SpawnBarrier[] {
  const thickness = PVP.spawnBarrierThickness;
  const height = PVP.spawnBarrierHeight;
  const barriers: SpawnBarrier[] = [];
  for (const spawn of map.spawns) {
    const halfW = spawn.w / 2 + thickness / 2;
    const halfD = spawn.d / 2 + thickness / 2;
    barriers.push(
      { role: spawn.team, x: spawn.x, z: spawn.z - spawn.d / 2, hw: halfW, hh: thickness / 2, h: height },
      { role: spawn.team, x: spawn.x, z: spawn.z + spawn.d / 2, hw: halfW, hh: thickness / 2, h: height },
      { role: spawn.team, x: spawn.x - spawn.w / 2, z: spawn.z, hw: thickness / 2, hh: halfD, h: height },
      { role: spawn.team, x: spawn.x + spawn.w / 2, z: spawn.z, hw: thickness / 2, hh: halfD, h: height },
    );
  }
  return barriers;
}

/**
 * Swaps the collision world atomically. With the gates active the simulation
 * itself refuses every path out of the spawn; with them removed the same tick
 * opens the map, so no body can be caught in an intermediate state.
 */
function setBarriers(match: PvpMatch, active: boolean): void {
  match.barriersActive = active;
  if (!active) {
    match.skirmish.world = match.skirmish.map.world;
    return;
  }
  const base: SimWorld = match.skirmish.map.world;
  const gates: Aabb[] = match.barriers.map((barrier) => ({
    x: barrier.x,
    z: barrier.z,
    hw: barrier.hw,
    hh: barrier.hh,
    h: barrier.h,
  }));
  match.skirmish.world = { ...base, obstacles: [...base.obstacles, ...gates] };
}

/* ------------------------------------------------------------- construction */

export function createPvpMatch(map: TacticalMap = EMBERHOLD): PvpMatch {
  const skirmish = createSkirmish(map);
  const initialAnchors = skirmish.combatants.map((c) => ({ x: c.anchor.x, z: c.anchor.z }));
  for (const combatant of skirmish.combatants) {
    combatant.money = ECONOMY.startMoney;
    combatant.weaponId = DEFAULT_WEAPON_ID;
    combatant.shieldId = 'none';
    combatant.abilities = [];
    combatant.actor.maxHp = 100;
    combatant.actor.hp = 100;
    combatant.ammo = weaponById(DEFAULT_WEAPON_ID).stats.ammo;
    combatant.reloadTimer = 0;
  }
  const stats: Record<string, CombatantStats> = {};
  for (const combatant of skirmish.combatants) {
    stats[combatant.id] = { kills: 0, deaths: 0, assists: 0 };
  }
  const match: PvpMatch = {
    skirmish,
    warmup: false,
    barriers: buildBarriers(map),
    barriersActive: false,
    initialAnchors,
    roundNumber: 1,
    roundsPlayed: 0,
    phase: 'preparation',
    phaseTimer: 0,
    period: 'regulation',
    overtimeRound: 0,
    stats,
    damageBy: new Map<string, Set<string>>(),
    result: null,
    sides: { alpha: 'attack', bravo: 'defend' },
    scores: { alpha: 0, bravo: 0 },
    roundRemaining: PVP.roundDuration,
    bomb: createBomb(),
    dead: new Set<string>(),
    burns: new Map<string, number>(),
    explosion: null,
    roundWinner: null,
    winnerTeam: null,
    winReason: null,
    buffer: 0,
    bufferAim: null,
    buyRemaining: ECONOMY.buyPhaseSeconds,
    rewardedKills: new Set<string>(),
    plantRewarded: false,
    lossStreak: { alpha: 0, bravo: 0 },
  };
  skirmish.armed = false;
  applyRoles(match);
  assignBombCarrier(match);
  setBarriers(match, true);
  autoBuyBots(match);
  // Bots read the objective through this live reference: the card state is
  // team knowledge, and it is read, never written, by the skirmish step.
  skirmish.objective = match.bomb;
  return match;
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

export function playerOf(match: PvpMatch): Combatant {
  return skirmishPlayerOf(match.skirmish);
}

/* ------------------------------------------------------- match / round flow */

function applyRoles(match: PvpMatch): void {
  assignRoles(match.skirmish, (combatant) => roleOfTeam(match, combatant.team));
}

/** The bomb starts in the hands of an attacker; the player if they attack. */
function assignBombCarrier(match: PvpMatch): void {
  const attackers = match.skirmish.combatants.filter(
    (c) => roleOfTeam(match, c.team) === 'attack',
  );
  const player = playerOf(match);
  const carrier = attackers.find((c) => c === player) ?? attackers[0] ?? null;
  match.bomb.carrierId = carrier ? carrier.id : null;
  match.bomb.pos = null;
}

/** Drops the gun and the shield, keeps credits and unused abilities. */
function resetWeaponAndShield(combatant: Combatant): void {
  combatant.weaponId = DEFAULT_WEAPON_ID;
  combatant.shieldId = 'none';
  combatant.actor.maxHp = 100;
  combatant.actor.hp = 100;
  combatant.ammo = weaponById(DEFAULT_WEAPON_ID).stats.ammo;
  combatant.reloadTimer = 0;
  combatant.holding = false;
  combatant.attack.phase = 'idle';
  combatant.attack.time = 0;
  combatant.attack.cooldown = 0;
  combatant.attack.hitIds.length = 0;
}

function resetLoadout(combatant: Combatant): void {
  resetWeaponAndShield(combatant);
  combatant.abilities = [];
}

/** Shield points still standing on a survivor: the buffer is spent before HP. */
function shieldPointsLeft(combatant: Combatant): number {
  if (combatant.shieldId === 'none') return 0;
  const shield = shieldById(combatant.shieldId);
  return clamp(combatant.actor.hp - 100, 0, shield.hp);
}

/**
 * Starts a fresh round in the current side assignment: preparation phase, fresh
 * bomb, surviving loadouts kept, dead loadouts lost (money is never lost).
 */
function beginRound(match: PvpMatch): void {
  match.roundNumber = match.roundsPlayed + 1;
  const overtime = match.period === 'overtime';
  if (overtime) match.overtimeRound += 1;
  else match.overtimeRound = 0;
  match.phase = 'preparation';
  match.phaseTimer = 0;
  match.buyRemaining = ECONOMY.buyPhaseSeconds;
  match.roundRemaining = PVP.roundDuration;
  match.roundWinner = null;
  match.winReason = null;
  match.explosion = null;
  match.burns.clear();
  match.rewardedKills.clear();
  match.plantRewarded = false;
  match.damageBy.clear();
  match.buffer = 0;
  match.bufferAim = null;
  match.bomb = createBomb();

  // Loadout economy. A survivor keeps the gun, the shield points that are
  // still standing and unused abilities; a dead body loses gun and shield but
  // keeps credits and unused abilities. Overtime is a fresh fixed buy.
  const wasDead = new Set(match.dead);
  for (const combatant of match.skirmish.combatants) {
    if (overtime) {
      resetLoadout(combatant);
      combatant.money = ECONOMY.overtimeMoney;
    } else if (wasDead.has(combatant.id)) {
      resetWeaponAndShield(combatant);
    } else {
      const left = shieldPointsLeft(combatant);
      combatant.shieldId = left > 0 ? combatant.shieldId : 'none';
      combatant.actor.maxHp = 100 + left;
      combatant.actor.hp = combatant.actor.maxHp;
    }
  }
  match.dead.clear();

  resetSkirmish(match.skirmish);
  match.skirmish.armed = false;
  applyRoles(match);
  assignBombCarrier(match);
  setBarriers(match, true);
  match.skirmish.objective = match.bomb;
  autoBuyBots(match);
}

/**
 * Bot economy. Bots share the same prices, credits, refunds and cap as the
 * player, and the whole roster follows one plan: full, force, half, pistol or
 * eco. The plan is read from the roster's average credits, so a team that
 * loses the pistol round forces or saves together instead of scattering buys.
 */
type BuyPlan = 'full' | 'force' | 'half' | 'pistol' | 'eco';

const BOT_BUY: Readonly<
  Record<Exclude<BuyPlan, 'eco'>, { weapons: readonly string[]; shield: 'heavy' | 'light' }>
> = Object.freeze({
  full: { weapons: ['mid-2', 'mid-1', 'short-2', 'short-1', 'sidearm-2', 'sidearm-1'], shield: 'heavy' },
  force: { weapons: ['mid-1', 'short-1', 'sidearm-2', 'sidearm-1'], shield: 'light' },
  half: { weapons: ['short-1', 'sidearm-2', 'sidearm-1'], shield: 'light' },
  pistol: { weapons: ['sidearm-1'], shield: 'light' },
});

function teamBuyPlan(match: PvpMatch, team: TeamId): BuyPlan {
  const roster = match.skirmish.combatants.filter((combatant) => combatant.team === team);
  const average =
    roster.reduce((total, combatant) => total + combatant.money, 0) / Math.max(1, roster.length);
  if (average >= 3300) return 'full';
  if (average >= 2000) return 'force';
  if (average >= 1300) return 'half';
  if (average >= 700) return 'pistol';
  return 'eco';
}

/** Deterministic roster buys during the preparation window. The player is manual. */
function autoBuyBots(match: PvpMatch): void {
  if (!purchaseWindowOpen(match)) return;
  for (const team of ['alpha', 'bravo'] as TeamId[]) {
    const plan = teamBuyPlan(match, team);
    if (plan === 'eco') continue;
    const tier = BOT_BUY[plan];
    for (const combatant of match.skirmish.combatants) {
      if (combatant.team !== team || combatant.faction === 'player' || !isAlive(combatant)) continue;

      const current = weaponById(combatant.weaponId);
      const budget = combatant.money + current.price;
      const target = tier.weapons
        .map((id) => weaponById(id))
        .find((weapon) => weapon.price > current.price && weapon.price <= budget);
      if (target) {
        // The same rule as the player: sell the old gun before the new one.
        if (combatant.weaponId !== DEFAULT_WEAPON_ID && !sellWeapon(match, combatant.id)) continue;
        buyWeapon(match, combatant.id, target.id);
      }

      if (combatant.shieldId !== 'none') continue;
      const wanted = shieldById(tier.shield);
      if (combatant.money >= wanted.price) buyShield(match, combatant.id, wanted.id);
      else if (wanted.id === 'heavy' && combatant.money >= shieldById('light').price) {
        buyShield(match, combatant.id, 'light');
      }
    }
  }
}

export function resetPvpMatch(match: PvpMatch, fullReset: boolean = false): void {
  match.warmup = false;
  if (fullReset) {
    match.skirmish.combatants.forEach((combatant, index) => {
      const anchor = match.initialAnchors[index];
      if (anchor) {
        combatant.anchor.x = anchor.x;
        combatant.anchor.z = anchor.z;
      }
      resetLoadout(combatant);
      combatant.money = ECONOMY.startMoney;
    });
    match.sides = { alpha: 'attack', bravo: 'defend' };
    match.scores = { alpha: 0, bravo: 0 };
    match.roundsPlayed = 0;
    match.roundNumber = 1;
    match.period = 'regulation';
    match.overtimeRound = 0;
    match.winnerTeam = null;
    match.result = null;
    match.lossStreak = { alpha: 0, bravo: 0 };
    match.phase = 'preparation';
    match.phaseTimer = 0;
    match.damageBy.clear();
    for (const combatant of match.skirmish.combatants) {
      match.stats[combatant.id] = { kills: 0, deaths: 0, assists: 0 };
    }
  }
  beginRound(match);
}

export function resetPvpRound(match: PvpMatch): void {
  resetPvpMatch(match);
}

export function resetRound(match: PvpMatch): void {
  resetPvpMatch(match);
}

function swapSides(match: PvpMatch): void {
  const alpha = match.skirmish.combatants.filter((c) => c.team === 'alpha');
  const bravo = match.skirmish.combatants.filter((c) => c.team === 'bravo');
  for (let i = 0; i < Math.min(alpha.length, bravo.length); i += 1) {
    const a = alpha[i].anchor;
    const b = bravo[i].anchor;
    const x = a.x;
    const z = a.z;
    a.x = b.x;
    a.z = b.z;
    b.x = x;
    b.z = z;
  }
  const previous = match.sides;
  match.sides = { alpha: previous.bravo, bravo: previous.alpha };
  applyRoles(match);
}

/**
 * True when the round that just ended closes the match: first to 5 in
 * regulation, two rounds of advantage in overtime.
 */
function matchIsComplete(match: PvpMatch): boolean {
  if (match.period === 'regulation') {
    return match.scores.alpha >= PVP.roundsToWin || match.scores.bravo >= PVP.roundsToWin;
  }
  // Overtime is not "first to 5": reaching five there does not win, only two
  // rounds of advantage do (5-4 keeps playing, 6-4 ends the match).
  return Math.abs(match.scores.alpha - match.scores.bravo) >= PVP.overtimeWinBy;
}

/** True when the next round must be played on the other side. */
function swapIsDue(match: PvpMatch): boolean {
  if (match.roundsPlayed <= 0) return false;
  // One switch in regulation, after exactly four rounds played.
  if (match.period === 'regulation') return match.roundsPlayed === PVP.sideSwitchAfterRounds;
  // Overtime switches sides after every single round.
  return true;
}

/** Halftime and overtime entry start from the same economy for both rosters. */
function resetEconomyAndLoadout(match: PvpMatch): void {
  for (const combatant of match.skirmish.combatants) {
    resetLoadout(combatant);
    combatant.money = match.period === 'overtime' ? ECONOMY.overtimeMoney : ECONOMY.startMoney;
  }
  // A full economy reset also resets the loss series: the first defeat after
  // halftime or at overtime entry pays the first-loss bonus, not a carry-over.
  match.lossStreak = { alpha: 0, bravo: 0 };
}

/**
 * Closes the match for good: the result is frozen, the simulation stops and no
 * further round can start. Leaving now is not an abandonment.
 */
function finishMatch(match: PvpMatch): void {
  const winner = matchWinner(match);
  match.winnerTeam = winner;
  match.result = winner
    ? {
        winner,
        scores: { ...match.scores },
        period: match.period,
        overtimeRounds: match.overtimeRound,
      }
    : null;
  match.phase = 'matchEnd';
  match.phaseTimer = 0;
  match.skirmish.armed = false;
  clearChannels(match);
}

/**
 * A 4-4 regulation opens overtime. Both rosters start from the same 4.500
 * credits and a fresh loadout, on the side they are already holding; the
 * per-round switch begins after the first overtime round.
 */
function enterOvertime(match: PvpMatch): void {
  match.period = 'overtime';
  match.overtimeRound = 0;
  resetEconomyAndLoadout(match);
  match.phase = 'sideSwap';
  match.phaseTimer = PVP.sideSwapSeconds;
}

/**
 * Moves the match out of a freeze phase. This is the only place where rounds,
 * side swaps, overtime and the end of the match are decided.
 */
function advanceMatch(match: PvpMatch): void {
  if (match.phase === 'roundEnd') {
    if (matchIsComplete(match)) {
      finishMatch(match);
      return;
    }
    if (match.period === 'regulation' && match.roundsPlayed >= PVP.regulationRounds) {
      enterOvertime(match);
      return;
    }
    if (swapIsDue(match)) {
      swapSides(match);
      // Halftime restores the economy and the loadout: the second half starts
      // from the same footing as the first.
      if (match.period === 'regulation') resetEconomyAndLoadout(match);
      match.phase = 'sideSwap';
      match.phaseTimer = PVP.sideSwapSeconds;
      return;
    }
    beginRound(match);
    return;
  }
  if (match.phase === 'sideSwap') {
    beginRound(match);
  }
}

/** A decided match is never an abandonment: leaving it is free. */
export function exitRequiresPenalty(match: PvpMatch): boolean {
  return match.phase !== 'matchEnd';
}

export function isMatchOver(match: PvpMatch): boolean {
  return match.phase === 'matchEnd';
}

/**
 * Credits the down to the killer and an assist to every teammate that damaged
 * the victim in the same round. Money is credited by the caller, once per
 * victim, so the economy stays independent from this record.
 */
export function creditDown(match: PvpMatch, targetId: string, killerId: string | null): void {
  if (!killerId) return;
  const killer = combatantById(match, killerId);
  if (!killer) return;
  const killerStats = match.stats[killer.id];
  if (killerStats) killerStats.kills += 1;

  const helpers = match.damageBy.get(targetId);
  if (!helpers) return;
  for (const helperId of helpers) {
    if (helperId === killer.id) continue;
    const helper = combatantById(match, helperId);
    if (!helper || helper.team !== killer.team) continue;
    const stats = match.stats[helperId];
    if (stats) stats.assists += 1;
  }
}

function endRound(match: PvpMatch, winner: TeamId, reason: string): void {
  if (
    match.phase === 'roundEnd' ||
    match.phase === 'sideSwap' ||
    match.phase === 'matchEnd'
  ) {
    return;
  }
  match.roundWinner = winner;
  match.winReason = reason;
  match.roundsPlayed += 1;
  match.scores[winner] += 1;
  match.phase = 'roundEnd';
  match.phaseTimer = PVP.roundEndSeconds;
  match.skirmish.armed = false;
  match.buyRemaining = 0;
  clearChannels(match);

  const loser = otherTeam(winner);
  match.lossStreak[winner] = 0;
  match.lossStreak[loser] += 1;
  const lossBonus = match.lossStreak[loser] === 1 ? ECONOMY.lossFirst : ECONOMY.lossRepeat;
  const planted =
    match.bomb.status === 'planted' ||
    match.bomb.status === 'defusing' ||
    match.bomb.status === 'defused' ||
    match.bomb.status === 'exploded';
  for (const combatant of match.skirmish.combatants) {
    let payout: number = ECONOMY.winRound;
    if (combatant.team !== winner) {
      const role = roleOfTeam(match, combatant.team);
      // A survivor whose roster failed its objective is paid the reduced
      // reward instead of the loss bonus: attackers that never planted, or
      // defenders that took the detonation.
      const failedObjective = role === 'attack' ? !planted : reason === 'bomb exploded';
      payout = isAlive(combatant) && failedObjective ? ECONOMY.survivorReduced : lossBonus;
    }
    combatant.money = moneyCap(combatant.money + payout);
  }
}

function beginCombat(match: PvpMatch): void {
  // One atomic tick for every participant: the shop closes, the round clock
  // starts, the gates drop and combat becomes legal. The order inside this
  // function is invisible to the simulation because no step runs mid-way.
  match.buyRemaining = 0;
  match.phase = 'combat';
  match.roundRemaining = PVP.roundDuration;
  match.skirmish.armed = true;
  setBarriers(match, false);
  // Any attack press buffered during the buy window dies here: nothing may fire
  // on the first combat step because of an input made before the walls fell.
  match.buffer = 0;
  match.bufferAim = null;
  match.skirmish.buffer = 0;
  match.skirmish.bufferAim = null;
  clearChannels(match);
}

/**
 * Enemy intel gate: during preparation nobody may learn where the other roster
 * is. Presentation and bot perception both consult this rule, which lives in the
 * simulation so a server can enforce it without trusting a client.
 */
export function enemyIntelAllowed(match: PvpMatch): boolean {
  // Warm-up is a practice space: both rosters are visible and can fight.
  return match.warmup || match.phase !== 'preparation';
}

/* -------------------------------------------------------------------- bomb */

function siteOf(match: PvpMatch, combatant: Combatant): 'A' | 'B' | null {
  const site = match.skirmish.map.siteAt(combatant.actor.pos.x, combatant.actor.pos.z);
  return site ? (site.id as 'A' | 'B') : null;
}

/** Plant instantly at the planter's feet. Returns true on success. */
export function plantBomb(
  match: PvpMatch,
  planterId: string,
  _site: 'A' | 'B' | null = null,
): boolean {
  if (match.phase !== 'combat') return false;
  const planter = combatantById(match, planterId);
  if (!planter || !isAlive(planter)) return false;
  if (roleOfTeam(match, planter.team) !== 'attack') return false;
  const bomb = match.bomb;
  if (bomb.status !== 'idle' && bomb.status !== 'planting') return false;
  // Ownership is real: only the carrier may plant, and only inside a site.
  if (bomb.carrierId !== planterId) return false;
  const site = siteOf(match, planter);
  if (!site) return false;

  const position = { x: planter.actor.pos.x, z: planter.actor.pos.z };
  bomb.status = 'planted';
  bomb.planterId = planterId;
  bomb.carrierId = null;
  bomb.site = _site ?? site;
  bomb.pos = position;
  bomb.plantedAt = match.skirmish.elapsed;
  bomb.fuseRemaining = PVP.bombFuse;
  bomb.plantProgress = 1;
  bomb.defuseProgress = 0;
  bomb.defusingById = null;
  bomb.insertRemaining = 0;
  bomb.plantContested = false;
  bomb.defuseContested = false;
  planter.holding = false;
  // The plant pays every attacker once: the insertion is a team objective, not
  // a solo bounty, and the flag prevents a second payment per round.
  if (!match.plantRewarded) {
    match.plantRewarded = true;
    for (const combatant of match.skirmish.combatants) {
      if (roleOfTeam(match, combatant.team) !== 'attack') continue;
      combatant.money = moneyCap(combatant.money + ECONOMY.plant);
    }
  }
  match.phase = 'postPlant';
  return true;
}

export function plant(match: PvpMatch, planterId: string, site: 'A' | 'B' | null = null): boolean {
  return plantBomb(match, planterId, site);
}

/** Begin the timed plant (hold). */
export function startPlant(match: PvpMatch, planterId: string): boolean {
  if (match.phase !== 'combat') return false;
  if (match.bomb.status !== 'idle') return false;
  if (match.bomb.carrierId !== planterId) return false;
  const planter = combatantById(match, planterId);
  if (!planter || !isAlive(planter)) return false;
  if (roleOfTeam(match, planter.team) !== 'attack') return false;
  const site = siteOf(match, planter);
  if (!site) return false;

  match.bomb.status = 'planting';
  match.bomb.plantContested = false;
  match.bomb.planterId = planterId;
  match.bomb.site = site;
  match.bomb.pos = { x: planter.actor.pos.x, z: planter.actor.pos.z };
  match.bomb.plantProgress = 0;
  planter.holding = true;
  return true;
}

export function beginPlant(match: PvpMatch, planterId: string, _site: 'A' | 'B' | null = null): boolean {
  return startPlant(match, planterId);
}

export function cancelPlant(match: PvpMatch, planterId?: string): void {
  if (match.bomb.status !== 'planting') return;
  if (planterId && match.bomb.planterId !== planterId) return;
  const planter = match.bomb.planterId ? combatantById(match, match.bomb.planterId) : null;
  if (planter) planter.holding = false;
  match.bomb.status = 'idle';
  match.bomb.planterId = null;
  match.bomb.site = null;
  // The carrier keeps the bomb: cancelling a plant is not losing it.
  if (planter && isAlive(planter)) match.bomb.pos = null;
  match.bomb.plantProgress = 0;
  match.bomb.plantContested = false;
}

/** Begin defusing (automatic). Returns true if started. */
export function startDefuse(match: PvpMatch, defuserId: string): boolean {
  if (match.phase !== 'postPlant') return false;
  if (match.bomb.status !== 'planted') return false;
  const defuser = combatantById(match, defuserId);
  if (!defuser || !isAlive(defuser)) return false;
  if (roleOfTeam(match, defuser.team) !== 'defend') return false;
  if (!match.bomb.pos) return false;
  if (distance(defuser.actor.pos, match.bomb.pos) > PVP.defuseRadius) return false;
  match.bomb.status = 'defusing';
  match.bomb.defusingById = defuserId;
  match.bomb.defuseProgress = 0;
  match.bomb.defuseContested = false;
  defuser.holding = true;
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
  const defuser = match.bomb.defusingById ? combatantById(match, match.bomb.defusingById) : null;
  if (defuser) defuser.holding = false;
  match.bomb.status = 'planted';
  match.bomb.defusingById = null;
  match.bomb.defuseProgress = 0;
  match.bomb.defuseContested = false;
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

  // Inner radius: instant death for defenders.
  for (const combatant of match.skirmish.combatants) {
    if (!isAlive(combatant)) continue;
    if (roleOfTeam(match, combatant.team) !== 'defend') continue;
    if (distance(combatant.actor.pos, origin) <= match.bomb.explosionKillRadius) {
      markDead(match, combatant);
      match.explosion.applied.add(combatant.id);
    }
  }

  endRound(match, teamOfRole(match, 'attack'), 'bomb exploded');
}

function applyExplosionWave(match: PvpMatch): void {
  const explosion = match.explosion;
  if (!explosion || explosion.done) return;
  const elapsed = match.skirmish.elapsed - explosion.startedAt;
  const t = clamp(elapsed / Math.max(1e-4, explosion.waveDuration), 0, 1);
  const waveRadius = explosion.killRadius + (explosion.damageRadius - explosion.killRadius) * t;

  for (const combatant of match.skirmish.combatants) {
    if (!isAlive(combatant)) continue;
    if (roleOfTeam(match, combatant.team) !== 'defend') continue;
    if (explosion.applied.has(combatant.id)) continue;
    const d = distance(combatant.actor.pos, explosion.origin);
    if (d > explosion.damageRadius) continue;
    if (d > waveRadius) continue;
    const span = Math.max(1e-4, explosion.damageRadius - explosion.killRadius);
    const factor = 1 - clamp((d - explosion.killRadius) / span, 0, 1);
    const damage = explosion.maxDamage * (0.35 + 0.65 * factor);
    combatant.actor.hp = Math.max(0, combatant.actor.hp - damage);
    if (combatant.actor.hp <= 0) markDead(match, combatant);
    explosion.applied.add(combatant.id);
  }

  if (t >= 1) explosion.done = true;
}

/* ------------------------------------------------------------ purchase API */

function purchaseWindowOpen(match: PvpMatch): boolean {
  return match.phase === 'preparation' && match.buyRemaining > 0;
}

/** Buy a weapon during the preparation phase. Returns true on success. */
export function buyWeapon(match: PvpMatch, buyerId: string, weaponId: string): boolean {
  const buyer = combatantById(match, buyerId);
  if (!buyer || !isAlive(buyer)) return false;
  if (!purchaseWindowOpen(match)) return false;
  const weapon = WEAPONS.find((w) => w.id === weaponId);
  if (!weapon) return false;
  if (buyer.weaponId === weapon.id) return false;
  // One gun at a time: a held weapon must be sold first, so its value is never
  // silently lost when the next card is bought.
  if (buyer.weaponId !== DEFAULT_WEAPON_ID) return false;
  const buyerSide = roleOfTeam(match, buyer.team);
  if (weapon.side !== 'both' && weapon.side !== buyerSide) return false;
  if (buyer.money < weapon.price) return false;
  buyer.money = moneyCap(buyer.money - weapon.price);
  buyer.weaponId = weapon.id;
  // A new weapon comes loaded: ammo and reload belong to the gun, not to the
  // body that used to hold the old one.
  buyer.ammo = weapon.stats.ammo;
  buyer.reloadTimer = 0;
  buyer.attack.phase = 'idle';
  buyer.attack.time = 0;
  buyer.attack.cooldown = 0;
  buyer.attack.hitIds.length = 0;
  return true;
}

/** Buy a shield during the preparation phase. Replaces nothing: sell first. */
export function buyShield(match: PvpMatch, buyerId: string, shieldId: string): boolean {
  const buyer = combatantById(match, buyerId);
  if (!buyer || !isAlive(buyer)) return false;
  if (!purchaseWindowOpen(match)) return false;
  const shield = SHIELDS.find((s) => s.id === shieldId);
  if (!shield) return false;
  if (shield.id === 'none') return false;
  // One shield per body: a second purchase on top of the first would charge
  // twice for the same hit points and unbalance the economy.
  if (buyer.shieldId !== 'none') return false;
  if (buyer.money < shield.price) return false;
  buyer.money = moneyCap(buyer.money - shield.price);
  buyer.shieldId = shield.id;
  buyer.actor.maxHp = 100 + shield.hp;
  buyer.actor.hp = Math.min(buyer.actor.maxHp, buyer.actor.hp + shield.hp);
  return true;
}

/** Buy an ability during the preparation phase. Only implemented ones are sold. */
export function buyAbility(match: PvpMatch, buyerId: string, abilityId: string): boolean {
  const buyer = combatantById(match, buyerId);
  if (!buyer || !isAlive(buyer)) return false;
  if (!purchaseWindowOpen(match)) return false;
  const ability = abilityById(abilityId);
  if (!ability) return false;
  // The shop never sells an ability the simulation cannot run.
  if (!ability.implemented) return false;
  const buyerSide = roleOfTeam(match, buyer.team);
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
  if (!purchaseWindowOpen(match)) return false;
  if (buyer.weaponId === DEFAULT_WEAPON_ID) return false;
  const weapon = weaponById(buyer.weaponId);
  buyer.money = moneyCap(buyer.money + weapon.price);
  buyer.weaponId = DEFAULT_WEAPON_ID;
  const sidearm = weaponById(DEFAULT_WEAPON_ID);
  buyer.ammo = sidearm.stats.ammo;
  buyer.reloadTimer = 0;
  buyer.attack.phase = 'idle';
  buyer.attack.time = 0;
  buyer.attack.cooldown = 0;
  buyer.attack.hitIds.length = 0;
  return true;
}

/** Sell the currently equipped shield during the preparation phase. */
export function sellShield(match: PvpMatch, buyerId: string): boolean {
  const buyer = combatantById(match, buyerId);
  if (!buyer || !isAlive(buyer)) return false;
  if (!purchaseWindowOpen(match)) return false;
  if (buyer.shieldId === 'none') return false;
  const shield = shieldById(buyer.shieldId);
  // Refund the protection that is still standing, never the points already
  // spent: selling a damaged shield cannot print credits.
  const left = shieldPointsLeft(buyer);
  const refund = Math.round((shield.price * left) / Math.max(1, shield.hp));
  buyer.money = moneyCap(buyer.money + refund);
  buyer.shieldId = 'none';
  buyer.actor.maxHp = 100;
  buyer.actor.hp = Math.min(buyer.actor.hp, 100);
  return true;
}

/** Sell one purchased ability during the preparation phase. */
export function sellAbility(match: PvpMatch, buyerId: string, abilityId: string): boolean {
  const buyer = combatantById(match, buyerId);
  if (!buyer || !isAlive(buyer)) return false;
  if (!purchaseWindowOpen(match)) return false;
  const index = buyer.abilities.indexOf(abilityId);
  if (index < 0) return false;
  const ability = abilityById(abilityId);
  if (!ability) return false;
  buyer.abilities.splice(index, 1);
  buyer.money = moneyCap(buyer.money + ability.price);
  return true;
}

/** What the given combatant may do with the bomb right now, if anything. */
export function bombActionFor(match: PvpMatch, id: string): BombAction | null {
  const combatant = combatantById(match, id);
  if (!combatant || !isAlive(combatant)) return null;
  const role = roleOfTeam(match, combatant.team);
  const bomb = match.bomb;

  if (match.phase === 'combat') {
    if (bomb.status === 'planting' && bomb.planterId === id) return 'plant';
    if (bomb.status !== 'idle') return null;
    if (role === 'attack') {
      if (bomb.carrierId === id) return siteOf(match, combatant) ? 'plant' : null;
      if (!bomb.carrierId && bomb.pos) {
        return distance(combatant.actor.pos, bomb.pos) <= PVP.pickupRadius ? 'grab' : null;
      }
      return null;
    }
    return null;
  }

  if (match.phase === 'postPlant' && bomb.pos) {
    if (role !== 'defend') return null;
    if (bomb.status !== 'planted' && bomb.status !== 'defusing') return null;
    if (bomb.status === 'defusing' && bomb.defusingById !== id) return null;
    return distance(combatant.actor.pos, bomb.pos) <= PVP.defuseRadius ? 'defuse' : null;
  }

  return null;
}

/* ------------------------------------------------------------ bomb runtime */

/** A living body of the given role inside the site circle. */
function roleInsideSite(match: PvpMatch, site: 'A' | 'B', side: SideRole): boolean {
  const zone = match.skirmish.map.sites.find((entry) => entry.id === site);
  if (!zone) return false;
  for (const combatant of match.skirmish.combatants) {
    if (!isAlive(combatant)) continue;
    if (roleOfTeam(match, combatant.team) !== side) continue;
    if (distance(combatant.actor.pos, zone) <= zone.r) return true;
  }
  return false;
}

/** A living body of the given role inside the defuse zone of the talisman. */
function roleInsideDefuseZone(match: PvpMatch, pos: { x: number; z: number }, side: SideRole): boolean {
  for (const combatant of match.skirmish.combatants) {
    if (!isAlive(combatant)) continue;
    if (roleOfTeam(match, combatant.team) !== side) continue;
    if (distance(combatant.actor.pos, pos) <= PVP.defuseRadius) return true;
  }
  return false;
}

/** First living defender inside the defuse zone, in roster order (deterministic). */
function defenderInDefuseZone(match: PvpMatch, pos: { x: number; z: number }): Combatant | null {
  for (const combatant of match.skirmish.combatants) {
    if (!isAlive(combatant)) continue;
    if (roleOfTeam(match, combatant.team) !== 'defend') continue;
    if (distance(combatant.actor.pos, pos) <= PVP.defuseRadius) return combatant;
  }
  return null;
}

function dropBombIfCarrierLost(match: PvpMatch): void {
  const bomb = match.bomb;
  if (!bomb.carrierId) return;
  const carrier = combatantById(match, bomb.carrierId);
  if (!carrier || !isAlive(carrier)) {
    if (carrier) bomb.pos = { x: carrier.actor.pos.x, z: carrier.actor.pos.z };
    bomb.carrierId = null;
    if (carrier) carrier.holding = false;
    if (bomb.status === 'planting') cancelPlant(match);
  }
}

function updateBomb(match: PvpMatch, _intent: MoveIntent, dt: number): void {
  const bomb = match.bomb;

  dropBombIfCarrierLost(match);

  // Pick up the dropped card. Recovery is automatic for every attacker: walking
  // over it is the whole action. Defenders cannot take it, and it can never be
  // duplicated.
  if (bomb.status === 'idle' && !bomb.carrierId && bomb.pos) {
    for (const combatant of match.skirmish.combatants) {
      if (!isAlive(combatant)) continue;
      if (roleOfTeam(match, combatant.team) !== 'attack') continue;
      if (distance(combatant.actor.pos, bomb.pos) > PVP.pickupRadius) continue;
      bomb.carrierId = combatant.id;
      bomb.pos = null;
      bomb.plantProgress = 0;
      break;
    }
  }

  // Automatic plant: the carrier standing inside a site starts the channel by
  // itself. Moving inside the site is allowed; leaving, dying or an enemy inside
  // the site resets the progress to zero.
  if (bomb.status === 'idle' && bomb.carrierId && match.phase === 'combat') {
    const carrier = combatantById(match, bomb.carrierId);
    const site = carrier ? siteOf(match, carrier) : null;
    if (!carrier || !isAlive(carrier) || !site) {
      bomb.plantProgress = 0;
      bomb.plantContested = false;
      if (carrier) carrier.holding = false;
    } else if (roleInsideSite(match, site, 'defend')) {
      // Contested: an enemy inside the site blocks the insertion.
      bomb.plantContested = true;
      bomb.plantProgress = 0;
      carrier.holding = false;
    } else {
      bomb.plantContested = false;
      startPlant(match, carrier.id);
    }
  }

  if (bomb.status === 'planting') {
    const planter = bomb.planterId ? combatantById(match, bomb.planterId) : null;
    const site = planter ? siteOf(match, planter) : null;
    const contested = site ? roleInsideSite(match, site, 'defend') : false;
    bomb.plantContested = contested;
    if (
      !planter ||
      !isAlive(planter) ||
      !site ||
      site !== bomb.site ||
      match.phase !== 'combat' ||
      contested
    ) {
      cancelPlant(match);
      // Keep the reason visible to the HUD for this tick.
      bomb.plantContested = contested;
    } else {
      planter.holding = true;
      bomb.plantProgress = clamp(
        bomb.plantProgress + dt / Math.max(1e-4, bomb.plantDuration),
        0,
        1,
      );
      bomb.pos = { x: planter.actor.pos.x, z: planter.actor.pos.z };
      if (bomb.plantProgress >= 1) {
        plantBomb(match, planter.id, bomb.site);
        // The card is inserted through the talisman: the fuse waits for the handoff.
        bomb.insertRemaining = PVP.cardInsert;
      }
    }
  }

  // Automatic defuse: a defender inside the talisman zone starts the channel by
  // itself. Only one defuser runs at a time, so more defenders never speed it up.
  if (bomb.status === 'planted' && match.phase === 'postPlant' && bomb.pos) {
    bomb.defuseContested = roleInsideDefuseZone(match, bomb.pos, 'attack');
    if (!bomb.defuseContested) {
      const defender = defenderInDefuseZone(match, bomb.pos);
      if (defender) startDefuse(match, defender.id);
    }
  }

  if (bomb.status === 'defusing') {
    const defuser = bomb.defusingById ? combatantById(match, bomb.defusingById) : null;
    const outOfReach =
      !defuser || !bomb.pos || distance(defuser.actor.pos, bomb.pos) > PVP.defuseRadius;
    const contested = bomb.pos ? roleInsideDefuseZone(match, bomb.pos, 'attack') : false;
    bomb.defuseContested = contested;
    if (!defuser || !isAlive(defuser) || outOfReach || contested) {
      cancelDefuse(match);
      bomb.defuseContested = contested;
    } else {
      defuser.holding = true;
      bomb.defuseProgress = clamp(
        bomb.defuseProgress + dt / Math.max(1e-4, bomb.defuseDuration),
        0,
        1,
      );
      if (bomb.defuseProgress >= 1) {
        bomb.status = 'defused';
        bomb.defusingById = null;
        defuser.holding = false;
        // Defusing pays no separate bounty: the round win is the reward.
        endRound(match, teamOfRole(match, 'defend'), 'bomb defused');
      }
    }
  }

  // The fuse burns only on an inserted card and is suspended while a valid
  // defuse runs (the rulebook rule is preserved).
  if (bomb.status === 'planted') {
    if (bomb.insertRemaining > 0) {
      bomb.insertRemaining = Math.max(0, bomb.insertRemaining - dt);
    } else {
      bomb.fuseRemaining = Math.max(0, bomb.fuseRemaining - dt);
      if (bomb.fuseRemaining <= 0) detonate(match);
    }
  }
}

/* ---------------------------------------------------------------- the step */

/**
 * Starts a warm-up on the real map. Loadout, spawns, score and statistics are
 * reset first; the warm-up can never seed the competitive match.
 */
export function beginWarmup(match: PvpMatch): void {
  resetPvpMatch(match, true);
  match.warmup = true;
  match.phase = 'preparation';
  match.buyRemaining = 0;
  match.barriersActive = false;
  setBarriers(match, false);
  match.skirmish.armed = true;
  match.skirmish.objective = match.bomb;
  for (const combatant of match.skirmish.combatants) {
    combatant.ammo = weaponById(combatant.weaponId).stats.ammo;
    combatant.reloadTimer = 0;
  }
}

/** Full competitive reset after the warm-up and team presentation. */
export function beginCompetitiveMatch(match: PvpMatch): void {
  resetPvpMatch(match, true);
}

function stepWarmup(match: PvpMatch, intent: MoveIntent, dt: number): void {
  match.skirmish.armed = true;
  stepSkirmish(match.skirmish, intent, dt, WARMUP.respawnSeconds);
  // Practice cannot spend ammo or credits and it cannot write a stat line.
  for (const combatant of match.skirmish.combatants) {
    combatant.ammo = weaponById(combatant.weaponId).stats.ammo;
    combatant.reloadTimer = 0;
    combatant.money = ECONOMY.startMoney;
  }
  match.bomb.status = 'idle';
  match.bomb.carrierId = null;
  match.bomb.pos = null;
  match.bomb.site = null;
}

/** One simulation step. */
export function stepPvpMatch(match: PvpMatch, intent: MoveIntent, dt: number): void {
  // Terminal state: nothing steps, no round can start again. The end screen is
  // the only way forward.
  if (match.phase === 'matchEnd') return;

  if (match.warmup) {
    stepWarmup(match, intent, dt);
    return;
  }

  if (match.phase === 'roundEnd' || match.phase === 'sideSwap') {
    match.phaseTimer = Math.max(0, match.phaseTimer - dt);
    if (match.phaseTimer <= 0) advanceMatch(match);
    return;
  }

  if (match.phase === 'preparation') {
    match.buyRemaining = Math.max(0, match.buyRemaining - dt);
    match.skirmish.armed = false;
    if (match.buyRemaining <= 0) beginCombat(match);
  } else if (match.phase === 'combat') {
    match.roundRemaining = Math.max(0, match.roundRemaining - dt);
  }

  const skirmish = match.skirmish;
  // Combat is live from the first combat step until a plant closes the round.
  // The plant does not stop the fight: only the round end does.
  skirmish.armed = match.phase === 'combat' || match.phase === 'postPlant';

  // Buffer player attack input only when the round can accept it.
  match.buffer = Math.max(0, match.buffer - dt);
  const hits = stepSkirmish(skirmish, intent, dt);

  // Assist ledger: everyone who damages a body this round is a candidate for
  // the assist if a teammate lands the downing hit.
  for (const hit of hits) {
    let helpers = match.damageBy.get(hit.targetId);
    if (!helpers) {
      helpers = new Set<string>();
      match.damageBy.set(hit.targetId, helpers);
    }
    helpers.add(hit.attackerId);
  }

  // No respawn in a competitive round: a downed body stays down.
  for (const combatant of skirmish.combatants) {
    if (match.dead.has(combatant.id)) {
      combatant.actor.hp = 0;
      combatant.downed = Number.POSITIVE_INFINITY;
      combatant.holding = false;
    } else if (combatant.actor.hp <= 0) {
      markDead(match, combatant);
    }
  }

  // Kill credit: only the hit that actually downs a body pays, once per round.
  for (const hit of hits) {
    const target = combatantById(match, hit.targetId);
    if (!target || target.actor.hp > 0 || !match.dead.has(target.id)) continue;
    if (match.rewardedKills.has(target.id)) continue;
    match.rewardedKills.add(target.id);
    const killer = combatantById(match, hit.attackerId);
    if (killer) {
      killer.money = moneyCap(killer.money + ECONOMY.kill);
      creditDown(match, target.id, killer.id);
    }
  }

  if (match.phase === 'combat' || match.phase === 'postPlant') {
    updateBomb(match, intent, dt);
  } else {
    clearChannels(match);
  }

  if (match.explosion) applyExplosionWave(match);

  // Win conditions. Killing the attackers only wins the round for the
  // defenders while the bomb is not planted: after the plant the fuse decides.
  if (match.phase === 'combat') {
    if (aliveByRole(match, 'attack').length === 0) {
      endRound(match, teamOfRole(match, 'defend'), 'attackers eliminated');
    } else if (aliveByRole(match, 'defend').length === 0) {
      endRound(match, teamOfRole(match, 'attack'), 'defenders eliminated');
    } else if (match.roundRemaining <= 0) {
      endRound(match, teamOfRole(match, 'defend'), 'round time expired');
    }
  } else if (match.phase === 'postPlant') {
    if (aliveByRole(match, 'defend').length === 0) {
      endRound(match, teamOfRole(match, 'attack'), 'defenders eliminated');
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

export { EMBERHOLD };
export { PVP };
export type { Combatant, Faction, MoveIntent, Skirmish, TacticalMap };
export { createSkirmish, resetSkirmish, stepSkirmish };
