/**
 * Team identity is independent from the side a team plays this round.
 *
 * The match server will eventually hold the same model: `alpha` and `bravo` are
 * the two rosters, while `attack` / `defend` are the roles assigned by the
 * round structure. Nothing in the simulation may assume that a given team is
 * always the attacker — that assumption was the cause of the side-swap bug.
 *
 * Pure data and pure functions: no DOM, no Three.js, no timers, no randomness.
 */

export type TeamId = 'alpha' | 'bravo';

export type SideRole = 'attack' | 'defend';

export const TEAM_IDS: readonly TeamId[] = Object.freeze(['alpha', 'bravo']);

export function otherTeam(team: TeamId): TeamId {
  return team === 'alpha' ? 'bravo' : 'alpha';
}

export function otherSide(side: SideRole): SideRole {
  return side === 'attack' ? 'defend' : 'attack';
}

/** The role a team plays, given the current side assignment. */
export function roleOf(sides: Record<TeamId, SideRole>, team: TeamId): SideRole {
  return sides[team];
}

/** The team playing a role, given the current side assignment. */
export function teamPlaying(sides: Record<TeamId, SideRole>, side: SideRole): TeamId {
  return sides.alpha === side ? 'alpha' : 'bravo';
}

/** Alpha is the player's roster; bravo is the opposing roster. */
export function teamOfFaction(faction: 'player' | 'ally' | 'enemy'): TeamId {
  return faction === 'enemy' ? 'bravo' : 'alpha';
}
