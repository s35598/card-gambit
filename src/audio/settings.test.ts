import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Music + SFX settings persistence. We isolate modules per test so module-level
 * localStorage reads pick up the stubbed store.
 */

function installStorage(seed: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(seed));
  const localStorage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() {
      return store.size;
    },
  };
  vi.stubGlobal('localStorage', localStorage);
  vi.stubGlobal('window', {
    localStorage,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    AudioContext: undefined,
  });
  vi.stubGlobal('document', {
    visibilityState: 'visible',
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  });
  return store;
}

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('music settings persistence', () => {
  it('defaults music volume to ~35% and unmuted', async () => {
    installStorage();
    const { getMusicSettings, getMusicVolume, isMusicMuted } = await import('./music');
    expect(isMusicMuted()).toBe(false);
    expect(getMusicVolume()).toBeCloseTo(0.35, 2);
    expect(getMusicSettings().volume).toBeCloseTo(0.35, 2);
  });

  it('persists music mute to localStorage', async () => {
    const store = installStorage();
    const { setMusicMuted, isMusicMuted } = await import('./music');
    setMusicMuted(true);
    expect(isMusicMuted()).toBe(true);
    expect(store.get('card-gambit:music-muted')).toBe('1');
    setMusicMuted(false);
    expect(store.get('card-gambit:music-muted')).toBe('0');
  });

  it('persists music volume and clamps to 0..1', async () => {
    const store = installStorage();
    const { setMusicVolume, getMusicVolume } = await import('./music');
    setMusicVolume(0.5);
    expect(getMusicVolume()).toBe(0.5);
    expect(store.get('card-gambit:music-volume')).toBe('0.5');
    setMusicVolume(2);
    expect(getMusicVolume()).toBe(1);
    setMusicVolume(-1);
    expect(getMusicVolume()).toBe(0);
  });

  it('restores music settings from localStorage on load', async () => {
    installStorage({
      'card-gambit:music-muted': '1',
      'card-gambit:music-volume': '0.2',
    });
    const { getMusicSettings, isMusicMuted } = await import('./music');
    expect(isMusicMuted()).toBe(true);
    expect(getMusicSettings().volume).toBeCloseTo(0.2, 2);
  });
});

describe('sfx settings persistence', () => {
  it('defaults sfx volume to 0.7 and unmuted', async () => {
    installStorage();
    const { getSoundSettings, isMuted } = await import('./sfx');
    expect(isMuted()).toBe(false);
    expect(getSoundSettings().volume).toBeCloseTo(0.7, 2);
    expect(getSoundSettings().on).toBe(true);
  });

  it('persists sfx mute and volume', async () => {
    const store = installStorage();
    const { setMuted, setVolume, isMuted, getSoundSettings } = await import('./sfx');
    setMuted(true);
    expect(isMuted()).toBe(true);
    expect(store.get('card-gambit:muted')).toBe('1');
    setVolume(0.4);
    expect(getSoundSettings().volume).toBe(0.4);
    expect(store.get('card-gambit:volume')).toBe('0.4');
  });
});

describe('game settings persistence', () => {
  it('round-trips speed and oddsLab', async () => {
    const store = installStorage();
    const { loadSettings, saveSettings } = await import('../game/save');
    expect(loadSettings()).toEqual({ speed: 1, oddsLab: false });
    saveSettings({ speed: 4, oddsLab: true });
    expect(JSON.parse(store.get('card-gambit:settings:v1')!)).toEqual({ speed: 4, oddsLab: true });
    expect(loadSettings()).toEqual({ speed: 4, oddsLab: true });
  });
});

describe('music scene resolution', () => {
  it('maps routes and phases to scenes', async () => {
    installStorage();
    const { resolveMusicScene, resolveMusicTrack } = await import('./MusicController');
    expect(resolveMusicScene('menu', null)).toBe('menu');
    expect(resolveMusicScene('holdem', null)).toBe('menu');
    expect(resolveMusicScene('learn', null)).toBe('menu');
    expect(resolveMusicScene('achievements', null)).toBe('menu');
    expect(
      resolveMusicScene('play', {
        phase: 'shop',
        round: null,
      } as never),
    ).toBe('shop');
    expect(
      resolveMusicScene('play', {
        phase: 'round',
        round: { blind: { boss: 'the_house' } },
      } as never),
    ).toBe('boss');
    expect(resolveMusicScene('play', { phase: 'game_over', round: null } as never)).toBe('gameover');
    expect(resolveMusicScene('play', { phase: 'victory', round: null } as never)).toBe('victory');
    expect(resolveMusicTrack('menu', null)).toBeNull();
    expect(resolveMusicTrack('play', { phase: 'shop', round: null, ante: 2 } as never)).toBe('play_lucky');
    expect(
      resolveMusicTrack('play', {
        phase: 'round',
        round: { blind: { boss: 'the_house' } },
      } as never),
    ).toBe('boss_house');
    expect(
      resolveMusicTrack('play', {
        phase: 'round',
        round: { blind: { boss: 'doktor' } },
      } as never),
    ).toBe('boss_doktor');
    expect(
      resolveMusicScene('play', {
        phase: 'round',
        round: { blind: { boss: null } },
      } as never),
    ).toBe('play');
    expect(
      resolveMusicScene('play', {
        phase: 'blind_select',
        round: null,
      } as never),
    ).toBe('play');
  });
});
