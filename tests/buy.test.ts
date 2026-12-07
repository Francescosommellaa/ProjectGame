import { describe, expect, it } from 'vitest';
import { SIM_STEP } from '../src/core/config';
import { ECONOMY } from '../src/sim/weapons';
import {
  buyAbility,
  buyShield,
  buyWeapon,
  createPvpMatch,
  plantBomb,
  sellAbility,
  sellShield,
  sellWeapon,
  stepPvpMatch,
  playerOf,
} from '../src/sim/pvp';

const idle = { x: 0, z: 0, sprint: false };

describe('buy phase', () => {
  it('starts with a 10 second preparation window', () => {
    const match = createPvpMatch();
    expect(match.buyRemaining).toBe(ECONOMY.buyPhaseSeconds);
  });

  it('lets a player buy a weapon and deducts money', () => {
    const match = createPvpMatch();
    const player = playerOf(match);
    const before = player.money;
    expect(buyWeapon(match, player.id, 'sidearm-1')).toBe(true);
    expect(player.weaponId).toBe('sidearm-1');
    expect(player.money).toBe(before - 300);
  });

  it('rejects a purchase without enough money', () => {
    const match = createPvpMatch();
    const player = playerOf(match);
    player.money = 0;
    expect(buyWeapon(match, player.id, 'short-1')).toBe(false);
    expect(player.weaponId).toBe('sidearm-0');
  });

  it('rejects purchases after the buy phase ends', () => {
    const match = createPvpMatch();
    const player = playerOf(match);
    match.buyRemaining = 0;
    expect(buyWeapon(match, player.id, 'sidearm-1')).toBe(false);
  });

  it('applies a shield to hit points', () => {
    const match = createPvpMatch();
    const player = playerOf(match);
    expect(buyShield(match, player.id, 'light')).toBe(true);
    expect(player.shieldId).toBe('light');
    expect(player.actor.maxHp).toBe(150);
  });

  it('rejects side-restricted purchases for the wrong team', () => {
    const match = createPvpMatch();
    const player = playerOf(match);
    player.money = 10000;
    // No side-restricted weapons remain; side restriction is still enforced for abilities.
    expect(buyAbility(match, player.id, 'def-smoke')).toBe(false);
    expect(player.weaponId).toBe('sidearm-0');
    expect(player.abilities).toHaveLength(0);
  });

  it('sells a purchased weapon and refunds money', () => {
    const match = createPvpMatch();
    const player = playerOf(match);
    player.money = 5000;
    expect(buyWeapon(match, player.id, 'sidearm-1')).toBe(true);
    const afterBuy = player.money;
    expect(sellWeapon(match, player.id)).toBe(true);
    expect(player.weaponId).toBe('sidearm-0');
    expect(player.money).toBe(afterBuy + 300);
    expect(sellWeapon(match, player.id)).toBe(false);
  });

  it('sells a purchased shield and restores base health', () => {
    const match = createPvpMatch();
    const player = playerOf(match);
    player.money = 5000;
    expect(buyShield(match, player.id, 'light')).toBe(true);
    const afterBuy = player.money;
    expect(player.actor.maxHp).toBe(150);
    expect(sellShield(match, player.id)).toBe(true);
    expect(player.shieldId).toBe('none');
    expect(player.actor.maxHp).toBe(100);
    expect(player.money).toBe(afterBuy + 400);
  });

  it('sells a purchased ability and refunds money', () => {
    const match = createPvpMatch();
    const player = playerOf(match);
    player.money = 5000;
    expect(buyAbility(match, player.id, 'atk-damage')).toBe(true);
    const afterBuy = player.money;
    expect(sellAbility(match, player.id, 'atk-damage')).toBe(true);
    expect(player.abilities).toHaveLength(0);
    expect(player.money).toBe(afterBuy + 300);
    expect(sellAbility(match, player.id, 'atk-damage')).toBe(false);
  });

  it('caps abilities at three', () => {
    const match = createPvpMatch();
    const player = playerOf(match);
    player.money = 10000;
    expect(buyAbility(match, player.id, 'atk-damage')).toBe(true);
    expect(buyAbility(match, player.id, 'atk-entry')).toBe(true);
    expect(buyAbility(match, player.id, 'atk-chaos')).toBe(true);
    expect(buyAbility(match, player.id, 'atk-damage')).toBe(false);
    expect(player.abilities).toHaveLength(3);
  });

  it('grants money when attackers win a round', () => {
    const match = createPvpMatch();
    const player = playerOf(match);
    const before = player.money;
    plantBomb(match, player.id, 'A');
    const steps = Math.round((55) / SIM_STEP);
    for (let i = 0; i < steps; i += 1) stepPvpMatch(match, idle, SIM_STEP);
    expect(player.money).toBeGreaterThan(before);
  });
});
