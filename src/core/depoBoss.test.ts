import { describe, expect, it } from 'vitest';
import { BOSSES, bossForAnte, bossRuleText } from './blinds';
import { discardCards, newGame, playHand, startRound } from './game';
import type { GameState, WildInstance } from './types';

function forceDepo(seed: string, wilds: WildInstance[] = []): GameState {
  let s = newGame(seed);
  s.wilds = wilds;
  s.ante = 2;
  s.blindIndex = 2;
  s = startRound(s);
  s.round!.blind = {
    ...s.round!.blind,
    boss: 'depo_canavari',
    name: BOSSES.depo_canavari.name,
  };
  s.round!.freeDiscardAvailable = true;
  return s;
}

describe('Depo Canavarı', () => {
  it('is named Depo Canavarı with Inventory Check rules', () => {
    expect(BOSSES.depo_canavari.name).toBe('Depo Canavarı');
    expect(BOSSES.depo_canavari.hasPortrait).toBe(true);
    expect(bossRuleText({ boss: 'depo_canavari' })).toMatch(/inventory check/i);
    expect(bossRuleText({ boss: 'depo_canavari' })).toMatch(/shelved|free discard/i);
  });

  it('does not appear before ante 2', () => {
    for (const seed of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'DEPO-1', 'DEPO-2']) {
      expect(bossForAnte(seed, 1)).not.toBe('depo_canavari');
    }
  });

  it('can appear from ante 2 onward', () => {
    const found = ['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'DA', 'DB', 'DC', 'DD', 'DE', 'DF'].some((seed) =>
      [2, 3, 4, 5, 6, 7].some((ante) => bossForAnte(seed, ante) === 'depo_canavari'),
    );
    expect(found).toBe(true);
  });

  it('grants one free discard per hand without spending discardsLeft', () => {
    const s = forceDepo('DEPO-FREE');
    const before = s.round!.discardsLeft;
    expect(s.round!.freeDiscardAvailable).toBe(true);
    const next = discardCards(s, [s.round!.hand[0]]);
    expect(next.round!.discardsLeft).toBe(before);
    expect(next.round!.freeDiscardAvailable).toBe(false);

    const paid = discardCards(next, [next.round!.hand[0]]);
    expect(paid.round!.discardsLeft).toBe(before - 1);
  });

  it('shelves non-scoring kickers to the bottom of the draw pile', () => {
    const s = forceDepo('DEPO-SHELF');
    s.round!.blind.target = 1e9;
    // Play five cards; for a high-card hand only one scores.
    const ids = s.round!.hand.slice(0, 5);
    const beforePile = [...s.round!.drawPile];
    const report = playHand(s, ids);
    expect(report.outcome).toBe('continue');
    const scoring = new Set(report.result.scoringIds);
    const kickers = ids.filter((id) => !scoring.has(id));
    expect(kickers.length).toBeGreaterThan(0);
    const pile = report.state.round!.drawPile;
    // Shelved kickers are at the end of the pile (and were not in the prior pile).
    for (const id of kickers) {
      expect(pile).toContain(id);
      expect(beforePile).not.toContain(id);
    }
    const tail = pile.slice(-kickers.length);
    expect(new Set(tail)).toEqual(new Set(kickers));
  });

  it('refreshes the free discard after a continuing hand', () => {
    let s = forceDepo('DEPO-REFRESH');
    s = discardCards(s, [s.round!.hand[0]]);
    expect(s.round!.freeDiscardAvailable).toBe(false);
    s.round!.blind.target = 1e9;
    const report = playHand(s, [s.round!.hand[0]]);
    expect(report.outcome).toBe('continue');
    expect(report.state.round!.freeDiscardAvailable).toBe(true);
  });
});
