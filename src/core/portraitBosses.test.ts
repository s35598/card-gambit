import { describe, expect, it } from 'vitest';
import {
  BOSSES,
  bossForAnte,
  bossRule,
  portraitMoodFor,
  prophecyForHand,
  PROPHECY_TYPES,
  REGULAR_BOSSES,
  TONI_FEE,
  COWBOY_SHOTS,
  FAVOURITE_BOSSES,
  FINAL_ANTE,
  type BossId,
} from './blinds';
import type { Card } from './cards';
import { newGame, scoreContext } from './game';
import { HAND_TYPES, type HandType } from './hands';
import { Rng } from './rng';
import { cowboyShotCards, isDebuffed, scoreHand } from './scoring';
import type { ScoreContext } from './types';

const PORTRAIT_BOSSES: BossId[] = [
  'mei',
  'audrey',
  'gattozu',
  'finn',
  'lola',
  'sal',
  'nia',
  'kenji',
  'emil',
  'slim',
  'zora',
  'lou',
  'valentino',
  'wade',
  'marcus',
  'pemberton',
  'henrik',
  'toni',
  'pornolef',
  'avdol',
  'cowboy',
];
const SPECIAL: BossId[] = ['henrik', 'toni', 'pornolef', 'avdol', 'cowboy'];

function card(
  id: string,
  rank: Card['rank'],
  suit: Card['suit'] = 'S',
): Card {
  return { id, rank, suit } as Card;
}

function ctx(boss: BossId, extra: Partial<ScoreContext> = {}): ScoreContext {
  return {
    handLevels: Object.fromEntries(
      HAND_TYPES.map((t) => [t, 1]),
    ) as ScoreContext['handLevels'],
    wilds: [],
    wildsDisabled: false,
    money: 10,
    handsLeft: 4,
    discardsLeft: 3,
    boss,
    playedTypes: [],
    ...extra,
  };
}

const pair = [card('a', 9, 'S'), card('b', 9, 'H')];

describe("Eren's portrait bosses: data", () => {
  it('every boss in the pool has a 7-mood portrait, a theme and a name', () => {
    for (const id of REGULAR_BOSSES) {
      const def = BOSSES[id];
      expect(def.hasPortrait, id).toBe(true);
      expect(def.musicTheme, id).toBeTruthy();
      expect(def.name.length, id).toBeGreaterThan(0);
    }
    for (const id of PORTRAIT_BOSSES)
      expect(BOSSES[id].sevenMoods, id).toBe(true);
  });

  it('keeps nameless and neighbourhood bosses out of the pool', () => {
    for (const id of [
      'the_miser',
      'the_static',
      'the_shade',
      'emlakci',
      'kaynana',
    ] as BossId[]) {
      expect(BOSSES[id].retired, id).toBe(true);
      expect(REGULAR_BOSSES).not.toContain(id);
    }
    const seen = new Set<BossId>();
    for (let i = 0; i < 400; i++)
      for (let a = 1; a <= 16; a++) seen.add(bossForAnte(`P${i}`, a));
    for (const id of seen) expect(BOSSES[id].retired, id).toBeFalsy();
    for (const id of PORTRAIT_BOSSES) expect(seen.has(id), id).toBe(true);
  });

  it("antes 1–8 are Eren's nine favourites, random and never repeated (Eren, 2026-12-17)", () => {
    const firsts = new Set<BossId>();
    const finals = new Set<BossId>();
    for (let i = 0; i < 300; i++) {
      const run = Array.from({ length: FINAL_ANTE }, (_, a) => bossForAnte(`FAV${i}`, a + 1));
      for (const id of run) expect(FAVOURITE_BOSSES, id).toContain(id);
      expect(new Set(run).size).toBe(FINAL_ANTE);
      firsts.add(run[0]);
      finals.add(run[FINAL_ANTE - 1]);
    }
    // Any favourite can open the run or be the final showdown, specials included.
    expect(firsts.size).toBe(FAVOURITE_BOSSES.length);
    expect(finals.size).toBe(FAVOURITE_BOSSES.length);
    for (const id of SPECIAL) expect(FAVOURITE_BOSSES).toContain(id);
  });

  it('Endless brings back everyone else, never twice in a row', () => {
    const endless = new Set<BossId>();
    for (let i = 0; i < 200; i++) {
      for (let a = FINAL_ANTE + 1; a <= 20; a++) {
        const b = bossForAnte(`END${i}`, a);
        expect(b).not.toBe(bossForAnte(`END${i}`, a - 1));
        endless.add(b);
      }
    }
    for (const id of REGULAR_BOSSES) expect(endless.has(id), id).toBe(true);
  });

  it('Victor Graves (old final boss) is retired and never rolled', () => {
    expect(BOSSES.the_house.retired).toBe(true);
    expect(REGULAR_BOSSES).not.toContain('the_house');
    expect(BOSSES.the_house.assetKey).toBe('victor');
  });

  it('borrows the old rules', () => {
    expect(bossRule('mei')).toBe('the_contrarian');
    expect(bossRule('gattozu')).toBe('okey_dayi');
    expect(bossRule('jojo')).toBe('jojo');
    expect(bossRule(null)).toBeNull();
  });

  it('older 4-mood packs fall back for the new moods', () => {
    expect(portraitMoodFor('jojo', 'shocked')).toBe('angry');
    expect(portraitMoodFor('jojo', 'smug')).toBe('menacing');
    expect(portraitMoodFor('mei', 'shocked')).toBe('shocked');
  });
});

