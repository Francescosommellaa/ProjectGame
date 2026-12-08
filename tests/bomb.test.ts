import { describe, expect, it } from 'vitest';
import { PVP, SIM_STEP } from '../src/core/config';
import { ECONOMY } from '../src/sim/weapons';
import { EMBERHOLD } from '../src/sim/map';
import { CARD, TALISMANS, bombFeedback, spatialGain, spatialPan, talismanState } from '../src/sim/bomb';
import {
  cancelDefuse,
  createPvpMatch,
  plantBomb,
  playerOf,
  roleOfTeam,
  startDefuse,
  teamOfRole,
  stepPvpMatch,
  type PvpMatch,
} from '../src/sim/pvp';
import type { SideRole } from '../src/sim/teams';

const idle = { x: 0, z: 0, sprint: false, throttle: 1 };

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

function parkSide(match: PvpMatch, side: SideRole): void {
  for (const combatant of match.skirmish.combatants) {
    if (roleOfTeam(match, combatant.team) !== side) continue;
    combatant.actor.pos.x = 0;
    combatant.actor.pos.z = side === 'defend' ? 21 : 22;
    combatant.actor.vel.x = 0;
    combatant.actor.vel.z = 0;
    combatant.holding = false;
  }
}

function defenders(match: PvpMatch) {
  return match.skirmish.combatants.filter((c) => roleOfTeam(match, c.team) === 'defend');
}

/** Plants at site A with the player, then clears the defuse zone. */
function plantedAtA(): PvpMatch {
  const match = createPvpMatch(EMBERHOLD);
  openCombat(match);
  const player = playerOf(match);
  const site = siteCentre('A');
  player.actor.pos.x = site.x;
  player.actor.pos.z = site.z;
  parkSide(match, 'defend');
  expect(plantBomb(match, player.id, 'A')).toBe(true);
  parkSide(match, 'attack');
  return match;
}

describe('round timings', () => {
  it('centralises the five founder timings in one config block', () => {
    expect(PVP.buyPhase).toBe(10);
    expect(PVP.roundDuration).toBe(90);
    expect(PVP.plantTime).toBe(3);
    expect(PVP.bombFuse).toBe(40);
    expect(PVP.defuseTime).toBe(5);
    // The economy module mirrors the buy clock instead of owning a second one.
    expect(ECONOMY.buyPhaseSeconds).toBe(PVP.buyPhase);
  });

  it('runs the round clock for 90 seconds of combat', () => {
    const match = createPvpMatch(EMBERHOLD);
    openCombat(match);
    expect(match.roundRemaining).toBe(90);
  });
});

describe('objective identity', () => {
  it('is a single named card, not a duplicated explosive', () => {
    expect(CARD.id).toBe('card-echo');
    expect(CARD.name.length).toBeGreaterThan(0);
    // Two sites, two different permanent devices.
    expect(TALISMANS.A.name).not.toBe(TALISMANS.B.name);
    expect(TALISMANS.A.idleTint).not.toBe(TALISMANS.B.idleTint);
  });
});

