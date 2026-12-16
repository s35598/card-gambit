import type { Enhancement, Seal } from './cards';
import { ENHANCEMENT_INFO } from './cards';
import { t } from '../i18n/lang';
import { editionPrice, rollEdition, SEAL_INFO } from './editions';
import { HAND_INFO, HAND_TYPES, type HandType } from './hands';
import { PACKS, rollPackId } from './packs';
import { streamRng } from './rng';
import { mostPlayedHand, playbookWeights, rarityWeights } from './shopOdds';
import { rollTarot, tarotConsumable, tarotOf, tarotPrice } from './tarot';
import type { ConsumableId, PackFamily, PackId, ServiceId, ShopItem, ShopState, WildId, WildInstance } from './types';
import { sumModifier, WILD_LIST, type Rarity } from './wildcards';

export { playbookWeights, rarityWeights, mostPlayedHand } from './shopOdds';

/** Base Playbook price at ante 1 (rises by $1 every 3 antes, see playbookPrice). */
export const PLAYBOOK_PRICE = 5;
/** Chance a regular goods slot rolls a Playbook instead of a service. */
export const PLAYBOOK_SLOT_CHANCE = 0.3;
/** Chance the featured ante special is a Playbook (otherwise an enhancement kit). */
export const SPECIAL_PLAYBOOK_CHANCE = 0.4;
/** At most this many Playbooks (featured one included) in a single shop. */
export const MAX_SHOP_PLAYBOOKS = 1;
/** Chance a regular goods slot that is not a Playbook rolls a Tarot card. */
export const TAROT_SLOT_CHANCE = 0.2;
/** At most this many Tarot cards in a single shop. */
export const MAX_SHOP_TAROTS = 1;

/** Playbooks get pricier as the run goes on: $5 at antes 1-3, $6 at 4-6, $7 at 7-9... */
export function playbookPrice(ante: number): number {
  return PLAYBOOK_PRICE + Math.floor(Math.max(0, ante - 1) / 3);
}
export const BASE_REROLL = 5;
/** Every shop offers one booster pack; this is the chance of a second. */
export const SHOP_SECOND_PACK_CHANCE = 0.4;
/** Shops have one goods slot (Playbook / Tarot / service); this is the chance of a second. */
export const SHOP_SECOND_GOODS_CHANCE = 0.2;
/** Featured ante-special markup over the normal price. */
export const ANTE_SPECIAL_MARKUP = 1;

export interface ServiceDef {
  id: ServiceId;
  name: string;
  text: string;
  price: number;
  /** How many cards the player picks from the random offer (see SERVICE_OFFER_SIZE). */
  picks: number;
  enhancement?: Enhancement;
  seal?: Seal;
  glyph: string;
}

/** Deck services show this many random cards from your deck; you pick from those. */
export const SERVICE_OFFER_SIZE = 5;

/** Chance a regular deck-service slot is swapped for a seal service. */
export const SEAL_SERVICE_CHANCE = 0.15;

const seal = (sl: Seal, price: number, glyph: string): ServiceDef => ({
  id: `seal:${sl}` as ServiceId,
  name: SEAL_INFO[sl].name,
  text: `5 random cards from your deck: put a ${SEAL_INFO[sl].name} on 1 (replaces any seal it had).`,
  price,
  picks: 1,
  seal: sl,
  glyph,
});

const kit = (e: Enhancement, name: string, price: number, glyph: string): ServiceDef => ({
  id: `kit:${e}` as ServiceId,
  name,
  text: `5 random cards from your deck: make 1 ${ENHANCEMENT_INFO[e].name}: ${ENHANCEMENT_INFO[e].text}.`,
  price,
  picks: 1,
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
    text: '5 random cards from your deck: destroy 1. A thinner deck draws your best cards more often.',
    price: 3,
    picks: 1,
    glyph: '✂',
  },
  copier: {
    id: 'copier',
    name: 'Copy Machine',
    text: '5 random cards from your deck: duplicate 1, enhancement included.',
    price: 5,
    picks: 1,
    glyph: '⎘',
  },
  'seal:red': seal('red', 6, '●'),
  'seal:gold': seal('gold', 5, '●'),
  'seal:blue': seal('blue', 5, '●'),
};

export const MIN_DECK_SIZE = 20;

/** The hand a Playbook levels up (only meaningful for `playbook:` ids). */
export function playbookType(id: ConsumableId): HandType {
  return id.slice('playbook:'.length) as HandType;
}

export function isPlaybook(id: ConsumableId): id is `playbook:${HandType}` {
  return id.startsWith('playbook:');
}

export function consumableName(id: ConsumableId): string {
  const tarot = tarotOf(id);
  if (tarot) return tarot.name;
  return t('{hand} Playbook', { hand: HAND_INFO[playbookType(id)].name });
}

