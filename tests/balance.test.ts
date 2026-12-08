import { describe, expect, it } from 'vitest';
import { SIM_STEP } from '../src/core/config';
import {
  WEAPONS,
  damageAtRange,
  fireCycleSeconds,
  roundsPerMinute,
  type WeaponClass,
} from '../src/sim/weapons';
import { TTK_TARGETS, ttkFor, ttkTable } from '../src/sim/ttk';
import {
  createCombatant,
  requestAttack,
  resolveSwings,
  stepCombatant,
} from '../src/sim/combat';
import type { SimWorld } from '../src/sim/sim';

const world: SimWorld = { halfWidth: 20, halfDepth: 20, obstacles: [] };
const idle = { x: 0, z: 0, sprint: false };

const CLASSES: readonly WeaponClass[] = ['pistol', 'smg', 'shotgun', 'rifle', 'marksman', 'sniper'];

/**
 * Fires a real weapon at a stationary body through the combat step, and returns
 * the measured clocks. This is the same code the match runs, so the table and
 * the simulation cannot drift apart.
 */
function measure(id: string, targetHp: number): { shots: number; fromFirstShot: number; fromInput: number } {
  const attacker = createCombatant('a', 'a', 'player', 0, 0, 100, world, id);
  const target = createCombatant('t', 't', 'enemy', 0, 2, targetHp, world, 'sidearm-0');
  target.actor.maxHp = targetHp;
  attacker.actor.facing = 0;

  let elapsed = 0;
  let shots = 0;
  let firstHit = -1;
  for (let step = 0; step < 3000 && target.actor.hp > 0; step += 1) {
    requestAttack(attacker, 0);
    stepCombatant(attacker, idle, SIM_STEP, world);
    elapsed += SIM_STEP;
    const hits = resolveSwings([attacker, target], 999, world);
    if (hits.length > 0) {
      shots += 1;
      if (firstHit < 0) firstHit = elapsed;
    }
  }
  return {
    shots,
    fromFirstShot: elapsed - Math.max(0, firstHit),
    fromInput: elapsed,
  };
}

describe('time to kill by class', () => {
  it('covers all six tactical classes', () => {
    const present = new Set(WEAPONS.map((weapon) => weapon.weaponClass));
    for (const cls of CLASSES) {
      expect(present.has(cls), cls).toBe(true);
      expect(TTK_TARGETS[cls].shots[0]).toBeLessThanOrEqual(TTK_TARGETS[cls].shots[1]);
    }
  });

  it('hits the initial target of every weapon at optimal range, no shield', () => {
    for (const weapon of WEAPONS) {
      const target = TTK_TARGETS[weapon.weaponClass];
      const result = ttkFor(weapon, 100);
      expect(result.shots, `${weapon.id} shots`).toBeGreaterThanOrEqual(target.shots[0]);
      expect(result.shots, `${weapon.id} shots`).toBeLessThanOrEqual(target.shots[1]);
      expect(result.fromFirstShot, `${weapon.id} ttk`).toBeGreaterThanOrEqual(target.fromFirstShot[0] - 1e-6);
      expect(result.fromFirstShot, `${weapon.id} ttk`).toBeLessThanOrEqual(target.fromFirstShot[1] + 1e-6);
      // From the offensive input, windup included: never shorter than the shot clock.
      expect(result.fromInput).toBeGreaterThanOrEqual(result.fromFirstShot);
    }
  });

  it('reserves one-shot kills for slow, precise, expensive weapons', () => {
    for (const result of ttkTable(100)) {
      if (result.shots > 1) continue;
      const weapon = WEAPONS.find((entry) => entry.id === result.id);
      if (!weapon) throw new Error(`missing ${result.id}`);
      const justified =
        weapon.weaponClass === 'sniper' ||
        (weapon.weaponClass === 'shotgun' && weapon.stats.reach <= 6);
      expect(justified, `${weapon.id} one-shots`).toBe(true);
      if (weapon.weaponClass === 'sniper') {
        expect(weapon.price).toBeGreaterThanOrEqual(1000);
        expect(weapon.stats.windup).toBeGreaterThanOrEqual(0.3);
      }
    }
  });

  it('keeps shields from turning a duel into a siege', () => {
    // A heavy shield may cost one or two extra hits, and never more than one
    // extra second: a shield is a buffer, not a second fight.
    for (const weapon of WEAPONS) {
      const base = ttkFor(weapon, 100);
      const shielded = ttkFor(weapon, 125);
      expect(shielded.shots - base.shots, `${weapon.id} shield shots`).toBeLessThanOrEqual(2);
      // A one-shot sniper necessarily pays a full cycle for the extra hit.
      expect(shielded.fromFirstShot - base.fromFirstShot, `${weapon.id} shield ttk`).toBeLessThanOrEqual(1.25);
      expect(shielded.fromFirstShot, `${weapon.id} shielded clock`).toBeLessThanOrEqual(1.25);
    }
  });

  it('publishes a fire rate the simulation actually reaches', () => {
    for (const weapon of WEAPONS) {
      const stats = weapon.stats;
      expect(roundsPerMinute(stats)).toBeCloseTo(60 / fireCycleSeconds(stats), 6);
      expect(roundsPerMinute(stats)).toBeLessThan(60 / stats.cooldown);
      expect(damageAtRange(stats, 0)).toBe(stats.damage);
    }
  });

  it('matches the simulation for all twelve weapons', () => {
    expect(WEAPONS).toHaveLength(12);
    for (const weapon of WEAPONS) {
      const predicted = ttkFor(weapon, 100);
      const actual = measure(weapon.id, 100);
      expect(actual.shots, `${weapon.id} shots`).toBe(predicted.shots);
      expect(Math.abs(actual.fromFirstShot - predicted.fromFirstShot), `${weapon.id} first-shot clock`).toBeLessThanOrEqual(
        SIM_STEP * 4 + 0.01,
      );
      expect(Math.abs(actual.fromInput - predicted.fromInput), `${weapon.id} input clock`).toBeLessThanOrEqual(
        SIM_STEP * 4 + 0.01,
      );
    }
  });

  it('matches the simulation with a heavy shield too', () => {
    for (const weapon of WEAPONS) {
      const predicted = ttkFor(weapon, 125);
      const actual = measure(weapon.id, 125);
      expect(actual.shots, `${weapon.id} shielded shots`).toBe(predicted.shots);
      expect(Math.abs(actual.fromFirstShot - predicted.fromFirstShot), `${weapon.id} shielded clock`).toBeLessThanOrEqual(
        SIM_STEP * 7 + 0.01,
      );
    }
  });
});
