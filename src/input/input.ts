/**
 * Input (§8, D8). Two thumb sticks plus keyboard/mouse.
 *
 * Left stick moves, right stick aims and holds the attack. The layout is a
 * setting: dynamic (the base is born under the thumb) or fixed, invertible and
 * repositionable. Aim is always manual: no target selection, no snap, no
 * assist.
 *
 * One traversal control carries two verbs: press starts a step, holding flows
 * into a sprint burst. Desktop puts both on Shift, touch on the Passo button.
 */

import { INPUT } from '../core/config';
import {
  cloneLayout,
  roleForSide,
  sideForRole,
  type ControlLayout,
  type StickRole,
  type StickSide,
} from './controls';

export interface PointerSample {
  clientX: number;
  clientY: number;
  isTouch: boolean;
}

export interface InputSnapshot {
  moveX: number;
  moveZ: number;
  sprint: boolean;
  /** Edge-triggered: true for one frame after the traversal control is pressed. */
  step: boolean;
  throttle: number;
  /** Absolute aim direction; null while the aim stick is centred. */
  aim: { x: number; z: number } | null;
  pointer: PointerSample | null;
  attackHeld: boolean;
  /** One-frame latch: taps that end between frames still swing once. */
  attackPressed: boolean;
  /**
   * One-frame latch for a genuine gameplay event since the last snapshot.
   * Held input does not repeat it: only a new press, move or release counts.
   * The AFK clock reads this, never the held state.
   */
  activityPulse: boolean;
}

export interface StickElements {
  base: HTMLElement;
  knob: HTMLElement;
}

const MOVE_KEYS: Record<string, string> = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
};

const DEADZONE = 0.14;
const DESIGN_HEIGHT = 720;
const STICK_DESIGN_RADIUS = 64;

interface StickState {
  pointerId: number;
  side: StickSide;
  role: StickRole;
  baseX: number;
  baseY: number;
  radius: number;
  x: number;
  z: number;
  /** Move stick only: hysteresis so a resting thumb cannot make the body twitch. */
  engaged: boolean;
}

export class InputController {
  private readonly stage: HTMLElement;
  private readonly moveStick: StickElements;
  private readonly aimStick: StickElements;
  private readonly sprintButton: HTMLElement;
  private readonly attackButton: HTMLElement;

  private layout: ControlLayout;
  private enabled = false;

  private readonly keys = new Set<string>();
  private readonly sticks: Record<StickSide, StickState | null> = { left: null, right: null };
  private pointer: PointerSample | null = null;
  private sprintKeyHeld = false;
  private sprintButtonHeld = false;
  private attackKeyHeld = false;
  private attackMouseHeld = false;
  private attackButtonHeld = false;
  private stickAimHeld = false;
  private attackPressed = false;
  private aimActive = false;
  private stepQueued = false;
  private activityPulse = false;

  private readonly moveVector = { x: 0, z: 0 };
  private readonly aimVector = { x: 0, z: 0 };
  private readonly aimSample = { x: 0, z: 0 };
  private readonly shot: InputSnapshot = {
    moveX: 0,
    moveZ: 0,
    sprint: false,
    step: false,
    throttle: 0,
    aim: null,
    pointer: null,
    attackHeld: false,
    attackPressed: false,
    activityPulse: false,
  };

  constructor(
    stage: HTMLElement,
    sticks: { move: StickElements; aim: StickElements },
    sprintButton: HTMLElement,
    attackButton: HTMLElement,
    layout: ControlLayout,
  ) {
    this.stage = stage;
    this.moveStick = sticks.move;
    this.aimStick = sticks.aim;
    this.sprintButton = sprintButton;
    this.attackButton = attackButton;
    this.layout = cloneLayout(layout);

    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    this.stage.addEventListener('pointerdown', this.onPointerDown, { passive: false });
    this.stage.addEventListener('pointermove', this.onPointerMove, { passive: false });
    this.stage.addEventListener('pointerup', this.onPointerUp);
    this.stage.addEventListener('pointercancel', this.onPointerUp);
    this.stage.addEventListener('lostpointercapture', this.onPointerUp);
    this.stage.addEventListener('contextmenu', this.preventDefault);
    this.stage.addEventListener('dblclick', this.preventDefault);
    this.stage.addEventListener('gesturestart', this.preventDefault as EventListener);
    this.attackButton.addEventListener('pointerdown', this.onAttackDown, { passive: false });
    this.attackButton.addEventListener('pointerup', this.onAttackUp);
    this.attackButton.addEventListener('pointercancel', this.onAttackUp);
    this.attackButton.addEventListener('pointerleave', this.onAttackUp);
    this.sprintButton.addEventListener('pointerdown', this.onSprintDown, { passive: false });
    this.sprintButton.addEventListener('pointerup', this.onSprintUp);
    this.sprintButton.addEventListener('pointercancel', this.onSprintUp);
    this.sprintButton.addEventListener('pointerleave', this.onSprintUp);

    this.applyLayout();
  }

