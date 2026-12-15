import { choose } from './combinatorics';
import { pokerCategory, pokerValue } from './evaluator';
import { HAND_TYPES, type HandType } from './hands';

/** Anything with `next(): number` in [0, 1), e.g. the seeded `Rng`. */
export interface RandomSource {
  next(): number;
}

/** Two hole-card slots per player (0..51 card indices); `null` means dealt at random. */
export type HoleCards = (number | null)[];

export interface EquityInput {
  players: HoleCards[];
  /** Known board cards (0 to 5). */
  board: number[];
  iterations: number;
  rng: RandomSource;
  /** Enumerate every runout instead of sampling when there are at most this many. */
  exactLimit?: number;
}

export interface PlayerEquity {
  /** Share of runouts won outright. */
  win: number;
  /** Share of runouts that end in a split pot this player is part of. */
  tie: number;
  /** Expected share of the pot: wins plus each split divided between its winners. */
  equity: number;
}

export interface EquityResult {
  players: PlayerEquity[];
  trials: number;
  exact: boolean;
  /** Share of trials in which player 1 finishes with each hand, indexed like HAND_TYPES. */
  heroCategories: number[];
}

export const MAX_PLAYERS = 6;
export const EXACT_LIMIT = 50_000;

const CATEGORY_INDEX = Object.fromEntries(HAND_TYPES.map((t, i) => [t, i])) as Record<HandType, number>;

export function validateSetup(players: readonly HoleCards[], board: readonly number[]): void {
  if (players.length < 2 || players.length > MAX_PLAYERS) {
    throw new Error(`Need 2 to ${MAX_PLAYERS} players, got ${players.length}`);
  }
  if (board.length > 5) throw new Error('The board has at most 5 cards');
  const seen = new Set<number>();
  const check = (c: number) => {
    if (!Number.isInteger(c) || c < 0 || c > 51) throw new Error(`Bad card index: ${c}`);
    if (seen.has(c)) throw new Error('The same card is used twice');
    seen.add(c);
  };
  for (const hole of players) {
    if (hole.length !== 2) throw new Error('Each player needs exactly 2 hole-card slots');
    for (const c of hole) if (c !== null) check(c);
  }
  board.forEach(check);
}

/** Cards not in `used`, in index order. */
export function remainingDeck(used: Iterable<number>): number[] {
  const taken = new Set(used);
  const out: number[] = [];
  for (let c = 0; c < 52; c++) if (!taken.has(c)) out.push(c);
  return out;
}

/**
 * Incremental equity calculation: call `step` repeatedly (e.g. from a worker)
 * and read `result()` in between to watch the numbers converge.
 */
export class EquityJob {
  readonly exact: boolean;
  /** Trials this job will run in total (the runout count when exact). */
  readonly total: number;
  private readonly playerCount: number;
  private readonly holes: Int32Array;
  private readonly unknownSlots: number[];
  private readonly deck: Int32Array;
  private readonly board = new Int32Array(5);
  private readonly knownBoard: number;
  private readonly hand = new Int32Array(7);
  private readonly values: Float64Array;
  private readonly wins: Float64Array;
  private readonly ties: Float64Array;
  private readonly shares: Float64Array;
  private readonly cats = new Float64Array(HAND_TYPES.length);
  private readonly combo: Int32Array;
  private trials = 0;

  constructor(players: readonly HoleCards[], board: readonly number[], iterations: number, exactLimit = EXACT_LIMIT) {
    validateSetup(players, board);
    const n = players.length;
    this.playerCount = n;
    this.holes = new Int32Array(n * 2);
    this.unknownSlots = [];
    const used: number[] = [...board];
    players.forEach((hole, p) =>
      hole.forEach((c, s) => {
        this.holes[p * 2 + s] = c ?? -1;
        if (c === null) this.unknownSlots.push(p * 2 + s);
        else used.push(c);
      }),
    );
    this.deck = Int32Array.from(remainingDeck(used));
    board.forEach((c, i) => (this.board[i] = c));
    this.knownBoard = board.length;
    this.values = new Float64Array(n);
    this.wins = new Float64Array(n);
    this.ties = new Float64Array(n);
    this.shares = new Float64Array(n);
    const missing = 5 - board.length;
    const runouts = choose(this.deck.length, missing);
    this.exact = this.unknownSlots.length === 0 && runouts <= exactLimit;
    this.total = this.exact ? runouts : Math.max(1, Math.floor(iterations));
    this.combo = Int32Array.from({ length: missing }, (_, i) => i);
  }

