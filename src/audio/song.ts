/**
 * Tiny song language for Card Gambit's procedural soundtrack.
 *
 * A song is written as sections (chords + a hand-written melody in scale
 * degrees) and a form (which sections play, with which layers). `compileSong`
 * turns that into a flat, step-indexed event list the engine can schedule.
 * Every melody is original.
 *
 * Melody tokens (one per 8th note, `|` is only a visual bar line):
 *   1..7      scale degree, `'` = octave up, `,` = octave down, `b`/`#` accidental
 *   -         hold the previous note
 *   .         rest
 *   3/4       two 16th notes in one 8th slot
 *
 * Chord tokens (one per bar, `4,5` = two chords in one bar):
 *   [b|#]degree [M|m|d|s|+] [7]   e.g. `1`, `6`, `5M7`, `b7`, `2m7`, `4s`
 *
 * Bass / comp / drum patterns are 16 chars per bar (or 32 for two bars):
 *   bass: R root, 3 third, 5 fifth, 7 seventh, o root+8va, l fifth below,
 *         a chromatic approach to the next chord, - hold, . rest
 *   comp: 0-6 chord-tone index (4+ wrap an octave up), C full chord stab,
 *         - hold, . rest
 *   drum: X accent, x hit, g ghost, . rest
 */

export type ModeName =
  | 'major'
  | 'minor'
  | 'harmonic'
  | 'dorian'
  | 'mixolydian'
  | 'phrygian'
  | 'lydian'
  | 'hijaz';

export const MODES: Record<ModeName, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  harmonic: [0, 2, 3, 5, 7, 8, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  /** Phrygian dominant (Hicaz flavour). */
  hijaz: [0, 1, 4, 5, 7, 8, 10],
};

export type InstrumentId =
  | 'square'
  | 'pulse'
  | 'thin'
  | 'organ'
  | 'epiano'
  | 'bell'
  | 'marimba'
  | 'pluck'
  | 'saz'
  | 'sawlead'
  | 'brass'
  | 'flute'
  | 'whistle'
  | 'pad'
  | 'strings'
  | 'choir'
  | 'bass_tri'
  | 'bass_pulse'
  | 'bass_sub'
  | 'bass_slap'
  | 'bass_synth'
  | 'bass_upright';

export type DrumId =
  | 'kick'
  | 'snare'
  | 'clap'
  | 'hat'
  | 'ohat'
  | 'shaker'
  | 'rim'
  | 'tom'
  | 'tomh'
  | 'doum'
  | 'tek'
  | 'tick'
  | 'crash'
  | 'brush';

export const DRUM_IDS: readonly DrumId[] = [
  'kick',
  'snare',
  'clap',
  'hat',
  'ohat',
  'shaker',
  'rim',
  'tom',
  'tomh',
  'doum',
  'tek',
  'tick',
  'crash',
  'brush',
];

export type SoundId = InstrumentId | DrumId;

export function isDrum(id: SoundId): id is DrumId {
  return (DRUM_IDS as readonly string[]).includes(id);
}

export type TrackGroup = 'menu' | 'play' | 'boss' | 'end';

export interface NoteEvent {
  step: number;
  /** MIDI pitch (ignored for drums). */
  midi: number;
  /** Length in 16th steps. */
  len: number;
  /** 0–1 velocity. */
  vel: number;
}

export interface CompiledVoice {
  name: string;
  sound: SoundId;
  gain: number;
  pan: number;
  reverb: number;
  delay: number;
  events: NoteEvent[];
}

export interface StepHit {
  voice: number;
  midi: number;
  len: number;
  vel: number;
}

export interface TrackDef {
  id: string;
  title: string;
  group: TrackGroup;
  bpm: number;
  stepsPerBar: number;
  /** Total bars including the one-time intro. */
  bars: number;
  /** Bar the loop jumps back to after the last bar. */
  loopStartBar: number;
  /** 0–0.4: delay of off-beat 8ths, as a fraction of a 16th. */
  swing: number;
  voices: CompiledVoice[];
  /** Hits per step, precomputed for the scheduler. */
  steps: StepHit[][];
}

/* ---------- Song spec ---------- */

export interface PartSpec {
  sound: InstrumentId;
  gain: number;
  pan?: number;
  reverb?: number;
  delay?: number;
}