  /** Panels and the hub pause the sticks; the player never acts through a menu. */
  setEnabled(enabled: boolean): void {
    if (enabled === this.enabled) return;
    this.enabled = enabled;
    if (!enabled) this.cancel();
  }

  setLayout(layout: ControlLayout): void {
    this.cancelSticks();
    this.layout = cloneLayout(layout);
    this.applyLayout();
  }

  cancel(): void {
    this.activityPulse = false;
    this.keys.clear();
    this.sprintKeyHeld = false;
    this.sprintButtonHeld = false;
    this.attackKeyHeld = false;
    this.attackMouseHeld = false;
    this.attackButtonHeld = false;
    this.attackPressed = false;
    this.stepQueued = false;
    this.pointer = null;
    this.cancelSticks();
  }

  snapshot(): InputSnapshot {
    let x = this.moveVector.x;
    let z = this.moveVector.z;
    if (this.keys.has('left')) x -= 1;
    if (this.keys.has('right')) x += 1;
    if (this.keys.has('up')) z -= 1;
    if (this.keys.has('down')) z += 1;

    let length = Math.hypot(x, z);
    if (length > 1) {
      x /= length;
      z /= length;
      length = 1;
    }

    const shot = this.shot;
    shot.moveX = x;
    shot.moveZ = z;
    shot.throttle = length;
    shot.sprint = this.sprintKeyHeld || this.sprintButtonHeld;
    // A press is consumed here, so one tap can never fire two steps.
    shot.step = this.stepQueued;
    this.stepQueued = false;
    shot.pointer = this.pointer;
    shot.attackHeld =
      this.attackKeyHeld || this.attackMouseHeld || this.attackButtonHeld || this.stickAimHeld;
    shot.attackPressed = this.attackPressed;
    if (this.aimActive) {
      this.aimSample.x = this.aimVector.x;
      this.aimSample.z = this.aimVector.z;
      shot.aim = this.aimSample;
    } else {
      shot.aim = null;
    }
    this.attackPressed = false;
    shot.activityPulse = this.activityPulse;
    this.activityPulse = false;
    return shot;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.stage.removeEventListener('pointerdown', this.onPointerDown);
    this.stage.removeEventListener('pointermove', this.onPointerMove);
    this.stage.removeEventListener('pointerup', this.onPointerUp);
    this.stage.removeEventListener('pointercancel', this.onPointerUp);
    this.stage.removeEventListener('lostpointercapture', this.onPointerUp);
    this.stage.removeEventListener('contextmenu', this.preventDefault);
    this.stage.removeEventListener('dblclick', this.preventDefault);
    this.stage.removeEventListener('gesturestart', this.preventDefault as EventListener);
    this.attackButton.removeEventListener('pointerdown', this.onAttackDown);
    this.attackButton.removeEventListener('pointerup', this.onAttackUp);
    this.attackButton.removeEventListener('pointercancel', this.onAttackUp);
    this.attackButton.removeEventListener('pointerleave', this.onAttackUp);
    this.sprintButton.removeEventListener('pointerdown', this.onSprintDown);
    this.sprintButton.removeEventListener('pointerup', this.onSprintUp);
    this.sprintButton.removeEventListener('pointercancel', this.onSprintUp);
    this.sprintButton.removeEventListener('pointerleave', this.onSprintUp);
  }

  private readonly preventDefault = (event: Event): void => {
    event.preventDefault();
  };

  private readonly onBlur = (): void => {
    this.cancel();
  };

  private elementsFor(role: StickRole): StickElements {
    return role === 'move' ? this.moveStick : this.aimStick;
  }

  private applyLayout(): void {
    this.stage.dataset.sticks = this.layout.dynamic ? 'dynamic' : 'fixed';
    this.moveStick.base.dataset.role = 'move';
    this.aimStick.base.dataset.role = 'aim';
    this.setHome(this.moveStick.base, this.layout[sideForRole('move', this.layout.inverted)]);
    this.setHome(this.aimStick.base, this.layout[sideForRole('aim', this.layout.inverted)]);
  }

  private setHome(element: HTMLElement, home: { x: number; y: number }): void {
    element.style.setProperty('--home-x', `${(home.x * 100).toFixed(3)}%`);
    element.style.setProperty('--home-y', `${(home.y * 100).toFixed(3)}%`);
  }

  private stickRadius(rect: DOMRect): number {
    const ui = Math.min(2.4, Math.max(0.5, rect.height / DESIGN_HEIGHT));
    return STICK_DESIGN_RADIUS * ui;
  }

