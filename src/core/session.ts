/**
 * Session lifecycle (D21).
 *
 * This machine is the single owner of the path from the hub to a live match.
 * The round machine in `src/sim/pvp.ts` stays separate: `BUY_PHASE` and
 * `LIVE_MATCH` read the round phase, they do not replace it.
 *
 * The machine is pure and time-driven: callers pass an authoritative `now` in
 * milliseconds. No screen owns a timer and no transition happens outside
 * `tick`. A server adapter can feed the same states later.
 */

export type SessionState =
  | 'HUB'
  | 'MATCHMAKING'
  | 'MATCH_FOUND'
  | 'ACCEPTANCE'
  | 'WARMUP'
  | 'TEAM_PRESENTATION'
  | 'BUY_PHASE'
  | 'LIVE_MATCH'
  | 'MATCH_END'
  | 'RECONNECTING'
  | 'CANCELLED';

export type SessionTeam = 'alpha' | 'bravo';

export interface SessionParticipant {
  id: string;
  name: string;
  team: SessionTeam;
  /** True for the local test bots. Never presented as an online player. */
  bot: boolean;
}

export interface SessionTimings {
  /** Time the local test session spends showing the search. */
  matchmakingMs: number;
  /** Short "match found" beat before the acceptance screen. */
  matchFoundMs: number;
  /** 15 s to confirm, as requested. */
  acceptanceMs: number;
  /** 45 s cap on the warm-up loading phase. */
  warmupMs: number;
  /** 5-8 s cinematic presentation. */
  presentationMs: number;
  /** How long the cancellation notice stays before the hub. */
  cancelledNoticeMs: number;
  /** Grace for a reconnect before the session is cancelled. */
  reconnectMs: number;
}

export const SESSION_TIMINGS: SessionTimings = Object.freeze({
  matchmakingMs: 2_800,
  matchFoundMs: 1_200,
  acceptanceMs: 15_000,
  warmupMs: 45_000,
  presentationMs: 8_000,
  cancelledNoticeMs: 2_000,
  reconnectMs: 4_000,
});

export interface SessionFacts {
  /** Round phase from the simulation, or 'warmup' while the warm-up runs. */
  round?: string | null;
  matchOver?: boolean;
}

export interface SessionSnapshot {
  state: SessionState;
  mode: string;
  mapName: string;
  participants: readonly SessionParticipant[];
  accepted: readonly string[];
  ready: readonly string[];
  connected: readonly string[];
  searchElapsedMs: number;
  acceptanceRemainingMs: number;
  warmupRemainingMs: number;
  presentationRemainingMs: number;
  /** Players who had accepted when an incomplete proposal was cancelled. */
  requeued: number;
  cancelReason: string;
  /** True only for the local bot session. */
  testSession: boolean;
  isSelfReady: boolean;
  selfAccepted: boolean;
}

export interface SessionOptions {
  mode?: string;
  mapName?: string;
  testSession?: boolean;
  timings?: Partial<SessionTimings>;
}

const PENALTY_SESSION_STATES: ReadonlySet<SessionState> = new Set([
  'WARMUP',
  'TEAM_PRESENTATION',
  'BUY_PHASE',
  'LIVE_MATCH',
  'MATCH_END',
  'RECONNECTING',
]);

export class SessionFlow {
  readonly timings: SessionTimings;
  readonly participants: readonly SessionParticipant[];
  readonly mode: string;
  readonly mapName: string;
  readonly testSession: boolean;

  private state: SessionState = 'HUB';
  private enteredAt = 0;
  private accepted = new Set<string>();
  private ready = new Set<string>();
  private connected = new Set<string>();
  private previousState: SessionState = 'HUB';
  private cancelReason = '';
  private requeued = 0;
  private matchOver = false;

