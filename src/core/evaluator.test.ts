import { describe, expect, it } from 'vitest';
import { cardIndex, parseCards, type Card } from './cards';
import { forEachCombination } from './combinatorics';
import { evaluateHand, fastCategory, fastCategoryOfCards, pokerCategory, pokerValue } from './evaluator';
import { HAND_TYPES, type HandType } from './hands';

const typeOf = (codes: string, shortHands = false) => evaluateHand(parseCards(codes), { shortHands }).type;
const scoringCodes = (codes: string) =>
  evaluateHand(parseCards(codes))
    .scoring.map((c) => c.id)
    .join(' ');

describe('evaluateHand', () => {
  const cases: [string, HandType][] = [
    ['AS', 'high_card'],
    ['AS 9D 7C 4H 2S', 'high_card'],
    ['KS KH', 'pair'],
    ['KS KH 3D', 'pair'],
    ['8S 8D 4C 4H', 'two_pair'],
    ['8S 8D 4C 4H AS', 'two_pair'],
    ['7S 7H 7D', 'three_kind'],
    ['7S 7H 7D 2C KS', 'three_kind'],
    ['5C 6D 7H 8S 9C', 'straight'],
    ['AC 2D 3H 4S 5C', 'straight'],
    ['TC JD QH KS AC', 'straight'],
    ['2H 6H 9H JH KH', 'flush'],
    ['QS QH QD 3C 3S', 'full_house'],
    ['9S 9H 9D 9C', 'four_kind'],
    ['9S 9H 9D 9C 2D', 'four_kind'],
    ['6S 7S 8S 9S TS', 'straight_flush'],
    ['AS 2S 3S 4S 5S', 'straight_flush'],
    ['TD JD QD KD AD', 'royal_flush'],
  ];
  for (const [codes, type] of cases) {
    it(`${codes} -> ${type}`, () => expect(typeOf(codes)).toBe(type));
  }

  it('does not wrap straights around the ace', () => {
    expect(typeOf('QC KD AH 2S 3C')).toBe('high_card');
  });

  it('needs five cards for a straight or flush by default', () => {
    expect(typeOf('5C 6D 7H 8S')).toBe('high_card');
    expect(typeOf('2H 6H 9H JH')).toBe('high_card');
  });

  it('allows four-card straights and flushes with shortHands', () => {
    expect(typeOf('5C 6D 7H 8S', true)).toBe('straight');
    expect(typeOf('2H 6H 9H JH', true)).toBe('flush');
    expect(typeOf('5H 6H 7H 8H', true)).toBe('straight_flush');
    expect(typeOf('5H 6H 7H 8H KS', true)).toBe('straight_flush');
  });

  it('only scores the cards that form the hand (no kickers)', () => {
    expect(scoringCodes('KS 3D KH')).toBe('KS KH');
    expect(scoringCodes('8S 8D AH 4C 4H')).toBe('8S 8D 4C 4H');
    expect(scoringCodes('2C 9D AS 4H 7S')).toBe('AS');
    expect(scoringCodes('9S 2D 9H 9D 9C')).toBe('9S 9H 9D 9C');
  });

  it('scores every card of five-card hands', () => {
    expect(scoringCodes('QS QH QD 3C 3S')).toBe('QS QH QD 3C 3S');
    expect(scoringCodes('5C 6D 7H 8S 9C')).toBe('5C 6D 7H 8S 9C');
  });

  it('treats Prism cards as every suit', () => {
    const cards: Card[] = parseCards('2H 6H 9H JH KS');
    cards[4] = { ...cards[4], enhancement: 'prism' };
    expect(evaluateHand(cards).type).toBe('flush');
    expect(fastCategoryOfCards(cards)).toBe('flush');
  });

  it('finds the best five-card hand inside larger sets', () => {
    expect(typeOf('2H 6H 9H JH KH AS AD 3C')).toBe('flush');
    expect(typeOf('7S 7H 7D 2C 2S 9H 9D KC')).toBe('full_house');
    expect(evaluateHand(parseCards('2H 6H 9H JH KH QH AS AD')).scoring).toHaveLength(5);
  });
});