  /** Notch, Dynamic Island and rounded corners, in CSS pixels. */
  private safeInsets(): { left: number; right: number; top: number; bottom: number } {
    const style = getComputedStyle(document.documentElement);
    const read = (name: string): number => {
      const value = Number.parseFloat(style.getPropertyValue(name));
      return Number.isFinite(value) ? value : 0;
    };
    return {
      left: read('--safe-left'),
      right: read('--safe-right'),
      top: read('--safe-top'),
      bottom: read('--safe-bottom'),
    };
  }

  private cancelSticks(): void {
    this.releaseStick('left');
    this.releaseStick('right');
    this.moveVector.x = 0;
    this.moveVector.z = 0;
    this.aimVector.x = 0;
    this.aimVector.z = 0;
    this.aimActive = false;
    this.stickAimHeld = false;
  }

  private findStick(pointerId: number): StickState | null {
    const left = this.sticks.left;
    if (left && left.pointerId === pointerId) return left;
    const right = this.sticks.right;
    if (right && right.pointerId === pointerId) return right;
    return null;
  }

  private releaseStick(side: StickSide): void {
    const stick = this.sticks[side];
    if (!stick) return;
    this.sticks[side] = null;
    const elements = this.elementsFor(stick.role);
    elements.knob.style.transform = 'translate(0px, 0px)';
    elements.base.dataset.state = 'idle';
    elements.base.style.removeProperty('left');
    elements.base.style.removeProperty('top');
    if (stick.role === 'move') {
      this.moveVector.x = 0;
      this.moveVector.z = 0;
    } else {
      this.aimActive = false;
      this.aimVector.x = 0;
      this.aimVector.z = 0;
      this.stickAimHeld = false;
    }
  }

  private updateStick(stick: StickState, localX: number, localY: number): void {
    const dx = localX - stick.baseX;
    const dy = localY - stick.baseY;
    const distance = Math.hypot(dx, dy);
    const clamped = Math.min(distance, stick.radius);
    const dirX = distance > 0.0001 ? dx / distance : 0;
    const dirY = distance > 0.0001 ? dy / distance : 0;
    const elements = this.elementsFor(stick.role);
    elements.knob.style.transform = `translate(${(dirX * clamped).toFixed(1)}px, ${(dirY * clamped).toFixed(1)}px)`;

    const magnitude = distance / stick.radius;

    if (stick.role === 'move') {
      // Hysteresis plus expo: leaving the centre and returning to it use
      // different gates, so a resting thumb cannot make the body twitch, and a
      // half tilt walks instead of running.
      const deadzone = stick.engaged ? INPUT.releaseDeadzone : INPUT.deadzone;
      if (magnitude <= deadzone) {
        stick.engaged = false;
        stick.x = 0;
        stick.z = 0;
      } else {
        stick.engaged = true;
        const travel = Math.min(1, (magnitude - deadzone) / (1 - deadzone));
        const curved = Math.pow(travel, INPUT.curve) / magnitude;
        stick.x = (dx / stick.radius) * curved;
        stick.z = (dy / stick.radius) * curved;
      }
      this.moveVector.x = stick.x;
      this.moveVector.z = stick.z;
      return;
    }

    if (magnitude < DEADZONE) {
      stick.x = 0;
      stick.z = 0;
    } else {
      const scale = Math.min(1, (magnitude - DEADZONE) / (1 - DEADZONE)) / magnitude;
      stick.x = (dx / stick.radius) * scale;
      stick.z = (dy / stick.radius) * scale;
    }

    const length = Math.hypot(stick.x, stick.z);
    this.aimActive = true;
    if (length > 0.01) {
      this.aimVector.x = stick.x / length;
      this.aimVector.z = stick.z / length;
      // Stick attacks are hold-driven: no press latch, so a centred stick can
      // never queue a swing with the previous facing. A dynamic stick is born
      // centred; the first swing starts only once a direction exists.
      this.stickAimHeld = true;
    } else {
      this.aimVector.x = 0;
      this.aimVector.z = 0;
      this.stickAimHeld = false;
    }
  }

