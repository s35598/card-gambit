import type { HandType } from './hands';
import { mostPlayedHand } from './shopOdds';
import { streamRng } from './rng';

/**
 * Skip tags: skipping a Small or Big Blind gives up its reward, the cash-out
 * and the shop after it, and earns one tag instead. Most tags pay off in the
 * next shop you reach; a few pay out right away.
 */
export type TagId =
  | 'windfall'
  | 'sale'
  | 'joker_pack'
  | 'arcana_pack'
  | 'rare_wild'
  | 'free_rerolls'
  | 'overtime'
  | 'scholar';

export type TagTiming = 'now' | 'shop' | 'blind';

export interface TagDef {
  id: TagId;
  name: string;
  /** RichText rule. */
  text: string;
  timing: TagTiming;
  weight: number;
  /** Badge colour. */
  color: string;
  glyph: string;
}

export const TAGS: Record<TagId, TagDef> = {
  windfall: {
    id: 'windfall',
    name: 'Windfall Tag',
    text: 'Gain [$:$12] right away.',
    timing: 'now',
    weight: 12,
    color: '#e0a83a',
    glyph: '$',
  },
  sale: {
    id: 'sale',
    name: 'Sale Tag',
    text: 'Next shop: everything is [k:50% off] (rerolls are not).',
    timing: 'shop',
    weight: 12,
    color: '#62f0d9',
    glyph: '%',
  },
  joker_pack: {
    id: 'joker_pack',
    name: 'Joker Tag',
    text: 'Next shop: adds a [k:free Jumbo Joker Pack].',
    timing: 'shop',
    weight: 10,
    color: '#e8334f',
    glyph: '★',
  },
  arcana_pack: {
    id: 'arcana_pack',
    name: 'Arcana Tag',
    text: 'Next shop: adds a [k:free Mega Arcana Pack].',
    timing: 'shop',
    weight: 9,
    color: '#8f5bd6',
    glyph: '☾',
  },
  rare_wild: {
    id: 'rare_wild',
    name: 'Rare Tag',
    text: 'Next shop: adds a [k:Rare Wild Card] at [k:half price].',
    timing: 'shop',
    weight: 5,
    color: '#ff9f1c',
    glyph: '♛',
  },
  free_rerolls: {
    id: 'free_rerolls',
    name: 'Reroll Tag',
    text: 'Next shop: your first [k:2 rerolls] are free.',
    timing: 'shop',
    weight: 10,
    color: '#4cc2b2',
    glyph: '↻',
  },
  overtime: {
    id: 'overtime',
    name: 'Overtime Tag',
    text: 'Next blind you play: [k:+1 hand].',
    timing: 'blind',
    weight: 8,
    color: '#1d5fc4',
    glyph: '+',
  },
  scholar: {
    id: 'scholar',
    name: 'Scholar Tag',
    text: 'Level up your [k:most played] poker hand right away.',
    timing: 'now',
    weight: 7,
    color: '#c084fc',
    glyph: '✦',
  },
};

export const TAG_LIST: readonly TagDef[] = Object.values(TAGS);

export const WINDFALL_MONEY = 12;
export const FREE_REROLLS = 2;

/** The tag offered for skipping this blind. Same for everyone on the same seed. */
export function blindTag(seed: string, ante: number, blindIndex: number): TagId {
  const rng = streamRng(seed, 'skip-tag', ante, blindIndex);
  return rng.weighted(
    TAG_LIST.map((t) => t.id),
    TAG_LIST.map((t) => t.weight),
  );
}

/** Most played hand so far (Pair when nothing is played yet). */
export function scholarHand(typeCounts: Partial<Record<HandType, number>>): HandType {
  return mostPlayedHand(typeCounts) ?? 'pair';
}
