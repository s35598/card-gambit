import { describe, expect, it } from 'vitest';
import { cashOut, GameError, leaveShop, newGame, rerollShop, skipBlind, skipTag, startRound, BASE_HANDS } from './game';
import { BASE_REROLL, rerollCost } from './shop';
import { blindTag, TAG_LIST, WINDFALL_MONEY, type TagId } from './tags';
import type { GameState } from './types';
import { WILDS } from './wildcards';

/** A seed whose Ante 1 Small Blind offers this tag. */
function seedFor(tag: TagId): string {
  for (let i = 0; i < 500; i++) if (blindTag(`TAG-${i}`, 1, 0) === tag) return `TAG-${i}`;
  throw new Error(`no seed for ${tag}`);
}

/** Pretend the current blind was just beaten and we are about to cash out. */
function readyToCashOut(seed: string, tags: TagId[]): GameState {
  const state = startRound(newGame(seed));
  state.round!.score = state.round!.blind.target;
  state.phase = 'cashout';
  state.cashout = [];
  state.tags = tags;
  return state;
}

describe('blind skipping', () => {
  it('gives the same tag for the same seed and blind', () => {
    expect(blindTag('S1', 2, 1)).toBe(blindTag('S1', 2, 1));
    const seen = new Set(Array.from({ length: 200 }, (_, i) => blindTag(`S${i}`, 1, 0)));
    expect(seen.size).toBe(TAG_LIST.length);
  });

  it('skips Small and Big Blinds but never the boss', () => {
    let state = newGame('SKIP-1');
    expect(skipTag(state)).not.toBeNull();
    state = skipBlind(state).state;
    expect(state.blindIndex).toBe(1);
    expect(state.phase).toBe('blind_select');
    state = skipBlind(state).state;
    expect(state.blindIndex).toBe(2);
    expect(skipTag(state)).toBeNull();
    expect(() => skipBlind(state)).toThrow(GameError);
    expect(state.stats.blindsSkipped).toBe(2);
    expect(state.skippedBlinds).toEqual([0, 1]);
  });

  it('gives up the blind reward: no money unless the tag pays it', () => {
    const seed = seedFor('sale');
    const before = newGame(seed);
    const { state, tag } = skipBlind(before);
    expect(tag.id).toBe('sale');
    expect(state.money).toBe(before.money);
    expect(state.tags).toEqual(['sale']);
  });

  it('Windfall pays out at once', () => {
    const before = newGame(seedFor('windfall'));
    const { state } = skipBlind(before);
    expect(state.money).toBe(before.money + WINDFALL_MONEY);
    expect(state.tags ?? []).toEqual([]);
  });

  it('Scholar levels up the most played hand', () => {
    const before = newGame(seedFor('scholar'));
    before.stats.typeCounts = { flush: 3, pair: 1 };
    expect(skipBlind(before).state.handLevels.flush).toBe(2);
  });

  it('Overtime adds a hand to the next blind only', () => {
    const before = newGame('OT');
    before.tags = ['overtime'];
    const round = startRound(before);
    expect(round.round!.handsLeft).toBe(BASE_HANDS + 1);
    expect(round.tags).toEqual([]);
  });
});

describe('shop tags', () => {
  it('Sale halves every price in the next shop, once', () => {
    const plain = cashOut(readyToCashOut('SALE', []));
    const sale = cashOut(readyToCashOut('SALE', ['sale']));
    expect(sale.tags).toEqual([]);
    sale.shop!.items.forEach((item, i) => expect(item.price).toBe(Math.ceil(plain.shop!.items[i].price / 2)));
  });

  it('Joker and Arcana tags add free packs that survive a reroll', () => {
    const state = cashOut(readyToCashOut('PACKS', ['joker_pack', 'arcana_pack']));
    const tagged = state.shop!.items.filter((i) => i.tag);
    expect(tagged.map((i) => [i.id, i.price])).toEqual([
      ['joker_jumbo', 0],
      ['arcana_mega', 0],
    ]);
    state.money = 50;
    const rerolled = rerollShop(state);
    expect(rerolled.shop!.items.filter((i) => i.tag)).toHaveLength(2);
  });

  it('Rare tag adds a rare Wild Card at half price', () => {
    const state = cashOut(readyToCashOut('RARE', ['rare_wild']));
    const item = state.shop!.items.find((i) => i.tag === 'rare_wild');
    expect(item?.kind).toBe('wild');
    if (item?.kind !== 'wild') return;
    expect(WILDS[item.id].rarity).toBe('rare');
    expect(item.price).toBe(Math.ceil(WILDS[item.id].cost / 2));
  });

  it('Reroll tag makes two rerolls free without raising the price after', () => {
    let state = cashOut(readyToCashOut('REROLL', ['free_rerolls']));
    state.money = 0;
    expect(rerollCost(state.shop!, state.wilds)).toBe(0);
    state = rerollShop(state);
    state = rerollShop(state);
    expect(rerollCost(state.shop!, state.wilds)).toBe(BASE_REROLL);
    expect(() => rerollShop(state)).toThrow(GameError);
  });

  it('blind tags wait while shop tags pay out', () => {
    const state = cashOut(readyToCashOut('MIX', ['overtime', 'sale']));
    expect(state.tags).toEqual(['overtime']);
    expect(leaveShop(state).tags).toEqual(['overtime']);
  });
});
