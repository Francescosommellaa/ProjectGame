/**
 * Input (§8). One primary joystick, a deliberate sprint action, and manual aim
 * only: no auto-targeting, no aim assist, no hidden selection.
 *
 * Desktop: WASD / arrows, mouse to aim, Shift to sprint.
 * Touch: fixed left joystick, drag on the right side to aim, sprint button.
 */

export interface PointerSample {
  /** Client coordinates relative to the viewport. */
  clientX: number;
  clientY: number;
  isTouch: boolean;
}

export interface InputSnapshot {
  moveX: number;
  moveZ: number;
  sprint: boolean;
  /** Analog magnitude 0..1: a half-tilted stick walks instead of running. */
  throttle: number;
  /** Manual aim from a touch drag, screen space. Null when not aiming by touch. */
  touchAim: { x: number; z: number } | null;
  pointer: PointerSample | null;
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

export class InputController {
  private readonly stage: HTMLElement;
  private readonly joystick: HTMLElement;
  private readonly knob: HTMLElement;
  private readonly sprintButton: HTMLElement;

  private keys = new Set<string>();
  private joyPointer: number | null = null;
  private joyVector = { x: 0, z: 0 };
  private aimPointer: number | null = null;
  private aimVector: { x: number; z: number } | null = null;
  private lastAimEvent = { x: 0, y: 0 };
  private pointer: PointerSample | null = null;
  private sprintHeld = false;

