/**
 * Hub entry screen. It is a real state, not a splash: the hero stands on the
 * dais until the player chooses "Entra nell'arena", and every control below
 * either changes the scene or navigates to a working presentation profile.
 *
 * The play action is also where competitive discipline becomes visible: while
 * an abandonment penalty is running the action stays disabled and shows the
 * real countdown, straight from the same record the match writes.
 */

import { formatWait } from '../core/penalties';

export interface Hub {
  element: HTMLElement;
  setOpen(open: boolean): void;
  isOpen(): boolean;
  /** Real penalty state: remaining block, strike count and next wait. */
  setPenalty(state: HubPenaltyState): void;
}

export interface HubPenaltyState {
  remainingMs: number;
  strikes: number;
  nextMinutes: number;
}

interface HubCallbacks {
  onPlay(): void;
  onCharacter(): void;
  onControls(): void;
  onArmory(): void;
  onFullscreen(): void;
  onInstall(): void;
}

export function createHub(callbacks: HubCallbacks): Hub {
  let open = true;

  const element = document.createElement('section');
  element.id = 'hub';
  element.className = 'hub';
  element.setAttribute('aria-label', 'Hub di gioco');

  const panel = document.createElement('div');
  panel.className = 'hub-panel';

  const eyebrow = document.createElement('p');
  eyebrow.className = 'hub-eyebrow';
  eyebrow.textContent = 'Mappa competitiva · Emberhold';

  const title = document.createElement('h1');
  title.className = 'hub-title';
  title.textContent = 'ProjectGame';

  const tagline = document.createElement('p');
  tagline.className = 'hub-tagline';
  tagline.textContent = '4v4 tattico su Emberhold · mira manuale';

  const menu = document.createElement('nav');
  menu.className = 'hub-menu';
  menu.setAttribute('aria-label', 'Azioni hub');

  function action(index: string, label: string, primary: boolean, onClick: () => void): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = primary ? 'hub-action primary' : 'hub-action';

    const number = document.createElement('span');
    number.className = 'hub-index';
    number.textContent = index;

    const text = document.createElement('span');
    text.className = 'hub-label';
    text.textContent = label;

    const arrow = document.createElement('span');
    arrow.className = 'hub-arrow';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '→';

    button.append(number, text, arrow);
    button.addEventListener('click', onClick);
    return button;
  }

  const play = action('01', 'Avvia partita 4v4', true, () => callbacks.onPlay());
  play.setAttribute('aria-label', 'Avvia la partita 4v4 su Emberhold');
  play.title = 'Clicca per iniziare la simulazione 4v4';
  const playLabel = play.querySelector('.hub-label') as HTMLElement;

  const penaltyLine = document.createElement('p');
  penaltyLine.className = 'hub-penalty';
  penaltyLine.hidden = true;

  const character = action('02', 'Personaggio', false, () => callbacks.onCharacter());
  const armory = action('03', 'Armeria', false, () => callbacks.onArmory());
  const fullscreen = action('04', 'Schermo intero', false, () => callbacks.onFullscreen());
  const controls = action('05', 'Controlli', false, () => callbacks.onControls());
  const install = action('06', 'Aggiungi alla Home', false, () => callbacks.onInstall());
  install.setAttribute('aria-label', 'Aggiungi ProjectGame alla schermata Home per giocare');
  install.title = "Richiede l'installazione dell'app per poter giocare";

  const secondary = document.createElement('div');
  secondary.className = 'hub-secondary';
  secondary.append(character, armory, fullscreen, controls, install);
  menu.append(play, penaltyLine, secondary);

  const foot = document.createElement('p');
  foot.className = 'hub-foot';
  foot.textContent = 'Aggiungi alla Home per giocare · Invio avvia · C personaggio';

  const top = document.createElement('div');
  top.className = 'hub-top';
  top.append(eyebrow, title, tagline);

  const bottom = document.createElement('div');
  bottom.className = 'hub-bottom';
  bottom.append(menu, foot);

  panel.append(top, bottom);
  element.append(panel);

  let blocked = false;
  let line = '';

  function setOpen(next: boolean): void {
    open = next;
    element.hidden = !next;
  }

  function setPenalty(state: HubPenaltyState): void {
    const isBlocked = state.remainingMs > 0;
    if (isBlocked !== blocked) {
      blocked = isBlocked;
      play.disabled = isBlocked;
      play.title = isBlocked ? 'Penalità attiva: attendi la fine del blocco' : 'Clicca per iniziare la simulazione 4v4';
    }

    if (isBlocked) {
      const wait = formatWait(state.remainingMs);
      const label = `Rientro disponibile tra ${wait}`;
      if (playLabel.textContent !== label) {
        playLabel.textContent = label;
        play.setAttribute('aria-label', `Rientro disponibile tra ${wait}`);
      }
    } else if (playLabel.textContent !== 'Avvia partita 4v4') {
      playLabel.textContent = 'Avvia partita 4v4';
      play.setAttribute('aria-label', 'Avvia la partita 4v4 su Emberhold');
    }

    const next = isBlocked
      ? `Penalità attiva · serie abbandoni ${state.strikes} · prossimo abbandono ${state.nextMinutes} min`
      : state.strikes > 0
        ? `Abbandoni registrati: ${state.strikes} · il prossimo costa ${state.nextMinutes} min`
        : '';
    if (next !== line) {
      line = next;
      penaltyLine.textContent = next;
      penaltyLine.hidden = next === '';
    }
  }

  setOpen(true);

  return {
    element,
    setOpen,
    isOpen: () => open,
    setPenalty,
  };
}
