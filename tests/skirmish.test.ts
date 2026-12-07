import { describe, expect, it } from 'vitest';
import { SIM_STEP } from '../src/core/config';
import { isAlive } from '../src/sim/combat';
import { EMBERHOLD } from '../src/sim/map';
import { createSkirmish, playerOf, queuePlayerAttack, stepSkirmish } from '../src/sim/skirmish';
import { visibleEnemies } from '../src/sim/visibility';

const map = EMBERHOLD;
const idle = { x: 0, z: 0, sprint: false };

describe('Emberhold bot skirmish', () => {
  it('fields four attackers (player + three bots) and four defenders at their camps', () => {
    const match = createSkirmish(map);
    expect(match.combatants).toHaveLength(8);
    expect(match.combatants.filter((combatant) => combatant.faction === 'player')).toHaveLength(1);
    expect(match.combatants.filter((combatant) => combatant.faction === 'ally')).toHaveLength(3);
    expect(match.combatants.filter((combatant) => combatant.faction === 'enemy')).toHaveLength(4);
    expect(match.brains).toHaveLength(7);

    for (const combatant of match.combatants) {
      expect(combatant.actor.maxHp).toBe(100);
      expect(map.isFree(combatant.actor.pos.x, combatant.actor.pos.z, 0.34)).toBe(true);
    }
    const player = playerOf(match);
    expect(player.actor.pos.z).toBeGreaterThan(15);
    const defenders = match.combatants.filter((combatant) => combatant.faction === 'enemy');
    for (const defender of defenders) expect(defender.actor.pos.z).toBeLessThan(-15);
  });

  it('starts with no visible enemy: the spawns are mutually blinded', () => {
    const match = createSkirmish(map);
    const player = playerOf(match);
    expect(visibleEnemies(player, match.combatants, map)).toHaveLength(0);
  });

  it('buffers and commits the player swing on the map', () => {
    const match = createSkirmish(map);
    const player = playerOf(match);
    queuePlayerAttack(match, 0);
    stepSkirmish(match, idle, SIM_STEP);
    expect(player.attack.phase).toBe('windup');
    expect(player.actor.facing).toBeCloseTo(0, 5);
  });

  it('is deterministic for identical inputs', () => {
    const first = createSkirmish(map);
    const second = createSkirmish(map);
    for (let step = 0; step < 900; step += 1) {
      stepSkirmish(first, idle, SIM_STEP);
      stepSkirmish(second, idle, SIM_STEP);
    }

    const digest = (match: ReturnType<typeof createSkirmish>): number[] =>
      match.combatants.flatMap((combatant) => [
        combatant.actor.pos.x,
        combatant.actor.pos.z,
        combatant.actor.hp,
        combatant.reveal,
      ]);

    expect(digest(first)).toEqual(digest(second));
    expect(first.brains.map((brain) => brain.site)).toEqual(second.brains.map((brain) => brain.site));
  });

  it('walks the lanes, takes both sites and fights, without clipping geometry', () => {
    const match = createSkirmish(map);
    const player = playerOf(match);
    const start = match.combatants.map((combatant) => ({
      x: combatant.actor.pos.x,
      z: combatant.actor.pos.z,
    }));
    const maxMoved = new Array<number>(match.combatants.length).fill(0);
    const visited = new Set<string>();
    const lastPhase = match.combatants.map((combatant) => combatant.attack.phase);
    let swings = 0;
    let illegal = 0;

    const steps = Math.round(25 / SIM_STEP);
    for (let step = 0; step < steps; step += 1) {
      stepSkirmish(match, idle, SIM_STEP);

      for (let index = 0; index < match.combatants.length; index += 1) {
        const combatant = match.combatants[index];
        const moved = Math.hypot(
          combatant.actor.pos.x - start[index].x,
          combatant.actor.pos.z - start[index].z,
        );
        maxMoved[index] = Math.max(maxMoved[index], moved);
        if (
          combatant.actor.pos.x < -map.bounds.halfWidth ||
          combatant.actor.pos.x > map.bounds.halfWidth ||
          combatant.actor.pos.z < -map.bounds.halfDepth ||
          combatant.actor.pos.z > map.bounds.halfDepth
        ) {
          illegal += 1;
        }
        if (!map.isFree(combatant.actor.pos.x, combatant.actor.pos.z, 0.3)) illegal += 1;
        if ((combatant.faction === 'player' || combatant.faction === 'ally') && isAlive(combatant)) {
          const site = map.siteAt(combatant.actor.pos.x, combatant.actor.pos.z);
          if (site) visited.add(site.id);
        }
        if (combatant.attack.phase === 'windup' && lastPhase[index] !== 'windup') swings += 1;
        lastPhase[index] = combatant.attack.phase;
      }
    }

    expect(illegal).toBe(0);
    expect(swings, 'the bots must actually contest the map').toBeGreaterThan(5);
    expect(visited.has('A'), 'attackers must reach A').toBe(true);
    expect(visited.has('B'), 'attackers must reach B').toBe(true);

    const attackerBots = match.brains.filter((brain) => brain.team === 'attack');
    const defenders = match.brains.filter((brain) => brain.team === 'defend');
    const attackersThatMoved = attackerBots.filter((brain) => maxMoved[brain.combatantIndex] > 10);
    const defendersThatMoved = defenders.filter((brain) => maxMoved[brain.combatantIndex] > 6);
    expect(attackersThatMoved.length).toBeGreaterThanOrEqual(3);
    expect(defendersThatMoved.length).toBeGreaterThanOrEqual(3);

    // The player never received input: the sim must not drift them.
    expect(player.actor.pos.x).toBeCloseTo(start[0].x, 5);
    expect(player.actor.pos.z).toBeCloseTo(start[0].z, 5);
  });
});
