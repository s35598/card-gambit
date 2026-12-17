import { eventChoices } from './events';
import { chooseEvent, dismissEvent } from './game';
import { describe, expect, it } from 'vitest';
import { blindInfo, bossForAnte } from './blinds';
import {
  BASE_HAND_SIZE,
  buyItem,
  cashOut,
  discardCards,
  GameError,
  handCards,
  leaveShop,
  newGame,
  playHand,
  reorderHand,
  sellWild,
  startRound,
  applyConsumable,
} from './game';
import { bestPlay } from './odds';
import { nextBlind, scoreContext, serviceOffer } from './game';
import { Rng } from './rng';
import type { GameState } from './types';

function playBest(state: GameState) {
  const best = bestPlay(handCards(state), scoreContext(state), new Rng(1));
  return playHand(state, best.ids);
}

describe('run flow', () => {
  it('is deterministic for a seed', () => {
    const a = startRound(newGame('SEED-1234'));
    const b = startRound(newGame('SEED-1234'));
    const c = startRound(newGame('SEED-9999'));
    expect(a.round!.hand).toEqual(b.round!.hand);
    expect(a.round!.hand).not.toEqual(c.round!.hand);
    expect(a.round!.hand).toHaveLength(BASE_HAND_SIZE);
    expect(bossForAnte('SEED-1234', 3)).toBe(bossForAnte('SEED-1234', 3));
  });

  it('never repeats a boss in consecutive antes and has no separate final boss', () => {
    for (const seed of ['A', 'B', 'C', 'D']) {
      for (let ante = 2; ante < 14; ante++) expect(bossForAnte(seed, ante)).not.toBe(bossForAnte(seed, ante - 1));
      expect(bossForAnte(seed, 8)).not.toBe('the_house');
      expect(blindInfo(seed, 8, 'boss').reward).toBe(8);
      expect(blindInfo(seed, 7, 'boss').reward).toBe(5);
    }
  });

  it('blind targets escalate', () => {
    let prev = 0;
    for (let ante = 1; ante <= 10; ante++) {
      const small = blindInfo('X', ante, 'small').target;
      expect(small).toBeGreaterThan(prev);
      expect(blindInfo('X', ante, 'big').target).toBeGreaterThan(small);
      prev = small;
    }
  });

  it('discarding draws back up to hand size and consumes a discard', () => {
    const s = startRound(newGame('DISCARD'));
    const ids = s.round!.hand.slice(0, 3);
    const next = discardCards(s, ids);
    expect(next.round!.hand).toHaveLength(BASE_HAND_SIZE);
    expect(next.round!.discardsLeft).toBe(s.round!.discardsLeft - 1);
    expect(next.round!.hand.some((id) => ids.includes(id))).toBe(false);
    expect(s.round!.hand).toContain(ids[0]);
  });

  it('rejects invalid plays', () => {
    const s = startRound(newGame('INVALID'));
    expect(() => playHand(s, [])).toThrow(GameError);
    expect(() => playHand(s, s.round!.hand.slice(0, 6))).toThrow(GameError);
    expect(() => playHand(s, ['nope'])).toThrow(GameError);
  });

  it('reordering keeps the same cards', () => {
    const s = startRound(newGame('ORDER'));
    const reversed = [...s.round!.hand].reverse();
    expect(reorderHand(s, reversed).round!.hand).toEqual(reversed);
    expect(reorderHand(s, reversed.slice(1))).toBe(s);
  });

  it('plays through a blind, cashes out with interest, shops and advances', () => {
    let s = startRound(newGame('FLOW'));
    s.round!.blind.target = 1;
    const report = playHand(s, [s.round!.hand[0]]);
    expect(report.outcome).toBe('won');
    s = report.state;
    expect(s.phase).toBe('cashout');
    const lines = s.cashout!;
    expect(lines.find((l) => l.label.includes('cleared'))!.amount).toBe(3);
    expect(lines.find((l) => l.label.includes('Unused hands'))!.amount).toBe(3);
    const before = s.money;
    s = cashOut(s);
    expect(s.money).toBe(before + lines.reduce((a, l) => a + l.amount, 0));
    expect(s.phase).toBe('shop');
    expect(s.shop!.items.length).toBeGreaterThan(0);
    s = leaveShop(s);
    expect(s.phase).toBe('blind_select');
    expect(s.blindIndex).toBe(1);
  });

  it('loses when out of hands, unless the Ashen Phoenix is owned', () => {
    let s = startRound(newGame('LOSE'));
    s.round!.blind.target = 1e9;
    s.round!.handsLeft = 1;
    expect(playHand(s, [s.round!.hand[0]]).outcome).toBe('lost');

    s = newGame('LOSE');
    s.wilds.push({ uid: 'p', id: 'ashen_phoenix', counter: 0 });
    s = startRound(s);
    s.round!.blind.target = 1e9;
    s.round!.handsLeft = 1;
    const saved = playHand(s, [s.round!.hand[0]]);
    expect(saved.outcome).toBe('saved');
    expect(saved.state.wilds).toHaveLength(0);
    expect(saved.state.phase).toBe('cashout');
  });

  it('spectral dealer returns one weak hand per round', () => {
    let s = newGame('GHOST');
    s.wilds.push({ uid: 'g', id: 'spectral_dealer', counter: 0 });
    s = startRound(s);
    s.round!.blind.target = 1e6;
    const first = playHand(s, [s.round!.hand[0]]);
    expect(first.spectral).toBe(true);
    expect(first.state.round!.handsLeft).toBe(s.round!.handsLeft);
    const second = playHand(first.state, [first.state.round!.hand[0]]);
    expect(second.spectral).toBe(false);
    expect(second.state.round!.handsLeft).toBe(s.round!.handsLeft - 1);
  });

  it('shop purchases, services, playbooks and selling', () => {
    let s = newGame('SHOP');
    s.phase = 'shop';
    s.money = 100;
    s.shop = {
      rerolls: 0,
      anteSpecialIndex: null,
      items: [
        { kind: 'wild', id: 'copper_charm', price: 3, sold: false },
        { kind: 'consumable', id: 'playbook:flush', price: 3, sold: false },
        { kind: 'service', id: 'copier', price: 5, sold: false },
        { kind: 'service', id: 'kit:etched', price: 4, sold: false },
      ],
    };
    s = buyItem(s, 0);
    expect(s.wilds.map((w) => w.id)).toEqual(['copper_charm']);
    expect(() => buyItem(s, 0)).toThrow(GameError);
    s = buyItem(s, 1);
    s = applyConsumable(s, 0).state;
    expect(s.handLevels.flush).toBe(2);
    const target = serviceOffer(s, 2)[0];
    s = buyItem(s, 2, [target]);
    expect(s.deck).toHaveLength(53);
    const target2 = serviceOffer(s, 3)[0];
    s = buyItem(s, 3, [target2]);
    expect(s.deck.find((c) => c.id === target2)!.enhancement).toBe('etched');
    const money = s.money;
    s = sellWild(s, s.wilds[0].uid);
    expect(s.money).toBe(money + 1);
    expect(s.money).toBe(100 - 3 - 3 - 5 - 4 + 1);
  });

  it('a greedy bot can play several seeds end to end without errors', () => {
    for (const seed of ['BOT-1', 'BOT-2', 'BOT-3']) {
      let s = newGame(seed);
      let guard = 0;
      while (s.phase !== 'game_over' && s.phase !== 'victory' && guard++ < 400) {
        if (s.phase === 'blind_select' && s.event) {
          const choices = eventChoices(s, s.event.id);
          s = dismissEvent(chooseEvent(s, choices[choices.length - 1].id).state);
        }
        if (s.phase === 'blind_select') s = startRound(s);
        else if (s.phase === 'round') s = playBest(s).state;
        else if (s.phase === 'cashout') s = cashOut(s);
        else if (s.phase === 'shop') {
          const idx = s.shop!.items.findIndex((it) => it.kind === 'wild' && !it.sold && it.price <= s.money);
          if (idx >= 0 && s.wilds.length < 5) s = buyItem(s, idx);
          else s = leaveShop(s);
        }
      }
      expect(['game_over', 'victory']).toContain(s.phase);
      expect(s.stats.handsPlayed).toBeGreaterThan(0);
    }
  });
});

describe('nextBlind', () => {
  it('points past the cleared blind while cashing out and shopping', () => {
    let s = newGame('NEXT-BLIND');
    expect(nextBlind(s).kind).toBe('small');
    s = { ...s, phase: 'shop', blindIndex: 1 };
    expect(nextBlind(s)).toMatchObject({ kind: 'boss', ante: 1 });
    s = { ...s, blindIndex: 2 };
    expect(nextBlind(s)).toMatchObject({ kind: 'small', ante: 2 });
  });
});
