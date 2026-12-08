/**
 * Weapons, shields, abilities and economy for the competitive round.
 *
 * Pure data: no DOM, no rendering, no randomness. The same tables will be
 * consumed by the match server, so prices and stats are the single source of
 * truth for the buy phase.
 *
 * All weapons are now firearms (ranged, hitscan): the combat model resolves a
 * shot as an instant ray along the shooter's facing, with a declared aim cone.
 */

export type WeaponSide = 'attack' | 'defense' | 'both';
export type WeaponCategory =
  | 'sidearm'
  | 'shortBlade'
  | 'midBlade'
  | 'sniper';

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
  windup: 0.18,
  active: 0.05,
  recovery: 0.22,
  cooldown: 0.32,
  reach: 6.0,
  halfAngle: 0.05,
  damage: 16,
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

export const WEAPONS: readonly WeaponDef[] = Object.freeze([
  // Pistols (sidearm): compact, fast, short range.
  { id: 'sidearm-0', name: 'Guardiana', category: 'sidearm', side: 'both', price: 0, ranged: true, stats: { ...S, damage: 20, damageFalloff: 0.55, reach: 8.0, halfAngle: 0.04, cooldown: 0.28, ammo: 10, reloadTime: 1.1, windup: 0.14, active: 0.04, recovery: 0.18, knockbackForce: 0.6, moveSpeedMult: 1.03 }, visual: { silhouette: 'pistol', accent: 0xffd24a, length: 0.55 } },
  { id: 'sidearm-1', name: 'Vipera', category: 'sidearm', side: 'both', price: 300, ranged: true, stats: { ...S, damage: 15, damageFalloff: 0.4, reach: 6.5, halfAngle: 0.07, cooldown: 0.24, ammo: 12, reloadTime: 1.0, windup: 0.12, active: 0.04, recovery: 0.16, knockbackForce: 0.4, moveSpeedMult: 1.06 }, visual: { silhouette: 'pistol', accent: 0x6fe3b4, length: 0.48 } },
  { id: 'sidearm-2', name: 'Mangusta', category: 'sidearm', side: 'both', price: 800, ranged: true, stats: { ...S, damage: 24, damageFalloff: 0.65, reach: 7.5, halfAngle: 0.045, cooldown: 0.40, ammo: 6, reloadTime: 1.6, windup: 0.22, active: 0.05, recovery: 0.28, knockbackForce: 0.9, moveSpeedMult: 0.95 }, visual: { silhouette: 'pistol', accent: 0xff6a58, length: 0.62 } },

  // SMG (shortBlade): high fire rate, close range, spread.
  { id: 'short-1', name: 'Fiamma', category: 'shortBlade', side: 'both', price: 500, ranged: true, stats: { ...S, damage: 12, damageFalloff: 0.3, reach: 5.5, halfAngle: 0.10, cooldown: 0.11, ammo: 26, reloadTime: 1.5, windup: 0.09, active: 0.04, recovery: 0.11, knockbackForce: 0.3, moveSpeedMult: 1.0, pellets: 1, spread: 0.05 }, visual: { silhouette: 'smg', accent: 0xffa040, length: 0.7 } },
  { id: 'short-2', name: 'Tempesta', category: 'shortBlade', side: 'both', price: 800, ranged: true, stats: { ...S, damage: 14, damageFalloff: 0.4, reach: 6.2, halfAngle: 0.075, cooldown: 0.13, ammo: 22, reloadTime: 1.6, windup: 0.11, active: 0.04, recovery: 0.13, knockbackForce: 0.35, moveSpeedMult: 0.97, pellets: 1, spread: 0.03 }, visual: { silhouette: 'smg', accent: 0xc084fc, length: 0.75 } },
  { id: 'short-3', name: 'Pompa', category: 'shortBlade', side: 'both', price: 1100, ranged: true, stats: { ...S, damage: 18, damageFalloff: 0.2, reach: 4.5, halfAngle: 0.16, cooldown: 0.65, ammo: 8, reloadTime: 2.2, windup: 0.18, active: 0.06, recovery: 0.35, knockbackForce: 1.2, moveSpeedMult: 0.92, pellets: 5, spread: 0.22 }, visual: { silhouette: 'smg', accent: 0xf472b6, length: 0.8 } },

  // Rifles (midBlade): balanced, medium range.
  { id: 'mid-1', name: 'Venti', category: 'midBlade', side: 'both', price: 900, ranged: true, stats: { ...S, damage: 22, damageFalloff: 0.5, reach: 9.5, halfAngle: 0.04, cooldown: 0.42, ammo: 14, reloadTime: 1.7, windup: 0.20, active: 0.05, recovery: 0.28, knockbackForce: 0.5, moveSpeedMult: 0.94 }, visual: { silhouette: 'rifle', accent: 0x4ad9e8, length: 1.1 } },
  { id: 'mid-2', name: 'Lunare', category: 'midBlade', side: 'both', price: 1400, ranged: true, stats: { ...S, damage: 28, damageFalloff: 0.65, reach: 11.0, halfAngle: 0.03, cooldown: 0.50, ammo: 10, reloadTime: 1.9, windup: 0.24, active: 0.05, recovery: 0.32, knockbackForce: 0.7, moveSpeedMult: 0.91 }, visual: { silhouette: 'rifle', accent: 0x60a5fa, length: 1.25 } },
  { id: 'mid-3', name: 'Boia', category: 'midBlade', side: 'both', price: 2000, ranged: true, stats: { ...S, damage: 36, damageFalloff: 0.55, reach: 9.0, halfAngle: 0.045, cooldown: 0.60, ammo: 8, reloadTime: 2.0, windup: 0.28, active: 0.05, recovery: 0.40, knockbackForce: 1.0, moveSpeedMult: 0.86 }, visual: { silhouette: 'rifle', accent: 0xa78bfa, length: 1.35 } },

  // Snipers: long range, high damage, slow.
  { id: 'sniper-1', name: 'Gheppio', category: 'sniper', side: 'both', price: 1000, ranged: true, stats: { ...S, damage: 42, damageFalloff: 0.88, reach: 17.0, halfAngle: 0.012, cooldown: 0.95, ammo: 5, reloadTime: 2.2, windup: 0.50, active: 0.08, recovery: 0.45, knockbackForce: 1.3, moveSpeedMult: 0.90 }, visual: { silhouette: 'sniper', accent: 0x34d399, length: 1.5 } },
  { id: 'sniper-2', name: 'Falco', category: 'sniper', side: 'both', price: 1500, ranged: true, stats: { ...S, damage: 50, damageFalloff: 0.85, reach: 18.5, halfAngle: 0.014, cooldown: 0.85, ammo: 6, reloadTime: 2.4, windup: 0.45, active: 0.07, recovery: 0.40, knockbackForce: 1.1, moveSpeedMult: 0.89 }, visual: { silhouette: 'sniper', accent: 0x22d3ee, length: 1.7 } },
  { id: 'sniper-3', name: 'Ciclone', category: 'sniper', side: 'both', price: 2500, ranged: true, stats: { ...S, damage: 70, damageFalloff: 0.92, reach: 22.0, halfAngle: 0.009, cooldown: 1.25, ammo: 3, reloadTime: 2.7, windup: 0.65, active: 0.09, recovery: 0.58, knockbackForce: 2.0, moveSpeedMult: 0.82 }, visual: { silhouette: 'sniper', accent: 0xfbbf24, length: 1.9 } },
]);

