/**
 * Per-boss procedural themes. Original loops only — no copyrighted melodies.
 * Gains sit near the generic boss mix so loudness matches existing BGM.
 */

import type { BossMusicThemeId } from '../core/blinds';
import type { TrackDef } from './tracks';

const midi = (n: number) => n;

function tile(phrase: (number | null)[], len: number): (number | null)[] {
  const out: (number | null)[] = [];
  while (out.length < len) out.push(...phrase);
  return out.slice(0, len);
}

function arp(chord: number[], steps: number, pattern: number[]): (number | null)[] {
  return Array.from({ length: steps }, (_, i) => {
    const idx = pattern[i % pattern.length];
    return idx < 0 ? null : chord[idx % chord.length];
  });
}

type NamedBossTheme = Exclude<BossMusicThemeId, 'boss'>;

/* ---------- The Static: glitchy ~92 BPM, noise-heavy chromatic ---------- */

const STATIC_BARS = 16;
const STATIC_STEPS = STATIC_BARS * 16;

const staticBassA = tile(
  [
    midi(33), null, null, midi(33), null, midi(34), null, null,
    midi(33), null, null, null, midi(31), null, midi(33), midi(36),
  ],
  8 * 16,
);
const staticBassB = tile(
  [
    midi(34), null, midi(34), null, null, midi(37), null, null,
    midi(33), null, null, midi(31), midi(33), null, midi(30), null,
  ],
  8 * 16,
);
const staticLeadA = tile(
  [
    midi(57), null, null, midi(58), null, null, midi(57), null,
    null, midi(60), null, midi(58), null, null, midi(55), null,
    midi(57), null, midi(61), null, null, null, midi(58), null,
    null, midi(57), null, null, midi(55), null, midi(53), null,
  ],
  8 * 16,
);
const staticLeadB = tile(
  [
    midi(58), null, null, null, midi(61), null, midi(58), null,
    midi(57), null, midi(55), null, null, midi(58), null, midi(61),
    null, midi(63), null, null, midi(61), null, midi(58), null,
    midi(57), null, null, midi(55), midi(53), null, midi(52), null,
  ],
  8 * 16,
);
const staticNoise = tile(
  [
    midi(1), midi(2), null, midi(2), midi(1), null, midi(2), midi(2),
    midi(1), null, midi(2), null, midi(1), midi(2), midi(2), null,
  ],
  STATIC_STEPS,
);

const STATIC_TRACK: TrackDef = {
  id: 'boss_static',
  bpm: 92,
  stepsPerBar: 16,
  bars: STATIC_BARS,
  voices: [
    { kind: 'triangle', gain: 0.24, notes: [...staticBassA, ...staticBassB] },
    { kind: 'square', gain: 0.11, notes: [...staticLeadA, ...staticLeadB] },
    {
      kind: 'pulse',
      gain: 0.08,
      duty: 0.125,
      notes: tile(
        [midi(45), null, midi(46), null, null, midi(45), midi(48), null, midi(45), null, null, midi(43), midi(45), null, midi(46), null],
        STATIC_STEPS,
      ),
    },
    { kind: 'noise', gain: 0.2, notes: staticNoise },
  ],
};

/* ---------- Depo Canavarı: industrial warehouse ~110 BPM ---------- */

const DEPO_BARS = 16;
const DEPO_STEPS = DEPO_BARS * 16;

const depoBassA = tile(
  [
    midi(36), null, null, midi(36), midi(36), null, midi(43), null,
    midi(36), null, midi(38), null, midi(36), null, midi(43), midi(41),
  ],
  8 * 16,
);
const depoBassB = tile(
  [
    midi(38), null, null, midi(38), midi(38), null, midi(45), null,
    midi(41), null, midi(40), null, midi(38), null, midi(36), null,
  ],
  8 * 16,
);
const depoLeadA = tile(
  [
    midi(60), null, null, midi(60), midi(63), null, null, null,
    midi(60), null, midi(58), null, midi(60), null, midi(63), null,
    null, null, midi(65), null, midi(63), null, midi(60), null,
    midi(58), null, null, midi(60), null, null, midi(55), null,
  ],
  8 * 16,
);
const depoLeadB = tile(
  [
    midi(62), null, midi(65), null, null, midi(62), null, midi(60),
    null, midi(58), null, null, midi(60), null, midi(63), null,
    midi(65), null, null, midi(67), null, midi(65), null, null,
    midi(63), null, midi(60), null, midi(58), null, midi(55), null,
  ],
  8 * 16,
);

