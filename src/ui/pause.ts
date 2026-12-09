/**
 * In-match menu: the always-available way back. The menu does NOT pause the
 * simulation or the AFK clock; it only blocks player input and covers the
 * view. It opens settings/controls or leaves the match — and the leave step
 * always asks for confirmation first. In a competitive match the confirmation
 * states the wait the abandonment will cost, from the discipline service.
 */

import { formatWait, describePenalty, penaltyMinutesForStrike } from '../core/penalties';
import { createFocusTrap, type FocusTrap } from './focusTrap';

export interface PauseMenu {
  element: HTMLElement;
  setOpen(open: boolean): void;
  isOpen(): boolean;
  isConfirming(): boolean;
  backToMenu(): void;
  /** Live match line: round, clock, side. */
  setInfo(text: string): void;
}

export interface PauseMenuCallbacks {
  onResume(): void;
  onSettings(): void;
  onControls(): void;
  onAbandon(): void;
  /** Penalty preview for *this* abandon: already-registered strikes and its wait. */
  penalty(): { strikes: number; minutes: number };
}

export function createPauseMenu(callbacks: PauseMenuCallbacks): PauseMenu {
  let open = false;
  let confirming = false;

  const element = document.createElement('div');
  element.id = 'pauseMenu';
  element.className = 'pause';
  element.hidden = true;

  const scrim = document.createElement('div');
  scrim.className = 'pause-scrim';
  scrim.addEventListener('pointerdown', () => callbacks.onResume());

  const panel = document.createElement('section');
  panel.className = 'pause-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', 'Menu partita');

  /* ------------------------------------------------------------- main view */

  const menuView = document.createElement('div');
  menuView.className = 'pause-view';

  const head = document.createElement('header');
  head.className = 'pause-head';
  const eyebrow = document.createElement('p');
  eyebrow.className = 'pause-eyebrow';
  eyebrow.textContent = 'Emberhold · Competitiva';
  const title = document.createElement('h2');
  title.className = 'pause-title';
  title.textContent = 'Partita in corso';
  const info = document.createElement('p');
  info.className = 'pause-info';
  info.textContent = 'Round 1';
  head.append(eyebrow, title, info);

  const actions = document.createElement('div');
  actions.className = 'pause-actions';

  function action(label: string, variant: 'primary' | 'default' | 'danger', onClick: () => void): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pause-action';
    if (variant === 'primary') button.classList.add('primary');
    if (variant === 'danger') button.classList.add('danger');
    button.textContent = label;
    button.addEventListener('click', onClick);
    return button;
  }

  const resume = action('Riprendi', 'primary', () => callbacks.onResume());
  const settings = action('Impostazioni', 'default', () => callbacks.onSettings());
  const controls = action('Controlli', 'default', () => callbacks.onControls());
  const leave = action('Abbandona partita', 'danger', () => showConfirm());
  actions.append(resume, settings, controls, leave);

  const foot = document.createElement('p');
  foot.className = 'pause-foot';
  foot.textContent =
    'La partita continua mentre il menu è aperto: timer e controllo inattività restano attivi.';

  menuView.append(head, actions, foot);

  /* ---------------------------------------------------------- confirm view */

  const confirmView = document.createElement('div');
  confirmView.className = 'pause-view pause-confirm';
  confirmView.hidden = true;

  const confirmHead = document.createElement('header');
  confirmHead.className = 'pause-head';
  const confirmEyebrow = document.createElement('p');
  confirmEyebrow.className = 'pause-eyebrow';
  confirmEyebrow.textContent = 'Conferma necessaria';
  const confirmTitle = document.createElement('h2');
  confirmTitle.className = 'pause-title';
  confirmTitle.textContent = 'Abbandonare la partita?';
  const confirmBody = document.createElement('p');
  confirmBody.className = 'pause-info';
  confirmBody.textContent =
    'Sei in una partita competitiva. Uscire ora conta come abbandono e verrà registrato.';
  confirmHead.append(confirmEyebrow, confirmTitle, confirmBody);

  const warning = document.createElement('div');
  warning.className = 'pause-warning';
  const warningTitle = document.createElement('strong');
  warningTitle.className = 'pause-warning-title';
  const warningBody = document.createElement('p');
  warningBody.className = 'pause-warning-body';
  const ladder = document.createElement('p');
  ladder.className = 'pause-ladder';
  ladder.textContent = 'Serie abbandoni: 1° gratis · 2° 5 min · 3° 10 min · 4° 20 min · poi raddoppia';
  warning.append(warningTitle, warningBody, ladder);

  const confirmActions = document.createElement('div');
  confirmActions.className = 'pause-actions pause-actions-confirm';
  const stay = action('Resta in partita', 'primary', () => backToMenu());
  const abandon = action('Abbandona', 'danger', () => callbacks.onAbandon());
  confirmActions.append(stay, abandon);

  confirmView.append(confirmHead, warning, confirmActions);

  panel.append(menuView, confirmView);
  element.append(scrim, panel);

  const focusTrap: FocusTrap = createFocusTrap(panel);

  function refreshPenalty(): void {
    const preview = callbacks.penalty();
    const next = penaltyMinutesForStrike(preview.strikes + 2);
    if (preview.minutes <= 0) {
      warning.dataset.tone = 'clear';
      warningTitle.textContent = 'Nessuna penalità per questa uscita';
      warningBody.textContent =
        'È il tuo primo abbandono. Il prossimo costerà ' + describePenalty(next) + '.';
    } else {
      warning.dataset.tone = 'penalty';
      warningTitle.textContent = describePenalty(preview.minutes);
      warningBody.textContent =
        'Abbandoni già registrati: ' +
        preview.strikes +
        '. Il prossimo abbandono costerà ' +
        describePenalty(next) +
        '.';
    }
    abandon.textContent = preview.minutes > 0 ? `Abbandona · ${preview.minutes} min` : 'Abbandona';
  }

  function showConfirm(): void {
    confirming = true;
    menuView.hidden = true;
    confirmView.hidden = false;
    refreshPenalty();
    window.setTimeout(() => stay.focus(), 0);
  }

  function backToMenu(): void {
    confirming = false;
    confirmView.hidden = true;
    menuView.hidden = false;
    window.setTimeout(() => leave.focus(), 0);
  }

  function setOpen(next: boolean): void {
    if (next === open) return;
    open = next;
    element.hidden = !next;
    if (next) {
      backToMenu();
      focusTrap.activate();
      window.setTimeout(() => resume.focus(), 0);
    } else {
      confirming = false;
      confirmView.hidden = true;
      menuView.hidden = false;
      focusTrap.deactivate();
    }
  }

  return {
    element,
    setOpen,
    isOpen: () => open,
    isConfirming: () => confirming,
    backToMenu,
    setInfo: (text: string) => {
      if (info.textContent !== text) info.textContent = text;
    },
  };
}

export interface AfkWarning {
  element: HTMLElement;
  /** Seconds left before removal, or null to hide the warning. */
  setRemaining(seconds: number | null): void;
}

/**
 * AFK warning strip. It is not a fake nudge: when the countdown reaches zero
 * the match is left and the same abandonment penalty is registered.
 */
export function createAfkWarning(onReturn: () => void): AfkWarning {
  const element = document.createElement('div');
  element.className = 'afk-warning';
  element.hidden = true;
  element.setAttribute('role', 'alert');
  let shown: number | null = null;

  const label = document.createElement('span');
  label.className = 'afk-label';
  label.textContent = 'Inattività rilevata';

  const time = document.createElement('span');
  time.className = 'afk-time';

  const here = document.createElement('button');
  here.type = 'button';
  here.className = 'afk-return';
  here.textContent = 'Sono qui';
  here.addEventListener('click', onReturn);

  element.append(label, time, here);

  return {
    element,
    setRemaining(seconds: number | null): void {
      if (seconds === shown) return;
      shown = seconds;
      if (seconds === null) {
        element.hidden = true;
        return;
      }
      element.hidden = false;
      time.textContent = `Rientro in hub tra ${formatWait(seconds * 1000)}`;
    },
  };
}