  private activateStick(event: PointerEvent): void {
    const rect = this.stage.getBoundingClientRect();
    const localX = event.clientX - rect.left;
    const localY = event.clientY - rect.top;
    const side: StickSide = localX < rect.width / 2 ? 'left' : 'right';
    if (this.sticks[side]) return;

    const role = roleForSide(side, this.layout.inverted);
    const radius = this.stickRadius(rect);
    const home = this.layout[side];
    const safe = this.safeInsets();
    // The whole display is interactive, but never under the notch: clamp the
    // base, not the sensitivity. Radius and shaping stay untouched.
    const minX = safe.left + radius * 0.5;
    const maxX = rect.width - safe.right - radius * 0.5;
    const minY = safe.top + radius * 0.5;
    const maxY = rect.height - safe.bottom - radius * 0.5;
    const clampX = (value: number): number => Math.min(maxX, Math.max(minX, value));
    const clampY = (value: number): number => Math.min(maxY, Math.max(minY, value));
    let baseX = clampX(home.x * rect.width);
    let baseY = clampY(home.y * rect.height);
    if (this.layout.dynamic) {
      baseX = clampX(localX);
      baseY = clampY(localY);
    } else if (Math.hypot(localX - baseX, localY - baseY) > radius * 1.15) {
      return;
    }

    const stick: StickState = {
      pointerId: event.pointerId,
      side,
      role,
      baseX,
      baseY,
      radius,
      x: 0,
      z: 0,
      engaged: false,
    };
    this.sticks[side] = stick;
    const elements = this.elementsFor(role);
    if (this.layout.dynamic) {
      elements.base.style.left = `${baseX}px`;
      elements.base.style.top = `${baseY}px`;
    }
    elements.base.dataset.state = 'active';
    this.updateStick(stick, localX, localY);
    this.stage.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (!this.enabled) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('button, .hub, .lab, .settings, .armory, .buy-shell, .pause, .match-end, .startup-screen, .session-screen, .warmup-bar, .team-presentation')) return;
    if (event.isTrusted) this.activityPulse = true;

    if (event.pointerType === 'mouse') {
      this.pointer = { clientX: event.clientX, clientY: event.clientY, isTouch: false };
      if (event.button === 0) {
        this.attackMouseHeld = true;
        this.attackPressed = true;
        this.stage.setPointerCapture(event.pointerId);
        event.preventDefault();
      }
      return;
    }

    if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
    this.activateStick(event);
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    if (!this.enabled) return;
    if (event.isTrusted) this.activityPulse = true;
    if (event.pointerType === 'mouse') {
      this.pointer = { clientX: event.clientX, clientY: event.clientY, isTouch: false };
      return;
    }
    const stick = this.findStick(event.pointerId);
    if (!stick) return;
    const rect = this.stage.getBoundingClientRect();
    this.updateStick(stick, event.clientX - rect.left, event.clientY - rect.top);
    event.preventDefault();
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    const stick = this.findStick(event.pointerId);
    if (stick) this.releaseStick(stick.side);
    if (event.pointerType === 'mouse') {
      this.pointer = { clientX: event.clientX, clientY: event.clientY, isTouch: false };
      this.attackMouseHeld = false;
    }
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.repeat || !this.enabled) return;
    if (event.isTrusted) this.activityPulse = true;
    const target = event.target instanceof Element ? event.target : null;
    // A pointer click leaves focus on the button, but a button is not a text
    // field: WASD and Space must keep driving the game. While input is enabled,
    // Space is the attack and its default (activating the focused button) is
    // suppressed; panels disable the controller, so their buttons still get it.
    const typing = !!target?.closest(
      'input, textarea, select, [contenteditable="true"], [role="textbox"]',
    );

    if (!typing) {
      const mapped = MOVE_KEYS[event.code];
      if (mapped) {
        this.keys.add(mapped);
        event.preventDefault();
      }
      if (event.code === 'Space' || event.key === ' ' || event.code === 'KeyJ' || event.key.toLowerCase() === 'j') {
        this.attackKeyHeld = true;
        this.attackPressed = true;
        event.preventDefault();
      }
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
        // Press = step, hold = sprint. Both verbs live on the same key.
        this.sprintKeyHeld = true;
        this.stepQueued = true;
        event.preventDefault();
      }
    }
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    const mapped = MOVE_KEYS[event.code];
    if (mapped) this.keys.delete(mapped);
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') this.sprintKeyHeld = false;
    if (event.code === 'Space' || event.key === ' ' || event.code === 'KeyJ' || event.key.toLowerCase() === 'j') {
      this.attackKeyHeld = false;
    }
  };

  private readonly onAttackDown = (event: PointerEvent): void => {
    if (!this.enabled) return;
    if (event.isTrusted) this.activityPulse = true;
    this.attackButtonHeld = true;
    this.attackPressed = true;
    this.attackButton.setPointerCapture(event.pointerId);
    event.preventDefault();
  };

  private readonly onAttackUp = (): void => {
    this.attackButtonHeld = false;
  };

  private readonly onSprintDown = (event: PointerEvent): void => {
    if (!this.enabled) return;
    if (event.isTrusted) this.activityPulse = true;
    // Press = step, hold = sprint. The drill decides whether the step is legal.
    this.sprintButtonHeld = true;
    this.stepQueued = true;
    this.sprintButton.setPointerCapture(event.pointerId);
    event.preventDefault();
  };

  private readonly onSprintUp = (): void => {
    this.sprintButtonHeld = false;
  };

}