describe('automatic plant', () => {
  it('completes after three uninterrupted seconds and starts the 40 second fuse', () => {
    const match = createPvpMatch(EMBERHOLD);
    openCombat(match);
    const player = playerOf(match);
    const site = siteCentre('A');
    player.actor.pos.x = site.x;
    player.actor.pos.z = site.z;
    parkSide(match, 'defend');

    let steps = 0;
    while (match.bomb.status !== 'planted' && steps < 400) {
      stepPvpMatch(match, idle, SIM_STEP);
      steps += 1;
    }
    expect(match.bomb.status).toBe('planted');
    expect(steps * SIM_STEP).toBeGreaterThanOrEqual(PVP.plantTime - SIM_STEP * 2);
    expect(steps * SIM_STEP).toBeLessThanOrEqual(PVP.plantTime + SIM_STEP * 2);
    expect(match.bomb.fuseRemaining).toBe(PVP.bombFuse);
    expect(match.phase).toBe('postPlant');
    expect(match.bomb.carrierId).toBeNull();
  });

  it('resets to zero when the carrier dies, and drops the card in place', () => {
    const match = createPvpMatch(EMBERHOLD);
    openCombat(match);
    const player = playerOf(match);
    const site = siteCentre('A');
    player.actor.pos.x = site.x;
    player.actor.pos.z = site.z;
    parkSide(match, 'defend');
    for (let step = 0; step < 30; step += 1) stepPvpMatch(match, idle, SIM_STEP);
    expect(match.bomb.plantProgress).toBeGreaterThan(0);

    player.actor.hp = 0;
    stepPvpMatch(match, idle, SIM_STEP);
    expect(match.bomb.status).toBe('idle');
    expect(match.bomb.plantProgress).toBe(0);
    expect(match.bomb.carrierId).toBeNull();
    expect(match.bomb.pos).not.toBeNull();
  });

  it('restarts from zero after a contested channel clears', () => {
    const match = createPvpMatch(EMBERHOLD);
    openCombat(match);
    const player = playerOf(match);
    const site = siteCentre('A');
    player.actor.pos.x = site.x;
    player.actor.pos.z = site.z;
    parkSide(match, 'defend');
    for (let step = 0; step < 60; step += 1) stepPvpMatch(match, idle, SIM_STEP);
    const progress = match.bomb.plantProgress;
    expect(progress).toBeGreaterThan(0.2);

    const defender = defenders(match)[0];
    defender.actor.pos.x = site.x + 0.4;
    defender.actor.pos.z = site.z;
    stepPvpMatch(match, idle, SIM_STEP);
    expect(match.bomb.status).toBe('idle');
    expect(match.bomb.plantProgress).toBe(0);

    // The enemy leaves: the channel starts again from the beginning.
    parkSide(match, 'defend');
    stepPvpMatch(match, idle, SIM_STEP);
    expect(match.bomb.status).toBe('planting');
    expect(match.bomb.plantProgress).toBeLessThan(progress);
  });
});

describe('automatic defuse', () => {
  it('starts by itself and needs five consecutive seconds', () => {
    const match = plantedAtA();
    const bombPos = match.bomb.pos;
    if (!bombPos) throw new Error('bomb not planted');
    const defender = defenders(match)[0];
    defender.actor.pos.x = bombPos.x + 0.6;
    defender.actor.pos.z = bombPos.z;

    stepPvpMatch(match, idle, SIM_STEP);
    expect(match.bomb.status).toBe('defusing');

    let steps = 1;
    while (match.bomb.status !== 'defused' && steps < 600) {
      stepPvpMatch(match, idle, SIM_STEP);
      steps += 1;
    }
    expect(match.bomb.status).toBe('defused');
    expect(steps * SIM_STEP).toBeGreaterThanOrEqual(PVP.defuseTime - SIM_STEP * 2);
    expect(steps * SIM_STEP).toBeLessThanOrEqual(PVP.defuseTime + SIM_STEP * 2);
    expect(match.roundWinner).toBe(teamOfRole(match, 'defend'));
  });

  it('suspends the fuse while a valid defuse is running', () => {
    const match = plantedAtA();
    const bombPos = match.bomb.pos;
    if (!bombPos) throw new Error('bomb not planted');
    const defender = defenders(match)[0];
    defender.actor.pos.x = bombPos.x + 0.6;
    defender.actor.pos.z = bombPos.z;
    match.bomb.fuseRemaining = 12;

    stepPvpMatch(match, idle, SIM_STEP);
    expect(match.bomb.status).toBe('defusing');
    const fuse = match.bomb.fuseRemaining;
    for (let step = 0; step < 60; step += 1) stepPvpMatch(match, idle, SIM_STEP);
    expect(match.bomb.status).toBe('defusing');
    expect(match.bomb.fuseRemaining).toBeCloseTo(fuse, 5);
  });

  it('does not speed up with two defenders in the zone', () => {
    const match = plantedAtA();
    const bombPos = match.bomb.pos;
    if (!bombPos) throw new Error('bomb not planted');
    const roster = defenders(match);
    roster[0].actor.pos.x = bombPos.x + 0.5;
    roster[0].actor.pos.z = bombPos.z;
    roster[1].actor.pos.x = bombPos.x - 0.5;
    roster[1].actor.pos.z = bombPos.z;
    startDefuse(match, roster[0].id);
    for (let step = 0; step < 60; step += 1) stepPvpMatch(match, idle, SIM_STEP);
    expect(match.bomb.defuseProgress).toBeCloseTo(1 / 5, 2);
  });

  it('resets on a contested zone and on the defuser leaving', () => {
    const match = plantedAtA();
    const bombPos = match.bomb.pos;
    if (!bombPos) throw new Error('bomb not planted');
    const defender = defenders(match)[0];
    defender.actor.pos.x = bombPos.x + 0.6;
    defender.actor.pos.z = bombPos.z;
    startDefuse(match, defender.id);
    for (let step = 0; step < 30; step += 1) stepPvpMatch(match, idle, SIM_STEP);
    expect(match.bomb.defuseProgress).toBeGreaterThan(0);

    // An attacker inside the zone interrupts the channel.
    const attacker = playerOf(match);
    attacker.actor.pos.x = bombPos.x + 0.4;
    attacker.actor.pos.z = bombPos.z;
    stepPvpMatch(match, idle, SIM_STEP);
    expect(match.bomb.status).toBe('planted');
    expect(match.bomb.defuseProgress).toBe(0);

    // Attacker away again: a new channel starts from zero.
    parkSide(match, 'attack');
    startDefuse(match, defender.id);
    for (let step = 0; step < 30; step += 1) stepPvpMatch(match, idle, SIM_STEP);
    const progress = match.bomb.defuseProgress;
    expect(progress).toBeGreaterThan(0);
    defender.actor.pos.x = bombPos.x + 9;
    stepPvpMatch(match, idle, SIM_STEP);
    expect(match.bomb.status).toBe('planted');
    expect(match.bomb.defuseProgress).toBe(0);
  });

  it('cancels cleanly when the defuser dies', () => {
    const match = plantedAtA();
    const bombPos = match.bomb.pos;
    if (!bombPos) throw new Error('bomb not planted');
    const defender = defenders(match)[0];
    defender.actor.pos.x = bombPos.x + 0.6;
    defender.actor.pos.z = bombPos.z;
    startDefuse(match, defender.id);
    for (let step = 0; step < 20; step += 1) stepPvpMatch(match, idle, SIM_STEP);
    cancelDefuse(match);
    expect(match.bomb.status).toBe('planted');
    expect(match.bomb.defuseProgress).toBe(0);
    expect(defender.holding).toBe(false);
  });
});

