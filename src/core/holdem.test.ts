import { describe, expect, it } from 'vitest';
import { cardIndex, parseCards } from './cards';
import {
  callEV,
  EquityJob,
  heroOuts,
  outsProbability,
  requiredEquity,
  ruleOf2And4,
  simulateEquity,
} from './holdem';
import { Rng } from './rng';

const cards = (codes: string) => parseCards(codes).map(cardIndex);
const sumTo = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe('simulateEquity: Monte Carlo', () => {
  it('AA vs KK preflop is about 81-82% for the aces', () => {
    const r = simulateEquity({ players: [cards('AS AH'), cards('KD KC')], board: [], iterations: 100_000, rng: new Rng(7) });
    expect(r.exact).toBe(false);
    expect(r.trials).toBe(100_000);
    // Exact value by full enumeration of all 1,712,304 boards: 81.26%.
    expect(Math.abs(r.players[0].equity - 0.8126)).toBeLessThan(0.01);
    expect(r.players[0].equity + r.players[1].equity).toBeCloseTo(1, 9);
  });

  it('AKs vs QQ is a coin flip, about 46/54', () => {
    const r = simulateEquity({ players: [cards('AH KH'), cards('QS QD')], board: [], iterations: 100_000, rng: new Rng(11) });
    expect(Math.abs(r.players[0].equity - 0.4621)).toBeLessThan(0.015);
    expect(Math.abs(r.players[1].equity - 0.5379)).toBeLessThan(0.015);
  });

  it('deals unknown hole cards at random and reports hero hand categories', () => {
    const r = simulateEquity({ players: [cards('AS AH'), [null, null], [null, null]], board: [], iterations: 30_000, rng: new Rng(3) });
    // Pocket aces against two random hands win roughly 73% of the time.
    expect(r.players[0].equity).toBeGreaterThan(0.7);
    expect(r.players[0].equity).toBeLessThan(0.76);
    expect(r.players[1].equity).toBeCloseTo(r.players[2].equity, 1);
    expect(sumTo(r.players.map((p) => p.equity))).toBeCloseTo(1, 9);
    expect(sumTo(r.heroCategories)).toBeCloseTo(1, 9);
    expect(r.heroCategories[0]).toBe(0);
  });

  it('is reproducible for a given seed', () => {
    const run = () =>
      simulateEquity({ players: [cards('7S 2D'), [cards('KH')[0], null]], board: cards('9C TC JD'), iterations: 5000, rng: new Rng(42) });
    expect(run()).toEqual(run());
  });

  it('rejects duplicate cards', () => {
    expect(() =>
      simulateEquity({ players: [cards('AS AH'), cards('AS KC')], board: [], iterations: 10, rng: new Rng(1) }),
    ).toThrow(/twice/);
  });
});

describe('simulateEquity: exact enumeration', () => {
  it('enumerates the river: one aces-up card out of 44', () => {
    // Kings have a set; aces can only win by catching one of the two remaining aces.
    const r = simulateEquity({ players: [cards('AS AH'), cards('KD KC')], board: cards('2C 7H 9D KS'), iterations: 1, rng: new Rng(1) });
    expect(r.exact).toBe(true);
    expect(r.trials).toBe(44);
    expect(r.players[0].win).toBeCloseTo(2 / 44, 12);
    expect(r.players[1].win).toBeCloseTo(42 / 44, 12);
    expect(r.players[0].tie).toBe(0);
  });

  it('splits the pot when the board plays', () => {
    const r = simulateEquity({ players: [cards('2S 3D'), cards('2H 3C')], board: cards('5C 6D 7H 8S 9C'), iterations: 1, rng: new Rng(1) });
    expect(r.exact).toBe(true);
    expect(r.trials).toBe(1);
    expect(r.players.map((p) => p.tie)).toEqual([1, 1]);
    expect(r.players.map((p) => p.equity)).toEqual([0.5, 0.5]);
  });

  it('enumerates all 990 flop runouts', () => {
    const r = simulateEquity({ players: [cards('JH TH'), cards('AS KD')], board: cards('KH 7H 2C'), iterations: 1, rng: new Rng(1) });
    expect(r.exact).toBe(true);
    expect(r.trials).toBe(990);
    expect(r.players[0].equity + r.players[1].equity).toBeCloseTo(1, 12);
  });

  it('steps incrementally to the same answer', () => {
    const players = [cards('JH TH'), cards('AS KD'), cards('QC QD')];
    const board = cards('KH 7H 2C');
    const whole = simulateEquity({ players, board, iterations: 1, rng: new Rng(1) });
    const job = new EquityJob(players, board, 1);
    let batches = 0;
    while (!job.step(100, new Rng(1))) batches++;
    expect(batches).toBeGreaterThan(5);
    expect(job.result()).toEqual(whole);
  });
});

