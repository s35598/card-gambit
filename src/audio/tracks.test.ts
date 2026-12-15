import { describe, expect, it } from 'vitest';
import { BOSS_TRACK, MENU_TRACK, PLAY_TRACK, TRACKS, midiToFreq } from './tracks';
import { loopSteps } from './scheduler';

describe('track definitions', () => {
  const all = [MENU_TRACK, PLAY_TRACK, BOSS_TRACK];

  it('exposes menu, play, and boss tracks', () => {
    expect(Object.keys(TRACKS).sort()).toEqual(['boss', 'menu', 'play']);
  });

  it('keeps loops in the 16–32 bar range', () => {
    for (const t of all) {
      expect(t.bars).toBeGreaterThanOrEqual(16);
      expect(t.bars).toBeLessThanOrEqual(32);
    }
  });

  it('keeps play BPM in the 100–115 band', () => {
    expect(PLAY_TRACK.bpm).toBeGreaterThanOrEqual(100);
    expect(PLAY_TRACK.bpm).toBeLessThanOrEqual(115);
  });

  it('includes square, triangle, pulse, and noise voices', () => {
    for (const t of all) {
      const kinds = new Set(t.voices.map((v) => v.kind));
      expect(kinds.has('square')).toBe(true);
      expect(kinds.has('triangle')).toBe(true);
      expect(kinds.has('pulse')).toBe(true);
      expect(kinds.has('noise')).toBe(true);
    }
  });

  it('aligns every voice length to the loop step count', () => {
    for (const t of all) {
      const len = loopSteps(t.bars, t.stepsPerBar);
      for (const v of t.voices) {
        expect(v.notes.length).toBe(len);
      }
    }
  });

  it('has A/B variation (first half differs from second)', () => {
    for (const t of all) {
      const lead = t.voices.find((v) => v.kind === 'square' || v.kind === 'pulse');
      expect(lead).toBeTruthy();
      const notes = lead!.notes;
      const half = Math.floor(notes.length / 2);
      const a = notes.slice(0, half).join(',');
      const b = notes.slice(half).join(',');
      expect(a).not.toEqual(b);
    }
  });
});

describe('midiToFreq', () => {
  it('maps A4 to 440', () => {
    expect(midiToFreq(69)).toBeCloseTo(440, 5);
  });

  it('is exponential in semitones', () => {
    expect(midiToFreq(81) / midiToFreq(69)).toBeCloseTo(2, 5);
  });
});