describe('talisman feedback', () => {
  it('maps every simulation state to one visible talisman state', () => {
    expect(talismanState({ status: 'idle', fuseRemaining: 40 })).toBe('inactive');
    expect(talismanState({ status: 'planting', fuseRemaining: 40 })).toBe('planting');
    expect(talismanState({ status: 'planted', fuseRemaining: 30 })).toBe('activated');
    expect(talismanState({ status: 'defusing', fuseRemaining: 9 })).toBe('imminent');
    expect(talismanState({ status: 'defused', fuseRemaining: 0 })).toBe('defused');
    expect(talismanState({ status: 'exploded', fuseRemaining: 0 })).toBe('detonated');
  });

  it('announces three fuse bands and never relaxes as the fuse burns down', () => {
    expect(bombFeedback(34).phase).toBe('calm');
    expect(bombFeedback(20).phase).toBe('rising');
    expect(bombFeedback(6).phase).toBe('critical');
    expect(bombFeedback(0).phase).toBe('detonation');

    let lastBeep = Infinity;
    let lastPulse = Infinity;
    let lastPitch = 0;
    for (let fuse = 39.5; fuse >= 1; fuse -= 0.5) {
      const feedback = bombFeedback(fuse);
      expect(feedback.beepInterval).toBeLessThanOrEqual(lastBeep + 1e-6);
      expect(feedback.pulseInterval).toBeLessThanOrEqual(lastPulse + 1e-6);
      expect(feedback.pitch).toBeGreaterThanOrEqual(lastPitch - 1e-6);
      lastBeep = feedback.beepInterval;
      lastPulse = feedback.pulseInterval;
      lastPitch = feedback.pitch;
    }
    // The last ten seconds are a clearly different signal.
    expect(bombFeedback(9).pitch).toBeGreaterThan(bombFeedback(11).pitch);
    expect(bombFeedback(9).beepInterval).toBeLessThan(bombFeedback(11).beepInterval * 0.6);
  });

  it('attenuates with distance and pans with the listener', () => {
    expect(spatialGain(1, 1)).toBeGreaterThan(spatialGain(1, 20));
    expect(spatialGain(1, 200)).toBeGreaterThanOrEqual(0);
    // A source to the right of a body facing +Z reads positive.
    expect(spatialPan(0, 0, 0, 5, 0)).toBeGreaterThan(0.9);
    expect(spatialPan(0, 0, 0, -5, 0)).toBeLessThan(-0.9);
  });
});
