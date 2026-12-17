import { describe, expect, it } from 'vitest';
import { parseCards, type Card } from './cards';
import { HAND_TYPES, type HandType } from './hands';
import { Rng } from './rng';
import { scoreHand } from './scoring';
import type { ScoreContext, WildId, WildInstance } from './types';
import { WILD_LIST } from './wildcards';

const levels = (overrides: Partial<Record<HandType, number>> = {}) =>
  ({ ...Object.fromEntries(HAND_TYPES.map((t) => [t, 1])), ...overrides }) as Record<HandType, number>;

const wild = (id: WildId, counter = 0, uid = id): WildInstance => ({ uid, id, counter });

function ctx(over: Partial<ScoreContext> = {}): ScoreContext {
  return {
    handLevels: levels(),
    wilds: [],
    wildsDisabled: false,
    money: 0,
    handsLeft: 4,
    discardsLeft: 3,
    boss: null,
    ...over,
  };
}

const score = (codes: string, c: ScoreContext = ctx(), heldCodes = '', seed = 1) =>
  scoreHand(c, parseCards(codes), heldCodes ? parseCards(heldCodes) : [], new Rng(seed));

describe('base scoring', () => {
  it('pair of kings: (10 + 10 + 10) x 2', () => {
    const r = score('KS KH');
    expect(r.handType).toBe('pair');
    expect(r.chips).toBe(30);
    expect(r.mult).toBe(2);
    expect(r.total).toBe(60);
  });

  it('kickers add no chips', () => {
    expect(score('KS 3D KH').total).toBe(60);
  });

  it('flush: (30 + 2 + 6 + 9 + 10 + 10) x 4', () => {
    expect(score('2H 6H 9H JH KH').total).toBe(67 * 4);
  });

  it('aces are worth 11 chips', () => {
    expect(score('AS').total).toBe((5 + 11) * 1);
  });

  it('hand levels raise base chips and mult', () => {
    const r = score('KS KH', ctx({ handLevels: levels({ pair: 3 }) }));
    expect(r.baseChips).toBe(10 + 2 * 20);
    expect(r.baseMult).toBe(2 + 2 * 1);
    expect(r.total).toBe((50 + 20) * 4);
  });

  it('royal flush outscores a straight flush', () => {
    expect(score('TD JD QD KD AD').total).toBeGreaterThan(score('9D TD JD QD KD').total);
  });
});

describe('enhancements', () => {
  const enh = (codes: string, which: number, e: Card['enhancement']) => {
    const cards = parseCards(codes);
    cards[which] = { ...cards[which], enhancement: e };
    return cards;
  };

  it('etched adds +30 chips, charged +4 mult', () => {
    expect(scoreHand(ctx(), enh('KS KH', 0, 'etched'), [], new Rng(1)).total).toBe(60 * 2);
    expect(scoreHand(ctx(), enh('KS KH', 0, 'charged'), [], new Rng(1)).total).toBe(30 * 6);
  });

  it('crystal doubles mult and may shatter', () => {
    const results = Array.from({ length: 400 }, (_, i) => scoreHand(ctx(), enh('KS KH', 0, 'crystal'), [], new Rng(i)));
    expect(results[0].total).toBe(30 * 4);
    const shatterRate = results.filter((r) => r.shattered.length > 0).length / results.length;
    expect(shatterRate).toBeGreaterThan(0.17);
    expect(shatterRate).toBeLessThan(0.33);
  });

  it('gilded earns money, iron multiplies while held', () => {
    expect(scoreHand(ctx(), enh('KS KH', 0, 'gilded'), [], new Rng(1)).moneyDelta).toBe(2);
    const held = enh('2C', 0, 'iron');
    expect(scoreHand(ctx(), parseCards('KS KH'), held, new Rng(1)).total).toBe(90);
  });
});

