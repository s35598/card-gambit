import { RANKS, SUIT_NAME, type Card, type Enhancement, type Rank } from './cards';
import type { Rng } from './rng';
import { t } from '../i18n/lang';
import type { ConsumableId } from './types';

/**
 * Tarot-style one-shot cards. They share the two Playbook slots, are used
 * mid-round on cards selected in hand (or right away for the money / round
 * ones), and change the run deck permanently.
 */
export type TarotId =
  | 'the_smith'
  | 'the_alchemist'
  | 'the_lantern'
  | 'the_spark'
  | 'the_painter'
  | 'the_ladder'
  | 'the_mirror'
  | 'the_pyre'
  | 'the_purse'
  | 'the_well';

export type TarotTiming = 'round' | 'anytime';

export interface TarotDef {
  id: TarotId;
  name: string;
  /** Roman numeral shown on the card. */
  numeral: string;
  /** RichText rule. */
  text: string;
  /** Cards that must be selected in hand (0 = none). */
  minCards: number;
  maxCards: number;
  /** 'round' = only while a blind is being played. */
  timing: TarotTiming;
  enhancement?: Enhancement;
  /** Relative odds in shops and Arcana Packs. */
  weight: number;
  /** Accent colour (card edge, art). */
  color: string;
}

const T = (d: TarotDef) => d;

export const TAROTS: Record<TarotId, TarotDef> = {
  the_smith: T({
    id: 'the_smith',
    name: 'The Smith',
    numeral: 'I',
    text: 'Turn up to [k:2] selected cards [k:Iron]: [x:×1.5 Mult] while held in hand.',
    minCards: 1,
    maxCards: 2,
    timing: 'round',
    enhancement: 'iron',
    weight: 10,
    color: '#9aa7b8',
  }),
  the_alchemist: T({
    id: 'the_alchemist',
    name: 'The Alchemist',
    numeral: 'II',
    text: 'Turn up to [k:2] selected cards [k:Gilded]: earn [$:$2] when scored.',
    minCards: 1,
    maxCards: 2,
    timing: 'round',
    enhancement: 'gilded',
    weight: 10,
    color: '#ffd23f',
  }),
  the_lantern: T({
    id: 'the_lantern',
    name: 'The Lantern',
    numeral: 'III',
    text: 'Turn [k:1] selected card [k:Crystal]: [x:×2 Mult] when scored, [k:1 in 4] to shatter.',
    minCards: 1,
    maxCards: 1,
    timing: 'round',
    enhancement: 'crystal',
    weight: 7,
    color: '#b9f3ff',
  }),
  the_spark: T({
    id: 'the_spark',
    name: 'The Spark',
    numeral: 'IV',
    text: 'Turn up to [k:2] selected cards [k:Charged]: [m:+4 Mult] when scored.',
    minCards: 1,
    maxCards: 2,
    timing: 'round',
    enhancement: 'charged',
    weight: 10,
    color: '#ff4f7b',
  }),
  the_painter: T({
    id: 'the_painter',
    name: 'The Painter',
    numeral: 'V',
    text: 'Select [k:2 or 3] cards: the others take the suit of the [k:leftmost] one.',
    minCards: 2,
    maxCards: 3,
    timing: 'round',
    weight: 9,
    color: '#c77dff',
  }),
  the_ladder: T({
    id: 'the_ladder',
    name: 'The Ladder',
    numeral: 'VI',
    text: 'Raise the rank of up to [k:2] selected cards by [k:1] (an Ace wraps to 2).',
    minCards: 1,
    maxCards: 2,
    timing: 'round',
    weight: 9,
    color: '#4cc2b2',
  }),
  the_mirror: T({
    id: 'the_mirror',
    name: 'The Mirror',
    numeral: 'VII',
    text: 'Select [k:2] cards: the left one becomes a copy of the [k:right] one, enhancement included.',
    minCards: 2,
    maxCards: 2,
    timing: 'round',
    weight: 6,
    color: '#62f0d9',
  }),
  the_pyre: T({
    id: 'the_pyre',
    name: 'The Pyre',
    numeral: 'VIII',
    text: 'Destroy up to [k:2] selected cards for good. Your hand is [k:not] refilled.',
    minCards: 1,
    maxCards: 2,
    timing: 'round',
    weight: 8,
    color: '#e8334f',
  }),
  the_purse: T({
    id: 'the_purse',
    name: 'The Purse',
    numeral: 'IX',
    text: 'Double your money ([$:max +$8]).',
    minCards: 0,
    maxCards: 0,
    timing: 'anytime',
    weight: 7,
    color: '#e0a83a',
  }),
  the_well: T({
    id: 'the_well',
    name: 'The Well',
    numeral: 'X',
    text: '[k:+1 discard] for the current blind.',
    minCards: 0,
    maxCards: 0,
    timing: 'round',
    weight: 7,
    color: '#1d5fc4',
  }),
};

