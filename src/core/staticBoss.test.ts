import { describe, expect, it } from 'vitest';
import { parseCards } from './cards';
import { BOSSES, bossForAnte, bossRuleText } from './blinds';
import {
  isWildDisabled,
  newGame,
  pickStaticDisabledUid,
  playHand,
  scoreContext,
  startRound,
} from './game';
import { HAND_TYPES } from './hands';
import { Rng } from './rng';
import { scoreHand } from './scoring';
import type { GameState, ScoreContext, WildInstance } from './types';

const wild = (id: WildInstance['id'], uid: string): WildInstance => ({ uid, id, counter: 0 });

const levels = () => Object.fromEntries(HAND_TYPES.map((t) => [t, 1])) as ScoreContext['handLevels'];

function ctx(over: Partial<ScoreContext> = {}): ScoreContext {
  return {
    handLevels: levels(),
    wilds: [],
    wildsDisabled: false,
    money: 0,
    handsLeft: 4,
    discardsLeft: 3,
    boss: null,
    ...over,
  };
}

function forceStaticRound(seed: string, wilds: WildInstance[]): GameState {
  let s = newGame(seed);
  s.wilds = wilds;
  s.ante = 3;
  s.blindIndex = 2;
  s = startRound(s);
  s.round!.blind = {
    ...s.round!.blind,
    boss: 'the_static',
    name: BOSSES.the_static.name,
  };
  const rng = new Rng(s.round!.rngState);
  s.round!.disabledWildUid = pickStaticDisabledUid(s.wilds, rng);
  s.round!.rngState = rng.state;
  return s;
}

describe('The Static (one Wild Card per hand)', () => {
  it('describes a single-hand disable, not a full blacklist', () => {
    expect(BOSSES.the_static.rule).toMatch(/one random wild card is disabled each hand/i);
    expect(bossRuleText({ boss: 'the_static' })).toMatch(/one random/i);
    expect(bossRuleText({ boss: 'the_static' })).not.toMatch(/all wild/i);
  });

  it('never appears before ante 3', () => {
    for (const seed of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'STATIC-1', 'STATIC-2']) {
      expect(bossForAnte(seed, 1)).not.toBe('the_static');
      expect(bossForAnte(seed, 2)).not.toBe('the_static');
    }
  });

  it('can appear from ante 3 onward for some seeds', () => {
    const found = ['S0', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'SA', 'SB', 'SC', 'SD', 'SE', 'SF', 'SG', 'SH'].some(
      (seed) => [3, 4, 5, 6, 7].some((ante) => bossForAnte(seed, ante) === 'the_static'),
    );
    expect(found).toBe(true);
  });

  it('picks exactly one wild to disable and prefers a different one next', () => {
    const wilds = [wild('copper_charm', 'a'), wild('riptide', 'b'), wild('heartbreaker', 'c')];
    const first = pickStaticDisabledUid(wilds, new Rng(1));
    expect(first).toBeTruthy();
    expect(wilds.map((w) => w.uid)).toContain(first);

    const next = pickStaticDisabledUid(wilds, new Rng(2), first);
    expect(next).toBeTruthy();
    expect(next).not.toBe(first);
  });

  it('with a single wild, that wild stays the only disable target', () => {
    const only = [wild('copper_charm', 'solo')];
    expect(pickStaticDisabledUid(only, new Rng(9))).toBe('solo');
    expect(pickStaticDisabledUid(only, new Rng(9), 'solo')).toBe('solo');
  });

  it('scoring ignores only the disabled wild', () => {
    const charm = wild('copper_charm', 'charm');
    const played = parseCards('KS KH');
    // Pair of kings: base 30 chips × 2 mult = 60; Copper Charm adds +4 Mult → 30×6 = 180
    const withCharm = scoreHand(ctx({ wilds: [charm] }), played, [], new Rng(1));
    const disabled = scoreHand(ctx({ wilds: [charm], disabledWildUid: 'charm', boss: 'the_static' }), played, [], new Rng(1));
    const none = scoreHand(ctx({ wilds: [] }), played, [], new Rng(1));
    expect(withCharm.total).toBe(180);
    expect(disabled.total).toBe(none.total);
    expect(disabled.total).toBe(60);
  });

  it('other wilds still score while one is locked', () => {
    const charm = wild('copper_charm', 'charm');
    const heartbreaker = wild('heartbreaker', 'hb');
    // King of hearts scores Heartbreaker's +3 Mult; Copper Charm adds +4 Mult.
    const played = parseCards('KH 3C');
    const both = scoreHand(ctx({ wilds: [charm, heartbreaker] }), played, [], new Rng(1));
    const charmLocked = scoreHand(
      ctx({ wilds: [charm, heartbreaker], disabledWildUid: 'charm', boss: 'the_static' }),
      played,
      [],
      new Rng(1),
    );
    const onlyHb = scoreHand(ctx({ wilds: [heartbreaker] }), played, [], new Rng(1));
    expect(charmLocked.total).toBe(onlyHb.total);
    expect(charmLocked.total).toBeLessThan(both.total);
  });
});

describe('The Static in a live round', () => {
  it('marks one owned wild as disabled at round start', () => {
    const s = forceStaticRound('STATIC-LIVE', [
      wild('copper_charm', 'c1'),
      wild('riptide', 'r1'),
      wild('heartbreaker', 'h1'),
    ]);
    expect(s.round!.disabledWildUid).toBeTruthy();
    const disabled = s.wilds.filter((w) => isWildDisabled(s, w.uid));
    expect(disabled).toHaveLength(1);
    const c = scoreContext(s);
    expect(c.disabledWildUid).toBe(disabled[0].uid);
    expect(c.wildsDisabled).toBe(false);
  });

  it('re-rolls the disabled wild after a continuing hand when possible', () => {
    const s = forceStaticRound('STATIC-REROLL', [
      wild('copper_charm', 'c1'),
      wild('riptide', 'r1'),
      wild('heartbreaker', 'h1'),
    ]);
    const first = s.round!.disabledWildUid;
    s.round!.blind.target = 1e9;
    const report = playHand(s, [s.round!.hand[0]]);
    expect(report.outcome).toBe('continue');
    const second = report.state.round!.disabledWildUid;
    expect(second).toBeTruthy();
    expect(second).not.toBe(first);
  });
});
