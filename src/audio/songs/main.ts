/**
 * Menu, in-run and end-of-run songs. All melodies are original.
 * Notation: see `../song.ts`.
 */

import type { DrumId, SongSpec } from '../song';

const BACKBEAT: Partial<Record<DrumId, string>> = {
  kick: 'x.......x.x.....',
  snare: '....x.......x...',
  hat: 'x.x.x.x.x.x.x.x.',
};

/* ---------- Menu ---------- */

/** Smoky, woozy organ lounge (A dorian, swung). */
export const MENU_NEON_LOUNGE: SongSpec = {
  id: 'menu',
  title: 'Neon Lounge',
  group: 'menu',
  bpm: 84,
  key: 57,
  mode: 'dorian',
  swing: 0.22,
  lead: { sound: 'organ', gain: 0.5, base: 69, reverb: 0.3, delay: 0.18, pan: 0.1 },
  harmony: { sound: 'epiano', gain: 0.32, pan: -0.25, reverb: 0.3 },
  counter: { sound: 'bell', gain: 0.18, base: 81, reverb: 0.4, delay: 0.25, pan: 0.3 },
  bass: { sound: 'bass_upright', gain: 0.75, base: 33, pattern: 'R.....R.5.....a.' },
  comp: { sound: 'epiano', gain: 0.32, base: 57, pattern: '..C.....C...C...', reverb: 0.3, pan: -0.2 },
  pad: { sound: 'pad', gain: 0.4, base: 57, reverb: 0.5 },
  drums: { kick: 'x.......x.x.....', brush: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' },
  lightDrums: { hat: 'x...x...x...x...', brush: '....x.......x...' },
  sections: {
    I: { chords: '17 4 7 5M' },
    A: {
      chords: '17 4 7 3 17 4 2 5M',
      melody: `5 - - 3 4 5 . 1' | 7 - 6 - 4 - . . | 5 - - 3 4 5 . 2' | 3' - 2' 1' 7 - . .
               5 - - 3 4 5 . 1' | 7 - 6 - 4 - 6 7 | 4 - 6 - 1' - 6 4 | 5 - - - #7 - - .`,
    },
    B: {
      chords: '4 3 7 1 4 3 2 5M',
      melody: `6 - - - 5 - 4 - | 3 - - - 4 - 5 - | 7 - - - 6 - 5 - | 1' - - - - - . .
               6 - - - 5 - 4 - | 3 - 4 - 5 - 1' - | 2' - 1' - 7 - 6 - | 5 - - - - - #7, -`,
    },
  },
  form: ['I:bcpt', 'A:lbcd', 'B:lbcpd', 'A:lobcdx', 'B:lhbcpd'],
  loopFrom: 1,
};

/** Warm Sunday-morning harp and flute (F major). */
export const MENU_SUNDAY_TABLE: SongSpec = {
  id: 'menu_sunday',
  title: 'Sunday Table',
  group: 'menu',
  bpm: 100,
  key: 65,
  mode: 'major',
  lead: { sound: 'flute', gain: 0.42, base: 65, reverb: 0.3, delay: 0.12, pan: 0.15 },
  harmony: { sound: 'marimba', gain: 0.3, pan: -0.3, reverb: 0.25 },
  counter: { sound: 'bell', gain: 0.16, base: 77, reverb: 0.4, pan: -0.2 },
  bass: { sound: 'bass_upright', gain: 0.7, base: 41, pattern: 'R.......5.....R.' },
  comp: { sound: 'pluck', gain: 0.3, base: 53, pattern: '0.2.1.3.4.3.2.1.', reverb: 0.25, pan: -0.25 },
  pad: { sound: 'strings', gain: 0.3, base: 53, reverb: 0.4 },
  drums: { kick: 'x.......x.......', rim: '....x.......x...', shaker: 'gxgxgxgxgxgxgxgx' },
  lightDrums: { shaker: '..x...x...x...x.' },
  sections: {
    I: { chords: '1 4 1 5' },
    A: {
      chords: '1 3 4 1 6 2 5 5',
      melody: `3 - 2 1 2 - 3 5 | 3 - - - . . 2 3 | 4 - 3 4 6 - 5 4 | 3 - - - 1 - . .
               6 - 5 6 1' - 6 5 | 4 - - 5 6 - 5 4 | 5 - 4 3 2 - 1 2 | 2 - - - . . 1 2`,
    },
    B: {
      chords: '4 5 3 6 2 5 1 1',
      melody: `6 - - 5 4 - 1' - | 2' - - 1' 7 - 5 - | 7 - - 6 5 - 3 - | 6 - - - - - . .
               4 - 6 - 1' - 2' - | 3' - 2' - 1' - 7 - | 1' - - - 3 - 5 - | 1' - - - . . . 2`,
    },
  },
  form: ['I:bct', 'A:lbct', 'B:lbcd', 'A:lobcd', 'B:lhbcpd'],
  loopFrom: 1,
};

/** Late-night music box over soft lo-fi drums (E minor). */
export const MENU_AFTER_HOURS: SongSpec = {
  id: 'menu_after_hours',
  title: 'After Hours',
  group: 'menu',
  bpm: 76,
  key: 64,
  mode: 'minor',
  lead: { sound: 'bell', gain: 0.5, base: 76, reverb: 0.45, delay: 0.25, pan: 0.1 },
  counter: { sound: 'flute', gain: 0.26, base: 64, reverb: 0.4, pan: -0.25 },
  bass: { sound: 'bass_sub', gain: 0.7, base: 40, pattern: 'R.......5.....R.' },
  comp: { sound: 'epiano', gain: 0.34, base: 52, pattern: 'C.......C.....-.', reverb: 0.35, pan: -0.15 },
  pad: { sound: 'strings', gain: 0.32, base: 52, reverb: 0.55 },
  drums: { kick: 'x......x..x.....', snare: '....x.......x...', hat: 'x.xgx.xgx.xgx.xg' },
  lightDrums: { hat: 'x.x.x.x.x.x.x.x.' },
  drumGain: 0.75,
  sections: {
    I: { chords: '1 6' },
    A: {
      chords: '1 6 3 7 1 6 4 5M',
      melody: `. 3 5 1' 7 - 5 - | 6 - 5 - 3 - - - | . 3 5 3' 2' - 1' - | 7 - - - . . . .
               . 3 5 1' 7 - 5 - | 6 - 5 - 3 - 1 - | 4 - 3 - 1 - 3 - | 5 - - - #7 - - -`,
    },
    B: {
      chords: '4 7 3 6 4 7 5M 5M',
      melody: `1' - - 7 6 - 4 - | 4 - - 2 7, - - - | 3 - 5 - 1' - 7 6 | 5 - - - - - . .
               1' - - 7 6 - 4 - | 2' - - 1' 7 - 6 - | 5 - - #7 2' - - - | #7 - - - . . . .`,
    },
  },
  form: ['I:pt', 'A:lbcpt', 'B:lbcpd', 'A:lobcpd'],
  loopFrom: 1,
};

/* ---------- In-run ---------- */

/** Funky organ-and-chip groove (C minor). */
export const PLAY_CHIP_HUSTLE: SongSpec = {
  id: 'play',
  title: 'Chip Hustle',
  group: 'play',
  bpm: 108,
  key: 60,
  mode: 'minor',
  lead: { sound: 'organ', gain: 0.46, base: 72, reverb: 0.22, delay: 0.14, pan: 0.12 },
  harmony: { sound: 'thin', gain: 0.18, pan: -0.3, reverb: 0.2 },
  counter: { sound: 'square', gain: 0.2, base: 60, reverb: 0.15, pan: -0.25 },
  bass: { sound: 'bass_slap', gain: 0.65, base: 36, pattern: 'R..R..o.R.R.5.o.' },
  comp: { sound: 'epiano', gain: 0.3, base: 55, pattern: '....C.......C..-', reverb: 0.25, pan: -0.2 },
  pad: { sound: 'pad', gain: 0.3, base: 60, reverb: 0.4 },
  drums: { kick: 'x.....x.x.....x.', snare: '....x.......x...', hat: 'x.xgx.xgx.xgx.xg' },
  sections: {
    I: { chords: '1 1' },
    A: {
      chords: '1 6 4 5M 1 6 4 5M',
      melody: `5 . 3 5 . 1' . 7 | 1' - - 6 - - 5 - | 4 . 2 4 . 7 . 6 | 5 - - - . #7 2' .
               5 . 3 5 . 1' . 7 | 1' - - 6 - 7 1' 2' | 3' - 2' 1' - 6 4 - | 5 - - - #7, - 2 -`,
    },
    B: {
      chords: '6 7 3 3 6 7 5M 5M',
      melody: `3' - - 2' 1' - 6 - | 2' - - 1' 7 - 4 - | 5 - 7 - 3' - 2' - | 3' - - - - - . .
               3' - - 2' 1' - 6 - | 2' - - 3' 4' - 2' - | 5 - #7 - 2' - #7 - | 5 - - - - - . .`,
    },
  },
  form: ['I:bd', 'A:lbcdx', 'B:lhbcpd', 'A:lobcd', 'B:lhobcpd'],
  loopFrom: 1,
};

/** Bouncy, sunny chiptune with offbeat guitar chops (G major). */
export const PLAY_LUCKY_STREAK: SongSpec = {
  id: 'play_lucky',
  title: 'Lucky Streak',
  group: 'play',
  bpm: 116,
  key: 67,
  mode: 'major',
  lead: { sound: 'square', gain: 0.3, base: 67, reverb: 0.18, delay: 0.12, pan: 0.1 },
  harmony: { sound: 'thin', gain: 0.18, pan: -0.3 },
  counter: { sound: 'bell', gain: 0.18, base: 79, reverb: 0.35, pan: -0.2 },
  bass: { sound: 'bass_pulse', gain: 0.55, base: 43, pattern: 'R.o.R.o.5.o.R.o.' },
  comp: { sound: 'pluck', gain: 0.3, base: 55, pattern: '..C...C...C...C.', pan: -0.25, reverb: 0.15 },
  drums: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', shaker: 'gggggggggggggggg' },
  sections: {
    I: { chords: '1 5' },
    A: {
      chords: '1 5 6 4 1 5 4,5 1',
      melody: `3 - 5 - 6 5 3 - | 2 - 3 2 7, - 5, - | 3 - 5 - 6 5 3 - | 1' - - - 7 - 6 -
               3 - 5 - 6 5 3 - | 2 - 3 2 7, - 5, - | 4 - 6 - 7 - 2' - | 1' - - - . . 5 -`,
    },
    B: {
      chords: '4 5 3 6 4 5 6 5',
      melody: `. 6 6 5 6 - 1' - | 7 - 6 - 5 - - - | . 5 5 4 5 - 7 - | 6 - 5 - 3 - - -
               . 6 6 5 6 - 1' - | 2' - 1' - 7 - 5 - | 6 - 5 6 1' - 6 - | 7 - - - 2' - - -`,
    },
  },
  form: ['I:bct', 'A:lbcdx', 'B:lbcd', 'A:lobcd', 'B:lhobcd'],
  loopFrom: 1,
};

/** Neon synthwave arps (D dorian). */
export const PLAY_HIGH_ROLLER: SongSpec = {
  id: 'play_high_roller',
  title: 'High Roller',
  group: 'play',
  bpm: 112,
  key: 62,
  mode: 'dorian',
  lead: { sound: 'sawlead', gain: 0.42, base: 62, reverb: 0.25, delay: 0.22, pan: 0.05 },
  harmony: { sound: 'thin', gain: 0.16, pan: 0.3 },
  counter: { sound: 'bell', gain: 0.16, base: 74, reverb: 0.4, pan: -0.3 },
  bass: { sound: 'bass_synth', gain: 0.5, base: 38, pattern: 'R.R.o.R.R.R.o.R.' },
  comp: { sound: 'thin', gain: 0.17, base: 62, pattern: '0123432101234321', delay: 0.2, pan: -0.3 },
  pad: { sound: 'pad', gain: 0.38, base: 50, reverb: 0.5 },
  drums: { kick: 'x...x...x...x...', clap: '....x.......x...', hat: '..x...x...x...x.', ohat: '..............x.' },
  sections: {
    I: { chords: '1 7 4 4' },
    A: {
      chords: '1 7 4 4 1 7 3 5',
      melody: `5 - - 3 - 1 2 3 | 2 - - 7, - 5, 7, 1 | 6 - - 4 - 2 3 4 | 3 - - - 2 - 1 -
               5 - - 3 - 1 2 3 | 2 - - 7, - 5, 7, 1 | 3 - 5 - 1' - 7 - | 5 - - - - - . .`,
    },
    B: {
      chords: '3 7 4 1 3 7 5 5',
      melody: `3' - - - 2' - 1' - | 7 - - - 1' - 2' - | 4' - - - 3' - 2' - | 1' - - - - - 5 6
               3' - - - 2' - 1' - | 7 - - - 1' - 2' - | 2' - 1' - 7 - 5 - | 5 - - - - - . .`,
    },
  },
  form: ['I:bcpt', 'A:lbcpdx', 'B:lhbcpd', 'A:lobcpd'],
  loopFrom: 1,
};

/** Driving gothic chiptune with organ doubling (A harmonic minor). */
export const PLAY_NIGHT_SHIFT: SongSpec = {
  id: 'play_night_shift',
  title: 'Night Shift',
  group: 'play',
  bpm: 124,
  key: 57,
  mode: 'harmonic',
  lead: { sound: 'square', gain: 0.3, base: 69, reverb: 0.2, delay: 0.1, pan: 0.1 },
  harmony: { sound: 'thin', gain: 0.17, pan: -0.3 },
  counter: { sound: 'organ', gain: 0.34, base: 57, reverb: 0.3, pan: -0.15 },
  bass: { sound: 'bass_pulse', gain: 0.55, base: 33, pattern: 'R.o.R.o.R.o.R.o.' },
  comp: { sound: 'thin', gain: 0.13, base: 57, pattern: '0120012001200120', pan: 0.3, delay: 0.1 },
  pad: { sound: 'choir', gain: 0.3, base: 57, reverb: 0.5 },
  drums: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' },
  sections: {
    I: { chords: '1 1' },
    A: {
      chords: '1 6 4 5 1 6 7 5',
      melody: `1 - 5 - 1' - 7 1' | 6 - 5 - 3 - 1 - | 4 - 6 - 1' - 2' 3' | 2' - - - 7 - - -
               1 - 5 - 1' - 7 1' | 3' - 2' 1' 6 - 1' - | 7 - 2' - 4' - 3' 2' | 7 - - - 5 - - -`,
    },
    B: {
      chords: '6 3M 4 1 6 3M 2 5',
      melody: `3' - - - 1' - 6 - | 5 - - 3 5 - 1' - | 6 - - 4 6 - 2' - | 1' - - - - - . .
               3' - - - 1' - 6 - | 5 - - 3 5 - 1' - | 2' - 4' - 3' - 2' - | 7 - - - 5 - - -`,
    },
  },
  form: ['I:bd', 'A:lhbcdx', 'B:lbcpd', 'A:lohbcd', 'B:lobcpdx'],
  loopFrom: 1,
};

/* ---------- End of run ---------- */

export const END_GAME_OVER: SongSpec = {
  id: 'gameover',
  title: 'Last Hand',
  group: 'end',
  bpm: 70,
  key: 60,
  mode: 'harmonic',
  lead: { sound: 'epiano', gain: 0.5, base: 72, reverb: 0.5, delay: 0.2 },
  bass: { sound: 'bass_sub', gain: 0.6, base: 36, pattern: 'R-------5-------' },
  pad: { sound: 'strings', gain: 0.34, base: 55, reverb: 0.6 },
  drums: {},
  sections: {
    A: {
      chords: '1 6 4 5M 1 6 2 5M',
      melody: `5 - - 4 3 - - - | 1 - - 7, 6, - - - | 6 - - 5 4 - - - | #7, - - - 2 - - -
               5 - - 4 3 - 1 - | 3 - - 2 1 - 6, - | 2 - - - 4 - - - | 7, - - - - - . .`,
    },
  },
  form: ['A:lbp'],
};

export const END_VICTORY: SongSpec = {
  id: 'victory',
  title: 'House Always Loses',
  group: 'end',
  bpm: 120,
  key: 60,
  mode: 'major',
  lead: { sound: 'brass', gain: 0.42, base: 72, reverb: 0.3, delay: 0.1 },
  harmony: { sound: 'brass', gain: 0.24, pan: -0.25, reverb: 0.3 },
  counter: { sound: 'bell', gain: 0.18, base: 84, reverb: 0.4, pan: 0.3 },
  bass: { sound: 'bass_tri', gain: 0.6, base: 36, pattern: 'R...5...R...5.o.' },
  comp: { sound: 'pluck', gain: 0.28, base: 60, pattern: '0.1.2.1.0.1.2.1.', pan: -0.3 },
  drums: BACKBEAT,
  sections: {
    A: {
      chords: '1 4 5 1 6 4 5 1',
      melody: `5, - 1 - 3 - 5 - | 6 - 5 - 4 - 6 - | 5 - - 4 3 - 2 - | 3 - - - 1 - - -
               1' - - 7 6 - 5 - | 4 - 6 - 1' - 2' - | 2' - - - 7 - 5 - | 1' - - - - - . .`,
    },
  },
  form: ['A:lhobcdx'],
};

export const MAIN_SONGS: SongSpec[] = [
  MENU_NEON_LOUNGE,
  MENU_SUNDAY_TABLE,
  MENU_AFTER_HOURS,
  PLAY_CHIP_HUSTLE,
  PLAY_LUCKY_STREAK,
  PLAY_HIGH_ROLLER,
  PLAY_NIGHT_SHIFT,
  END_GAME_OVER,
  END_VICTORY,
];
