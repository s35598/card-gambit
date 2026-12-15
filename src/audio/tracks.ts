/**
 * Original chiptune loop definitions for Card Gambit.
 * All melodies are original — no copyrighted themes.
 *
 * Pitch values are MIDI note numbers (null = rest).
 * Patterns are 16th-note grids; A/B sections alternate for variety.
 */

import type { BossMusicThemeId } from '../core/blinds';
import { BOSS_THEME_TRACKS } from './bossTracks';

export type VoiceKind = 'square' | 'triangle' | 'pulse' | 'noise';

export type { BossMusicThemeId };
export type TrackId = 'menu' | 'play' | BossMusicThemeId;

export const DEFAULT_BOSS_THEME: BossMusicThemeId = 'boss';

export interface VoicePattern {
  kind: VoiceKind;
  /** Gain relative to the track mix (0–1). */
  gain: number;
  /** Optional transpose in semitones. */
  transpose?: number;
  /** Pulse duty cycle when kind === 'pulse' (0–1). */
  duty?: number;
  /**
   * Note grid: one entry per 16th step. Numbers are MIDI pitches;
   * null is a rest; a held note is written as the same pitch again
   * (the engine retriggers softly) or use `hold` sentinel via negative
   * of previous — we use null for rest and numbers for attacks.
   */
  notes: (number | null)[];
}

export interface TrackDef {
  id: TrackId;
  bpm: number;
  stepsPerBar: number;
  /** Total bars in one full A+B loop. */
  bars: number;
  voices: VoicePattern[];
}

export const midi = (n: number) => n;

/** Build a repeating phrase to fill `len` steps. */
export function tile(phrase: (number | null)[], len: number): (number | null)[] {
  const out: (number | null)[] = [];
  while (out.length < len) out.push(...phrase);
  return out.slice(0, len);
}

/** Soft arpeggio helper over a chord. */
export function arp(chord: number[], steps: number, pattern: number[]): (number | null)[] {
  return Array.from({ length: steps }, (_, i) => {
    const idx = pattern[i % pattern.length];
    return idx < 0 ? null : chord[idx % chord.length];
  });
}

/* ---------- Menu: calm & moody (~72 BPM, 24 bars) ---------- */

const MENU_BARS = 24;
const MENU_STEPS = MENU_BARS * 16;

// Section A (bars 0–11): Em drone + sparse melody
const menuBassA = tile(
  [midi(40), null, null, null, midi(40), null, midi(43), null, midi(36), null, null, null, midi(38), null, midi(40), null],
  12 * 16,
);
const menuLeadA = tile(
  [
    null, null, midi(64), null, null, midi(67), null, null,
    midi(69), null, null, midi(67), null, null, midi(64), null,
    null, null, midi(62), null, null, midi(64), null, null,
    midi(59), null, null, null, midi(60), null, midi(62), null,
  ],
  12 * 16,
);

// Section B (bars 12–23): lift to Am colour, busier arp
const menuBassB = tile(
  [midi(45), null, null, null, midi(45), null, midi(48), null, midi(41), null, null, null, midi(43), null, midi(45), null],
  12 * 16,
);
const menuLeadB = tile(
  [
    midi(69), null, midi(72), null, midi(69), null, midi(67), null,
    midi(64), null, null, midi(67), null, midi(69), null, null,
    midi(71), null, midi(72), null, midi(69), null, null, midi(67),
    midi(64), null, midi(62), null, midi(60), null, midi(59), null,
  ],
  12 * 16,
);

const menuPad = arp([52, 55, 59, 64], MENU_STEPS, [0, -1, 1, -1, 2, -1, 3, -1, 2, -1, 1, -1, 0, -1, -1, -1]);

export const MENU_TRACK: TrackDef = {
  id: 'menu',
  bpm: 72,
  stepsPerBar: 16,
  bars: MENU_BARS,
  voices: [
    { kind: 'triangle', gain: 0.22, notes: [...menuBassA, ...menuBassB] },
    { kind: 'pulse', gain: 0.12, duty: 0.25, notes: [...menuLeadA, ...menuLeadB] },
    { kind: 'square', gain: 0.07, notes: menuPad },
    {
      kind: 'noise',
      gain: 0.08,
      notes: tile([null, null, null, null, midi(1), null, null, null, null, null, null, null, midi(1), null, null, null], MENU_STEPS),
    },
  ],
};

/* ---------- Play: upbeat ~108 BPM, 16 bars A/B ---------- */

const PLAY_BARS = 16;
const PLAY_STEPS = PLAY_BARS * 16;

const playBassA = tile(
  [
    midi(36), null, null, midi(36), null, null, midi(43), null,
    midi(36), null, midi(38), null, midi(40), null, midi(43), null,
  ],
  8 * 16,
);
const playBassB = tile(
  [
    midi(38), null, null, midi(38), null, null, midi(45), null,
    midi(41), null, midi(40), null, midi(38), null, midi(36), null,
  ],
  8 * 16,
);

