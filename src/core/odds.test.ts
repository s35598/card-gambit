import { describe, expect, it } from 'vitest';
import { parseCards, standardDeck, type Card } from './cards';
import { choose } from './combinatorics';
import { HAND_TYPES, type HandType } from './hands';
import { drawOdds, hitProbability, suggestDiscards } from './odds';
import type { ScoreContext } from './types';

const T = (t: HandType) => HAND_TYPES.indexOf(t);

function pileWithout(cards: Card[]): Card[] {
  const used = new Set(cards.map((c) => c.id));
  return standardDeck().filter((c) => !used.has(c.id));
}

const ctx: ScoreContext = {
  handLevels: Object.fromEntries(HAND_TYPES.map((t) => [t, 1])) as Record<HandType, number>,
  wilds: [],
  wildsDisabled: false,
  money: 0,
  handsLeft: 4,
  discardsLeft: 3,
  boss: null,
};

describe('drawOdds', () => {
  it('one-card flush draw is exactly 9/44', () => {
    const hand = parseCards('AH KH 7H 3H 2C 5D 9S JC');
    const odds = drawOdds({ hand, discardIds: ['JC'], drawPile: pileWithout(hand), handSize: 8 });
    expect(odds.exact).toBe(true);
    expect(odds.outcomes).toBe(44);
    expect(odds.atLeast[T('flush')]).toBeCloseTo(9 / 44, 10);
  });

  it('dealing 5 from a fresh deck reproduces the textbook frequencies', () => {
    const odds = drawOdds({ hand: [], discardIds: [], drawPile: standardDeck(), handSize: 5 }, { maxExact: 3_000_000 });
    expect(odds.exact).toBe(true);
    expect(odds.outcomes).toBe(choose(52, 5));
    expect(odds.exactly[T('pair')]).toBeCloseTo(1098240 / 2598960, 10);
    expect(odds.exactly[T('flush')]).toBeCloseTo(5108 / 2598960, 10);
    expect(odds.exactly[T('full_house')]).toBeCloseTo(3744 / 2598960, 10);
    expect(odds.atLeast[0]).toBeCloseTo(1, 10);
  });

  it('Monte Carlo agrees with exact enumeration', () => {
    const hand = parseCards('AH KH 7H 3H 2C 5D 9S JC');
    const input = { hand, discardIds: ['2C', '5D', '9S'], drawPile: pileWithout(hand), handSize: 8 };
    const exact = drawOdds(input);
    const mc = drawOdds(input, { maxExact: 0, samples: 80_000, seed: 7 });
    expect(exact.exact).toBe(true);
    expect(mc.exact).toBe(false);
    for (let t = 0; t < HAND_TYPES.length; t++) expect(Math.abs(exact.atLeast[t] - mc.atLeast[t])).toBeLessThan(0.01);
  });

  it('keeping a pair guarantees at least a pair', () => {
    const hand = parseCards('QS QD 2C 5D 9S JC 3H 8D');
    const odds = drawOdds({ hand, discardIds: ['2C', '5D', '9S', 'JC', '3H'], drawPile: pileWithout(hand), handSize: 8 });
    expect(odds.atLeast[T('pair')]).toBeCloseTo(1, 10);
    expect(odds.atLeast[T('three_kind')]).toBeGreaterThan(0.2);
  });

  it('draws are limited by the remaining pile and hand size', () => {
    const hand = parseCards('AH KH 7H 3H 2C 5D 9S JC');
    const odds = drawOdds({ hand, discardIds: ['2C', '5D'], drawPile: parseCards('4H'), handSize: 8 });
    expect(odds.draws).toBe(1);
    expect(odds.atLeast[T('flush')]).toBe(1);
  });
});

describe('outs math', () => {
  it('rule of 4 vs exact flush draw', () => {
    expect(hitProbability(9, 47, 2)).toBeCloseTo(1 - (38 / 47) * (37 / 46), 10);
    expect(hitProbability(9, 46, 1)).toBeCloseTo(9 / 46, 10);
    expect(hitProbability(0, 46, 1)).toBe(0);
  });
});

describe('suggestDiscards', () => {
  it('chases the four-card flush by discarding off-suit cards (with a Flush joker)', () => {
    const hand = parseCards('AH KH 7H 3H 2C 5D 9S JC');
    const flushCtx: ScoreContext = { ...ctx, wilds: [{ uid: 'w1', id: 'riptide', counter: 0 }] };
    const advice = suggestDiscards({ hand, drawPile: pileWithout(hand), handSize: 8, ctx: flushCtx, needed: 300 }, { samples: 150 });
    expect(advice.best).not.toBeNull();
    const hearts = new Set(['AH', 'KH', '7H', '3H']);
    expect(advice.best!.discardIds.some((id) => hearts.has(id))).toBe(false);
    expect(advice.best!.ev).toBeGreaterThan(advice.playNow.score);
    expect(advice.evaluated).toBe(218);
  });

  it('play-now value is the best hand in the current cards', () => {
    const hand = parseCards('QS QD QC 5D 5S 2C 3H 8D');
    const advice = suggestDiscards({ hand, drawPile: pileWithout(hand), handSize: 8, ctx, needed: 100 }, { samples: 20 });
    expect(advice.playNow.type).toBe('full_house');
    expect(advice.playNowBeats).toBe(true);
  });
});
