import { describe, expect, it } from 'vitest';
import { BOSSES, bossMusicTheme, type BossId, type BossMusicThemeId } from '../core/blinds';
import { resolveMusicScene, resolveMusicTrack } from './MusicController';
import { TRACKS, type TrackId } from './tracks';

const THEMED_BOSSES: Array<{ id: BossId; theme: BossMusicThemeId }> = [
  { id: 'depo_canavari', theme: 'boss_depo' },
  { id: 'mega_depo', theme: 'boss_mega_depo' },
  { id: 'doktor', theme: 'boss_doktor' },
  { id: 'ev_genci', theme: 'boss_ev_genci' },
  { id: 'bingol', theme: 'boss_bingol' },
  { id: 'jojo', theme: 'boss_jojo' },
  { id: 'kopek', theme: 'boss_kopek' },
  { id: 'mei', theme: 'boss_mei' },
  { id: 'audrey', theme: 'boss_audrey' },
  { id: 'gattozu', theme: 'boss_gattozu' },
  { id: 'finn', theme: 'boss_finn' },
  { id: 'lola', theme: 'boss_lola' },
  { id: 'sal', theme: 'boss_sal' },
  { id: 'nia', theme: 'boss_nia' },
  { id: 'kenji', theme: 'boss_kenji' },
  { id: 'emil', theme: 'boss_emil' },
  { id: 'slim', theme: 'boss_slim' },
  { id: 'zora', theme: 'boss_zora' },
  { id: 'lou', theme: 'boss_lou' },
  { id: 'valentino', theme: 'boss_valentino' },
  { id: 'wade', theme: 'boss_wade' },
  { id: 'marcus', theme: 'boss_marcus' },
  { id: 'pemberton', theme: 'boss_pemberton' },
  { id: 'henrik', theme: 'boss_henrik' },
  { id: 'toni', theme: 'boss_toni' },
  { id: 'pornolef', theme: 'boss_pornolef' },
  { id: 'avdol', theme: 'boss_avdol' },
  { id: 'cowboy', theme: 'boss_cowboy' },
  { id: 'the_house', theme: 'boss_house' },
];

describe('bossMusicTheme selection', () => {
  it('maps portrait / special bosses to their own theme ids', () => {
    for (const { id, theme } of THEMED_BOSSES) {
      expect(BOSSES[id].musicTheme).toBe(theme);
      expect(bossMusicTheme(id)).toBe(theme);
    }
  });

  it('covers every boss in the game', () => {
    expect(THEMED_BOSSES.map((b) => b.id).sort()).toEqual(
      (Object.keys(BOSSES) as BossId[]).filter((id) => !BOSSES[id].retired || id === 'the_house').sort(),
    );
  });

  it('returns the generic theme for null / undefined', () => {
    expect(bossMusicTheme(null)).toBe('boss');
    expect(bossMusicTheme(undefined)).toBe('boss');
  });

  it('registers every declared theme id in TRACKS', () => {
    const ids = new Set<BossMusicThemeId>(['boss']);
    for (const def of Object.values(BOSSES)) {
      if (def.musicTheme) ids.add(def.musicTheme);
    }
    for (const id of ids) {
      expect(TRACKS[id as TrackId], `missing track for ${id}`).toBeTruthy();
      expect(TRACKS[id as TrackId].id).toBe(id);
    }
  });
});

describe('resolveMusicTrack for boss blinds', () => {
  it('stays on play during blind select (Boss Intro has not started the round yet)', () => {
    expect(
      resolveMusicScene('play', {
        phase: 'blind_select',
        round: null,
      } as never),
    ).toBe('play');
    expect(
      resolveMusicTrack('play', {
        phase: 'blind_select',
        round: null,
      } as never),
    ).toBe('play');
  });

  it('crossfade target after Fight is the boss-specific theme', () => {
    for (const { id, theme } of THEMED_BOSSES) {
      const state = {
        phase: 'round',
        round: { blind: { boss: id } },
      } as never;
      expect(resolveMusicScene('play', state)).toBe('boss');
      expect(resolveMusicTrack('play', state)).toBe(theme);
    }
  });

  it('returns to play music after the boss blind (cashout / shop)', () => {
    expect(
      resolveMusicTrack('play', {
        phase: 'cashout',
        round: { blind: { boss: 'doktor' } },
      } as never),
    ).toBe('play');
    expect(
      resolveMusicTrack('play', {
        phase: 'shop',
        round: null,
      } as never),
    ).toBe('play');
  });
});
