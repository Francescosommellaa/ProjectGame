/**
 * The objective card and its talismans.
 *
 * The objective is not a conventional explosive: it is an original arcane-tech
 * card, the *Scheggia dell'Eco*, cut from the same resonant stone as the site
 * talismans. A talisman is the only device that can activate it, so the card is
 * carried to A or B and inserted there.
 *
 * Pure data and pure functions: no DOM, no timers, no randomness. Presentation
 * reads these same values, so the light pulse, the beep cadence and the HUD
 * clock can never disagree.
 */

/** Identity of the objective. One card, not duplicable. */
export const CARD = Object.freeze({
  id: 'card-echo',
  name: "Scheggia dell'Eco",
  /** Short label used by the HUD. */
  short: 'Scheggia',
  /** Accent hue shared with the card in world space. */
  accent: 0xb8f2ff,
  /** Rune hue: the part that reads as arcane rather than technological. */
  rune: 0xffd24a,
});

export interface TalismanDef {
  site: 'A' | 'B';
  name: string;
  /** Idle accent of the device, before the card is inserted. */
  idleTint: number;
  /** Active accent while the fuse burns. */
  activeTint: number;
  /** Accent of a successful defuse. */
  defusedTint: number;
}

/** The two permanent site devices. Each has its own silhouette in the renderer. */
export const TALISMANS: Readonly<Record<'A' | 'B', TalismanDef>> = Object.freeze({
  A: { site: 'A', name: 'Talismano del Sole', idleTint: 0x4ad9e8, activeTint: 0xffd24a, defusedTint: 0x6fe3b4 },
  B: { site: 'B', name: 'Talismano della Luna', idleTint: 0x7c5cff, activeTint: 0xff7a5a, defusedTint: 0x6fe3b4 },
});

/** Visible state of a talisman. Presentation maps the simulation state to this. */
export type TalismanState =
  | 'inactive'
  | 'planting'
  | 'activated'
  | 'imminent'
  | 'defused'
  | 'detonated';

/** Feedback band the fuse is in, shared by audio, light and HUD. */
export type BombFeedbackPhase = 'inactive' | 'calm' | 'rising' | 'critical' | 'detonation';

export interface BombFeedback {
  phase: BombFeedbackPhase;
  /** Seconds between two light pulses. */
  pulseInterval: number;
  /** Seconds between two beeps. */
  beepInterval: number;
  /** Base tone, hertz. */
  pitch: number;
  /** 0..1 loudness of the beacon, before distance attenuation. */
  gain: number;
}

/** Fuse thresholds of the three announced bands, seconds. */
export const BOMB_BANDS = Object.freeze({
  /** 40 s -> 25 s: activation, moderate pulse. */
  activationFrom: 40,
  activationTo: 25,
  /** 25 s -> 10 s: the cadence rises steadily. */
  risingTo: 10,
  /** Last 10 s: a different, immediately recognisable signal. */
  criticalFrom: 10,
});

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

/**
 * Fuse feedback for the remaining seconds. Exactly three bands, monotonic
 * urgency: no band ever pulses slower or beeps lower than the one above it.
 */
export function bombFeedback(fuseRemaining: number): BombFeedback {
  const fuse = Math.max(0, fuseRemaining);
  if (fuse <= 0) {
    return { phase: 'detonation', pulseInterval: 0.05, beepInterval: 0.05, pitch: 96, gain: 1 };
  }
  if (fuse > BOMB_BANDS.activationTo) {
    return { phase: 'calm', pulseInterval: 0.9, beepInterval: 1.15, pitch: 620, gain: 0.45 };
  }
  if (fuse > BOMB_BANDS.risingTo) {
    // 25 s -> 10 s: 0.9 -> 0.45 s of pulse, 1.0 -> 0.42 s of beep, rising tone.
    const t = clamp01((BOMB_BANDS.activationTo - fuse) / (BOMB_BANDS.activationTo - BOMB_BANDS.risingTo));
    return {
      phase: 'rising',
      pulseInterval: 0.9 - 0.45 * t,
      beepInterval: 1.0 - 0.58 * t,
      pitch: 620 + 180 * t,
      gain: 0.5 + 0.25 * t,
    };
  }
  // Last 10 s: a new signal, not a faster version of the old one.
  const t = clamp01(1 - fuse / BOMB_BANDS.criticalFrom);
  return {
    phase: 'critical',
    pulseInterval: 0.22 - 0.08 * t,
    beepInterval: 0.2 - 0.07 * t,
    pitch: 1180 + 240 * t,
    gain: 0.8 + 0.2 * t,
  };
}

export interface TalismanInput {
  /** Where the bomb state machine is. */
  status: 'idle' | 'planting' | 'planted' | 'defusing' | 'defused' | 'exploded';
  /** Seconds left on the fuse while planted. */
  fuseRemaining: number;
}

/** Visible state of the device for a given simulation state. */
export function talismanState(input: TalismanInput): TalismanState {
  switch (input.status) {
    case 'idle':
      return 'inactive';
    case 'planting':
      return 'planting';
    case 'planted':
    case 'defusing':
      return input.fuseRemaining <= BOMB_BANDS.criticalFrom ? 'imminent' : 'activated';
    case 'defused':
      return 'defused';
    case 'exploded':
      return 'detonated';
  }
}

/**
 * Spatial audio gain of a world beacon. Inverse-distance with a floor so the
 * device is still faintly audible from across the map, and a near cap so it
 * never clips at point blank.
 */
export function spatialGain(baseGain: number, distance: number, reference = 6): number {
  const d = Math.max(0.001, distance);
  const attenuation = 1 / (1 + d / reference);
  return Math.max(0, Math.min(1, baseGain * attenuation));
}

/**
 * Stereo pan of a world beacon relative to the listener, -1 (left) .. +1 (right).
 * Derived from the listener facing, so the sound follows the camera, not the map.
 */
export function spatialPan(
  listenerX: number,
  listenerZ: number,
  listenerFacing: number,
  sourceX: number,
  sourceZ: number,
): number {
  const dx = sourceX - listenerX;
  const dz = sourceZ - listenerZ;
  const length = Math.hypot(dx, dz);
  if (length < 1e-4) return 0;
  // Right axis of a body facing (sin f, cos f) is (cos f, -sin f).
  const right = (dx * Math.cos(listenerFacing) - dz * Math.sin(listenerFacing)) / length;
  return Math.max(-1, Math.min(1, right));
}
