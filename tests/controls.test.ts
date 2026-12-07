import { describe, expect, it } from 'vitest';
import {
  clampStick,
  cloneLayout,
  DEFAULT_CONTROLS,
  normalizeControls,
  roleForSide,
  sideForRole,
  STICK_MARGIN,
} from '../src/input/controls';

describe('control layout', () => {
  it('puts movement on the left by default and swaps both roles when inverted', () => {
    expect(roleForSide('left', false)).toBe('move');
    expect(roleForSide('right', false)).toBe('aim');
    expect(roleForSide('left', true)).toBe('aim');
    expect(roleForSide('right', true)).toBe('move');

    expect(sideForRole('move', false)).toBe('left');
    expect(sideForRole('aim', false)).toBe('right');
    expect(sideForRole('move', true)).toBe('right');
    expect(sideForRole('aim', true)).toBe('left');
  });

  it('keeps stick homes inside the safe margin', () => {
    expect(clampStick(-1, 2)).toEqual({ x: STICK_MARGIN, y: 1 - STICK_MARGIN });
    // Non-finite coordinates fall back to the centre rather than a corner.
    expect(clampStick(Number.NaN, Number.POSITIVE_INFINITY)).toEqual({ x: 0.5, y: 0.5 });
    expect(clampStick(0.2, 0.7)).toEqual({ x: 0.2, y: 0.7 });
  });

  it('normalizes stored layouts and falls back per missing field', () => {
    const loaded = normalizeControls({
      dynamic: false,
      left: { x: 0.25, y: 0.6 },
      right: { x: 99, y: -4 },
    });

    expect(loaded.dynamic).toBe(false);
    expect(loaded.inverted).toBe(DEFAULT_CONTROLS.inverted);
    expect(loaded.left).toEqual({ x: 0.25, y: 0.6 });
    expect(loaded.right).toEqual({ x: 1 - STICK_MARGIN, y: STICK_MARGIN });

    expect(normalizeControls(null)).toEqual(DEFAULT_CONTROLS);
    const copy = cloneLayout(DEFAULT_CONTROLS);
    copy.left.x = 0.4;
    expect(DEFAULT_CONTROLS.left.x).toBe(0.14);
  });
});
