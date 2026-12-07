/**
 * HUD. Every number here is read from the simulation in the same frame; nothing
 * is decorative. Vitals are large and numeric, the attack chip names the phase,
 * and damage flashes the panel so a hit is never missed.
 */

import { ATTACK, STAMINA } from '../core/config';
import type { AttackPhase } from '../sim/combat';

export interface Hud {
  setVitals(hp: number, maxHp: number, stamina: number): void;
  setAttack(phase: AttackPhase, progress: number, cooldown: number): void;
  setDowned(seconds: number | null): void;
  setPerf(fps: number, frameMs: number): void;
  setDebug(text: string | null): void;
  setTouchHint(visible: boolean): void;
  /** One traversal control, two verbs: the step lights it, the sprint dims it. */
  setTraversal(stepReady: boolean, sprintReady: boolean): void;
  /** Re-words the coarse-pointer hint when the player swaps stick sides. */
  setControls(inverted: boolean): void;
  /** Current callout and whether a bush currently hides the local player. */
  setZone(name: string, concealed: boolean): void;
}

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`HUD element missing: #${id}`);
  return element as T;
}

const PHASE_LABEL: Readonly<Record<AttackPhase, string>> = Object.freeze({
  idle: 'Pronto',
  windup: 'Carica',
  active: 'Colpo',
  recovery: 'Recupero',
});

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