const playLeadA = tile(
  [
    midi(60), null, midi(64), null, midi(67), null, midi(64), null,
    midi(60), null, null, midi(62), midi(64), null, midi(67), null,
    midi(69), null, midi(67), null, midi(64), null, midi(60), null,
    midi(62), null, midi(64), null, null, midi(60), null, null,
  ],
  8 * 16,
);
const playLeadB = tile(
  [
    midi(62), null, midi(65), null, midi(69), null, midi(65), null,
    midi(62), null, midi(64), null, midi(65), null, midi(69), null,
    midi(71), null, midi(69), null, midi(65), null, midi(62), null,
    midi(64), null, midi(67), null, midi(64), null, midi(60), null,
  ],
  8 * 16,
);

const playArp = tile(
  arp([48, 52, 55, 60], 16, [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 1, 3, 2, 1, 0]),
  PLAY_STEPS,
);

const playKick = tile(
  [midi(1), null, null, null, midi(1), null, null, null, midi(1), null, null, null, midi(1), null, midi(1), null],
  PLAY_STEPS,
);
const playHat = tile(
  [null, null, midi(2), null, null, null, midi(2), null, null, null, midi(2), null, null, midi(2), null, midi(2)],
  PLAY_STEPS,
);

export const PLAY_TRACK: TrackDef = {
  id: 'play',
  bpm: 108,
  stepsPerBar: 16,
  bars: PLAY_BARS,
  voices: [
    { kind: 'triangle', gain: 0.24, notes: [...playBassA, ...playBassB] },
    { kind: 'square', gain: 0.11, notes: [...playLeadA, ...playLeadB] },
    { kind: 'pulse', gain: 0.08, duty: 0.125, notes: playArp },
    { kind: 'noise', gain: 0.14, notes: playKick.map((n, i) => n ?? playHat[i]) },
  ],
};

/* ---------- Boss: tense ~100 BPM, 20 bars ---------- */

const BOSS_BARS = 20;
const BOSS_STEPS = BOSS_BARS * 16;

const bossBassA = tile(
  [
    midi(34), null, null, midi(34), null, null, midi(34), midi(37),
    midi(34), null, midi(33), null, midi(34), null, null, null,
  ],
  10 * 16,
);
const bossBassB = tile(
  [
    midi(36), null, null, midi(36), null, midi(39), null, null,
    midi(37), null, null, midi(34), null, null, midi(33), null,
  ],
  10 * 16,
);

const bossLeadA = tile(
  [
    midi(58), null, null, midi(58), midi(61), null, null, null,
    midi(58), null, midi(56), null, midi(58), null, null, midi(61),
    null, null, midi(63), null, null, midi(61), null, null,
    midi(58), null, null, null, midi(56), null, midi(54), null,
  ],
  10 * 16,
);
const bossLeadB = tile(
  [
    midi(60), null, midi(63), null, midi(60), null, null, midi(58),
    null, midi(56), null, null, midi(58), null, midi(61), null,
    midi(63), null, null, midi(66), null, null, midi(63), null,
    midi(61), null, midi(58), null, midi(56), null, midi(54), null,
  ],
  10 * 16,
);

const bossPulse = tile(
  [
    midi(46), null, midi(46), null, midi(49), null, midi(46), null,
    midi(46), null, null, midi(44), midi(46), null, midi(49), null,
  ],
  BOSS_STEPS,
);

const bossDrums = tile(
  [
    midi(1), null, midi(2), null, midi(1), null, midi(2), midi(2),
    midi(1), null, midi(2), null, midi(1), midi(2), null, midi(2),
  ],
  BOSS_STEPS,
);

export const BOSS_TRACK: TrackDef = {
  id: 'boss',
  bpm: 100,
  stepsPerBar: 16,
  bars: BOSS_BARS,
  voices: [
    { kind: 'triangle', gain: 0.26, notes: [...bossBassA, ...bossBassB] },
    { kind: 'square', gain: 0.13, notes: [...bossLeadA, ...bossLeadB] },
    { kind: 'pulse', gain: 0.09, duty: 0.5, notes: bossPulse },
    { kind: 'noise', gain: 0.16, notes: bossDrums },
  ],
};

export const TRACKS: Record<TrackId, TrackDef> = {
  menu: MENU_TRACK,
  play: PLAY_TRACK,
  boss: BOSS_TRACK,
  ...BOSS_THEME_TRACKS,
};

export function isTrackId(id: string): id is TrackId {
  return Object.prototype.hasOwnProperty.call(TRACKS, id);
}

export function midiToFreq(midiNote: number): number {
  return 440 * Math.pow(2, (midiNote - 69) / 12);
}