const DEPO_TRACK: TrackDef = {
  id: 'boss_depo',
  bpm: 110,
  stepsPerBar: 16,
  bars: DEPO_BARS,
  voices: [
    { kind: 'triangle', gain: 0.27, notes: [...depoBassA, ...depoBassB] },
    { kind: 'square', gain: 0.12, notes: [...depoLeadA, ...depoLeadB] },
    {
      kind: 'pulse',
      gain: 0.09,
      duty: 0.25,
      notes: tile(
        [midi(48), null, null, midi(48), null, midi(51), null, null, midi(48), null, midi(46), null, midi(48), null, midi(51), null],
        DEPO_STEPS,
      ),
    },
    {
      kind: 'noise',
      gain: 0.17,
      notes: tile(
        [midi(1), null, midi(2), null, midi(1), null, midi(2), null, midi(1), null, midi(2), midi(2), midi(1), null, midi(2), null],
        DEPO_STEPS,
      ),
    },
  ],
};

/* ---------- Mega Depo: heavier industrial ~118 BPM ---------- */

const MEGA_BARS = 16;
const MEGA_STEPS = MEGA_BARS * 16;

const megaBassA = tile(
  [
    midi(34), null, midi(34), null, midi(34), midi(34), midi(41), null,
    midi(34), null, midi(36), null, midi(34), midi(37), midi(41), null,
  ],
  8 * 16,
);
const megaBassB = tile(
  [
    midi(36), null, midi(36), null, midi(36), midi(36), midi(43), null,
    midi(38), null, midi(37), null, midi(36), null, midi(34), midi(33),
  ],
  8 * 16,
);
const megaLeadA = tile(
  [
    midi(58), null, midi(58), null, midi(61), null, midi(58), null,
    midi(58), null, null, midi(56), midi(58), null, midi(61), midi(63),
    null, null, midi(61), null, midi(58), null, null, midi(56),
    midi(58), null, midi(61), null, null, midi(58), null, null,
  ],
  8 * 16,
);
const megaLeadB = tile(
  [
    midi(60), null, midi(63), null, midi(60), null, midi(58), null,
    midi(56), null, midi(58), null, midi(60), null, midi(63), null,
    midi(65), null, null, midi(63), null, midi(60), null, midi(58),
    midi(60), null, midi(63), null, midi(65), null, midi(63), null,
  ],
  8 * 16,
);

const MEGA_DEPO_TRACK: TrackDef = {
  id: 'boss_mega_depo',
  bpm: 118,
  stepsPerBar: 16,
  bars: MEGA_BARS,
  voices: [
    { kind: 'triangle', gain: 0.28, notes: [...megaBassA, ...megaBassB] },
    { kind: 'square', gain: 0.13, notes: [...megaLeadA, ...megaLeadB] },
    {
      kind: 'pulse',
      gain: 0.1,
      duty: 0.5,
      notes: tile(
        [midi(46), midi(46), null, midi(49), null, null, midi(46), null, midi(46), null, midi(44), null, midi(46), midi(49), null, null],
        MEGA_STEPS,
      ),
    },
    {
      kind: 'noise',
      gain: 0.18,
      notes: tile(
        [midi(1), null, midi(2), midi(2), midi(1), null, midi(2), null, midi(1), midi(1), midi(2), null, midi(1), null, midi(2), midi(2)],
        MEGA_STEPS,
      ),
    },
  ],
};

/* ---------- Doktor: cold thriller ~66 BPM, piano stabs + string pad ---------- */

const DOKTOR_BARS = 20;
const DOKTOR_STEPS = DOKTOR_BARS * 16;

