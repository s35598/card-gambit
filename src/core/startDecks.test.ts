import { describe, expect, it } from 'vitest';
import { START_DECK_LIST, startDeckOf } from './decks';
import { BASE_DISCARDS, cashOut, newGame, playHand, rerollShop, START_MONEY, startRound } from './game';
import { generateShop } from './shop';
import type { GameState } from './types';
import { WILDS } from './wildcards';
import { parsePendingRun } from '../game/save';

function firstShop(state: GameState): GameState {
  const s = startRound(state);
  s.round!.blind.target = 1;
  return cashOut(playHand(s, [s.round!.hand[0]]).state);
}

const isRare = (id: keyof typeof WILDS) => WILDS[id].rarity === 'rare' || WILDS[id].rarity === 'legendary';

describe('starting decks', () => {
  it('offers five decks and defaults to Standard', () => {
    expect(START_DECK_LIST.map((d) => d.id)).toEqual(['standard', 'red', 'gold', 'half', 'ghost']);
    const s = newGame('DECKS');
    expect(s.startDeck).toBe('standard');
    expect(s.deck).toHaveLength(52);
    expect(s.money).toBe(START_MONEY);
  });

  it('Red Deck gives +1 discard every round', () => {
    expect(startRound(newGame('RED', 'red')).round!.discardsLeft).toBe(BASE_DISCARDS + 1);
    expect(startRound(newGame('RED', 'standard')).round!.discardsLeft).toBe(BASE_DISCARDS);
  });

  it('Gold Deck starts with +$10', () => {
    expect(newGame('GOLD', 'gold').money).toBe(START_MONEY + 10);
  });

  it('Half Deck has 26 cards of two suits and is playable', () => {
    const s = newGame('HALF', 'half');
    expect(s.deck).toHaveLength(26);
    expect(new Set(s.deck.map((c) => c.suit))).toEqual(new Set(['S', 'H']));
    expect(new Set(s.deck.map((c) => c.id)).size).toBe(26);
    const r = startRound(s);
    expect(r.round!.hand).toHaveLength(8);
    expect(r.round!.drawPile).toHaveLength(18);
  });

  it('Ghost Deck: the first shop always has a rare Wild Card', () => {
    for (const seed of ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8', 'B2DFM']) {
      const shop = firstShop(newGame(seed, 'ghost')).shop!;
      const wilds = shop.items.filter((i) => i.kind === 'wild');
      expect(wilds.some((w) => w.kind === 'wild' && isRare(w.id))).toBe(true);
      expect(new Set(wilds.map((i) => i.id)).size).toBe(wilds.length);
    }
  });

  it('Ghost Deck only changes the first shop', () => {
    const seed = 'GHOST-LATER';
    const ghost = newGame(seed, 'ghost');
    ghost.ante = 2;
    const plain = newGame(seed);
    plain.ante = 2;
    expect(firstShop(ghost).shop!.items).toEqual(firstShop(plain).shop!.items);
    // Rerolling the first shop is an ordinary reroll.
    const first = firstShop(newGame(seed, 'ghost'));
    first.money = 100;
    const rerolled = rerollShop(first).shop!;
    const packs = first.shop!.items.filter((it) => it.kind === 'pack');
    expect(rerolled.items).toEqual(generateShop(seed, 1, 0, 1, first.wilds, first.stats.typeCounts, { keepPacks: packs }).items);
  });

  it('old saves without a deck field load as Standard', () => {
    const old = newGame('OLD') as Partial<GameState>;
    delete old.startDeck;
    expect(startDeckOf(old as GameState).id).toBe('standard');
    expect(startRound(old as GameState).round!.discardsLeft).toBe(BASE_DISCARDS);
  });

  it('pending runs carry the deck and accept the old bare-seed format', () => {
    expect(parsePendingRun(JSON.stringify({ seed: 'ABCD-1234', deck: 'gold' }))).toEqual({ seed: 'ABCD-1234', deck: 'gold', difficulty: 'normal' });
    expect(parsePendingRun(JSON.stringify({ seed: 'ABCD-1234', deck: 'nope' }))).toEqual({ seed: 'ABCD-1234', deck: 'standard', difficulty: 'normal' });
    expect(parsePendingRun('NEON-7Q2K')).toEqual({ seed: 'NEON-7Q2K', deck: 'standard', difficulty: 'normal' });
    expect(parsePendingRun('12345')).toEqual({ seed: '12345', deck: 'standard', difficulty: 'normal' });
    expect(parsePendingRun(null)).toBeNull();
  });
});
