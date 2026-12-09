import { describe, expect, it } from 'vitest';
import { weaponById, ECONOMY } from '../src/sim/weapons';
import {
  beginCompetitiveMatch,
  beginWarmup,
  createPvpMatch,
  isMatchOver,
  playerOf,
  stepPvpMatch,
} from '../src/sim/pvp';

const idle = { x: 0, z: 0, sprint: false, step: false, throttle: 0 };

describe('warm-up isolation', () => {
  it('opens the map without competitive gates and starts everything at zero', () => {
    const match = createPvpMatch();
    beginWarmup(match);
    expect(match.warmup).toBe(true);
    expect(match.phase).toBe('preparation');
    expect(match.barriersActive).toBe(false);
    expect(match.scores).toEqual({ alpha: 0, bravo: 0 });
    expect(match.stats.player).toEqual({ kills: 0, deaths: 0, assists: 0 });
    expect(match.bomb.status).toBe('idle');
  });

  it('keeps ammo and credits out of the warm-up ledger', () => {
    const match = createPvpMatch();
    beginWarmup(match);
    const player = playerOf(match);
    player.money = 1;
    player.ammo = 0;
    stepPvpMatch(match, idle, 1 / 60);
    expect(player.ammo).toBe(weaponById(player.weaponId).stats.ammo);
    expect(player.money).toBe(ECONOMY.startMoney);
    expect(match.stats.player).toEqual({ kills: 0, deaths: 0, assists: 0 });
    expect(match.scores).toEqual({ alpha: 0, bravo: 0 });
    expect(match.phase).not.toBe('matchEnd');
    expect(isMatchOver(match)).toBe(false);
  });

  it('starts the competitive match from a full reset, not from warm-up state', () => {
    const match = createPvpMatch();
    beginWarmup(match);
    const player = playerOf(match);
    player.actor.hp = 1;
    player.actor.stamina = 1;
    player.money = 9_999;
    player.ammo = 0;
    match.scores.alpha = 4;
    match.stats.player.kills = 9;
    stepPvpMatch(match, idle, 1 / 60);

    beginCompetitiveMatch(match);
    expect(match.warmup).toBe(false);
    expect(match.phase).toBe('preparation');
    expect(match.barriersActive).toBe(true);
    expect(match.scores).toEqual({ alpha: 0, bravo: 0 });
    expect(match.stats.player).toEqual({ kills: 0, deaths: 0, assists: 0 });
    expect(player.actor.hp).toBe(player.actor.maxHp);
    expect(player.money).toBe(ECONOMY.startMoney);
    expect(player.ammo).toBe(weaponById(player.weaponId).stats.ammo);
  });
});
