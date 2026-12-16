import type { Seal } from './cards';
import type { Rng } from './rng';
import type { WildEdition, WildInstance } from './types';
import { WILDS, wildSellValue } from './wildcards';

/**
 * Joker editions: rare shiny variants of a Wild Card. Kept rare on purpose
 * (about 1 in 20 Wild Cards) so they feel special and do not trivialise runs.
 */
export interface EditionInfo {
  name: string;
  /** Rules text with RichText markup. */
  rich: string;
  /** Short effect for compact lines (shop note). */
  short: string;
  /** Roll weight out of 1 (independent chances, checked rarest first). */
  chance: number;
  /** Extra shop price on top of the Wild Card's cost. */
  price: number;
  color: string;
}

export const EDITION_INFO: Record<WildEdition, EditionInfo> = {
  foil: { name: 'Foil', rich: '[c:+50 Chips] when this Wild Card triggers', short: '[c:+50 Chips]', chance: 0.024, price: 2, color: '#9fe8ff' },
  holo: { name: 'Holographic', rich: '[m:+10 Mult] when this Wild Card triggers', short: '[m:+10 Mult]', chance: 0.014, price: 3, color: '#ff7ab8' },
  polychrome: { name: 'Polychrome', rich: '[x:×1.5 Mult] when this Wild Card triggers', short: '[x:×1.5 Mult]', chance: 0.006, price: 5, color: '#ffe27a' },
  negative: { name: 'Negative', rich: '[k:+1 Wild Card slot]: takes no room in your tray', short: '[k:+1 slot]', chance: 0.004, price: 5, color: '#b7a6ff' },
};

export const EDITIONS: readonly WildEdition[] = ['foil', 'holo', 'polychrome', 'negative'];

/** Roll an edition for one Wild Card offer. Always consumes exactly one roll. */
export function rollEdition(rng: Rng): WildEdition | undefined {
  const roll = rng.next();
  let acc = 0;
  for (const e of ['negative', 'polychrome', 'holo', 'foil'] as const) {
    acc += EDITION_INFO[e].chance;
    if (roll < acc) return e;
  }
  return undefined;
}

export function editionPrice(edition: WildEdition | undefined): number {
  return edition ? EDITION_INFO[edition].price : 0;
}

/** Tray slots a set of Wild Cards takes up (Negative ones are free). */
export function wildSlotsUsed(wilds: Pick<WildInstance, 'edition'>[]): number {
  return wilds.filter((w) => w.edition !== 'negative').length;
}

/** Sell value of an owned Wild Card, edition bonus included. */
export function instSellValue(inst: Pick<WildInstance, 'id' | 'edition'>): number {
  return wildSellValue(inst.id) + Math.floor(editionPrice(inst.edition) / 2);
}

export function wildPrice(id: WildInstance['id'], edition?: WildEdition): number {
  return WILDS[id].cost + editionPrice(edition);
}

/* ---------------- Card seals ---------------- */

export interface SealInfo {
  name: string;
  rich: string;
  color: string;
}

export const SEAL_INFO: Record<Seal, SealInfo> = {
  red: { name: 'Red Seal', rich: '[k:Retriggers] this card once (scored or held)', color: '#e8334f' },
  gold: { name: 'Gold Seal', rich: 'Earn [$:$3] when this card scores', color: '#ffd23f' },
  blue: {
    name: 'Blue Seal',
    rich: 'Held in hand when the round ends: get the [k:Playbook] of your last hand (if you have room)',
    color: '#4f8dff',
  },
};

export const SEALS: readonly Seal[] = ['red', 'gold', 'blue'];
export const GOLD_SEAL_MONEY = 3;
