import { t } from '../i18n/lang';
import { streamRng, type Rng } from './rng';
import type { GameState } from './types';

/**
 * Back-room side games in the shop: a dice table and a slot machine.
 *
 * Both are house games: on average they return about 83% of the stake, so they
 * cost money in the long run and can only swing a run, never fuel it. You get
 * one play per shop and the stake is capped by the ante.
 */

export type SideGameId = 'dice' | 'slots';
export type DiceBet = 'under' | 'seven' | 'over';
export type SlotSymbol = 'cherry' | 'bell' | 'bar' | 'seven' | 'skull';

/** Side game plays allowed in a single shop visit (rerolls do not refresh it). */
export const SIDE_PLAYS_PER_SHOP = 1;
export const MIN_STAKE = 1;
/** Hard ceiling on a stake, also in Endless. */
export const STAKE_CEILING = 25;

/** Largest bet the house takes at this ante: $5 at Ante 1, +$2 per ante, at most $25. */
export function maxStake(ante: number): number {
  return Math.min(STAKE_CEILING, 3 + 2 * Math.max(1, ante));
}

/* ---------- Dice ---------- */

/** Total paid back (stake included) for a winning dice bet. */
export const DICE_RETURN: Record<DiceBet, number> = { under: 2, over: 2, seven: 5 };

export function diceWins(bet: DiceBet, total: number): boolean {
  if (bet === 'under') return total < 7;
  if (bet === 'over') return total > 7;
  return total === 7;
}

/** Chance a dice bet wins (2d6). */
export function diceWinChance(bet: DiceBet): number {
  let wins = 0;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (diceWins(bet, a + b)) wins++;
  return wins / 36;
}

/* ---------- Slots ---------- */

/** Weight of each symbol on every reel (16 stops). */
export const SLOT_WEIGHTS: Record<SlotSymbol, number> = { cherry: 6, bell: 4, bar: 3, seven: 1, skull: 2 };
export const SLOT_SYMBOLS = Object.keys(SLOT_WEIGHTS) as SlotSymbol[];

/** Total paid back (stake included) for three of a kind. Skulls pay nothing. */
export const SLOT_TRIPLE_RETURN: Partial<Record<SlotSymbol, number>> = { seven: 77, bar: 20, bell: 10, cherry: 5 };
/** Exactly two cherries anywhere: stake back. */
export const SLOT_TWO_CHERRY_RETURN = 1;

/** Return multiplier (stake included) for a slot line. */
export function slotReturn(reels: readonly SlotSymbol[]): number {
  const [a, b, c] = reels;
  if (a === b && b === c) return SLOT_TRIPLE_RETURN[a] ?? 0;
  const cherries = reels.filter((s) => s === 'cherry').length;
  return cherries === 2 ? SLOT_TWO_CHERRY_RETURN : 0;
}

function spinReel(rng: Rng): SlotSymbol {
  return rng.weighted(SLOT_SYMBOLS, SLOT_SYMBOLS.map((s) => SLOT_WEIGHTS[s]));
}

/* ---------- Expected value ---------- */

/** Long-run share of the stake paid back (below 1: the house wins). */
export function returnToPlayer(game: SideGameId, bet: DiceBet = 'over'): number {
  if (game === 'dice') return diceWinChance(bet) * DICE_RETURN[bet];
  const total = SLOT_SYMBOLS.reduce((n, s) => n + SLOT_WEIGHTS[s], 0);
  let rtp = 0;
  for (const a of SLOT_SYMBOLS)
    for (const b of SLOT_SYMBOLS)
      for (const c of SLOT_SYMBOLS) {
        const p = (SLOT_WEIGHTS[a] * SLOT_WEIGHTS[b] * SLOT_WEIGHTS[c]) / total ** 3;
        rtp += p * slotReturn([a, b, c]);
      }
  return rtp;
}

/* ---------- Playing ---------- */

export interface SideGameOutcome {
  game: SideGameId;
  stake: number;
  /** Money paid back, stake included (0 = lost the stake). */
  payout: number;
  bet?: DiceBet;
  dice?: [number, number];
  reels?: [SlotSymbol, SlotSymbol, SlotSymbol];
}

export function sidePlaysLeft(state: GameState): number {
  return Math.max(0, SIDE_PLAYS_PER_SHOP - (state.shop?.sidePlays ?? 0));
}

export function sideGameBlockReason(state: GameState, stake: number): string | null {
  if (state.phase !== 'shop' || !state.shop) return t('The shop is closed.');
  if (state.packOffer) return t('Finish opening your pack first.');
  if (sidePlaysLeft(state) <= 0) return t('One side game per shop. Come back after the next blind.');
  if (!Number.isInteger(stake) || stake < MIN_STAKE) return t('Bet at least ${n}.', { n: MIN_STAKE });
  if (stake > maxStake(state.ante)) return t('The house takes at most ${n} at this ante.', { n: maxStake(state.ante) });
  if (stake > state.money) return t('You do not have ${n}.', { n: stake });
  return null;
}

/** Rolls the outcome. Deterministic per seed and shop, like everything else in a run. */
export function rollSideGame(state: GameState, game: SideGameId, stake: number, bet: DiceBet = 'over'): SideGameOutcome {
  const rng = streamRng(state.seed, 'side', game, state.ante, state.blindIndex, state.endless ? 1 : 0, state.shop?.sidePlays ?? 0);
  if (game === 'dice') {
    const dice: [number, number] = [rng.range(1, 6), rng.range(1, 6)];
    const payout = diceWins(bet, dice[0] + dice[1]) ? stake * DICE_RETURN[bet] : 0;
    return { game, stake, payout, bet, dice };
  }
  const reels: [SlotSymbol, SlotSymbol, SlotSymbol] = [spinReel(rng), spinReel(rng), spinReel(rng)];
  return { game, stake, payout: stake * slotReturn(reels), reels };
}

export function outcomeNet(o: SideGameOutcome): number {
  return o.payout - o.stake;
}

/** Names of the winning line, for the result banner. */
export function slotLineName(reels: readonly SlotSymbol[]): string | null {
  const [a, b, c] = reels;
  if (a === b && b === c && SLOT_TRIPLE_RETURN[a]) {
    if (a === 'seven') return t('JACKPOT! Three 7s');
    return t('Three {symbol}', { symbol: slotSymbolName(a) });
  }
  if (reels.filter((s) => s === 'cherry').length === 2) return t('Two cherries');
  return null;
}

export function slotSymbolName(s: SlotSymbol): string {
  const names: Record<SlotSymbol, string> = {
    cherry: t('Cherries'),
    bell: t('Bells'),
    bar: t('Bars'),
    seven: t('7s'),
    skull: t('Skulls'),
  };
  return names[s];
}
