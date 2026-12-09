import { describe, expect, it } from 'vitest';
import { PVP, SIM_STEP } from '../src/core/config';
import { ECONOMY, shieldById, weaponById } from '../src/sim/weapons';
import { EMBERHOLD } from '../src/sim/map';
import { queuePlayerAttack } from '../src/sim/skirmish';
import {
  bombActionFor,
  createPvpMatch,
  creditDown,
  exitRequiresPenalty,
  isMatchOver,
  plantBomb,
  playerOf,
  resetPvpMatch,
  roleOfTeam,
  scoreForRole,
  startPlant,
  stepPvpMatch,
  teamOfRole,
  type PvpMatch,
} from '../src/sim/pvp';
import type { SideRole, TeamId } from '../src/sim/teams';
import type { Combatant } from '../src/sim/combat';

const idle = { x: 0, z: 0, sprint: false };

/** Ends the buy phase in one step. */
function openCombat(match: PvpMatch): void {
  match.buyRemaining = 0;
  stepPvpMatch(match, idle, SIM_STEP);
  expect(match.phase).toBe('combat');
}

function siteCentre(id: 'A' | 'B'): { x: number; z: number } {
  const site = EMBERHOLD.sites.find((entry) => entry.id === id);
  if (!site) throw new Error(`missing site ${id}`);
  return { x: site.x, z: site.z };
}

/** Drops a whole side to zero health, then lets the simulation register it. */
function downSide(match: PvpMatch, side: SideRole): void {
  for (const combatant of match.skirmish.combatants) {
    if (roleOfTeam(match, combatant.team) !== side) continue;
    combatant.actor.hp = 0;
  }
  stepPvpMatch(match, idle, SIM_STEP);
}

/** Moves a whole side far from both sites, so a channel is never contested by accident. */
function parkSide(match: PvpMatch, side: SideRole): void {
  for (const combatant of match.skirmish.combatants) {
    if (roleOfTeam(match, combatant.team) !== side) continue;
    combatant.actor.pos.x = 0;
    combatant.actor.pos.z = side === 'defend' ? 21 : 22;
    combatant.actor.vel.x = 0;
    combatant.actor.vel.z = 0;
  }
}

/** Runs the freeze phases (round end and side swap) until the next round starts. */
function runFreezes(match: PvpMatch): void {
  for (let step = 0; step < 500; step += 1) {
    if (match.phase !== 'roundEnd' && match.phase !== 'sideSwap') return;
    stepPvpMatch(match, idle, SIM_STEP);
  }
  throw new Error('freeze phase never ended');
}

/** Plays one round by eliminating the losing roster. */
function playRound(match: PvpMatch, winner: 'alpha' | 'bravo'): void {
  let guard = 0;
  while (match.phase === 'preparation') {
    stepPvpMatch(match, idle, SIM_STEP);
    guard += 1;
    if (guard > 2000) throw new Error('buy phase never ended');
  }
  expect(match.phase).toBe('combat');
  const loser = winner === 'alpha' ? 'bravo' : 'alpha';
  downSide(match, roleOfTeam(match, loser));
  expect(match.phase).toBe('roundEnd');
  runFreezes(match);
}

function playRounds(match: PvpMatch, winners: readonly TeamId[]): void {
  for (const winner of winners) playRound(match, winner);
}

/** Regulation played out to 4-4, so the next round is the first overtime. */
function fourFour(): PvpMatch {
  const match = createPvpMatch(EMBERHOLD);
  playRounds(match, ['alpha', 'bravo', 'alpha', 'bravo', 'alpha', 'bravo', 'alpha', 'bravo']);
  expect(match.period).toBe('overtime');
  return match;
}

