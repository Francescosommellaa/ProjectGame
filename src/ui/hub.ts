/**
 * Hub entry screen. It is a real state, not a splash: the hero stands on the
 * dais until the player chooses "Entra nell'arena", and every control below
 * either changes the scene or navigates to a working presentation profile.
 */

export interface Hub {
  element: HTMLElement;
  setOpen(open: boolean): void;
  isOpen(): boolean;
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
  const armory = action('03', 'Armeria', false, () => callbacks.onArmory());
  const fullscreen = action('04', 'Schermo intero', false, () => callbacks.onFullscreen());
  const controls = action('05', 'Controlli', false, () => callbacks.onControls());
  const install = action('06', 'Aggiungi alla Home', false, () => callbacks.onInstall());
  install.setAttribute('aria-label', 'Aggiungi ProjectGame alla schermata Home per giocare');
  install.title = 'Richiede l\'installazione dell\'app per poter giocare';
  menu.append(play, character, armory, fullscreen, controls, install);

  const foot = document.createElement('p');
  foot.className = 'hub-foot';
  foot.textContent =
    'Per giocare devi aggiungere ProjectGame alla schermata Home. Simulazione 4v4: tu + 3 bot alleati contro 4 difensori, respawn attivo. Clicca “Avvia partita 4v4” (o premi Invio) per iniziare · C per il personaggio · Controlli per invertire o spostare gli stick';

  panel.append(eyebrow, title, lede, menu, foot);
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
