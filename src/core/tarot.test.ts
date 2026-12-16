import { describe, expect, it } from 'vitest';
import { applyConsumable, cardMap, GameError, newGame, sellConsumable, startRound, tarotBlockReason } from './game';
import { PACKS, generatePackOptions } from './packs';
import { Rng } from './rng';
import { consumableName, consumableText, generateShop, isPlaybook, MAX_SHOP_TAROTS, MIN_DECK_SIZE } from './shop';
import { isTarot, TAROT_LIST, tarotConsumable, tarotOf, type TarotId } from './tarot';
import type { GameState } from './types';

function roundWith(tarot: TarotId, seed = 'TAROT-1'): GameState {
  const state = startRound(newGame(seed));
  state.consumables = [tarotConsumable(tarot)];
  return state;
}

function cards(state: GameState, ids: string[]) {
  const map = cardMap(state);
  return ids.map((id) => map.get(id)!);
}

describe('tarot definitions', () => {
  it('has ten tarots with names, rules and sane selection limits', () => {
    expect(TAROT_LIST).toHaveLength(10);
    for (const t of TAROT_LIST) {
      expect(t.text.length).toBeGreaterThan(10);
      expect(t.minCards).toBeLessThanOrEqual(t.maxCards);
      expect(t.maxCards).toBeLessThanOrEqual(3);
      const id = tarotConsumable(t.id);
      expect(isTarot(id)).toBe(true);
      expect(isPlaybook(id)).toBe(false);
      expect(consumableName(id)).toBe(t.name);
      expect(consumableText(id)).toBe(t.text);
    }
    expect(tarotOf('playbook:pair')).toBeNull();
  });
});

