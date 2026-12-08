/**
 * AFK clock for a live match.
 *
 * The founder rule is a real clock, not a nudge: after `afkWarnSeconds` without
 * input the warning appears, and `afkKickSeconds` later the match is left with
 * the same penalty as an abandonment.
 *
 * The clock is pure so the rule can be tested without a DOM. Its contract is
 * the important part: **only input counts as activity**, and only a body that
 * is not in a match is exempt. Opening a menu — including the pause menu, which
 * stops the simulation — is not input: it must not be possible to dodge the
 * control by sitting in the pause screen.
 */

import { PENALTY } from './config';

export interface AfkState {
  /** Seconds without input, while in a match. */
  idleSeconds: number;
  /** True while the warning strip should be visible. */
  warned: boolean;
  /** True the moment the countdown expires; the caller consumes it. */
  expired: boolean;
  /** Whole seconds left before the kick, or null when no warning is showing. */
  secondsLeft: number | null;
}

export function createAfkState(): AfkState {
  return { idleSeconds: 0, warned: false, expired: false, secondsLeft: null };
}

function reset(state: AfkState): void {
  state.idleSeconds = 0;
  state.warned = false;
  state.secondsLeft = null;
}

/**
 * Advances the clock by `dt`.
 *
 * `active` is genuine input. `inMatch` is false in the hub and in every menu
 * outside a live match: there is nothing to abandon there, so the clock is
 * cleared. A pause menu inside a match keeps `inMatch` true, which is why it
 * cannot be used to avoid the control.
 */
export function stepAfk(state: AfkState, dt: number, active: boolean, inMatch: boolean): void {
  if (!inMatch) {
    reset(state);
    state.expired = false;
    return;
  }
  if (active) {
    reset(state);
    return;
  }
  if (state.expired) return;

  state.idleSeconds += Math.max(0, dt);
  const warnAfter = PENALTY.afkWarnSeconds;
  const kickAfter = warnAfter + PENALTY.afkKickSeconds;
  if (state.idleSeconds <= warnAfter) {
    state.warned = false;
    state.secondsLeft = null;
    return;
  }
  const left = kickAfter - state.idleSeconds;
  if (left <= 0) {
    state.warned = false;
    state.secondsLeft = null;
    state.expired = true;
    return;
  }
  state.warned = true;
  state.secondsLeft = Math.ceil(left);
}

/**
 * Consumes the expiry latch after the abandonment has been registered. The
 * cycle restarts with it: a consumed strike must never fire twice.
 */
export function clearAfkExpiry(state: AfkState): void {
  reset(state);
  state.expired = false;
}

/** Explicit activity (for example the "Sono qui" button): clears the clock. */
export function resetAfk(state: AfkState): void {
  reset(state);
  state.expired = false;
}
