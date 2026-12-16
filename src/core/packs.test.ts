import { describe, expect, it } from 'vitest';
import {
  buyItem,
  leaveShop,
  newGame,
  packPickBlockReason,
  pickFromPack,
  sellConsumable,
  sellWild,
  skipPack,
  MAX_WILDS,
} from './game';
import { generatePackOptions, PACKS } from './packs';
import { Rng } from './rng';
import type { GameState } from './types';

function shopWithPack(seed = 'PACK-FLOW'): GameState {
  const s = newGame(seed);
  s.phase = 'shop';
  s.money = 100;
  s.shop = {
    rerolls: 0,
    anteSpecialIndex: null,
    items: [
      { kind: 'pack', id: 'joker_normal', price: PACKS.joker_normal.price, sold: false },
      { kind: 'pack', id: 'playbook_mega', price: PACKS.playbook_mega.price, sold: false },
      { kind: 'pack', id: 'standard_jumbo', price: PACKS.standard_jumbo.price, sold: false },
      { kind: 'pack', id: 'enhancement_normal', price: PACKS.enhancement_normal.price, sold: false },
    ],
  };
  return s;
}

describe('pack option generation', () => {
  it('fills joker packs with unique wilds using rarity weights', () => {
    const rng = new Rng('JOKER-PACK');
    const opts = generatePackOptions(rng, PACKS.joker_jumbo, {
      ante: 4,
      ownedWilds: new Set(),
      typeCounts: {},
      nextCardId: (() => {
        let n = 0;
        return () => `c${n++}`;
      })(),
    });
    expect(opts).toHaveLength(5);
    expect(opts.every((o) => o.kind === 'wild')).toBe(true);
    const ids = opts.map((o) => (o.kind === 'wild' ? o.id : ''));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('biases playbook packs toward the most-played hand', () => {
    const typeCounts = { flush: 30, pair: 1 };
    let flushHits = 0;
    for (let seed = 0; seed < 80; seed++) {
      const opts = generatePackOptions(new Rng(seed + 1000), PACKS.playbook_normal, {
        ante: 2,
        ownedWilds: new Set(),
        typeCounts,
        nextCardId: () => 'x',
      });
      flushHits += opts.filter((o) => o.kind === 'consumable' && o.id === 'playbook:flush').length;
    }
    expect(flushHits).toBeGreaterThan(40);
  });

  it('enhancement kits always mint enhanced playing cards', () => {
    const opts = generatePackOptions(new Rng(7), PACKS.enhancement_normal, {
      ante: 1,
      ownedWilds: new Set(),
      typeCounts: {},
      nextCardId: (() => {
        let n = 0;
        return () => `e${n++}`;
      })(),
    });
    expect(opts).toHaveLength(3);
    expect(opts.every((o) => o.kind === 'playing' && !!o.card.enhancement)).toBe(true);
  });
});

describe('pack open flow', () => {
  it('opens a pack, lets the player pick, then closes', () => {
    let s = shopWithPack();
    s = buyItem(s, 0);
    expect(s.packOffer).not.toBeNull();
    expect(s.packOffer!.options.length).toBe(3);
    expect(s.packOffer!.picksLeft).toBe(1);
    expect(s.shop!.items[0].sold).toBe(true);
    expect(s.stats.packsOpened).toBe(1);

    const idx = s.packOffer!.options.findIndex((o) => o.kind === 'wild');
    expect(packPickBlockReason(s, idx)).toBeNull();
    s = pickFromPack(s, idx);
    expect(s.wilds).toHaveLength(1);
    expect(s.packOffer).toBeNull();
  });

  it('mega packs allow two picks before closing', () => {
    let s = shopWithPack();
    s = buyItem(s, 1);
    expect(s.packOffer!.picksLeft).toBe(2);
    s = pickFromPack(s, 0);
    expect(s.packOffer!.picksLeft).toBe(1);
    expect(s.consumables).toHaveLength(1);
    s = pickFromPack(s, 1);
    expect(s.packOffer).toBeNull();
    expect(s.consumables).toHaveLength(2);
  });

  it('standard packs add cards to the deck', () => {
    let s = shopWithPack();
    const before = s.deck.length;
    s = buyItem(s, 2);
    s = pickFromPack(s, 0);
    expect(s.deck.length).toBe(before + 1);
  });

  it('skip closes without taking remaining picks', () => {
    let s = shopWithPack();
    s = buyItem(s, 0);
    s = skipPack(s);
    expect(s.packOffer).toBeNull();
    expect(s.wilds).toHaveLength(0);
  });

  it('blocks leaving the shop while a pack is open', () => {
    let s = shopWithPack();
    s = buyItem(s, 0);
    expect(() => leaveShop(s)).toThrow(/pack/i);
  });

  it('blocks joker picks when the wild tray is full', () => {
    let s = shopWithPack();
    s.wilds = Array.from({ length: MAX_WILDS }, (_, i) => ({
      uid: `w${i}`,
      id: 'copper_charm' as const,
      counter: 0,
    }));
    s = buyItem(s, 0);
    const wildIdx = s.packOffer!.options.findIndex((o) => o.kind === 'wild');
    expect(packPickBlockReason(s, wildIdx)).toMatch(/Wild Cards/i);
  });

  it('selling a Wild Card while a pack is open frees the slot for a pick', () => {
    let s = shopWithPack();
    s.wilds = Array.from({ length: MAX_WILDS }, (_, i) => ({
      uid: `w${i}`,
      id: 'copper_charm' as const,
      counter: 0,
    }));
    s = buyItem(s, 0);
    const wildIdx = s.packOffer!.options.findIndex((o) => o.kind === 'wild');
    const money = s.money;
    s = sellWild(s, 'w2');
    expect(s.money).toBeGreaterThan(money);
    expect(s.packOffer).not.toBeNull();
    expect(packPickBlockReason(s, wildIdx)).toBeNull();
    s = pickFromPack(s, wildIdx);
    expect(s.wilds).toHaveLength(MAX_WILDS);
  });

  it('selling a consumable while a pack is open frees the slot for a Playbook', () => {
    let s = shopWithPack();
    s.consumables = ['playbook:pair', 'playbook:flush'];
    s = buyItem(s, 1);
    expect(packPickBlockReason(s, 0)).toMatch(/Playbooks/i);
    s = sellConsumable(s, 0);
    expect(packPickBlockReason(s, 0)).toBeNull();
    s = pickFromPack(s, 0);
    expect(s.consumables).toHaveLength(2);
  });
});