describe('fastCategory agrees with evaluateHand', () => {
  it('on a sample of random 8-card hands', () => {
    let seed = 12345;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    const deck = parseCards(
      'AS KS QS JS TS 9S 8S 7S 6S 5S 4S 3S 2S AH KH QH JH TH 9H 8H 7H 6H 5H 4H 3H 2H AD KD QD JD TD 9D 8D 7D 6D 5D 4D 3D 2D AC KC QC JC TC 9C 8C 7C 6C 5C 4C 3C 2C',
    );
    for (let t = 0; t < 3000; t++) {
      const pool = [...deck];
      const hand: Card[] = [];
      const n = 1 + Math.floor(rand() * 8);
      for (let i = 0; i < n; i++) hand.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
      for (const short of [false, true]) {
        expect(fastCategoryOfCards(hand, short)).toBe(evaluateHand(hand, { shortHands: short }).type);
      }
    }
  });
});

describe('exhaustive 5-card frequencies (2,598,960 hands)', () => {
  const expected: Record<HandType, number> = {
    high_card: 1302540,
    pair: 1098240,
    two_pair: 123552,
    three_kind: 54912,
    straight: 10200,
    flush: 5108,
    full_house: 3744,
    four_kind: 624,
    straight_flush: 36,
    royal_flush: 4,
  };

  it('fastCategory matches the textbook counts', () => {
    const tally = new Array(10).fill(0);
    const ranks = new Int32Array(5);
    const suits = new Int32Array(5);
    forEachCombination(52, 5, (idx) => {
      for (let i = 0; i < 5; i++) {
        ranks[i] = (idx[i] >> 2) + 2;
        suits[i] = idx[i] & 3;
      }
      tally[fastCategory(ranks, suits, 5)]++;
    });
    HAND_TYPES.forEach((type, i) => expect(tally[i], type).toBe(expected[type]));
  });

  it('pokerValue categories match the textbook counts', () => {
    const tally: Record<string, number> = {};
    forEachCombination(52, 5, (idx) => {
      const cat = pokerCategory(pokerValue(idx, 5));
      tally[cat] = (tally[cat] ?? 0) + 1;
    });
    for (const type of HAND_TYPES) expect(tally[type] ?? 0, type).toBe(expected[type]);
  });
});

describe('pokerValue ordering', () => {
  const v = (codes: string) => pokerValue(parseCards(codes).map(cardIndex));
  it('ranks categories and kickers correctly', () => {
    expect(v('AS AD KC 7H 2S')).toBeGreaterThan(v('AS AD QC JH 9S'));
    expect(v('2S 2D 3C 3H 4S')).toBeGreaterThan(v('AS AD KC QH JS'));
    expect(v('AS 2D 3C 4H 5S')).toBeLessThan(v('2S 3D 4C 5H 6S'));
    expect(v('KS KD KC 2H 2S')).toBeGreaterThan(v('QS QD QC AH AS'));
    expect(v('9S 9D 9C 9H 2S')).toBeGreaterThan(v('KS KD KC 2H 2S'));
    expect(v('AS KD QC JH 9S 3C 2D')).toBe(v('AS KD QC JH 9H 4C 2D'));
    expect(v('8H 9H TH JH QH 2C 3D')).toBeGreaterThan(v('AS AD AC AH KS 2C 3D'));
  });
  it('uses the best 5 of 7 cards', () => {
    expect(pokerCategory(v('AH KH 2H 7H 9H AS AD'))).toBe('flush');
    expect(pokerCategory(v('TS JS QS KS AS 2D 3C'))).toBe('royal_flush');
    expect(pokerCategory(v('KS KD KC QH QS QD 2C'))).toBe('full_house');
  });
});
