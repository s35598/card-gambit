import { describe, expect, it } from 'vitest';
import { BOSSES, type BossId } from '../core/blinds';
import { midiToFreq } from './engine';
import { loopSteps } from './scheduler';
import { compileSong, melodySteps, parseChord, MODES, isDrum, type SongSpec } from './song';
import { BOSS_SONGS } from './songs/bosses';
import { MAIN_SONGS } from './songs/main';
import { BOSS_THEME_TRACKS, MENU_PLAYLIST, PLAY_PLAYLIST, TRACKS, playTrackForAnte, type TrackId } from './tracks';

const ALL = Object.values(TRACKS);

describe('soundtrack registry', () => {
  it('has three menu songs, four in-run songs and both end songs', () => {
    expect(MENU_PLAYLIST).toHaveLength(3);
    expect(PLAY_PLAYLIST).toHaveLength(4);
    for (const id of [...MENU_PLAYLIST]) expect(TRACKS[id].group).toBe('menu');
    for (const id of [...PLAY_PLAYLIST]) expect(TRACKS[id].group).toBe('play');
    expect(TRACKS.gameover.group).toBe('end');
    expect(TRACKS.victory.group).toBe('end');
  });

  it('gives every boss its own theme', () => {
    const themes = (Object.keys(BOSSES) as BossId[]).filter((id) => !BOSSES[id].retired || id === 'the_house').map((id) => BOSSES[id].musicTheme);
    expect(themes.every(Boolean)).toBe(true);
    expect(new Set(themes).size).toBe(themes.length);
    for (const t of themes) expect(TRACKS[t as TrackId].group).toBe('boss');
    expect(Object.keys(BOSS_THEME_TRACKS)).toHaveLength(themes.length + 1); // + generic fallback
  });

  it('keeps boss themes distinct in tempo and character', () => {
    const bosses = Object.values(BOSS_THEME_TRACKS);
    expect(new Set(bosses.map((t) => t.bpm)).size).toBe(bosses.length);
    expect(TRACKS.boss_doktor.bpm).toBeLessThan(80);
    expect(TRACKS.boss_ev_genci.bpm).toBeLessThan(90);
    expect(TRACKS.boss_jojo.bpm).toBeGreaterThan(120);
    expect(TRACKS.boss_kopek.bpm).toBeGreaterThan(130);
    expect(TRACKS.boss_mega_depo.bpm).toBeGreaterThan(TRACKS.boss_depo.bpm);
    expect(TRACKS.boss_house.bpm).toBeGreaterThanOrEqual(140);
  });

  it('cycles the in-run songs by ante, including Endless', () => {
    expect(playTrackForAnte(1)).toBe('play');
    expect(new Set([1, 2, 3, 4].map((a) => playTrackForAnte(a))).size).toBe(4);
    expect(playTrackForAnte(5)).toBe(playTrackForAnte(1));
    expect(playTrackForAnte(12)).toBe(playTrackForAnte(4));
    expect(playTrackForAnte(undefined)).toBe('play');
  });
});

describe('song definitions', () => {
  const specs: SongSpec[] = [...MAIN_SONGS, ...BOSS_SONGS];

  it('compiles every song with melodies that fill their bars exactly', () => {
    for (const spec of specs) {
      for (const [name, sec] of Object.entries(spec.sections)) {
        if (!sec.melody) continue;
        const bars = sec.chords.split(/\s+/).filter((b) => b && b !== '|').length;
        expect(melodySteps(sec.melody), `${spec.id}/${name}`).toBe(bars * 16);
      }
      expect(() => compileSong(spec)).not.toThrow();
    }
  });

  it('keeps loops between 8 and 48 bars with the loop start inside', () => {
    for (const t of ALL) {
      expect(t.bars).toBeGreaterThanOrEqual(8);
      expect(t.bars).toBeLessThanOrEqual(48);
      expect(t.loopStartBar).toBeGreaterThanOrEqual(0);
      expect(t.loopStartBar).toBeLessThan(t.bars);
      expect(t.steps).toHaveLength(loopSteps(t.bars, t.stepsPerBar));
    }
  });

  it('has a lead melody, bass and (except end songs) drums in every song', () => {
    for (const t of ALL) {
      const names = t.voices.map((v) => v.name);
      expect(names, t.id).toContain('lead');
      expect(names, t.id).toContain('bass');
      if (t.group !== 'end' || t.id === 'victory') expect(t.voices.some((v) => isDrum(v.sound)), t.id).toBe(true);
    }
  });

  it('keeps melodic notes in an audible range and voice gains sane', () => {
    for (const t of ALL) {
      for (const v of t.voices) {
        expect(v.gain).toBeGreaterThan(0);
        expect(v.gain).toBeLessThanOrEqual(1);
        if (isDrum(v.sound)) continue;
        for (const e of v.events) {
          expect(e.midi, `${t.id}/${v.name}`).toBeGreaterThanOrEqual(20);
          expect(e.midi, `${t.id}/${v.name}`).toBeLessThanOrEqual(100);
        }
      }
    }
  });

  it('gives every in-run and boss melody an A/B contrast', () => {
    for (const spec of specs) {
      if (spec.group === 'end') continue;
      expect(spec.sections.A?.melody).toBeTruthy();
      expect(spec.sections.B?.melody).toBeTruthy();
      expect(spec.sections.A.melody).not.toBe(spec.sections.B.melody);
    }
  });

  it('uses distinct hooks: no two songs share the same A melody', () => {
    const hooks = specs.map((s) => s.sections.A?.melody?.replace(/\s+/g, ' ').trim());
    expect(new Set(hooks).size).toBe(hooks.length);
  });
});

describe('music theory helpers', () => {
  it('builds diatonic and altered chords', () => {
    expect(parseChord('1', MODES.major)).toEqual([0, 4, 7]);
    expect(parseChord('6', MODES.major)).toEqual([9, 12, 16]);
    expect(parseChord('5M', MODES.minor)).toEqual([7, 11, 14]);
    expect(parseChord('57', MODES.major)).toEqual([7, 11, 14, 17]);
    expect(parseChord('b7', MODES.minor)).toEqual([9, 13, 16]);
    expect(parseChord('2', MODES.harmonic)).toEqual([2, 5, 8]);
  });

  it('counts melody steps (8ths, holds, 16th pairs)', () => {
    expect(melodySteps('1 - . 3/4')).toBe(8);
  });

  it('maps A4 to 440 Hz', () => {
    expect(midiToFreq(69)).toBeCloseTo(440, 5);
    expect(midiToFreq(81) / midiToFreq(69)).toBeCloseTo(2, 5);
  });
});

describe('file slots', () => {
  it('rotates only through filled slots once any slot has a file', async () => {
    const { filledFirst } = await import('./musicFiles');
    expect(filledFirst(PLAY_PLAYLIST, {})).toEqual(PLAY_PLAYLIST);
    expect(filledFirst(PLAY_PLAYLIST, { play: 'a.mp3', play_high_roller: 'b.mp3' })).toEqual(['play', 'play_high_roller']);
    const list = filledFirst(PLAY_PLAYLIST, { play: 'a.mp3', play_lucky: 'b.mp3', play_high_roller: 'c.mp3' });
    expect([1, 2, 3, 4].map((a) => playTrackForAnte(a, list))).toEqual(['play', 'play_lucky', 'play_high_roller', 'play']);
  });

  it('only bundles files whose names are real slots', async () => {
    const { MUSIC_FILES } = await import('./musicFiles');
    for (const id of Object.keys(MUSIC_FILES)) expect(TRACKS[id as TrackId], id).toBeTruthy();
  });
});
