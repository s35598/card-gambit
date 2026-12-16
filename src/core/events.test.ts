import { describe, expect, it } from 'vitest';
import { chooseEvent, dismissEvent, GameError, leaveShop, newGame, skipBlind, startRound, BASE_HANDS, BASE_DISCARDS } from './game';
import {
  EVENT_IDS,
  eventChoices,
  eventScale,
  raceFinish,
  raceFinishTime,
  racePosition,
  raceSpeeds,
  rollEvent,
  type EventId,
} from './events';
import type { GameState } from './types';

/** Blind select with this event waiting. */
function withEvent(id: EventId, money = 20, ante = 2, seed = 'EVT-1'): GameState {
  return { ...newGame(seed), ante, money, event: { id, result: null }, eventsSeen: [id] };
}

/** A shop right before leaving the given blind. */
function shopAt(seed: string, blindIndex: number): GameState {
  return { ...newGame(seed), phase: 'shop', blindIndex, shop: { items: [], rerolls: 0, anteSpecialIndex: null } };
}

describe('when events happen', () => {
  it('always after a boss, sometimes after other blinds', () => {
    let afterBoss = 0;
    let afterSmall = 0;
    for (let i = 0; i < 400; i++) {
      if (leaveShop(shopAt(`EV-${i}`, 2)).event) afterBoss++;
      if (leaveShop(shopAt(`EV-${i}`, 0)).event) afterSmall++;
    }
    expect(afterBoss).toBe(400);
    expect(afterSmall).toBeGreaterThan(40);
    expect(afterSmall).toBeLessThan(130);
  });

  it('does not repeat an event until all were seen', () => {
    const base = newGame('EV-SEEN');
    const seen = EVENT_IDS.filter((id) => id !== 'bartender');
    expect(rollEvent({ ...base, eventsSeen: seen }, true)).toBe('bartender');
  });

  it('blocks the blind until the event is closed', () => {
    const s = withEvent('lucky_table');
    expect(() => startRound(s)).toThrow(GameError);
    expect(() => skipBlind(s)).toThrow(GameError);
    expect(() => dismissEvent(s)).toThrow(GameError);
    const done = dismissEvent(chooseEvent(s, 'cash').state);
    expect(done.event).toBeNull();
    expect(startRound(done).phase).toBe('round');
  });

  it('every event offers a free way out', () => {
    for (const id of EVENT_IDS) {
      const s = withEvent(id, 0);
      const free = eventChoices(s, id).filter((c) => !c.cost && !c.minigame);
      expect(free.length, id).toBeGreaterThan(0);
      const r = chooseEvent(s, free[free.length - 1].id);
      // A backfire can put you in debt, but never by more than the ante's scale.
      expect(r.state.money).toBeGreaterThanOrEqual(-eventScale(s.ante));
    }
  });
});