export function createHud(): Hud {
  const panel = byId<HTMLElement>('playerPanel');
  const hpFill = byId<HTMLElement>('hpFill');
  const hpValue = byId<HTMLElement>('hpValue');
  const hpMax = byId<HTMLElement>('hpMax');
  const staminaFill = byId<HTMLElement>('staminaFill');
  const staminaValue = byId<HTMLElement>('staminaValue');
  const attackChip = byId<HTMLElement>('attackChip');
  const attackLabel = byId<HTMLElement>('attackLabel');
  const attackFill = byId<HTMLElement>('attackFill');
  const attackButton = byId<HTMLButtonElement>('attackBtn');
  const respawn = byId<HTMLElement>('respawn');
  const respawnTime = byId<HTMLElement>('respawnTime');
  const hurt = byId<HTMLElement>('hurt');
  const perf = byId<HTMLElement>('perf');
  const fpsValue = perf.querySelector<HTMLElement>('[data-perf="fps"]');
  const msValue = perf.querySelector<HTMLElement>('[data-perf="ms"]');
  const debug = byId<HTMLElement>('debug');
  const touchHint = byId<HTMLElement>('touchHint');
  const sprintButton = byId<HTMLButtonElement>('sprintBtn');
  const sprintHint = byId<HTMLElement>('sprintHint');
  const zoneName = byId<HTMLElement>('zoneName');
  const concealChip = byId<HTMLElement>('concealChip');

  const attackKey = attackChip.querySelector<HTMLElement>('.ac-key');
  const attackSmall = attackButton.querySelector<HTMLElement>('small');

  const coarsePointer = matchMedia('(pointer: coarse)').matches;

  if (coarsePointer) {
    sprintHint.textContent = 'Tieni: scatto';
    if (attackKey) attackKey.textContent = 'Tieni';
    if (attackSmall) attackSmall.textContent = 'Tieni';
    touchHint.textContent =
      'Stick sinistro muove · punta il destro per mirare e attaccare · Passo: tocca per schivare, tieni per scattare';
  } else {
    // A mouse never sees the joystick hint: name the keys it actually uses.
    touchHint.textContent =
      'WASD per muoverti · mouse per mirare · Shift: passo, tieni per scatto · tieni Spazio o J per attaccare';
    sprintHint.textContent = 'Tieni: scatto';
    if (attackKey) attackKey.textContent = 'Tieni · Spazio · J';
    if (attackSmall) attackSmall.textContent = 'Spazio';
  }

  let lastHp = Number.NaN;
  let lastPhase: AttackPhase | null = null;
  let lastDowned = -1;
  let hitTimer = 0;
  let hurtTimer = 0;

  /* The attack chip is refreshed every frame; vitals 11 times a second. A value
     that did not change must not touch the document, or the HUD forces style
     work on every frame for nothing. */
  let shownHp = Number.NaN;
  let shownMaxHp = Number.NaN;
  let shownHpScale = -1;
  let shownStamina = Number.NaN;
  let shownStaminaScale = -1;
  let shownLow: boolean | null = null;
  let shownReadiness = -1;
  let shownFps = '';
  let shownMs = '';
  let shownDebug: string | null = null;
  let shownHint = true;
  let shownStepReady: boolean | null = null;
  let shownSprintReady: boolean | null = null;
  let shownZone = '';
  let shownConcealed: boolean | null = null;

  return {
    setVitals(hp: number, maxHp: number, stamina: number): void {
      const health = clamp01(hp / Math.max(1, maxHp));
      const healthKey = Math.round(health * 1000);
      if (healthKey !== shownHpScale) {
        hpFill.style.transform = `scaleX(${(healthKey / 1000).toFixed(3)})`;
        shownHpScale = healthKey;
      }

      const hpRounded = Math.max(0, Math.round(hp));
      if (hpRounded !== shownHp) {
        hpValue.textContent = String(hpRounded);
        shownHp = hpRounded;
      }

      const maxRounded = Math.round(maxHp);
      if (maxRounded !== shownMaxHp) {
        hpMax.textContent = String(maxRounded);
        shownMaxHp = maxRounded;
      }

      const staminaKey = Math.round(clamp01(stamina / STAMINA.max) * 1000);
      if (staminaKey !== shownStaminaScale) {
        staminaFill.style.transform = `scaleX(${(staminaKey / 1000).toFixed(3)})`;
        shownStaminaScale = staminaKey;
      }

      const staminaRounded = Math.round(stamina);
      if (staminaRounded !== shownStamina) {
        staminaValue.textContent = String(staminaRounded);
        shownStamina = staminaRounded;
      }

      const low = stamina < STAMINA.low;
      if (low !== shownLow) {
        staminaFill.classList.toggle('low', low);
        shownLow = low;
      }

      if (!Number.isNaN(lastHp) && hp < lastHp - 0.5) {
        panel.classList.add('hit');
        hurt.classList.add('on');
        if (hitTimer) window.clearTimeout(hitTimer);
        if (hurtTimer) window.clearTimeout(hurtTimer);
        hitTimer = window.setTimeout(() => panel.classList.remove('hit'), 240);
        hurtTimer = window.setTimeout(() => hurt.classList.remove('on'), 260);
      }
      lastHp = hp;
    },
    setAttack(phase: AttackPhase, progress: number, cooldown: number): void {
      if (phase !== lastPhase) {
        attackChip.dataset.phase = phase;
        attackButton.dataset.phase = phase;
        attackLabel.textContent = PHASE_LABEL[phase];
        lastPhase = phase;
        shownReadiness = -1;
      }
      const readiness =
        phase === 'idle'
          ? cooldown > 0
            ? 1 - clamp01(cooldown / ATTACK.cooldown)
            : 1
          : phase === 'windup'
            ? clamp01(progress)
            : phase === 'active'
              ? 1
              : 1 - clamp01(progress);
      const readinessKey = Math.round(clamp01(readiness) * 100);
      if (readinessKey !== shownReadiness) {
        attackFill.style.transform = `scaleX(${(readinessKey / 100).toFixed(2)})`;
        shownReadiness = readinessKey;
      }
    },
    setDowned(seconds: number | null): void {
      const rounded = seconds === null ? -1 : Math.round(seconds * 10);
      if (rounded === lastDowned) return;
      lastDowned = rounded;
      respawn.hidden = seconds === null;
      if (seconds !== null) respawnTime.textContent = seconds.toFixed(1);
    },
    setPerf(fps: number, frameMs: number): void {
      const fpsText = String(Math.round(fps));
      if (fpsValue && fpsText !== shownFps) {
        fpsValue.textContent = fpsText;
        shownFps = fpsText;
      }
      const msText = frameMs.toFixed(1);
      if (msValue && msText !== shownMs) {
        msValue.textContent = msText;
        shownMs = msText;
      }
    },
    setDebug(text: string | null): void {
      if (text === shownDebug) return;
      shownDebug = text;
      debug.hidden = text === null;
      if (text !== null) debug.textContent = text;
    },
    setTouchHint(visible: boolean): void {
      if (visible === shownHint) return;
      shownHint = visible;
      touchHint.classList.toggle('gone', !visible);
    },
    setTraversal(stepReady: boolean, sprintReady: boolean): void {
      if (stepReady !== shownStepReady) {
        shownStepReady = stepReady;
        sprintButton.dataset.step = stepReady ? 'ready' : 'empty';
      }
      if (sprintReady !== shownSprintReady) {
        shownSprintReady = sprintReady;
        sprintButton.dataset.sprint = sprintReady ? 'ready' : 'empty';
      }
    },
    setControls(inverted: boolean): void {
      if (!coarsePointer) return;
      const move = inverted ? 'Stick destro muove' : 'Stick sinistro muove';
      const aim = inverted ? 'punta il sinistro' : 'punta il destro';
      touchHint.textContent = `${move} · ${aim} per mirare e attaccare · Passo: tocca per schivare, tieni per scattare`;
    },
    setZone(name: string, concealed: boolean): void {
      if (name !== shownZone) {
        shownZone = name;
        zoneName.textContent = name;
      }
      if (concealed !== shownConcealed) {
        shownConcealed = concealed;
        concealChip.hidden = !concealed;
      }
    },
  };
}
