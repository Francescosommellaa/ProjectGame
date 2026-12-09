import { describe, expect, it } from 'vitest';
import {
  DisciplineService,
  type DisciplineMirror,
  type DisciplineStore,
} from '../src/core/discipline';

class MemoryStore implements DisciplineStore {
  value: DisciplineMirror | null = null;
  writes = 0;
  read(): DisciplineMirror | null {
    return this.value ? JSON.parse(JSON.stringify(this.value)) : null;
  }
  write(state: DisciplineMirror): void {
    this.writes += 1;
    this.value = JSON.parse(JSON.stringify(state));
  }
}

function service(now = 1_000_000): { discipline: DisciplineService; store: MemoryStore } {
  const store = new MemoryStore();
  return { discipline: new DisciplineService({ store, now: () => now }), store };
}

describe('discipline service', () => {
  it('records a violation once per session, even when the caller repeats it', () => {
    const { discipline } = service();
    discipline.startSession();
    const first = discipline.record('abandon', 'menu');
    expect(first.recorded).toBe(true);
    expect(first.penaltyMinutes).toBe(0);
    expect(first.strike).toBe(1);
    const second = discipline.record('abandon', 'menu');
    expect(second.recorded).toBe(false);
    expect(second.duplicate).toBe(true);
    expect(discipline.status().strikes).toBe(1);
  });

  it('applies the approved schedule across sessions', () => {
    let now = 1_000_000;
    const store = new MemoryStore();
    const discipline = new DisciplineService({ store, now: () => now });
    const waits: number[] = [];
    for (let i = 0; i < 5; i += 1) {
      discipline.startSession();
      waits.push(discipline.record('abandon').penaltyMinutes);
      now += 1_000;
    }
    expect(waits).toEqual([0, 5, 10, 20, 40]);
  });

  it('does not punish a declined proposal or a completed match', () => {
    const { discipline } = service();
    discipline.startSession();
    const declined = discipline.record('no_accept', 'timeout');
    expect(declined.strike).toBe(0);
    expect(declined.penaltyMinutes).toBe(0);
    expect(discipline.status().strikes).toBe(0);

    discipline.startSession();
    const completed = discipline.record('completed');
    expect(completed.strike).toBe(0);
    expect(discipline.status().strikes).toBe(0);
  });

  it('treats a lost connection as one abandonment, not two', () => {
    const { discipline } = service();
    discipline.startSession();
    expect(discipline.record('disconnect', 'reload').penaltyMinutes).toBe(0);
    expect(discipline.record('disconnect', 'reload').duplicate).toBe(true);
    expect(discipline.status().strikes).toBe(1);
  });

  it('mirrors the record and reloads it in the next launch', () => {
    const store = new MemoryStore();
    let now = 1_000_000;
    const first = new DisciplineService({ store, now: () => now });
    first.startSession();
    first.record('abandon');
    now += 1_000;
    first.startSession();
    first.record('abandon');
    const second = new DisciplineService({ store, now: () => now });
    expect(second.status().strikes).toBe(2);
    expect(second.status().remainingMs).toBeGreaterThan(0);
    expect(second.provisional).toBe(true);
  });

  it('previews the wait for the confirmation screen without recording', () => {
    const { discipline } = service();
    discipline.startSession();
    const preview = discipline.preview('abandon');
    expect(preview.minutes).toBe(0);
    expect(discipline.status().strikes).toBe(0);
    discipline.record('abandon');
    expect(discipline.preview('abandon').minutes).toBe(5);
  });
});
