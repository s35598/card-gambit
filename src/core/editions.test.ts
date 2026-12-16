import { describe, expect, it } from 'vitest';
import { parseCards, type Card } from './cards';
import { EDITION_INFO, instSellValue, rollEdition, wildSlotsUsed } from './editions';
import { buyBlockReason, buyItem, cashOut, serviceOffer, MAX_CONSUMABLES, MAX_WILDS, newGame, playHand, sellWild, startRound } from './game';
import { HAND_TYPES, type HandType } from './hands';
import { Rng } from './rng';
import { scoreHand } from './scoring';
import { generateShop, SEAL_SERVICE_CHANCE, SERVICES } from './shop';
import type { GameState, ScoreContext, WildEdition, WildInstance } from './types';
import { wildSellValue } from './wildcards';

const levels = () => Object.fromEntries(HAND_TYPES.map((t) => [t, 1])) as Record<HandType, number>;

function ctx(wilds: WildInstance[] = []): ScoreContext {
  return { handLevels: levels(), wilds, wildsDisabled: false, money: 0, handsLeft: 4, discardsLeft: 3, boss: null };
}

/** deep_pockets is a passive Wild Card (hand size only), so edition effects are isolated. */
const passive = (edition?: WildEdition, uid = 'p'): WildInstance => ({ uid, id: 'deep_pockets', counter: 0, edition });

const score = (played: Card[], wilds: WildInstance[] = [], held: Card[] = []) => scoreHand(ctx(wilds), played, held, new Rng(1));

describe('joker editions in scoring', () => {
  const pair = parseCards('KS KH'); // (10 + 10 + 10) × 2 = 60

  it('plain Wild Card adds nothing', () => {
    expect(score(pair, [passive()]).total).toBe(60);
  });

  it('Foil adds +50 chips', () => {
    const r = score(pair, [passive('foil')]);
    expect(r.chips).toBe(80);
    expect(r.total).toBe(160);
  });

  it('Holographic adds +10 mult', () => {
    const r = score(pair, [passive('holo')]);
    expect(r.mult).toBe(12);
    expect(r.total).toBe(360);
  });

  it('Polychrome multiplies mult by 1.5 after the card effect', () => {
    const r = score(pair, [passive('polychrome')]);
    expect(r.mult).toBe(3);
    expect(r.total).toBe(90);
    // Glass Cannon ×3 then Polychrome ×1.5: 2 × 3 × 1.5 = 9
    const g = scoreHand(ctx([{ uid: 'g', id: 'glass_cannon', counter: 0, edition: 'polychrome' }]), pair, [], new Rng(1));
    expect(g.mult).toBe(9);
  });

  it('Negative has no scoring effect', () => {
    expect(score(pair, [passive('negative')]).total).toBe(60);
  });

  it('a shelved (The Static) Wild Card loses its edition too', () => {
    const c = { ...ctx([passive('foil', 'x')]), disabledWildUid: 'x' };
    expect(scoreHand(c, pair, [], new Rng(1)).total).toBe(60);
  });
});

describe('card seals in scoring', () => {
  it('Red Seal retriggers a scored card', () => {
    const [k1, k2] = parseCards('KS KH');
    const r = score([{ ...k1, seal: 'red' }, k2]);
    expect(r.chips).toBe(40);
    expect(r.events.some((e) => e.kind === 'retrigger' && e.label === 'Red Seal!')).toBe(true);
  });

  it('Red Seal retriggers enhancements and Gold Seal money', () => {
    const [k1, k2] = parseCards('KS KH');
    const r = score([{ ...k1, seal: 'red', enhancement: 'charged' }, k2]);
    expect(r.mult).toBe(2 + 8);
    const g = score([{ ...k1, seal: 'gold' }, k2]);
    expect(g.moneyDelta).toBe(3);
  });

  it('Red Seal on a held Iron card triggers twice', () => {
    const pair = parseCards('KS KH');
    const [iron] = parseCards('2C');
    const r = score(pair, [], [{ ...iron, enhancement: 'iron', seal: 'red' }]);
    expect(r.mult).toBeCloseTo(2 * 1.5 * 1.5);
  });

  it('Gold Seal on a kicker or debuffed card pays nothing', () => {
    const [k1, k2, x] = parseCards('KS KH 3D');
    expect(score([k1, k2, { ...x, seal: 'gold' }]).moneyDelta).toBe(0);
  });
});

describe('edition rolls stay rare', () => {
  it('about 1 in 20 Wild Cards gets an edition, Negative rarest', () => {
    const rng = new Rng(42);
    const counts: Record<string, number> = { none: 0, foil: 0, holo: 0, polychrome: 0, negative: 0 };
    const n = 20000;
    for (let i = 0; i < n; i++) counts[rollEdition(rng) ?? 'none'] += 1;
    const total = Object.values(EDITION_INFO).reduce((a, e) => a + e.chance, 0);
    expect(total).toBeLessThan(0.06);
    expect(counts.none / n).toBeGreaterThan(0.93);
    expect(counts.foil).toBeGreaterThan(counts.holo);
    expect(counts.holo).toBeGreaterThan(counts.polychrome);
    expect(counts.negative).toBeLessThan(counts.holo);
  });

  it('shop editions are deterministic and priced in', () => {
    let found = 0;
    for (let s = 0; s < 400; s++) {
      const a = generateShop(`ED-${s}`, 2, 0, 0, []);
      const b = generateShop(`ED-${s}`, 2, 0, 0, []);
      expect(a).toEqual(b);
      for (const it of a.items) {
        if (it.kind === 'wild' && it.edition) {
          found += 1;
          expect(it.price).toBeGreaterThan(0);
        }
      }
    }
    expect(found).toBeGreaterThan(0);
    expect(found).toBeLessThan(80); // ~800 wild offers × ~5%
  });

  it('seal services appear in some shops but not most', () => {
    let shops = 0;
    for (let s = 0; s < 400; s++) {
      const shop = generateShop(`SEAL-${s}`, 1, 0, 0, []);
      if (shop.items.some((it) => it.kind === 'service' && SERVICES[it.id].seal)) shops += 1;
    }
    expect(SEAL_SERVICE_CHANCE).toBeLessThanOrEqual(0.2);
    expect(shops).toBeGreaterThan(10);
    expect(shops).toBeLessThan(200);
  });
});

