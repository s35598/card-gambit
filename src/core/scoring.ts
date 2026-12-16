import { cardChips, isFace, type Card } from './cards';
import { GOLD_SEAL_MONEY } from './editions';
import { evaluateHand } from './evaluator';
import { bossRule, COWBOY_SHOTS, TONI_FEE } from './blinds';
import { containedHands, handBase } from './hands';
import type { Rng } from './rng';
import type { ScoreContext, ScoreEvent, ScoreEventKind, ScoreResult, ScoreSource } from './types';
import { WILDS, type HandCtx } from './wildcards';

export function isDebuffed(card: Card, ctx: Pick<ScoreContext, 'boss' | 'shadeSuit'>): boolean {
  if (bossRule(ctx.boss) === 'the_blackout' && isFace(card.rank)) return true;
  // Lord Pemberton: even ranks are beneath him.
  if (ctx.boss === 'pemberton' && card.rank <= 10 && card.rank % 2 === 0) return true;
  // The Shade (ante-fixed) and Bingöl (per-hand lake suit) share shadeSuit.
  if (
    (bossRule(ctx.boss) === 'the_shade' || ctx.boss === 'bingol') &&
    ctx.shadeSuit &&
    card.suit === ctx.shadeSuit &&
    card.enhancement !== 'prism'
  ) {
    return true;
  }
  return false;
}

/** Doktor: lowest-ranked played card is operated on (removed from scoring chips). Ties → first in play order. */
export function doktorOperatedCard(played: Card[]): Card | null {
  if (played.length === 0) return null;
  let lowest = played[0];
  for (let i = 1; i < played.length; i++) {
    if (played[i].rank < lowest.rank) lowest = played[i];
  }
  return lowest;
}

/** Okey Dayı: highest-ranked played card is taken (scores nothing). Ties → first in play order. */
export function okeyTakenCard(played: Card[]): Card | null {
  if (played.length === 0) return null;
  let highest = played[0];
  for (let i = 1; i < played.length; i++) {
    if (played[i].rank > highest.rank) highest = played[i];
  }
  return highest;
}

/**
 * Cowboy's Dead Eye: the `count` highest-ranked played cards are shot (score
 * nothing). Ties go to the card played first.
 */
export function cowboyShotCards(played: Card[], count = COWBOY_SHOTS): Card[] {
  const order = played.map((c, i) => ({ c, i }));
  order.sort((a, b) => b.c.rank - a.c.rank || a.i - b.i);
  return order.slice(0, Math.max(0, count)).map((o) => o.c);
}

/** Kaynana: enhancements do nothing, so score plain copies (same ids). */
export function stripEnhancements(cards: Card[]): Card[] {
  return cards.map((c) => (c.enhancement ? { ...c, enhancement: undefined } : c));
}

/**
 * JoJo Za Warudo: the first card in hand-order among those played is frozen
 * (no chips / score). Same card is highlighted with the ice overlay in the UI.
 */
export function jojoFrozenCard(played: Card[]): Card | null {
  return played.length > 0 ? played[0] : null;
}

export function shortHandsActive(ctx: Pick<ScoreContext, 'wilds' | 'wildsDisabled' | 'disabledWildUid'>): boolean {
  if (ctx.wildsDisabled) return false;
  const wilds = ctx.disabledWildUid ? ctx.wilds.filter((w) => w.uid !== ctx.disabledWildUid) : ctx.wilds;
  return wilds.some((w) => WILDS[w.id].shortHands);
}

export const CRYSTAL_SHATTER_CHANCE = 0.25;

/**
 * Score a played hand. Pure apart from consuming `rng` (dice, shatter, luck),
 * so the same inputs and RNG state always give the same result.
 */
