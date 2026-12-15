import { SUIT_INDEX, type Card } from './cards';
import { choose, forEachCombination, subsets } from './combinatorics';
import { evaluateHand, fastCategory, PRISM_SUIT } from './evaluator';
import { HAND_TYPES, type HandType } from './hands';
import { Rng } from './rng';
import { scoreHand, shortHandsActive } from './scoring';
import type { ScoreContext } from './types';

export interface DrawOddsInput {
  hand: Card[];
  /** Cards that would be discarded (and replaced from the draw pile). */
  discardIds: string[];
  drawPile: Card[];
  handSize: number;
  shortHands?: boolean;
}

export interface DrawOdds {
  exact: boolean;
  /** Number of equally likely draws enumerated, or Monte Carlo samples. */
  outcomes: number;
  draws: number;
  /** P(best hand is exactly type t), indexed like HAND_TYPES. */
  exactly: number[];
  /** P(best hand is type t or better). */
  atLeast: number[];
  /** Best hand in the current full hand (before discarding). */
  currentType: HandType;
}

export interface OddsOptions {
  /** Enumerate exactly when there are at most this many possible draws. */
  maxExact?: number;
  samples?: number;
  seed?: number;
}

function suitCode(card: Card): number {
  return card.enhancement === 'prism' ? PRISM_SUIT : SUIT_INDEX[card.suit];
}

/**
 * Probability of holding each hand type after discarding `discardIds` and
 * drawing back up to `handSize` from the (known, unordered) draw pile.
 * Every k-subset of the draw pile is equally likely, so when C(n, k) is small
 * enough we enumerate all of them exactly; otherwise we Monte Carlo sample.
 */
export function drawOdds(input: DrawOddsInput, opts: OddsOptions = {}): DrawOdds {
  const { hand, drawPile, handSize } = input;
  const shortHands = !!input.shortHands;
  const maxExact = opts.maxExact ?? 400_000;
  const samples = opts.samples ?? 60_000;
  const discard = new Set(input.discardIds);
  const kept = hand.filter((c) => !discard.has(c.id));
  const n = drawPile.length;
  const draws = Math.min(Math.max(0, handSize - kept.length), n);

  const total = kept.length + draws;
  const ranks = new Int32Array(total);
  const suits = new Int32Array(total);
  kept.forEach((c, i) => {
    ranks[i] = c.rank;
    suits[i] = suitCode(c);
  });
  const pileRanks = Int32Array.from(drawPile, (c) => c.rank);
  const pileSuits = Int32Array.from(drawPile, suitCode);
  const tally = new Float64Array(HAND_TYPES.length);
  const base = kept.length;

  const currentType = HAND_TYPES[fastCategory(hand.map((c) => c.rank), hand.map(suitCode), hand.length, shortHands)];

  let exact = true;
  let outcomes = 0;
  const combos = choose(n, draws);
  if (combos <= maxExact) {
    forEachCombination(n, draws, (idx) => {
      for (let j = 0; j < draws; j++) {
        ranks[base + j] = pileRanks[idx[j]];
        suits[base + j] = pileSuits[idx[j]];
      }
      tally[fastCategory(ranks, suits, total, shortHands)]++;
      outcomes++;
    });
  } else {
    exact = false;
    const rng = new Rng(opts.seed ?? 0x5eed);
    const order = Int32Array.from({ length: n }, (_, i) => i);
    for (let s = 0; s < samples; s++) {
      for (let j = 0; j < draws; j++) {
        const pick = j + rng.int(n - j);
        const tmp = order[j];
        order[j] = order[pick];
        order[pick] = tmp;
        ranks[base + j] = pileRanks[order[j]];
        suits[base + j] = pileSuits[order[j]];
      }
      tally[fastCategory(ranks, suits, total, shortHands)]++;
    }
    outcomes = samples;
  }

  const exactly = Array.from(tally, (t) => t / outcomes);
  const atLeast = new Array<number>(exactly.length).fill(0);
  let acc = 0;
  for (let t = exactly.length - 1; t >= 0; t--) {
    acc += exactly[t];
    atLeast[t] = Math.min(1, acc);
  }
  return { exact, outcomes, draws, exactly, atLeast, currentType };
}

