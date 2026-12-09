/**
 * Local bot session adapter (D21).
 *
 * This is the only place that pretends other participants exist. They are
 * explicitly bots: every participant carries `bot: true` and every screen
 * labels the session as a local test. There is no fake online population.
 *
 * Bots confirm and load automatically and immediately. The player still has to
 * press Accetta and, during warm-up, Pronto: the local session cannot advance
 * without a real player action. The session machine owns every deadline.
 */

import type { SessionFlow, SessionParticipant } from '../core/session';

export interface LocalSessionAdapter {
  readonly participants: readonly SessionParticipant[];
  tick(now: number, flow: SessionFlow): void;
  /** The player confirms readiness during warm-up. */
  playerReady(now: number, flow: SessionFlow): void;
}

export interface LocalSessionOptions {
  participants: readonly SessionParticipant[];
  selfId: string;
}

export function createLocalSession(options: LocalSessionOptions): LocalSessionAdapter {
  const participants = options.participants;
  if (participants.length !== 8) throw new Error('Local session needs eight participants');
  const bots = participants.filter((p) => p.id !== options.selfId);

  let observedState = '';
  let botsAccepted = false;
  let botsReady = false;
  let playerMarkedReady = false;

  function tick(_now: number, flow: SessionFlow): void {
    if (flow.current !== observedState) {
      observedState = flow.current;
      botsAccepted = false;
      botsReady = false;
      if (flow.current === 'WARMUP') playerMarkedReady = false;
    }

    if (flow.current === 'ACCEPTANCE' && !botsAccepted) {
      botsAccepted = true;
      for (const bot of bots) flow.accept(bot.id, _now);
    }

    if (flow.current === 'WARMUP' && !botsReady) {
      botsReady = true;
      for (const bot of bots) flow.markReady(bot.id, _now);
    }
  }

  function playerReady(now: number, flow: SessionFlow): void {
    if (playerMarkedReady) return;
    playerMarkedReady = true;
    flow.markReady(options.selfId, now);
  }

  return { participants, tick, playerReady };
}