export function scoreHand(ctx: ScoreContext, playedIn: Card[], heldIn: Card[], rng: Rng): ScoreResult {
  const plain = bossRule(ctx.boss) === 'kaynana';
  const played = plain ? stripEnhancements(playedIn) : playedIn;
  const held = plain ? stripEnhancements(heldIn) : heldIn;
  const evaluation = evaluateHand(played, { shortHands: shortHandsActive(ctx) });
  const level = ctx.handLevels[evaluation.type] ?? 1;
  let { chips, mult } = handBase(evaluation.type, level);
  if (bossRule(ctx.boss) === 'the_lowball') {
    chips = Math.max(1, Math.floor(chips / 2));
    mult = Math.max(1, Math.floor(mult / 2));
  }
  // Henrik Kaval: his charisma fades, each hand this round has 1 less base Mult.
  if (ctx.boss === 'henrik') {
    const fade = ctx.playedTypes?.length ?? 0;
    mult = Math.max(1, mult - fade);
  }
  const baseChips = chips;
  const baseMult = mult;
  const events: ScoreEvent[] = [];
  let moneyDelta = 0;

  const push = (kind: ScoreEventKind, amount: number, source: ScoreSource, label: string) => {
    if (kind === 'chips') chips += amount;
    else if (kind === 'mult') mult += amount;
    else if (kind === 'xmult') mult *= amount;
    else if (kind === 'money') moneyDelta += amount;
    events.push({ kind, amount, source, label, chips, mult });
  };

  if (bossRule(ctx.boss) === 'the_taxman' && played.length > 0) {
    push('money', -played.length, { type: 'boss' }, `Audit: -$${played.length}`);
  }

  let broke = false;
  if (ctx.boss === 'toni') {
    const fee = Math.min(TONI_FEE, Math.max(0, ctx.money));
    broke = ctx.money < TONI_FEE;
    if (fee > 0) push('money', -fee, { type: 'boss' }, `Protection: -$${fee}`);
  }

  const wilds = ctx.wildsDisabled
    ? []
    : ctx.disabledWildUid
      ? ctx.wilds.filter((w) => w.uid !== ctx.disabledWildUid)
      : ctx.wilds;
  const operated = ctx.boss === 'doktor' ? doktorOperatedCard(played) : null;
  const frozen = ctx.boss === 'jojo' ? jojoFrozenCard(played) : null;
  const taken = bossRule(ctx.boss) === 'okey_dayi' ? okeyTakenCard(played) : null;
  const sliced = ctx.boss === 'pornolef' && played.length > 0 ? rng.pick(played) : null;
  const shot = ctx.boss === 'cowboy' ? cowboyShotCards(played) : [];
  const debuffed = played.filter(
    (c) => isDebuffed(c, ctx) || c === operated || c === frozen || c === taken || c === sliced || shot.includes(c),
  );
  const scoring = evaluation.scoring;
  const h: HandCtx = {
    ctx,
    type: evaluation.type,
    contains: containedHands(evaluation.type),
    played,
    scoring,
    held,
    money: () => ctx.money + moneyDelta,
  };

  const live = scoring.filter((c) => !debuffed.includes(c));
  /** card id → list of wild uids that each grant one extra trigger */
  const extraTriggers = new Map<string, string[]>();
  for (const w of wilds) {
    const picks = WILDS[w.id].pickRetriggers?.(live, h, w, rng) ?? [];
    for (const { card, extra } of picks) {
      const list = extraTriggers.get(card.id) ?? [];
      for (let n = 0; n < extra; n++) list.push(w.uid);
      extraTriggers.set(card.id, list);
    }
  }

  for (const card of scoring) {
    const src: ScoreSource = { type: 'card', id: card.id };
    if (debuffed.includes(card)) {
      const label =
        card === operated
          ? 'Operated'
          : card === frozen
            ? 'Frozen'
            : card === taken
              ? 'Okey!'
              : card === sliced
                ? 'Sliced!'
                : shot.includes(card)
                  ? 'Shot!'
                  : 'Debuffed';
      push('debuffed', 0, src, label);
      continue;
    }
    const extras = extraTriggers.get(card.id) ?? [];
    const redSeal = card.seal === 'red' ? 1 : 0;
    const triggers = 1 + redSeal + extras.length;
    for (let t = 0; t < triggers; t++) {
      if (t > 0 && t <= redSeal) push('retrigger', 0, src, 'Red Seal!');
      else if (t > 0) push('retrigger', 0, { type: 'wild', uid: extras[t - 1 - redSeal] }, 'Again!');
      push('chips', cardChips(card.rank), src, `+${cardChips(card.rank)}`);
      switch (card.enhancement) {
        case 'etched':
          push('chips', 30, src, '+30 Etched');
          break;
        case 'charged':
          push('mult', 4, src, '+4 Mult');
          break;
        case 'crystal':
          push('xmult', 2, src, '×2 Crystal');
          break;
        case 'gilded':
          push('money', 2, src, '+$2');
          break;
      }
      if (card.seal === 'gold') push('money', GOLD_SEAL_MONEY, src, `+$${GOLD_SEAL_MONEY} Gold Seal`);
      for (const w of wilds) {
        const def = WILDS[w.id];
        def.onScoredCard?.(card, h, w, (kind, amount, label) => push(kind, amount, { type: 'wild', uid: w.uid }, label), rng);
      }
    }
  }

  for (const card of held) {
    if (isDebuffed(card, ctx)) continue;
    const src: ScoreSource = { type: 'card', id: card.id };
    const heldTriggers = card.seal === 'red' ? 2 : 1;
    for (let t = 0; t < heldTriggers; t++) {
      if (t > 0) push('retrigger', 0, src, 'Red Seal!');
      if (card.enhancement === 'iron') push('xmult', 1.5, src, '×1.5 Iron');
      for (const w of wilds) {
        WILDS[w.id].onHeldCard?.(card, h, w, (kind, amount, label) => push(kind, amount, src, label), rng);
      }
    }
  }

  for (const w of wilds) {
    const wsrc: ScoreSource = { type: 'wild', uid: w.uid };
    // Editions: Foil / Holo add before the card's own effect, Polychrome multiplies after.
    if (w.edition === 'foil') push('chips', 50, wsrc, '+50 Foil');
    else if (w.edition === 'holo') push('mult', 10, wsrc, '+10 Holo');
    WILDS[w.id].onHand?.(h, w, (kind, amount, label) => push(kind, amount, wsrc, label), rng);
    if (w.edition === 'polychrome') push('xmult', 1.5, wsrc, '×1.5 Polychrome');
  }

  if (bossRule(ctx.boss) === 'the_contrarian' && ctx.playedTypes?.includes(evaluation.type)) {
    push('xmult', 0, { type: 'boss' }, 'Repeated hand ×0');
  }
  if (ctx.boss === 'toni' && broke) {
    push('xmult', 0.5, { type: 'boss' }, 'Broke ×0.5');
  }
  if (ctx.boss === 'avdol' && ctx.prophecy === evaluation.type) {
    push('xmult', 0, { type: 'boss' }, 'Foreseen ×0');
  }

  const shattered: string[] = [];
  for (const card of live) {
    if (card.enhancement === 'crystal' && rng.chance(CRYSTAL_SHATTER_CHANCE)) {
      shattered.push(card.id);
      push('shatter', 0, { type: 'card', id: card.id }, 'Shattered!');
    }
  }

  return {
    handType: evaluation.type,
    handLevel: level,
    scoringIds: scoring.map((c) => c.id),
    debuffedIds: debuffed.map((c) => c.id),
    frozenId: frozen?.id ?? null,
    baseChips,
    baseMult,
    events,
    chips,
    mult,
    total: Math.floor(chips * mult),
    moneyDelta,
    shattered,
  };
}
