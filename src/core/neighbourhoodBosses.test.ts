import { describe, expect, it } from 'vitest';
import {
  BEKCI_CHASED,
  blindInfo,
  BOSSES,
  bossForAnte,
  bossIntroConfig,
  bossMusicTheme,
  rentRaise,
  RENT_RAISE_SHARE,
  type BossId,
} from './blinds';
import type { Card } from './cards';
import { discardCards, hocaRequiredCards, newGame, playBlockReason, playHand, startRound } from './game';
import { HAND_TYPES } from './hands';
import { Rng } from './rng';
import { okeyTakenCard, scoreHand } from './scoring';
import type { GameState, ScoreContext } from './types';

const NEW_BOSSES: { id: BossId; key: string; minAnte: number }[] = [
  { id: 'emlakci', key: 'crane', minAnte: 3 },
  { id: 'hoca', key: 'hale', minAnte: 2 },
  { id: 'bekci', key: 'crowe', minAnte: 2 },
  { id: 'okey_dayi', key: 'marcello', minAnte: 2 },
  { id: 'kaynana', key: 'gris', minAnte: 4 },
];

function forceBoss(seed: string, boss: BossId, target = 1e9): GameState {
  let s = newGame(seed);
  s.ante = 5;
  s.blindIndex = 2;
  s = startRound(s);
  s.round!.blind = { ...s.round!.blind, boss, name: BOSSES[boss].name, target };
  s.round!.freeDiscardAvailable = false;
  s.round!.disabledWildUid = null;
  return s;
}

function card(partial: Partial<Card> & Pick<Card, 'id' | 'rank' | 'suit'>): Card {
  return { enhancement: undefined, ...partial } as Card;
}

function ctx(boss: BossId): ScoreContext {
  return {
    handLevels: Object.fromEntries(HAND_TYPES.map((t) => [t, 1])) as ScoreContext['handLevels'],
    wilds: [],
    wildsDisabled: false,
    money: 4,
    handsLeft: 4,
    discardsLeft: 3,
    boss,
  };
}

describe('neighbourhood bosses: data', () => {
  it('are portrait bosses with their own face set, theme and no video clips', () => {
    for (const { id, key } of NEW_BOSSES) {
      const def = BOSSES[id];
      expect(def.hasPortrait).toBe(true);
      expect(def.assetKey).toBe(key);
      expect(bossMusicTheme(id)).toBe(`boss_${id}`);
      const cfg = bossIntroConfig(id);
      expect(cfg.introClip).toBeUndefined();
      expect(cfg.laughClip).toBeUndefined();
      expect(cfg.portrait).toBe('menacing');
    }
  });

  it('respect their minimum ante', () => {
    const seeds = Array.from({ length: 120 }, (_, i) => `NB${i}`);
    for (const { id, minAnte } of NEW_BOSSES) {
      for (const seed of seeds) {
        for (let ante = 1; ante < minAnte; ante++) expect(bossForAnte(seed, ante)).not.toBe(id);
      }
    }
  });

  it('all show up somewhere across seeds', () => {
    const seen = new Set<BossId>();
    for (let i = 0; i < 300; i++) for (let a = 1; a < 8; a++) seen.add(bossForAnte(`SEEN${i}`, a));
    for (const { id } of NEW_BOSSES) expect(seen.has(id), id).toBe(true);
  });

  it('do not make the targets softer than a regular 2× boss (Baron Crane catches up after a few hands)', () => {
    expect(BOSSES.hoca.targetMult).toBeGreaterThanOrEqual(2);
    expect(BOSSES.bekci.targetMult).toBeGreaterThanOrEqual(2);
    expect(BOSSES.okey_dayi.targetMult).toBeGreaterThanOrEqual(2);
    expect(BOSSES.kaynana.targetMult).toBeGreaterThan(2);
    // Baron Crane opens lower but passes a 2× boss after 3 uncleared hands.
    expect(BOSSES.emlakci.targetMult * (1 + 3 * RENT_RAISE_SHARE)).toBeGreaterThan(2);
  });
});

describe('Baron Crane (Compound Interest)', () => {
  it('raises the target by 10% of the opening target after every hand that falls short', () => {
    let g = forceBoss('EMLAK', 'emlakci');
    const opening = blindInfo(g.seed, g.ante, 'boss').target;
    g.round!.blind.target = opening * 50;
    const before = g.round!.blind.target;
    g = playHand(g, g.round!.hand.slice(0, 1)).state;
    expect(g.round!.blind.target).toBe(before + rentRaise(opening));
    g = playHand(g, g.round!.hand.slice(0, 1)).state;
    expect(g.round!.blind.target).toBe(before + 2 * rentRaise(opening));
  });

  it('does not raise the rent on the hand that clears the blind', () => {
    const g = forceBoss('EMLAK2', 'emlakci', 1);
    const report = playHand(g, g.round!.hand.slice(0, 1));
    expect(report.outcome).toBe('won');
    expect(report.state.round!.blind.target).toBe(1);
  });
});

