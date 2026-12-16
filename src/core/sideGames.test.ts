import { describe, expect, it } from 'vitest';
import { cashOut, GameError, leaveShop, newGame, playSideGame, rerollShop, startRound } from './game';
import {
  diceWinChance,
  maxStake,
  returnToPlayer,
  sideGameBlockReason,
  sidePlaysLeft,
  slotReturn,
  STAKE_CEILING,
  type DiceBet,
} from './sideGames';
import type { GameState } from './types';

function inShop(seed: string, money = 20, ante = 1): GameState {
  const round = startRound(newGame(seed));
  round.round!.score = round.round!.blind.target;
  round.phase = 'cashout';
  round.cashout = [];
  const shop = cashOut(round);
  return { ...shop, money, ante };
}

describe('side game odds', () => {
  it('every bet loses money on average, but not absurdly', () => {
    for (const bet of ['under', 'seven', 'over'] as DiceBet[]) {
      const rtp = returnToPlayer('dice', bet);
      expect(rtp).toBeLessThan(0.9);
      expect(rtp).toBeGreaterThan(0.75);
    }
    const slots = returnToPlayer('slots');
    expect(slots).toBeLessThan(0.9);
    expect(slots).toBeGreaterThan(0.75);
  });

  it('dice chances match 2d6', () => {
    expect(diceWinChance('seven')).toBeCloseTo(6 / 36);
    expect(diceWinChance('under')).toBeCloseTo(15 / 36);
    expect(diceWinChance('over')).toBeCloseTo(15 / 36);
  });

  it('slot lines pay as listed', () => {
    expect(slotReturn(['seven', 'seven', 'seven'])).toBe(77);
    expect(slotReturn(['cherry', 'cherry', 'cherry'])).toBe(5);
    expect(slotReturn(['cherry', 'bell', 'cherry'])).toBe(1);
    expect(slotReturn(['skull', 'skull', 'skull'])).toBe(0);
    expect(slotReturn(['bell', 'bar', 'seven'])).toBe(0);
  });

  it('caps the stake by ante', () => {
    expect(maxStake(1)).toBe(5);
    expect(maxStake(4)).toBe(11);
    expect(maxStake(30)).toBe(STAKE_CEILING);
  });

  it('a simulated run of plays drains money', () => {
    let net = 0;
    for (let i = 0; i < 2000; i++) {
      const s = inShop(`SIDE-SIM-${i}`, 50, 1);
      const game = i % 2 ? 'dice' : 'slots';
      net += playSideGame(s, game, 5, 'over').state.money - 50;
    }
    expect(net).toBeLessThan(0);
  });
});

describe('playing a side game', () => {
  it('moves the stake and payout and records the result', () => {
    const s = inShop('SIDE-1', 20);
    const { state, outcome } = playSideGame(s, 'dice', 4, 'under');
    expect(outcome.dice).toHaveLength(2);
    expect(state.money).toBe(20 - 4 + outcome.payout);
    expect(outcome.payout === 0 || outcome.payout === 8).toBe(true);
    expect(state.shop!.sideGame).toEqual(outcome);
    expect(state.stats.sideGamesPlayed).toBe(1);
    expect(state.stats.sideGameNet).toBe(outcome.payout - 4);
    // Side winnings are not "earned" money for interest-free stats / achievements.
    expect(state.stats.moneyEarned).toBe(s.stats.moneyEarned);
  });

  it('is deterministic for a seed and shop', () => {
    const s = inShop('SIDE-2', 20);
    expect(playSideGame(s, 'slots', 3).outcome).toEqual(playSideGame(s, 'slots', 3).outcome);
  });

  it('allows one play per shop, also after a reroll', () => {
    const s = inShop('SIDE-3', 30);
    const after = playSideGame(s, 'slots', 2).state;
    expect(sidePlaysLeft(after)).toBe(0);
    expect(() => playSideGame(after, 'dice', 2)).toThrow(GameError);
    const rerolled = rerollShop({ ...after, money: 30 });
    expect(sidePlaysLeft(rerolled)).toBe(0);
    expect(rerolled.shop!.sideGame).toEqual(after.shop!.sideGame);
  });

  it('opens again in the next shop', () => {
    const s = inShop('SIDE-4', 30);
    const played = playSideGame(s, 'dice', 2).state;
    let next = startRound(leaveShop(played));
    next.round!.score = next.round!.blind.target;
    next.phase = 'cashout';
    next.cashout = [];
    next = cashOut(next);
    expect(sidePlaysLeft(next)).toBe(1);
    expect(next.shop!.sideGame).toBeFalsy();
  });

  it('refuses bad stakes', () => {
    const s = inShop('SIDE-5', 3);
    expect(sideGameBlockReason(s, 0)).not.toBeNull();
    expect(sideGameBlockReason(s, 4)).not.toBeNull(); // more than you have
    expect(sideGameBlockReason({ ...s, money: 50 }, 6)).not.toBeNull(); // over the ante cap
    expect(sideGameBlockReason(s, 3)).toBeNull();
    expect(sideGameBlockReason({ ...s, phase: 'blind_select' }, 1)).not.toBeNull();
  });
});