export interface PatternPart extends PartSpec {
  /** MIDI note for the key's tonic in this part's register. */
  base: number;
  pattern: string;
}

export interface LeadPart extends PartSpec {
  /** MIDI note of scale degree 1 for the melody. */
  base: number;
}

export interface SectionSpec {
  chords: string;
  melody?: string;
  /** Optional counter-melody (same notation) played by `counter`. */
  counter?: string;
  bass?: string;
  comp?: string;
  drums?: Partial<Record<DrumId, string>>;
}

export interface SongSpec {
  id: string;
  title: string;
  group: TrackGroup;
  bpm: number;
  /** MIDI note of the tonic (any octave; parts carry their own register). */
  key: number;
  mode: ModeName;
  swing?: number;
  lead: LeadPart;
  /** Plays the melody a diatonic third below when the `h` layer is on. */
  harmony?: PartSpec;
  /** Plays `counter` lines, or doubles the lead an octave up when absent. */
  counter?: LeadPart;
  bass: PatternPart;
  comp?: PatternPart;
  pad?: PartSpec & { base: number };
  drums: Partial<Record<DrumId, string>>;
  /** Lighter kit used by the `t` layer (defaults to hats/shaker only). */
  lightDrums?: Partial<Record<DrumId, string>>;
  drumGain?: number;
  sections: Record<string, SectionSpec>;
  /**
   * Form entries: `SECTION:flags`. Flags: l lead, h harmony, o counter/octave,
   * b bass, c comp, p pad, d full drums, t light drums, n no fill, x crash.
   */
  form: string[];
  /** Index into `form` where the loop restarts (intro plays once). */
  loopFrom?: number;
}

/* ---------- Parsing helpers ---------- */

interface Pitch {
  /** Diatonic index: 0 = degree 1, 7 = degree 1 an octave up. */
  deg: number;
  acc: number;
}

export function degreeToSemis(scale: number[], deg: number, acc = 0): number {
  const oct = Math.floor(deg / 7);
  const idx = ((deg % 7) + 7) % 7;
  return scale[idx] + oct * 12 + acc;
}

type Slot = { kind: 'note'; pitch: Pitch; steps: number } | { kind: 'rest'; steps: number } | { kind: 'hold'; steps: number };

