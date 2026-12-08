/**
 * Competitive abandonment and AFK penalties.
 *
 * Founder rule: the first abandon costs nothing, the second five minutes of
 * wait, then 10, 20 and doubling after that. The record is per browser profile
 * because the match server does not exist yet; when it does, the same schedule
 * moves server-side and this module becomes the client mirror.
 *
 * Pure functions are separated from storage so the schedule can be tested
 * without a DOM.
 */

import { PENALTY } from './config';

export interface PenaltyRecord {
  /** Abandons registered so far. Never resets on its own. */
  strikes: number;
  /** Epoch milliseconds until which matchmaking is blocked. 0 when clear. */
  blockedUntil: number;
}

export const PENALTY_STORAGE_KEY = 'projectgame.penalty.v1';

export const EMPTY_PENALTY_RECORD: PenaltyRecord = Object.freeze({ strikes: 0, blockedUntil: 0 });

/**
 * Wait in minutes for a given abandon count: 1 → 0, 2 → 5, 3 → 10, 4 → 20,
 * then doubling. The count is the abandon being registered, not the strikes
 * already on the record.
 */
export function penaltyMinutesForStrike(strike: number): number {
  if (!Number.isFinite(strike) || strike <= 1) return PENALTY.firstAbandonMinutes;
  return PENALTY.baseMinutes * 2 ** (strike - 2);
}

/** Register one abandon and return the record with its applied wait. */
export function nextPenalty(
  record: PenaltyRecord,
  now: number = Date.now(),
): { record: PenaltyRecord; minutes: number; blockedUntil: number } {
  const strikes = record.strikes + 1;
  const minutes = penaltyMinutesForStrike(strikes);
  const blockedUntil = minutes > 0 ? now + minutes * 60_000 : record.blockedUntil;
  return { record: { strikes, blockedUntil }, minutes, blockedUntil };
}

/** Milliseconds left before the player may start another match. */
export function remainingWait(record: PenaltyRecord, now: number = Date.now()): number {
  return Math.max(0, record.blockedUntil - now);
}

/** `m:ss` for a wait, rounded up so the last second is never shown as 0:00. */
export function formatWait(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** Human sentence for a penalty amount, used by the hub and the confirm step. */
export function describePenalty(minutes: number): string {
  if (minutes <= 0) return 'Nessuna attesa per questa uscita';
  return `${minutes} ${minutes === 1 ? 'minuto' : 'minuti'} di attesa prima di poter rientrare`;
}

function sanitize(value: unknown): PenaltyRecord {
  if (!value || typeof value !== 'object') return { ...EMPTY_PENALTY_RECORD };
  const raw = value as Partial<PenaltyRecord>;
  const strikes = Number.isFinite(raw.strikes) ? Math.max(0, Math.floor(raw.strikes as number)) : 0;
  const blockedUntil = Number.isFinite(raw.blockedUntil) ? Math.max(0, Math.floor(raw.blockedUntil as number)) : 0;
  return { strikes, blockedUntil };
}

export function loadPenaltyRecord(): PenaltyRecord {
  try {
    const raw = window.localStorage.getItem(PENALTY_STORAGE_KEY);
    return raw ? sanitize(JSON.parse(raw)) : { ...EMPTY_PENALTY_RECORD };
  } catch {
    return { ...EMPTY_PENALTY_RECORD };
  }
}

export function savePenaltyRecord(record: PenaltyRecord): void {
  try {
    window.localStorage.setItem(PENALTY_STORAGE_KEY, JSON.stringify(sanitize(record)));
  } catch {
    // Private mode or a full quota: the penalty still applies this session.
  }
}