  get done(): boolean {
    return this.trials >= this.total;
  }

  /** Run up to `maxTrials` more trials; returns true once the job is finished. */
  step(maxTrials: number, rng: RandomSource): boolean {
    const end = Math.min(this.total, this.trials + maxTrials);
    if (this.exact) {
      while (this.trials < end) {
        this.enumerateNext();
        this.trials++;
      }
    } else {
      while (this.trials < end) {
        this.sampleNext(rng);
        this.trials++;
      }
    }
    return this.done;
  }

  result(): EquityResult {
    const t = this.trials || 1;
    const players: PlayerEquity[] = [];
    for (let p = 0; p < this.playerCount; p++) {
      players.push({ win: this.wins[p] / t, tie: this.ties[p] / t, equity: this.shares[p] / t });
    }
    return {
      players,
      trials: this.trials,
      exact: this.exact,
      heroCategories: Array.from(this.cats, (c) => c / t),
    };
  }

  private enumerateNext(): void {
    const k = this.combo.length;
    for (let i = 0; i < k; i++) this.board[this.knownBoard + i] = this.deck[this.combo[i]];
    this.score();
    let i = k - 1;
    const n = this.deck.length;
    while (i >= 0 && this.combo[i] === n - k + i) i--;
    if (i < 0) return;
    this.combo[i]++;
    for (let j = i + 1; j < k; j++) this.combo[j] = this.combo[j - 1] + 1;
  }

  private sampleNext(rng: RandomSource): void {
    const deck = this.deck;
    const n = deck.length;
    const unknown = this.unknownSlots.length;
    const need = unknown + 5 - this.knownBoard;
    // Partial Fisher-Yates: the first `need` cards become a uniform random draw.
    for (let i = 0; i < need; i++) {
      const j = i + Math.floor(rng.next() * (n - i));
      const tmp = deck[i];
      deck[i] = deck[j];
      deck[j] = tmp;
    }
    for (let u = 0; u < unknown; u++) this.holes[this.unknownSlots[u]] = deck[u];
    for (let i = this.knownBoard; i < 5; i++) this.board[i] = deck[unknown + i - this.knownBoard];
    this.score();
  }

  private score(): void {
    const { hand, board, holes, values } = this;
    for (let i = 0; i < 5; i++) hand[i + 2] = board[i];
    let best = -1;
    let count = 0;
    for (let p = 0; p < this.playerCount; p++) {
      hand[0] = holes[p * 2];
      hand[1] = holes[p * 2 + 1];
      const v = pokerValue(hand, 7);
      values[p] = v;
      if (v > best) {
        best = v;
        count = 1;
      } else if (v === best) {
        count++;
      }
    }
    this.cats[CATEGORY_INDEX[pokerCategory(values[0])]]++;
    const share = 1 / count;
    for (let p = 0; p < this.playerCount; p++) {
      if (values[p] !== best) continue;
      if (count === 1) this.wins[p]++;
      else this.ties[p]++;
      this.shares[p] += share;
    }
  }
}

/**
 * Win / tie / equity for every player. Enumerates all runouts exactly when every
 * hole card is known and there are few enough of them; otherwise Monte Carlo.
 */
export function simulateEquity({ players, board, iterations, rng, exactLimit }: EquityInput): EquityResult {
  const job = new EquityJob(players, board, iterations, exactLimit);
  job.step(job.total, rng);
  return job.result();
}

/** P(at least one of `outs` cards shows up when `draws` cards come from `unseen`). */
export function outsProbability(outs: number, unseen: number, draws: number): number {
  if (outs <= 0 || draws <= 0) return 0;
  if (outs >= unseen) return 1;
  return 1 - choose(unseen - outs, draws) / choose(unseen, draws);
}

