/**
 * Retro chiptune sound effects, as pure data.
 *
 * Every SFX slot has a recipe: a handful of short notes on NES-style voices
 * (narrow pulse, square, triangle, LFSR noise). `sfx.ts` renders a recipe with
 * Web Audio, or plays `src/sfx/<slot>.mp3` instead when that file exists.
 *
 * The palette is deliberately soft: low peaks, short tails, no harsh square
 * leads in the upper register, and everything passes a gentle low-pass on the
 * SFX bus so it sits under the music instead of on top of it.
 */

export type ChipWave = 'pulse12' | 'pulse25' | 'square' | 'triangle' | 'noise' | 'metal';

export interface ChipNote {
  wave: ChipWave;
  /**
   * Pitch as a MIDI note (69 = A4) for tonal voices. For noise voices it is the
   * "clock": higher = brighter hiss (same scale, so 96 ≈ bright, 60 ≈ rumble).
   */
  midi: number;
  /** Start, seconds after the trigger. */
  t: number;
  /** Length in seconds. */
  d: number;
  /** Peak level, 0..1 (before the per-sound gain). */
  v: number;
  /** Pitch bend over the note, in semitones (negative = falls). */
  slide?: number;
  /** Fast arpeggio offsets in semitones, one per 1/60 s frame (chip "chord"). */
  arp?: number[];
  /** Vibrato depth in semitones (6 Hz). */
  vib?: number;
  /** Hold full level for this share of the note before decaying (0..1). */
  hold?: number;
}

export interface ChipSound {
  notes: ChipNote[];
  /** Overall level of the sound. */
  gain: number;
}

export interface ChipParams {
  /** Position in a scoring sequence (rising pitch). */
  step?: number;
  /** Voice pitch multiplier (boss dialogue). */
  pitch?: number;
  /** Voice timbre for boss reactions (each boss has its own). */
  voice?: ChipWave;
  /** Index of a card in a batch (deal). */
  index?: number;
  /** Random source in [0, 1); injectable for tests. */
  random?: () => number;
}

/** All SFX slots. A file `src/sfx/<slot>.mp3` (or .ogg/.m4a/.wav) replaces the chiptune version. */
export const SFX_SLOTS = [
  'hover',
  'click',
  'select',
  'deselect',
  'deal',
  'shuffle',
  'play',
  'discard',
  'chips',
  'mult',
  'xmult',
  'total',
  'joker',
  'money',
  'buy',
  'sell',
  'reroll',
  'pack_open',
  'pack_pick',
  'tarot',
  'playbook',
  'burn',
  'shatter',
  'skip',
  'big_win',
  'win',
  'lose',
  'game_over',
  'error',
  'achievement',
  'boss_slam',
  'boss_letter',
  'talk',
  'boss_laugh',
  'boss_angry',
  'boss_shock',
  'boss_defeat',
  'dice_roll',
  'slot_spin',
  'reel_stop',
  'side_win',
  'side_lose',
  'jackpot',
  'event_sting',
  'punch',
  'block',
  'engine',
] as const;

export type SfxSlot = (typeof SFX_SLOTS)[number];

/** Pentatonic ladder for rising scoring chimes (never sounds "wrong" over the music). */
export const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
const penta = (step = 0) => PENTATONIC[Math.min(Math.max(0, Math.floor(step)), PENTATONIC.length - 1)];

/** MIDI note → Hz. */
export const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

/** Notes played one after another, `gap` seconds apart. */
function run(wave: ChipWave, midis: number[], gap: number, d: number, v: number, extra: Partial<ChipNote> = {}, t0 = 0): ChipNote[] {
  return midis.map((midi, i) => ({ wave, midi, t: t0 + i * gap, d, v, ...extra }));
}

/** A note plus a quiet copy a beat later: the classic chip "echo". */
function echo(note: ChipNote, delay = 0.06, level = 0.35): ChipNote[] {
  return [note, { ...note, t: note.t + delay, v: note.v * level }];
}

