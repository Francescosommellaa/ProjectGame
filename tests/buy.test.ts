import { describe, expect, it } from 'vitest';
import { SIM_STEP } from '../src/core/config';
import { ABILITIES, ECONOMY, SHIELDS, WEAPONS, weaponById } from '../src/sim/weapons';
import {
  buyAbility,
  buyShield,
  buyWeapon,
  createPvpMatch,
  plantBomb,
  playerOf,
  sellAbility,
  sellShield,
  sellWeapon,
  startDefuse,
  stepPvpMatch,
  type PvpMatch,
} from '../src/sim/pvp';
import { queuePlayerAttack } from '../src/sim/skirmish';
import { EMBERHOLD } from '../src/sim/map';

const idle = { x: 0, z: 0, sprint: false };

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

describe('buy phase', () => {
  it('starts with a 10 second preparation window', () => {
    const match = createPvpMatch();
    expect(match.buyRemaining).toBe(ECONOMY.buyPhaseSeconds);
    expect(match.phase).toBe('preparation');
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

  it('rejects purchases once the buy phase has closed, or after the round ended', () => {
    const match = createPvpMatch();
    const player = playerOf(match);
    openCombat(match);
    expect(buyWeapon(match, player.id, 'sidearm-1')).toBe(false);

    // Ending the round must not reopen the shop through a leftover clock.
    for (const combatant of match.skirmish.combatants) {
      if (combatant.faction === 'enemy') continue;
      combatant.actor.hp = 0;
    }
    stepPvpMatch(match, idle, SIM_STEP);
    expect(match.phase).toBe('roundEnd');
    expect(buyWeapon(match, player.id, 'sidearm-1')).toBe(false);
    expect(match.buyRemaining).toBe(0);
  });

  it('applies a shield to hit points and refuses a second shield on top', () => {
    const match = createPvpMatch();
    const player = playerOf(match);
    player.money = 5000;
    expect(buyShield(match, player.id, 'light')).toBe(true);
    expect(player.shieldId).toBe('light');
    // A shield is a small buffer under the new lethality, not a second health bar.
    expect(player.actor.maxHp).toBe(100 + SHIELDS.find((shield) => shield.id === 'light')!.hp);
    const afterLight = player.money;

    // A second shield would charge twice for overlapping hit points.
    expect(buyShield(match, player.id, 'heavy')).toBe(false);
    expect(player.shieldId).toBe('light');
    expect(player.actor.maxHp).toBe(100 + SHIELDS.find((shield) => shield.id === 'light')!.hp);
    expect(player.money).toBe(afterLight);
    expect(buyShield(match, player.id, 'none')).toBe(false);
  });

  it('refuses side-restricted abilities for the wrong team', () => {
    const match = createPvpMatch();
    const player = playerOf(match);
    player.money = 10000;
    expect(buyAbility(match, player.id, 'def-smoke')).toBe(false);
    expect(player.abilities).toHaveLength(0);
  });

  it('never sells an ability the simulation does not run', () => {
    const match = createPvpMatch();
    const player = playerOf(match);
    player.money = 10000;
    for (const ability of ABILITIES) {
      expect(ability.implemented, ability.id).toBe(false);
      expect(buyAbility(match, player.id, ability.id), ability.id).toBe(false);
    }
    expect(player.abilities).toHaveLength(0);
    expect(player.money).toBe(10000);
  });

  it('sells a purchased weapon, refunds it and reloads the sidearm', () => {
    const match = createPvpMatch();
    const player = playerOf(match);
    player.money = 5000;
    expect(buyWeapon(match, player.id, 'sidearm-1')).toBe(true);
    const afterBuy = player.money;
    expect(sellWeapon(match, player.id)).toBe(true);
    expect(player.weaponId).toBe('sidearm-0');
    expect(player.money).toBe(afterBuy + 300);
    expect(player.ammo).toBe(weaponById('sidearm-0').stats.ammo);
    expect(player.reloadTimer).toBe(0);
    expect(sellWeapon(match, player.id)).toBe(false);
  });

  it('sells a purchased shield and restores base health', () => {
    const match = createPvpMatch();
    const player = playerOf(match);
    player.money = 5000;
    expect(buyShield(match, player.id, 'light')).toBe(true);
    const afterBuy = player.money;
    player.actor.hp = 120;
    expect(sellShield(match, player.id)).toBe(true);
    expect(player.shieldId).toBe('none');
    expect(player.actor.maxHp).toBe(100);
    expect(player.actor.hp).toBe(100);
    expect(player.money).toBe(afterBuy + 400);
  });

  it('hands a new weapon its own magazine and cancels a stale reload', () => {
    const match = createPvpMatch();
    const player = playerOf(match);
    player.money = 5000;
    player.ammo = 0;
    player.reloadTimer = 0.9;
    player.attack.phase = 'recovery';
    player.attack.time = 0.1;
    player.attack.cooldown = 0.2;

    const rifle = WEAPONS.find((weapon) => weapon.id === 'mid-1');
    expect(rifle).toBeTruthy();
    if (!rifle) return;
    expect(buyWeapon(match, player.id, rifle.id)).toBe(true);
    expect(player.ammo).toBe(rifle.stats.ammo);
    expect(player.reloadTimer).toBe(0);
    expect(player.attack.phase).toBe('idle');
    expect(player.attack.cooldown).toBe(0);
  });

  it('awards the kill credits once, to the body that landed the downing hit', () => {
    const match = createPvpMatch();
    openCombat(match);
    const player = playerOf(match);
    const site = siteCentre('A');
    player.actor.pos.x = site.x;
    player.actor.pos.z = site.z;

    const target = match.skirmish.combatants.find((c) => c.faction === 'enemy');
    expect(target).toBeTruthy();
    if (!target) return;
    target.actor.pos.x = site.x;
    target.actor.pos.z = site.z + 2;
    target.actor.hp = 1;
    // A channel owns the body: the target stands still, so the shot is aimed at
    // a fixed point instead of chasing a strafing bot.
    target.holding = true;
    const before = player.money;

    queuePlayerAttack(match.skirmish, 0);
    for (let step = 0; step < 30; step += 1) stepPvpMatch(match, idle, SIM_STEP);
    expect(match.dead.has(target.id)).toBe(true);
    expect(player.money).toBe(before + ECONOMY.kill);

    for (let step = 0; step < 10; step += 1) stepPvpMatch(match, idle, SIM_STEP);
    expect(player.money).toBe(before + ECONOMY.kill);
  });

  it('grants the round win bonus when the attackers detonate the bomb', () => {
    const match = createPvpMatch();
    openCombat(match);
    const player = playerOf(match);
    const site = siteCentre('A');
    player.actor.pos.x = site.x;
    player.actor.pos.z = site.z;
    expect(plantBomb(match, player.id, 'A')).toBe(true);

    const beforeWin = player.money;
    match.bomb.fuseRemaining = 0.1;
    for (let step = 0; step < 20; step += 1) stepPvpMatch(match, idle, SIM_STEP);
    expect(match.roundWinner).toBe('alpha');
    expect(player.money).toBe(beforeWin + ECONOMY.winRound);
  });

  it('pays the defuser only the round win: no separate defuse bounty', () => {
    const match = createPvpMatch();
    openCombat(match);
    const player = playerOf(match);
    const site = siteCentre('A');
    player.actor.pos.x = site.x;
    player.actor.pos.z = site.z;
    plantBomb(match, player.id, 'A');

    const defender = match.skirmish.combatants.find((c) => c.faction === 'enemy');
    expect(defender).toBeTruthy();
    if (!defender || !match.bomb.pos) return;
    defender.actor.pos.x = match.bomb.pos.x + 0.6;
    defender.actor.pos.z = match.bomb.pos.z;
    // No living attacker may stand in the defuse zone: contest resets the channel.
    for (const combatant of match.skirmish.combatants) {
      if (combatant.team !== 'alpha') continue;
      combatant.actor.pos.x = 0;
      combatant.actor.pos.z = 16;
    }
    const before = defender.money;
    expect(startDefuse(match, defender.id)).toBe(true);
    const steps = Math.ceil((match.bomb.defuseDuration + 0.2) / SIM_STEP);
    for (let step = 0; step < steps; step += 1) stepPvpMatch(match, idle, SIM_STEP);
    expect(match.bomb.status).toBe('defused');
    expect(ECONOMY.defuse).toBe(0);
    expect(defender.money).toBe(before + ECONOMY.winRound);
  });

  it('keeps the shield and weapon rosters priced and unique', () => {
    expect(new Set(WEAPONS.map((weapon) => weapon.id)).size).toBe(WEAPONS.length);
    expect(new Set(SHIELDS.map((shield) => shield.id)).size).toBe(SHIELDS.length);
    expect(SHIELDS.some((shield) => shield.id === 'none')).toBe(true);
  });
});
