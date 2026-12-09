import { describe, expect, it } from 'vitest';
import { SessionFlow, SESSION_TIMINGS, type SessionParticipant } from '../src/core/session';
import { createLocalSession } from '../src/session/localSession';

const participants: SessionParticipant[] = Array.from({ length: 8 }, (_, index) => ({
  id: index === 0 ? 'player' : `bot-${index}`,
  name: index === 0 ? 'Tu' : `Bot ${index}`,
  team: index < 4 ? 'alpha' : 'bravo',
  bot: index !== 0,
}));

const timings = {
  matchmakingMs: 100,
  matchFoundMs: 50,
  acceptanceMs: 1_000,
  warmupMs: 2_000,
  presentationMs: 200,
  cancelledNoticeMs: 100,
  reconnectMs: 300,
};

function flow(): SessionFlow {
  return new SessionFlow(participants, { timings });
}

function toAcceptance(f: SessionFlow, now = 0): number {
  f.beginSearch(now);
  f.tick(now + 100);
  f.tick(now + 150);
  expect(f.current).toBe('ACCEPTANCE');
  return now + 150;
}

function acceptAll(f: SessionFlow, now: number): void {
  for (const p of participants) f.accept(p.id, now);
}

describe('session lifecycle', () => {
  it('starts in the hub and only searches from the hub', () => {
    const f = flow();
    expect(f.current).toBe('HUB');
    expect(f.beginSearch(0)).toBe(true);
    expect(f.current).toBe('MATCHMAKING');
    expect(f.beginSearch(10)).toBe(false);
  });

  it('cancels a search before acceptance with no penalty event', () => {
    const f = flow();
    f.beginSearch(0);
    expect(f.cancel(20, 'player-cancel')).toBe(true);
    expect(f.current).toBe('CANCELLED');
    expect(f.snapshot(20).requeued).toBe(0);
    f.tick(121);
    expect(f.current).toBe('HUB');
  });

  it('counts every confirmation once and waits for all eight', () => {
    const f = flow();
    const now = toAcceptance(f);
    expect(f.accept('player', now)).toBe(true);
    expect(f.accept('player', now)).toBe(false);
    for (const p of participants.slice(1)) f.accept(p.id, now);
    expect(f.current).toBe('WARMUP');
  });

  it('cancels an incomplete acceptance and requeues the players who accepted', () => {
    const f = flow();
    const now = toAcceptance(f);
    f.accept('player', now);
    f.accept('bot-1', now);
    f.tick(now + timings.acceptanceMs);
    expect(f.current).toBe('CANCELLED');
    expect(f.snapshot(now + 1_000).requeued).toBe(2);
    expect(f.snapshot(now + 1_000).cancelReason).toBe('acceptance-timeout');
  });

  it('requires every connected participant to be ready before the presentation', () => {
    const f = flow();
    let now = toAcceptance(f);
    acceptAll(f, now);
    expect(f.current).toBe('WARMUP');
    now += 10;
    f.setConnected('bot-7', false, now);
    for (const p of participants.slice(0, 7)) f.markReady(p.id, now);
    expect(f.current).toBe('WARMUP');
    expect(f.markReady('bot-7', now)).toBe(false);
    f.setConnected('bot-7', true, now);
    f.markReady('bot-7', now);
    expect(f.current).toBe('TEAM_PRESENTATION');
    f.tick(now + timings.presentationMs);
    expect(f.current).toBe('BUY_PHASE');
  });

  it('cancels a warm-up that never gets all participants ready', () => {
    const f = flow();
    const now = toAcceptance(f);
    acceptAll(f, now);
    f.tick(now + timings.warmupMs);
    expect(f.current).toBe('CANCELLED');
    expect(f.snapshot(now).cancelReason).toBe('warmup-timeout');
  });

  it('links the first round and later rounds to the round phase, not a UI timer', () => {
    const f = flow();
    const now = toAcceptance(f);
    acceptAll(f, now);
    for (const p of participants) f.markReady(p.id, now + 1);
    f.tick(now + 1 + timings.presentationMs);
    expect(f.current).toBe('BUY_PHASE');
    f.tick(now + 1 + timings.presentationMs + 1, { round: 'combat' });
    expect(f.current).toBe('LIVE_MATCH');
    f.tick(now + 2 + timings.presentationMs, { round: 'preparation' });
    expect(f.current).toBe('BUY_PHASE');
    f.tick(now + 3 + timings.presentationMs, { round: 'matchEnd', matchOver: true });
    expect(f.current).toBe('MATCH_END');
  });

  it('uses a reconnect grace and then cancels without resuming', () => {
    const f = flow();
    let now = toAcceptance(f);
    acceptAll(f, now);
    for (const p of participants) f.markReady(p.id, now);
    f.tick(now + timings.presentationMs);
    f.tick(now + timings.presentationMs + 1, { round: 'combat' });
    expect(f.current).toBe('LIVE_MATCH');
    f.setConnected('player', false, now);
    expect(f.current).toBe('RECONNECTING');
    expect(f.reconnect(now + 50)).toBe(true);
    expect(f.current).toBe('LIVE_MATCH');
    f.setConnected('player', false, now + 100);
    f.tick(now + 100 + timings.reconnectMs);
    expect(f.current).toBe('CANCELLED');
  });

  it('labels the local bot adapter as a test session', () => {
    const f = flow();
    expect(f.testSession).toBe(true);
    expect(f.snapshot(0).testSession).toBe(true);
  });

  it('drives bot confirmations and readiness through the adapter', () => {
    const f = flow();
    const adapter = createLocalSession({ participants, selfId: 'player' });
    const now = toAcceptance(f);
    f.accept('player', now);
    adapter.tick(now + 10, f);
    expect(f.snapshot(now + 10).accepted).toContain('bot-1');
    expect(f.current).toBe('WARMUP');
    adapter.tick(now + 20, f);
    expect(f.snapshot(now + 20).ready).toContain('bot-1');
    adapter.playerReady(now + 20, f);
    expect(f.current).toBe('TEAM_PRESENTATION');
  });
});

describe('session timings', () => {
  it('keeps the approved windows', () => {
    expect(SESSION_TIMINGS.acceptanceMs).toBe(15_000);
    expect(SESSION_TIMINGS.warmupMs).toBe(45_000);
    expect(SESSION_TIMINGS.presentationMs).toBeGreaterThanOrEqual(5_000);
    expect(SESSION_TIMINGS.presentationMs).toBeLessThanOrEqual(8_000);
  });
});
