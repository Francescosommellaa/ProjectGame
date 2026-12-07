/**
 * Weapons, shields, abilities and economy for the competitive round.
 *
 * Pure data: no DOM, no rendering, no randomness. The same tables will be
 * consumed by the match server, so prices and stats are the single source of
 * truth for the buy phase.
 *
 * Side-restricted entries (side: 'attack' / 'defense') can only be bought by
 * the matching team; entries without a side restriction are available to both.
 */

export type WeaponSide = 'attack' | 'defense' | 'both';
export type WeaponCategory =
  | 'sidearm'
  | 'shortBlade'
  | 'midBlade'
  | 'sniper';

export interface WeaponStats {
  windup: number;
  active: number;
  recovery: number;
  cooldown: number;
  reach: number;
  halfAngle: number;
  damage: number;
  knockbackForce: number;
  knockbackTime: number;
  coverHeight: number;
  windupMobility: number;
  activeMobility: number;
  recoveryMobility: number;
  moveSpeedMult: number;
}

export interface WeaponDef {
  id: string;
  name: string;
  category: WeaponCategory;
  side: WeaponSide;
  price: number;
  stats: WeaponStats;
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
}

export const DEFAULT_WEAPON_ID = 'sidearm-0';

const S: WeaponStats = {
  windup: 0.2,
  active: 0.08,
  recovery: 0.25,
  cooldown: 0.1,
  reach: 2.0,
  halfAngle: 1.1,
  damage: 12,
  knockbackForce: 1.2,
  knockbackTime: 0.09,
  coverHeight: 1.2,
  windupMobility: 0.9,
  activeMobility: 0.85,
  recoveryMobility: 0.98,
  moveSpeedMult: 1.0,
};

export const WEAPONS: readonly WeaponDef[] = Object.freeze([
  // Sidearms (pistols): 3 shared + 1 attack-only + 1 defense-only.
  { id: 'sidearm-0', name: 'Pugnale Errante', category: 'sidearm', side: 'both', price: 0, stats: { windup: 0.28, active: 0.1, recovery: 0.36, cooldown: 0.12, reach: 2.35, halfAngle: Math.PI / 3, damage: 18, knockbackForce: 1.5, knockbackTime: 0.1, coverHeight: 1.2, windupMobility: 0.85, activeMobility: 0.78, recoveryMobility: 0.95, moveSpeedMult: 1.0 } },
  { id: 'sidearm-1', name: 'Pungolo', category: 'sidearm', side: 'both', price: 300, stats: { ...S, damage: 14, reach: 2.2, moveSpeedMult: 1.02 } },
  { id: 'sidearm-2', name: 'Lama Granitica', category: 'sidearm', side: 'both', price: 800, stats: { ...S, damage: 20, reach: 2.6, moveSpeedMult: 0.95, windup: 0.28, recovery: 0.35 } },
  { id: 'sidearm-atk', name: 'Zanna Cremisi', category: 'sidearm', side: 'attack', price: 500, stats: { ...S, damage: 16, reach: 2.4, moveSpeedMult: 1.0 } },
  { id: 'sidearm-def', name: 'Scheggia Ombratile', category: 'sidearm', side: 'defense', price: 500, stats: { ...S, damage: 16, reach: 2.4, moveSpeedMult: 1.0 } },

  // Short range: 3 tiers, no reserves.
  { id: 'short-1', name: 'Rasoio di Brace', category: 'shortBlade', side: 'both', price: 500, stats: { windup: 0.22, active: 0.08, recovery: 0.28, cooldown: 0.1, reach: 1.9, halfAngle: 1.2, damage: 14, knockbackForce: 1.2, knockbackTime: 0.09, coverHeight: 1.2, windupMobility: 0.9, activeMobility: 0.85, recoveryMobility: 0.98, moveSpeedMult: 1.05 } },
  { id: 'short-2', name: 'Falce del Vespro', category: 'shortBlade', side: 'both', price: 800, stats: { windup: 0.25, active: 0.1, recovery: 0.32, cooldown: 0.12, reach: 2.0, halfAngle: 1.1, damage: 18, knockbackForce: 1.4, knockbackTime: 0.1, coverHeight: 1.2, windupMobility: 0.88, activeMobility: 0.82, recoveryMobility: 0.96, moveSpeedMult: 1.0 } },
  { id: 'short-3', name: 'Mannaia del Patibolo', category: 'shortBlade', side: 'both', price: 1100, stats: { windup: 0.3, active: 0.12, recovery: 0.4, cooldown: 0.15, reach: 2.1, halfAngle: 1.0, damage: 24, knockbackForce: 1.8, knockbackTime: 0.11, coverHeight: 1.2, windupMobility: 0.82, activeMobility: 0.75, recoveryMobility: 0.93, moveSpeedMult: 0.95 } },

  // Medium range (rifles): 3 shared + 1 attack + 1 defense.
  { id: 'mid-1', name: 'Scimitarra dei Venti', category: 'midBlade', side: 'both', price: 900, stats: { windup: 0.32, active: 0.12, recovery: 0.4, cooldown: 0.14, reach: 2.6, halfAngle: 1.05, damage: 22, knockbackForce: 1.6, knockbackTime: 0.11, coverHeight: 1.2, windupMobility: 0.82, activeMobility: 0.74, recoveryMobility: 0.92, moveSpeedMult: 0.95 } },
  { id: 'mid-2', name: 'Falce Lunare', category: 'midBlade', side: 'both', price: 1400, stats: { windup: 0.36, active: 0.13, recovery: 0.45, cooldown: 0.16, reach: 2.8, halfAngle: 1.0, damage: 28, knockbackForce: 2.0, knockbackTime: 0.12, coverHeight: 1.2, windupMobility: 0.78, activeMobility: 0.7, recoveryMobility: 0.9, moveSpeedMult: 0.9 } },
  { id: 'mid-3', name: 'Spadone del Boia', category: 'midBlade', side: 'both', price: 2000, stats: { windup: 0.42, active: 0.15, recovery: 0.52, cooldown: 0.18, reach: 3.0, halfAngle: 0.95, damage: 34, knockbackForce: 2.4, knockbackTime: 0.13, coverHeight: 1.2, windupMobility: 0.72, activeMobility: 0.65, recoveryMobility: 0.88, moveSpeedMult: 0.85 } },
  { id: 'mid-atk', name: 'Lama Predatrice', category: 'midBlade', side: 'attack', price: 1500, stats: { windup: 0.34, active: 0.12, recovery: 0.42, cooldown: 0.15, reach: 2.7, halfAngle: 1.0, damage: 26, knockbackForce: 1.8, knockbackTime: 0.11, coverHeight: 1.2, windupMobility: 0.8, activeMobility: 0.72, recoveryMobility: 0.9, moveSpeedMult: 0.92 } },
  { id: 'mid-def', name: 'Guardia Obsidiana', category: 'midBlade', side: 'defense', price: 1500, stats: { windup: 0.34, active: 0.12, recovery: 0.42, cooldown: 0.15, reach: 2.7, halfAngle: 1.0, damage: 26, knockbackForce: 1.8, knockbackTime: 0.11, coverHeight: 1.2, windupMobility: 0.8, activeMobility: 0.72, recoveryMobility: 0.9, moveSpeedMult: 0.92 } },

  // Long range (snipers): 3 tiers, no reserves.
  { id: 'sniper-1', name: 'Arco del Gheppio', category: 'sniper', side: 'both', price: 1000, stats: { windup: 0.4, active: 0.08, recovery: 0.45, cooldown: 0.2, reach: 4.5, halfAngle: 0.35, damage: 16, knockbackForce: 1.0, knockbackTime: 0.08, coverHeight: 1.2, windupMobility: 0.8, activeMobility: 0.75, recoveryMobility: 0.95, moveSpeedMult: 0.95 } },
  { id: 'sniper-2', name: 'Arco del Falco', category: 'sniper', side: 'both', price: 1500, stats: { windup: 0.45, active: 0.08, recovery: 0.5, cooldown: 0.22, reach: 5.5, halfAngle: 0.32, damage: 20, knockbackForce: 1.2, knockbackTime: 0.09, coverHeight: 1.2, windupMobility: 0.75, activeMobility: 0.7, recoveryMobility: 0.93, moveSpeedMult: 0.9 } },
  { id: 'sniper-3', name: 'Arco della Tempesta', category: 'sniper', side: 'both', price: 2500, stats: { windup: 0.5, active: 0.09, recovery: 0.55, cooldown: 0.25, reach: 6.5, halfAngle: 0.28, damage: 26, knockbackForce: 1.5, knockbackTime: 0.1, coverHeight: 1.2, windupMobility: 0.7, activeMobility: 0.65, recoveryMobility: 0.9, moveSpeedMult: 0.85 } },
]);

