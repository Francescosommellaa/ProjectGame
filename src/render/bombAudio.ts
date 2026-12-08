/**
 * Talisman beacon audio.
 *
 * Spatial and distance-attenuated: the beep pans according to where the device
 * is relative to the listener's facing, and fades with distance. The cadence and
 * pitch come from `bombFeedback` in the simulation module, the same function the
 * talisman light and the HUD read, so sound, light and clock stay in sync.
 *
 * The audio context is created on the first user gesture only: browsers block
 * audio before that, and a silent game must never throw.
 */

import type { BombFeedback } from '../sim/bomb';
import { spatialGain } from '../sim/bomb';

export interface BombAudio {
  /** Call from a real user gesture; safe to call many times. */
  unlock(): void;
  /**
   * Advance the beacon. `distance` and `pan` are relative to the listener;
   * `active` is false while the fuse is not burning (buy phase, round end).
   */
  update(dt: number, feedback: BombFeedback, distance: number, pan: number, active: boolean): void;
  /** The controlled blast: one shot, distance-attenuated. */
  detonate(distance: number, pan: number): void;
  dispose(): void;
}

export function createBombAudio(): BombAudio {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  let beepTimer = 0;

  function unlock(): void {
    if (context) {
      if (context.state === 'suspended') void context.resume();
      return;
    }
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    context = new Ctor();
    master = context.createGain();
    master.gain.value = 0.5;
    master.connect(context.destination);
  }

  function tone(pitch: number, volume: number, pan: number, duration: number, type: OscillatorType): void {
    if (!context || !master || volume <= 0.001) return;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const panner = context.createStereoPanner();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(pitch, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
    oscillator.connect(gain).connect(panner).connect(master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
      panner.disconnect();
    };
  }

  function update(dt: number, feedback: BombFeedback, distance: number, pan: number, active: boolean): void {
    if (!active) {
      beepTimer = 0;
      return;
    }
    beepTimer -= dt;
    if (beepTimer > 0) return;
    beepTimer = Math.max(0.05, feedback.beepInterval);
    const volume = spatialGain(feedback.gain, distance) * 0.32;
    const critical = feedback.phase === 'critical';
    tone(feedback.pitch, volume, pan, critical ? 0.075 : 0.11, 'sine');
    // The last ten seconds are a two-part signal, not just a faster one.
    if (critical) tone(feedback.pitch * 1.5, volume * 0.7, pan, 0.05, 'triangle');
  }

  function detonate(distance: number, pan: number): void {
    if (!context || !master) return;
    const now = context.currentTime;
    const volume = Math.max(0.05, spatialGain(1, distance, 9)) * 0.9;

    // Low body of the blast.
    const body = context.createOscillator();
    const bodyGain = context.createGain();
    const panner = context.createStereoPanner();
    body.type = 'sine';
    body.frequency.setValueAtTime(110, now);
    body.frequency.exponentialRampToValueAtTime(38, now + 0.7);
    bodyGain.gain.setValueAtTime(volume, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
    body.connect(bodyGain).connect(panner).connect(master);
    body.start(now);
    body.stop(now + 1);
    body.onended = () => {
      body.disconnect();
      bodyGain.disconnect();
      panner.disconnect();
    };

    // Noise crack, kept short and low so it never masks the fight.
    const length = Math.floor(context.sampleRate * 0.35);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) {
      const decay = 1 - index / length;
      data[index] = (Math.random() * 2 - 1) * decay * decay;
    }
    const source = context.createBufferSource();
    const noiseGain = context.createGain();
    const noiseFilter = context.createBiquadFilter();
    noiseFilter.type = 'lowpass';
    noiseFilter.frequency.setValueAtTime(1800, now);
    noiseFilter.frequency.exponentialRampToValueAtTime(220, now + 0.3);
    noiseGain.gain.setValueAtTime(volume * 0.7, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    source.buffer = buffer;
    source.connect(noiseFilter).connect(noiseGain).connect(panner);
    source.start(now);
    source.stop(now + 0.36);
    source.onended = () => {
      source.disconnect();
      noiseFilter.disconnect();
      noiseGain.disconnect();
    };
  }

  function dispose(): void {
    if (context) void context.close();
    context = null;
    master = null;
  }

  return { unlock, update, detonate, dispose };
}