/** Rule of 2 and 4: about 2% per out for each card to come. */
export function ruleOf2And4(outs: number, draws: number): number {
  return Math.min(1, outs * 0.02 * draws);
}

export type Street = 'flop' | 'turn';

export interface OutsResult {
  street: Street;
  /** Where player 1 stands right now against the best opponent. */
  status: 'ahead' | 'tied' | 'behind';
  /** Next cards that put player 1 level or ahead (when behind) or strictly ahead (when tied). */
  outs: number[];
  /** Next cards that put player 1 behind someone (when ahead or tied). */
  dangerCards: number[];
  /** Cards player 1 cannot see: 52 minus their hole cards and the board. */
  unseen: number;
  /** Cards actually left in the deck once every hand is known. */
  live: number;
  /** Chance an out comes next / by the river, counting from player 1's point of view (unseen cards). */
  nextCard: number;
  byRiver: number | null;
  /** Same with every hand face up (only live cards can come). */
  knownNextCard: number;
  knownByRiver: number | null;
  /** Rule of 2 and 4 estimates. */
  rule: { nextCard: number; byRiver: number | null };
}

/**
 * Count player 1's outs on the flop or turn when every hole card is known.
 * An out is a next card that moves player 1 from behind to at least a tie with every opponent.
 */
export function heroOuts(players: readonly HoleCards[], board: readonly number[]): OutsResult {
  validateSetup(players, board);
  if (board.length !== 3 && board.length !== 4) throw new Error('Outs are counted on the flop or the turn');
  if (players.some((h) => h.some((c) => c === null))) throw new Error('Outs need every hole card known');
  const holes = players as readonly (readonly number[])[];
  const street: Street = board.length === 3 ? 'flop' : 'turn';
  const used = [...board, ...holes.flat()];
  const deck = remainingDeck(used);
  const hand = new Int32Array(7);
  const standing = (cards: readonly number[]): number => {
    const n = cards.length + 2;
    for (let i = 0; i < cards.length; i++) hand[i + 2] = cards[i];
    let hero = 0;
    let best = -1;
    holes.forEach((hole, p) => {
      hand[0] = hole[0];
      hand[1] = hole[1];
      const v = pokerValue(hand, n);
      if (p === 0) hero = v;
      else if (v > best) best = v;
    });
    return Math.sign(hero - best);
  };

  const now = standing(board);
  const status = now > 0 ? 'ahead' : now < 0 ? 'behind' : 'tied';
  const outs: number[] = [];
  const dangerCards: number[] = [];
  const next = [...board, 0];
  for (const c of deck) {
    next[board.length] = c;
    const after = standing(next);
    if (status === 'behind' ? after >= 0 : status === 'tied' && after > 0) outs.push(c);
    if (status !== 'behind' && after < 0) dangerCards.push(c);
  }

  const unseen = 52 - 2 - board.length;
  const live = deck.length;
  const draws = street === 'flop' ? 2 : 1;
  const o = outs.length;
  return {
    street,
    status,
    outs,
    dangerCards,
    unseen,
    live,
    nextCard: outsProbability(o, unseen, 1),
    byRiver: draws === 2 ? outsProbability(o, unseen, 2) : null,
    knownNextCard: outsProbability(o, live, 1),
    knownByRiver: draws === 2 ? outsProbability(o, live, 2) : null,
    rule: { nextCard: ruleOf2And4(o, 1), byRiver: draws === 2 ? ruleOf2And4(o, 2) : null },
  };
}

/** Equity needed for a call to break even: what you put in over the pot you could win. */
export function requiredEquity(pot: number, call: number): number {
  const total = pot + call;
  return total > 0 ? call / total : 0;
}

/** Chips won or lost per call on average: win the pot `equity` of the time, lose the call otherwise. */
export function callEV(equity: number, pot: number, call: number): number {
  return equity * pot - (1 - equity) * call;
}
