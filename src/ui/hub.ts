/**
 * Hub entry screen (D21).
 *
 * A game menu, not a web page: the hero owns the centre, the profile sits top
 * left, settings top right, the preparation actions on a side rail and the play
 * action bottom right. No numbering, no technical instructions, no duplicate
 * action. Every button opens a real existing screen.
 */

import { formatWait } from '../core/penalties';

export interface HubPenaltyState {
  remainingMs: number;
  strikes: number;
  nextMinutes: number;
}

export interface Hub {
  element: HTMLElement;
  setOpen(open: boolean): void;
  isOpen(): boolean;
  setPenalty(state: HubPenaltyState): void;
  setNotice(text: string): void;
}

interface HubCallbacks {
  onPlay(): void;
  onCharacter(): void;
  onControls(): void;
  onArmory(): void;
  onSettings(): void;
}

export function createHub(callbacks: HubCallbacks): Hub {
  let open = true;
  let blocked = false;
  let line = '';

  const element = document.createElement('section');
  element.id = 'hub';
  element.className = 'hub';
  element.setAttribute('aria-label', 'Hub di gioco');

  /* ------------------------------------------------------------- profile */

  const profile = document.createElement('div');
  profile.className = 'hub-profile';
  profile.setAttribute('aria-label', 'Profilo locale');
  const avatar = document.createElement('span');
  avatar.className = 'hub-avatar';
  avatar.textContent = 'P';
  avatar.setAttribute('aria-hidden', 'true');
  const profileText = document.createElement('div');
  const profileLabel = document.createElement('span');
  profileLabel.className = 'hub-profile-label';
  profileLabel.textContent = 'Profilo locale';
  const profileName = document.createElement('strong');
  profileName.className = 'hub-profile-name';
  profileName.textContent = 'Operatore';
  const profileNote = document.createElement('span');
  profileNote.className = 'hub-profile-note';
  profileNote.textContent = 'Sessione di test · bot';
  profileText.append(profileLabel, profileName, profileNote);
  profile.append(avatar, profileText);

  /* -------------------------------------------------------------- brand */

  const brand = document.createElement('div');
  brand.className = 'hub-brand';
  const brandName = document.createElement('span');
  brandName.className = 'hub-brand-name';
  brandName.textContent = 'ProjectGame';
  const brandMode = document.createElement('span');
  brandMode.className = 'hub-brand-mode';
  brandMode.textContent = 'Cerca e Distruggi 4v4';
  brand.append(brandName, brandMode);

  /* ------------------------------------------------------------ settings */

  const settings = document.createElement('button');
  settings.type = 'button';
  settings.className = 'hub-settings';
  settings.setAttribute('aria-label', 'Apri impostazioni');
  settings.innerHTML =
    '<span class="hub-gear" aria-hidden="true">⚙</span><span>Impostazioni</span>';
  settings.addEventListener('click', () => callbacks.onSettings());

  /* --------------------------------------------------------------- rail */

  const rail = document.createElement('nav');
  rail.className = 'hub-rail';
  rail.setAttribute('aria-label', 'Preparazione');

  function railAction(label: string, hint: string, onClick: () => void): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'hub-rail-action';
    const title = document.createElement('strong');
    title.textContent = label;
    const note = document.createElement('span');
    note.textContent = hint;
    button.append(title, note);
    button.addEventListener('click', onClick);
    return button;
  }

  rail.append(
    railAction('Personaggio', 'Aspetto e corporatura', () => callbacks.onCharacter()),
    railAction('Armeria', 'Armi e scudi', () => callbacks.onArmory()),
    railAction('Controlli', 'Stick e sensibilità', () => callbacks.onControls()),
  );

  /* ---------------------------------------------------------------- play */

  const playBlock = document.createElement('div');
  playBlock.className = 'hub-play-block';

  const mode = document.createElement('div');
  mode.className = 'hub-mode-card';
  const modeLabel = document.createElement('span');
  modeLabel.className = 'hub-mode-label';
  modeLabel.textContent = 'Modalità';
  const modeName = document.createElement('strong');
  modeName.className = 'hub-mode-name';
  modeName.textContent = 'Cerca e Distruggi 4v4';
  const mapName = document.createElement('span');
  mapName.className = 'hub-map-name';
  mapName.textContent = 'Mappa · Emberhold';
  mode.append(modeLabel, modeName, mapName);

  const notice = document.createElement('p');
  notice.className = 'hub-notice';
  notice.hidden = true;

  const penaltyLine = document.createElement('p');
  penaltyLine.className = 'hub-penalty';
  penaltyLine.hidden = true;

  const play = document.createElement('button');
  play.type = 'button';
  play.className = 'hub-play';
  play.setAttribute('aria-label', 'Cerca una partita 4v4 su Emberhold');
  const playLabel = document.createElement('span');
  playLabel.className = 'hub-play-label';
  playLabel.textContent = 'Gioca';
  const playNote = document.createElement('span');
  playNote.className = 'hub-play-note';
  playNote.textContent = 'Test locale · 7 bot';
  play.append(playLabel, playNote);
  play.addEventListener('click', () => {
    if (!blocked) callbacks.onPlay();
  });

  playBlock.append(mode, notice, penaltyLine, play);

  element.append(profile, brand, settings, rail, playBlock);

  function setOpen(next: boolean): void {
    open = next;
    element.hidden = !next;
  }

  function setPenalty(state: HubPenaltyState): void {
    const isBlocked = state.remainingMs > 0;
    if (isBlocked !== blocked) {
      blocked = isBlocked;
      play.disabled = isBlocked;
      play.setAttribute(
        'aria-label',
        isBlocked ? 'Penalità attiva: attendi la fine del blocco' : 'Cerca una partita 4v4 su Emberhold',
      );
    }

    if (isBlocked) {
      const wait = formatWait(state.remainingMs);
      if (playLabel.textContent !== wait) playLabel.textContent = wait;
      if (playNote.textContent !== 'Rientro bloccato') playNote.textContent = 'Rientro bloccato';
    } else {
      if (playLabel.textContent !== 'Gioca') playLabel.textContent = 'Gioca';
      if (playNote.textContent !== 'Test locale · 7 bot') playNote.textContent = 'Test locale · 7 bot';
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

  function setNotice(text: string): void {
    notice.textContent = text;
    notice.hidden = text === '';
  }

  setOpen(true);

  return {
    element,
    setOpen,
    isOpen: () => open,
    setPenalty,
    setNotice,
  };
}