// Phrygian-ish cold colours (E Phrygian: E F G A B C D)
const doktorBassA = tile(
  [
    midi(28), null, null, null, null, null, null, null,
    midi(28), null, null, null, midi(31), null, null, null,
    midi(26), null, null, null, null, null, null, null,
    midi(27), null, null, null, midi(28), null, null, null,
  ],
  10 * 16,
);
const doktorBassB = tile(
  [
    midi(29), null, null, null, null, null, midi(28), null,
    null, null, null, null, midi(26), null, null, null,
    midi(24), null, null, null, null, null, null, null,
    midi(26), null, null, null, midi(28), null, midi(27), null,
  ],
  10 * 16,
);
// Pulse as dry "piano" stabs
const doktorPianoA = tile(
  [
    null, null, null, null, midi(64), null, null, null,
    null, null, midi(67), null, null, null, midi(64), null,
    null, null, null, null, midi(62), null, null, midi(64),
    null, null, midi(59), null, null, null, null, null,
  ],
  10 * 16,
);
const doktorPianoB = tile(
  [
    null, null, midi(65), null, null, null, midi(64), null,
    null, null, null, midi(62), null, null, midi(59), null,
    null, null, midi(60), null, null, midi(62), null, null,
    midi(64), null, null, null, midi(62), null, midi(59), null,
  ],
  10 * 16,
);
// Soft string pad (square, low gain) — A/B colour shift
const doktorStringsA = tile(arp([40, 43, 47, 52], 16, [0, -1, -1, -1, 1, -1, -1, -1, 2, -1, -1, -1, 3, -1, -1, -1]), 10 * 16);
const doktorStringsB = tile(arp([41, 45, 48, 53], 16, [0, -1, -1, -1, 2, -1, -1, -1, 1, -1, -1, -1, 3, -1, -1, -1]), 10 * 16);

const DOKTOR_TRACK: TrackDef = {
  id: 'boss_doktor',
  bpm: 66,
  stepsPerBar: 16,
  bars: DOKTOR_BARS,
  voices: [
    { kind: 'triangle', gain: 0.22, notes: [...doktorBassA, ...doktorBassB] },
    { kind: 'square', gain: 0.07, notes: [...doktorStringsA, ...doktorStringsB] },
    { kind: 'pulse', gain: 0.14, duty: 0.5, notes: [...doktorPianoA, ...doktorPianoB] },
    {
      kind: 'noise',
      gain: 0.06,
      notes: tile(
        [null, null, null, null, null, null, null, null, midi(2), null, null, null, null, null, null, null],
        DOKTOR_STEPS,
      ),
    },
  ],
};

/* ---------- Ev Genci: lazy lo-fi ~78 BPM ---------- */

const EV_BARS = 16;
const EV_STEPS = EV_BARS * 16;

const evBassA = tile(
  [
    midi(36), null, null, null, midi(36), null, null, null,
    midi(41), null, null, null, midi(38), null, null, null,
  ],
  8 * 16,
);
const evBassB = tile(
  [
    midi(38), null, null, null, midi(38), null, null, null,
    midi(43), null, null, null, midi(41), null, midi(36), null,
  ],
  8 * 16,
);
const evLeadA = tile(
  [
    null, null, midi(60), null, null, null, midi(64), null,
    null, null, midi(67), null, null, midi(64), null, null,
    null, null, midi(62), null, null, null, midi(60), null,
    null, null, null, null, midi(59), null, null, null,
  ],
  8 * 16,
);
const evLeadB = tile(
  [
    null, null, midi(62), null, null, null, midi(65), null,
    null, null, midi(69), null, null, midi(65), null, null,
    null, null, midi(64), null, null, null, midi(62), null,
    null, midi(60), null, null, null, null, midi(57), null,
  ],
  8 * 16,
);

const EV_GENCI_TRACK: TrackDef = {
  id: 'boss_ev_genci',
  bpm: 78,
  stepsPerBar: 16,
  bars: EV_BARS,
  voices: [
    { kind: 'triangle', gain: 0.2, notes: [...evBassA, ...evBassB] },
    { kind: 'square', gain: 0.09, notes: [...evLeadA, ...evLeadB] },
    {
      kind: 'pulse',
      gain: 0.06,
      duty: 0.25,
      notes: tile(arp([48, 52, 55, 60], 16, [0, -1, 1, -1, 2, -1, -1, -1, 0, -1, 1, -1, 3, -1, -1, -1]), EV_STEPS),
    },
    {
      kind: 'noise',
      gain: 0.07,
      notes: tile(
        [null, null, null, null, midi(2), null, null, null, null, null, null, null, midi(2), null, null, null],
        EV_STEPS,
      ),
    },
  ],
};

