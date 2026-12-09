/**
 * Weapons, shields, abilities and economy for the competitive round.
 *
 * Pure data: no DOM, no rendering, no randomness. The same tables will be
 * consumed by the match server, so prices and stats are the single source of
 * truth for the buy phase.
 *
 * All weapons are firearms (ranged, hitscan): the combat model resolves a
 * shot as an instant ray along the shooter's facing, with a declared aim cone.
 *
 * Balance method (docs/BALANCING.md): the fire cycle is
 * `windup + active + recovery + cooldown`, so the published rate of fire is the
 * rate the simulation actually reaches. Lethality targets are per class and are
 * checked by tests/balance.test.ts against the real combat step, not by hand.
 */

import { ATTACK } from '../core/config';

export type WeaponSide = 'attack' | 'defense' | 'both';
export type WeaponCategory =
  | 'sidearm'
  | 'shortBlade'
  | 'midBlade'
  | 'sniper';

/**
 * Tactical class. The armory and the TTK table speak this language; categories
 * remain the roster grouping the buy cards and older tests use.
 */
export type WeaponClass = 'pistol' | 'smg' | 'shotgun' | 'rifle' | 'marksman' | 'sniper';

export type WeaponSilhouette = 'pistol' | 'smg' | 'rifle' | 'sniper';

export interface WeaponVisual {
  silhouette: WeaponSilhouette;
  accent: number;
  length: number;
}

export interface WeaponStats {
  windup: number;
  active: number;
  recovery: number;
  cooldown: number;
  reach: number;
  halfAngle: number;
  damage: number;
  /** Damage multiplier at max reach (0..1): 1 = flat, <1 = falloff. */
  damageFalloff: number;
  knockbackForce: number;
  knockbackTime: number;
  coverHeight: number;
  windupMobility: number;
  activeMobility: number;
  recoveryMobility: number;
  moveSpeedMult: number;
  ammo: number;
  reloadTime: number;
  pellets: number;
  spread: number;
}

export interface WeaponDef {
  id: string;
  name: string;
  category: WeaponCategory;
  weaponClass: WeaponClass;
  side: WeaponSide;
  price: number;
  stats: WeaponStats;
  visual: WeaponVisual;
  ranged: true;
}

export interface ShieldDef {
  id: string;
  name: string;
  hp: number;
  price: number;
}

export interface AbilityDef {
  id: string;
  name: string;
  side: WeaponSide;
  family: string;
  price: number;
  description: string;
  /**
   * True only when the ability has a simulation effect. The shop never sells an
   * ability that the simulation does not run: an unimplemented ability is shown
   * as planned content and cannot be bought (AGENTS.md: no fake systems).
   */
  implemented: boolean;
}

export const DEFAULT_WEAPON_ID = 'sidearm-0';

const S: WeaponStats = {
  windup: 0.14,
  active: 0.03,
  recovery: 0.10,
  cooldown: 0.07,
  reach: 6.0,
  halfAngle: 0.05,
  damage: 20,
  damageFalloff: 0.5,
  knockbackForce: 0.8,
  knockbackTime: 0.08,
  coverHeight: 1.2,
  windupMobility: 0.9,
  activeMobility: 0.85,
  recoveryMobility: 0.96,
  moveSpeedMult: 1.0,
  ammo: 8,
  reloadTime: 1.3,
  pellets: 1,
  spread: 0,
};

/**
 * Balance pass (TTK goal, no shields, optimal range):
 *   pistol   3-4 hits, 0.7-1.3 s from the first shot
 *   smg      4-5 hits, 0.5-0.9 s
 *   shotgun  1-2 hits, 0-0.9 s
 *   rifle    2-3 hits, 0.4-0.9 s
 *   marksman 2 hits,   0.6-1.0 s
 *   sniper   1-2 hits, 0-1.2 s
 * One-shot kills are reserved for the slow, narrow, expensive snipers (and the
 * point-blank shotgun), where precision and commitment pay for the payoff.
 */
