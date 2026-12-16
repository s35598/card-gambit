import { describe, expect, it } from 'vitest';
import { BOSSES, bossMusicTheme, type BossId, type BossMusicThemeId } from '../core/blinds';
import { resolveMusicScene, resolveMusicTrack } from './MusicController';
import { DEFAULT_BOSS_THEME, TRACKS, type TrackId } from './tracks';

const THEMED_BOSSES: Array<{ id: BossId; theme: BossMusicThemeId }> = [
  { id: 'the_static', theme: 'boss_static' },
  { id: 'depo_canavari', theme: 'boss_depo' },
  { id: 'mega_depo', theme: 'boss_mega_depo' },
  { id: 'doktor', theme: 'boss_doktor' },
  { id: 'ev_genci', theme: 'boss_ev_genci' },
  { id: 'bingol', theme: 'boss_bingol' },
  { id: 'jojo', theme: 'boss_jojo' },
  { id: 'kopek', theme: 'boss_kopek' },
  { id: 'emlakci', theme: 'boss_emlakci' },
  { id: 'hoca', theme: 'boss_hoca' },
  { id: 'bekci', theme: 'boss_bekci' },
  { id: 'okey_dayi', theme: 'boss_okey_dayi' },
  { id: 'kaynana', theme: 'boss_kaynana' },
];

describe('bossMusicTheme selection', () => {
  it('maps portrait / special bosses to their own theme ids', () => {
    for (const { id, theme } of THEMED_BOSSES) {
      expect(BOSSES[id].musicTheme).toBe(theme);
      expect(bossMusicTheme(id)).toBe(theme);
    }
  });

  it('defaults bosses without musicTheme to the generic boss loop', () => {
    const defaults: BossId[] = [
      'the_miser',
      'the_blackout',
      'the_taxman',
      'the_squeeze',
      'the_monolith',
      'the_hourglass',
      'the_contrarian',
      'the_lowball',
      'the_shade',
      'the_house',
    ];
    for (const id of defaults) {
      expect(BOSSES[id].musicTheme).toBeUndefined();
      expect(bossMusicTheme(id)).toBe(DEFAULT_BOSS_THEME);
    }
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

  it('uses generic boss music for bosses without a theme', () => {
    const state = {
      phase: 'round',
      round: { blind: { boss: 'the_house' } },
    } as never;
    expect(resolveMusicTrack('play', state)).toBe('boss');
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
