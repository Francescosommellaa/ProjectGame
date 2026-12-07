/**
 * Visibility rules (BRIEF §14).
 *
 * What a client or a bot may know is decided here, from the simulation: line of
 * sight blocked by tall geometry, bushes that conceal the body inside them, and
 * a short reveal window after attacking or taking a hit. Nothing in this module
 * reads the camera, the renderer or the input devices.
 *
 * These are the same rules the authoritative server will run; bots call the same
 * functions, so a bot cannot see through a wall or into a bush.
 */

import { BUSH } from '../core/config';
import { isAlive, type Combatant, type Faction } from './combat';
import type { TacticalMap } from './map';

export type Team = 'attack' | 'defend';

export function teamOf(faction: Faction): Team {
  return faction === 'enemy' ? 'defend' : 'attack';
}

export function sameTeam(a: Combatant, b: Combatant): boolean {
  return teamOf(a.faction) === teamOf(b.faction);
}

/**
 * True when the body is inside a bush and not currently giving itself away.
 * Being inside a bush is not itself visible information to the enemy.
 */
export function isConcealed(combatant: Combatant, map: TacticalMap): boolean {
  if (!isAlive(combatant) || combatant.reveal > 0) return false;
  return map.bushAt(combatant.actor.pos.x, combatant.actor.pos.z) !== null;
}

/**
 * The single visibility test used by the client and by bots.
 * A hidden enemy is visible only inside bush proximity.
 */
export function canSee(observer: Combatant, target: Combatant, map: TacticalMap): boolean {
  if (observer === target || !isAlive(observer) || !isAlive(target)) return false;
  if (sameTeam(observer, target)) return true;

  const dx = target.actor.pos.x - observer.actor.pos.x;
  const dz = target.actor.pos.z - observer.actor.pos.z;
  const distance = Math.hypot(dx, dz);

  if (map.sightBlocked(observer.actor.pos.x, observer.actor.pos.z, target.actor.pos.x, target.actor.pos.z)) {
    return false;
  }
  if (isConcealed(target, map) && distance > BUSH.proximity) return false;
  return true;
}

/** Every living hostile the observer can actually know about right now. */
export function visibleEnemies(
  observer: Combatant,
  combatants: readonly Combatant[],
  map: TacticalMap,
): Combatant[] {
  const out: Combatant[] = [];
  for (const other of combatants) {
    if (!sameTeam(observer, other) && canSee(observer, other, map)) out.push(other);
  }
  return out;
}

/**
 * Team information: the union of what every living teammate can see. Used for
 * site-pressure calls (rotations), never for chasing a body no one can see.
 */
export function teamSight(
  team: Team,
  combatants: readonly Combatant[],
  map: TacticalMap,
): Combatant[] {
  const out: Combatant[] = [];
  const known = new Set<string>();
  for (const observer of combatants) {
    if (!isAlive(observer) || teamOf(observer.faction) !== team) continue;
    for (const other of combatants) {
      if (sameTeam(observer, other) || known.has(other.id)) continue;
      if (!canSee(observer, other, map)) continue;
      known.add(other.id);
      out.push(other);
    }
  }
  return out;
}
