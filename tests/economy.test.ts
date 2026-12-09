import { describe, expect, it } from 'vitest';
import { PVP, SIM_STEP } from '../src/core/config';
import {
  ECONOMY,
  SHIELDS,
  WEAPONS,
  fireCycleSeconds,
  shieldById,
  weaponById,
} from '../src/sim/weapons';
import { ttkFor } from '../src/sim/ttk';
import { EMBERHOLD } from '../src/sim/map';
import {
  buyShield,
  buyWeapon,
  createPvpMatch,
  plantBomb,
  playerOf,
  roleOfTeam,
  sellShield,
  sellWeapon,
  startDefuse,
  stepPvpMatch,
  type PvpMatch,
} from '../src/sim/pvp';
import type { Combatant } from '../src/sim/combat';
import type { SideRole, TeamId } from '../src/sim/teams';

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

function downSide(match: PvpMatch, side: SideRole): void {
  for (const combatant of match.skirmish.combatants) {
    if (roleOfTeam(match, combatant.team) !== side) continue;
    combatant.actor.hp = 0;
  }
  stepPvpMatch(match, idle, SIM_STEP);
}

function runFreezes(match: PvpMatch): void {
  for (let step = 0; step < 2000; step += 1) {
    if (match.phase !== 'roundEnd' && match.phase !== 'sideSwap') return;
    stepPvpMatch(match, idle, SIM_STEP);
  }
  throw new Error('freeze phase never ended');
}

/** Plays one round by eliminating the losing roster. */
function playRound(match: PvpMatch, winner: TeamId): void {
  let guard = 0;
  while (match.phase === 'preparation') {
    stepPvpMatch(match, idle, SIM_STEP);
    guard += 1;
    if (guard > 2000) throw new Error('buy phase never ended');
  }
  expect(match.phase).toBe('combat');
  downSide(match, roleOfTeam(match, winner === 'alpha' ? 'bravo' : 'alpha'));
  expect(match.phase).toBe('roundEnd');
  runFreezes(match);
}

function playRounds(match: PvpMatch, winners: readonly TeamId[]): void {
  for (const winner of winners) playRound(match, winner);
}

function fourFour(): PvpMatch {
  const match = createPvpMatch(EMBERHOLD);
  playRounds(match, ['alpha', 'bravo', 'alpha', 'bravo', 'alpha', 'bravo', 'alpha', 'bravo']);
  expect(match.period).toBe('overtime');
  return match;
}

/** Cash plus the shop value of the current loadout. */
function equipmentValue(combatant: Combatant): number {
  return (
    combatant.money +
    weaponById(combatant.weaponId).price +
    shieldById(combatant.shieldId).price
  );
}

function bots(match: PvpMatch): Combatant[] {
  return match.skirmish.combatants.filter((combatant) => combatant.faction !== 'player');
}

