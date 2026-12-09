/**
 * Screens for the session lifecycle (D21).
 *
 * These elements only render a `SessionSnapshot`. They own no countdown: the
 * session machine ticks and the snapshot carries every remaining time. Buttons
 * emit callbacks; the shell decides whether the action is legal.
 */

import { formatWait } from '../core/penalties';
import type { SessionSnapshot } from '../core/session';

export interface SessionScreens {
  matchmaking: HTMLElement;
  acceptance: HTMLElement;
  warmup: HTMLElement;
  presentation: HTMLElement;
  reconnecting: HTMLElement;
  render(snapshot: SessionSnapshot): void;
  setCharacterLabel(text: string): void;
}

export interface SessionScreenCallbacks {
  onCancel(): void;
  onAccept(): void;
  onReady(): void;
}

const TEAM_LABEL = { alpha: 'Attaccanti', bravo: 'Difensori' } as const;

function button(label: string, className: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = className;
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

export function createSessionScreens(
  callbacks: SessionScreenCallbacks,
  mapPreview: HTMLElement,
): SessionScreens {
  let characterLabel = 'Personaggio personalizzato';

  /* ------------------------------------------------------------ matchmaking */

  const matchmaking = document.createElement('section');
  matchmaking.className = 'session-screen matchmaking-screen';
  matchmaking.dataset.session = 'matchmaking';
  matchmaking.hidden = true;

  const searchHead = document.createElement('div');
  const searchEyebrow = document.createElement('p');
  searchEyebrow.className = 'session-eyebrow';
  searchEyebrow.textContent = 'Ricerca partita';
  const searchTitle = document.createElement('h1');
  searchTitle.className = 'session-title';
  searchTitle.textContent = 'In ricerca';
  const searchMode = document.createElement('p');
  searchMode.className = 'session-sub';
  searchHead.append(searchEyebrow, searchTitle, searchMode);

  const searchBody = document.createElement('div');
  searchBody.className = 'search-body';
  const searchTimer = document.createElement('strong');
  searchTimer.className = 'search-timer';
  searchTimer.textContent = '0:00';
  const searchStatus = document.createElement('p');
  searchStatus.className = 'search-status';
  searchStatus.textContent = 'Preparazione della sessione di test…';
  const searchTest = document.createElement('p');
  searchTest.className = 'session-test-tag';
  searchTest.textContent = 'Sessione di test locale · avversari bot';
  searchBody.append(searchTimer, searchStatus, searchTest);

  const cancel = button('Annulla ricerca', 'session-primary ghost', () => callbacks.onCancel());
  matchmaking.append(searchHead, searchBody, cancel);

  /* -------------------------------------------------------------- acceptance */

  const acceptance = document.createElement('section');
  acceptance.className = 'session-screen acceptance-screen';
  acceptance.dataset.session = 'acceptance';
  acceptance.hidden = true;

  const acceptHead = document.createElement('div');
  const acceptEyebrow = document.createElement('p');
  acceptEyebrow.className = 'session-eyebrow';
  acceptEyebrow.textContent = 'Partita trovata';
  const acceptTitle = document.createElement('h1');
  acceptTitle.className = 'session-title';
  acceptTitle.textContent = 'Conferma la partita';
  const acceptSub = document.createElement('p');
  acceptSub.className = 'session-sub';
  acceptHead.append(acceptEyebrow, acceptTitle, acceptSub);

  const acceptCountdown = document.createElement('strong');
  acceptCountdown.className = 'accept-countdown';
  acceptCountdown.textContent = '15';

  const slots = document.createElement('div');
  slots.className = 'accept-grid';
  const slotNodes = new Map<string, HTMLElement>();
  for (const p of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const slot = document.createElement('div');
    slot.className = 'accept-slot';
    slot.dataset.slot = String(p);
    const dot = document.createElement('span');
    dot.className = 'accept-dot';
    const name = document.createElement('span');
    name.className = 'accept-name';
    name.textContent = '—';
    const tag = document.createElement('span');
    tag.className = 'accept-tag';
    slot.append(dot, name, tag);
    slots.append(slot);
    slotNodes.set(String(p), slot);
  }

  const acceptActions = document.createElement('div');
  acceptActions.className = 'accept-actions';
  const acceptButton = button('Accetta', 'session-primary', () => callbacks.onAccept());
  const waiting = document.createElement('p');
  waiting.className = 'accept-waiting';
  waiting.textContent = 'In attesa degli altri partecipanti…';
  waiting.hidden = true;
  acceptActions.append(acceptButton, waiting);
  const acceptTest = document.createElement('p');
  acceptTest.className = 'session-test-tag';
  acceptTest.textContent = 'Sessione di test locale · le conferme dei bot sono simulate';
  acceptance.append(acceptHead, acceptCountdown, slots, acceptActions, acceptTest);

  /* ----------------------------------------------------------------- warm-up */

  const warmup = document.createElement('section');
  warmup.className = 'warmup-bar';
  warmup.hidden = true;
  const warmupHead = document.createElement('div');
  warmupHead.className = 'warmup-head';
  const warmupTitle = document.createElement('p');
  warmupTitle.className = 'warmup-title';
  warmupTitle.textContent = 'Riscaldamento';
  const warmupTimer = document.createElement('span');
  warmupTimer.className = 'warmup-timer';
  warmupHead.append(warmupTitle, warmupTimer);
  const warmupStatus = document.createElement('p');
  warmupStatus.className = 'warmup-status';
  const warmupPips = document.createElement('div');
  warmupPips.className = 'warmup-pips';
  const readyButton = button('Pronto', 'warmup-ready', () => callbacks.onReady());
  warmup.append(warmupHead, warmupStatus, warmupPips, readyButton);

  /* ---------------------------------------------------------- presentation */

  const presentation = document.createElement('section');
  presentation.className = 'team-presentation';
  presentation.hidden = true;
  const presHead = document.createElement('div');
  presHead.className = 'presentation-head';
  const presEyebrow = document.createElement('p');
  presEyebrow.className = 'session-eyebrow';
  presEyebrow.textContent = 'Schieramento';
  const presTitle = document.createElement('h1');
  presTitle.className = 'presentation-title';
  const presMode = document.createElement('p');
  presMode.className = 'session-sub';
  presHead.append(presEyebrow, presTitle, presMode);

  const presBody = document.createElement('div');
  presBody.className = 'presentation-body';
  const teamAlpha = document.createElement('div');
  teamAlpha.className = 'presentation-team alpha';
  const teamBravo = document.createElement('div');
  teamBravo.className = 'presentation-team bravo';
  const center = document.createElement('div');
  center.className = 'presentation-center';
  center.append(mapPreview);
  presBody.append(teamAlpha, center, teamBravo);

  const presTimer = document.createElement('div');
  presTimer.className = 'presentation-timer';
  const presBar = document.createElement('i');
  presTimer.append(presBar);
  presentation.append(presHead, presBody, presTimer);

  /* ---------------------------------------------------------- reconnecting */

  const reconnecting = document.createElement('section');
  reconnecting.className = 'session-screen reconnect-screen';
  reconnecting.hidden = true;
  const reconnectTitle = document.createElement('h1');
  reconnectTitle.className = 'session-title';
  reconnectTitle.textContent = 'Riconnessione';
  const reconnectBody = document.createElement('p');
  reconnectBody.className = 'session-sub';
  reconnectBody.textContent =
    'La sessione locale non può riprendere la partita. Se era competitiva, l’interruzione viene registrata una sola volta.';
  const reconnectSpin = document.createElement('div');
  reconnectSpin.className = 'reconnect-spin';
  reconnecting.append(reconnectSpin, reconnectTitle, reconnectBody);

  /* --------------------------------------------------------------- render */

  function slotKey(index: number): string {
    return String(index + 1);
  }

  function render(snapshot: SessionSnapshot): void {
    const nowText = formatWait(snapshot.searchElapsedMs);
    matchmaking.hidden = snapshot.state !== 'MATCHMAKING' && snapshot.state !== 'MATCH_FOUND';
    acceptance.hidden = snapshot.state !== 'ACCEPTANCE';
    warmup.hidden = snapshot.state !== 'WARMUP';
    presentation.hidden = snapshot.state !== 'TEAM_PRESENTATION';
    reconnecting.hidden = snapshot.state !== 'RECONNECTING';

    searchTimer.textContent = nowText;
    searchMode.textContent = `${snapshot.mode} · ${snapshot.mapName}`;
    searchStatus.textContent =
      snapshot.state === 'MATCH_FOUND'
        ? 'Partita trovata · prepara la conferma'
        : snapshot.testSession
          ? 'Ricerca nella sessione di test locale'
          : 'In ricerca di una partita';
    cancel.hidden = snapshot.state !== 'MATCHMAKING';

    acceptCountdown.textContent = String(Math.max(0, Math.ceil(snapshot.acceptanceRemainingMs / 1000)));
    acceptSub.textContent = `${snapshot.mode} · ${snapshot.mapName} · ${snapshot.accepted.length}/8 confermati`;
    const selfId = snapshot.participants.find((p) => !p.bot)?.id;
    for (let i = 0; i < snapshot.participants.length; i += 1) {
      const p = snapshot.participants[i];
      const slot = slotNodes.get(slotKey(i));
      if (!slot) continue;
      slot.hidden = false;
      slot.querySelector<HTMLElement>('.accept-name')!.textContent = p.id === selfId ? `${p.name} · tu` : p.name;
      slot.querySelector<HTMLElement>('.accept-tag')!.textContent = p.bot ? 'BOT' : 'TU';
      slot.dataset.accepted = String(snapshot.accepted.includes(p.id));
      slot.dataset.self = String(p.id === selfId);
      slot.dataset.team = p.team;
    }
    acceptButton.disabled = snapshot.selfAccepted;
    acceptButton.textContent = snapshot.selfAccepted ? 'Confermato' : 'Accetta';
    waiting.hidden = !snapshot.selfAccepted;

    const connected = snapshot.connected.length;
    warmupStatus.textContent =
      snapshot.ready.length === snapshot.participants.length
        ? `${connected}/8 connessi · tutti pronti`
        : `${connected}/8 connessi · ${snapshot.ready.length}/8 pronti · caricamento partecipanti`;
    warmupTimer.textContent = formatWait(snapshot.warmupRemainingMs);
    readyButton.hidden = snapshot.isSelfReady;
    readyButton.disabled = snapshot.isSelfReady;
    warmupPips.replaceChildren();
    for (const p of snapshot.participants) {
      const pip = document.createElement('span');
      pip.className = 'warmup-pip';
      pip.dataset.ready = String(snapshot.ready.includes(p.id));
      pip.dataset.connected = String(snapshot.connected.includes(p.id));
      pip.dataset.self = String(p.id === selfId);
      pip.title = `${p.name}${p.bot ? ' (bot)' : ''}`;
      warmupPips.append(pip);
    }

    presTitle.textContent = snapshot.mapName;
    presMode.textContent = `${snapshot.mode} · prima a 5`;
    const progress = Math.max(
      0,
      Math.min(1, 1 - snapshot.presentationRemainingMs / 8_000),
    );
    presBar.style.transform = `scaleX(${progress.toFixed(3)})`;
    renderTeam(teamAlpha, snapshot, 'alpha', selfId);
    renderTeam(teamBravo, snapshot, 'bravo', selfId);
  }

  function renderTeam(
    root: HTMLElement,
    snapshot: SessionSnapshot,
    team: 'alpha' | 'bravo',
    selfId: string | undefined,
  ): void {
    const rows = snapshot.participants.filter((p) => p.team === team);
    root.replaceChildren();
    const head = document.createElement('div');
    head.className = 'presentation-team-head';
    const name = document.createElement('h2');
    name.textContent = TEAM_LABEL[team];
    const count = document.createElement('span');
    count.textContent = `${rows.length} giocatori`;
    head.append(name, count);
    root.append(head);
    for (const p of rows) {
      const card = document.createElement('div');
      card.className = 'presentation-player';
      card.dataset.self = String(p.id === selfId);
      const tag = document.createElement('span');
      tag.className = 'presentation-player-tag';
      tag.textContent = p.id === selfId ? 'TU' : p.bot ? 'BOT' : '';
      const pname = document.createElement('strong');
      pname.textContent = p.name;
      const role = document.createElement('span');
      role.className = 'presentation-player-role';
      role.textContent = p.id === selfId ? characterLabel : 'Guardiano · bot';
      card.append(tag, pname, role);
      root.append(card);
    }
  }

  return {
    matchmaking,
    acceptance,
    warmup,
    presentation,
    reconnecting,
    render,
    setCharacterLabel(text: string): void {
      characterLabel = text;
    },
  };
}
