import { describe, expect, it } from 'vitest';
import { PACK_FAMILY_WEIGHTS, PACK_SIZE_WEIGHTS, PACKS, rollPackId } from './packs';
import { Rng } from './rng';
import {
  generateAnteSpecial,
  generateShop,
  isPlaybook,
  MAX_SHOP_PLAYBOOKS,
  playbookPrice,
  playbookWeights,
  rarityWeights,
  mostPlayedHand,
} from './shop';
import type { HandType } from './hands';

describe('rarity weights', () => {
  it('includes legendary and shifts toward rares as ante rises', () => {
    const early = rarityWeights(1);
    const late = rarityWeights(8);
    expect(early.legendary).toBeGreaterThan(0);
    expect(late.rare).toBeGreaterThan(early.rare);
    expect(late.legendary).toBeGreaterThanOrEqual(early.legendary);
  });

  it('samples all four rarities over many rolls', () => {
    const rng = new Rng('RARITY');
    const weights = rarityWeights(5);
    const rarities = Object.keys(weights) as (keyof typeof weights)[];
    const counts = Object.fromEntries(rarities.map((r) => [r, 0])) as Record<string, number>;
    for (let i = 0; i < 2000; i++) counts[rng.weighted(rarities, rarities.map((r) => weights[r]))] += 1;
    expect(counts.common).toBeGreaterThan(counts.uncommon);
    expect(counts.uncommon).toBeGreaterThan(counts.rare);
    expect(counts.legendary).toBeGreaterThan(0);
  });
});

describe('playbook weighting by most-played hand', () => {
  it('boosts the favourite hand above its base weight', () => {
    const counts: Partial<Record<HandType, number>> = { flush: 12, pair: 2, high_card: 1 };
    const plain = playbookWeights({});
    const biased = playbookWeights(counts);
    expect(biased.flush).toBeGreaterThan(plain.flush);
    expect(biased.flush).toBeGreaterThan(biased.pair);
    expect(mostPlayedHand(counts)).toBe('flush');
  });

  it('makes the favourite hand appear more often in weighted rolls', () => {
    const counts: Partial<Record<HandType, number>> = { straight: 20, pair: 1 };
    const weights = playbookWeights(counts);
    const types = Object.keys(weights) as HandType[];
    const rng = new Rng('FAVE');
    let straight = 0;
    let pair = 0;
    for (let i = 0; i < 3000; i++) {
      const t = rng.weighted(
        types,
        types.map((x) => weights[x]),
      );
      if (t === 'straight') straight += 1;
      if (t === 'pair') pair += 1;
    }
    expect(straight).toBeGreaterThan(pair);
  });
});

describe('booster pack odds', () => {
  it('defines five families and three sizes with sensible prices', () => {
    expect(Object.keys(PACKS)).toHaveLength(15);
    expect(PACKS.joker_normal.options).toBe(3);
    expect(PACKS.joker_normal.picks).toBe(1);
    expect(PACKS.joker_jumbo.options).toBe(5);
    expect(PACKS.joker_jumbo.picks).toBe(1);
    expect(PACKS.joker_mega.options).toBe(5);
    expect(PACKS.joker_mega.picks).toBe(2);
    expect(PACKS.joker_normal.price).toBeLessThan(PACKS.joker_jumbo.price);
    expect(PACKS.joker_jumbo.price).toBeLessThan(PACKS.joker_mega.price);
    expect(PACKS.enhancement_normal.price).toBeGreaterThanOrEqual(PACKS.standard_normal.price);
  });

  it('rolls packs with family and size frequencies near the weight table', () => {
    const rng = new Rng('PACKS');
    const family = { joker: 0, standard: 0, playbook: 0, enhancement: 0 };
    const size = { normal: 0, jumbo: 0, mega: 0 };
    for (let i = 0; i < 4000; i++) {
      const id = rollPackId(rng);
      const [f, s] = id.split('_') as [keyof typeof family, keyof typeof size];
      family[f] += 1;
      size[s] += 1;
    }
    expect(family.joker).toBeGreaterThan(family.enhancement);
    expect(size.normal).toBeGreaterThan(size.jumbo);
    expect(size.jumbo).toBeGreaterThan(size.mega);
    // Roughly within weight ratios (±35%).
    const famTotal = Object.values(PACK_FAMILY_WEIGHTS).reduce((a, b) => a + b, 0);
    expect(family.joker / 4000).toBeGreaterThan((PACK_FAMILY_WEIGHTS.joker / famTotal) * 0.65);
    const sizeTotal = Object.values(PACK_SIZE_WEIGHTS).reduce((a, b) => a + b, 0);
    expect(size.normal / 4000).toBeGreaterThan((PACK_SIZE_WEIGHTS.normal / sizeTotal) * 0.65);
  });
});

