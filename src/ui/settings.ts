/**
 * Control settings (D8). Dynamic/fixed sticks, side inversion and a small
 * stage preview where both stick bases can be dragged. The layout is stored
 * locally, per browser, and applied through a callback; this panel never
 * touches the simulation.
 */

import {
  clampStick,
  cloneLayout,
  DEFAULT_CONTROLS,
  normalizeControls,
  roleForSide,
  type ControlLayout,
  type StickSide,
} from '../input/controls';
import { createFocusTrap, type FocusTrap } from './focusTrap';

const STORAGE_KEY = 'projectgame.controls.v1';

export function loadControls(): ControlLayout {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? normalizeControls(JSON.parse(raw)) : cloneLayout(DEFAULT_CONTROLS);
  } catch {
    return cloneLayout(DEFAULT_CONTROLS);
  }
}

export function saveControls(layout: ControlLayout): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
  } catch {
    // Private mode or a full storage quota: the layout still applies this session.
  }
}

export interface SettingsPanel {
  element: HTMLElement;
  setOpen(open: boolean, restoreFocusTo?: HTMLElement | null): void;
  isOpen(): boolean;
  sync(layout: ControlLayout): void;
}

export function createSettings(
  initial: ControlLayout,
  onChange: (layout: ControlLayout) => void,
  onClose: () => void,
): SettingsPanel {
  let layout = cloneLayout(initial);
  let open = false;
  let dragging: { side: StickSide; pointerId: number } | null = null;
  let restoreFocus: HTMLElement | null = null;

  const element = document.createElement('aside');
  element.id = 'settings';
  element.className = 'settings';
  element.hidden = true;
  element.tabIndex = -1;
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-modal', 'true');
  element.setAttribute('aria-label', 'Impostazioni controlli');
  const focusTrap: FocusTrap = createFocusTrap(element);

  const head = document.createElement('div');
  head.className = 'lab-head';
  const title = document.createElement('h2');
  title.className = 'lab-title';
  title.textContent = 'Controlli';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'lab-close';
  close.setAttribute('aria-label', 'Chiudi impostazioni controlli');
  close.textContent = '✕';
  close.addEventListener('click', () => onClose());
  head.append(title, close);

  const body = document.createElement('div');
  body.className = 'lab-body';
  element.append(head, body);

  function group(label: string, children: HTMLElement[]): HTMLElement {
    const wrapper = document.createElement('div');
    wrapper.className = 'lab-group';
    const caption = document.createElement('span');
    caption.className = 'lab-label';
    caption.textContent = label;
    wrapper.append(caption, ...children);
    return wrapper;
  }

  function choice(label: string, onClick: () => void): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', onClick);
    return button;
  }

  const modeRow = document.createElement('div');
  modeRow.className = 'seg';
  const dynamicButton = choice('Dinamici', () => {
    const next = cloneLayout(layout);
    next.dynamic = true;
    commit(next);
  });
  const fixedButton = choice('Fissi', () => {
    const next = cloneLayout(layout);
    next.dynamic = false;
    commit(next);
  });
  modeRow.append(dynamicButton, fixedButton);

  const sideRow = document.createElement('div');
  sideRow.className = 'seg';
  const standardButton = choice('Standard', () => {
    const next = cloneLayout(layout);
    next.inverted = false;
    commit(next);
  });
  const invertedButton = choice('Invertiti', () => {
    const next = cloneLayout(layout);
    next.inverted = true;
    commit(next);
  });
  sideRow.append(standardButton, invertedButton);

  const roleNote = document.createElement('p');
  roleNote.className = 'settings-note';

  const preview = document.createElement('div');
  preview.className = 'layout-preview';

  const pads: Record<StickSide, { root: HTMLElement; label: HTMLElement }> = {
    left: { root: document.createElement('div'), label: document.createElement('span') },
    right: { root: document.createElement('div'), label: document.createElement('span') },
  };

  for (const side of ['left', 'right'] as const) {
    const pad = pads[side].root;
    pad.className = 'layout-pad';
    pad.tabIndex = 0;
    pad.dataset.side = side;
    pads[side].label.textContent = '';
    pad.append(pads[side].label);
    pad.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      // preventDefault stops text selection and also the implicit focus: take it
      // explicitly so the arrow keys keep working after a drag.
      pad.focus();
      dragging = { side, pointerId: event.pointerId };
      pad.setPointerCapture(event.pointerId);
      dragTo(side, event.clientX, event.clientY);
    });
    pad.addEventListener('pointermove', (event) => {
      if (dragging?.pointerId === event.pointerId) dragTo(side, event.clientX, event.clientY);
    });
    const end = (event: PointerEvent): void => {
      if (dragging?.pointerId === event.pointerId) dragging = null;
    };
    pad.addEventListener('pointerup', end);
    pad.addEventListener('pointercancel', end);
    pad.addEventListener('keydown', (event) => {
      const step = event.shiftKey ? 0.06 : 0.02;
      let dx = 0;
      let dy = 0;
      if (event.key === 'ArrowLeft') dx = -step;
      else if (event.key === 'ArrowRight') dx = step;
      else if (event.key === 'ArrowUp') dy = -step;
      else if (event.key === 'ArrowDown') dy = step;
      if (dx === 0 && dy === 0) return;
      event.preventDefault();
      const next = cloneLayout(layout);
      const home = next[side];
      next[side] = clampStick(home.x + dx, home.y + dy);
      commit(next);
    });
    preview.append(pad);
  }

  const hint = document.createElement('p');
  hint.className = 'settings-note';
  hint.textContent =
    'Trascina i due stick (o usa le frecce): la posizione conta con gli stick Fissi. In Dinamici lo stick nasce sotto il pollice; la posizione resta salvata per quando passi a Fissi.';

  const resetRow = document.createElement('div');
  resetRow.className = 'lab-actions';
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.textContent = 'Ripristina posizioni';
  reset.addEventListener('click', () => {
    const next = cloneLayout(layout);
    next.left = { ...DEFAULT_CONTROLS.left };
    next.right = { ...DEFAULT_CONTROLS.right };
    commit(next);
  });
  resetRow.append(reset);

  const attackNote = document.createElement('p');
  attackNote.className = 'settings-note';
  attackNote.textContent =
    'Lo stick di mira attiva anche l’attacco: puntalo fuori dal centro e tienilo così per ripetere il fendente. La mira resta manuale, nessun aggancio al bersaglio.';

  body.append(
    group('Modalità stick', [
      modeRow,
      note('Dinamici: lo stick nasce sotto il pollice. Fissi: resta nella posizione scelta.'),
    ]),
    group('Lati', [sideRow, roleNote]),
    group('Posizione', [preview, hint, resetRow]),
    attackNote,
  );

  function note(text: string): HTMLElement {
    const paragraph = document.createElement('p');
    paragraph.className = 'settings-note';
    paragraph.textContent = text;
    return paragraph;
  }

  function commit(next: ControlLayout): void {
    layout = cloneLayout(next);
    onChange(cloneLayout(layout));
    render();
  }

  function dragTo(side: StickSide, clientX: number, clientY: number): void {
    const rect = preview.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    const next = cloneLayout(layout);
    next[side] = clampStick((clientX - rect.left) / rect.width, (clientY - rect.top) / rect.height);
    commit(next);
  }

  function placePad(pad: HTMLElement, x: number, y: number): void {
    pad.style.left = `${(x * 100).toFixed(2)}%`;
    pad.style.top = `${(y * 100).toFixed(2)}%`;
  }

  function describe(side: StickSide, role: string, home: { x: number; y: number }): string {
    return `Stick ${side === 'left' ? 'sinistro' : 'destro'}, ${role}, ${Math.round(home.x * 100)} per cento da sinistra, ${Math.round(home.y * 100)} per cento dall'alto. Frecce per spostare.`;
  }

  function render(): void {
    dynamicButton.setAttribute('aria-pressed', String(layout.dynamic));
    fixedButton.setAttribute('aria-pressed', String(!layout.dynamic));
    standardButton.setAttribute('aria-pressed', String(!layout.inverted));
    invertedButton.setAttribute('aria-pressed', String(layout.inverted));

    roleNote.textContent = layout.inverted
      ? 'Movimento a destra, mira e attacco a sinistra.'
      : 'Movimento a sinistra, mira e attacco a destra.';

    for (const side of ['left', 'right'] as const) {
      const role = roleForSide(side, layout.inverted);
      const home = layout[side];
      placePad(pads[side].root, home.x, home.y);
      pads[side].root.dataset.role = role;
      pads[side].label.textContent = role === 'move' ? 'Muovi' : 'Mira';
      pads[side].root.setAttribute(
        'aria-label',
        describe(side, role === 'move' ? 'movimento' : 'mira e attacco', home),
      );
    }
  }

  function setOpen(next: boolean, restoreFocusTo: HTMLElement | null = null): void {
    if (next) {
      if (restoreFocusTo instanceof HTMLElement) restoreFocus = restoreFocusTo;
      else if (!restoreFocus && document.activeElement instanceof HTMLElement) restoreFocus = document.activeElement;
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
      dragging = null;
      const target = restoreFocus;
      restoreFocus = null;
      target?.focus();
      window.setTimeout(() => {
        target?.focus();
      }, 0);
    }
    document.getElementById('controlsToggle')?.setAttribute('aria-expanded', String(open));
  }

  render();

  return {
    element,
    setOpen,
    isOpen: () => open,
    sync(next: ControlLayout): void {
      layout = cloneLayout(next);
      if (open) render();
    },
  };
}