export const WEAPONS: readonly WeaponDef[] = Object.freeze([
  // Pistols: compact, fast, short range. Three to four hits, quick cycle.
  { id: 'sidearm-0', name: 'Guardiana', category: 'sidearm', weaponClass: 'pistol', side: 'both', price: 0, ranged: true, stats: { ...S, damage: 26, damageFalloff: 0.55, reach: 8.0, halfAngle: 0.04, cooldown: 0.07, ammo: 12, reloadTime: 1.1, windup: 0.10, active: 0.03, recovery: 0.10, knockbackForce: 0.6, moveSpeedMult: 1.03 }, visual: { silhouette: 'pistol', accent: 0xffd24a, length: 0.55 } },
  { id: 'sidearm-1', name: 'Vipera', category: 'sidearm', weaponClass: 'pistol', side: 'both', price: 300, ranged: true, stats: { ...S, damage: 25, damageFalloff: 0.4, reach: 6.5, halfAngle: 0.07, cooldown: 0.06, ammo: 14, reloadTime: 1.0, windup: 0.09, active: 0.03, recovery: 0.08, knockbackForce: 0.4, moveSpeedMult: 1.06 }, visual: { silhouette: 'pistol', accent: 0x6fe3b4, length: 0.48 } },
  { id: 'sidearm-2', name: 'Mangusta', category: 'sidearm', weaponClass: 'pistol', side: 'both', price: 800, ranged: true, stats: { ...S, damage: 34, damageFalloff: 0.65, reach: 7.5, halfAngle: 0.045, cooldown: 0.07, ammo: 7, reloadTime: 1.5, windup: 0.20, active: 0.03, recovery: 0.10, knockbackForce: 0.9, moveSpeedMult: 0.95 }, visual: { silhouette: 'pistol', accent: 0xff6a58, length: 0.62 } },

  // SMG: high fire rate, close range, spread. Four to five hits.
  { id: 'short-1', name: 'Fiamma', category: 'shortBlade', weaponClass: 'smg', side: 'both', price: 950, ranged: true, stats: { ...S, damage: 20, damageFalloff: 0.3, reach: 6.0, halfAngle: 0.10, cooldown: 0.05, ammo: 30, reloadTime: 1.5, windup: 0.06, active: 0.03, recovery: 0.06, knockbackForce: 0.3, moveSpeedMult: 1.0, pellets: 1, spread: 0.05 }, visual: { silhouette: 'smg', accent: 0xffa040, length: 0.7 } },
  { id: 'short-2', name: 'Tempesta', category: 'shortBlade', weaponClass: 'smg', side: 'both', price: 1400, ranged: true, stats: { ...S, damage: 25, damageFalloff: 0.4, reach: 6.8, halfAngle: 0.075, cooldown: 0.04, ammo: 26, reloadTime: 1.6, windup: 0.05, active: 0.03, recovery: 0.06, knockbackForce: 0.35, moveSpeedMult: 0.97, pellets: 1, spread: 0.03 }, visual: { silhouette: 'smg', accent: 0xc084fc, length: 0.75 } },
  { id: 'short-3', name: 'Pompa', category: 'shortBlade', weaponClass: 'shotgun', side: 'both', price: 850, ranged: true, stats: { ...S, damage: 110, damageFalloff: 0.5, reach: 5.5, halfAngle: 0.16, cooldown: 0.40, ammo: 6, reloadTime: 2.2, windup: 0.16, active: 0.05, recovery: 0.24, knockbackForce: 1.2, moveSpeedMult: 0.92, pellets: 5, spread: 0.22 }, visual: { silhouette: 'smg', accent: 0xf472b6, length: 0.8 } },

  // Rifles: balanced, medium range. Two to three hits.
  { id: 'mid-1', name: 'Venti', category: 'midBlade', weaponClass: 'rifle', side: 'both', price: 1800, ranged: true, stats: { ...S, damage: 52, damageFalloff: 0.55, reach: 9.5, halfAngle: 0.04, cooldown: 0.08, ammo: 16, reloadTime: 1.7, windup: 0.14, active: 0.04, recovery: 0.16, knockbackForce: 0.5, moveSpeedMult: 0.94 }, visual: { silhouette: 'rifle', accent: 0x4ad9e8, length: 1.1 } },
  { id: 'mid-2', name: 'Lunare', category: 'midBlade', weaponClass: 'rifle', side: 'both', price: 2500, ranged: true, stats: { ...S, damage: 44, damageFalloff: 0.65, reach: 11.0, halfAngle: 0.03, cooldown: 0.09, ammo: 12, reloadTime: 1.9, windup: 0.15, active: 0.04, recovery: 0.16, knockbackForce: 0.7, moveSpeedMult: 0.91 }, visual: { silhouette: 'rifle', accent: 0x60a5fa, length: 1.25 } },
  // Marksman: two hits, slow, precise. The high-damage rifle.
  { id: 'mid-3', name: 'Boia', category: 'midBlade', weaponClass: 'marksman', side: 'both', price: 2700, ranged: true, stats: { ...S, damage: 62, damageFalloff: 0.7, reach: 12.0, halfAngle: 0.025, cooldown: 0.11, ammo: 8, reloadTime: 2.0, windup: 0.26, active: 0.05, recovery: 0.20, knockbackForce: 1.0, moveSpeedMult: 0.86 }, visual: { silhouette: 'rifle', accent: 0xa78bfa, length: 1.35 } },

  // Snipers: long range, high damage, slow, narrow. One to two hits.
  { id: 'sniper-1', name: 'Gheppio', category: 'sniper', weaponClass: 'sniper', side: 'both', price: 1000, ranged: true, stats: { ...S, damage: 63, damageFalloff: 0.92, reach: 17.0, halfAngle: 0.012, cooldown: 0.15, ammo: 6, reloadTime: 2.2, windup: 0.30, active: 0.06, recovery: 0.24, knockbackForce: 1.3, moveSpeedMult: 0.90 }, visual: { silhouette: 'sniper', accent: 0x34d399, length: 1.5 } },
  { id: 'sniper-2', name: 'Falco', category: 'sniper', weaponClass: 'sniper', side: 'both', price: 2200, ranged: true, stats: { ...S, damage: 100, damageFalloff: 0.9, reach: 18.5, halfAngle: 0.011, cooldown: 0.18, ammo: 5, reloadTime: 2.4, windup: 0.55, active: 0.07, recovery: 0.35, knockbackForce: 1.1, moveSpeedMult: 0.89 }, visual: { silhouette: 'sniper', accent: 0x22d3ee, length: 1.7 } },
  { id: 'sniper-3', name: 'Ciclone', category: 'sniper', weaponClass: 'sniper', side: 'both', price: 3900, ranged: true, stats: { ...S, damage: 130, damageFalloff: 0.95, reach: 22.0, halfAngle: 0.009, cooldown: 0.22, ammo: 4, reloadTime: 2.7, windup: 0.72, active: 0.08, recovery: 0.42, knockbackForce: 2.0, moveSpeedMult: 0.82 }, visual: { silhouette: 'sniper', accent: 0xfbbf24, length: 1.9 } },
]);