describe('shop generation', () => {
  it('includes wilds, goods, packs and one ante special', () => {
    const shop = generateShop('SHOP-TEST', 3, 1, 0, [], { flush: 5, pair: 1 });
    expect(shop.items.some((i) => i.kind === 'wild')).toBe(true);
    expect(shop.items.some((i) => i.kind === 'pack')).toBe(true);
    expect(shop.anteSpecialIndex).not.toBeNull();
    const special = shop.items[shop.anteSpecialIndex!];
    expect(special.featured).toBe(true);
    expect(special.kind === 'consumable' || special.kind === 'service').toBe(true);
  });

  it('keeps the ante special stable across rerolls for the same ante', () => {
    const a = generateAnteSpecial('STABLE', 4, { pair: 8 });
    const b = generateAnteSpecial('STABLE', 4, { pair: 8 });
    expect(a).toEqual(b);
    const other = generateAnteSpecial('STABLE', 5, { pair: 8 });
    expect(other).not.toEqual(a);
  });
});

describe('playbook scarcity', () => {
  it('never offers more than one Playbook per shop (ante special included)', () => {
    let shopsWithPlaybook = 0;
    let total = 0;
    for (let s = 0; s < 60; s++) {
      for (let ante = 1; ante <= 8; ante++) {
        for (let reroll = 0; reroll < 3; reroll++) {
          const shop = generateShop(`SCARCE-${s}`, ante, 1, reroll, [], { two_pair: 6 });
          const n = shop.items.filter((i) => i.kind === 'consumable' && isPlaybook(i.id)).length;
          expect(n).toBeLessThanOrEqual(MAX_SHOP_PLAYBOOKS);
          if (n > 0) shopsWithPlaybook += 1;
          total += 1;
        }
      }
    }
    // Playbooks still show up, just not in every shop.
    expect(shopsWithPlaybook).toBeGreaterThan(total * 0.3);
    expect(shopsWithPlaybook).toBeLessThan(total * 0.85);
  });

  it('prices Playbooks higher as the run goes on', () => {
    expect(playbookPrice(1)).toBe(5);
    expect(playbookPrice(4)).toBeGreaterThan(playbookPrice(1));
    expect(playbookPrice(8)).toBeGreaterThan(playbookPrice(4));
    const shop = generateShop('PRICE', 7, 0, 0, []);
    for (const it of shop.items) {
      if (it.kind === 'consumable' && isPlaybook(it.id)) expect(it.price).toBeGreaterThanOrEqual(playbookPrice(7));
    }
  });
});

describe('shop booster packs by stage', () => {
  const packsOf = (shop: ReturnType<typeof generateShop>) => shop.items.filter((it) => it.kind === 'pack');

  it('always offers two or three packs', () => {
    const counts = new Set<number>();
    for (let s = 0; s < 120; s++) {
      for (const ante of [1, 4, 8]) {
        const n = packsOf(generateShop(`PACKS-${s}`, ante, 1, s % 3, [])).length;
        expect(n).toBeGreaterThanOrEqual(2);
        expect(n).toBeLessThanOrEqual(3);
        counts.add(n);
      }
    }
    expect(counts).toEqual(new Set([2, 3]));
  });

  it('the first shop of a run always has a Joker Pack', () => {
    for (let s = 0; s < 60; s++) {
      for (const reroll of [0, 1, 2]) {
        const packs = packsOf(generateShop(`FIRST-${s}`, 1, 0, reroll, []));
        expect(packs.some((p) => PACKS[p.id as keyof typeof PACKS].family === 'joker')).toBe(true);
      }
    }
  });

  it('early shops favour Joker packs, late shops favour Playbook and Arcana packs', () => {
    const tally = (ante: number) => {
      const fam: Record<string, number> = {};
      for (let s = 0; s < 300; s++) {
        for (const p of packsOf(generateShop(`STAGE-${s}`, ante, 2, 0, []))) {
          const f = PACKS[p.id as keyof typeof PACKS].family;
          fam[f] = (fam[f] ?? 0) + 1;
        }
      }
      return fam;
    };
    const early = tally(1);
    const late = tally(7);
    expect(early.joker).toBeGreaterThan(late.joker);
    expect(late.playbook + late.arcana).toBeGreaterThan(early.playbook + early.arcana);
  });

  it('avoids most duplicate packs in one shop', () => {
    let dupes = 0;
    for (let s = 0; s < 200; s++) {
      const ids = packsOf(generateShop(`DUPE-${s}`, 1, 1, 0, [])).map((p) => p.id);
      if (new Set(ids).size < ids.length) dupes++;
    }
    expect(dupes).toBeLessThan(40);
  });
});