describe('competitive round state machine', () => {
  it('starts in preparation with the buy clock and the bomb in an attacker hand', () => {
    const match = createPvpMatch(EMBERHOLD);
    expect(match.phase).toBe('preparation');
    expect(match.buyRemaining).toBe(ECONOMY.buyPhaseSeconds);
    expect(match.roundRemaining).toBe(PVP.roundDuration);
    expect(match.roundNumber).toBe(1);
    const player = playerOf(match);
    expect(roleOfTeam(match, player.team)).toBe('attack');
    expect(match.bomb.status).toBe('idle');
    expect(match.bomb.carrierId).toBe(player.id);
  });

  it('refuses combat and bomb interactions during the buy phase', () => {
    const match = createPvpMatch(EMBERHOLD);
    const player = playerOf(match);
    const site = siteCentre('A');
    player.actor.pos.x = site.x;
    player.actor.pos.z = site.z;

    queuePlayerAttack(match.skirmish, 0);
    expect(startPlant(match, player.id)).toBe(false);
    expect(plantBomb(match, player.id, 'A')).toBe(false);
    for (let step = 0; step < 60; step += 1) stepPvpMatch(match, idle, SIM_STEP);
    expect(player.attack.phase).toBe('idle');
    expect(match.bomb.status).toBe('idle');
    expect(match.phase).toBe('preparation');
  });

  it('confines every body to its own spawn until the buy phase ends', () => {
    const match = createPvpMatch(EMBERHOLD);
    const player = playerOf(match);
    const startZ = player.actor.pos.z;
    const push = { x: 0, z: -1, sprint: false, throttle: 1 };
    for (let step = 0; step < 120; step += 1) stepPvpMatch(match, push, SIM_STEP);
    expect(player.actor.pos.z).toBeLessThan(startZ);
    // The attacker spawn finishes at z = 13; no body may step past it.
    expect(player.actor.pos.z).toBeGreaterThan(12.5);
    expect(match.phase).toBe('preparation');
  });

  it('opens the round after the buy clock and then accepts attacks', () => {
    const match = createPvpMatch(EMBERHOLD);
    const player = playerOf(match);
    const steps = Math.ceil(ECONOMY.buyPhaseSeconds / SIM_STEP) + 1;
    for (let step = 0; step < steps; step += 1) stepPvpMatch(match, idle, SIM_STEP);
    expect(match.phase).toBe('combat');
    expect(match.skirmish.armed).toBe(true);

    queuePlayerAttack(match.skirmish, 0);
    stepPvpMatch(match, idle, SIM_STEP);
    expect(player.attack.phase).toBe('windup');
  });

  it('gives the round to the defenders when the attackers are eliminated before the plant', () => {
    const match = createPvpMatch(EMBERHOLD);
    openCombat(match);
    downSide(match, 'attack');
    expect(match.phase).toBe('roundEnd');
    expect(match.roundWinner).toBe(teamOfRole(match, 'defend'));
    expect(match.winReason).toBe('attackers eliminated');
  });

  it('does not hand the round to the defenders when the attackers die after the plant', () => {
    const match = createPvpMatch(EMBERHOLD);
    openCombat(match);
    const player = playerOf(match);
    const site = siteCentre('A');
    player.actor.pos.x = site.x;
    player.actor.pos.z = site.z;
    expect(plantBomb(match, player.id, 'A')).toBe(true);
    expect(match.phase).toBe('postPlant');

    downSide(match, 'attack');
    for (let step = 0; step < 60; step += 1) stepPvpMatch(match, idle, SIM_STEP);
    // The fuse keeps burning: the elimination must not decide the round.
    expect(match.phase).toBe('postPlant');
    expect(match.roundWinner).toBeNull();
    expect(match.bomb.status).toBe('planted');
  });

  it('detonates the bomb after the fuse and gives the round to the attackers', () => {
    const match = createPvpMatch(EMBERHOLD);
    openCombat(match);
    const player = playerOf(match);
    const site = siteCentre('A');
    player.actor.pos.x = site.x;
    player.actor.pos.z = site.z;
    expect(plantBomb(match, player.id, 'A')).toBe(true);
    expect(match.bomb.fuseRemaining).toBe(PVP.bombFuse);

    match.bomb.fuseRemaining = 0.2;
    for (let step = 0; step < 30; step += 1) stepPvpMatch(match, idle, SIM_STEP);
    expect(match.bomb.status).toBe('exploded');
    expect(match.phase).toBe('roundEnd');
    expect(match.roundWinner).toBe(teamOfRole(match, 'attack'));
    expect(match.winReason).toBe('bomb exploded');
  });

  it('lets a defuse started at the last second still win the round', () => {
    const match = createPvpMatch(EMBERHOLD);
    openCombat(match);
    const player = playerOf(match);
    const site = siteCentre('A');
    player.actor.pos.x = site.x;
    player.actor.pos.z = site.z;
    plantBomb(match, player.id, 'A');

    // The attackers cannot interfere: after the plant their elimination is not
    // a win condition, so the defuse is tested on its own.
    downSide(match, 'attack');
    const defender = match.skirmish.combatants.find(
      (c) => roleOfTeam(match, c.team) === 'defend',
    );
    expect(defender).toBeTruthy();
    if (!defender || !match.bomb.pos) throw new Error('missing defender or bomb');
    defender.actor.pos.x = match.bomb.pos.x + 0.8;
    defender.actor.pos.z = match.bomb.pos.z;
    match.bomb.fuseRemaining = 0.5;

    expect(bombActionFor(match, defender.id)).toBe('defuse');
    const steps = Math.ceil((PVP.defuseTime + 0.2) / SIM_STEP);
    for (let step = 0; step < steps; step += 1) stepPvpMatch(match, idle, SIM_STEP);

    expect(match.bomb.status).toBe('defused');
    expect(match.phase).toBe('roundEnd');
    expect(match.roundWinner).toBe(teamOfRole(match, 'defend'));
    expect(match.winReason).toBe('bomb defused');
  });

  it('gives the round to the defenders when the round clock expires', () => {
    const match = createPvpMatch(EMBERHOLD);
    openCombat(match);
    match.roundRemaining = SIM_STEP / 2;
    stepPvpMatch(match, idle, SIM_STEP);
    expect(match.phase).toBe('roundEnd');
    expect(match.winReason).toBe('round time expired');
    expect(match.roundWinner).toBe(teamOfRole(match, 'defend'));
  });
});