  constructor(participants: readonly SessionParticipant[], options: SessionOptions = {}) {
    if (participants.length !== 8) {
      throw new Error('A competitive session needs exactly eight participants');
    }
    this.participants = participants;
    this.mode = options.mode ?? 'Cerca e Distruggi 4v4';
    this.mapName = options.mapName ?? 'Emberhold';
    this.testSession = options.testSession ?? participants.some((p) => p.bot);
    this.timings = { ...SESSION_TIMINGS, ...options.timings };
    this.resetMembers();
  }

  get current(): SessionState {
    return this.state;
  }

  get self(): SessionParticipant {
    return this.participants.find((p) => !p.bot) ?? this.participants[0];
  }

  /** A live competitive lease exists from the warm-up to the end screen. */
  hasCompetitiveSession(): boolean {
    return PENALTY_SESSION_STATES.has(this.state);
  }

  beginSearch(now: number): boolean {
    if (this.state !== 'HUB' && this.state !== 'CANCELLED') return false;
    this.resetMembers();
    this.cancelReason = '';
    this.requeued = 0;
    return this.enter('MATCHMAKING', now);
  }

  /** Used on boot when a provisional local lease was left behind. */
  beginBootReconnect(now: number): void {
    this.state = 'RECONNECTING';
    this.previousState = 'HUB';
    this.enteredAt = now;
    this.cancelReason = 'reconnect-unavailable';
  }

  accept(id: string, now: number): boolean {
    if (this.state !== 'ACCEPTANCE') return false;
    if (!this.participants.some((p) => p.id === id)) return false;
    if (this.accepted.has(id)) return false;
    this.accepted.add(id);
    if (this.accepted.size === this.participants.length) {
      if (!this.enter('WARMUP', now)) throw new Error('Invalid WARMUP transition');
    }
    return true;
  }

  markReady(id: string, now: number): boolean {
    if (this.state !== 'WARMUP') return false;
    if (!this.connected.has(id)) return false;
    if (this.ready.has(id)) return false;
    this.ready.add(id);
    if (this.ready.size === this.participants.length) {
      if (!this.enter('TEAM_PRESENTATION', now)) throw new Error('Invalid presentation transition');
    }
    return true;
  }

  setConnected(id: string, connected: boolean, now: number): void {
    if (connected) {
      this.connected.add(id);
      return;
    }
    this.connected.delete(id);
    this.ready.delete(id);
    if (this.state === 'WARMUP' || this.state === 'TEAM_PRESENTATION') return;
    if (id === this.self.id && this.hasCompetitiveSession()) {
      this.previousState = this.state;
      this.enter('RECONNECTING', now);
    }
  }

  reconnect(now: number): boolean {
    if (this.state !== 'RECONNECTING') return false;
    if (now - this.enteredAt > this.timings.reconnectMs) {
      return this.cancel(now, 'reconnect-timeout');
    }
    return this.enter(this.previousState, now);
  }

  /** Cancel is legal before a match is live. It never carries a penalty. */
  cancel(now: number, reason: string): boolean {
    if (
      this.state === 'HUB' ||
      this.state === 'CANCELLED' ||
      this.state === 'MATCH_END' ||
      this.state === 'LIVE_MATCH' ||
      this.state === 'BUY_PHASE'
    ) {
      return false;
    }
    this.requeued = this.accepted.size;
    this.cancelReason = reason;
    return this.enter('CANCELLED', now);
  }

  returnToHub(now: number): void {
    this.state = 'HUB';
    this.enteredAt = now;
    this.resetMembers();
    this.matchOver = false;
  }

