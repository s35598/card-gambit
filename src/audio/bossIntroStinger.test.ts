import { beforeEach, describe, expect, it, vi } from 'vitest';

function installStorage() {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  });
  return store;
}

describe('playBossIntroStinger', () => {
  beforeEach(() => {
    vi.resetModules();
    installStorage();
  });

  it('no-ops when music is muted', async () => {
    const { setMusicMuted, __resetMusicForTests } = await import('./music');
    __resetMusicForTests();
    setMusicMuted(true);
    const { playBossIntroStinger } = await import('./bossIntroStinger');
    expect(playBossIntroStinger({ nameHitMs: 400 })).toBe(false);
  });

  it('no-ops when music volume is zero', async () => {
    const { setMusicVolume, setMusicMuted, __resetMusicForTests } = await import('./music');
    __resetMusicForTests();
    setMusicMuted(false);
    setMusicVolume(0);
    const { playBossIntroStinger } = await import('./bossIntroStinger');
    expect(playBossIntroStinger()).toBe(false);
  });
});
