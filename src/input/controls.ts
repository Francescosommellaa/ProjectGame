/**
 * Stick layout and role mapping. Pure data shared by the input controller, the
 * settings panel and the tests.
 *
 * The game never chooses a target or a direction: this module only decides
 * which side moves and which side aims. Mira stays manual (D2/D8).
 */

export type StickSide = 'left' | 'right';
export type StickRole = 'move' | 'aim';

export interface StickHome {
  /** Centre as a fraction of the stage, 0..1. */
  x: number;
  y: number;
}

export interface ControlLayout {
  /** Dynamic sticks are born under the thumb; fixed sticks wait at home. */
  dynamic: boolean;
  /** Swap the sides: movement on the right, aim on the left. */
  inverted: boolean;
  left: StickHome;
  right: StickHome;
}

/** Keeps a stick base clear of the stage edge and of the safe area. */
export const STICK_MARGIN = 0.06;

export const DEFAULT_CONTROLS: ControlLayout = {
  dynamic: true,
  inverted: false,
  left: { x: 0.14, y: 0.8 },
  right: { x: 0.8, y: 0.7 },
};

export function clampStick(x: number, y: number): StickHome {
  const axis = (value: number): number =>
    Number.isFinite(value) ? Math.min(1 - STICK_MARGIN, Math.max(STICK_MARGIN, value)) : 0.5;
  return { x: axis(x), y: axis(y) };
}

/** Left is movement by default; inverted swaps the roles, never the aim rule. */
export function roleForSide(side: StickSide, inverted: boolean): StickRole {
  return (side === 'left') !== inverted ? 'move' : 'aim';
}

export function sideForRole(role: StickRole, inverted: boolean): StickSide {
  return (role === 'move') !== inverted ? 'left' : 'right';
}

function readHome(raw: unknown, fallback: StickHome): StickHome {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const value = raw as { x?: unknown; y?: unknown };
  return clampStick(
    typeof value.x === 'number' ? value.x : fallback.x,
    typeof value.y === 'number' ? value.y : fallback.y,
  );
}

/** Reads a stored or partial layout and always returns a valid one. */
export function normalizeControls(raw: unknown): ControlLayout {
  if (!raw || typeof raw !== 'object') return cloneLayout(DEFAULT_CONTROLS);
  const value = raw as Partial<ControlLayout>;
  return {
    dynamic: typeof value.dynamic === 'boolean' ? value.dynamic : DEFAULT_CONTROLS.dynamic,
    inverted: typeof value.inverted === 'boolean' ? value.inverted : DEFAULT_CONTROLS.inverted,
    left: readHome(value.left, DEFAULT_CONTROLS.left),
    right: readHome(value.right, DEFAULT_CONTROLS.right),
  };
}

export function cloneLayout(layout: ControlLayout): ControlLayout {
  return {
    dynamic: layout.dynamic,
    inverted: layout.inverted,
    left: { ...layout.left },
    right: { ...layout.right },
  };
}
