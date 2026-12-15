import type { Enhancement } from './cards';
import { ENHANCEMENT_INFO } from './cards';
import { HAND_INFO, HAND_TYPES, type HandType } from './hands';
import { streamRng } from './rng';
import type { ConsumableId, ServiceId, ShopItem, ShopState, WildInstance } from './types';
import { sumModifier, WILD_LIST, type Rarity } from './wildcards';

export const PLAYBOOK_PRICE = 3;
export const BASE_REROLL = 5;

export interface ServiceDef {
  id: ServiceId;
  name: string;
  text: string;
  price: number;
  /** How many cards the player picks from their deck. */
  picks: number;
  enhancement?: Enhancement;
  glyph: string;
}

const kit = (e: Enhancement, name: string, price: number, glyph: string): ServiceDef => ({
  id: `kit:${e}` as ServiceId,
  name,
  text: `Make up to 2 cards in your deck ${ENHANCEMENT_INFO[e].name}: ${ENHANCEMENT_INFO[e].text}.`,
  price,
  picks: 2,
  enhancement: e,
  glyph,
});

export const SERVICES: Record<ServiceId, ServiceDef> = {
  'kit:etched': kit('etched', 'Etching Kit', 4, '✎'),
  'kit:charged': kit('charged', 'Charge Coil', 4, 'ϟ'),
  'kit:crystal': kit('crystal', 'Crystal Lens', 5, '◈'),
  'kit:gilded': kit('gilded', 'Gold Leaf', 4, '✦'),
  'kit:prism': kit('prism', 'Prism Dye', 4, '◬'),
  'kit:iron': kit('iron', 'Iron Plating', 5, '▣'),
  shredder: {
    id: 'shredder',
    name: 'Shredder',
    text: 'Destroy up to 2 cards in your deck. A thinner deck draws your best cards more often.',
    price: 3,
    picks: 2,
    glyph: '✂',
  },
  copier: {
    id: 'copier',
    name: 'Copy Machine',
    text: 'Duplicate 1 card in your deck, enhancement included.',
    price: 5,
    picks: 1,
    glyph: '⎘',
  },
};

export const MIN_DECK_SIZE = 20;

export function playbookType(id: ConsumableId): HandType {
  return id.slice('playbook:'.length) as HandType;
}

export function consumableName(id: ConsumableId): string {
  return `${HAND_INFO[playbookType(id)].name} Playbook`;
}

export function consumableText(id: ConsumableId): string {
  const info = HAND_INFO[playbookType(id)];
  return `Level up ${info.name}: [c:+${info.levelChips} Chips] and [m:+${info.levelMult} Mult].`;
}

const PLAYBOOK_WEIGHTS: Record<HandType, number> = {
  high_card: 4,
  pair: 10,
  two_pair: 10,
  three_kind: 9,
  straight: 8,
  flush: 8,
  full_house: 6,
  four_kind: 3,
  straight_flush: 1.5,
  royal_flush: 0.5,
};

const SERVICE_IDS = Object.keys(SERVICES) as ServiceId[];

export function rarityWeights(ante: number): Record<Rarity, number> {
  return { common: 64, uncommon: 29, rare: 5 + ante };
}

export function generateShop(seed: string, ante: number, blindIndex: number, rerolls: number, owned: WildInstance[]): ShopState {
  const rng = streamRng(seed, 'shop', ante, blindIndex, rerolls);
  const items: ShopItem[] = [];
  const ownedIds = new Set(owned.map((w) => w.id));
  const weights = rarityWeights(ante);
  const rarities: Rarity[] = ['common', 'uncommon', 'rare'];

  for (let i = 0; i < 2; i++) {
    const taken = new Set(items.map((it) => it.id));
    const available = WILD_LIST.filter((w) => !ownedIds.has(w.id) && !taken.has(w.id));
    if (available.length === 0) break;
    const rarity = rng.weighted(rarities, rarities.map((r) => weights[r]));
    const pool = available.filter((w) => w.rarity === rarity);
    const def = rng.pick(pool.length ? pool : available);
    items.push({ kind: 'wild', id: def.id, price: def.cost, sold: false });
  }

  for (let i = 0; i < 2; i++) {
    if (rng.chance(0.55)) {
      const type = rng.weighted(HAND_TYPES, HAND_TYPES.map((t) => PLAYBOOK_WEIGHTS[t]));
      items.push({ kind: 'consumable', id: `playbook:${type}`, price: PLAYBOOK_PRICE, sold: false });
    } else {
      const taken = new Set(items.map((it) => it.id));
      const pool = SERVICE_IDS.filter((s) => !taken.has(s));
      const id = rng.pick(pool);
      items.push({ kind: 'service', id, price: SERVICES[id].price, sold: false });
    }
  }
  return { items, rerolls };
}

export function rerollCost(shop: ShopState, wilds: WildInstance[]): number {
  return Math.max(1, BASE_REROLL + shop.rerolls - sumModifier(wilds, 'rerollDiscount'));
}