describe('event choices', () => {
  it('lucky table gives an extra hand next blind, once (unless it is rigged)', () => {
    let extra = 0;
    let rigged = 0;
    for (let i = 0; i < 80; i++) {
      const r = chooseEvent(withEvent('lucky_table', 20, 2, `LUCK-${i}`), 'extra_hand');
      const round = startRound(dismissEvent(r.state));
      expect(round.nextBlindMods).toBeNull();
      if (r.result.good) {
        expect(round.round!.handsLeft).toBe(BASE_HANDS + 1);
        extra++;
      } else {
        expect(round.round!.discardsLeft).toBe(BASE_DISCARDS - 1);
        rigged++;
      }
    }
    expect(extra).toBeGreaterThan(rigged);
    expect(rigged).toBeGreaterThan(0);
  });

  it('every non-mini-game choice can backfire, at about its listed risk', () => {
    for (const id of EVENT_IDS) {
      for (const c of eventChoices(withEvent(id), id)) {
        if (c.minigame) continue;
        // Walking away from Süleyman Çakır's table is the one risk-free choice.
        if (c.id === 'pass') continue;
        expect(c.risk, `${id}/${c.id}`).toBeGreaterThan(0);
        let bad = 0;
        const n = 400;
        for (let i = 0; i < n; i++) {
          const r = chooseEvent(withEvent(id, 40, 2, `RISK-${id}-${i}`), c.id);
          if (!r.result.good && r.result.choice === c.id) bad++;
        }
        // Bribes and hiding always cost something; others are good unless they backfire.
        if (c.id === 'bribe' || c.id === 'hide') continue;
        expect(bad / n, `${id}/${c.id}`).toBeGreaterThan(c.risk! * 0.6);
        expect(bad / n, `${id}/${c.id}`).toBeLessThan(c.risk! * 1.5);
      }
    }
  });

  it('losing a fight costs a discard next blind; winning pays', () => {
    const lost = chooseEvent(withEvent('bar_fight', 10), 'fight', { won: false });
    expect(lost.result.good).toBe(false);
    expect(lost.state.money).toBe(10 - eventScale(2) - 1);
    expect(startRound(dismissEvent(lost.state)).round!.discardsLeft).toBe(BASE_DISCARDS - 1);
    const won = chooseEvent(withEvent('bar_fight', 10), 'fight', { won: true });
    expect(won.state.money).toBe(10 + eventScale(2) + 1);
  });

  it('losing costs as much as winning pays, even into debt', () => {
    const lost = chooseEvent(withEvent('bar_fight', 1), 'fight', { won: false });
    expect(lost.state.money).toBe(1 - eventScale(2) - 1);
    expect(lost.result.money).toBe(-(eventScale(2) + 1));
    // Debt survives the next hand and earns no interest.
    const round = startRound(dismissEvent(lost.state));
    expect(round.money).toBe(lost.state.money);
  });

  it('the coin flip is double or nothing on the stake', () => {
    let wins = 0;
    for (let i = 0; i < 300; i++) {
      const r = chooseEvent(withEvent('stranger_bet', 20, 2, `FLIP-${i}`), 'accept');
      expect(Math.abs(r.result.money)).toBe(eventScale(2));
      if (r.result.money > 0) wins++;
    }
    expect(wins).toBeGreaterThan(110);
    expect(wins).toBeLessThan(190);
  });

  it('costed choices need the money', () => {
    expect(() => chooseEvent(withEvent('police_raid', 1), 'bribe')).toThrow(GameError);
    expect(() => chooseEvent(withEvent('card_sharp', 2), 'deal')).toThrow(GameError);
  });

  it('the card sharp enhances a deck card unless caught', () => {
    let enhanced = 0;
    for (let i = 0; i < 50; i++) {
      const s = withEvent('card_sharp', 20, 2, `SHARP-${i}`);
      const r = chooseEvent(s, 'deal');
      const before = s.deck.filter((c) => c.enhancement).length;
      const after = r.state.deck.filter((c) => c.enhancement).length;
      if (after > before) enhanced++;
    }
    expect(enhanced).toBeGreaterThan(30);
  });

  it('the bartender levels up a hand', () => {
    const s = withEvent('bartender');
    const r = chooseEvent(s, 'level');
    const total = (g: GameState) => Object.values(g.handLevels).reduce((a, b) => a + b, 0);
    expect(total(r.state)).toBe(total(s) + 1);
  });

  it('every car wins about 1 in 4, the winner pays ×3.5, and racing loses a little on average', () => {
    const wins = [0, 0, 0, 0];
    let net = 0;
    const n = 4000;
    for (let i = 0; i < n; i++) {
      const s = withEvent('street_race', 40, 2, `RACE-${i}`);
      wins[raceFinish(s)[0]]++;
      net += chooseEvent(s, 'race', { car: i % 4 }).result.money;
    }
    for (const w of wins) {
      expect(w / n).toBeGreaterThan(0.21);
      expect(w / n).toBeLessThan(0.29);
    }
    const stake = eventScale(2);
    expect(net / (n * stake)).toBeLessThan(0);
    expect(net / (n * stake)).toBeGreaterThan(-0.25);
  });

  it('a race lasts about ten seconds and the lead changes', () => {
    let leadChanges = 0;
    for (let i = 0; i < 50; i++) {
      const sp = raceSpeeds(withEvent('street_race', 20, 2, `LONG-${i}`));
      const times = sp.map(raceFinishTime);
      expect(Math.min(...times)).toBeGreaterThan(7);
      expect(Math.max(...times)).toBeLessThan(15);
      let leader = -1;
      for (let t = 1; t < Math.min(...times); t += 0.5) {
        const pos = sp.map((v) => racePosition(v, t));
        const now = pos.indexOf(Math.max(...pos));
        if (leader >= 0 && now !== leader) leadChanges++;
        leader = now;
      }
    }
    expect(leadChanges / 50).toBeGreaterThan(1);
  });

  it('positions match the finish times', () => {
    const sp = raceSpeeds(withEvent('street_race'));
    for (const v of sp) {
      const ft = raceFinishTime(v);
      expect(racePosition(v, ft - 0.05)).toBeLessThan(1);
      expect(racePosition(v, ft + 0.05)).toBe(1);
    }
  });

  it('race result is the same for the same seed, car and boost', () => {
    const s = withEvent('street_race');
    expect(raceFinish(s)).toEqual(raceFinish(s));
  });
});
