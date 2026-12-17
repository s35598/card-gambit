import { describe, expect, it } from 'vitest';
import { bossForAnte, FINAL_ANTE } from './blinds';
import { cashOut, continueEndless, leaveShop, newGame, nextBlind, playHand, startRound, willRetryBlind } from './game';
import type { GameState } from './types';

function atFinalBoss(seed: string, withPhoenix: boolean): GameState {
  const s = newGame(seed);
  s.ante = FINAL_ANTE;
  s.blindIndex = 2;
  if (withPhoenix) s.wilds.push({ uid: 'p', id: 'ashen_phoenix', counter: 0 });
  return startRound(s);
}

describe('Ashen Phoenix on the final boss', () => {
  it('beating the final showdown still wins the run', () => {
    const s = atFinalBoss('FINAL-WIN', true);
    expect(s.round!.blind.boss).toBe(bossForAnte('FINAL-WIN', FINAL_ANTE));
    s.round!.blind.target = 1;
    const report = playHand(s, [s.round!.hand[0]]);
    expect(report.outcome).toBe('won');
    expect(willRetryBlind(report.state)).toBe(false);
    const after = cashOut(report.state);
    expect(after.phase).toBe('victory');
    expect(after.wilds.some((w) => w.id === 'ashen_phoenix')).toBe(true);
  });

  it('surviving the final showdown with the phoenix is not a victory', () => {
    const s = atFinalBoss('B2DFM', true);
    s.round!.blind.target = 87_500;
    s.round!.score = 15;
    s.round!.handsLeft = 1;
    const report = playHand(s, [s.round!.hand[0]]);
    expect(report.outcome).toBe('saved');
    expect(report.state.notice).toMatch(/final boss still stands/);
    expect(report.state.wilds).toHaveLength(0);
    // The cashout already previews the same boss as the next blind.
    expect(willRetryBlind(report.state)).toBe(true);
    expect(nextBlind(report.state).boss).toBe(s.round!.blind.boss);

    const shop = cashOut(report.state);
    expect(shop.phase).toBe('shop');
    expect(shop.retryBlind).toBe(true);
    expect(nextBlind(shop).boss).toBe(s.round!.blind.boss);
    expect(() => continueEndless(shop)).toThrow();

    const again = leaveShop(shop);
    expect(again.phase).toBe('blind_select');
    expect(again.ante).toBe(FINAL_ANTE);
    expect(again.blindIndex).toBe(2);
    expect(again.retryBlind).toBe(false);

    const rematch = startRound(again);
    expect(rematch.round!.blind.boss).toBe(s.round!.blind.boss);
    rematch.round!.blind.target = 1;
    const win = playHand(rematch, [rematch.round!.hand[0]]);
    expect(cashOut(win.state).phase).toBe('victory');
  });

  it('losing the rematch without a phoenix ends the run', () => {
    const s = atFinalBoss('FINAL-LOSE', true);
    s.round!.blind.target = 1e9;
    s.round!.handsLeft = 1;
    const again = leaveShop(cashOut(playHand(s, [s.round!.hand[0]]).state));
    const rematch = startRound(again);
    rematch.round!.blind.target = 1e9;
    rematch.round!.handsLeft = 1;
    const lost = playHand(rematch, [rematch.round!.hand[0]]);
    expect(lost.outcome).toBe('lost');
    expect(lost.state.phase).toBe('game_over');
  });

  it('a phoenix save on an ordinary blind still moves on', () => {
    const s = newGame('ORDINARY');
    s.wilds.push({ uid: 'p', id: 'ashen_phoenix', counter: 0 });
    const r = startRound(s);
    r.round!.blind.target = 1e9;
    r.round!.handsLeft = 1;
    const shop = cashOut(playHand(r, [r.round!.hand[0]]).state);
    expect(shop.retryBlind).toBeFalsy();
    expect(leaveShop(shop).blindIndex).toBe(1);
  });
});