export interface BestPlay {
  ids: string[];
  type: HandType;
  score: number;
}

/** Score of the best poker hand inside `cards`, played with everything else held. */
export function bestPlay(cards: Card[], ctx: ScoreContext, rng: Rng): BestPlay {
  const evaluation = evaluateHand(cards, { shortHands: shortHandsActive(ctx) });
  const played = evaluation.scoring;
  const set = new Set(played);
  const held = cards.filter((c) => !set.has(c));
  const result = scoreHand(ctx, played, held, rng);
  return { ids: played.map((c) => c.id), type: evaluation.type, score: result.total };
}

export interface DiscardOption {
  discardIds: string[];
  /** Expected score of the best hand you could play after the redraw. */
  ev: number;
  /** Probability that hand alone reaches the remaining target. */
  pBeat: number;
}

export interface DiscardAdvice {
  playNow: BestPlay;
  playNowBeats: boolean;
  options: DiscardOption[];
  best: DiscardOption | null;
  samples: number;
  evaluated: number;
}

export interface DiscardInput {
  hand: Card[];
  drawPile: Card[];
  handSize: number;
  ctx: ScoreContext;
  /** Points still needed to clear the blind. */
  needed: number;
  maxDiscard?: number;
}

/**
 * For every possible discard (1-5 cards), estimate the expected score of the
 * best hand available after redrawing. Uses common random numbers: every
 * candidate sees the same sampled draw orders, which makes the comparison
 * between candidates far less noisy than independent sampling.
 */
export function suggestDiscards(input: DiscardInput, opts: { samples?: number; seed?: number; top?: number } = {}): DiscardAdvice {
  const { hand, drawPile, handSize, ctx, needed } = input;
  const samples = opts.samples ?? 120;
  const rng = new Rng(opts.seed ?? 0xd15c);
  const scoreRng = new Rng(1);
  const playNow = bestPlay(hand, ctx, scoreRng);

  const maxDiscard = Math.min(input.maxDiscard ?? 5, hand.length);
  const n = drawPile.length;
  const maxDraw = Math.min(n, handSize);
  const orders: Card[][] = [];
  for (let s = 0; s < samples; s++) {
    const idx = Array.from({ length: n }, (_, i) => i);
    const out: Card[] = [];
    for (let j = 0; j < maxDraw; j++) {
      const pick = j + rng.int(n - j);
      [idx[j], idx[pick]] = [idx[pick], idx[j]];
      out.push(drawPile[idx[j]]);
    }
    orders.push(out);
  }

  const options: DiscardOption[] = [];
  if (n > 0 && maxDiscard > 0) {
    for (const subset of subsets(hand, 1, maxDiscard)) {
      const drop = new Set(subset);
      const kept = hand.filter((c) => !drop.has(c));
      const draws = Math.min(Math.max(0, handSize - kept.length), n);
      let sum = 0;
      let beats = 0;
      for (let s = 0; s < samples; s++) {
        const next = kept.concat(orders[s].slice(0, draws));
        scoreRng.state = s + 1;
        const score = bestPlay(next, ctx, scoreRng).score;
        sum += score;
        if (score >= needed) beats++;
      }
      options.push({ discardIds: subset.map((c) => c.id), ev: sum / samples, pBeat: beats / samples });
    }
  }
  options.sort((a, b) => b.ev - a.ev || a.discardIds.length - b.discardIds.length);
  return {
    playNow,
    playNowBeats: playNow.score >= needed,
    options: options.slice(0, opts.top ?? 5),
    best: options[0] ?? null,
    samples,
    evaluated: options.length,
  };
}

/** Classic "outs" helpers used by the in-game lab and the learning page. */
export function hitProbability(outs: number, unseen: number, draws: number): number {
  if (outs <= 0) return 0;
  return 1 - choose(unseen - outs, draws) / choose(unseen, draws);
}