function shopState(items: NonNullable<GameState['shop']>['items'], over: Partial<GameState> = {}): GameState {
  const s = newGame('EDITIONS');
  return { ...s, phase: 'shop', money: 100, shop: { items, rerolls: 0, anteSpecialIndex: null }, ...over };
}

describe('Negative edition and tray slots', () => {
  const full: WildInstance[] = Array.from({ length: MAX_WILDS }, (_, i) => ({ uid: `w${i}`, id: 'deep_pockets', counter: 0 }));

  it('Negative Wild Cards take no slot', () => {
    expect(wildSlotsUsed([...full, { ...full[0], uid: 'n', edition: 'negative' }])).toBe(MAX_WILDS);
  });

  it('a Negative Wild Card can be bought with a full tray, a plain one cannot', () => {
    const state = shopState(
      [
        { kind: 'wild', id: 'glass_cannon', price: 8, sold: false },
        { kind: 'wild', id: 'tip_jar', price: 9, sold: false, edition: 'negative' },
      ],
      { wilds: full },
    );
    expect(buyBlockReason(state, 0)).toMatch(/hold/);
    expect(buyBlockReason(state, 1)).toBeNull();
    const after = buyItem(state, 1);
    expect(after.wilds).toHaveLength(MAX_WILDS + 1);
    expect(after.wilds[MAX_WILDS].edition).toBe('negative');
  });

  it('editions raise the sell value', () => {
    const base = wildSellValue('glass_cannon');
    expect(instSellValue({ id: 'glass_cannon' })).toBe(base);
    expect(instSellValue({ id: 'glass_cannon', edition: 'polychrome' })).toBeGreaterThan(base);
    const state = shopState([], { wilds: [{ uid: 'a', id: 'glass_cannon', counter: 0, edition: 'foil' }], money: 0 });
    expect(sellWild(state, 'a').money).toBe(instSellValue({ id: 'glass_cannon', edition: 'foil' }));
  });
});

describe('seal services and Blue Seal', () => {
  it('a seal service stamps one card and replaces its old seal', () => {
    const state = shopState([{ kind: 'service', id: 'seal:red', price: 6, sold: false }]);
    const offer = serviceOffer(state, 0);
    expect(offer).toHaveLength(5);
    const id = offer[0];
    const after = buyItem({ ...state, deck: state.deck.map((c) => (c.id === id ? { ...c, seal: 'gold' as const } : c)) }, 0, [id]);
    expect(after.deck.find((c) => c.id === id)!.seal).toBe('red');
    expect(after.money).toBe(94);
    expect(() => buyItem(state, 0, [offer[0], offer[1]])).toThrow();
    // Only the offered cards can be picked.
    const other = state.deck.find((c) => !offer.includes(c.id))!.id;
    expect(() => buyItem(state, 0, [other])).toThrow();
  });

  function blueRun(handIds: (s: GameState) => { held: string; play: string[] }) {
    let s = startRound(newGame('BLUE-SEAL'));
    const { held, play } = handIds(s);
    s = { ...s, deck: s.deck.map((c) => (c.id === held ? { ...c, seal: 'blue' as const } : c)) };
    s = { ...s, round: { ...s.round!, blind: { ...s.round!.blind, target: 1 } } };
    return playHand(s, play).state;
  }

  it('Blue Seal held at round end gives the last hand’s Playbook', () => {
    const after = blueRun((s) => ({ held: s.round!.hand[0], play: [s.round!.hand[1]] }));
    expect(after.phase).toBe('cashout');
    expect(after.consumables).toEqual(['playbook:high_card']);
    expect(after.sealNote).toMatch(/Blue Seal/);
    expect(cashOut(after).sealNote).toBeNull();
  });

  it('a played Blue Seal card gives nothing', () => {
    const after = blueRun((s) => ({ held: s.round!.hand[1], play: [s.round!.hand[1]] }));
    expect(after.consumables).toEqual([]);
  });

  it('Blue Seal respects the Playbook limit', () => {
    let s = startRound(newGame('BLUE-SEAL'));
    const hand = s.round!.hand;
    s = {
      ...s,
      consumables: Array.from({ length: MAX_CONSUMABLES }, () => 'playbook:pair' as const),
      deck: s.deck.map((c) => (c.id === hand[0] ? { ...c, seal: 'blue' as const } : c)),
      round: { ...s.round!, blind: { ...s.round!.blind, target: 1 } },
    };
    expect(playHand(s, [hand[1]]).state.consumables).toHaveLength(MAX_CONSUMABLES);
  });
});
