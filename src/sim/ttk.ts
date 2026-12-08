/**
 * Time to kill, measured the same way the combat step resolves it.
 *
 * Two clocks are reported, because they answer two different questions:
 *  - `fromFirstShot`: first damaging shot to the downing shot. This is the
 *    number a player feels in a trade.
 *  - `fromInput`: the offensive input to the downing shot, including the
 *    weapon's windup. This is the number a duel is actually lost to.
 *
 * Pure functions over the published weapon data: the armory, the tests and the
 * balance report all read the same numbers the simulation runs.
 */

import type { WeaponClass, WeaponDef, WeaponStats } from './weapons';
import { WEAPONS, damageAtRange, fireCycleSeconds, weaponById } from './weapons';

export interface TtkTarget {
  /** Hits needed at the weapon's optimal range, inclusive. */
  shots: readonly [number, number];
  /** Seconds from the first damaging shot, inclusive. */
  fromFirstShot: readonly [number, number];
}

/** Initial balance targets (docs/BALANCING.md), no shield, optimal range. */
export const TTK_TARGETS: Readonly<Record<WeaponClass, TtkTarget>> = Object.freeze({
  pistol: { shots: [3, 4], fromFirstShot: [0.7, 1.3] },
  smg: { shots: [4, 5], fromFirstShot: [0.5, 0.9] },
  shotgun: { shots: [1, 2], fromFirstShot: [0, 0.9] },
  rifle: { shots: [2, 3], fromFirstShot: [0.4, 0.9] },
  marksman: { shots: [2, 2], fromFirstShot: [0.6, 1.0] },
  sniper: { shots: [1, 2], fromFirstShot: [0, 1.2] },
});

export interface TtkResult {
  id: string;
  name: string;
  weaponClass: WeaponClass;
  /** Damage of one optimal shot: all pellets of a shotgun included. */
  shotDamage: number;
  shots: number;
  /** Seconds from the first shot to the downing shot. */
  fromFirstShot: number;
  /** Seconds from the offensive input to the downing shot, windup included. */
  fromInput: number;
  /** Sustained damage per second while holding fire and hitting. */
  dps: number;
}

/**
 * Hits needed to drop `targetHp`, at the weapon's optimal damage.
 * A target already below one shot still needs one shot.
 */
export function shotsToKill(stats: WeaponStats, targetHp: number): number {
  const perShot = Math.max(1, damageAtRange(stats, 0));
  return Math.max(1, Math.ceil(Math.max(1, targetHp) / perShot));
}

export interface TtkTiming {
  shots: number;
  fromFirstShot: number;
  fromInput: number;
}

export function timeToKill(stats: WeaponStats, targetHp: number): TtkTiming {
  const shots = shotsToKill(stats, targetHp);
  const cycle = fireCycleSeconds(stats);
  return {
    shots,
    fromFirstShot: (shots - 1) * cycle,
    fromInput: stats.windup + (shots - 1) * cycle,
  };
}

export function ttkFor(weapon: WeaponDef, targetHp = 100): TtkResult {
  const timing = timeToKill(weapon.stats, targetHp);
  const cycle = fireCycleSeconds(weapon.stats);
  const shotDamage = damageAtRange(weapon.stats, 0);
  return {
    id: weapon.id,
    name: weapon.name,
    weaponClass: weapon.weaponClass,
    shotDamage,
    shots: timing.shots,
    fromFirstShot: timing.fromFirstShot,
    fromInput: timing.fromInput,
    dps: shotDamage / Math.max(1e-4, cycle),
  };
}

/** TTK of the whole roster at one target health value. */
export function ttkTable(targetHp = 100): TtkResult[] {
  return WEAPONS.map((weapon) => ttkFor(weapon, targetHp));
}

/** Convenience for reports: the roster entry for an id, already measured. */
export function ttkById(id: string, targetHp = 100): TtkResult {
  return ttkFor(weaponById(id), targetHp);
}