export function consumableText(id: ConsumableId): string {
  const tarot = tarotOf(id);
  if (tarot) return tarot.text;
  const info = HAND_INFO[playbookType(id)];
  return t('Level up {hand}: [c:+{chips} Chips] and [m:+{mult} Mult].', { hand: info.name, chips: info.levelChips, mult: info.levelMult });
}

/** Regular service pool (seal services are rolled separately, see SEAL_SERVICE_CHANCE). */
const SERVICE_IDS = (Object.keys(SERVICES) as ServiceId[]).filter((id) => !SERVICES[id].seal);
const SEAL_IDS = (Object.keys(SERVICES) as ServiceId[]).filter((id) => !!SERVICES[id].seal);
const KIT_IDS = SERVICE_IDS.filter((id) => id.startsWith('kit:'));

export interface ShopGenOpts {
  seed: string;
  ante: number;
  blindIndex: number;
  rerolls: number;
  owned: WildInstance[];
  typeCounts?: Partial<Record<HandType, number>>;
}

function pickWildItem(rng: ReturnType<typeof streamRng>, ante: number, ownedIds: Set<WildId>, taken: Set<string>): ShopItem | null {
  const available = WILD_LIST.filter((w) => !ownedIds.has(w.id) && !taken.has(w.id));
  if (available.length === 0) return null;
  const weights = rarityWeights(ante);
  const rarities = Object.keys(weights) as Rarity[];
  const rarity = rng.weighted(
    rarities,
    rarities.map((r) => weights[r]),
  );
  const pool = available.filter((w) => w.rarity === rarity);
  const def = rng.pick(pool.length ? pool : available);
  return { kind: 'wild', id: def.id, price: def.cost, sold: false };
}

function isRareOrBetter(id: WildId): boolean {
  const def = WILD_LIST.find((w) => w.id === id);
  return !!def && (def.rarity === 'rare' || def.rarity === 'legendary');
}

export function pickRareWildItem(rng: ReturnType<typeof streamRng>, ownedIds: Set<WildId>, taken: Set<string>): ShopItem | null {
  const pool = WILD_LIST.filter((w) => w.rarity === 'rare' && !ownedIds.has(w.id) && !taken.has(w.id));
  if (pool.length === 0) return null;
  const def = rng.pick(pool);
  return { kind: 'wild', id: def.id, price: def.cost, sold: false };
}

function pickPlaybookItem(rng: ReturnType<typeof streamRng>, ante: number, typeCounts: Partial<Record<HandType, number>>): ShopItem {
  const weights = playbookWeights(typeCounts);
  const type = rng.weighted(
    HAND_TYPES,
    HAND_TYPES.map((t) => weights[t]),
  );
  return { kind: 'consumable', id: `playbook:${type}`, price: playbookPrice(ante), sold: false };
}

function pickTarotItem(rng: ReturnType<typeof streamRng>, ante: number): ShopItem {
  return { kind: 'consumable', id: tarotConsumable(rollTarot(rng)), price: tarotPrice(ante), sold: false };
}

function pickServiceItem(rng: ReturnType<typeof streamRng>, taken: Set<string>, kitsOnly = false): ShopItem {
  const pool = (kitsOnly ? KIT_IDS : SERVICE_IDS).filter((s) => !taken.has(s));
  const id = rng.pick(pool.length ? pool : kitsOnly ? KIT_IDS : SERVICE_IDS);
  return { kind: 'service', id, price: SERVICES[id].price, sold: false };
}

function pickPackItem(rng: ReturnType<typeof streamRng>, ante: number, taken: Set<string>, family?: PackFamily): ShopItem {
  let id = rollPackId(rng, ante, { family });
  // A few re-rolls to avoid two identical packs side by side.
  for (let tries = 0; tries < 4 && taken.has(id); tries++) id = rollPackId(rng, ante, { family });
  return { kind: 'pack', id, price: PACKS[id].price, sold: false };
}

/** One featured rare upgrade / enhancement for this ante (not reshuffled on reroll). */
export function generateAnteSpecial(seed: string, ante: number, typeCounts: Partial<Record<HandType, number>> = {}): ShopItem {
  const rng = streamRng(seed, 'ante-special', ante);
  if (rng.chance(SPECIAL_PLAYBOOK_CHANCE)) {
    // Featured Playbook: heavily bias to the most-played hand, else a rare-ish type.
    const favourite = mostPlayedHand(typeCounts);
    const weights = playbookWeights(typeCounts, 4);
    if (favourite) weights[favourite] *= 3;
    const type = rng.weighted(
      HAND_TYPES,
      HAND_TYPES.map((t) => weights[t]),
    );
    return {
      kind: 'consumable',
      id: `playbook:${type}`,
      price: playbookPrice(ante) + ANTE_SPECIAL_MARKUP + Math.min(3, Math.floor(ante / 2)),
      sold: false,
      featured: true,
    };
  }
  const kit = pickServiceItem(rng, new Set(), true);
  return {
    ...kit,
    price: kit.price + ANTE_SPECIAL_MARKUP + Math.min(2, Math.floor(ante / 3)),
    featured: true,
  };
}