/**
 * Shields are a small buffer, not a second health bar: with the new lethality a
 * 50-100 point shield doubled every fight. 15 and 25 points keep a shield worth
 * buying for the extra hit it absorbs without turning a duel into a siege.
 */
export const SHIELDS: readonly ShieldDef[] = Object.freeze([
  { id: 'none', name: 'Nessuno scudo', hp: 0, price: 0 },
  { id: 'light', name: 'Scudo leggero', hp: 15, price: 400 },
  { id: 'heavy', name: 'Scudo pesante', hp: 25, price: 800 },
]);

export const ABILITIES: readonly AbilityDef[] = Object.freeze([
  { id: 'atk-damage', name: 'Sovraccarico', side: 'attack', family: 'danno', price: 300, description: 'Aumenta il danno del prossimo colpo.', implemented: false },
  { id: 'atk-entry', name: 'Breccia', side: 'attack', family: 'ingresso', price: 300, description: 'Scatto offensivo di 4 metri.', implemented: false },
  { id: 'atk-chaos', name: 'Caos', side: 'attack', family: 'casino', price: 300, description: 'Crea confusione e rumore per 3 secondi.', implemented: false },
  { id: 'def-smoke', name: 'Velo di fumo', side: 'defense', family: 'blocco visuale', price: 300, description: 'Crea una nube che blocca la linea di vista per 4 secondi.', implemented: false },
  { id: 'def-rotate', name: 'Rotazione', side: 'defense', family: 'rotazione', price: 300, description: 'Sposta rapidamente la squadra su un sito.', implemented: false },
  { id: 'def-heal', name: 'Cura', side: 'defense', family: 'supporto', price: 300, description: 'Recupera 40 punti vita in 2 secondi.', implemented: false },
]);