describe('using tarots', () => {
  it('The Smith turns the selected hand cards Iron for good', () => {
    const state = roundWith('the_smith');
    const picked = state.round!.hand.slice(0, 2);
    const { state: next, tarot } = applyConsumable(state, 0, picked);
    expect(tarot?.id).toBe('the_smith');
    expect(next.consumables).toHaveLength(0);
    expect(cards(next, picked).every((c) => c.enhancement === 'iron')).toBe(true);
    expect(next.stats.tarotsUsed).toBe(1);
    // The original state is untouched.
    expect(cards(state, picked).some((c) => c.enhancement === 'iron')).toBe(false);
  });

  it('blocks use outside a blind, with the wrong selection, or on face-down cards', () => {
    const shop = newGame('TAROT-2');
    shop.consumables = [tarotConsumable('the_smith')];
    expect(tarotBlockReason(shop, 0, [])).toMatch(/during a blind/);
    expect(() => applyConsumable(shop, 0, [])).toThrow(GameError);

    const state = roundWith('the_smith');
    const hand = state.round!.hand;
    expect(tarotBlockReason(state, 0, [])).toMatch(/Select up to 2/);
    expect(tarotBlockReason(state, 0, hand.slice(0, 3))).toMatch(/Select up to 2/);
    expect(tarotBlockReason(state, 0, ['nope'])).toMatch(/not in your hand/);
    state.round!.faceDownIds = [hand[0]];
    expect(tarotBlockReason(state, 0, [hand[0]])).toMatch(/Face-down/);
    expect(tarotBlockReason(state, 0, [hand[1]])).toBeNull();
  });

  it('The Painter paints the others in the suit of the leftmost card', () => {
    const state = roundWith('the_painter');
    const hand = state.round!.hand;
    const picked = [hand[3], hand[1], hand[5]];
    const leftSuit = cards(state, [hand[1]])[0].suit;
    expect(tarotBlockReason(state, 0, [hand[1]])).toMatch(/Select 2 to 3/);
    const { state: next } = applyConsumable(state, 0, picked);
    expect(cards(next, picked).every((c) => c.suit === leftSuit)).toBe(true);
  });

  it('The Ladder raises ranks and wraps an Ace to 2', () => {
    const state = roundWith('the_ladder');
    const [a, b] = state.round!.hand;
    const map = cardMap(state);
    map.get(a)!.rank = 14;
    map.get(b)!.rank = 13;
    const { state: next } = applyConsumable(state, 0, [a, b]);
    expect(cards(next, [a, b]).map((c) => c.rank)).toEqual([2, 14]);
  });

  it('The Mirror copies the right card onto the left one', () => {
    const state = roundWith('the_mirror');
    const [left, right] = state.round!.hand;
    cardMap(state).get(right)!.enhancement = 'gilded';
    expect(tarotBlockReason(state, 0, [left])).toMatch(/exactly 2/);
    const { state: next } = applyConsumable(state, 0, [right, left]);
    const [l, r] = cards(next, [left, right]);
    expect([l.rank, l.suit, l.enhancement]).toEqual([r.rank, r.suit, 'gilded']);
    expect(l.id).not.toBe(r.id);
  });

  it('The Pyre destroys cards without refilling the hand, and respects the deck minimum', () => {
    const state = roundWith('the_pyre');
    const picked = state.round!.hand.slice(0, 2);
    const report = applyConsumable(state, 0, picked);
    expect(report.destroyed).toEqual(picked);
    expect(report.state.deck).toHaveLength(state.deck.length - 2);
    expect(report.state.round!.hand).toHaveLength(state.round!.hand.length - 2);
    expect(report.state.round!.drawPile).toHaveLength(state.round!.drawPile.length);

    const thin = roundWith('the_pyre');
    const keep = new Set([...thin.round!.hand, ...thin.round!.drawPile.slice(0, MIN_DECK_SIZE - thin.round!.hand.length + 1)]);
    thin.deck = thin.deck.filter((c) => keep.has(c.id));
    expect(thin.deck).toHaveLength(MIN_DECK_SIZE + 1);
    expect(tarotBlockReason(thin, 0, thin.round!.hand.slice(0, 2))).toMatch(/below/);
    expect(tarotBlockReason(thin, 0, thin.round!.hand.slice(0, 1))).toBeNull();
  });

  it('The Purse doubles money up to +$8 and works in the shop', () => {
    const shop = newGame('TAROT-3');
    shop.phase = 'shop';
    shop.consumables = [tarotConsumable('the_purse')];
    shop.money = 5;
    expect(applyConsumable(shop, 0).state.money).toBe(10);
    shop.money = 30;
    expect(applyConsumable(shop, 0).state.money).toBe(38);
  });

  it('The Well adds a discard for this blind only', () => {
    const state = roundWith('the_well');
    const before = state.round!.discardsLeft;
    expect(applyConsumable(state, 0).state.round!.discardsLeft).toBe(before + 1);
  });

  it('sells for $1 like a Playbook', () => {
    const state = roundWith('the_well');
    expect(sellConsumable(state, 0).money).toBe(state.money + 1);
  });

  it('Playbooks still level up a hand', () => {
    const state = newGame('TAROT-4');
    state.consumables = ['playbook:flush'];
    const report = applyConsumable(state, 0);
    expect(report.type).toBe('flush');
    expect(report.tarot).toBeNull();
    expect(report.state.handLevels.flush).toBe(2);
  });
});

describe('tarots in shops and packs', () => {
  it('shows up in some shops, never more than one per shop', () => {
    let withTarot = 0;
    let total = 0;
    for (let s = 0; s < 40; s++) {
      for (let ante = 1; ante <= 8; ante++) {
        const shop = generateShop(`TAROT-SHOP-${s}`, ante, 1, 0, []);
        const n = shop.items.filter((i) => i.kind === 'consumable' && isTarot(i.id)).length;
        expect(n).toBeLessThanOrEqual(MAX_SHOP_TAROTS);
        if (n) withTarot += 1;
        total += 1;
      }
    }
    expect(withTarot).toBeGreaterThan(total * 0.2);
    expect(withTarot).toBeLessThan(total * 0.7);
  });

  it('Arcana Packs offer distinct tarots', () => {
    const opts = generatePackOptions(new Rng('ARCANA'), PACKS.arcana_jumbo, {
      ante: 2,
      ownedWilds: new Set(),
      typeCounts: {},
      nextCardId: () => 'x',
    });
    expect(opts).toHaveLength(5);
    const ids = opts.map((o) => (o.kind === 'consumable' ? o.id : ''));
    expect(ids.every((id) => id.startsWith('tarot:'))).toBe(true);
    expect(new Set(ids).size).toBe(5);
  });
});
