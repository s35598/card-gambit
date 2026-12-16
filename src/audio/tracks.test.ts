import { describe, expect, it } from 'vitest';
import { BOSS_THEME_TRACKS } from './bossTracks';
import { BOSS_TRACK, MENU_TRACK, PLAY_TRACK, TRACKS, midiToFreq } from './tracks';
import { loopSteps } from './scheduler';

describe('track definitions', () => {
  const core = [MENU_TRACK, PLAY_TRACK, BOSS_TRACK];
  const bossThemes = Object.values(BOSS_THEME_TRACKS);
  const all = [...core, ...bossThemes];

  it('exposes menu, play, generic boss, and every per-boss theme', () => {
    expect(TRACKS.menu).toBe(MENU_TRACK);
    expect(TRACKS.play).toBe(PLAY_TRACK);
    expect(TRACKS.boss).toBe(BOSS_TRACK);
    for (const [id, track] of Object.entries(BOSS_THEME_TRACKS)) {
      expect(TRACKS[id as keyof typeof TRACKS]).toBe(track);
    }
    expect(Object.keys(TRACKS).sort()).toEqual(
      ['boss', 'boss_bingol', 'boss_depo', 'boss_doktor', 'boss_ev_genci', 'boss_jojo', 'boss_kopek', 'boss_mega_depo', 'boss_static', 'boss_emlakci', 'boss_hoca', 'boss_bekci', 'boss_okey_dayi', 'boss_kaynana', 'menu', 'play'].sort(),
    );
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
      const melodic = t.voices.filter((v) => v.kind !== 'noise');
      expect(melodic.length).toBeGreaterThan(0);
      const hasAB = melodic.some((v) => {
        const half = Math.floor(v.notes.length / 2);
        return v.notes.slice(0, half).join(',') !== v.notes.slice(half).join(',');
      });
      expect(hasAB, `${t.id} should vary between loop halves`).toBe(true);
    }
  });

  it('keeps per-boss themes recognisably distinct in tempo', () => {
    const bpms = bossThemes.map((t) => t.bpm);
    expect(new Set(bpms).size).toBe(bossThemes.length);
    // Spot-check character tempos from the design brief
    expect(TRACKS.boss_doktor.bpm).toBeLessThan(80);
    expect(TRACKS.boss_ev_genci.bpm).toBeLessThan(90);
    expect(TRACKS.boss_jojo.bpm).toBeGreaterThan(120);
    expect(TRACKS.boss_kopek.bpm).toBeGreaterThan(130);
    expect(TRACKS.boss_mega_depo.bpm).toBeGreaterThan(TRACKS.boss_depo.bpm);
  });

  it('keeps boss-theme voice gains in the same ballpark as generic boss', () => {
    for (const t of bossThemes) {
      for (const v of t.voices) {
        expect(v.gain).toBeGreaterThan(0);
        expect(v.gain).toBeLessThanOrEqual(0.35);
      }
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
