import { describe, expect, it } from 'vitest';
import { PENALTY } from '../src/core/config';
import { clearAfkExpiry, createAfkState, resetAfk, stepAfk } from '../src/core/afk';

const WARN = PENALTY.afkWarnSeconds;
const KICK = PENALTY.afkKickSeconds;

describe('AFK control', () => {
  it('warns after the founder window and expires after the countdown', () => {
    const state = createAfkState();
    stepAfk(state, WARN - 1, false, true);
    expect(state.warned).toBe(false);

    stepAfk(state, 2, false, true);
    expect(state.warned).toBe(true);
    expect(state.secondsLeft).toBe(KICK - 1);

    stepAfk(state, KICK, false, true);
    expect(state.expired).toBe(true);
    expect(state.warned).toBe(false);
  });

  it('is not reset by a menu: only input counts as activity', () => {
    const state = createAfkState();
    stepAfk(state, WARN + 5, false, true);
    expect(state.warned).toBe(true);

    // A pause menu stops the simulation but passes `active: false`: the clock
    // must keep running, or the menu would be a way around the control.
    for (let second = 0; second < 5; second += 1) stepAfk(state, 1, false, true);
    expect(state.warned).toBe(true);
    expect(state.idleSeconds).toBeGreaterThan(WARN + 9);

    // Ten more seconds of sitting in the menu expire the countdown.
    stepAfk(state, 10, false, true);
    expect(state.expired).toBe(true);
  });

  it('counts real input as activity and clears the warning', () => {
    const state = createAfkState();
    stepAfk(state, WARN + 2, false, true);
    expect(state.warned).toBe(true);

    stepAfk(state, 0.016, true, true);
    expect(state.warned).toBe(false);
    expect(state.idleSeconds).toBe(0);
  });

  it('does not accumulate outside a match', () => {
    const state = createAfkState();
    stepAfk(state, WARN * 3, false, false);
    expect(state.idleSeconds).toBe(0);
    expect(state.expired).toBe(false);
  });

  it('applies the strike only once and can be reset', () => {
    const state = createAfkState();
    stepAfk(state, WARN + KICK + 1, false, true);
    expect(state.expired).toBe(true);
    clearAfkExpiry(state);
    stepAfk(state, 1, false, true);
    expect(state.expired).toBe(false);

    resetAfk(state);
    expect(state.idleSeconds).toBe(0);
    expect(state.warned).toBe(false);
  });
});
