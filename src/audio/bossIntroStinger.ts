/**
 * One-shot procedural Boss Intro stinger: low drone, rising riser,
 * heartbeat pulse, and a hit on the name slam. Scheduled on the shared
 * AudioContext; respects music mute / volume via the music master bus.
 */

import { getAudioContext, isAudioUnlocked } from './context';
import { duckMusic, isMusicMuted, getMusicVolume } from './music';

export interface StingerOptions {
  /** Extra-long / heavier hit for The House. */
  dramatic?: boolean;
  /** Wall-clock ms until the name slam hit (already speed-scaled). */
  nameHitMs?: number;
  /** Total duck window. */
  durationSec?: number;
}

function tone(
  ac: AudioContext,
  dest: AudioNode,
  opts: {
    freq: number;
    to?: number;
    type?: OscillatorType;
    t0: number;
    dur: number;
    gain: number;
    attack?: number;
  },
) {
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(opts.freq, opts.t0);
  if (opts.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), opts.t0 + opts.dur);
  const atk = opts.attack ?? 0.02;
  g.gain.setValueAtTime(0.0001, opts.t0);
  g.gain.exponentialRampToValueAtTime(opts.gain, opts.t0 + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, opts.t0 + opts.dur);
  osc.connect(g).connect(dest);
  osc.start(opts.t0);
  osc.stop(opts.t0 + opts.dur + 0.02);
}

function noiseBurst(ac: AudioContext, dest: AudioNode, t0: number, dur: number, gain: number, hp = 80) {
  const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = hp;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(dest);
  src.start(t0);
}

/**
 * Plays the boss-intro tension cue. No-ops when music is muted / volume 0 /
 * audio not unlocked. Returns false if nothing was scheduled.
 */
export function playBossIntroStinger(opts: StingerOptions = {}): boolean {
  if (!isAudioUnlocked() || isMusicMuted() || getMusicVolume() === 0) return false;
  const ac = getAudioContext();
  if (!ac) return false;

  const dramatic = opts.dramatic ?? false;
  const durationSec = opts.durationSec ?? (dramatic ? 4.2 : 3.2);
  const nameHit = (opts.nameHitMs ?? 500) / 1000;
  duckMusic(durationSec, dramatic ? 0.12 : 0.18);

  // Local bus into destination so we still hear the stinger while BGM ducks.
  // Master music volume is applied as a scalar so mute/volume stay respected.
  const bus = ac.createGain();
  bus.gain.value = getMusicVolume() * 0.55;
  bus.connect(ac.destination);

  const t0 = ac.currentTime + 0.02;

  // Low drone bed
  tone(ac, bus, { freq: dramatic ? 36 : 42, to: dramatic ? 32 : 38, type: 'sine', t0, dur: durationSec * 0.9, gain: 0.22, attack: 0.12 });
  tone(ac, bus, { freq: dramatic ? 55 : 62, type: 'triangle', t0: t0 + 0.05, dur: durationSec * 0.85, gain: 0.1, attack: 0.2 });

  // Rising riser (saw into filter)
  {
    const osc = ac.createOscillator();
    const filter = ac.createBiquadFilter();
    const g = ac.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(80, t0);
    osc.frequency.exponentialRampToValueAtTime(dramatic ? 520 : 360, t0 + nameHit);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(200, t0);
    filter.frequency.exponentialRampToValueAtTime(dramatic ? 2400 : 1600, t0 + nameHit);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.12, t0 + nameHit * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + nameHit + 0.15);
    osc.connect(filter).connect(g).connect(bus);
    osc.start(t0);
    osc.stop(t0 + nameHit + 0.2);
  }

  // Heartbeat pulses before the hit
  const beatGap = dramatic ? 0.42 : 0.5;
  for (let i = 0; i < (dramatic ? 4 : 3); i++) {
    const bt = t0 + 0.25 + i * beatGap;
    if (bt >= t0 + nameHit - 0.05) break;
    tone(ac, bus, { freq: 70, to: 40, type: 'sine', t0: bt, dur: 0.16, gain: 0.2, attack: 0.005 });
    noiseBurst(ac, bus, bt, 0.08, 0.08, 120);
  }

  // Name slam hit
  const hit = t0 + nameHit;
  tone(ac, bus, { freq: dramatic ? 48 : 55, to: 28, type: 'sine', t0: hit, dur: 0.45, gain: dramatic ? 0.38 : 0.28, attack: 0.004 });
  tone(ac, bus, { freq: dramatic ? 110 : 130, to: 60, type: 'triangle', t0: hit, dur: 0.28, gain: 0.14, attack: 0.004 });
  noiseBurst(ac, bus, hit, dramatic ? 0.35 : 0.22, dramatic ? 0.22 : 0.14, dramatic ? 200 : 280);

  return true;
}
