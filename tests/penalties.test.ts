import { describe, expect, it } from 'vitest';
import {
  describePenalty,
  formatWait,
  nextPenalty,
  penaltyMinutesForStrike,
  remainingWait,
} from '../src/core/penalties';

describe('competitive abandonment penalties', () => {
  it('follows the founder schedule: none, 5, 10, 20, then doubling', () => {
    expect([1, 2, 3, 4, 5, 6].map(penaltyMinutesForStrike)).toEqual([0, 5, 10, 20, 40, 80]);
  });

  it('accumulates strikes and blocks only when a wait applies', () => {
    const now = 1_700_000_000_000;
    const first = nextPenalty({ strikes: 0, blockedUntil: 0 }, now);
    expect(first.minutes).toBe(0);
    expect(first.record.strikes).toBe(1);
    expect(first.blockedUntil).toBe(0);

    const second = nextPenalty(first.record, now);
    expect(second.minutes).toBe(5);
    expect(second.record.strikes).toBe(2);
    expect(second.blockedUntil).toBe(now + 5 * 60_000);

    const third = nextPenalty(second.record, now);
    expect(third.minutes).toBe(10);
    expect(third.record.strikes).toBe(3);
  });

  it('keeps the existing block when a later abandon costs nothing', () => {
    const now = 1_700_000_000_000;
    const record = { strikes: 0, blockedUntil: now + 60_000 };
    const result = nextPenalty(record, now);
    expect(result.minutes).toBe(0);
    expect(result.blockedUntil).toBe(record.blockedUntil);
  });

  it('reports the remaining wait and formats it as m:ss', () => {
    const now = 1_700_000_000_000;
    const record = { strikes: 2, blockedUntil: now + 65_000 };
    expect(remainingWait(record, now)).toBe(65_000);
    expect(remainingWait(record, now + 90_000)).toBe(0);
    expect(formatWait(65_000)).toBe('1:05');
    expect(formatWait(0)).toBe('0:00');
  });

  it('describes the wait in plain Italian', () => {
    expect(describePenalty(0)).toBe('Nessuna attesa per questa uscita');
    expect(describePenalty(5)).toBe('5 minuti di attesa prima di poter rientrare');
    expect(describePenalty(1)).toBe('1 minuto di attesa prima di poter rientrare');
  });
});