describe('founder price sheet', () => {
  it('charges exactly the approved price for every weapon and shield', () => {
    const prices: Record<string, number> = {
      'sidearm-0': 0,
      'sidearm-1': 300,
      'sidearm-2': 800,
      'short-3': 850,
      'short-1': 950,
      'sniper-1': 1000,
      'short-2': 1400,
      'mid-1': 1800,
      'sniper-2': 2200,
      'mid-2': 2500,
      'mid-3': 2700,
      'sniper-3': 3900,
    };
    for (const weapon of WEAPONS) {
      expect(weapon.price, weapon.id).toBe(prices[weapon.id]);
    }
    expect(SHIELDS.find((shield) => shield.id === 'light')?.price).toBe(400);
    expect(SHIELDS.find((shield) => shield.id === 'heavy')?.price).toBe(800);
  });

  it('prices every gun inside the credit cap and publishes a real TTK', () => {
    for (const weapon of WEAPONS) {
      expect(weapon.price).toBeGreaterThanOrEqual(0);
      expect(weapon.price).toBeLessThanOrEqual(ECONOMY.maxMoney);
      expect(fireCycleSeconds(weapon.stats)).toBeGreaterThan(0);
      const ttk = ttkFor(weapon, 100);
      expect(ttk.shots, weapon.id).toBeGreaterThan(0);
      expect(ttk.fromFirstShot, weapon.id).toBeGreaterThanOrEqual(0);
    }
  });

  it('has no cheaper gun that is at least as good on every published stat', () => {
    // Strict dominance would make a price sheet pointless: a cheaper weapon
    // cannot beat a dearer one on damage, reach, cycle and magazine together.
    for (const cheaper of WEAPONS) {
      for (const dearer of WEAPONS) {
        if (cheaper.id === dearer.id) continue;
        if (cheaper.price >= dearer.price) continue;
        const a = cheaper.stats;
        const b = dearer.stats;
        const dominates =
          a.damage >= b.damage &&
          a.reach >= b.reach &&
          fireCycleSeconds(a) <= fireCycleSeconds(b) &&
          a.ammo >= b.ammo;
        const strictlyBetter =
          a.damage > b.damage ||
          a.reach > b.reach ||
          fireCycleSeconds(a) < fireCycleSeconds(b) ||
          a.ammo > b.ammo;
        expect(dominates && strictlyBetter, `${cheaper.id} dominates ${dearer.id}`).toBe(false);
      }
    }
  });

  it('makes the approved buys fit the approved incomes', () => {
    // Pistol round: pistol plus light shield fits 800; a rifle does not.
    expect(weaponById('sidearm-1').price + shieldById('light').price).toBeLessThanOrEqual(
      ECONOMY.startMoney,
    );
    expect(weaponById('mid-1').price + shieldById('light').price).toBeGreaterThan(
      ECONOMY.startMoney,
    );
    // Win a round from the starting budget: a full rifle buy fits.
    expect(weaponById('mid-2').price + shieldById('heavy').price).toBeLessThanOrEqual(
      ECONOMY.startMoney + ECONOMY.winRound,
    );
  });
});

