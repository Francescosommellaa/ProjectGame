/**
 * Hub entry screen. It is a real state, not a splash: the hero stands on the
 * dais until the player chooses "Entra nell'arena", and every control below
 * either changes the scene or navigates to a working presentation profile.
 */

import type { VisualMode } from '../core/config';

export interface Hub {
  element: HTMLElement;
  setOpen(open: boolean): void;
  isOpen(): boolean;
}

interface HubCallbacks {
  onPlay(): void;
  onCharacter(): void;
  onControls(): void;
}

export function createHub(mode: VisualMode, callbacks: HubCallbacks): Hub {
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

  const lede = document.createElement('p');
  lede.className = 'hub-lede';
  lede.textContent =
    'Partita 4v4 su Emberhold: tu + 3 bot in squadra contro 4 difensori, con A, B, mid, corsie, rotazioni e cespugli. Camera fissa, mira solo manuale, nessun auto-aim.';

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
  const character = action('02', 'Personaggio', false, () => callbacks.onCharacter());
  const controls = action('03', 'Controlli', false, () => callbacks.onControls());
  menu.append(play, character, controls);

  const modeRow = document.createElement('div');
  modeRow.className = 'hub-mode';

  const modeLabel = document.createElement('span');
  modeLabel.className = 'hub-mode-label';
  modeLabel.textContent = 'Presentazione';

  const modeOptions = document.createElement('div');
  modeOptions.className = 'hub-mode-options';
  for (const id of ['pve', 'pvp'] as const) {
    const link = document.createElement('a');
    link.href = `?mode=${id}`;
    link.textContent = id === 'pve' ? 'PvE' : 'PvP';
    link.setAttribute('aria-label', id === 'pve' ? 'Presentazione PvE' : 'Presentazione PvP');
    if (id === mode) link.setAttribute('aria-current', 'page');
    modeOptions.append(link);
  }
  modeRow.append(modeLabel, modeOptions);

  const foot = document.createElement('p');
  foot.className = 'hub-foot';
  foot.textContent =
    'Simulazione 4v4: tu + 3 bot alleati contro 4 difensori, respawn attivo. Clicca “Avvia partita 4v4” (o premi Invio) per iniziare · C per il personaggio · Controlli per invertire o spostare gli stick';

  panel.append(eyebrow, title, lede, menu, modeRow, foot);
  element.append(panel);

  function setOpen(next: boolean): void {
    open = next;
    element.hidden = !next;
  }

  setOpen(true);

  return {
    element,
    setOpen,
    isOpen: () => open,
  };
}