describe('bomb ownership', () => {
  it('requires the carrier and a bomb site to plant', () => {
    const match = createPvpMatch(EMBERHOLD);
    openCombat(match);
    const player = playerOf(match);
    // Outside a site: refused even with the bomb in hand.
    expect(plantBomb(match, player.id, 'A')).toBe(false);

    const site = siteCentre('A');
    const ally = match.skirmish.combatants.find((c) => c.faction === 'ally');
    expect(ally).toBeTruthy();
    if (!ally) return;
    ally.actor.pos.x = site.x;
    ally.actor.pos.z = site.z;
    // Inside the site but not carrying: refused.
    expect(plantBomb(match, ally.id, 'A')).toBe(false);

    player.actor.pos.x = site.x;
    player.actor.pos.z = site.z;
    expect(plantBomb(match, player.id, 'A')).toBe(true);
    expect(match.bomb.planterId).toBe(player.id);
    expect(match.bomb.carrierId).toBeNull();
  });

  it('refuses a plant from a defender even with the bomb at their feet', () => {
    const match = createPvpMatch(EMBERHOLD);
    openCombat(match);
    const site = siteCentre('A');
    const defender = match.skirmish.combatants.find(
      (c) => roleOfTeam(match, c.team) === 'defend',
    );
    expect(defender).toBeTruthy();
    if (!defender) return;
    defender.actor.pos.x = site.x;
    defender.actor.pos.z = site.z;
    match.bomb.carrierId = defender.id;
    expect(plantBomb(match, defender.id, 'A')).toBe(false);
    match.bomb.carrierId = playerOf(match).id;
  });

  it('drops the bomb where the carrier falls and places it back in a hand on pickup', () => {
    const match = createPvpMatch(EMBERHOLD);
    openCombat(match);
    const player = playerOf(match);
    player.actor.pos.x = 3.0;
    player.actor.pos.z = 18.0;
    stepPvpMatch(match, idle, SIM_STEP);
    const where = { x: player.actor.pos.x, z: player.actor.pos.z };
    expect(match.bomb.carrierId).toBe(player.id);

    downSide(match, 'attack');
    expect(match.bomb.carrierId).toBeNull();
    expect(match.bomb.pos).not.toBeNull();
    const dropped = { ...(match.bomb.pos as { x: number; z: number }) };
    expect(dropped.x).toBeCloseTo(where.x, 3);
    expect(dropped.z).toBeCloseTo(where.z, 3);

    // The player is out of the round here; a fresh round checks the pickup.
    const next = createPvpMatch(EMBERHOLD);
    openCombat(next);
    const nextPlayer = playerOf(next);
    next.bomb.carrierId = null;
    next.bomb.pos = { x: nextPlayer.actor.pos.x + 0.5, z: nextPlayer.actor.pos.z };
    stepPvpMatch(next, idle, SIM_STEP);
    // Recovery is automatic for an attacker: one step over the card is enough.
    expect(next.bomb.carrierId).toBe(nextPlayer.id);
    expect(next.bomb.pos).toBeNull();
  });

  it('never lets a defender recover the card', () => {
    const match = createPvpMatch(EMBERHOLD);
    openCombat(match);
    const defender = match.skirmish.combatants.find(
      (c) => roleOfTeam(match, c.team) === 'defend',
    );
    expect(defender).toBeTruthy();
    if (!defender) return;
    match.bomb.carrierId = null;
    match.bomb.pos = { x: defender.actor.pos.x, z: defender.actor.pos.z };
    stepPvpMatch(match, idle, SIM_STEP);
    expect(match.bomb.carrierId).toBeNull();
    expect(match.bomb.pos).not.toBeNull();
  });

  it('starts the plant automatically, allows movement inside the site and resets on leaving', () => {
    const match = createPvpMatch(EMBERHOLD);
    openCombat(match);
    const player = playerOf(match);
    const site = siteCentre('B');
    player.actor.pos.x = site.x;
    player.actor.pos.z = site.z;
    parkSide(match, 'defend');

    stepPvpMatch(match, idle, SIM_STEP);
    expect(match.bomb.status).toBe('planting');
    expect(match.bomb.plantProgress).toBeGreaterThan(0);

    // Moving and fighting inside the site does not stop the channel.
    const before = match.bomb.plantProgress;
    stepPvpMatch(match, { x: 0.4, z: 0, sprint: false, throttle: 0.4 }, SIM_STEP);
    expect(match.bomb.status).toBe('planting');
    expect(match.bomb.plantProgress).toBeGreaterThan(before);

    // Leaving the site resets the progress to zero and keeps the card in hand.
    player.actor.pos.x = site.x + 9;
    stepPvpMatch(match, idle, SIM_STEP);
    expect(match.bomb.status).toBe('idle');
    expect(match.bomb.plantProgress).toBe(0);
    expect(match.bomb.carrierId).toBe(player.id);
  });

  it('resets a contested plant when an enemy stands in the site', () => {
    const match = createPvpMatch(EMBERHOLD);
    openCombat(match);
    const player = playerOf(match);
    const site = siteCentre('A');
    player.actor.pos.x = site.x;
    player.actor.pos.z = site.z;
    parkSide(match, 'defend');
    stepPvpMatch(match, idle, SIM_STEP);
    expect(match.bomb.status).toBe('planting');

    const defender = match.skirmish.combatants.find(
      (c) => roleOfTeam(match, c.team) === 'defend',
    );
    if (!defender) throw new Error('missing defender');
    defender.actor.pos.x = site.x + 0.5;
    defender.actor.pos.z = site.z;
    stepPvpMatch(match, idle, SIM_STEP);
    expect(match.bomb.status).toBe('idle');
    expect(match.bomb.plantProgress).toBe(0);
    expect(match.bomb.carrierId).toBe(player.id);
  });

  it('hands the card to the talisman before the fuse starts', () => {
    const match = createPvpMatch(EMBERHOLD);
    openCombat(match);
    const player = playerOf(match);
    const site = siteCentre('A');
    player.actor.pos.x = site.x;
    player.actor.pos.z = site.z;
    parkSide(match, 'defend');

    const steps = Math.ceil((PVP.plantTime + 0.1) / SIM_STEP);
    for (let step = 0; step < steps; step += 1) stepPvpMatch(match, idle, SIM_STEP);
    expect(match.bomb.status).toBe('planted');
    expect(match.phase).toBe('postPlant');
    expect(match.bomb.insertRemaining).toBeGreaterThan(0);
    // The card is in the device: the fuse cannot burn yet.
    expect(match.bomb.fuseRemaining).toBe(PVP.bombFuse);
    const handoff = match.bomb.insertRemaining;
    for (let step = 0; step < Math.ceil((handoff + 0.1) / SIM_STEP); step += 1) {
      stepPvpMatch(match, idle, SIM_STEP);
    }
    expect(match.bomb.insertRemaining).toBe(0);
    expect(match.bomb.fuseRemaining).toBeLessThan(PVP.bombFuse);
  });

  it('completes a held plant and pays the planter', () => {
    const match = createPvpMatch(EMBERHOLD);
    openCombat(match);
    const player = playerOf(match);
    const site = siteCentre('A');
    player.actor.pos.x = site.x;
    player.actor.pos.z = site.z;
    parkSide(match, 'defend');
    const moneyBefore = player.money;

    const hold = { x: 0, z: 0, sprint: false, throttle: 1 };
    const steps = Math.ceil((PVP.plantTime + 0.1) / SIM_STEP);
    for (let step = 0; step < steps; step += 1) stepPvpMatch(match, hold, SIM_STEP);
    expect(match.bomb.status).toBe('planted');
    expect(match.phase).toBe('postPlant');
    expect(player.money).toBe(moneyBefore + ECONOMY.plant);
  });
});