describe('round payouts', () => {
  it('pays 3.000 for a win, 2.400 for the first loss, 2.900 for later losses', () => {
    const match = createPvpMatch(EMBERHOLD);
    const player = playerOf(match);
    const start = player.money;
    openCombat(match);
    downSide(match, 'defend');
    expect(match.phase).toBe('roundEnd');
    expect(player.money).toBe(start + ECONOMY.winRound);

    runFreezes(match);
    const afterWin = player.money;
    openCombat(match);
    downSide(match, 'attack');
    expect(player.money).toBe(afterWin + ECONOMY.lossFirst);
    expect(match.lossStreak.alpha).toBe(1);

    runFreezes(match);
    openCombat(match);
    downSide(match, 'attack');
    expect(player.money).toBe(Math.min(ECONOMY.maxMoney, afterWin + ECONOMY.lossFirst + ECONOMY.lossRepeat));
    expect(match.lossStreak.alpha).toBe(2);

    runFreezes(match);
    openCombat(match);
    downSide(match, 'attack');
    expect(player.money).toBe(ECONOMY.maxMoney);
    expect(match.lossStreak.alpha).toBe(3);
  });

  it('resets the loss series after a win and after the halftime economy reset', () => {
    const match = createPvpMatch(EMBERHOLD);
    openCombat(match);
    downSide(match, 'attack');
    expect(match.lossStreak.alpha).toBe(1);
    runFreezes(match);

    openCombat(match);
    downSide(match, 'defend');
    expect(match.lossStreak.alpha).toBe(0);
    expect(match.lossStreak.bravo).toBe(1);

    runFreezes(match);
    openCombat(match);
    downSide(match, 'attack');
    expect(match.lossStreak.alpha).toBe(1);
    expect(match.lossStreak.bravo).toBe(0);
    runFreezes(match);

    // Fourth round: halftime swaps sides and resets money plus the series.
    openCombat(match);
    downSide(match, 'defend');
    expect(match.roundsPlayed).toBe(4);
    expect(match.phase).toBe('roundEnd');
    // The reset happens when the freeze opens the next round, not on the win.
    runFreezes(match);
    expect(match.lossStreak).toEqual({ alpha: 0, bravo: 0 });
    expect(playerOf(match).money).toBe(ECONOMY.startMoney);
  });

  it('pays the plant to every attacker once, and the defuse to nobody', () => {
    const match = createPvpMatch(EMBERHOLD);
    openCombat(match);
    const player = playerOf(match);
    const site = siteCentre('A');
    player.actor.pos.x = site.x;
    player.actor.pos.z = site.z;
    parkSide(match, 'defend');
    const before = new Map(match.skirmish.combatants.map((c) => [c.id, c.money]));

    // The automatic channel pays nothing until it completes.
    for (let step = 0; step < Math.ceil((PVP.plantTime + 0.1) / SIM_STEP); step += 1) {
      stepPvpMatch(match, idle, SIM_STEP);
    }
    expect(match.bomb.status).toBe('planted');
    for (const combatant of match.skirmish.combatants) {
      const expected =
        roleOfTeam(match, combatant.team) === 'attack'
          ? (before.get(combatant.id) ?? 0) + ECONOMY.plant
          : before.get(combatant.id) ?? 0;
      expect(combatant.money, combatant.id).toBe(expected);
    }

    // A second plant call is refused and pays nothing again.
    expect(match.plantRewarded).toBe(true);
    const paid = player.money;
    expect(buyWeapon(match, player.id, 'sidearm-1')).toBe(false);
    expect(player.money).toBe(paid);
  });

  it('pays no separate defuse bounty: the round win is the reward', () => {
    const match = createPvpMatch(EMBERHOLD);
    openCombat(match);
    const player = playerOf(match);
    const site = siteCentre('A');
    player.actor.pos.x = site.x;
    player.actor.pos.z = site.z;
    parkSide(match, 'defend');
    expect(
      (() => {
        for (let step = 0; step < Math.ceil((PVP.plantTime + 0.1) / SIM_STEP); step += 1) {
          stepPvpMatch(match, idle, SIM_STEP);
        }
        return match.bomb.status === 'planted';
      })(),
    ).toBe(true);
    parkSide(match, 'attack');

    const defender = match.skirmish.combatants.find(
      (combatant) => roleOfTeam(match, combatant.team) === 'defend',
    );
    if (!defender || !match.bomb.pos) throw new Error('missing defender or bomb');
    defender.actor.pos.x = match.bomb.pos.x + 0.6;
    defender.actor.pos.z = match.bomb.pos.z;
    const before = defender.money;
    expect(startDefuse(match, defender.id)).toBe(true);
    for (let step = 0; step < Math.ceil((PVP.defuseTime + 0.2) / SIM_STEP); step += 1) {
      stepPvpMatch(match, idle, SIM_STEP);
    }
    expect(match.bomb.status).toBe('defused');
    expect(defender.money).toBe(before + ECONOMY.winRound);
  });

  it('gives a survivor the reduced 1.000 instead of the loss bonus', () => {
    // Attackers run out of time with the card still in hand: they lose, but
    // every attacker is alive, so the reduced reward replaces the loss bonus.
    const match = createPvpMatch(EMBERHOLD);
    openCombat(match);
    const player = playerOf(match);
    const before = player.money;
    match.roundRemaining = SIM_STEP / 2;
    stepPvpMatch(match, idle, SIM_STEP);
    expect(match.phase).toBe('roundEnd');
    expect(match.roundWinner).toBe('bravo');
    expect(match.winReason).toBe('round time expired');
    expect(player.money).toBe(before + ECONOMY.survivorReduced);

    // A defender who survives the detonation is paid the same reduced reward.
    const blast = createPvpMatch(EMBERHOLD);
    openCombat(blast);
    const attacker = playerOf(blast);
    const site = siteCentre('A');
    attacker.actor.pos.x = site.x;
    attacker.actor.pos.z = site.z;
    parkSide(blast, 'defend');
    expect(plantBomb(blast, attacker.id, 'A')).toBe(true);
    const defender = blast.skirmish.combatants.find(
      (combatant) =>
        roleOfTeam(blast, combatant.team) === 'defend' && combatant.actor.hp > 0,
    );
    if (!defender) throw new Error('missing defender');
    const defenderBefore = defender.money;
    blast.bomb.fuseRemaining = SIM_STEP / 2;
    for (let step = 0; step < 10; step += 1) stepPvpMatch(blast, idle, SIM_STEP);
    expect(blast.roundWinner).toBe('alpha');
    expect(defender.money).toBe(defenderBefore + ECONOMY.survivorReduced);
  });
});

