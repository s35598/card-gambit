import type { Card, Rank } from './cards';
import { SUITS, SUIT_INDEX } from './cards';
import { HAND_TYPES, type HandType } from './hands';

export interface EvalOptions {
  /** Flushes and Straights can be made with 4 cards (granted by a Wild Card). */
  shortHands?: boolean;
}

export interface HandResult {
  type: HandType;
  /** Cards that form the hand, in the order they appeared in the input. */
  scoring: Card[];
}

const ACE_LOW = 1;

function hasRank(present: boolean[], r: number): boolean {
  return r === ACE_LOW ? present[14] : present[r];
}

/** Highest straight of exactly `len` ranks within `cards`, one card per rank. */
function findStraight(cards: readonly Card[], len: number): Card[] | null {
  const present: boolean[] = new Array(15).fill(false);
  for (const c of cards) present[c.rank] = true;
  for (let high = 14; high >= len; high--) {
    const low = high - len + 1;
    let ok = true;
    for (let r = low; r <= high; r++) {
      if (!hasRank(present, r)) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    const picked: Card[] = [];
    for (let r = low; r <= high; r++) {
      const want = r === ACE_LOW ? 14 : r;
      const card = cards.find((c) => c.rank === want && !picked.includes(c));
      if (card) picked.push(card);
    }
    return picked;
  }
  return null;
}

function straightOf(cards: readonly Card[], shortHands: boolean): Card[] | null {
  return findStraight(cards, 5) ?? (shortHands ? findStraight(cards, 4) : null);
}

function suitedCards(cards: readonly Card[], suit: Card['suit']): Card[] {
  return cards.filter((c) => c.suit === suit || c.enhancement === 'prism');
}

function topByRank(cards: readonly Card[], n: number): Card[] {
  return [...cards].sort((a, b) => b.rank - a.rank).slice(0, n);
}

function inOriginalOrder(all: readonly Card[], chosen: readonly Card[]): Card[] {
  const set = new Set(chosen);
  return all.filter((c) => set.has(c));
}

/**
 * Evaluate a set of cards (typically the 1-5 cards played, but any count works:
 * with more than 5 cards it finds the best hand that fits in 5).
 */
export function evaluateHand(cards: readonly Card[], opts: EvalOptions = {}): HandResult {
  if (cards.length === 0) return { type: 'high_card', scoring: [] };
  const shortHands = !!opts.shortHands;
  const need = shortHands ? 4 : 5;

  // Straight flush / royal flush
  let bestSF: Card[] | null = null;
  let flushCards: Card[] | null = null;
  for (const suit of SUITS) {
    const suited = suitedCards(cards, suit);
    if (suited.length < need) continue;
    const sf = straightOf(suited, shortHands);
    if (
      sf &&
      (!bestSF || sf.length > bestSF.length || (sf.length === bestSF.length && maxRank(sf) > maxRank(bestSF)))
    ) {
      bestSF = sf;
    }
    const top = topByRank(suited, 5);
    if (!flushCards || compareRankLists(top, flushCards) > 0) flushCards = top;
  }
  if (bestSF) {
    const ranks = new Set(bestSF.map((c) => c.rank));
    const royal = [10, 11, 12, 13, 14].every((r) => ranks.has(r as Rank));
    return { type: royal ? 'royal_flush' : 'straight_flush', scoring: inOriginalOrder(cards, bestSF) };
  }

  const byRank: Card[][] = Array.from({ length: 15 }, () => []);
  for (const c of cards) byRank[c.rank].push(c);
  const groups = byRank
    .map((g, rank) => ({ rank, cards: g }))
    .filter((g) => g.cards.length > 0)
    .sort((a, b) => b.cards.length - a.cards.length || b.rank - a.rank);

  const first = groups[0];
  const second = groups[1];

  if (first.cards.length >= 4) {
    return { type: 'four_kind', scoring: inOriginalOrder(cards, first.cards.slice(0, 4)) };
  }
  if (first.cards.length === 3 && second && second.cards.length >= 2) {
    return {
      type: 'full_house',
      scoring: inOriginalOrder(cards, [...first.cards, ...second.cards.slice(0, 2)]),
    };
  }
  if (flushCards) return { type: 'flush', scoring: inOriginalOrder(cards, flushCards) };
  const straight = straightOf(cards, shortHands);
  if (straight) return { type: 'straight', scoring: inOriginalOrder(cards, straight) };
  if (first.cards.length === 3) return { type: 'three_kind', scoring: inOriginalOrder(cards, first.cards) };
  if (first.cards.length === 2 && second && second.cards.length === 2) {
    return { type: 'two_pair', scoring: inOriginalOrder(cards, [...first.cards, ...second.cards]) };
  }
  if (first.cards.length === 2) return { type: 'pair', scoring: inOriginalOrder(cards, first.cards) };
  return { type: 'high_card', scoring: inOriginalOrder(cards, [first.cards[0]]) };
}

function maxRank(cards: readonly Card[]): number {
  // A wheel (A-2-3-4-5) is a 5-high straight.
  const ranks = cards.map((c) => c.rank);
  if (ranks.includes(14) && ranks.includes(2)) return Math.max(...ranks.filter((r) => r !== 14));
  return Math.max(...ranks);
}

function compareRankLists(a: readonly Card[], b: readonly Card[]): number {
  if (a.length !== b.length) return a.length - b.length;
  for (let i = 0; i < a.length; i++) {
    if (a[i].rank !== b[i].rank) return a[i].rank - b[i].rank;
  }
  return 0;
}

// ---------------------------------------------------------------------------
// Fast category-only evaluator for odds calculations (millions of calls).
// Cards are encoded as rank (2..14) and suit (0..3, or 4 for a Prism card).
// ---------------------------------------------------------------------------

export const PRISM_SUIT = 4;

function straightHighFromMask(mask: number, len: number): number {
  if (mask & (1 << 14)) mask |= 1 << ACE_LOW;
  const window = (1 << len) - 1;
  for (let high = 14; high >= len; high--) {
    const w = window << (high - len + 1);
    if ((mask & w) === w) return high;
  }
  return 0;
}

const counts = new Int8Array(15);
const suitCounts = new Int8Array(4);
const suitMasks = new Int32Array(4);

/** Returns the index into HAND_TYPES of the best hand present in the given cards. */
export function fastCategory(
  ranks: ArrayLike<number>,
  suits: ArrayLike<number>,
  n: number,
  shortHands = false,
): number {
  counts.fill(0);
  suitCounts.fill(0);
  suitMasks.fill(0);
  let rankMask = 0;
  for (let i = 0; i < n; i++) {
    const r = ranks[i];
    const s = suits[i];
    counts[r]++;
    rankMask |= 1 << r;
    if (s === PRISM_SUIT) {
      for (let k = 0; k < 4; k++) {
        suitCounts[k]++;
        suitMasks[k] |= 1 << r;
      }
    } else {
      suitCounts[s]++;
      suitMasks[s] |= 1 << r;
    }
  }
  const need = shortHands ? 4 : 5;
  let flush = false;
  let sfHigh = 0;
  let royal = false;
  for (let k = 0; k < 4; k++) {
    if (suitCounts[k] >= need) {
      flush = true;
      const royalWindow = 0b11111 << 10;
      if ((suitMasks[k] & royalWindow) === royalWindow) royal = true;
      const h = straightHighFromMask(suitMasks[k], 5) || (shortHands ? straightHighFromMask(suitMasks[k], 4) : 0);
      if (h > sfHigh) sfHigh = h;
    }
  }
  if (royal) return 9;
  if (sfHigh) return 8;
  let quads = 0;
  let trips = 0;
  let pairs = 0;
  for (let r = 2; r <= 14; r++) {
    const c = counts[r];
    if (c >= 4) quads++;
    else if (c === 3) trips++;
    else if (c === 2) pairs++;
  }
  if (quads) return 7;
  if (trips && (pairs || trips > 1)) return 6;
  if (flush) return 5;
  if (straightHighFromMask(rankMask, 5) || (shortHands && straightHighFromMask(rankMask, 4))) return 4;
  if (trips) return 3;
  if (pairs >= 2) return 2;
  if (pairs) return 1;
  return 0;
}

export function fastCategoryOfCards(cards: readonly Card[], shortHands = false): HandType {
  const ranks = cards.map((c) => c.rank);
  const suits = cards.map((c) => (c.enhancement === 'prism' ? PRISM_SUIT : SUIT_INDEX[c.suit]));
  return HAND_TYPES[fastCategory(ranks, suits, cards.length, shortHands)];
}

// ---------------------------------------------------------------------------
// Texas Hold'em strength: best 5 of 5-7 cards as a single comparable number.
// Cards are 0..51 indices (rank = (i >> 2) + 2, suit = i & 3).
// ---------------------------------------------------------------------------

const hc = new Int8Array(15);
const hsc = new Int8Array(4);
const hsm = new Int32Array(4);

function topBits(mask: number, n: number): number {
  let out = 0;
  let taken = 0;
  for (let r = 14; r >= 2 && taken < n; r--) {
    if (mask & (1 << r)) {
      out = out * 16 + r;
      taken++;
    }
  }
  while (taken < n) {
    out *= 16;
    taken++;
  }
  return out;
}

const CAT = 16 ** 5;

/**
 * Comparable strength for the best 5-card poker hand. Higher wins; equal ties.
 * Category is `Math.floor(value / 16 ** 5)` using the HAND_TYPES ordering
 * (a royal flush is reported as a straight flush category 8 with high card A).
 */
export function pokerValue(cards: ArrayLike<number>, n = cards.length): number {
  hc.fill(0);
  hsc.fill(0);
  hsm.fill(0);
  let mask = 0;
  for (let i = 0; i < n; i++) {
    const c = cards[i];
    const r = (c >> 2) + 2;
    const s = c & 3;
    hc[r]++;
    hsc[s]++;
    hsm[s] |= 1 << r;
    mask |= 1 << r;
  }
  for (let s = 0; s < 4; s++) {
    if (hsc[s] >= 5) {
      const sf = straightHighFromMask(hsm[s], 5);
      if (sf) return 8 * CAT + sf;
      return 5 * CAT + topBits(hsm[s], 5);
    }
  }
  let quad = 0;
  let trip1 = 0;
  let trip2 = 0;
  let pair1 = 0;
  let pair2 = 0;
  for (let r = 14; r >= 2; r--) {
    const c = hc[r];
    if (c === 4) quad = r;
    else if (c === 3) {
      if (!trip1) trip1 = r;
      else if (!trip2) trip2 = r;
    } else if (c === 2) {
      if (!pair1) pair1 = r;
      else if (!pair2) pair2 = r;
    }
  }
  if (quad) return 7 * CAT + quad * 16 ** 4 + topBits(mask & ~(1 << quad), 1) * 16 ** 3;
  if (trip1 && (trip2 || pair1)) {
    const pairRank = Math.max(trip2, pair1);
    return 6 * CAT + trip1 * 16 ** 4 + pairRank * 16 ** 3;
  }
  const st = straightHighFromMask(mask, 5);
  if (st) return 4 * CAT + st;
  if (trip1) return 3 * CAT + trip1 * 16 ** 4 + topBits(mask & ~(1 << trip1), 2) * 16 ** 2;
  if (pair1 && pair2) {
    return 2 * CAT + pair1 * 16 ** 4 + pair2 * 16 ** 3 + topBits(mask & ~(1 << pair1) & ~(1 << pair2), 1) * 16 ** 2;
  }
  if (pair1) return 1 * CAT + pair1 * 16 ** 4 + topBits(mask & ~(1 << pair1), 3) * 16;
  return topBits(mask, 5);
}

export function pokerCategory(value: number): HandType {
  const cat = Math.floor(value / CAT);
  if (cat === 8 && value % CAT === 14) return 'royal_flush';
  return HAND_TYPES[cat];
}