/* ---------- Bingöl: Anatolian folk menace ~84 BPM, saz-like plucks ---------- */

const BINGOL_BARS = 20;
const BINGOL_STEPS = BINGOL_BARS * 16;

// Hijaz-ish colour around D: D Eb F# G A Bb C
const bingolBassA = tile(
  [
    midi(38), null, null, null, null, null, midi(38), null,
    null, null, midi(41), null, null, null, midi(38), null,
    midi(37), null, null, null, null, null, null, null,
    midi(38), null, null, null, midi(36), null, null, null,
  ],
  10 * 16,
);
const bingolBassB = tile(
  [
    midi(39), null, null, null, null, null, midi(38), null,
    null, null, null, null, midi(36), null, null, null,
    midi(34), null, null, null, null, null, midi(36), null,
    null, null, midi(37), null, midi(38), null, null, null,
  ],
  10 * 16,
);
// Narrow pulse ≈ plucked saz
const bingolSazA = tile(
  [
    midi(62), null, null, midi(63), null, null, midi(66), null,
    null, null, midi(62), null, null, midi(61), null, null,
    midi(62), null, null, null, midi(66), null, null, midi(67),
    null, null, midi(66), null, midi(63), null, midi(62), null,
  ],
  10 * 16,
);
const bingolSazB = tile(
  [
    midi(63), null, null, midi(66), null, null, midi(62), null,
    null, midi(61), null, null, midi(62), null, null, null,
    midi(58), null, null, midi(61), null, null, midi(62), null,
    null, null, midi(63), null, midi(62), null, midi(58), null,
  ],
  10 * 16,
);

const bingolPadA = tile(arp([50, 53, 56, 61], 16, [0, -1, -1, 1, -1, -1, 2, -1, -1, -1, 1, -1, 0, -1, -1, -1]), 10 * 16);
const bingolPadB = tile(arp([49, 53, 56, 58], 16, [0, -1, -1, 2, -1, -1, 1, -1, -1, -1, 3, -1, 0, -1, -1, -1]), 10 * 16);

const BINGOL_TRACK: TrackDef = {
  id: 'boss_bingol',
  bpm: 84,
  stepsPerBar: 16,
  bars: BINGOL_BARS,
  voices: [
    { kind: 'triangle', gain: 0.23, notes: [...bingolBassA, ...bingolBassB] },
    { kind: 'square', gain: 0.08, notes: [...bingolPadA, ...bingolPadB] },
    { kind: 'pulse', gain: 0.15, duty: 0.1, notes: [...bingolSazA, ...bingolSazB] },
    {
      kind: 'noise',
      gain: 0.08,
      notes: tile(
        [midi(1), null, null, null, null, null, midi(2), null, null, null, null, null, midi(1), null, midi(2), null],
        BINGOL_STEPS,
      ),
    },
  ],
};

/* ---------- JoJo: heroic rock/funk ~128 BPM (original — not the anime OP) ---------- */

const JOJO_BARS = 16;
const JOJO_STEPS = JOJO_BARS * 16;

const jojoBassA = tile(
  [
    midi(36), null, null, midi(36), null, midi(36), midi(43), null,
    midi(36), null, midi(38), null, midi(40), null, midi(43), midi(40),
  ],
  8 * 16,
);
const jojoBassB = tile(
  [
    midi(38), null, null, midi(38), null, midi(38), midi(45), null,
    midi(41), null, midi(40), null, midi(38), midi(36), null, midi(35),
  ],
  8 * 16,
);
const jojoLeadA = tile(
  [
    midi(67), null, midi(64), null, midi(67), null, null, midi(69),
    null, midi(67), null, midi(64), midi(62), null, midi(64), null,
    midi(67), null, null, midi(69), null, midi(71), null, null,
    midi(69), null, midi(67), null, midi(64), null, midi(62), null,
  ],
  8 * 16,
);
const jojoLeadB = tile(
  [
    midi(69), null, midi(65), null, midi(69), null, null, midi(71),
    null, midi(69), null, midi(65), midi(64), null, midi(65), null,
    midi(67), null, midi(69), null, midi(71), null, midi(72), null,
    midi(71), null, midi(69), null, midi(67), null, midi(64), null,
  ],
  8 * 16,
);