  /**
   * Advances every clock. Facts come from the round simulation, not from a UI
   * screen. The caller only renders the resulting snapshot.
   */
  tick(now: number, facts: SessionFacts = {}): void {
    if (facts.matchOver !== undefined) this.matchOver = facts.matchOver;
    const elapsed = now - this.enteredAt;

    switch (this.state) {
      case 'MATCHMAKING':
        if (elapsed >= this.timings.matchmakingMs) this.enter('MATCH_FOUND', now);
        break;
      case 'MATCH_FOUND':
        if (elapsed >= this.timings.matchFoundMs) this.enter('ACCEPTANCE', now);
        break;
      case 'ACCEPTANCE':
        if (this.accepted.size === this.participants.length) {
          this.enter('WARMUP', now);
        } else if (elapsed >= this.timings.acceptanceMs) {
          this.cancel(now, 'acceptance-timeout');
        }
        break;
      case 'WARMUP':
        if (this.ready.size === this.participants.length) this.enter('TEAM_PRESENTATION', now);
        else if (elapsed >= this.timings.warmupMs) this.cancel(now, 'warmup-timeout');
        break;
      case 'TEAM_PRESENTATION':
        if (elapsed >= this.timings.presentationMs) this.enter('BUY_PHASE', now);
        break;
      case 'BUY_PHASE':
        if (this.matchOver) this.enter('MATCH_END', now);
        else if (facts.round === 'combat' || facts.round === 'postPlant') {
          this.enter('LIVE_MATCH', now);
        }
        break;
      case 'LIVE_MATCH':
        if (this.matchOver) this.enter('MATCH_END', now);
        else if (facts.round === 'preparation') this.enter('BUY_PHASE', now);
        break;
      case 'RECONNECTING':
        if (elapsed >= this.timings.reconnectMs) this.cancel(now, 'reconnect-timeout');
        break;
      case 'CANCELLED':
        if (elapsed >= this.timings.cancelledNoticeMs) this.returnToHub(now);
        break;
      default:
        break;
    }
  }

  snapshot(now: number): SessionSnapshot {
    const elapsed = Math.max(0, now - this.enteredAt);
    const deadline = (ms: number): number => Math.max(0, ms - elapsed);
    return {
      state: this.state,
      mode: this.mode,
      mapName: this.mapName,
      participants: this.participants,
      accepted: [...this.accepted],
      ready: [...this.ready],
      connected: [...this.connected],
      searchElapsedMs: this.state === 'MATCHMAKING' ? elapsed : 0,
      acceptanceRemainingMs: this.state === 'ACCEPTANCE' ? deadline(this.timings.acceptanceMs) : 0,
      warmupRemainingMs: this.state === 'WARMUP' ? deadline(this.timings.warmupMs) : 0,
      presentationRemainingMs:
        this.state === 'TEAM_PRESENTATION' ? deadline(this.timings.presentationMs) : 0,
      requeued: this.requeued,
      cancelReason: this.cancelReason,
      testSession: this.testSession,
      isSelfReady: this.ready.has(this.self.id),
      selfAccepted: this.accepted.has(this.self.id),
    };
  }

  private enter(next: SessionState, now: number): boolean {
    if (!this.canEnter(next)) return false;
    this.state = next;
    this.enteredAt = now;
    return true;
  }

  private canEnter(next: SessionState): boolean {
    const legal: Record<SessionState, readonly SessionState[]> = {
      HUB: ['MATCHMAKING'],
      MATCHMAKING: ['MATCH_FOUND', 'CANCELLED'],
      MATCH_FOUND: ['ACCEPTANCE'],
      ACCEPTANCE: ['WARMUP', 'CANCELLED'],
      WARMUP: ['TEAM_PRESENTATION', 'CANCELLED', 'RECONNECTING'],
      TEAM_PRESENTATION: ['BUY_PHASE', 'RECONNECTING'],
      BUY_PHASE: ['LIVE_MATCH', 'MATCH_END', 'RECONNECTING'],
      LIVE_MATCH: ['BUY_PHASE', 'MATCH_END', 'RECONNECTING'],
      MATCH_END: [],
      RECONNECTING: ['WARMUP', 'TEAM_PRESENTATION', 'BUY_PHASE', 'LIVE_MATCH', 'CANCELLED', 'HUB'],
      CANCELLED: ['HUB'],
    };
    return legal[this.state].includes(next);
  }

  private resetMembers(): void {
    this.accepted.clear();
    this.ready.clear();
    this.connected = new Set(this.participants.map((p) => p.id));
  }
}