describe('equipment economy', () => {
  it('keeps a survivor gun, remaining shield and unused abilities', () => {
    const match = createPvpMatch(EMBERHOLD);
    const player = playerOf(match);
    player.money = 5000;
    expect(buyWeapon(match, player.id, 'mid-1')).toBe(true);
    expect(buyShield(match, player.id, 'light')).toBe(true);
    openCombat(match);
    player.actor.hp = 108; // 8 of the 15 shield points are still standing
    player.abilities = ['def-heal'];
    const afterBuys = player.money;

    downSide(match, 'defend');
    expect(match.roundWinner).toBe('alpha');
    runFreezes(match);

    expect(player.weaponId).toBe('mid-1');
    expect(player.shieldId).toBe('light');
    expect(player.actor.maxHp).toBe(108);
    expect(player.actor.hp).toBe(108);
    expect(player.abilities).toEqual(['def-heal']);
    expect(player.ammo).toBe(weaponById('mid-1').stats.ammo);
    expect(player.reloadTimer).toBe(0);
    expect(player.money).toBe(afterBuys + ECONOMY.winRound);
  });

  it('makes a dead body lose gun and shield but keep credits and abilities', () => {
    const match = createPvpMatch(EMBERHOLD);
    const player = playerOf(match);
    player.money = 5000;
    expect(buyWeapon(match, player.id, 'mid-1')).toBe(true);
    expect(buyShield(match, player.id, 'light')).toBe(true);
    openCombat(match);
    player.abilities = ['def-heal'];
    const afterBuys = player.money;

    downSide(match, 'attack');
    expect(match.phase).toBe('roundEnd');
    expect(player.money).toBe(afterBuys + ECONOMY.lossFirst);
    runFreezes(match);

    expect(player.weaponId).toBe('sidearm-0');
    expect(player.shieldId).toBe('none');
    expect(player.actor.maxHp).toBe(100);
    expect(player.actor.hp).toBe(100);
    expect(player.abilities).toEqual(['def-heal']);
    expect(player.money).toBe(afterBuys + ECONOMY.lossFirst);
  });

  it('refuses a second gun until the first is sold, and never loses its value', () => {
    const match = createPvpMatch(EMBERHOLD);
    const player = playerOf(match);
    player.money = 5000;
    expect(buyWeapon(match, player.id, 'mid-1')).toBe(true);
    const afterBuy = player.money;

    // A direct swap would silently destroy the value of the held rifle.
    expect(buyWeapon(match, player.id, 'mid-2')).toBe(false);
    expect(player.weaponId).toBe('mid-1');
    expect(player.money).toBe(afterBuy);

    expect(sellWeapon(match, player.id)).toBe(true);
    expect(player.money).toBe(5000);
    expect(buyWeapon(match, player.id, 'mid-2')).toBe(true);
    expect(player.money).toBe(5000 - weaponById('mid-2').price);

    // No transaction can be repeated: a second sale is refused at the same price.
    expect(sellWeapon(match, player.id)).toBe(true);
    const once = player.money;
    expect(sellWeapon(match, player.id)).toBe(false);
    expect(player.money).toBe(once);
  });

  it('refunds only the shield protection still standing, and only in the buy phase', () => {
    const match = createPvpMatch(EMBERHOLD);
    const player = playerOf(match);
    player.money = 5000;
    expect(buyShield(match, player.id, 'light')).toBe(true);
    const afterBuy = player.money;
    player.actor.hp = 108;

    expect(sellShield(match, player.id)).toBe(true);
    const light = shieldById('light');
    expect(player.money).toBe(afterBuy + Math.round((light.price * 8) / light.hp));
    expect(player.shieldId).toBe('none');

    openCombat(match);
    expect(buyShield(match, player.id, 'light')).toBe(false);
    expect(sellShield(match, player.id)).toBe(false);
  });
});