describe('Professor Hale (Perfect Proof)', () => {
  it('blocks hands that are not exactly 5 cards', () => {
    const g = forceBoss('HOCA', 'hoca');
    expect(playBlockReason(g, g.round!.hand.slice(0, 1))).toMatch(/exactly 5/);
    expect(playBlockReason(g, g.round!.hand.slice(0, 4))).toMatch(/exactly 5/);
    expect(playBlockReason(g, g.round!.hand.slice(0, 5))).toBeNull();
    expect(() => playHand(g, g.round!.hand.slice(0, 2))).toThrow();
  });

  it('asks for the whole hand when fewer than 5 cards are left', () => {
    expect(hocaRequiredCards(8)).toBe(5);
    expect(hocaRequiredCards(3)).toBe(3);
    const g = forceBoss('HOCA2', 'hoca');
    g.round!.hand = g.round!.hand.slice(0, 3);
    expect(playBlockReason(g, g.round!.hand)).toBeNull();
    expect(playBlockReason(g, g.round!.hand.slice(0, 2))).toMatch(/exactly 3/);
  });

  it('leaves other bosses alone', () => {
    const g = forceBoss('HOCA3', 'the_miser');
    expect(playBlockReason(g, g.round!.hand.slice(0, 1))).toBeNull();
  });
});

describe('Silas Crowe (Curfew)', () => {
  it('chases off 2 random held cards after a hand and refills from the deck', () => {
    const g = forceBoss('BEKCI', 'bekci');
    const handSize = g.round!.handSize;
    const pileBefore = g.round!.drawPile.length;
    const played = g.round!.hand.slice(0, 2);
    const held = g.round!.hand.slice(2);
    const report = playHand(g, played);
    expect(report.outcome).toBe('continue');
    const r = report.state.round!;
    expect(r.chasedIds).toHaveLength(BEKCI_CHASED);
    for (const id of r.chasedIds!) {
      expect(held).toContain(id);
      expect(r.hand).not.toContain(id);
    }
    expect(r.hand).toHaveLength(handSize);
    // 2 played + 2 chased were replaced from the draw pile.
    expect(r.drawPile.length).toBe(pileBefore - 4);
  });

  it('is deterministic for the same state', () => {
    const g = forceBoss('BEKCI2', 'bekci');
    const ids = g.round!.hand.slice(0, 1);
    expect(playHand(g, ids).state.round!.chasedIds).toEqual(playHand(g, ids).state.round!.chasedIds);
  });

  it('does not touch discards', () => {
    const g = forceBoss('BEKCI3', 'bekci');
    const next = discardCards(g, g.round!.hand.slice(0, 1));
    expect(next.round!.chasedIds ?? []).toEqual([]);
    expect(next.round!.hand).toHaveLength(g.round!.hand.length);
  });

  it('no other boss chases cards', () => {
    const g = forceBoss('BEKCI4', 'the_miser');
    expect(playHand(g, g.round!.hand.slice(0, 1)).state.round!.chasedIds).toEqual([]);
  });
});

describe('Marcello Vane (Grand Larceny)', () => {
  it('takes the highest-ranked played card (ties keep play order)', () => {
    const played = [
      card({ id: 'a', rank: 9, suit: 'H' }),
      card({ id: 'b', rank: 14, suit: 'S' }),
      card({ id: 'c', rank: 14, suit: 'D' }),
    ];
    expect(okeyTakenCard(played)?.id).toBe('b');
    expect(okeyTakenCard([])).toBeNull();
  });

  it('a kicker can be sacrificed to keep the pair scoring', () => {
    const played = [
      card({ id: 'p1', rank: 5, suit: 'H' }),
      card({ id: 'p2', rank: 5, suit: 'S' }),
      card({ id: 'k', rank: 13, suit: 'D' }),
    ];
    const result = scoreHand(ctx('okey_dayi'), played, [], new Rng(1));
    expect(result.handType).toBe('pair');
    expect(result.debuffedIds).toEqual(['k']);
    const chipCards = result.events.filter((e) => e.kind === 'chips' && e.source.type === 'card').map((e) => (e.source as { id: string }).id);
    expect(chipCards).toEqual(['p1', 'p2']);
  });

  it('an unprotected high pair loses a card', () => {
    const played = [card({ id: 'a1', rank: 14, suit: 'H' }), card({ id: 'a2', rank: 14, suit: 'S' })];
    const result = scoreHand(ctx('okey_dayi'), played, [], new Rng(1));
    expect(result.debuffedIds).toEqual(['a1']);
    expect(result.events.some((e) => e.label === 'Stolen')).toBe(true);
  });
});

describe('Madame Gris (Disinheritance)', () => {
  it('turns off enhancements on played and held cards', () => {
    const played = [
      card({ id: 'x', rank: 10, suit: 'H', enhancement: 'charged' }),
      card({ id: 'y', rank: 10, suit: 'S', enhancement: 'crystal' }),
    ];
    const held = [card({ id: 'i', rank: 2, suit: 'C', enhancement: 'iron' })];
    const plain = scoreHand(ctx('kaynana'), played, held, new Rng(1));
    const normal = scoreHand(ctx('the_miser'), played, held, new Rng(1));
    expect(plain.total).toBeLessThan(normal.total);
    expect(plain.events.some((e) => /Crystal|Iron|Mult/.test(e.label) && e.source.type === 'card')).toBe(false);
    expect(plain.shattered).toEqual([]);
    // Same cards (ids) still score their chips.
    expect(plain.scoringIds).toEqual(['x', 'y']);
  });

  it('a Prism card no longer counts as every suit', () => {
    const played = [
      card({ id: '1', rank: 2, suit: 'H' }),
      card({ id: '2', rank: 5, suit: 'H' }),
      card({ id: '3', rank: 7, suit: 'H' }),
      card({ id: '4', rank: 9, suit: 'H' }),
      card({ id: '5', rank: 12, suit: 'S', enhancement: 'prism' }),
    ];
    expect(scoreHand(ctx('the_miser'), played, [], new Rng(1)).handType).toBe('flush');
    expect(scoreHand(ctx('kaynana'), played, [], new Rng(1)).handType).not.toBe('flush');
  });
});
