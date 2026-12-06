import { STAMINA } from '../core/config';

export interface Hud {
  setVitals(hp: number, maxHp: number, stamina: number): void;
  setPerf(fps: number, frameMs: number): void;
  setDebug(text: string | null): void;
  setTouchHint(visible: boolean): void;
  setSprintAvailable(available: boolean): void;
}

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`HUD element missing: #${id}`);
  return element as T;
}

export function createHud(): Hud {
  const hpFill = byId<HTMLElement>('hpFill');
  const staminaFill = byId<HTMLElement>('staminaFill');
  const perf = byId<HTMLElement>('perf');
  const fpsValue = perf.querySelector<HTMLElement>('[data-perf="fps"]');
  const msValue = perf.querySelector<HTMLElement>('[data-perf="ms"]');
  const debug = byId<HTMLElement>('debug');
  const touchHint = byId<HTMLElement>('touchHint');
  const sprintButton = byId<HTMLButtonElement>('sprintBtn');
  const sprintHint = byId<HTMLElement>('sprintHint');

  if (matchMedia('(pointer: coarse)').matches) sprintHint.textContent = 'Tieni';

  return {
    setVitals(hp: number, maxHp: number, stamina: number): void {
      hpFill.style.transform = `scaleX(${Math.max(0, Math.min(1, hp / maxHp)).toFixed(4)})`;
      staminaFill.style.transform = `scaleX(${Math.max(0, Math.min(1, stamina / STAMINA.max)).toFixed(4)})`;
      staminaFill.classList.toggle('low', stamina < STAMINA.low);
    },
    setPerf(fps: number, frameMs: number): void {
      if (fpsValue) fpsValue.textContent = String(Math.round(fps));
      if (msValue) msValue.textContent = frameMs.toFixed(1);
    },
    setDebug(text: string | null): void {
      debug.hidden = text === null;
      if (text !== null) debug.textContent = text;
    },
    setTouchHint(visible: boolean): void {
      touchHint.classList.toggle('gone', !visible);
    },
    setSprintAvailable(available: boolean): void {
      sprintButton.setAttribute('aria-disabled', String(!available));
    },
  };
}