export const SHIELDS: readonly ShieldDef[] = Object.freeze([
  { id: 'none', name: 'Nessuno scudo', hp: 0, price: 0 },
  { id: 'light', name: 'Scudo leggero', hp: 50, price: 400 },
  { id: 'heavy', name: 'Scudo pesante', hp: 100, price: 800 },
]);

export const ABILITIES: readonly AbilityDef[] = Object.freeze([
  { id: 'atk-damage', name: 'Sovraccarico', side: 'attack', family: 'danno', price: 300, description: 'Aumenta il danno del prossimo colpo.', implemented: false },
  { id: 'atk-entry', name: 'Breccia', side: 'attack', family: 'ingresso', price: 300, description: 'Scatto offensivo di 4 metri.', implemented: false },
  { id: 'atk-chaos', name: 'Caos', side: 'attack', family: 'casino', price: 300, description: 'Crea confusione e rumore per 3 secondi.', implemented: false },
  { id: 'def-smoke', name: 'Velo di fumo', side: 'defense', family: 'blocco visuale', price: 300, description: 'Crea una nube che blocca la linea di vista per 4 secondi.', implemented: false },
  { id: 'def-rotate', name: 'Rotazione', side: 'defense', family: 'rotazione', price: 300, description: 'Sposta rapidamente la squadra su un sito.', implemented: false },
  { id: 'def-heal', name: 'Cura', side: 'defense', family: 'supporto', price: 300, description: 'Recupera 40 punti vita in 2 secondi.', implemented: false },
]);

export const ECONOMY = {
  startMoney: 800,
  maxMoney: 9000,
  winRound: 3000,
  lossBase: 1400,
  lossStep: 500,
  lossMax: 3400,
  kill: 300,
  plant: 300,
  defuse: 300,
  maxAbilities: 3,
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

/** Effective damage at a fraction of reach (0 = point blank, 1 = max reach). */
export function damageAtRange(stats: WeaponStats, fraction: number): number {
  const t = Math.max(0, Math.min(1, fraction));
  const factor = stats.damageFalloff + (1 - stats.damageFalloff) * Math.pow(1 - t, 2);
  return Math.max(1, Math.round(stats.damage * factor));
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