/**
 * Mobile-first economy. Credits are accelerated so a short match still grows
 * pistol, eco, force, half and full buys. The loss bonus is flat at the second
 * and later defeats: a team that loses the pistol round can force round two or
 * save for a full buy on round three. Overtime pays a fixed 4.500 every round.
 */
export const ECONOMY = {
  /** Credits at match start, after halftime and after a full reset. */
  startMoney: 800,
  /** Hard cap, credits never grow past it. */
  maxMoney: 7000,
  winRound: 3000,
  /** First consecutive defeat. */
  lossFirst: 2400,
  /** Second and later consecutive defeats. */
  lossRepeat: 2900,
  /**
   * Reduced reward for a survivor whose roster lost without reaching its
   * objective: attackers who did not plant, defenders who took a detonation.
   * It replaces the loss bonus for that body, it is not added to it.
   */
  survivorReduced: 1000,
  /** Downing hit credit, once per victim per round. */
  kill: 200,
  /** Plant credit, every attacker, once per round. */
  plant: 300,
  /** Defusing pays nothing: the round win is the reward. */
  defuse: 0,
  /** Fixed credits for every overtime round; the loadout is fresh too. */
  overtimeMoney: 4500,
  maxAbilities: 3,
  /** Preparation clock, seconds. Mirrors PVP.buyPhase; checked by a test. */
  buyPhaseSeconds: 10,
} as const;

export function weaponById(id: string): WeaponDef {
  return WEAPONS.find((w) => w.id === id) ?? WEAPONS[0];
}

/**
 * Seconds between two shots with the same weapon: anticipation, active window,
 * recovery and the shot-to-shot cooldown, exactly as `advanceAttack` runs them.
 * The armory and the buy cards must publish this number, not the raw cooldown,
 * or the bench would advertise a fire rate the simulation never reaches.
 */
export function fireCycleSeconds(stats: WeaponStats): number {
  return stats.windup + stats.active + stats.recovery + stats.cooldown;
}

/** Rounds per minute actually achievable by holding fire. */
export function roundsPerMinute(stats: WeaponStats): number {
  return 60 / Math.max(1e-4, fireCycleSeconds(stats));
}

/**
 * Damage multiplier at a fraction of reach. Full damage holds until the optimal
 * band ends (`ATTACK.optimalRangeShare`), then falls to `damageFalloff` at max
 * reach. The simulation and the armory both use this function.
 */
export function rangeFalloff(stats: WeaponStats, fraction: number): number {
  const t = Math.max(0, Math.min(1, fraction));
  const optimal = ATTACK.optimalRangeShare;
  const beyond = Math.max(0, (t - optimal) / Math.max(1e-4, 1 - optimal));
  return stats.damageFalloff + (1 - stats.damageFalloff) * Math.pow(1 - beyond, 2);
}

/** Effective damage at a fraction of reach (0 = point blank, 1 = max reach). */
export function damageAtRange(stats: WeaponStats, fraction: number): number {
  return Math.max(1, Math.round(stats.damage * rangeFalloff(stats, fraction)));
}

export function shieldById(id: string): ShieldDef {
  return SHIELDS.find((s) => s.id === id) ?? SHIELDS[0];
}

export function abilityById(id: string): AbilityDef | undefined {
  return ABILITIES.find((a) => a.id === id);
}

/** Abilities that have a simulation effect and may be sold. */
export function implementedAbilities(): AbilityDef[] {
  return ABILITIES.filter((a) => a.implemented);
}

export function sideOfWeapon(w: WeaponDef): WeaponSide {
  return w.side;
}

export function weaponsByCategory(cat: WeaponCategory): WeaponDef[] {
  return WEAPONS.filter((w) => w.category === cat);
}

export function weaponsByClass(cls: WeaponClass): WeaponDef[] {
  return WEAPONS.filter((w) => w.weaponClass === cls);
}