export const TAROT_LIST: readonly TarotDef[] = Object.values(TAROTS);
export const TAROT_IDS = TAROT_LIST.map((t) => t.id);

export const PURSE_MAX = 8;
/** Tarot shop price at ante 1 (+$1 every 3 antes). */
export const TAROT_PRICE = 4;

export function tarotPrice(ante: number): number {
  return TAROT_PRICE + Math.floor(Math.max(0, ante - 1) / 3);
}

export function isTarot(id: ConsumableId): id is `tarot:${TarotId}` {
  return id.startsWith('tarot:');
}

export function tarotOf(id: ConsumableId): TarotDef | null {
  if (!isTarot(id)) return null;
  return TAROTS[id.slice('tarot:'.length) as TarotId] ?? null;
}

export function tarotConsumable(id: TarotId): ConsumableId {
  return `tarot:${id}`;
}

/** Weighted pick, skipping ids in `taken` when possible. */
export function rollTarot(rng: Rng, taken: Set<TarotId> = new Set()): TarotId {
  const pool = TAROT_LIST.filter((t) => !taken.has(t.id));
  const list = pool.length ? pool : TAROT_LIST;
  return rng.weighted(
    list.map((t) => t.id),
    list.map((t) => t.weight),
  );
}

/** Short hint on what to select, for the Use button. */
export function tarotSelectHint(def: TarotDef): string {
  if (def.maxCards === 0) return '';
  if (def.minCards === def.maxCards)
    return def.minCards > 1
      ? t('Select {n} cards in hand', { n: def.minCards })
      : t('Select {n} card in hand', { n: def.minCards });
  if (def.minCards <= 1) return t('Select up to {n} cards in hand', { n: def.maxCards });
  return t('Select {min} to {max} cards in hand', { min: def.minCards, max: def.maxCards });
}

function nextRank(rank: Rank): Rank {
  const i = RANKS.indexOf(rank);
  return RANKS[(i + 1) % RANKS.length];
}

/**
 * Apply a card-changing tarot to the selected cards (in hand order).
 * Mutates the cards; returns a short description of what happened.
 */
export function transformCards(def: TarotDef, cards: Card[]): string {
  if (def.enhancement) {
    for (const c of cards) c.enhancement = def.enhancement;
    return cards.length > 1 ? t('{n} cards enhanced', { n: cards.length }) : t('{n} card enhanced', { n: cards.length });
  }
  switch (def.id) {
    case 'the_painter': {
      const suit = cards[0].suit;
      for (const c of cards.slice(1)) c.suit = suit;
      return t('Painted {suit}', { suit: SUIT_NAME[suit] });
    }
    case 'the_ladder':
      for (const c of cards) c.rank = nextRank(c.rank);
      return t('Ranks raised');
    case 'the_mirror': {
      const [left, right] = cards;
      left.rank = right.rank;
      left.suit = right.suit;
      if (right.enhancement) left.enhancement = right.enhancement;
      else delete left.enhancement;
      return t('Card copied');
    }
    default:
      return '';
  }
}
