import { describe, expect, it } from 'vitest';
import { SIM_STEP } from '../src/core/config';
import {
  ABILITIES,
  ECONOMY,
  SHIELDS,
  WEAPONS,
  damageAtRange,
  fireCycleSeconds,
  implementedAbilities,
  roundsPerMinute,
  weaponById,
} from '../src/sim/weapons';
import { createCombatant, stepCombatant } from '../src/sim/combat';
import { EMBERHOLD } from '../src/sim/map';

describe('weapon roster', () => {
  it('has the agreed category counts', () => {
    const count = (cat: string) => WEAPONS.filter((w) => w.category === cat).length;
    expect(count('sidearm')).toBe(3);
    expect(count('shortBlade')).toBe(3);
    expect(count('midBlade')).toBe(3);
    expect(count('sniper')).toBe(3);
  });

  it('keeps a free sidearm as the default weapon', () => {
    expect(weaponById('sidearm-0').price).toBe(0);
  });

  it('keeps every weapon available to both teams (no substitute weapons)', () => {
    for (const w of WEAPONS) {
      expect(w.side).toBe('both');
    }
  });

  it('prices short blades by strength', () => {
    const blades = WEAPONS.filter((w) => w.category === 'shortBlade').sort((a, b) => a.price - b.price);
    for (let i = 1; i < blades.length; i += 1) {
      expect(blades[i].stats.damage).toBeGreaterThanOrEqual(blades[i - 1].stats.damage);
    }
  });

  it('exposes shields and abilities within the agreed limits', () => {
    expect(SHIELDS).toHaveLength(3);
    expect(ABILITIES).toHaveLength(6);
    const atk = ABILITIES.filter((a) => a.side === 'attack');
    const def = ABILITIES.filter((a) => a.side === 'defense');
    expect(atk).toHaveLength(3);
    expect(def).toHaveLength(3);
    expect(ECONOMY.maxAbilities).toBe(3);
    expect(ECONOMY.buyPhaseSeconds).toBe(10);
  });

  it('publishes the shot cycle the simulation actually runs', () => {
    for (const weapon of WEAPONS) {
      const s = weapon.stats;
      expect(fireCycleSeconds(s)).toBeCloseTo(s.windup + s.active + s.recovery + s.cooldown, 6);
      expect(roundsPerMinute(s)).toBeCloseTo(60 / fireCycleSeconds(s), 6);
      // The old bench advertised 60/cooldown, which no shot ever reached.
      expect(roundsPerMinute(s)).toBeLessThan(60 / s.cooldown);
    }
  });

  it('reports damage at range with the same falloff the shot uses', () => {
    for (const weapon of WEAPONS) {
      const s = weapon.stats;
      expect(damageAtRange(s, 0)).toBe(s.damage);
      expect(damageAtRange(s, 1)).toBe(Math.max(1, Math.round(s.damage * s.damageFalloff)));
      expect(damageAtRange(s, 0.5)).toBeLessThanOrEqual(damageAtRange(s, 0));
      expect(damageAtRange(s, 0.5)).toBeGreaterThanOrEqual(damageAtRange(s, 1));
    }
  });

  it('keeps every unimplemented ability out of the shop', () => {
    for (const ability of ABILITIES) expect(ability.implemented).toBe(false);
    expect(implementedAbilities()).toHaveLength(0);
  });

  it('applies the armory mobility stat to locomotion', () => {
    const spawn = EMBERHOLD.spawnPoint('attack', 3);
    const run = (weaponId: string): number => {
      const combatant = createCombatant('m', 'M', 'player', spawn.x, spawn.z, 100, EMBERHOLD.world, weaponId);
      const intent = { x: 1, z: 0, sprint: false, throttle: 1 };
      for (let step = 0; step < 30; step += 1) {
        stepCombatant(combatant, intent, SIM_STEP, EMBERHOLD.world);
      }
      return Math.hypot(combatant.actor.pos.x - spawn.x, combatant.actor.pos.z - spawn.z);
    };

    const fast = run('sidearm-1'); // 1.06 mobility
    const slow = run('mid-3'); // 0.86 mobility
    expect(weaponById('sidearm-1').stats.moveSpeedMult).toBeGreaterThan(
      weaponById('mid-3').stats.moveSpeedMult,
    );
    expect(fast).toBeGreaterThan(slow * 1.1);
  });
});