function parsePitch(tok: string): Pitch {
  const m = /^([b#]?)([1-7])((?:'|,)*)$/.exec(tok);
  if (!m) throw new Error(`Bad melody token "${tok}"`);
  const acc = m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0;
  let deg = Number(m[2]) - 1;
  for (const ch of m[3]) deg += ch === "'" ? 7 : -7;
  return { deg, acc };
}

export function parseMelody(text: string): Slot[] {
  const out: Slot[] = [];
  for (const raw of text.split(/\s+/)) {
    if (!raw || raw === '|') continue;
    if (raw === '-') out.push({ kind: 'hold', steps: 2 });
    else if (raw === '.') out.push({ kind: 'rest', steps: 2 });
    else if (raw.includes('/')) {
      const parts = raw.split('/');
      if (parts.length !== 2) throw new Error(`Only 16th pairs allowed: "${raw}"`);
      for (const p of parts) {
        if (p === '-') out.push({ kind: 'hold', steps: 1 });
        else if (p === '.') out.push({ kind: 'rest', steps: 1 });
        else out.push({ kind: 'note', pitch: parsePitch(p), steps: 1 });
      }
    } else out.push({ kind: 'note', pitch: parsePitch(raw), steps: 2 });
  }
  return out;
}

export function melodySteps(text: string): number {
  return parseMelody(text).reduce((n, s) => n + s.steps, 0);
}

export interface Chord {
  /** Semitones above the key tonic for root, 3rd, 5th (and 7th). */
  tones: number[];
  /** Length in steps. */
  steps: number;
}

export function parseChord(tok: string, scale: number[]): number[] {
  const m = /^([b#]?)([1-7])(M|m|d|s|\+)?(7)?$/.exec(tok);
  if (!m) throw new Error(`Bad chord token "${tok}"`);
  const acc = m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0;
  const deg = Number(m[2]) - 1;
  const root = degreeToSemis(scale, deg) + acc;
  let third: number;
  let fifth: number;
  if (acc !== 0 && !m[3]) {
    third = 4;
    fifth = 7;
  } else {
    third = degreeToSemis(scale, deg + 2) - degreeToSemis(scale, deg);
    fifth = degreeToSemis(scale, deg + 4) - degreeToSemis(scale, deg);
  }
  switch (m[3]) {
    case 'M':
      third = 4;
      fifth = 7;
      break;
    case 'm':
      third = 3;
      fifth = 7;
      break;
    case 'd':
      third = 3;
      fifth = 6;
      break;
    case 's':
      third = 5;
      fifth = 7;
      break;
    case '+':
      third = 4;
      fifth = 8;
      break;
  }
  const tones = [root, root + third, root + fifth];
  if (m[4]) {
    let seventh: number;
    if (acc !== 0 || m[3] === 'M') seventh = m[3] === 'M' && acc === 0 && deg !== 4 ? 11 : 10;
    else seventh = degreeToSemis(scale, deg + 6) - degreeToSemis(scale, deg);
    if (m[3] === 'd') seventh = 9;
    tones.push(root + seventh);
  }
  return tones;
}

export function parseChords(text: string, scale: number[], stepsPerBar = 16): Chord[] {
  const out: Chord[] = [];
  for (const bar of text.split(/\s+/)) {
    if (!bar || bar === '|') continue;
    const parts = bar.split(',');
    const each = stepsPerBar / parts.length;
    for (const p of parts) out.push({ tones: parseChord(p, scale), steps: each });
  }
  return out;
}

/** Chord active at each step of a section. */
function chordAtSteps(chords: Chord[]): number[] {
  const idx: number[] = [];
  chords.forEach((c, i) => {
    for (let s = 0; s < c.steps; s++) idx.push(i);
  });
  return idx;
}

function patternChar(pattern: string, step: number): string {
  const clean = pattern.replace(/\s+/g, '');
  return clean[step % clean.length] ?? '.';
}

function wrapTone(tones: number[], idx: number): number {
  const oct = Math.floor(idx / tones.length);
  return tones[idx % tones.length] + oct * 12;
}

/* ---------- Compiler ---------- */

class VoiceBuilder {
  events: NoteEvent[] = [];
  private open: NoteEvent | null = null;
  constructor(
    public name: string,
    public spec: PartSpec | { sound: DrumId; gain: number; pan?: number; reverb?: number; delay?: number },
  ) {}
  note(step: number, midi: number, len: number, vel: number) {
    const ev = { step, midi, len, vel };
    this.events.push(ev);
    this.open = ev;
  }
  hold(len: number) {
    if (this.open) this.open.len += len;
  }
  rest() {
    this.open = null;
  }
  compile(): CompiledVoice {
    return {
      name: this.name,
      sound: this.spec.sound,
      gain: this.spec.gain,
      pan: this.spec.pan ?? 0,
      reverb: this.spec.reverb ?? 0.15,
      delay: this.spec.delay ?? 0,
      events: this.events.sort((a, b) => a.step - b.step),
    };
  }
}

const DEFAULT_LIGHT: Partial<Record<DrumId, string>> = { shaker: '..x...x...x...x.' };

const DRUM_SPEC: Record<DrumId, { gain: number; pan: number; reverb: number }> = {
  kick: { gain: 0.9, pan: 0, reverb: 0.02 },
  snare: { gain: 0.5, pan: 0.05, reverb: 0.18 },
  clap: { gain: 0.45, pan: -0.05, reverb: 0.2 },
  hat: { gain: 0.22, pan: 0.25, reverb: 0.05 },
  ohat: { gain: 0.2, pan: 0.25, reverb: 0.1 },
  shaker: { gain: 0.18, pan: -0.3, reverb: 0.08 },
  rim: { gain: 0.3, pan: -0.15, reverb: 0.15 },
  tom: { gain: 0.55, pan: -0.2, reverb: 0.15 },
  tomh: { gain: 0.5, pan: 0.2, reverb: 0.15 },
  doum: { gain: 0.7, pan: -0.1, reverb: 0.1 },
  tek: { gain: 0.35, pan: 0.15, reverb: 0.12 },
  tick: { gain: 0.25, pan: 0.35, reverb: 0.1 },
  crash: { gain: 0.28, pan: -0.2, reverb: 0.25 },
  brush: { gain: 0.3, pan: 0.1, reverb: 0.15 },
};

function writeMelody(vb: VoiceBuilder, text: string, start: number, scale: number[], base: number, shift = 0, octave = 0) {
  let step = start;
  for (const slot of parseMelody(text)) {
    if (slot.kind === 'note') {
      const midi = base + degreeToSemis(scale, slot.pitch.deg + shift, shift === 0 ? slot.pitch.acc : 0) + octave;
      const strong = (step - start) % 8 === 0;
      vb.note(step, midi, slot.steps, strong ? 1 : 0.82);
    } else if (slot.kind === 'hold') vb.hold(slot.steps);
    else vb.rest();
    step += slot.steps;
  }
}

export function compileSong(spec: SongSpec): TrackDef {
  const scale = MODES[spec.mode];
  const spb = 16;
  const lead = new VoiceBuilder('lead', spec.lead);
  const harmony = spec.harmony ? new VoiceBuilder('harmony', spec.harmony) : null;
  const counter = new VoiceBuilder('counter', spec.counter ?? { ...spec.lead, gain: spec.lead.gain * 0.45, pan: -(spec.lead.pan ?? 0) - 0.2 });
  const bass = new VoiceBuilder('bass', spec.bass);
  const comp = spec.comp ? new VoiceBuilder('comp', spec.comp) : null;
  const pad = spec.pad ? new VoiceBuilder('pad', spec.pad) : null;
  const drumVoices = new Map<DrumId, VoiceBuilder>();
  const drumGain = spec.drumGain ?? 1;
  const drum = (id: DrumId) => {
    let vb = drumVoices.get(id);
    if (!vb) {
      const d = DRUM_SPEC[id];
      vb = new VoiceBuilder(id, { sound: id, gain: d.gain * drumGain, pan: d.pan, reverb: d.reverb });
      drumVoices.set(id, vb);
    }
    return vb;
  };

  let cursor = 0;
  let loopStartStep = 0;
  const loopFrom = spec.loopFrom ?? 0;

  spec.form.forEach((entry, formIdx) => {
    if (formIdx === loopFrom) loopStartStep = cursor;
    const [name, flags = ''] = entry.split(':');
    const sec = spec.sections[name];
    if (!sec) throw new Error(`${spec.id}: unknown section ${name}`);
    const chords = parseChords(sec.chords, scale, spb);
    const len = chords.reduce((n, c) => n + c.steps, 0);
    const chordIdx = chordAtSteps(chords);
    const has = (f: string) => flags.includes(f);

    if (sec.melody) {
      const ms = melodySteps(sec.melody);
      if (ms !== len) throw new Error(`${spec.id}/${name}: melody ${ms} steps vs chords ${len}`);
      if (has('l')) writeMelody(lead, sec.melody, cursor, scale, spec.lead.base);
      if (has('h') && harmony) writeMelody(harmony, sec.melody, cursor, scale, spec.lead.base, -2);
    }
    if (has('o')) {
      if (sec.counter) {
        const cs = melodySteps(sec.counter);
        if (cs !== len) throw new Error(`${spec.id}/${name}: counter ${cs} steps vs chords ${len}`);
        writeMelody(counter, sec.counter, cursor, scale, (spec.counter ?? spec.lead).base);
      } else if (sec.melody) {
        writeMelody(counter, sec.melody, cursor, scale, (spec.counter ?? spec.lead).base, 0, spec.counter ? 0 : 12);
      }
    }

    if (has('b')) {
      const pat = sec.bass ?? spec.bass.pattern;
      for (let s = 0; s < len; s++) {
        const ch = patternChar(pat, s);
        const tones = chords[chordIdx[s]].tones;
        const root = spec.bass.base + tones[0];
        let midi: number;
        switch (ch) {
          case 'R':
            midi = root;
            break;
          case '3':
            midi = spec.bass.base + tones[1];
            break;
          case '5':
            midi = spec.bass.base + tones[2];
            break;
          case '7':
            midi = spec.bass.base + (tones[3] ?? tones[0] + 10);
            break;
          case 'o':
            midi = root + 12;
            break;
          case 'l':
            midi = spec.bass.base + tones[2] - 12;
            break;
          case 'a': {
            const next = chords[(chordIdx[s] + 1) % chords.length];
            midi = spec.bass.base + next.tones[0] - 1;
            break;
          }
          case '-':
            bass.hold(1);
            continue;
          default:
            bass.rest();
            continue;
        }
        // Keep the bass register tidy.
        while (midi > spec.bass.base + 14) midi -= 12;
        while (midi < spec.bass.base - 8) midi += 12;
        bass.note(cursor + s, midi, 1, s % 4 === 0 ? 1 : 0.85);
      }
    }

    if (has('c') && comp && spec.comp) {
      const pat = sec.comp ?? spec.comp.pattern;
      for (let s = 0; s < len; s++) {
        const ch = patternChar(pat, s);
        const tones = voiceChord(chords[chordIdx[s]].tones);
        if (ch === '-') {
          comp.hold(1);
          continue;
        }
        if (ch === 'C') {
          for (const t of tones.slice(0, 4)) comp.note(cursor + s, spec.comp.base + t, 2, 0.85);
          comp.rest();
          continue;
        }
        if (/[0-6]/.test(ch)) {
          comp.note(cursor + s, spec.comp.base + wrapTone(tones, Number(ch)), 1, s % 4 === 0 ? 1 : 0.8);
          continue;
        }
        comp.rest();
      }
    }

    if (has('p') && pad && spec.pad) {
      let s = 0;
      for (const c of chords) {
        for (const t of voiceChord(c.tones).slice(0, 3)) pad.note(cursor + s, spec.pad.base + t, c.steps, 0.8);
        s += c.steps;
      }
      pad.rest();
    }

    const kit = has('d') ? { ...spec.drums, ...(sec.drums ?? {}) } : has('t') ? (spec.lightDrums ?? DEFAULT_LIGHT) : null;
    if (kit) {
      const fill = has('d') && !has('n') && len >= 32;
      for (const [id, pat] of Object.entries(kit) as [DrumId, string][]) {
        if (!pat) continue;
        for (let s = 0; s < len; s++) {
          if (fill && s >= len - 4 && (id === 'snare' || id === 'clap' || id === 'hat' || id === 'brush')) continue;
          const ch = patternChar(pat, s);
          if (ch === 'X' || ch === 'x' || ch === 'g') drum(id).note(cursor + s, 0, 1, ch === 'X' ? 1 : ch === 'x' ? 0.78 : 0.38);
        }
      }
      if (fill) {
        const fillDrum: DrumId = spec.drums.snare ? 'snare' : spec.drums.clap ? 'clap' : spec.drums.tek ? 'tek' : 'tom';
        [0.55, 0.65, 0.8, 1].forEach((v, i) => drum(fillDrum).note(cursor + len - 4 + i, 0, 1, v));
      }
    }
    if (has('x')) drum('crash').note(cursor, 0, 1, 0.9);

    cursor += len;
  });

  const total = cursor;
  const voices = [lead, harmony, counter, bass, comp, pad, ...drumVoices.values()]
    .filter((v): v is VoiceBuilder => !!v && v.events.length > 0)
    .map((v) => v.compile());

  // Clamp tails that run past the loop end.
  for (const v of voices) for (const e of v.events) e.len = Math.max(1, Math.min(e.len, total - e.step + 2));

  const steps: StepHit[][] = Array.from({ length: total }, () => []);
  voices.forEach((v, vi) => {
    for (const e of v.events) steps[e.step].push({ voice: vi, midi: e.midi, len: e.len, vel: e.vel });
  });

  if (total % spb !== 0) throw new Error(`${spec.id}: length ${total} is not whole bars`);
  return {
    id: spec.id,
    title: spec.title,
    group: spec.group,
    bpm: spec.bpm,
    stepsPerBar: spb,
    bars: total / spb,
    loopStartBar: loopStartStep / spb,
    swing: spec.swing ?? 0,
    voices,
    steps,
  };
}

/** Move a chord so its root sits within the octave above the part's base. */
export function voiceChord(tones: number[]): number[] {
  const root = ((tones[0] % 12) + 12) % 12;
  return tones.map((t) => t - tones[0] + root);
}
