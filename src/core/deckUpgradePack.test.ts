import { describe, expect, it } from 'vitest';
import { buyItem, newGame, pickFromPack } from './game';
import { packFamilyWeights, PACKS, rollPackId } from './packs';
import { PLAYBOOK_BASE_WEIGHTS } from './shopOdds';
import { Rng } from './rng';
import type { GameState, PackFamily } from './types';

function shopWithUpgrade(seed = 'UPGRADE'): GameState {
  const s = newGame(seed);
  s.phase = 'shop';
  s.money = 100;
  s.shop = {
    rerolls: 0,
    anteSpecialIndex: null,
    items: [{ kind: 'pack', id: 'upgrade_jumbo', price: PACKS.upgrade_jumbo.price, sold: false }],
  };
  return s;
}

describe('Deck Upgrade Pack', () => {
  it('offers distinct cards from your own deck, each with an upgrade', () => {
    const s = buyItem(shopWithUpgrade(), 0);
    const opts = s.packOffer!.options;
    expect(opts).toHaveLength(5);
    const deckIds = new Set(s.deck.map((c) => c.id));
    const ids = opts.map((o) => (o.kind === 'upgrade' ? o.card.id : ''));
    expect(new Set(ids).size).toBe(5);
    for (const o of opts) {
      expect(o.kind).toBe('upgrade');
      if (o.kind !== 'upgrade') continue;
      expect(deckIds.has(o.card.id)).toBe(true);
      expect(!!o.enhancement || !!o.seal).toBe(true);
    }
  });

  it('upgrades the deck card in place instead of adding a card', () => {
    const s = buyItem(shopWithUpgrade(), 0);
    const opt = s.packOffer!.options[0];
    if (opt.kind !== 'upgrade') throw new Error('expected an upgrade');
    const after = pickFromPack(s, 0);
    expect(after.deck).toHaveLength(s.deck.length);
    const card = after.deck.find((c) => c.id === opt.card.id)!;
    if (opt.enhancement) expect(card.enhancement).toBe(opt.enhancement);
    if (opt.seal) expect(card.seal).toBe(opt.seal);
  });

  it('is the most common pack family; Joker packs are no longer the default', () => {
    for (const ante of [1, 2, 4, 7]) {
      const w = packFamilyWeights(ante);
      const top = (Object.keys(w) as PackFamily[]).sort((a, b) => w[b] - w[a])[0];
      expect(top).toBe('upgrade');
      expect(w.upgrade).toBeGreaterThan(w.joker);
    }
    const rng = new Rng('FAMILY-ROLLS');
    let upgrade = 0;
    let joker = 0;
    for (let i = 0; i < 3000; i++) {
      const id = rollPackId(rng, 3);
      if (id.startsWith('upgrade_')) upgrade += 1;
      if (id.startsWith('joker_')) joker += 1;
    }
    expect(upgrade).toBeGreaterThan(joker);
  });
});

describe('Playbook odds', () => {
  it('gives every buildable hand, Flush included, the same base odds', () => {
    const regular = ['high_card', 'pair', 'two_pair', 'three_kind', 'straight', 'flush', 'full_house', 'four_kind'] as const;
    for (const t of regular) expect(PLAYBOOK_BASE_WEIGHTS[t]).toBe(PLAYBOOK_BASE_WEIGHTS.flush);
  });
});