  /** Reused every frame: the loop reads the snapshot immediately and never retains it. */
  private readonly shot: InputSnapshot = {
    moveX: 0,
    moveZ: 0,
    sprint: false,
    throttle: 0,
    touchAim: null,
    pointer: null,
  };
  private readonly aimSample = { x: 0, z: 0 };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.repeat) return;
    const mapped = MOVE_KEYS[event.code];
    if (mapped) {
      this.keys.add(mapped);
      event.preventDefault();
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      this.sprintHeld = true;
      event.preventDefault();
    }
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    const mapped = MOVE_KEYS[event.code];
    if (mapped) this.keys.delete(mapped);
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') this.sprintHeld = false;
  };

  private readonly onBlur = (): void => {
    this.keys.clear();
    this.sprintHeld = false;
    this.releaseJoystick();
    this.aimPointer = null;
    this.aimVector = null;
  };

  private readonly onPointerDown = (event: PointerEvent): void => {
    const target = event.target as HTMLElement | null;
    if (target?.closest('.lab') || target?.closest('.ghost-btn')) return;

    if (event.pointerType === 'mouse') {
      this.pointer = { clientX: event.clientX, clientY: event.clientY, isTouch: false };
      return;
    }

    const rect = this.stage.getBoundingClientRect();
    const localX = event.clientX - rect.left;
    const inRight = localX > rect.width * 0.46;

    if (inRight) {
      this.aimPointer = event.pointerId;
      this.lastAimEvent = { x: event.clientX, y: event.clientY };
      this.stage.setPointerCapture(event.pointerId);
      event.preventDefault();
    }
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse') {
      this.pointer = { clientX: event.clientX, clientY: event.clientY, isTouch: false };
      return;
    }

    if (this.aimPointer !== event.pointerId) return;

    const dx = event.clientX - this.lastAimEvent.x;
    const dy = event.clientY - this.lastAimEvent.y;
    this.lastAimEvent = { x: event.clientX, y: event.clientY };

    if (Math.hypot(dx, dy) < 0.5) return;

    // Relative drag: precise and independent of where the finger started.
    const previous = this.aimVector ?? { x: 0, z: 0 };
    const scale = 1 / 90;
    let x = previous.x + dx * scale;
    let z = previous.z + dy * scale;
    const length = Math.hypot(x, z);
    if (length > 1) {
      x /= length;
      z /= length;
    }
    this.aimVector = { x, z };
    event.preventDefault();
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    if (this.aimPointer === event.pointerId) {
      this.aimPointer = null;
      // Releasing keeps the last aim direction: the shot goes where you aimed.
    }
    if (event.pointerType === 'mouse') {
      this.pointer = { clientX: event.clientX, clientY: event.clientY, isTouch: false };
    }
  };

  constructor(stage: HTMLElement, joystick: HTMLElement, knob: HTMLElement, sprintButton: HTMLElement) {
    this.stage = stage;
    this.joystick = joystick;
    this.knob = knob;
    this.sprintButton = sprintButton;

    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    stage.addEventListener('pointerdown', this.onPointerDown, { passive: false });
    stage.addEventListener('pointermove', this.onPointerMove, { passive: false });
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);

    joystick.addEventListener('pointerdown', this.onJoystickDown, { passive: false });
    joystick.addEventListener('pointermove', this.onJoystickMove, { passive: false });
    joystick.addEventListener('pointerup', this.onJoystickUp);
    joystick.addEventListener('pointercancel', this.onJoystickUp);

    sprintButton.addEventListener('pointerdown', this.onSprintDown, { passive: false });
    sprintButton.addEventListener('pointerup', this.onSprintUp);
    sprintButton.addEventListener('pointercancel', this.onSprintUp);
    sprintButton.addEventListener('pointerleave', this.onSprintUp);

    const stop = (event: Event): void => event.preventDefault();
    stage.addEventListener('contextmenu', stop);
    stage.addEventListener('dblclick', stop);
    stage.addEventListener('gesturestart', stop as EventListener);
  }

  private readonly onJoystickDown = (event: PointerEvent): void => {
    if (this.joyPointer !== null) return;
    this.joyPointer = event.pointerId;
    this.joystick.setPointerCapture(event.pointerId);
    this.joystick.dataset.state = 'active';
    this.updateJoystick(event.clientX, event.clientY);
    event.preventDefault();
  };

  private readonly onJoystickMove = (event: PointerEvent): void => {
    if (this.joyPointer !== event.pointerId) return;
    this.updateJoystick(event.clientX, event.clientY);
    event.preventDefault();
  };

  private readonly onJoystickUp = (event: PointerEvent): void => {
    if (this.joyPointer !== event.pointerId) return;
    this.releaseJoystick();
  };

  private readonly onSprintDown = (event: PointerEvent): void => {
    this.sprintHeld = true;
    this.sprintButton.dataset.active = 'true';
    event.preventDefault();
  };

  private readonly onSprintUp = (): void => {
    this.sprintHeld = false;
    this.sprintButton.dataset.active = 'false';
  };

  private updateJoystick(clientX: number, clientY: number): void {
    const rect = this.joystick.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const radius = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const distance = Math.hypot(dx, dy);
    if (distance > radius) {
      dx = (dx / distance) * radius;
      dy = (dy / distance) * radius;
    }
    this.knob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;

    const nx = dx / radius;
    const nz = dy / radius;
    const magnitude = Math.hypot(nx, nz);
    const deadzone = 0.14;
    if (magnitude < deadzone) {
      this.joyVector = { x: 0, z: 0 };
    } else {
      const scaled = Math.min(1, (magnitude - deadzone) / (1 - deadzone)) / magnitude;
      this.joyVector = { x: nx * scaled, z: nz * scaled };
    }
  }

  private releaseJoystick(): void {
    this.joyPointer = null;
    this.joyVector = { x: 0, z: 0 };
    this.joystick.dataset.state = 'idle';
    this.knob.style.transform = 'translate(0px, 0px)';
  }

  /**
   * Returns a shared object so the frame loop does not allocate. Read it
   * immediately; copy any value that must outlive the current frame.
   */
  snapshot(): InputSnapshot {
    let x = this.joyVector.x;
    let z = this.joyVector.z;

    if (this.keys.has('left')) x -= 1;
    if (this.keys.has('right')) x += 1;
    if (this.keys.has('up')) z -= 1;
    if (this.keys.has('down')) z += 1;

    const magnitude = Math.hypot(x, z);
    if (magnitude > 1) {
      x /= magnitude;
      z /= magnitude;
    }

    const throttle = Math.min(1, Math.hypot(x, z));
    const moving = throttle > 0.3;

    const shot = this.shot;
    shot.moveX = x;
    shot.moveZ = z;
    // Sprint only engages while actually moving: no accidental bursts.
    shot.sprint = this.sprintHeld && moving;
    shot.throttle = throttle;
    if (this.aimVector) {
      this.aimSample.x = this.aimVector.x;
      this.aimSample.z = this.aimVector.z;
      shot.touchAim = this.aimSample;
    } else {
      shot.touchAim = null;
    }
    shot.pointer = this.pointer;
    return shot;
  }

  isSprintHeld(): boolean {
    return this.sprintHeld;
  }

  clearAim(): void {
    this.aimVector = null;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.stage.removeEventListener('pointerdown', this.onPointerDown);
    this.stage.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.joystick.removeEventListener('pointerdown', this.onJoystickDown);
    this.joystick.removeEventListener('pointermove', this.onJoystickMove);
    this.joystick.removeEventListener('pointerup', this.onJoystickUp);
    this.joystick.removeEventListener('pointercancel', this.onJoystickUp);
    this.sprintButton.removeEventListener('pointerdown', this.onSprintDown);
    this.sprintButton.removeEventListener('pointerup', this.onSprintUp);
    this.sprintButton.removeEventListener('pointercancel', this.onSprintUp);
    this.sprintButton.removeEventListener('pointerleave', this.onSprintUp);
  }
}
