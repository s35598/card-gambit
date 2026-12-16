import { describe, expect, it } from 'vitest';
import { blindInfo } from './blinds';
import { currentBlind, newGame, START_MONEY } from './game';
import type { GameState } from './types';
import { parsePendingRun } from '../game/save';

describe('difficulty', () => {
  it('normal keeps the old targets and money', () => {
    const s = newGame('DIFF-TEST');
    expect(s.difficulty).toBe('normal');
    expect(s.money).toBe(START_MONEY);
    expect(currentBlind(s).target).toBe(blindInfo('DIFF-TEST', 1, 'small').target);
  });

  it('easy lowers targets and adds money, hard raises targets', () => {
    const normal = blindInfo('DIFF-TEST', 3, 'boss').target;
    const easy = newGame('DIFF-TEST', 'standard', 'easy');
    const hard = newGame('DIFF-TEST', 'standard', 'hard');
    expect(easy.money).toBe(START_MONEY + 3);
    expect(hard.money).toBe(START_MONEY);
    expect(blindInfo('DIFF-TEST', 3, 'boss', 'easy').target).toBe(Math.round(normal * 0.75));
    expect(blindInfo('DIFF-TEST', 3, 'boss', 'hard').target).toBe(Math.round(normal * 1.3));
    expect(currentBlind(easy).target).toBe(Math.round(300 * 0.75));
    expect(currentBlind(hard).target).toBe(390);
  });

  it('old saves without difficulty play as normal', () => {
    const old = newGame('DIFF-TEST') as Partial<GameState>;
    delete old.difficulty;
    expect(currentBlind(old as GameState).target).toBe(300);
  });

  it('pending runs carry the difficulty', () => {
    expect(parsePendingRun(JSON.stringify({ seed: 'A', deck: 'gold', difficulty: 'hard' }))?.difficulty).toBe('hard');
    expect(parsePendingRun(JSON.stringify({ seed: 'A', deck: 'gold', difficulty: 'x' }))?.difficulty).toBe('normal');
  });
});
