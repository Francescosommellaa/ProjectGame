import { describe, expect, it } from 'vitest';
import { ATTACK, PVP, SIM_STEP } from '../src/core/config';
import { ECONOMY, WEAPONS } from '../src/sim/weapons';
import { EMBERHOLD } from '../src/sim/map';
import { queuePlayerAttack } from '../src/sim/skirmish';
import {
  buyWeapon,
  createPvpMatch,
  enemyIntelAllowed,
  plantBomb,
  playerOf,
  roleOfTeam,
  sellWeapon,
  startDefuse,
  startPlant,
  stepPvpMatch,
  type PvpMatch,
} from '../src/sim/pvp';
import type { SideRole, TeamId } from '../src/sim/teams';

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

/** Regulation played out to 6-6, so the next round is the first overtime. */
function sixSix(): PvpMatch {
  const match = createPvpMatch(EMBERHOLD);
  playRounds(match, [
    'alpha',
    'bravo',
    'alpha',
    'bravo',
    'alpha',
    'bravo',
    'alpha',
    'bravo',
    'alpha',
    'bravo',
    'alpha',
    'bravo',
  ]);
  expect(match.period).toBe('overtime');
  return match;
}

describe('buy phase isolation', () => {
  function spawnZone(match: PvpMatch, team: TeamId) {
    const role = roleOfTeam(match, team);
    const zone = EMBERHOLD.spawns.find((spawn) => spawn.team === role);
    if (!zone) throw new Error(`missing spawn for ${role}`);
    return zone;
  }

  it('deals no damage during preparation, even with the two bodies in contact', () => {
    const match = createPvpMatch(EMBERHOLD);
    const player = playerOf(match);
    const enemy = match.skirmish.combatants.find((c) => c.faction === 'enemy');
    if (!enemy) throw new Error('missing enemy');
    enemy.actor.pos.x = player.actor.pos.x + 0.8;
    enemy.actor.pos.z = player.actor.pos.z;
    const hp = enemy.actor.hp;

    for (let step = 0; step < 120; step += 1) {
      queuePlayerAttack(match.skirmish, 0);
      stepPvpMatch(match, { x: 0, z: 1, sprint: true }, SIM_STEP);
    }

    expect(match.phase).toBe('preparation');
    expect(player.attack.phase).toBe('idle');
    expect(enemy.actor.hp).toBe(hp);
    expect(match.skirmish.armed).toBe(false);
  });

  it('never lets a body cross the spawn gates, sprint and step included', () => {
    const match = createPvpMatch(EMBERHOLD);
    const player = playerOf(match);
    const zone = spawnZone(match, player.team);
    const bounds = {
      minX: zone.x - zone.w / 2,
      maxX: zone.x + zone.w / 2,
      minZ: zone.z - zone.d / 2,
      maxZ: zone.z + zone.d / 2,
    };

    const directions = [
      { x: 0, z: -1 },
      { x: 0, z: 1 },
      { x: -1, z: 0 },
      { x: 1, z: 0 },
    ];
    for (const direction of directions) {
      for (let step = 0; step < 110; step += 1) {
        stepPvpMatch(match, { ...direction, sprint: true, step: true }, SIM_STEP);
      }
      expect(player.actor.pos.x).toBeGreaterThan(bounds.minX);
      expect(player.actor.pos.x).toBeLessThan(bounds.maxX);
      expect(player.actor.pos.z).toBeGreaterThan(bounds.minZ);
      expect(player.actor.pos.z).toBeLessThan(bounds.maxZ);
    }
    expect(match.phase).toBe('preparation');
    expect(match.barriersActive).toBe(true);
    expect(match.skirmish.world.obstacles.length).toBeGreaterThan(
      match.skirmish.map.world.obstacles.length,
    );
  });

  it('refuses both bomb channels during the buy window', () => {
    const match = createPvpMatch(EMBERHOLD);
    const player = playerOf(match);
    const site = siteCentre('A');
    player.actor.pos.x = site.x;
    player.actor.pos.z = site.z;

    expect(startPlant(match, player.id)).toBe(false);
    expect(plantBomb(match, player.id, 'A')).toBe(false);

    const defender = match.skirmish.combatants.find(
      (c) => roleOfTeam(match, c.team) === 'defend',
    );
    if (!defender) throw new Error('missing defender');
    expect(startDefuse(match, defender.id)).toBe(false);
    expect(match.bomb.status).toBe('idle');
  });

  it('applies the same gates to every bot', () => {
    const match = createPvpMatch(EMBERHOLD);
    for (let step = 0; step < 540; step += 1) stepPvpMatch(match, idle, SIM_STEP);
    expect(match.phase).toBe('preparation');

    for (const brain of match.skirmish.brains) {
      const bot = match.skirmish.combatants[brain.combatantIndex];
      expect(brain.targetId).toBeNull();
      expect(bot.attack.phase).toBe('idle');
      expect(bot.actor.hp).toBe(bot.actor.maxHp);
      const zone = spawnZone(match, bot.team);
      expect(Math.abs(bot.actor.pos.x - zone.x)).toBeLessThan(zone.w / 2);
      expect(Math.abs(bot.actor.pos.z - zone.z)).toBeLessThan(zone.d / 2);
    }
  });

  it('cuts enemy intel in preparation and restores it in combat', () => {
    const match = createPvpMatch(EMBERHOLD);
    expect(enemyIntelAllowed(match)).toBe(false);
    openCombat(match);
    expect(enemyIntelAllowed(match)).toBe(true);
  });

  it('keeps the 120 second round clock frozen for the whole buy phase', () => {
    const match = createPvpMatch(EMBERHOLD);
    for (let step = 0; step < 599; step += 1) {
      stepPvpMatch(match, idle, SIM_STEP);
      expect(match.roundRemaining).toBe(PVP.roundDuration);
    }
    expect(match.phase).toBe('preparation');

    stepPvpMatch(match, idle, SIM_STEP);
    expect(match.phase).toBe('combat');
    expect(match.roundRemaining).toBe(PVP.roundDuration);

    stepPvpMatch(match, idle, SIM_STEP);
    expect(match.roundRemaining).toBeCloseTo(PVP.roundDuration - SIM_STEP, 5);
  });

  it('drops the gates on the exact tick the countdown expires, opening the map', () => {
    const match = createPvpMatch(EMBERHOLD);
    const player = playerOf(match);
    const baseObstacles = match.skirmish.map.world.obstacles.length;
    let steps = 0;

    while (match.phase === 'preparation') {
      expect(match.barriersActive).toBe(true);
      expect(match.skirmish.world.obstacles.length).toBeGreaterThan(baseObstacles);
      stepPvpMatch(match, idle, SIM_STEP);
      steps += 1;
      if (steps > 2000) throw new Error('buy phase never ended');
    }

    expect(match.phase).toBe('combat');
    expect(match.barriersActive).toBe(false);
    expect(match.skirmish.world.obstacles.length).toBe(baseObstacles);
    expect(Math.abs(steps - Math.ceil(ECONOMY.buyPhaseSeconds / SIM_STEP))).toBeLessThanOrEqual(1);

    // The same tick that removed the gates opened the spawn mouth again.
    player.actor.pos.x = 0;
    player.actor.pos.z = 14.2;
    player.actor.vel.x = 0;
    player.actor.vel.z = 0;
    for (let step = 0; step < 90; step += 1) {
      stepPvpMatch(match, { x: 0, z: -1, sprint: true }, SIM_STEP);
    }
    expect(player.actor.pos.z).toBeLessThan(13);
  });

  it('closes the shop when combat starts', () => {
    const match = createPvpMatch(EMBERHOLD);
    const player = playerOf(match);
    player.money = ECONOMY.maxMoney;
    const buyable = WEAPONS.find(
      (weapon) =>
        weapon.id !== player.weaponId &&
        weapon.price <= player.money &&
        (weapon.side === 'both' || weapon.side === roleOfTeam(match, player.team)),
    );
    if (!buyable) throw new Error('no buyable weapon');
    expect(buyWeapon(match, player.id, buyable.id)).toBe(true);

    openCombat(match);
    const another = WEAPONS.find(
      (weapon) =>
        weapon.id !== player.weaponId &&
        weapon.price <= player.money &&
        (weapon.side === 'both' || weapon.side === roleOfTeam(match, player.team)),
    );
    if (!another) throw new Error('no second weapon');
    expect(buyWeapon(match, player.id, another.id)).toBe(false);
    expect(sellWeapon(match, player.id)).toBe(false);
  });

  it('never fires an attack buffered before the gates fell', () => {
    const match = createPvpMatch(EMBERHOLD);
    const player = playerOf(match);
    const enemy = match.skirmish.combatants.find((c) => c.faction === 'enemy');
    if (!enemy) throw new Error('missing enemy');
    enemy.actor.pos.x = player.actor.pos.x + 0.9;
    enemy.actor.pos.z = player.actor.pos.z;

    let guard = 0;
    while (match.phase === 'preparation') {
      queuePlayerAttack(match.skirmish, 0);
      // A stale press left in either buffer must die with the phase.
      match.skirmish.buffer = ATTACK.buffer;
      match.skirmish.bufferAim = 0;
      match.buffer = ATTACK.buffer;
      stepPvpMatch(match, idle, SIM_STEP);
      guard += 1;
      if (guard > 2000) throw new Error('buy phase never ended');
    }

    expect(match.phase).toBe('combat');
    expect(match.skirmish.buffer).toBe(0);
    expect(match.skirmish.bufferAim).toBeNull();
    expect(match.buffer).toBe(0);
    expect(player.attack.phase).toBe('idle');

    const hp = enemy.actor.hp;
    stepPvpMatch(match, idle, SIM_STEP);
    expect(enemy.actor.hp).toBe(hp);
  });

  it('repeats the preparation after the side swap and in overtime', () => {
    const match = createPvpMatch(EMBERHOLD);
    playRounds(match, ['alpha', 'bravo', 'alpha', 'bravo', 'alpha', 'bravo']);

    expect(match.roundNumber).toBe(7);
    expect(match.sides).toEqual({ alpha: 'defend', bravo: 'attack' });
    expect(match.phase).toBe('preparation');
    expect(match.buyRemaining).toBe(ECONOMY.buyPhaseSeconds);
    expect(match.barriersActive).toBe(true);

    const player = playerOf(match);
    const zone = spawnZone(match, player.team);
    expect(zone.team).toBe('defend');
    // The defender mouth faces the map centre (z = -13): push straight at it
    // from just inside, where no other body stands in the lane.
    player.actor.pos.x = 0;
    player.actor.pos.z = -14;
    player.actor.vel.x = 0;
    player.actor.vel.z = 0;
    for (let step = 0; step < 40; step += 1) {
      stepPvpMatch(match, { x: 0, z: 1, sprint: true }, SIM_STEP);
    }
    expect(player.actor.pos.z).toBeGreaterThan(-13.9);
    expect(player.actor.pos.z).toBeLessThan(-13);
    expect(match.phase).toBe('preparation');

    const overtime = sixSix();
    expect(overtime.period).toBe('overtime');
    expect(overtime.phase).toBe('preparation');
    expect(overtime.buyRemaining).toBe(ECONOMY.buyPhaseSeconds);
    expect(overtime.barriersActive).toBe(true);
  });
});