describe("Eren's portrait bosses: rules", () => {
  it('Mei Lin zeroes a repeated hand type', () => {
    const r = scoreHand(
      ctx('mei', { playedTypes: ['pair'] }),
      pair,
      [],
      new Rng(1),
    );
    expect(r.total).toBe(0);
  });

  it('Lord Pemberton debuffs even ranks only', () => {
    const c = ctx('pemberton');
    for (const rank of [2, 4, 6, 8, 10] as const)
      expect(isDebuffed(card('x', rank), c)).toBe(true);
    for (const rank of [3, 5, 7, 9, 11, 12, 13, 14] as const)
      expect(isDebuffed(card('x', rank), c)).toBe(false);
  });

  it('Henrik Kaval fades the base Mult each hand', () => {
    const first = scoreHand(ctx('henrik'), pair, [], new Rng(1));
    const third = scoreHand(
      ctx('henrik', { playedTypes: ['pair', 'pair'] as HandType[] }),
      pair,
      [],
      new Rng(1),
    );
    expect(third.total).toBeLessThan(first.total);
    expect(third.total).toBeGreaterThan(0);
  });

  it('Toni Yarabant takes $2, and halves the Mult when you are broke', () => {
    const paid = scoreHand(ctx('toni', { money: 10 }), pair, [], new Rng(1));
    expect(paid.moneyDelta).toBe(-TONI_FEE);
    const broke = scoreHand(ctx('toni', { money: 0 }), pair, [], new Rng(1));
    expect(broke.moneyDelta).toBe(0);
    expect(broke.total).toBeLessThan(paid.total);
  });

  it('Pornolef slices exactly one played card', () => {
    const played = [
      card('a', 9),
      card('b', 9, 'H'),
      card('c', 9, 'C'),
    ];
    const r = scoreHand(ctx('pornolef'), played, [], new Rng(7));
    expect(r.events.filter((e) => e.label === 'Sliced!')).toHaveLength(1);
  });

  it('Cowboy shoots the two highest-ranked played cards', () => {
    const played = [card('a', 5), card('k', 13, 'H'), card('q', 12, 'C'), card('k2', 13, 'D'), card('b', 5, 'H')];
    const shot = cowboyShotCards(played).map((c) => c.id);
    expect(shot).toEqual(['k', 'k2']);
    const r = scoreHand(ctx('cowboy'), played, [], new Rng(1));
    const hits = r.events.filter((e) => e.label === 'Shot!');
    expect(hits.length).toBeLessThanOrEqual(COWBOY_SHOTS);
    const twoPair = [card('a', 5), card('b', 5, 'H'), card('c', 9), card('d', 9, 'H'), card('e', 2)];
    const plain = scoreHand(ctx('mei'), twoPair, [], new Rng(1));
    const shotTwoPair = scoreHand(ctx('cowboy'), twoPair, [], new Rng(1));
    expect(shotTwoPair.events.filter((e) => e.label === 'Shot!')).toHaveLength(2);
    expect(shotTwoPair.total).toBeLessThan(plain.total);
  });

  it('Muhammad Avdol zeroes the foreseen hand type only', () => {
    expect(
      scoreHand(ctx('avdol', { prophecy: 'pair' }), pair, [], new Rng(1)).total,
    ).toBe(0);
    expect(
      scoreHand(ctx('avdol', { prophecy: 'flush' }), pair, [], new Rng(1))
        .total,
    ).toBeGreaterThan(0);
  });

  it('Avdol foresees a stable, common hand type per hand', () => {
    expect(prophecyForHand('S', 5, 0)).toBe(prophecyForHand('S', 5, 0));
    for (let h = 0; h < 10; h++)
      expect(PROPHECY_TYPES).toContain(prophecyForHand('S', 5, h));
  });

  it('scoreContext passes the prophecy only on Avdol', () => {
    const s = newGame('AVD');
    const ctxNone = scoreContext(s);
    expect(ctxNone.prophecy).toBeNull();
  });
});