describe('wild cards', () => {
  it('every wild card has unique id, art slot and text', () => {
    expect(WILD_LIST.length).toBe(63);
    expect(new Set(WILD_LIST.map((w) => w.id)).size).toBe(WILD_LIST.length);
    expect(new Set(WILD_LIST.map((w) => w.art)).size).toBe(WILD_LIST.length);
    for (const w of WILD_LIST) expect(w.text.length).toBeGreaterThan(5);
    expect(WILD_LIST.filter((w) => w.rarity === 'legendary')).toHaveLength(2);
  });

  it('applies in left-to-right order: additive before multiplicative matters', () => {
    const flush = '2H 6H 9H JH KH';
    const a = score(flush, ctx({ wilds: [wild('copper_charm'), wild('riptide')] }));
    const b = score(flush, ctx({ wilds: [wild('riptide'), wild('copper_charm')] }));
    expect(a.total).toBe(67 * ((4 + 4) * 2));
    expect(b.total).toBe(67 * (4 * 2 + 4));
  });

  it('suit wild cards trigger per scored card', () => {
    expect(score('KH QH', ctx({ wilds: [wild('heartbreaker')] })).total).toBe((5 + 10) * (1 + 3));
    const r = score('KH KD', ctx({ wilds: [wild('heartbreaker')] }));
    expect(r.mult).toBe(2 + 3);
    expect(score('KS KD', ctx({ wilds: [wild('gravedigger')] })).chips).toBe(30 + 40);
    expect(score('KD KH', ctx({ wilds: [wild('prospector')] })).moneyDelta).toBe(1);
  });

  it('hand-type wild cards check contained hands', () => {
    expect(score('QS QH QD 3C 3S', ctx({ wilds: [wild('double_vision')] })).mult).toBe(5 + 8);
    expect(score('7S 7H 7D', ctx({ wilds: [wild('hat_trick')] })).mult).toBe(8);
    expect(score('5C 6D 7H 8S 9C', ctx({ wilds: [wild('knights_table')] })).chips).toBe(40 + 35 + 100);
  });

  it('scaling wild cards use their counters', () => {
    expect(score('KS KH', ctx({ wilds: [wild('snowball', 5)] })).mult).toBe(7);
    expect(score('KS KH', ctx({ wilds: [wild('deepwater_hustler', 20)] })).chips).toBe(50);
    expect(score('KS KH', ctx({ wilds: [wild('ashen_phoenix', 2)] })).mult).toBe(4);
  });

  it('minimalist, last call, high roller and throne room', () => {
    expect(score('KS KH', ctx({ wilds: [wild('minimalist')] })).mult).toBe(4);
    expect(score('KS KH 2C 3D', ctx({ wilds: [wild('minimalist')] })).mult).toBe(2);
    expect(score('KS KH', ctx({ wilds: [wild('last_call')], handsLeft: 1 })).mult).toBe(5);
    expect(score('KS KH', ctx({ wilds: [wild('high_roller')], money: 23 })).mult).toBe(6);
    expect(score('QS QH', ctx({ wilds: [wild('throne_room')] }), 'KC KD 2S').mult).toBe(2 * 1.5 * 1.5);
  });

  it('brass tempo rewards ascending order', () => {
    const w = ctx({ wilds: [wild('brass_tempo')] });
    expect(score('5C 6D 7H 8S 9C', w).mult).toBe(8);
    expect(score('9C 5C 6D 7H 8S', w).mult).toBe(4);
  });

  it('corner cutter enables four-card flushes', () => {
    expect(score('2H 6H 9H JH', ctx({ wilds: [wild('corner_cutter')] })).handType).toBe('flush');
  });

  it('crescent trickster retriggers one scored card', () => {
    const r = score('KS KH', ctx({ wilds: [wild('crescent_trickster')] }));
    expect(r.chips).toBe(40);
    expect(r.events.some((e) => e.kind === 'retrigger')).toBe(true);
  });

  it('echo chamber retriggers every scored card', () => {
    const r = score('KS KH', ctx({ wilds: [wild('echo_chamber')] }));
    expect(r.chips).toBe(50);
    expect(r.events.filter((e) => e.kind === 'retrigger')).toHaveLength(2);
  });

  it('expansion hand-type and scaling wilds apply', () => {
    expect(score('8S 8D 4C 4H', ctx({ wilds: [wild('twin_suns')] })).mult).toBe(6);
    expect(score('QS QH QD 3C 3S', ctx({ wilds: [wild('house_band')] })).mult).toBe(12.5);
    expect(score('9S 9H 9D 9C', ctx({ wilds: [wild('quad_stack')] })).mult).toBe(21);
    expect(score('KS KH', ctx({ wilds: [wild('blue_chip')] })).chips).toBe(55);
    expect(score('AS AH', ctx({ wilds: [wild('ace_high')] })).chips).toBe(10 + 22 + 100);
    expect(score('KS KH', ctx({ wilds: [wild('ante_scaler')], ante: 5 })).mult).toBe(7);
    expect(score('KS KH', ctx({ wilds: [wild('deck_diet')], deckSize: 48 })).mult).toBe(14);
    expect(score('KS KH', ctx({ wilds: [wild('felt_legend')] })).mult).toBe(4);
    expect(score('KS KH', ctx({ wilds: [wild('snowdrift', 9)] })).chips).toBe(39);
  });

  it('dice are deterministic for a given RNG state', () => {
    const c = ctx({ wilds: [wild('neon_pip_colossus')] });
    expect(score('KS KH', c, '', 42).total).toBe(score('KS KH', c, '', 42).total);
  });

  it('disabled wild cards do nothing', () => {
    expect(score('KS KH', ctx({ wilds: [wild('copper_charm')], wildsDisabled: true })).total).toBe(60);
  });
});

describe('boss rules', () => {
  it('blackout debuffs face cards (they still form the hand)', () => {
    const r = score('KS KH', ctx({ boss: 'the_blackout' }));
    expect(r.handType).toBe('pair');
    expect(r.total).toBe(10 * 2);
    expect(r.debuffedIds).toHaveLength(2);
  });

  it('lowball halves base chips and mult', () => {
    expect(score('KS KH', ctx({ boss: 'the_lowball' })).total).toBe((5 + 20) * 1);
  });

  it('taxman charges per card played', () => {
    expect(score('KS KH 2C', ctx({ boss: 'the_taxman' })).moneyDelta).toBe(-3);
  });

  it('shade debuffs one suit but not prism cards', () => {
    const cards = parseCards('KS KH');
    expect(scoreHand(ctx({ boss: 'the_shade', shadeSuit: 'S' }), cards, [], new Rng(1)).chips).toBe(20);
    cards[0] = { ...cards[0], enhancement: 'prism' };
    expect(scoreHand(ctx({ boss: 'the_shade', shadeSuit: 'S' }), cards, [], new Rng(1)).chips).toBe(30);
  });

  it('event running totals end at the final chips and mult', () => {
    const r = score('2H 6H 9H JH KH', ctx({ wilds: [wild('copper_charm'), wild('riptide')] }));
    const last = r.events[r.events.length - 1];
    expect(last.chips).toBe(r.chips);
    expect(last.mult).toBe(r.mult);
  });
});

describe('the contrarian', () => {
  it('scores a repeated hand type as zero', () => {
    const c = ctx({ boss: 'the_contrarian', playedTypes: ['pair'] });
    expect(score('KS KH', c).total).toBe(0);
    expect(score('KS', c).total).toBeGreaterThan(0);
  });
});
