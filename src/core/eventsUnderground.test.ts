import { describe, expect, it } from 'vitest';
import { chooseEvent, dismissEvent, GameError, newGame, startRound } from './game';
import { coinDuelSide, eventChoices, SAKIR_PRICE, type EventId } from './events';
import type { GameState } from './types';
import { WILDS } from './wildcards';

function withEvent(id: EventId, money = 20, ante = 2, seed = 'UND-1'): GameState {
  return { ...newGame(seed), ante, money, event: { id, result: null }, eventsSeen: [id] };
}

describe("Kobayashi's cups", () => {
  it('always loses the stake, whatever cup you pick', () => {
    for (let i = 0; i < 60; i++) {
      const s = withEvent('cup_game', 20, 3, `CUP-${i}`);
      const r = chooseEvent(s, 'cups', { cup: i % 3 });
      expect(r.result.good).toBe(false);
      expect(r.result.money).toBeLessThan(0);
      expect(r.state.money).toBe(20 + r.result.money);
    }
  });

  it('shows "Easy money!" instead of the odds', () => {
    const cups = eventChoices(withEvent('cup_game'), 'cup_game').find((c) => c.id === 'cups')!;
    expect(cups.badge).toBeTruthy();
    expect(cups.minigame).toBe('cups');
  });
});

describe("Süleyman Çakır's Russian roulette", () => {
  it('half the time ends the run, otherwise gives a Legendary Joker', () => {
    let dead = 0;
    const n = 300;
    for (let i = 0; i < n; i++) {
      const s = withEvent('russian_roulette', 10, 2, `RR-${i}`);
      const r = chooseEvent(s, 'pull');
      if (r.result.fatal) {
        dead++;
        const over = dismissEvent(r.state);
        expect(over.phase).toBe('game_over');
        expect(over.endCause).toBe('roulette');
        expect(() => startRound(over)).toThrow(GameError);
      } else {
        expect(r.result.good).toBe(true);
        const prize = r.state.wilds[r.state.wilds.length - 1];
        expect(WILDS[prize.id].rarity).toBe('legendary');
        expect(dismissEvent(r.state).phase).toBe('blind_select');
      }
    }
    expect(dead / n).toBeGreaterThan(0.42);
    expect(dead / n).toBeLessThan(0.58);
  });

  it('a full Joker row still gets the prize, as Negative', () => {
    for (let i = 0; i < 40; i++) {
      const base = withEvent('russian_roulette', 10, 2, `RRF-${i}`);
      const wilds = (['copper_charm', 'snowball', 'glass_cannon', 'corner_cutter', 'spare_hand'] as const).map((id, k) => ({
        uid: `x${k}`,
        id,
        counter: 0,
      }));
      const r = chooseEvent({ ...base, wilds }, 'pull');
      if (r.result.fatal) continue;
      expect(r.state.wilds).toHaveLength(6);
      expect(r.state.wilds[5].edition).toBe('negative');
      return;
    }
    throw new Error('never survived');
  });

  it('the Ashen Phoenix takes the bullet', () => {
    for (let i = 0; i < 40; i++) {
      const base = withEvent('russian_roulette', 10, 2, `RRP-${i}`);
      const s = { ...base, wilds: [{ uid: 'p', id: 'ashen_phoenix' as const, counter: 0 }] };
      const r = chooseEvent(s, 'pull');
      expect(r.result.fatal).toBeFalsy();
      if (!r.result.good) {
        expect(r.state.wilds.some((w) => w.id === 'ashen_phoenix')).toBe(false);
        expect(dismissEvent(r.state).phase).toBe('blind_select');
        return;
      }
    }
    throw new Error('the gun never fired');
  });

  it('standing up is free and safe', () => {
    for (let i = 0; i < 50; i++) {
      const r = chooseEvent(withEvent('russian_roulette', 7, 2, `RRL-${i}`), 'pass');
      expect(r.result.good).toBe(true);
      expect(r.state.money).toBe(7);
    }
  });
});

describe("Anton Chigar's coin", () => {
  it('the coin lands the same whatever you call; calling it right wins', () => {
    let right = 0;
    for (let i = 0; i < 200; i++) {
      const s = withEvent('coin_duel', 20, 2, `COIN-${i}`);
      const side = coinDuelSide(s);
      const heads = chooseEvent(s, 'heads').result;
      const tails = chooseEvent(s, 'tails').result;
      expect(heads.good).toBe(side === 'heads');
      expect(tails.good).toBe(side === 'tails');
      if (heads.good) right++;
    }
    expect(right).toBeGreaterThan(70);
    expect(right).toBeLessThan(130);
  });

  it('refusing to call it can cost a Joker', () => {
    let tore = 0;
    for (let i = 0; i < 80; i++) {
      const s = { ...withEvent('coin_duel', 20, 2, `REF-${i}`), wilds: [{ uid: 'a', id: 'copper_charm' as const, counter: 0 }] };
      const r = chooseEvent(s, 'refuse');
      if (!r.result.good) {
        expect(r.state.wilds).toHaveLength(0);
        tore++;
      }
    }
    expect(tore).toBeGreaterThan(20);
  });
});

describe("Şakir's offer", () => {
  it('costs $10 and gives a Joker, a Tarot or junk', () => {
    let joker = 0;
    let tarot = 0;
    let junk = 0;
    for (let i = 0; i < 300; i++) {
      const r = chooseEvent(withEvent('sakir', 30, 2, `SAK-${i}`), 'buy');
      const s = r.state;
      if (s.wilds.length) joker++;
      else if (s.consumables.length) tarot++;
      else if (s.money === 30 - SAKIR_PRICE) junk++;
    }
    expect(joker).toBeGreaterThan(50);
    expect(tarot).toBeGreaterThan(40);
    expect(junk).toBeGreaterThan(70);
  });

  it('needs $10', () => {
    expect(() => chooseEvent(withEvent('sakir', 9), 'buy')).toThrow(GameError);
  });
});

describe('LinkedOut job post', () => {
  it('can pay, give a hand, reject you or sell you Premium', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const r = chooseEvent(withEvent('job_application', 20, 2, `JOB-${i}`), 'apply');
      if (r.result.money > 0) seen.add('paid');
      else if (r.state.nextBlindMods?.hands === 1) seen.add('intern');
      else if (r.result.money < 0) seen.add('premium');
      else seen.add('rejected');
    }
    expect([...seen].sort()).toEqual(['intern', 'paid', 'premium', 'rejected']);
  });
});
