import { describe, expect, it } from 'vitest';
import { SIM_STEP } from '../src/core/config';
import { EMBERHOLD } from '../src/sim/map';
import {
  createPvpMatch,
  plantBomb,
  startDefuse,
  stepPvpMatch,
  playerOf,
} from '../src/sim/pvp';

const idle = { x: 0, z: 0, sprint: false };

describe('pvp round', () => {
  it('times out after 2 minutes without a planted bomb', () => {
    const match = createPvpMatch(EMBERHOLD);
    const steps = Math.round((120 + 1) / SIM_STEP);
    for (let i = 0; i < steps; i += 1) stepPvpMatch(match, idle, SIM_STEP);
    expect(match.roundOver).toBe(true);
    expect(match.winner).toBe('defend');
  });

  it('plants a bomb and explodes after 50 seconds', () => {
    const match = createPvpMatch(EMBERHOLD);
    const player = playerOf(match);
    expect(plantBomb(match, player.id, 'A')).toBe(true);
    expect(match.bomb.status).toBe('planted');
    const steps = Math.round((50 + 1) / SIM_STEP);
    for (let i = 0; i < steps; i += 1) stepPvpMatch(match, idle, SIM_STEP);
    expect(match.bomb.status).toBe('exploded');
    expect(match.roundOver).toBe(true);
    expect(match.winner).toBe('attack');
  });

  it('defuse started at the last second still wins', () => {
    const match = createPvpMatch(EMBERHOLD);
    const player = playerOf(match);
    plantBomb(match, player.id, 'A');
    // advance to near end of fuse
    const steps = Math.round((49) / SIM_STEP);
    for (let i = 0; i < steps; i += 1) stepPvpMatch(match, idle, SIM_STEP);
    expect(match.bomb.fuseRemaining).toBeLessThanOrEqual(1.5);
    // a defender id: use an enemy combatant
    const defender = match.skirmish.combatants.find((c) => c.faction === 'enemy')!;
    expect(startDefuse(match, defender.id)).toBe(true);
    // complete defuse
    const defuseSteps = Math.round((5 + 0.1) / SIM_STEP);
    for (let i = 0; i < defuseSteps; i += 1) stepPvpMatch(match, idle, SIM_STEP);
    expect(match.bomb.status).toBe('defused');
    expect(match.winner).toBe('defend');
  });

  it('explosion kills nearby defenders', () => {
    const match = createPvpMatch(EMBERHOLD);
    const player = playerOf(match);
    // move bomb origin to a defender position by planting at player then override pos
    plantBomb(match, player.id, 'A');
    const defender = match.skirmish.combatants.find((c) => c.faction === 'enemy')!;
    // place bomb near (but not on top of) the defender, so auto-defuse does not trigger
    match.bomb.pos = { x: defender.actor.pos.x + 3.0, z: defender.actor.pos.z };
    // force fuse to 0 next step
    match.bomb.fuseRemaining = SIM_STEP;
    stepPvpMatch(match, idle, SIM_STEP);
    // defender near origin should be dead
    expect(match.dead.has(defender.id) || !match.skirmish.combatants.find((c)=>c.id===defender.id)!.actor.hp).toBeTruthy();
  });
});
