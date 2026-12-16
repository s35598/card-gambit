import { describe, expect, it } from 'vitest';
import { parseCards } from './cards';
import { bossForAnte } from './blinds';
import { cashOut, newGame, playHand, rerollShop, sortHand, startRound } from './game';
import { HAND_INFO } from './hands';
import { Rng } from './rng';
import { scoreHand } from './scoring';
import { generateShop } from './shop';
import type { GameState, ScoreContext, WildId } from './types';
import { ART_PATHS } from '../art/art';

const ctx = (wilds: WildId[] = []): ScoreContext => ({
  handLevels: { high_card: 1, pair: 1, two_pair: 1, three_kind: 1, straight: 1, flush: 1, full_house: 1, four_kind: 1, straight_flush: 1, royal_flush: 1 },
  wilds: wilds.map((id) => ({ uid: id, id, counter: 0 })),
  wildsDisabled: false,
  money: 0,
  handsLeft: 3,
  discardsLeft: 3,
  boss: null,
});

function shopState(seed: string): GameState {
  const s = startRound(newGame(seed));
  s.round!.blind.target = 1;
  return cashOut(playHand(s, [s.round!.hand[0]]).state);
}

describe('flush nerf / other hands buff', () => {
  it('Flush is no longer stronger than Straight or Full House at base', () => {
    const base = (t: keyof typeof HAND_INFO) => HAND_INFO[t].chips * HAND_INFO[t].mult;
    expect(base('flush')).toBeLessThan(base('straight'));
    expect(base('flush')).toBeLessThan(base('three_kind'));
    expect(base('flush')).toBeLessThan(base('full_house'));
  });

  it('Rainbow Hustle pays per suit, but never on a Flush', () => {
    const r = scoreHand(ctx(['rainbow_hustle']), parseCards('KS KH KD'), [], new Rng(1));
    expect(r.mult).toBe(HAND_INFO.three_kind.mult + 12);
    const f = scoreHand(ctx(['rainbow_hustle']), parseCards('2H 6H 9H JH KH'), [], new Rng(1));
    expect(f.mult).toBe(HAND_INFO.flush.mult);
  });

  it('Kindred Ranks rewards matching ranks; Underdog multiplies small hands', () => {
    const k = scoreHand(ctx(['kindred_ranks']), parseCards('8S 8D 4C 4H'), [], new Rng(1));
    expect(k.mult).toBe(HAND_INFO.two_pair.mult + 8);
    const u = scoreHand(ctx(['underdog']), parseCards('QS QH'), [], new Rng(1));
    expect(u.mult).toBe(HAND_INFO.pair.mult * 1.75);
    const s = scoreHand(ctx(['underdog']), parseCards('5C 6D 7H 8S 9C'), [], new Rng(1));
    expect(s.mult).toBe(HAND_INFO.straight.mult);
  });
});

describe('face-down cards', () => {
  it('sorting keeps face-down cards in their slots so their suit or rank does not leak', () => {
    const seed = Array.from({ length: 400 }, (_, i) => `KP${i}`).find((s) => bossForAnte(s, 3) === 'kopek')!;
    let g = newGame(seed);
    g.ante = 3;
    g.blindIndex = 2;
    g = startRound(g);
    const hidden = new Set(g.round!.faceDownIds);
    expect(hidden.size).toBe(2);
    const slots = g.round!.hand.map((id, i) => (hidden.has(id) ? i : -1)).filter((i) => i >= 0);
    for (const by of ['suit', 'rank'] as const) {
      const sorted = sortHand(g, by).round!.hand;
      expect(slots.map((i) => sorted[i])).toEqual(slots.map((i) => g.round!.hand[i]));
      expect(new Set(sorted)).toEqual(new Set(g.round!.hand));
    }
  });

  it('Beyefendi Köpek never shows his scary laugh', () => {
    expect(ART_PATHS.bossFace('laughing', 'kopek')).toBe('art/faces/kopek-menacing');
    expect(ART_PATHS.bossFace('laughing', 'kopek', true)).toBe('art/faces/kopek-menacing-full');
    expect(ART_PATHS.bossFace('laughing', 'jojo')).toBe('art/faces/jojo-laughing');
  });
});

describe('leaner shop', () => {
  it('rerolling keeps the same booster packs (and their sold state)', () => {
    const s = shopState('REROLL-PACKS');
    s.money = 100;
    const packs = s.shop!.items.filter((it) => it.kind === 'pack');
    packs[0].sold = true;
    const after = rerollShop(s).shop!.items.filter((it) => it.kind === 'pack');
    expect(after).toEqual(packs);
  });

  it('has fewer goods: usually one Playbook/Tarot/service slot and a Tarot is not in every shop', () => {
    let goods = 0;
    let withTarot = 0;
    const N = 300;
    for (let i = 0; i < N; i++) {
      const shop = generateShop(`LEAN${i}`, 2, 1, 0, []);
      const special = shop.items[shop.anteSpecialIndex ?? -1];
      const rest = shop.items.filter((it) => it !== special && (it.kind === 'consumable' || it.kind === 'service'));
      goods += rest.length;
      if (shop.items.some((it) => it.kind === 'consumable' && it.id.startsWith('tarot:'))) withTarot += 1;
    }
    expect(goods / N).toBeLessThan(1.5);
    expect(withTarot / N).toBeLessThan(0.35);
  });
});
