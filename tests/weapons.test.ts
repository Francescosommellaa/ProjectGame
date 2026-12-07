import { describe, expect, it } from 'vitest';
import {
  ABILITIES,
  ECONOMY,
  SHIELDS,
  WEAPONS,
  weaponById,
} from '../src/sim/weapons';

describe('weapon roster', () => {
  it('has the agreed category counts', () => {
    const count = (cat: string) => WEAPONS.filter((w) => w.category === cat).length;
    expect(count('sidearm')).toBe(5);
    expect(count('shortBlade')).toBe(3);
    expect(count('midBlade')).toBe(5);
    expect(count('sniper')).toBe(3);
  });

  it('keeps a free sidearm as the default weapon', () => {
    expect(weaponById('sidearm-0').price).toBe(0);
  });

  it('offers side-restricted sidearms', () => {
    expect(weaponById('sidearm-atk').side).toBe('attack');
    expect(weaponById('sidearm-def').side).toBe('defense');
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
});