export const SHIELDS: readonly ShieldDef[] = Object.freeze([
  { id: 'none', name: 'Nessuno scudo', hp: 0, price: 0 },
  { id: 'light', name: 'Scudo leggero', hp: 50, price: 400 },
  { id: 'heavy', name: 'Scudo pesante', hp: 100, price: 800 },
]);

export const ABILITIES: readonly AbilityDef[] = Object.freeze([
  // Attack: damage / entry / chaos.
  { id: 'atk-damage', name: 'Sovraccarico', side: 'attack', family: 'danno', price: 300, description: 'Aumenta il danno del prossimo colpo.' },
  { id: 'atk-entry', name: 'Breccia', side: 'attack', family: 'ingresso', price: 300, description: 'Scatto offensivo di 4 metri.' },
  { id: 'atk-chaos', name: 'Caos', side: 'attack', family: 'casino', price: 300, description: 'Crea confusione e rumore per 3 secondi.' },
  // Defense: vision block / rotation / heal.
  { id: 'def-smoke', name: 'Velo di fumo', side: 'defense', family: 'blocco visuale', price: 300, description: 'Crea una nube che blocca la linea di vista per 4 secondi.' },
  { id: 'def-rotate', name: 'Rotazione', side: 'defense', family: 'rotazione', price: 300, description: 'Sposta rapidamente la squadra su un sito.' },
  { id: 'def-heal', name: 'Cura', side: 'defense', family: 'supporto', price: 300, description: 'Recupera 40 punti vita in 2 secondi.' },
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

export function shieldById(id: string): ShieldDef {
  return SHIELDS.find((s) => s.id === id) ?? SHIELDS[0];
}

export function abilityById(id: string): AbilityDef | undefined {
  return ABILITIES.find((a) => a.id === id);
}

/** Side (attack/defense) allowed to use a weapon/ability. */
export function sideOfWeapon(w: WeaponDef): WeaponSide {
  return w.side;
}