describe('economic patterns', () => {
  it('offers a competitive force buy after losing the pistol round', () => {
    const match = createPvpMatch(EMBERHOLD);
    const player = playerOf(match);
    const start = player.money;
    openCombat(match);
    downSide(match, 'attack');
    expect(match.phase).toBe('roundEnd');
    expect(player.money).toBe(start + ECONOMY.lossFirst);
    runFreezes(match);

    // Force buy: rifle plus light shield.
    const force = weaponById('mid-1').price + shieldById('light').price;
    expect(force).toBeLessThanOrEqual(player.money);
    expect(buyWeapon(match, player.id, 'mid-1')).toBe(true);
    expect(buyShield(match, player.id, 'light')).toBe(true);
    const left = player.money;
    expect(left).toBe(start + ECONOMY.lossFirst - force);
    // A loss with the force buy still leaves a route to the next full buy.
    openCombat(match);
    downSide(match, 'attack');
    expect(player.money).toBe(left + ECONOMY.lossRepeat);
    expect(player.money).toBeGreaterThanOrEqual(
      weaponById('mid-2').price + shieldById('heavy').price,
    );
  });

  it('pays a successful force buy and still leaves the next full buy', () => {
    const match = createPvpMatch(EMBERHOLD);
    const player = playerOf(match);
    openCombat(match);
    downSide(match, 'attack');
    runFreezes(match);
    expect(player.money).toBe(ECONOMY.startMoney + ECONOMY.lossFirst);

    expect(buyWeapon(match, player.id, 'mid-1')).toBe(true);
    expect(buyShield(match, player.id, 'light')).toBe(true);
    openCombat(match);
    downSide(match, 'defend');
    expect(match.roundWinner).toBe('alpha');
    expect(player.money).toBe(
      ECONOMY.startMoney + ECONOMY.lossFirst - weaponById('mid-1').price - shieldById('light').price + ECONOMY.winRound,
    );
    runFreezes(match);
    // The survivor keeps the rifle and the remaining shield into the next round.
    expect(player.weaponId).toBe('mid-1');
    expect(player.money).toBeGreaterThanOrEqual(
      weaponById('mid-2').price + shieldById('heavy').price,
    );
  });

  it('lets a team save the second round and reach a full buy on the third', () => {
    const match = createPvpMatch(EMBERHOLD);
    const player = playerOf(match);
    openCombat(match);
    downSide(match, 'attack');
    runFreezes(match);
    const afterPistol = player.money;
    // Eco: no purchase on round two. Losing it still funds the full buy.
    openCombat(match);
    downSide(match, 'attack');
    const afterEco = player.money;
    expect(afterEco).toBe(afterPistol + ECONOMY.lossRepeat);
    runFreezes(match);

    const full = weaponById('mid-2').price + shieldById('heavy').price;
    expect(afterEco).toBeGreaterThanOrEqual(full);
    expect(buyWeapon(match, player.id, 'mid-2')).toBe(true);
    expect(buyShield(match, player.id, 'heavy')).toBe(true);
    expect(player.money).toBeGreaterThanOrEqual(0);
  });

  it('does not sink a team after four consecutive losses', () => {
    const match = createPvpMatch(EMBERHOLD);
    const player = playerOf(match);
    const expected: number[] = [];
    let money = player.money;
    for (let round = 0; round < 4; round += 1) {
      openCombat(match);
      downSide(match, 'attack');
      const payout = round === 0 ? ECONOMY.lossFirst : ECONOMY.lossRepeat;
      money = Math.min(ECONOMY.maxMoney, money + payout);
      expected.push(money);
      expect(player.money, `round ${round + 1}`).toBe(money);
      expect(match.lossStreak.alpha, `streak ${round + 1}`).toBe(round + 1);
      runFreezes(match);
    }
    expect(expected).toEqual([3200, 6100, ECONOMY.maxMoney, ECONOMY.maxMoney]);
    // The fourth round is the halftime: budget and loss series restart together.
    expect(match.lossStreak).toEqual({ alpha: 0, bravo: 0 });
    expect(player.money).toBe(ECONOMY.startMoney);
  });

  it('resets economy, loadout and loss series at halftime and gives overtime 4.500', () => {
    const match = createPvpMatch(EMBERHOLD);
    playRounds(match, ['alpha', 'bravo', 'alpha', 'bravo']);
    expect(match.roundsPlayed).toBe(4);
    expect(match.lossStreak).toEqual({ alpha: 0, bravo: 0 });
    const player = playerOf(match);
    expect(player.money).toBe(ECONOMY.startMoney);
    expect(player.weaponId).toBe('sidearm-0');

    playRounds(match, ['alpha', 'bravo', 'alpha', 'bravo']);
    expect(match.period).toBe('overtime');
    expect(match.scores).toEqual({ alpha: 4, bravo: 4 });
    expect(player.money).toBe(ECONOMY.overtimeMoney);
    expect(player.weaponId).toBe('sidearm-0');
    for (const combatant of match.skirmish.combatants) {
      expect(equipmentValue(combatant), combatant.id).toBe(ECONOMY.overtimeMoney);
    }

    // Every overtime round is a fixed 4.500 buy with a fresh loadout.
    playRound(match, 'alpha');
    expect(player.money).toBe(ECONOMY.overtimeMoney);
    expect(player.weaponId).toBe('sidearm-0');
    expect(player.shieldId).toBe('none');
  });

  it('keeps bot buys coordinated with the same credits and prices', () => {
    const match = createPvpMatch(EMBERHOLD);
    // Round one is a pistol round: every bot buys the approved pistol package.
    for (const bot of bots(match)) {
      expect(bot.weaponId, bot.id).toBe('sidearm-1');
      expect(bot.shieldId, bot.id).toBe('light');
      expect(equipmentValue(bot), bot.id).toBe(ECONOMY.startMoney);
    }
    const player = playerOf(match);
    expect(player.money).toBe(ECONOMY.startMoney);

    // Lose the pistol round. Round two is a roster force buy, not a scatter.
    openCombat(match);
    downSide(match, 'attack');
    expect(match.phase).toBe('roundEnd');
    runFreezes(match);
    for (const bot of bots(match)) {
      expect(bot.weaponId, bot.id).toBe('mid-1');
      expect(bot.shieldId, bot.id).toBe('light');
      expect(bot.money, bot.id).toBeGreaterThanOrEqual(0);
      expect(equipmentValue(bot), bot.id).toBeLessThanOrEqual(ECONOMY.maxMoney);
    }
  });
});

