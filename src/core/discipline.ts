/**
 * Competitive discipline service (D21).
 *
 * One service owns every competitive sanction: strikes, waits, the session a
 * violation belongs to and the de-duplication key. The UI only renders its
 * status.
 *
 * IMPORTANT: the backend does not exist yet. This service keeps the
 * authoritative record in memory for the running session and mirrors it to
 * localStorage as a **provisional** measure. localStorage is not an authority:
 * a player can edit it. The mirror only avoids losing a strike on a reload
 * until a server issues the same schedule. `DisciplineStore` is the seam a
 * server adapter must replace; see docs/DECISIONS.md D21 for the contract.
 */

import { nextPenalty, penaltyMinutesForStrike, remainingWait, formatWait } from './penalties';

export type DisciplineKind =
  | 'abandon'
  | 'afk'
  | 'disconnect'
  | 'no_accept'
  | 'completed';

export interface DisciplineEvent {
  /** `sessionId:kind` — one event per kind in a session. */
  id: string;
  sessionId: string;
  playerId: string;
  kind: DisciplineKind;
  at: number;
  reason: string;
  strike: number;
  minutes: number;
}

export interface DisciplineMirror {
  playerId: string;
  strikes: number;
  blockedUntil: number;
  events: DisciplineEvent[];
  sessions: string[];
}

export interface DisciplineStore {
  read(): DisciplineMirror | null;
  write(state: DisciplineMirror): void;
}

export interface DisciplineStatus {
  strikes: number;
  remainingMs: number;
  nextMinutes: number;
  blocked: boolean;
  provisional: true;
}

export interface DisciplineRecordResult {
  recorded: boolean;
  duplicate: boolean;
  penaltyMinutes: number;
  strike: number;
  status: DisciplineStatus;
}

export interface DisciplineOptions {
  store: DisciplineStore;
  now?: () => number;
  /** Injectable for tests; a server would issue the player identity. */
  playerId?: string;
}

const EMPTY_MIRROR: DisciplineMirror = Object.freeze({
  playerId: '',
  strikes: 0,
  blockedUntil: 0,
  events: [] as DisciplineEvent[],
  sessions: [] as string[],
});

export const DISCIPLINE_STORAGE_KEY = 'projectgame.discipline.v2';

export function provisionalLocalStore(): DisciplineStore {
  return {
    read(): DisciplineMirror | null {
      try {
        const raw = window.localStorage.getItem(DISCIPLINE_STORAGE_KEY);
        return raw ? sanitizeMirror(JSON.parse(raw)) : null;
      } catch {
        return null;
      }
    },
    write(state: DisciplineMirror): void {
      try {
        window.localStorage.setItem(DISCIPLINE_STORAGE_KEY, JSON.stringify(sanitizeMirror(state)));
      } catch {
        // The in-memory record still applies this session.
      }
    },
  };
}

function sanitizeMirror(value: unknown): DisciplineMirror {
  if (!value || typeof value !== 'object') return { ...EMPTY_MIRROR };
  const raw = value as Partial<DisciplineMirror>;
  const events = Array.isArray(raw.events)
    ? raw.events
        .filter((event): event is DisciplineEvent => !!event && typeof event === 'object')
        .map((event) => ({
          id: String(event.id ?? ''),
          sessionId: String(event.sessionId ?? ''),
          playerId: String(event.playerId ?? ''),
          kind: event.kind as DisciplineKind,
          at: Number.isFinite(event.at) ? Math.max(0, Math.floor(event.at)) : 0,
          reason: String(event.reason ?? ''),
          strike: Number.isFinite(event.strike) ? Math.max(0, Math.floor(event.strike)) : 0,
          minutes: Number.isFinite(event.minutes) ? Math.max(0, Math.floor(event.minutes)) : 0,
        }))
        .filter((event) => event.id !== '')
    : [];
  return {
    playerId: typeof raw.playerId === 'string' ? raw.playerId : '',
    strikes: Number.isFinite(raw.strikes) ? Math.max(0, Math.floor(raw.strikes as number)) : 0,
    blockedUntil: Number.isFinite(raw.blockedUntil)
      ? Math.max(0, Math.floor(raw.blockedUntil as number))
      : 0,
    events,
    sessions: Array.isArray(raw.sessions) ? raw.sessions.filter((id) => typeof id === 'string') : [],
  };
}

