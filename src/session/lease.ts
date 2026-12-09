/**
 * Provisional local session lease (D21).
 *
 * The match server does not exist. This lease is the smallest local record
 * that tells the next launch "a competitive session was open". It is **not**
 * anti-cheat: a player can delete localStorage. It exists so a reload cannot
 * look like a clean return to the hub in the local test build. On a server the
 * lease is replaced by the session id the authority already holds.
 */

export const SESSION_LEASE_KEY = 'projectgame.session-lease.v1';

export interface SessionLease {
  sessionId: string;
  playerId: string;
  startedAt: number;
  /** True once the first competitive round can run (warm-up finished). */
  competitive: boolean;
  phase: string;
}

function sanitize(value: unknown): SessionLease | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<SessionLease>;
  if (typeof raw.sessionId !== 'string' || raw.sessionId === '') return null;
  return {
    sessionId: raw.sessionId,
    playerId: typeof raw.playerId === 'string' ? raw.playerId : '',
    startedAt: Number.isFinite(raw.startedAt) ? Math.max(0, Math.floor(raw.startedAt as number)) : 0,
    competitive: raw.competitive === true,
    phase: typeof raw.phase === 'string' ? raw.phase : 'unknown',
  };
}

export function loadSessionLease(): SessionLease | null {
  try {
    const raw = window.localStorage.getItem(SESSION_LEASE_KEY);
    return raw ? sanitize(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveSessionLease(lease: SessionLease): void {
  try {
    window.localStorage.setItem(SESSION_LEASE_KEY, JSON.stringify(lease));
  } catch {
    // Private mode: the in-memory session still runs.
  }
}

export function clearSessionLease(): void {
  try {
    window.localStorage.removeItem(SESSION_LEASE_KEY);
  } catch {
    // Nothing to clear.
  }
}