const JOJO_TRACK: TrackDef = {
  id: 'boss_jojo',
  bpm: 128,
  stepsPerBar: 16,
  bars: JOJO_BARS,
  voices: [
    { kind: 'triangle', gain: 0.26, notes: [...jojoBassA, ...jojoBassB] },
    { kind: 'square', gain: 0.12, notes: [...jojoLeadA, ...jojoLeadB] },
    {
      kind: 'pulse',
      gain: 0.09,
      duty: 0.25,
      notes: tile(
        [midi(48), null, midi(52), null, midi(55), null, midi(52), null, midi(48), null, null, midi(50), midi(52), null, midi(55), null],
        JOJO_STEPS,
      ),
    },
    {
      kind: 'noise',
      gain: 0.16,
      notes: tile(
        [midi(1), null, midi(2), null, midi(1), null, midi(2), midi(2), midi(1), null, midi(2), null, midi(1), midi(2), null, midi(2)],
        JOJO_STEPS,
      ),
    },
  ],
};

/* ---------- Beyefendi Köpek: playful sneaky swing/jazz ~140 BPM ---------- */

const KOPEK_BARS = 16;
const KOPEK_STEPS = KOPEK_BARS * 16;

// Swing: long-short via 16th grid (X--x pattern)
const kopekWalkA = tile(
  [
    midi(43), null, null, midi(47), null, null, midi(50), null,
    null, midi(47), null, null, midi(43), null, null, midi(45),
  ],
  8 * 16,
);
const kopekWalkB = tile(
  [
    midi(45), null, null, midi(48), null, null, midi(52), null,
    null, midi(50), null, null, midi(48), null, null, midi(43),
  ],
  8 * 16,
);
const kopekLeadA = tile(
  [
    null, null, null, midi(67), null, null, midi(70), null,
    null, null, midi(67), null, null, midi(65), null, null,
    null, null, null, midi(64), null, null, midi(67), null,
    null, null, midi(70), null, null, null, midi(67), null,
  ],
  8 * 16,
);
const kopekLeadB = tile(
  [
    null, null, null, midi(69), null, null, midi(72), null,
    null, null, midi(69), null, null, midi(67), null, null,
    null, null, midi(65), null, null, midi(67), null, null,
    midi(69), null, null, null, midi(65), null, null, midi(62),
  ],
  8 * 16,
);

const KOPEK_TRACK: TrackDef = {
  id: 'boss_kopek',
  bpm: 140,
  stepsPerBar: 16,
  bars: KOPEK_BARS,
  voices: [
    { kind: 'triangle', gain: 0.22, notes: [...kopekWalkA, ...kopekWalkB] },
    { kind: 'square', gain: 0.1, notes: [...kopekLeadA, ...kopekLeadB] },
    {
      kind: 'pulse',
      gain: 0.08,
      duty: 0.375,
      notes: tile(
        [null, null, midi(55), null, null, null, midi(58), null, null, null, midi(55), null, null, midi(53), null, null],
        KOPEK_STEPS,
      ),
    },
    {
      kind: 'noise',
      gain: 0.11,
      notes: tile(
        // Swing hats: skip the even off-beats for a long-short feel
        [null, null, midi(2), null, null, null, midi(2), null, null, null, midi(2), null, null, null, midi(2), midi(2)],
        KOPEK_STEPS,
      ),
    },
  ],
};

export const BOSS_THEME_TRACKS: Record<NamedBossTheme, TrackDef> = {
  boss_static: STATIC_TRACK,
  boss_depo: DEPO_TRACK,
  boss_mega_depo: MEGA_DEPO_TRACK,
  boss_doktor: DOKTOR_TRACK,
  boss_ev_genci: EV_GENCI_TRACK,
  boss_bingol: BINGOL_TRACK,
  boss_jojo: JOJO_TRACK,
  boss_kopek: KOPEK_TRACK,
};