describe('heroOuts', () => {
  it('counts 9 outs for a flush draw against top pair', () => {
    const r = heroOuts([cards('5H 4H'), cards('KS QD')], cards('KH 9H 2C'));
    expect(r.street).toBe('flop');
    expect(r.status).toBe('behind');
    expect(r.outs).toHaveLength(9);
    expect(r.outs.every((c) => (c & 3) === 1)).toBe(true);
    expect(r.unseen).toBe(47);
    expect(r.live).toBe(45);
    expect(r.nextCard).toBeCloseTo(9 / 47, 12);
    expect(r.byRiver).toBeCloseTo(1 - (38 / 47) * (37 / 46), 12);
    expect(r.byRiver! * 100).toBeCloseTo(34.97, 2);
    expect(r.rule.nextCard).toBeCloseTo(0.18, 12);
    expect(r.rule.byRiver).toBeCloseTo(0.36, 12);
  });

  it('counts an open-ended straight draw on the turn', () => {
    const r = heroOuts([cards('9S 8S'), cards('AD AC')], cards('7H 6C 2D KS'));
    expect(r.street).toBe('turn');
    expect(r.outs).toHaveLength(8);
    expect(r.unseen).toBe(46);
    expect(r.nextCard).toBeCloseTo(8 / 46, 12);
    expect(r.byRiver).toBeNull();
    expect(r.rule.nextCard).toBeCloseTo(0.16, 12);
  });

  it('lists the cards that hurt a player who is ahead', () => {
    const r = heroOuts([cards('KS QD'), cards('5H 4H')], cards('KH 9H 2C'));
    expect(r.status).toBe('ahead');
    expect(r.outs).toHaveLength(0);
    expect(r.dangerCards).toHaveLength(9);
  });

  it('needs every hand known and a flop or turn', () => {
    expect(() => heroOuts([cards('AS AH'), [null, null]], cards('2C 3D 4H'))).toThrow();
    expect(() => heroOuts([cards('AS AH'), cards('KD KC')], [])).toThrow();
  });
});

describe('probability helpers', () => {
  it('outsProbability matches the hypergeometric complement', () => {
    expect(outsProbability(9, 46, 1)).toBeCloseTo(9 / 46, 12);
    expect(outsProbability(8, 47, 2)).toBeCloseTo(1 - (39 / 47) * (38 / 46), 12);
    expect(outsProbability(0, 47, 2)).toBe(0);
    expect(ruleOf2And4(9, 2)).toBeCloseTo(0.36, 12);
    expect(ruleOf2And4(30, 2)).toBe(1);
  });

  it('requiredEquity is call / (pot + call)', () => {
    expect(requiredEquity(100, 50)).toBeCloseTo(1 / 3, 12);
    expect(requiredEquity(150, 50)).toBe(0.25);
    expect(requiredEquity(0, 0)).toBe(0);
  });

  it('callEV is positive exactly when equity beats the price', () => {
    expect(callEV(0.25, 150, 50)).toBeCloseTo(0, 12);
    expect(callEV(0.5, 100, 50)).toBe(25);
    expect(callEV(0.2, 100, 50)).toBe(-20);
    expect(callEV(9 / 46, 100, 20)).toBeCloseTo((9 / 46) * 100 - (37 / 46) * 20, 12);
  });
});
