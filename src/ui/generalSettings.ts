/**
 * General settings (D21).
 *
 * Only options that already affect a real system live here: the performance
 * readout, screen effects and the touch hint. Control layout stays in the
 * dedicated Controlli panel, reachable from this sheet and from the match menu.
 */

import { createFocusTrap, type FocusTrap } from './focusTrap';

export interface GeneralSettings {
  perf: boolean;
  effects: boolean;
  hints: boolean;
}

export const DEFAULT_GENERAL_SETTINGS: GeneralSettings = Object.freeze({
  perf: true,
  effects: true,
  hints: true,
});

const STORAGE_KEY = 'projectgame.settings.v1';

export function loadGeneralSettings(): GeneralSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_GENERAL_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GeneralSettings>;
    return {
      perf: parsed.perf !== false,
      effects: parsed.effects !== false,
      hints: parsed.hints !== false,
    };
  } catch {
    return { ...DEFAULT_GENERAL_SETTINGS };
  }
}

export function saveGeneralSettings(settings: GeneralSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Private mode: the settings still apply this session.
  }
}

export interface GeneralSettingsPanel {
  element: HTMLElement;
  setOpen(open: boolean, restoreFocusTo?: HTMLElement | null): void;
  isOpen(): boolean;
  values(): GeneralSettings;
  sync(next: GeneralSettings): void;
}

export interface GeneralSettingsCallbacks {
  onChange(settings: GeneralSettings): void;
  onClose(): void;
  onControls(): void;
}

export function createGeneralSettings(
  initial: GeneralSettings,
  callbacks: GeneralSettingsCallbacks,
): GeneralSettingsPanel {
  let settings = { ...initial };
  let open = false;
  let restoreFocus: HTMLElement | null = null;

  const element = document.createElement('aside');
  element.id = 'generalSettings';
  element.className = 'settings general-settings';
  element.hidden = true;
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-modal', 'true');
  element.setAttribute('aria-label', 'Impostazioni');
  const focusTrap: FocusTrap = createFocusTrap(element);

  const head = document.createElement('div');
  head.className = 'lab-head';
  const title = document.createElement('h2');
  title.className = 'lab-title';
  title.textContent = 'Impostazioni';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'lab-close';
  close.setAttribute('aria-label', 'Chiudi impostazioni');
  close.textContent = '✕';
  close.addEventListener('click', () => callbacks.onClose());
  head.append(title, close);

  const body = document.createElement('div');
  body.className = 'lab-body';

  const rows: { key: keyof GeneralSettings; label: string; note: string }[] = [
    { key: 'perf', label: 'Contatore prestazioni', note: 'Mostra FPS e tempo di frame in alto.' },
    { key: 'effects', label: 'Effetti a schermo', note: 'Vignetta dei danni e lampeggi di fase.' },
    { key: 'hints', label: 'Suggerimenti tocco', note: 'Mostra il promemoria dei controlli a inizio partita.' },
  ];

  const toggles: Partial<Record<keyof GeneralSettings, HTMLButtonElement>> = {};
  for (const row of rows) {
    const line = document.createElement('div');
    line.className = 'settings-row';
    const text = document.createElement('div');
    const label = document.createElement('strong');
    label.textContent = row.label;
    const note = document.createElement('span');
    note.textContent = row.note;
    text.append(label, note);
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'settings-toggle';
    toggle.setAttribute('role', 'switch');
    toggle.addEventListener('click', () => {
      settings = { ...settings, [row.key]: !settings[row.key] };
      callbacks.onChange({ ...settings });
      render();
    });
    toggles[row.key] = toggle;
    line.append(text, toggle);
    body.append(line);
  }

  const controls = document.createElement('button');
  controls.type = 'button';
  controls.className = 'settings-controls-link';
  controls.textContent = 'Controlli e posizione degli stick';
  controls.addEventListener('click', () => callbacks.onControls());
  body.append(controls);

  element.append(head, body);

  function render(): void {
    for (const row of rows) {
      const toggle = toggles[row.key];
      if (!toggle) continue;
      const value = settings[row.key];
      toggle.setAttribute('aria-checked', String(value));
      toggle.dataset.on = String(value);
      toggle.textContent = value ? 'Attivo' : 'Spento';
    }
  }

  function setOpen(next: boolean, target: HTMLElement | null = null): void {
    if (next) {
      if (target instanceof HTMLElement) restoreFocus = target;
      else if (!restoreFocus && document.activeElement instanceof HTMLElement) {
        restoreFocus = document.activeElement;
      }
      if (!open) {
        open = true;
        element.hidden = false;
        render();
        focusTrap.activate();
      }
    } else if (open) {
      focusTrap.deactivate();
      open = false;
      element.hidden = true;
      const focus = restoreFocus;
      restoreFocus = null;
      focus?.focus();
    }
  }

  render();

  return {
    element,
    setOpen,
    isOpen: () => open,
    values: () => ({ ...settings }),
    sync(next: GeneralSettings): void {
      settings = { ...next };
      if (open) render();
    },
  };
}