function newId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `local-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }
}

export class DisciplineService {
  private readonly store: DisciplineStore;
  private readonly now: () => number;
  private state: DisciplineMirror;
  private sessionId = '';
  private lastKind: DisciplineKind | null = null;

  constructor(options: DisciplineOptions) {
    this.store = options.store;
    this.now = options.now ?? (() => Date.now());
    const loaded = this.store.read();
    this.state = loaded ?? { ...EMPTY_MIRROR, events: [], sessions: [] };
    if (!this.state.playerId) {
      this.state.playerId = options.playerId ?? newId();
      this.persist();
    }
  }

  get playerId(): string {
    return this.state.playerId;
  }

  get provisional(): true {
    return true;
  }

  /** A server issues the real session id; the local adapter supplies a UUID. */
  startSession(sessionId: string = newId()): string {
    this.sessionId = sessionId;
    this.lastKind = null;
    return this.sessionId;
  }

  get currentSession(): string {
    return this.sessionId;
  }

  status(now = this.now()): DisciplineStatus {
    return {
      strikes: this.state.strikes,
      remainingMs: remainingWait(this.state, now),
      nextMinutes: penaltyMinutesForStrike(this.state.strikes + 1),
      blocked: remainingWait(this.state, now) > 0,
      provisional: true,
    };
  }

  /** Wait preview for the confirmation screen. */
  preview(kind: DisciplineKind): { strikes: number; minutes: number; penalty: boolean } {
    if (kind === 'no_accept' || kind === 'completed') {
      return { strikes: this.state.strikes, minutes: 0, penalty: false };
    }
    return {
      strikes: this.state.strikes,
      minutes: penaltyMinutesForStrike(this.state.strikes + 1),
      penalty: true,
    };
  }

  /**
   * Records one handled violation. The same kind in one session returns a
   * duplicate and never adds a second strike.
   */
  record(kind: DisciplineKind, reason = ''): DisciplineRecordResult {
    const now = this.now();
    const sessionId = this.sessionId || 'unscoped';
    const id = `${sessionId}:${kind}`;
    const existing = this.state.events.find((event) => event.id === id);
    if (existing) {
      return {
        recorded: false,
        duplicate: true,
        penaltyMinutes: existing.minutes,
        strike: existing.strike,
        status: this.status(now),
      };
    }

    const sanction = kind === 'abandon' || kind === 'afk' || kind === 'disconnect';
    let strike = this.state.strikes;
    let minutes = 0;
    if (sanction) {
      const result = nextPenalty(this.state, now);
      this.state.strikes = result.record.strikes;
      this.state.blockedUntil = result.record.blockedUntil;
      strike = result.record.strikes;
      minutes = result.minutes;
    }

    const event: DisciplineEvent = {
      id,
      sessionId,
      playerId: this.state.playerId,
      kind,
      at: now,
      reason,
      strike,
      minutes,
    };
    this.state.events.push(event);
    if (!this.state.sessions.includes(sessionId)) this.state.sessions.push(sessionId);
    this.lastKind = kind;
    this.persist();
    return {
      recorded: true,
      duplicate: false,
      penaltyMinutes: minutes,
      strike,
      status: this.status(now),
    };
  }

  /** The last recorded kind, for the hub line; null when nothing happened. */
  get lastViolation(): DisciplineKind | null {
    return this.lastKind;
  }

  describeStatus(): string {
    const status = this.status();
    if (status.blocked) return `Rientro disponibile tra ${formatWait(status.remainingMs)}`;
    if (status.strikes > 0) return `Abbandoni registrati: ${status.strikes}`;
    return 'Nessuna penalità attiva';
  }

  private persist(): void {
    this.store.write({
      ...this.state,
      events: [...this.state.events],
      sessions: [...this.state.sessions],
    });
  }
}
