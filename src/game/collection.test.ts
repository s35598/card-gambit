import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BOSSES, FAVOURITE_BOSSES, type BossId } from '../core/blinds';
import { newGame, startRound } from '../core/game';
import type { GameState } from '../core/types';
import { WILD_LIST } from '../core/wildcards';
import { emptyAchievements, loadAchievements, saveAchievements } from './achievements';
import { bossEntries, collectionProgress, observeSeen, seenInState, sortWildEntries, trackSeen, wildEntries } from './collection';

function installStorage(seed: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(seed));
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
  });
  return store;
}

const [w0, w1, w2, w3] = WILD_LIST.map((w) => w.id);

function withShop(state: GameState): GameState {
  return {
    ...state,
    phase: 'shop',
    shop: {
      items: [
        { kind: 'wild', id: w0, price: 5, sold: false },
        { kind: 'pack', id: 'joker_normal', price: 4, sold: false },
      ],
      rerolls: 0,
      anteSpecialIndex: null,
    },
    packOffer: { packId: 'joker_normal', shopIndex: 1, options: [{ kind: 'wild', id: w1 }], picksLeft: 1, taken: [] },
    wilds: [{ uid: 'w-1', id: w2, counter: 0 } as GameState['wilds'][number]],
  };
}

describe('collection: seen tracking', () => {
  beforeEach(() => installStorage());
  afterEach(() => vi.unstubAllGlobals());

  it('counts shop, pack and tray Wild Cards as seen', () => {
    const seen = seenInState(withShop(newGame('COLL1')));
    expect(seen.wilds.sort()).toEqual([w0, w1, w2].sort());
  });

  it('sees the boss on the blind board and in a boss round', () => {
    const s = newGame('COLL2');
    const board = seenInState(s).bosses;
    expect(board).toHaveLength(1);
    const bossRound = startRound({ ...s, blindIndex: 2 });
    expect(seenInState(bossRound).bosses).toEqual(board);
    expect(seenInState({ ...s, phase: 'shop' }).bosses).toEqual([]);
  });

  it('returns null when nothing is new, so no write happens', () => {
    const state = withShop(newGame('COLL3'));
    const first = observeSeen(emptyAchievements(), state)!;
    expect(first.stats.wildsSeen).toHaveLength(3);
    expect(observeSeen(first, state)).toBeNull();
  });

  it('persists through trackSeen and survives reload', () => {
    expect(trackSeen(withShop(newGame('COLL4')))).toBe(true);
    expect(trackSeen(withShop(newGame('COLL4')))).toBe(false);
    expect(loadAchievements().stats.wildsSeen).toContain(w0);
  });

  it('loads old saves without the new fields', () => {
    installStorage({
      'card-gambit:achievements:v1': JSON.stringify({ unlocked: {}, stats: { runsPlayed: 2, wildsDiscovered: [w3], bossesBeaten: { doktor: 1 } } }),
    });
    const stats = loadAchievements().stats;
    expect(stats.wildsSeen).toEqual([]);
    expect(stats.bossesSeen).toEqual([]);
    // Held and beaten count as seen for old players.
    expect(wildEntries(stats).find((e) => e.def.id === w3)).toMatchObject({ seen: true, owned: true });
    expect(bossEntries(stats).find((e) => e.def.id === 'doktor')).toMatchObject({ seen: true, beaten: 1 });
  });
});

describe('collection: entries', () => {
  beforeEach(() => installStorage());
  afterEach(() => vi.unstubAllGlobals());

  it('lists every Wild Card and every boss from the data tables', () => {
    const stats = emptyAchievements().stats;
    expect(wildEntries(stats)).toHaveLength(WILD_LIST.length);
    const bosses = bossEntries(stats);
    expect(bosses.map((b) => b.def.id).sort()).toEqual((Object.keys(BOSSES) as BossId[]).filter((id) => !BOSSES[id].retired).sort());
    expect(bosses.map((b) => b.def.id)).not.toContain('the_house');
    expect(bosses.slice(0, FAVOURITE_BOSSES.length).map((b) => b.def.id)).toEqual([...FAVOURITE_BOSSES]);
    expect(bosses.every((b) => !b.seen)).toBe(true);
  });

  it('progress reflects seen counts', () => {
    const save = emptyAchievements();
    save.stats.wildsSeen = [w0, w1];
    save.stats.bossesSeen = ['jojo'];
    saveAchievements(save);
    expect(collectionProgress(loadAchievements().stats)).toMatchObject({
      wildsSeen: 2,
      wildsTotal: WILD_LIST.length,
      bossesSeen: 1,
      bossesTotal: Object.values(BOSSES).filter((b) => !b.retired).length,
    });
  });

  it('rarity sort keeps every card and orders common first', () => {
    const sorted = sortWildEntries(wildEntries(emptyAchievements().stats), 'rarity');
    expect(sorted).toHaveLength(WILD_LIST.length);
    expect(sorted[0].def.rarity).toBe('common');
    expect(sorted.at(-1)!.def.rarity).toBe('legendary');
  });
});