describe('side assignment and match format', () => {
  it('keeps team identity separate from the attacking role', () => {
    const match = createPvpMatch(EMBERHOLD);
    const player = playerOf(match);
    expect(player.team).toBe('alpha');
    expect(match.sides.alpha).toBe('attack');
    expect(match.sides.bravo).toBe('defend');
    expect(roleOfTeam(match, 'bravo')).toBe('defend');
    // Identity never changes with the role.
    expect(teamOfRole(match, 'attack')).toBe('alpha');
    expect(teamOfRole(match, 'defend')).toBe('bravo');
  });

  /** Cash plus what the body is carrying: a reset conserves exactly 800. */
  function equipmentValue(combatant: Combatant): number {
    return (
      combatant.money +
      weaponById(combatant.weaponId).price +
      shieldById(combatant.shieldId).price
    );
  }

  it('switches sides after exactly four rounds, at 2-2', () => {
    const match = createPvpMatch(EMBERHOLD);
    playRounds(match, ['alpha', 'bravo', 'alpha']);
    // Three rounds are not the switch: the fourth is.
    expect(match.sides).toEqual({ alpha: 'attack', bravo: 'defend' });

    playRound(match, 'bravo');
    expect(match.phase).toBe('preparation');
    expect(match.roundsPlayed).toBe(4);
    expect(match.scores).toEqual({ alpha: 2, bravo: 2 });
    expect(match.sides).toEqual({ alpha: 'defend', bravo: 'attack' });
    expect(roleOfTeam(match, 'alpha')).toBe('defend');

    // The player roster now defends; its spawn moved to the defender gate.
    const player = playerOf(match);
    expect(player.anchor.z).toBeLessThan(0);
  });

  it('switches sides after four rounds even at 4-0, and the score stays with the team', () => {
    const match = createPvpMatch(EMBERHOLD);
    playRounds(match, ['alpha', 'alpha', 'alpha']);
    expect(match.sides).toEqual({ alpha: 'attack', bravo: 'defend' });

    playRound(match, 'alpha');
    expect(match.roundsPlayed).toBe(4);
    expect(match.scores).toEqual({ alpha: 4, bravo: 0 });
    expect(match.sides).toEqual({ alpha: 'defend', bravo: 'attack' });
    // Four rounds are not a match: five are needed.
    expect(match.phase).toBe('preparation');
    // The score follows the roster, not the role it plays now.
    expect(scoreForRole(match, 'defend')).toBe(4);
    expect(scoreForRole(match, 'attack')).toBe(0);
  });

  it('resets economy and loadout at the halftime switch', () => {
    const match = createPvpMatch(EMBERHOLD);
    playRounds(match, ['alpha', 'bravo', 'alpha']);
    const player = playerOf(match);
    player.money = 5400;
    player.weaponId = 'mid-1';
    player.shieldId = 'light';
    player.actor.maxHp = 115;
    player.actor.hp = 115;

    playRound(match, 'bravo');
    expect(match.roundsPlayed).toBe(4);
    expect(player.money).toBe(ECONOMY.startMoney);
    expect(player.weaponId).toBe('sidearm-0');
    expect(player.shieldId).toBe('none');
    expect(player.actor.maxHp).toBe(100);
    expect(player.actor.hp).toBe(100);
    // Bots keep the same budget: whatever they already bought came out of 800.
    for (const combatant of match.skirmish.combatants) {
      expect(equipmentValue(combatant), combatant.id).toBe(ECONOMY.startMoney);
    }
  });

  it('restores identity, loadout and money on a full match reset', () => {
    const match = createPvpMatch(EMBERHOLD);
    match.sides = { alpha: 'defend', bravo: 'attack' };
    match.scores = { alpha: 2, bravo: 3 };
    match.roundsPlayed = 5;
    const player = playerOf(match);
    player.money = 1200;
    player.weaponId = 'mid-1';
    player.actor.maxHp = 150;
    player.actor.hp = 150;

    resetPvpMatch(match, true);
    expect(match.sides).toEqual({ alpha: 'attack', bravo: 'defend' });
    expect(match.scores).toEqual({ alpha: 0, bravo: 0 });
    expect(match.roundNumber).toBe(1);
    expect(player.money).toBe(ECONOMY.startMoney);
    expect(player.weaponId).toBe('sidearm-0');
    expect(player.actor.maxHp).toBe(100);
    expect(player.actor.hp).toBe(100);
    expect(match.phase).toBe('preparation');
  });

  it('wins 5-0 as soon as a roster reaches five rounds', () => {
    const match = createPvpMatch(EMBERHOLD);
    playRounds(match, ['alpha', 'alpha', 'alpha', 'alpha']);
    expect(match.phase).toBe('preparation');

    playRound(match, 'alpha');
    expect(match.phase).toBe('matchEnd');
    expect(match.roundsPlayed).toBe(5);
    expect(match.scores).toEqual({ alpha: 5, bravo: 0 });
    expect(match.winnerTeam).toBe('alpha');
    expect(match.result).toEqual({
      winner: 'alpha',
      scores: { alpha: 5, bravo: 0 },
      period: 'regulation',
      overtimeRounds: 0,
    });
  });

  it('wins 5-3 at the end of regulation', () => {
    const match = createPvpMatch(EMBERHOLD);
    playRounds(match, ['alpha', 'bravo', 'alpha', 'bravo']);
    playRounds(match, ['alpha', 'bravo', 'alpha', 'alpha']);

    expect(match.phase).toBe('matchEnd');
    expect(match.roundsPlayed).toBe(8);
    expect(match.scores).toEqual({ alpha: 5, bravo: 3 });
    expect(match.winnerTeam).toBe('alpha');
    expect(match.result?.period).toBe('regulation');
    expect(match.roundNumber).toBe(8);
  });

  it('enters overtime at 4-4 with the same economy for both rosters', () => {
    const match = createPvpMatch(EMBERHOLD);
    playRounds(match, ['alpha', 'bravo', 'alpha', 'bravo']);
    // Asymmetric money before the last regulation round: overtime equalises it.
    for (const combatant of match.skirmish.combatants) {
      combatant.money = combatant.team === 'alpha' ? 6400 : 1200;
    }
    playRounds(match, ['alpha', 'bravo', 'alpha', 'bravo']);

    expect(match.scores).toEqual({ alpha: 4, bravo: 4 });
    expect(match.period).toBe('overtime');
    expect(match.phase).toBe('preparation');
    expect(match.roundNumber).toBe(9);
    expect(match.winnerTeam).toBeNull();
    expect(match.result).toBeNull();
    // Sides stay put at overtime entry; the per-round switch starts after it.
    expect(match.sides).toEqual({ alpha: 'defend', bravo: 'attack' });
    const player = playerOf(match);
    expect(player.money).toBe(ECONOMY.overtimeMoney);
    expect(player.weaponId).toBe('sidearm-0');
    for (const combatant of match.skirmish.combatants) {
      // Bots may spend their fixed overtime budget, never more than it.
      expect(equipmentValue(combatant), combatant.id).toBe(ECONOMY.overtimeMoney);
    }
  });

  it('keeps playing at 5-5', () => {
    const match = fourFour();
    playRound(match, 'alpha');
    expect(match.scores).toEqual({ alpha: 5, bravo: 4 });
    expect(match.phase).toBe('preparation');

    playRound(match, 'bravo');
    expect(match.scores).toEqual({ alpha: 5, bravo: 5 });
    expect(match.phase).toBe('preparation');
    expect(match.period).toBe('overtime');
    expect(match.winnerTeam).toBeNull();
    expect(match.roundNumber).toBe(11);
  });

  it('wins overtime 6-4 with two rounds of advantage', () => {
    const match = fourFour();
    playRound(match, 'alpha');
    expect(match.phase).toBe('preparation');

    playRound(match, 'alpha');
    expect(match.phase).toBe('matchEnd');
    expect(match.scores).toEqual({ alpha: 6, bravo: 4 });
    expect(match.winnerTeam).toBe('alpha');
    expect(match.result).toEqual({
      winner: 'alpha',
      scores: { alpha: 6, bravo: 4 },
      period: 'overtime',
      overtimeRounds: 2,
    });
  });

  it('wins overtime 7-5', () => {
    const match = fourFour();
    playRounds(match, ['alpha', 'bravo', 'alpha', 'alpha']);

    expect(match.scores).toEqual({ alpha: 7, bravo: 5 });
    expect(match.phase).toBe('matchEnd');
    expect(match.winnerTeam).toBe('alpha');
    expect(match.result?.period).toBe('overtime');
    expect(match.result?.overtimeRounds).toBe(4);
  });

  it('never starts another round once the match is decided', () => {
    const match = fourFour();
    playRounds(match, ['alpha', 'alpha']);
    expect(match.phase).toBe('matchEnd');
    const rounds = match.roundsPlayed;
    const roundNumber = match.roundNumber;

    for (let step = 0; step < 600; step += 1) stepPvpMatch(match, idle, SIM_STEP);
    expect(match.phase).toBe('matchEnd');
    expect(match.roundsPlayed).toBe(rounds);
    expect(match.roundNumber).toBe(roundNumber);
    expect(match.scores).toEqual({ alpha: 6, bravo: 4 });
    expect(match.skirmish.armed).toBe(false);
  });

  it('treats a decided match as complete, not as an abandonment', () => {
    const live = createPvpMatch(EMBERHOLD);
    expect(isMatchOver(live)).toBe(false);
    expect(exitRequiresPenalty(live)).toBe(true);

    const decided = fourFour();
    playRounds(decided, ['alpha', 'alpha']);
    expect(isMatchOver(decided)).toBe(true);
    expect(exitRequiresPenalty(decided)).toBe(false);
  });

  it('restores the whole match state for a new match', () => {
    const match = fourFour();
    playRounds(match, ['alpha', 'alpha']);
    expect(match.phase).toBe('matchEnd');
    const player = playerOf(match);
    player.money = 9000;

    resetPvpMatch(match, true);
    expect(match.phase).toBe('preparation');
    expect(match.period).toBe('regulation');
    expect(match.overtimeRound).toBe(0);
    expect(match.roundsPlayed).toBe(0);
    expect(match.roundNumber).toBe(1);
    expect(match.scores).toEqual({ alpha: 0, bravo: 0 });
    expect(match.sides).toEqual({ alpha: 'attack', bravo: 'defend' });
    expect(match.winnerTeam).toBeNull();
    expect(match.result).toBeNull();
    expect(match.phaseTimer).toBe(0);
    expect(player.money).toBe(ECONOMY.startMoney);
    expect(player.weaponId).toBe('sidearm-0');
    expect(player.actor.hp).toBe(100);
    expect(match.buyRemaining).toBe(ECONOMY.buyPhaseSeconds);
    for (const stats of Object.values(match.stats)) {
      expect(stats).toEqual({ kills: 0, deaths: 0, assists: 0 });
    }
  });

  it('records kills, deaths and assists for each player', () => {
    const match = createPvpMatch(EMBERHOLD);
    openCombat(match);
    const player = playerOf(match);
    const ally = match.skirmish.combatants.find((c) => c.faction === 'ally');
    const defender = match.skirmish.combatants.find(
      (c) => roleOfTeam(match, c.team) === 'defend',
    );
    const enemy = match.skirmish.combatants.find((c) => c.team === 'bravo');
    expect(ally && defender && enemy).toBeTruthy();
    if (!ally || !defender || !enemy) return;

    // The player and an ally damaged the victim, an opponent's damage does not
    // count as an assist for our team.
    match.damageBy.set(defender.id, new Set([player.id, ally.id, enemy.id]));
    defender.actor.hp = 0;
    stepPvpMatch(match, idle, SIM_STEP);
    expect(match.stats[defender.id]?.deaths).toBe(1);

    creditDown(match, defender.id, player.id);
    expect(match.stats[player.id]?.kills).toBe(1);
    expect(match.stats[ally.id]?.assists).toBe(1);
    expect(match.stats[enemy.id]?.assists).toBe(0);

    // A death is counted once, however many steps see the body down.
    stepPvpMatch(match, idle, SIM_STEP);
    expect(match.stats[defender.id]?.deaths).toBe(1);
  });
});
