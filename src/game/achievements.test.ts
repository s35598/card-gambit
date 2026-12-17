import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { discardCards, newGame, playHand, startRound, type PlayOutcome } from '../core/game';
import type { GameState, ScoreResult } from '../core/types';
import { FAVOURITE_BOSSES, type BossId } from '../core/blinds';
import {
  applyProgress,
  clearAchievements,
  emptyAchievements,
  loadAchievements,
  saveAchievements,
  trackProgress,
  type AchievementsSave,
  type ProgressEvent,
} from './achievements';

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
  return store;
}

function handResult(over: Partial<ScoreResult> = {}): ScoreResult {
  return {
    handType: 'pair',
    handLevel: 1,
    baseChips: 10,
    baseMult: 2,
    chips: 30,
    mult: 2,
    total: 60,
    moneyDelta: 0,
    events: [],
    scoringIds: [],
    debuffedIds: [],
    frozenId: null,
    shattered: [],
    ...over,
  };
}

function handEvent(
  before: GameState,
  after: GameState,
  result: ScoreResult,
  outcome: PlayOutcome = 'continue',
): ProgressEvent {
  return { type: 'hand', before, after, result, outcome };
}

beforeEach(() => {
  installStorage();
  clearAchievements();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('achievements persistence', () => {
  it('defaults to empty save', () => {
    const data = loadAchievements();
    expect(data.unlocked).toEqual({});
    expect(data.stats.runsPlayed).toBe(0);
    expect(data.stats.wildsDiscovered).toEqual([]);
  });

  it('round-trips unlocked badges and stats through localStorage', () => {
    const store = installStorage();
    clearAchievements();
    const save: AchievementsSave = {
      ...emptyAchievements(),
      unlocked: { first_boss: 123 },
      stats: {
        ...emptyAchievements().stats,
        runsPlayed: 4,
        runsWon: 1,
        bestHandScore: 9000,
        packsOpened: 3,
        wildsDiscovered: ['velvet_oracle'],
      },
    };
    saveAchievements(save);
    expect(store.has('card-gambit:achievements:v1')).toBe(true);
    expect(loadAchievements().unlocked.first_boss).toBe(123);
    expect(loadAchievements().stats.runsPlayed).toBe(4);
    expect(loadAchievements().stats.wildsDiscovered).toEqual(['velvet_oracle']);
  });

  it('trackProgress persists newly unlocked achievements', () => {
    const before = newGame('ACH-PERSIST');
    const after = { ...before, wilds: Array.from({ length: 5 }, (_, i) => ({ uid: `w${i}`, id: 'snowball' as const, counter: 0 })) };
    const unlocked = trackProgress(handEvent(before, after, handResult({ total: 50 })));
    expect(unlocked).toContain('full_tray');
    expect(loadAchievements().unlocked.full_tray).toBeTypeOf('number');
  });
});

describe('achievement unlock conditions', () => {
  it('unlocks ten_grand on a 10k+ hand', () => {
    const s = emptyAchievements();
    const g = newGame('TEN');
    const { unlocked } = applyProgress(s, handEvent(g, g, handResult({ total: 10_000 })));
    expect(unlocked).toContain('ten_grand');
  });

  it('unlocks royalty and flush_royalty on those hand types', () => {
    const g = newGame('RF');
    expect(
      applyProgress(emptyAchievements(), handEvent(g, g, handResult({ handType: 'royal_flush', total: 200 }))).unlocked,
    ).toContain('royalty');
    expect(
      applyProgress(emptyAchievements(), handEvent(g, g, handResult({ handType: 'straight_flush', total: 180 }))).unlocked,
    ).toContain('flush_royalty');
  });

  it('unlocks first_blind and first_boss when clearing a boss', () => {
    let before = newGame('BOSS1');
    before = startRound(before);
    // Force a boss round snapshot.
    before = {
      ...before,
      round: {
        ...before.round!,
        blind: { ...before.round!.blind, kind: 'boss', boss: 'the_miser', name: 'The Miser' },
        discardsUsed: 0,
      },
    };
    const after: GameState = {
      ...before,
      phase: 'cashout',
      stats: { ...before.stats, roundsWon: before.stats.roundsWon + 1 },
    };
    const { unlocked, save } = applyProgress(
      emptyAchievements(),
      handEvent(before, after, handResult({ total: 500 }), 'won'),
    );
    expect(unlocked).toEqual(expect.arrayContaining(['first_blind', 'first_boss', 'clean_sweep']));
    expect(save.stats.bossesBeaten.the_miser).toBe(1);
    expect(save.stats.bossesBeatenTotal).toBe(1);
  });

  it('unlocks portrait boss badges by boss id', () => {
    let before = newGame('DEPO');
    before = startRound(before);
    before = {
      ...before,
      round: {
        ...before.round!,
        blind: { ...before.round!.blind, kind: 'boss', boss: 'depo_canavari', name: 'Depo Canavarı' },
        discardsUsed: 2,
      },
    };
    const after: GameState = {
      ...before,
      phase: 'cashout',
      stats: { ...before.stats, roundsWon: 1 },
    };
    const { unlocked } = applyProgress(emptyAchievements(), handEvent(before, after, handResult({ total: 400 }), 'won'));
    expect(unlocked).toContain('boss_depo');
    expect(unlocked).not.toContain('clean_sweep');
  });

  it('unlocks favourite_nine once all nine favourites are beaten', () => {
    const beat = (boss: BossId, data: ReturnType<typeof emptyAchievements>) => {
      let before = startRound(newGame('FAV9'));
      before = { ...before, round: { ...before.round!, blind: { ...before.round!.blind, kind: 'boss', boss } } };
      const after: GameState = { ...before, phase: 'cashout', stats: { ...before.stats, roundsWon: 1 } };
      return applyProgress(data, handEvent(before, after, handResult({ total: 400 }), 'won'));
    };
    let data = emptyAchievements();
    const [last, ...rest] = [...FAVOURITE_BOSSES].reverse();
    for (const boss of rest) {
      const r = beat(boss, data);
      expect(r.unlocked).not.toContain('favourite_nine');
      data = r.save;
    }
    expect(beat(last, data).unlocked).toContain('favourite_nine');
  });

  it('unlocks ante_champion and fat_stacks on a rich win', () => {
    const state = { ...newGame('WIN'), phase: 'victory' as const, money: 75, ante: 8 };
    const { unlocked } = applyProgress(emptyAchievements(), { type: 'run_end', state, won: true });
    expect(unlocked).toEqual(expect.arrayContaining(['ante_champion', 'fat_stacks']));
  });

  it('unlocks pack_rat after 10 lifetime packs', () => {
    const before = newGame('PACK');
    const after = {
      ...before,
      stats: { ...before.stats, packsOpened: before.stats.packsOpened + 1 },
    };
    const save = emptyAchievements();
    save.stats.packsOpened = 9;
    const result = applyProgress(save, { type: 'shop', before, after });
    expect(result.save.stats.packsOpened).toBe(10);
    expect(result.unlocked).toContain('pack_rat');
  });

  it('unlocks full_tray when holding 5 wilds after a shop buy', () => {
    const before = newGame('TRAY');
    const after = {
      ...before,
      wilds: Array.from({ length: 5 }, (_, i) => ({ uid: `w${i}`, id: 'snowball' as const, counter: 0 })),
    };
    const { unlocked, save } = applyProgress(emptyAchievements(), { type: 'shop', before, after });
    expect(unlocked).toContain('full_tray');
    expect(save.stats.wildsDiscovered).toContain('snowball');
  });

  it('unlocks endless_deep at ante 12 in endless', () => {
    const state = { ...newGame('END'), endless: true, ante: 12 };
    const { unlocked } = applyProgress(emptyAchievements(), { type: 'ante_reached', state });
    expect(unlocked).toContain('endless_deep');
  });

  it('unlocks high_roller at $1000 lifetime earnings', () => {
    const before = newGame('$$');
    const after = {
      ...before,
      stats: { ...before.stats, moneyEarned: before.stats.moneyEarned + 50 },
    };
    const save = emptyAchievements();
    save.stats.totalMoneyEarned = 980;
    const { unlocked, save: next } = applyProgress(save, { type: 'cashout', before, after });
    expect(next.stats.totalMoneyEarned).toBe(1030);
    expect(unlocked).toContain('high_roller');
  });

  it('unlocks lucky_break on a $20 side game win, not on a small one', () => {
    const before = { ...newGame('SIDE'), phase: 'shop' as const, shop: { items: [], rerolls: 0, anteSpecialIndex: null } };
    const played = (stake: number, payout: number) => ({
      ...before,
      shop: { ...before.shop, sidePlays: 1, sideGame: { game: 'dice' as const, stake, payout, bet: 'seven' as const, dice: [3, 4] as [number, number] } },
      stats: { ...before.stats, sideGamesPlayed: 1 },
    });
    expect(applyProgress(emptyAchievements(), { type: 'shop', before, after: played(4, 8) }).unlocked).not.toContain('lucky_break');
    expect(applyProgress(emptyAchievements(), { type: 'shop', before, after: played(5, 25) }).unlocked).toContain('lucky_break');
  });

  it('does not re-unlock an already unlocked badge', () => {
    const g = newGame('DUP');
    const first = applyProgress(emptyAchievements(), handEvent(g, g, handResult({ total: 12_000 })));
    expect(first.unlocked).toContain('ten_grand');
    const second = applyProgress(first.save, handEvent(g, g, handResult({ total: 20_000 })));
    expect(second.unlocked).toEqual([]);
  });

  it('tracks favourite hand type from cumulative plays', () => {
    const g = newGame('FAV');
    let save = emptyAchievements();
    save = applyProgress(save, handEvent(g, g, handResult({ handType: 'flush', total: 100 }))).save;
    save = applyProgress(save, handEvent(g, g, handResult({ handType: 'flush', total: 120 }))).save;
    save = applyProgress(save, handEvent(g, g, handResult({ handType: 'pair', total: 40 }))).save;
    expect(save.stats.favouriteHandType).toBe('flush');
    expect(save.stats.handsPlayed).toBe(3);
  });
});

describe('discardsUsed round tracking', () => {
  it('increments discardsUsed so clean_sweep can fail after a discard', () => {
    let s = newGame('DISC');
    s = startRound(s);
    expect(s.round!.discardsUsed).toBe(0);
    const id = s.round!.hand[0]!;
    s = discardCards(s, [id]);
    expect(s.round!.discardsUsed).toBe(1);
  });
});

describe('engine integration smoke', () => {
  it('playHand can feed a continue event without unlocking win badges', () => {
    let s = newGame('SMOKE-HAND');
    s = startRound(s);
    // Play one card as high card — unlikely to clear the blind.
    const ids = s.round!.hand.slice(0, 1);
    const report = playHand(s, ids);
    const { unlocked } = applyProgress(
      emptyAchievements(),
      handEvent(s, report.state, report.result, report.outcome),
    );
    expect(unlocked).not.toContain('first_blind');
    expect(unlocked).not.toContain('ante_champion');
  });
});