export const CHIP_RECIPES: Record<SfxSlot, (p: ChipParams) => ChipSound> = {
  hover: () => ({ gain: 0.35, notes: [{ wave: 'pulse12', midi: 93, t: 0, d: 0.022, v: 0.5 }] }),

  click: () => ({
    gain: 0.45,
    notes: [{ wave: 'pulse25', midi: 84, t: 0, d: 0.035, v: 0.7, slide: -3 }],
  }),

  select: () => ({
    gain: 0.45,
    notes: run('pulse25', [79, 86], 0.028, 0.04, 0.7),
  }),

  deselect: () => ({
    gain: 0.4,
    notes: run('pulse25', [84, 77], 0.028, 0.04, 0.65),
  }),

  /** Card dealt into the hand: a soft "thwip". `index` staggers a whole hand. */
  deal: ({ index = 0 }) => {
    const t = index * 0.045;
    return {
      gain: 0.4,
      notes: [
        { wave: 'noise', midi: 88, t, d: 0.035, v: 0.55, slide: -10 },
        { wave: 'triangle', midi: 64 + (index % 5) * 2, t, d: 0.03, v: 0.6 },
      ],
    };
  },

  shuffle: () => ({
    gain: 0.35,
    notes: [0, 1, 2, 3, 4, 5].map((i) => ({ wave: 'noise' as const, midi: i % 2 ? 84 : 90, t: i * 0.038, d: 0.03, v: 0.6 })),
  }),

  /** Hand pushed to the table. */
  play: () => ({
    gain: 0.5,
    notes: [
      { wave: 'triangle', midi: 52, t: 0, d: 0.11, v: 0.8, slide: 12 },
      { wave: 'noise', midi: 80, t: 0, d: 0.05, v: 0.35, slide: -12 },
      { wave: 'pulse12', midi: 76, t: 0.05, d: 0.06, v: 0.35 },
    ],
  }),

  discard: () => ({
    gain: 0.4,
    notes: [
      { wave: 'noise', midi: 86, t: 0, d: 0.14, v: 0.5, slide: -24 },
      { wave: 'pulse12', midi: 74, t: 0, d: 0.1, v: 0.4, slide: -9 },
    ],
  }),

  /** One scoring card adds chips: a little coin "ding" that climbs the scale. */
  chips: ({ step = 0 }) => ({
    gain: 0.42,
    notes: echo({ wave: 'pulse25', midi: 74 + penta(step), t: 0, d: 0.075, v: 0.7, hold: 0.2 }, 0.05, 0.3),
  }),

  /** +Mult: a rounder, lower two-voice hit. */
  mult: ({ step = 0 }) => ({
    gain: 0.45,
    notes: [
      { wave: 'square', midi: 62 + penta(step), t: 0, d: 0.09, v: 0.5, arp: [0, 7, 12] },
      { wave: 'triangle', midi: 38 + penta(step), t: 0, d: 0.12, v: 0.9, slide: -5 },
    ],
  }),

  /** ×Mult: quick rising arpeggio with a bass drop. */
  xmult: () => ({
    gain: 0.5,
    notes: [
      ...run('pulse25', [72, 76, 79, 84], 0.032, 0.07, 0.55),
      { wave: 'triangle', midi: 36, t: 0, d: 0.22, v: 0.9, slide: 12 },
      { wave: 'noise', midi: 70, t: 0, d: 0.08, v: 0.3, slide: -12 },
    ],
  }),

  /** Final score lands. */
  total: () => ({
    gain: 0.5,
    notes: [
      { wave: 'triangle', midi: 43, t: 0, d: 0.22, v: 0.95, slide: 12 },
      { wave: 'pulse25', midi: 67, t: 0, d: 0.22, v: 0.4, arp: [0, 4, 7, 12], hold: 0.4 },
      { wave: 'noise', midi: 66, t: 0, d: 0.12, v: 0.3 },
    ],
  }),

  /** A joker fires: tiny high sparkle, quiet so chip/mult chimes still lead. */
  joker: () => ({
    gain: 0.38,
    notes: [
      { wave: 'pulse12', midi: 88, t: 0, d: 0.05, v: 0.55, slide: 5 },
      ...echo({ wave: 'pulse12', midi: 95, t: 0.035, d: 0.06, v: 0.5 }, 0.05, 0.35),
    ],
  }),

  /** Classic two-note coin. */
  money: () => ({
    gain: 0.42,
    notes: [
      { wave: 'pulse25', midi: 83, t: 0, d: 0.06, v: 0.7, hold: 0.8 },
      { wave: 'pulse25', midi: 88, t: 0.06, d: 0.2, v: 0.7, hold: 0.15 },
    ],
  }),

  buy: () => ({
    gain: 0.42,
    notes: [
      ...run('pulse25', [79, 84, 91], 0.045, 0.06, 0.6, { hold: 0.6 }),
      { wave: 'pulse25', midi: 88, t: 0.15, d: 0.18, v: 0.45 },
      { wave: 'triangle', midi: 55, t: 0, d: 0.12, v: 0.6 },
    ],
  }),

  sell: () => ({
    gain: 0.4,
    notes: [
      { wave: 'pulse25', midi: 88, t: 0, d: 0.06, v: 0.6, hold: 0.8 },
      { wave: 'pulse25', midi: 81, t: 0.06, d: 0.16, v: 0.55 },
    ],
  }),

  reroll: () => ({
    gain: 0.35,
    notes: [
      ...run('pulse12', [72, 76, 79, 84, 79, 76, 72], 0.026, 0.03, 0.6),
      { wave: 'noise', midi: 86, t: 0, d: 0.05, v: 0.3 },
    ],
  }),

  /** Booster pack torn open, then a sparkle as the cards fan out. */
  pack_open: () => ({
    gain: 0.4,
    notes: [
      { wave: 'noise', midi: 70, t: 0, d: 0.26, v: 0.55, slide: 26, hold: 0.6 },
      ...run('pulse12', [84, 88, 91, 96], 0.045, 0.06, 0.5, {}, 0.24),
      { wave: 'triangle', midi: 60, t: 0.24, d: 0.2, v: 0.6 },
    ],
  }),

  pack_pick: () => ({
    gain: 0.42,
    notes: [
      ...run('pulse25', [84, 91], 0.05, 0.07, 0.6),
      { wave: 'triangle', midi: 60, t: 0, d: 0.1, v: 0.6 },
    ],
  }),

  /** Tarot card used: mysterious minor arpeggio with vibrato. */
  tarot: () => ({
    gain: 0.4,
    notes: [
      ...run('triangle', [57, 60, 64, 69], 0.07, 0.1, 0.75),
      ...run('pulse12', [81, 84, 88], 0.07, 0.09, 0.35, {}, 0.07),
      { wave: 'pulse12', midi: 93, t: 0.28, d: 0.32, v: 0.4, vib: 0.4, hold: 0.3 },
    ],
  }),

  /** Playbook levels up a hand. */
  playbook: () => ({
    gain: 0.42,
    notes: [
      ...run('pulse25', [72, 76, 79, 84], 0.05, 0.06, 0.6),
      { wave: 'pulse25', midi: 88, t: 0.2, d: 0.24, v: 0.6, vib: 0.25, hold: 0.3 },
      { wave: 'triangle', midi: 48, t: 0, d: 0.2, v: 0.7, slide: 12 },
    ],
  }),

  /** Card burns away (destroyed or sold). */
  burn: () => ({
    gain: 0.38,
    notes: [
      { wave: 'noise', midi: 90, t: 0, d: 0.38, v: 0.55, slide: -30, hold: 0.2 },
      { wave: 'pulse12', midi: 72, t: 0, d: 0.2, v: 0.3, slide: -12 },
    ],
  }),

  /** Glass card breaks. */
  shatter: () => ({
    gain: 0.38,
    notes: [
      { wave: 'metal', midi: 96, t: 0, d: 0.22, v: 0.5 },
      ...run('pulse12', [96, 91, 88, 84], 0.03, 0.04, 0.35),
    ],
  }),

  /** Blind skipped for a tag: a whoosh and a coin. */
  skip: () => ({
    gain: 0.4,
    notes: [
      { wave: 'noise', midi: 72, t: 0, d: 0.16, v: 0.45, slide: 20 },
      { wave: 'pulse25', midi: 83, t: 0.12, d: 0.05, v: 0.6 },
      { wave: 'pulse25', midi: 88, t: 0.17, d: 0.16, v: 0.6 },
    ],
  }),

  /** Huge hand: a short fanfare. */
  big_win: () => ({
    gain: 0.45,
    notes: [
      ...run('pulse25', [72, 76, 79], 0.08, 0.075, 0.6, { hold: 0.7 }),
      { wave: 'pulse25', midi: 84, t: 0.24, d: 0.5, v: 0.6, vib: 0.3, hold: 0.35 },
      ...run('pulse12', [76, 79, 84], 0.08, 0.075, 0.3),
      { wave: 'pulse12', midi: 88, t: 0.24, d: 0.5, v: 0.3, vib: 0.3, hold: 0.35 },
      ...run('triangle', [48, 55, 60], 0.08, 0.08, 0.8),
      { wave: 'triangle', midi: 48, t: 0.24, d: 0.45, v: 0.8 },
      { wave: 'noise', midi: 94, t: 0.24, d: 0.3, v: 0.25 },
    ],
  }),

  /** Blind beaten / run won. */
  win: () => ({
    gain: 0.42,
    notes: [
      ...run('pulse25', [76, 79, 84], 0.07, 0.07, 0.6, { hold: 0.7 }),
      { wave: 'pulse25', midi: 88, t: 0.21, d: 0.32, v: 0.6, vib: 0.25, hold: 0.3 },
      ...run('triangle', [52, 55, 60], 0.07, 0.07, 0.75),
      { wave: 'triangle', midi: 64, t: 0.21, d: 0.3, v: 0.75 },
    ],
  }),

  /** Blind lost: a sad slow slide down. */
  lose: () => ({
    gain: 0.42,
    notes: [
      ...run('pulse25', [71, 70, 69], 0.16, 0.15, 0.55, { hold: 0.6 }),
      { wave: 'pulse25', midi: 68, t: 0.48, d: 0.45, v: 0.55, vib: 0.35, slide: -1, hold: 0.3 },
      { wave: 'triangle', midi: 44, t: 0.48, d: 0.45, v: 0.7, slide: -5 },
    ],
  }),

  /** Run over, behind the summary. */
  game_over: () => ({
    gain: 0.42,
    notes: [
      ...run('pulse25', [67, 63, 60], 0.22, 0.2, 0.55, { hold: 0.6 }),
      { wave: 'pulse25', midi: 55, t: 0.66, d: 0.7, v: 0.55, vib: 0.35, hold: 0.3 },
      ...run('triangle', [43, 39, 36], 0.22, 0.2, 0.75),
      { wave: 'triangle', midi: 31, t: 0.66, d: 0.7, v: 0.75 },
    ],
  }),

  /** Not allowed: a soft low "bonk", never a buzzer. */
  error: () => ({
    gain: 0.4,
    notes: [
      { wave: 'square', midi: 50, t: 0, d: 0.06, v: 0.45 },
      { wave: 'square', midi: 46, t: 0.07, d: 0.09, v: 0.45 },
    ],
  }),

  /** Achievement unlocked: sparkle run, then a bright bell chord that rings out. */
  achievement: () => ({
    gain: 0.5,
    notes: [
      ...run('pulse12', [84, 88, 91, 96], 0.04, 0.05, 0.55),
      ...echo({ wave: 'pulse25', midi: 91, t: 0.18, d: 0.55, v: 0.75, vib: 0.2, hold: 0.25 }, 0.12, 0.35),
      ...echo({ wave: 'pulse12', midi: 95, t: 0.18, d: 0.55, v: 0.45, arp: [0, 0, 5, 5], hold: 0.25 }, 0.12, 0.3),
      { wave: 'triangle', midi: 55, t: 0, d: 0.16, v: 0.7, slide: 12 },
      { wave: 'triangle', midi: 67, t: 0.18, d: 0.5, v: 0.8 },
      { wave: 'noise', midi: 100, t: 0.18, d: 0.4, v: 0.18 },
    ],
  }),

  /** Boss name slams onto the intro screen. */
  boss_slam: () => ({
    gain: 0.5,
    notes: [
      { wave: 'triangle', midi: 36, t: 0, d: 0.32, v: 1, slide: -12, hold: 0.2 },
      { wave: 'noise', midi: 60, t: 0, d: 0.3, v: 0.5, slide: -12 },
      { wave: 'square', midi: 48, t: 0, d: 0.12, v: 0.25, arp: [0, 6] },
    ],
  }),

  /** Each letter of the boss name. */
  boss_letter: () => ({
    gain: 0.42,
    notes: [
      { wave: 'triangle', midi: 40, t: 0, d: 0.08, v: 0.85, slide: -9 },
      { wave: 'noise', midi: 72, t: 0, d: 0.03, v: 0.3 },
    ],
  }),

  /** Typewriter blip for dialogue; `pitch` gives each boss a voice. */
  talk: ({ pitch = 1, random = Math.random }) => {
    const offsets = [0, 2, 4, 7];
    const midi = 62 + 12 * Math.log2(Math.max(0.25, pitch)) + offsets[Math.floor(random() * offsets.length) % offsets.length];
    return { gain: 0.42, notes: [{ wave: 'pulse25', midi, t: 0, d: 0.05, v: 0.8 }] };
  },

  /* Boss reactions: tiny chip "vocal" gestures in each boss's own pitch and timbre. */

  /** "Ha-ha-ha": bouncy syllables with a little breath on each. */
  boss_laugh: ({ pitch = 1, voice = 'pulse25' }) => {
    const b = voiceBase(pitch);
    return {
      gain: 0.42,
      notes: [
        ...[7, 4, 7, 2].map((o, i): ChipNote => ({ wave: voice, midi: b + o, t: i * 0.085, d: 0.07, v: 0.75, slide: -2, vib: 0.4 })),
        ...[0, 1, 2, 3].map((i): ChipNote => ({ wave: 'noise', midi: 84, t: i * 0.085, d: 0.025, v: 0.18 })),
      ],
    };
  },

  /** Low growl that rises in temper. */
  boss_angry: ({ pitch = 1, voice = 'pulse25' }) => {
    const b = voiceBase(pitch) - 10;
    return {
      gain: 0.42,
      notes: [
        { wave: voice, midi: b, t: 0, d: 0.32, v: 0.8, slide: 3, vib: 0.9, hold: 0.5 },
        { wave: 'triangle', midi: b - 12, t: 0, d: 0.3, v: 0.6, slide: 2 },
        { wave: 'noise', midi: 58, t: 0, d: 0.22, v: 0.25 },
      ],
    };
  },

  /** Sharp gasp: a quick upward yelp. */
  boss_shock: ({ pitch = 1, voice = 'pulse25' }) => {
    const b = voiceBase(pitch);
    return {
      gain: 0.42,
      notes: [
        { wave: 'noise', midi: 90, t: 0, d: 0.05, v: 0.3 },
        { wave: voice, midi: b + 2, t: 0.02, d: 0.16, v: 0.8, slide: 9, hold: 0.4 },
        { wave: voice, midi: b + 11, t: 0.2, d: 0.08, v: 0.4, vib: 0.6 },
      ],
    };
  },

  /** Defeated wail: a long falling "nooo". */
  boss_defeat: ({ pitch = 1, voice = 'pulse25' }) => {
    const b = voiceBase(pitch);
    return {
      gain: 0.42,
      notes: [
        { wave: voice, midi: b + 7, t: 0, d: 0.42, v: 0.75, slide: -12, vib: 0.5, hold: 0.4 },
        { wave: 'triangle', midi: b - 5, t: 0.1, d: 0.4, v: 0.55, slide: -7 },
        { wave: voice, midi: b - 6, t: 0.45, d: 0.12, v: 0.4, slide: -3 },
      ],
    };
  },

  /** Dice rattle in the cup, then bounce on the felt. */
  dice_roll: () => ({
    gain: 0.38,
    notes: [
      ...[0, 0.05, 0.09, 0.14, 0.2, 0.27].map((t, i): ChipNote => ({ wave: 'metal', midi: 84 - i * 2, t, d: 0.03, v: 0.55 - i * 0.05 })),
      { wave: 'noise', midi: 66, t: 0.34, d: 0.07, v: 0.6 },
      { wave: 'triangle', midi: 50, t: 0.34, d: 0.08, v: 0.6, slide: -4 },
      { wave: 'noise', midi: 70, t: 0.46, d: 0.05, v: 0.35 },
    ],
  }),

  /** Lever pull and the reels whirring (one burst; the UI repeats it while spinning). */
  slot_spin: () => ({
    gain: 0.32,
    notes: [
      { wave: 'noise', midi: 58, t: 0, d: 0.12, v: 0.4, slide: 18 },
      ...run('pulse12', [72, 74, 76, 79, 76, 74, 72, 74, 76, 79], 0.04, 0.035, 0.45, {}, 0.08),
    ],
  }),

  /** One reel clunks to a stop. */
  reel_stop: () => ({
    gain: 0.4,
    notes: [
      { wave: 'noise', midi: 62, t: 0, d: 0.05, v: 0.6 },
      { wave: 'triangle', midi: 55, t: 0, d: 0.09, v: 0.7, slide: -5 },
      { wave: 'pulse25', midi: 79, t: 0.01, d: 0.04, v: 0.35 },
    ],
  }),

  /** Coins drop in the tray. */
  side_win: () => ({
    gain: 0.4,
    notes: [
      ...run('pulse25', [84, 88, 91, 96], 0.06, 0.07, 0.55, { hold: 0.5 }),
      ...run('metal', [90, 92, 90], 0.08, 0.04, 0.3, {}, 0.12),
      { wave: 'triangle', midi: 60, t: 0, d: 0.12, v: 0.6 },
      { wave: 'triangle', midi: 67, t: 0.18, d: 0.18, v: 0.6 },
    ],
  }),

  /** The house wins: a deflated "womp womp". */
  side_lose: () => ({
    gain: 0.38,
    notes: [
      { wave: 'square', midi: 62, t: 0, d: 0.18, v: 0.5, slide: -1, hold: 0.5 },
      { wave: 'square', midi: 58, t: 0.2, d: 0.32, v: 0.5, slide: -3, vib: 0.3, hold: 0.3 },
      { wave: 'triangle', midi: 38, t: 0.2, d: 0.3, v: 0.6 },
    ],
  }),

  /** Three sevens or a big hit: bells, arpeggio, coin shower. */
  jackpot: () => ({
    gain: 0.42,
    notes: [
      ...run('pulse25', [72, 76, 79, 84, 88, 91, 96], 0.06, 0.07, 0.6, { hold: 0.6 }),
      { wave: 'pulse25', midi: 96, t: 0.42, d: 0.5, v: 0.55, arp: [0, 4, 7], hold: 0.4 },
      ...run('metal', [92, 94, 92, 94, 92, 94], 0.09, 0.04, 0.28, {}, 0.42),
      ...run('triangle', [48, 52, 55, 60], 0.12, 0.12, 0.7),
      { wave: 'triangle', midi: 60, t: 0.48, d: 0.45, v: 0.7 },
    ],
  }),

  /** A casino event opens: a sly little "dun-dun-DUN". */
  event_sting: () => ({
    gain: 0.4,
    notes: [
      ...run('pulse25', [67, 66, 67], 0.1, 0.09, 0.55, { hold: 0.6 }),
      { wave: 'pulse25', midi: 74, t: 0.3, d: 0.3, v: 0.6, vib: 0.3, hold: 0.4 },
      ...run('triangle', [43, 42, 43], 0.1, 0.09, 0.7),
      { wave: 'triangle', midi: 38, t: 0.3, d: 0.3, v: 0.7 },
    ],
  }),

  /** A punch lands. */
  punch: () => ({
    gain: 0.42,
    notes: [
      { wave: 'noise', midi: 60, t: 0, d: 0.09, v: 0.9, slide: -10 },
      { wave: 'triangle', midi: 45, t: 0, d: 0.12, v: 0.8, slide: -9 },
      { wave: 'square', midi: 57, t: 0, d: 0.04, v: 0.4, slide: -7 },
    ],
  }),

  /** Fists hit a raised guard. */
  block: () => ({
    gain: 0.38,
    notes: [
      { wave: 'metal', midi: 80, t: 0, d: 0.05, v: 0.6 },
      { wave: 'triangle', midi: 52, t: 0, d: 0.07, v: 0.6, slide: -3 },
    ],
  }),

  /** Engine revving (one burst). */
  engine: () => ({
    gain: 0.3,
    notes: [
      { wave: 'pulse12', midi: 40, t: 0, d: 0.45, v: 0.55, slide: 9, vib: 0.6 },
      { wave: 'noise', midi: 52, t: 0, d: 0.4, v: 0.3, slide: 8 },
    ],
  }),
};

/** Base MIDI note of a dialogue voice (pitch 1 = D4). */
function voiceBase(pitch = 1): number {
  return 62 + 12 * Math.log2(Math.max(0.25, pitch));
}

/** Length of a rendered sound in seconds. */
export function chipLength(sound: ChipSound): number {
  return sound.notes.reduce((end, n) => Math.max(end, n.t + n.d), 0);
}

/** Frame-stepped decay (1/60 s), like a chip's 4-bit volume register. */
export function envelopeSteps(note: Pick<ChipNote, 'd' | 'v' | 'hold'>, frame = 1 / 60): { t: number; v: number }[] {
  const holdEnd = note.d * (note.hold ?? 0);
  const steps: { t: number; v: number }[] = [];
  for (let t = 0; t < note.d - 1e-9; t += frame) {
    const k = t <= holdEnd ? 1 : 1 - (t - holdEnd) / Math.max(1e-6, note.d - holdEnd);
    // Quantize to 16 levels, then ease so the tail is soft.
    const q = Math.round(Math.max(0, k) * 15) / 15;
    steps.push({ t, v: note.v * q * q });
  }
  return steps;
}