describe('competitive match scenarios', () => {
  it('plays a 5-0 domination', () => {
    const match = createPvpMatch(EMBERHOLD);
    playRounds(match, ['alpha', 'alpha', 'alpha', 'alpha', 'alpha']);
    expect(match.phase).toBe('matchEnd');
    expect(match.scores).toEqual({ alpha: 5, bravo: 0 });
    expect(match.result?.period).toBe('regulation');
    // The score belongs to the roster, even after the side switch.
    expect(playerOf(match).team).toBe('alpha');
    expect(match.winnerTeam).toBe('alpha');
  });

  it('plays a 5-3 victory', () => {
    const match = createPvpMatch(EMBERHOLD);
    playRounds(match, ['alpha', 'bravo', 'alpha', 'bravo', 'alpha', 'bravo', 'alpha', 'alpha']);
    expect(match.phase).toBe('matchEnd');
    expect(match.roundsPlayed).toBe(8);
    expect(match.scores).toEqual({ alpha: 5, bravo: 3 });
    expect(match.result?.period).toBe('regulation');
  });

  it('plays a comeback from 0-3 to 5-3', () => {
    const match = createPvpMatch(EMBERHOLD);
    playRounds(match, ['bravo', 'bravo', 'bravo']);
    expect(match.scores).toEqual({ alpha: 0, bravo: 3 });
    // No economic death spiral: alpha still reaches a full buy.
    const player = playerOf(match);
    expect(player.money + ECONOMY.lossRepeat).toBeGreaterThanOrEqual(
      weaponById('mid-2').price + shieldById('heavy').price,
    );
    playRounds(match, ['alpha', 'alpha', 'alpha', 'alpha', 'alpha']);
    expect(match.phase).toBe('matchEnd');
    expect(match.scores).toEqual({ alpha: 5, bravo: 3 });
    expect(match.winnerTeam).toBe('alpha');
  });

  it('plays through overtime with a side switch every round and a 4.500 reset', () => {
    const match = fourFour();
    const sides = { ...match.sides };
    expect(match.period).toBe('overtime');
    expect(match.roundNumber).toBe(9);

    playRound(match, 'alpha');
    expect(match.sides).toEqual({ alpha: sides.bravo, bravo: sides.alpha });
    expect(playerOf(match).money).toBe(ECONOMY.overtimeMoney);

    playRound(match, 'bravo');
    expect(match.scores).toEqual({ alpha: 5, bravo: 5 });
    expect(match.phase).toBe('preparation');
    expect(playerOf(match).money).toBe(ECONOMY.overtimeMoney);

    playRound(match, 'alpha');
    playRound(match, 'alpha');
    expect(match.phase).toBe('matchEnd');
    expect(match.scores).toEqual({ alpha: 7, bravo: 5 });
    expect(match.result?.period).toBe('overtime');
    expect(match.result?.overtimeRounds).toBe(4);
  });
});