export function generateShop(
  seed: string,
  ante: number,
  blindIndex: number,
  rerolls: number,
  owned: WildInstance[],
  typeCounts: Partial<Record<HandType, number>> = {},
  opts: { guaranteeRare?: boolean; keepPacks?: ShopItem[] } = {},
): ShopState {
  const rng = streamRng(seed, 'shop', ante, blindIndex, rerolls);
  const items: ShopItem[] = [];
  const ownedIds = new Set(owned.map((w) => w.id));
  const taken = () => new Set(items.map((it) => it.id));

  for (let i = 0; i < 2; i++) {
    const item = pickWildItem(rng, ante, ownedIds, taken());
    if (item) items.push(item);
  }

  // Ghost Deck: make sure one Wild Card slot is rare (or better).
  if (opts.guaranteeRare && !items.some((it) => it.kind === 'wild' && isRareOrBetter(it.id))) {
    const rare = pickRareWildItem(streamRng(seed, 'shop-rare', ante, blindIndex), ownedIds, new Set(items.map((it) => it.id)));
    if (rare) {
      const slot = items.findIndex((it) => it.kind === 'wild');
      if (slot >= 0) items[slot] = rare;
      else items.unshift(rare);
    }
  }

  // One featured ante special (Playbook or enhancement kit). Deterministic per
  // ante so rerolls keep the same special offer. Rolled first so a featured
  // Playbook counts toward the per-shop Playbook cap.
  const special = generateAnteSpecial(seed, ante, typeCounts);
  let playbooks = special.kind === 'consumable' ? 1 : 0;
  let tarots = 0;

  const goodsSlots = rng.chance(SHOP_SECOND_GOODS_CHANCE) ? 2 : 1;
  for (let i = 0; i < goodsSlots; i++) {
    // Always consume both rolls so the slot layout stays stable per seed.
    const wantsPlaybook = rng.chance(PLAYBOOK_SLOT_CHANCE);
    const wantsTarot = rng.chance(TAROT_SLOT_CHANCE);
    if (wantsPlaybook && playbooks < MAX_SHOP_PLAYBOOKS) {
      items.push(pickPlaybookItem(rng, ante, typeCounts));
      playbooks += 1;
    } else if (wantsTarot && tarots < MAX_SHOP_TAROTS) {
      items.push(pickTarotItem(rng, ante));
      tarots += 1;
    } else items.push(pickServiceItem(rng, taken()));
  }

  // One or two booster packs. The very first shop of a run always offers
  // a Joker Pack so the run can find its first Wild Cards.
  // Rerolls restock the shelves only: the packs stay as they were.
  if (opts.keepPacks) items.push(...opts.keepPacks.map((it) => ({ ...it })));
  else {
    const packCount = rng.chance(SHOP_SECOND_PACK_CHANCE) ? 2 : 1;
    const firstShop = ante === 1 && blindIndex === 0;
    for (let i = 0; i < packCount; i++) {
      items.push(pickPackItem(rng, ante, taken(), firstShop && i === 0 ? 'joker' : undefined));
    }
  }

  // Editions and seal services use their own streams so the base shop layout
  // for a seed stays the same as before they existed.
  const edRng = streamRng(seed, 'shop-edition', ante, blindIndex, rerolls);
  for (const it of items) {
    if (it.kind !== 'wild') continue;
    const edition = rollEdition(edRng);
    if (edition) {
      it.edition = edition;
      it.price += editionPrice(edition);
    }
  }
  const sealRng = streamRng(seed, 'shop-seal', ante, blindIndex, rerolls);
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.kind !== 'service') continue;
    if (!sealRng.chance(SEAL_SERVICE_CHANCE)) continue;
    const id = sealRng.pick(SEAL_IDS);
    if (items.some((o) => o.id === id)) continue;
    items[i] = { kind: 'service', id, price: SERVICES[id].price, sold: false };
  }

  const anteSpecialIndex = items.length;
  items.push(special);

  return { items, rerolls, anteSpecialIndex };
}

export function rerollCost(shop: ShopState, wilds: WildInstance[]): number {
  if ((shop.freeRerolls ?? 0) > 0) return 0;
  const paid = shop.rerolls - (shop.freeRerollsUsed ?? 0);
  return Math.max(1, BASE_REROLL + paid - sumModifier(wilds, 'rerollDiscount'));
}

export function packName(id: PackId): string {
  return PACKS[id].name;
}

export function packText(id: PackId): string {
  return PACKS[id].text;
}
