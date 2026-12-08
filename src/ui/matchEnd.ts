/**
 * Post-match screen: the only place a decided match can go. It states the
 * outcome, the final score and the per-player record the simulation kept, and
 * offers exactly two ways out — a new match or the hub.
 *
 * Presentation only: every number comes from `PvpMatch.stats` and
 * `PvpMatch.scores`. No round can start from here; the buttons drive the shell.
 */

import type { TeamId } from '../sim/teams';

export interface MatchEndRow {
  id: string;
  name: string;
  kills: number;
  deaths: number;
  assists: number;
  isPlayer: boolean;
}

export interface MatchEndTeamStats {
  team: TeamId;
  score: number;
  kills: number;
  deaths: number;
  assists: number;
  rows: MatchEndRow[];
}

export interface MatchEndView {
  won: boolean;
  overtime: boolean;
  /** Overtime rounds played, 0 when the match ended in regulation. */
  overtimeRounds: number;
  scores: Record<TeamId, number>;
  teams: MatchEndTeamStats[];
}

export interface MatchEnd {
  element: HTMLElement;
  setOpen(open: boolean): void;
  isOpen(): boolean;
  show(view: MatchEndView): void;
}

export interface MatchEndCallbacks {
  onHub(): void;
  onNewMatch(): void;
}

const TEAM_LABEL: Readonly<Record<TeamId, string>> = Object.freeze({
  alpha: 'Alpha',
  bravo: 'Bravo',
});

export function createMatchEnd(callbacks: MatchEndCallbacks): MatchEnd {
  let open = false;

  const element = document.createElement('div');
  element.id = 'matchEnd';
  element.className = 'match-end';
  element.hidden = true;
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-modal', 'true');
  element.setAttribute('aria-label', 'Risultato partita');

  const scrim = document.createElement('div');
  scrim.className = 'match-end-scrim';

  const panel = document.createElement('section');
  panel.className = 'match-end-panel';

  const eyebrow = document.createElement('p');
  eyebrow.className = 'me-eyebrow';
  eyebrow.textContent = 'Emberhold · Cerca e Distruggi';

  const title = document.createElement('h2');
  title.className = 'me-title';
  title.textContent = 'Partita conclusa';

  const subtitle = document.createElement('p');
  subtitle.className = 'me-subtitle';

  const scoreboard = document.createElement('div');
  scoreboard.className = 'me-score';
  const scoreAlpha = document.createElement('span');
  scoreAlpha.className = 'me-score-value';
  const scoreDash = document.createElement('span');
  scoreDash.className = 'me-score-dash';
  scoreDash.textContent = '–';
  const scoreBravo = document.createElement('span');
  scoreBravo.className = 'me-score-value';
  const scoreLabelAlpha = document.createElement('span');
  scoreLabelAlpha.className = 'me-score-label';
  scoreLabelAlpha.textContent = 'Alpha';
  const scoreLabelBravo = document.createElement('span');
  scoreLabelBravo.className = 'me-score-label';
  scoreLabelBravo.textContent = 'Bravo';
  const scoreLeft = document.createElement('div');
  scoreLeft.className = 'me-score-side';
  scoreLeft.append(scoreLabelAlpha, scoreAlpha);
  const scoreRight = document.createElement('div');
  scoreRight.className = 'me-score-side';
  scoreRight.append(scoreLabelBravo, scoreBravo);
  scoreboard.append(scoreLeft, scoreDash, scoreRight);

  const body = document.createElement('div');
  body.className = 'me-teams';

  panel.append(eyebrow, title, subtitle, scoreboard, body);

  const actions = document.createElement('div');
  actions.className = 'me-actions';
  const newMatch = document.createElement('button');
  newMatch.type = 'button';
  newMatch.className = 'me-action primary';
  newMatch.textContent = 'Nuova partita';
  newMatch.addEventListener('click', () => callbacks.onNewMatch());
  const hub = document.createElement('button');
  hub.type = 'button';
  hub.className = 'me-action';
  hub.textContent = "Torna all'hub";
  hub.addEventListener('click', () => callbacks.onHub());
  actions.append(newMatch, hub);
  panel.append(actions);

  element.append(scrim, panel);

  function renderTeam(stats: MatchEndTeamStats, won: boolean): HTMLElement {
    const block = document.createElement('section');
    block.className = 'me-team';
    block.dataset.outcome = won ? 'win' : 'loss';

    const head = document.createElement('header');
    head.className = 'me-team-head';
    const name = document.createElement('span');
    name.className = 'me-team-name';
    name.textContent = TEAM_LABEL[stats.team];
    const rounds = document.createElement('span');
    rounds.className = 'me-team-rounds';
    rounds.textContent = `${stats.score} round`;
    head.append(name, rounds);

    const columns = document.createElement('div');
    columns.className = 'me-row me-row-head';
    for (const label of ['Giocatore', 'K', 'D', 'A']) {
      const cell = document.createElement('span');
      cell.textContent = label;
      columns.append(cell);
    }

    block.append(head, columns);
    for (const row of stats.rows) {
      const line = document.createElement('div');
      line.className = 'me-row';
      if (row.isPlayer) line.dataset.player = 'true';
      const who = document.createElement('span');
      who.className = 'me-player';
      who.textContent = row.name;
      const kills = document.createElement('span');
      kills.textContent = String(row.kills);
      const deaths = document.createElement('span');
      deaths.textContent = String(row.deaths);
      const assists = document.createElement('span');
      assists.textContent = String(row.assists);
      line.append(who, kills, deaths, assists);
      block.append(line);
    }

    const totals = document.createElement('p');
    totals.className = 'me-team-totals';
    totals.textContent = `Squadra: ${stats.kills} eliminazioni · ${stats.deaths} morti · ${stats.assists} assist`;
    block.append(totals);
    return block;
  }

  function show(view: MatchEndView): void {
    title.textContent = view.won ? 'Vittoria' : 'Sconfitta';
    title.dataset.outcome = view.won ? 'win' : 'loss';
    subtitle.textContent = view.overtime
      ? `Overtime · ${view.overtimeRounds} ${view.overtimeRounds === 1 ? 'round' : 'round'} giocati`
      : 'Tempo regolamentare';
    scoreAlpha.textContent = String(view.scores.alpha);
    scoreBravo.textContent = String(view.scores.bravo);

    body.replaceChildren();
    for (const team of view.teams) {
      const won = view.scores.alpha > view.scores.bravo ? team.team === 'alpha' : team.team === 'bravo';
      body.append(renderTeam(team, won));
    }
  }

  function setOpen(next: boolean): void {
    if (next === open) return;
    open = next;
    element.hidden = !next;
    if (next) window.setTimeout(() => newMatch.focus(), 0);
  }

  return {
    element,
    setOpen,
    isOpen: () => open,
    show,
  };
}
