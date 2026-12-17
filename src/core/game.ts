import {
  BLIND_KINDS,
  blindDisplayName,
  blindInfo,
  FINAL_ANTE,
  hasInventoryCheck,
  lakeSuitForHand,
  type BlindInfo,
  BEKCI_CHASED,
  HOCA_CARDS,
  rentRaise,
  bossRule,
  prophecyForHand,
} from './blinds';
import { cardCode, RANKS, SUITS, type Card } from './cards';
import { t } from '../i18n/lang';
import { START_DECKS, startDeckOf, type StartDeckId } from './decks';
import { DIFFICULTIES, type DifficultyId } from './difficulty';
import { instSellValue, rollEdition, wildSlotsUsed } from './editions';
import { HAND_INFO, HAND_TYPES, type HandType } from './hands';
import { Rng, streamRng } from './rng';
import { scoreHand, shortHandsActive } from './scoring';
import { generatePackOptions, PACKS } from './packs';
import { generateShop, isPlaybook, MIN_DECK_SIZE, pickRareWildItem, playbookType, rerollCost, SERVICE_OFFER_SIZE, SERVICES } from './shop';
import { blindTag, FREE_REROLLS, scholarHand, TAGS, WINDFALL_MONEY, type TagDef, type TagId } from './tags';
import { rollSideGame, sideGameBlockReason, type DiceBet, type SideGameId, type SideGameOutcome } from './sideGames';
import {
  applyEventChoice,
  eventChoiceBlock,
  rollEvent,
  type CupsInput,
  type EventChoiceId,
  type EventResult,
  type FightInput,
  type RaceInput,
} from './events';
import { PURSE_MAX, tarotOf, transformCards, type TarotDef } from './tarot';
import type {
  CashoutLine,
  ConsumableId,
  GameState,
  ShopItem,
  PackOffer,
  RoundState,
  ScoreContext,
  ScoreResult,
  WildInstance,
} from './types';
import { sumModifier, WILDS } from './wildcards';

export const SAVE_VERSION = 2;
export const BASE_HANDS = 4;
export const BASE_DISCARDS = 3;
export const BASE_HAND_SIZE = 8;
export const MAX_PLAY = 5;
export const MAX_WILDS = 5;
export const MAX_CONSUMABLES = 2;
export const START_MONEY = 7;
export const BASE_INTEREST_CAP = 5;
export const SPECTRAL_THRESHOLD = 0.25;

export class GameError extends Error {}

function fail(message: string): never {
  throw new GameError(message);
}

function clone(state: GameState): GameState {
  return structuredClone(state);
}

export function newGame(seed: string, startDeck: StartDeckId = 'standard', difficulty: DifficultyId = 'normal'): GameState {
  const deckDef = START_DECKS[startDeck] ?? START_DECKS.standard;
  const diff = DIFFICULTIES[difficulty] ?? DIFFICULTIES.normal;
  const handLevels = Object.fromEntries(HAND_TYPES.map((t) => [t, 1])) as Record<HandType, number>;
  return {
    version: SAVE_VERSION,
    seed,
    ante: 1,
    blindIndex: 0,
    phase: 'blind_select',
    money: START_MONEY + deckDef.moneyBonus + diff.moneyBonus,
    deck: deckDef.cards(),
    handLevels,
    wilds: [],
    consumables: [],
    round: null,
    shop: null,
    packOffer: null,
    cashout: null,
    stats: {
      handsPlayed: 0,
      cardsDiscarded: 0,
      bestHand: 0,
      bestHandType: null,
      typeCounts: {},
      moneyEarned: 0,
      roundsWon: 0,
      wildsBought: 0,
      packsOpened: 0,
    },
    endless: false,
    nextUid: 1,
    notice: null,
    phoenixSaves: 0,
    startDeck: deckDef.id,
    difficulty: diff.id,
  };
}

export function currentBlind(state: GameState): BlindInfo {
  return blindInfo(state.seed, state.ante, BLIND_KINDS[state.blindIndex], state.difficulty);
}

/** The blind the player will face next: after a win (cashout or shop) that is the one after the current blind. */
export function nextBlind(state: GameState): BlindInfo {
  if (state.phase !== 'cashout' && state.phase !== 'shop') return currentBlind(state);
  if (willRetryBlind(state)) return currentBlind(state);
  const ante = state.blindIndex === 2 ? state.ante + 1 : state.ante;
  return blindInfo(state.seed, ante, BLIND_KINDS[(state.blindIndex + 1) % 3], state.difficulty);
}

export function upcomingBlinds(state: GameState): BlindInfo[] {
  return BLIND_KINDS.map((k) => blindInfo(state.seed, state.ante, k, state.difficulty));
}

/** True when a specific Wild Card is silenced this hand (Static / Mega Depo). */
export function isWildDisabled(state: GameState, uid: string): boolean {
  return !!state.round?.disabledWildUid && state.round.disabledWildUid === uid;
}

/** @deprecated Prefer isWildDisabled. */
export function wildsDisabled(_state: GameState): boolean {
  return false;
}

export function activeWildList(state: GameState): WildInstance[] {
  const uid = state.round?.disabledWildUid ?? null;
  if (!uid) return state.wilds;
  return state.wilds.filter((w) => w.uid !== uid);
}

/** Pick which Wild Card to disable; prefers a different uid than `avoid`. */
export function pickStaticDisabledUid(wilds: WildInstance[], rng: Rng, avoid: string | null = null): string | null {
  if (wilds.length === 0) return null;
  if (wilds.length === 1) return wilds[0].uid;
  const pool = avoid ? wilds.filter((w) => w.uid !== avoid) : wilds;
  return rng.pick(pool.length > 0 ? pool : wilds).uid;
}

export function scoreContext(state: GameState): ScoreContext {
  const round = state.round;
  return {
    handLevels: state.handLevels,
    wilds: state.wilds,
    wildsDisabled: false,
    disabledWildUid: round?.disabledWildUid ?? null,
    money: state.money,
    handsLeft: round?.handsLeft ?? BASE_HANDS,
    discardsLeft: round?.discardsLeft ?? BASE_DISCARDS,
    boss: round?.blind.boss ?? null,
    shadeSuit: round?.blind.shadeSuit,
    playedTypes: round?.playedTypes,
    ante: state.ante,
    prophecy: round?.blind.boss === 'avdol' ? prophecyForHand(state.seed, state.ante, round.handsPlayed) : null,
    deckSize: state.deck.length,
  };
}

export function isShortHands(state: GameState): boolean {
  return shortHandsActive(scoreContext(state));
}

export function cardMap(state: GameState): Map<string, Card> {
  return new Map(state.deck.map((c) => [c.id, c]));
}

export function handCards(state: GameState): Card[] {
  if (!state.round) return [];
  const map = cardMap(state);
  return state.round.hand.map((id) => map.get(id)!).filter(Boolean);
}

export function drawPileCards(state: GameState): Card[] {
  if (!state.round) return [];
  const map = cardMap(state);
  return state.round.drawPile.map((id) => map.get(id)!).filter(Boolean);
}

function drawUp(round: RoundState): void {
  while (round.hand.length < round.handSize && round.drawPile.length > 0) {
    round.hand.push(round.drawPile.shift()!);
  }
}

/** Beyefendi Köpek: pick up to `count` random hand cards to show face-down. */
export function pickFaceDownIds(hand: string[], rng: Rng, count = 2): string[] {
  if (hand.length === 0 || count <= 0) return [];
  const n = Math.min(count, hand.length);
  const pool = [...hand];
  const picked: string[] = [];
  for (let i = 0; i < n; i++) {
    const idx = rng.int(pool.length);
    picked.push(pool.splice(idx, 1)[0]!);
  }
  return picked;
}

function refreshKopekFaceDown(round: RoundState): void {
  if (round.blind.boss !== 'kopek') {
    round.faceDownIds = [];
    return;
  }
  const rng = new Rng(round.rngState);
  round.faceDownIds = pickFaceDownIds(round.hand, rng, 2);
  round.rngState = rng.state;
}

export function startRound(prev: GameState): GameState {
  if (prev.phase !== 'blind_select') fail('Not choosing a blind right now.');
  if (prev.event) fail(t('Deal with the event first.'));
  const state = clone(prev);
  const blind = currentBlind(state);
  const wilds = state.wilds;

  let hands = BASE_HANDS + sumModifier(wilds, 'hands');
  if (bossRule(blind.boss) === 'the_hourglass') hands = Math.min(hands, 2);
  const overtime = (state.tags ?? []).indexOf('overtime');
  if (overtime >= 0) {
    hands += 1;
    state.tags!.splice(overtime, 1);
  }
  let discards = BASE_DISCARDS + sumModifier(wilds, 'discards') + startDeckOf(state).discardBonus;
  if (bossRule(blind.boss) === 'the_miser') discards = 0;
  const mods = state.nextBlindMods;
  if (mods) {
    hands += mods.hands ?? 0;
    discards += mods.discards ?? 0;
    state.nextBlindMods = null;
  }
  let handSize = BASE_HAND_SIZE + sumModifier(wilds, 'handSize');
  if (bossRule(blind.boss) === 'the_squeeze' || blind.boss === 'ev_genci') handSize -= 1;

  const roundRng = streamRng(state.seed, 'round', state.ante, state.blindIndex);
  for (const w of state.wilds) {
    if (w.id === 'velvet_oracle') w.suit = roundRng.pick(SUITS);
  }
  const drawPile = streamRng(state.seed, 'deck', state.ante, state.blindIndex).shuffle(state.deck.map((c) => c.id));

  // First hand: Static disables immediately; Mega Depo waits until the 2nd hand.
  const disabledWildUid = bossRule(blind.boss) === 'the_static' ? pickStaticDisabledUid(state.wilds, roundRng) : null;

  if (blind.boss === 'bingol') {
    blind.shadeSuit = lakeSuitForHand(state.seed, state.ante, 0);
  }

  const round: RoundState = {
    blind,
    drawPile,
    hand: [],
    handsLeft: Math.max(1, hands),
    discardsLeft: Math.max(0, discards),
    handSize: Math.max(1, handSize),
    score: 0,
    playedTypes: [],
    rngState: roundRng.state,
    spectralUsed: false,
    handsPlayed: 0,
    disabledWildUid,
    freeDiscardAvailable: hasInventoryCheck(blind.boss),
    faceDownIds: [],
    discardsUsed: 0,
  };
  drawUp(round);
  refreshKopekFaceDown(round);
  state.round = round;
  state.phase = 'round';
  state.cashout = null;
  state.notice = null;
  return state;
}

export function reorderHand(prev: GameState, order: string[]): GameState {
  if (!prev.round) return prev;
  const current = new Set(prev.round.hand);
  if (order.length !== current.size || !order.every((id) => current.has(id))) return prev;
  const state = clone(prev);
  state.round!.hand = [...order];
  return state;
}

/** Sorts the hand by rank (desc) or suit, like a tidy dealer. */
export function sortHand(prev: GameState, by: 'rank' | 'suit'): GameState {
  if (!prev.round) return prev;
  const map = cardMap(prev);
  const suitOrder = { S: 0, H: 1, C: 2, D: 3 };
  // Face-down cards keep their slots: sorting them would leak their rank or suit.
  const hidden = new Set(prev.round.faceDownIds ?? []);
  const visible = prev.round.hand.filter((id) => !hidden.has(id)).sort((a, b) => {
    const ca = map.get(a)!;
    const cb = map.get(b)!;
    if (by === 'rank') return cb.rank - ca.rank || suitOrder[ca.suit] - suitOrder[cb.suit];
    return suitOrder[ca.suit] - suitOrder[cb.suit] || cb.rank - ca.rank;
  });
  let next = 0;
  const order = prev.round.hand.map((id) => (hidden.has(id) ? id : visible[next++]));
  return reorderHand(prev, order);
}

function selectedInHandOrder(state: GameState, ids: string[]): { played: Card[]; held: Card[] } {
  const round = state.round!;
  const wanted = new Set(ids);
  if (wanted.size !== ids.length) fail('Duplicate card selection.');
  for (const id of ids) if (!round.hand.includes(id)) fail('That card is not in your hand.');
  const map = cardMap(state);
  const played: Card[] = [];
  const held: Card[] = [];
  for (const id of round.hand) (wanted.has(id) ? played : held).push(map.get(id)!);
  return { played, held };
}

/** Returns a reason the play is not allowed, or null. */
export function playBlockReason(state: GameState, ids: string[]): string | null {
  const round = state.round;
  if (state.phase !== 'round' || !round) return t('No round in progress.');
  if (ids.length === 0) return t('Select 1 to 5 cards to play.');
  if (ids.length > MAX_PLAY) return t('You can play at most {n} cards.', { n: MAX_PLAY });
  if (round.handsLeft <= 0) return t('No hands left.');
  if (bossRule(round.blind.boss) === 'hoca') {
    const need = hocaRequiredCards(round.hand.length);
    if (ids.length !== need) return t('{boss}: play exactly {n} cards.', { boss: round.blind.name, n: need });
  }
  return null;
}

/** Matematik Hocası: cards every hand must use (5, or the whole hand when fewer are held). */
export function hocaRequiredCards(handLength: number): number {
  return Math.min(HOCA_CARDS, handLength);
}

/** Gece Bekçisi: pick up to `count` random held cards to chase off. */
export function pickChasedIds(hand: string[], rng: Rng, count = BEKCI_CHASED): string[] {
  return pickFaceDownIds(hand, rng, count);
}

export function discardBlockReason(state: GameState, ids: string[]): string | null {
  const round = state.round;
  if (state.phase !== 'round' || !round) return t('No round in progress.');
  if (ids.length === 0) return t('Select cards to discard.');
  if (ids.length > MAX_PLAY) return t('You can discard at most {n} cards.', { n: MAX_PLAY });
  const free = hasInventoryCheck(round.blind.boss) && round.freeDiscardAvailable;
  if (round.discardsLeft <= 0 && !free) return t('No discards left.');
  return null;
}

function wildActive(state: GameState, id: WildInstance['id']): boolean {
  const inst = state.wilds.find((w) => w.id === id);
  return !!inst && !isWildDisabled(state, inst.uid);
}

/** Score the selected cards without changing anything (used for previews and the Odds Lab). */
export function previewPlay(state: GameState, ids: string[]): ScoreResult {
  const { played, held } = selectedInHandOrder(state, ids);
  const ctx = scoreContext(state);
  if (wildActive(state, 'snowball') || wildActive(state, 'snowdrift')) {
    ctx.wilds = ctx.wilds.map((w) =>
      w.id === 'snowball' || w.id === 'snowdrift' ? { ...w, counter: w.counter + 1 } : w,
    );
  }
  return scoreHand(ctx, played, held, new Rng(state.round!.rngState));
}

export type PlayOutcome = 'continue' | 'won' | 'lost' | 'saved';

export interface PlayReport {
  state: GameState;
  result: ScoreResult;
  outcome: PlayOutcome;
  /** The Spectral Dealer returned the hand. */
  spectral: boolean;
}

function computeCashout(state: GameState, round: RoundState, includeReward: boolean): CashoutLine[] {
  const lines: CashoutLine[] = [];
  if (includeReward) lines.push({ label: t('{name} cleared', { name: blindDisplayName(round.blind) }), amount: round.blind.reward });
  if (round.handsLeft > 0) lines.push({ label: t('Unused hands ({n} × $1)', { n: round.handsLeft }), amount: round.handsLeft });
  const tipJar = state.wilds.some((w) => w.id === 'tip_jar');
  if (tipJar && round.discardsLeft > 0) {
    lines.push({ label: t('Tip Jar ({n} × $2)', { n: round.discardsLeft }), amount: round.discardsLeft * 2 });
  }
  const cap = interestCap(state);
  const interest = Math.min(cap, Math.floor(Math.max(0, state.money) / 5));
  if (interest > 0) lines.push({ label: t('Interest ($1 per $5, max ${cap})', { cap }), amount: interest });
  return lines;
}

export function interestCap(state: GameState): number {
  return BASE_INTEREST_CAP + sumModifier(state.wilds, 'interestCap');
}

export function playHand(prev: GameState, ids: string[]): PlayReport {
  const block = playBlockReason(prev, ids);
  if (block) fail(block);
  const state = clone(prev);
  const round = state.round!;
  round.chasedIds = [];

  // Mid-run saves from before disabledWildUid existed still need a target.
  if (bossRule(round.blind.boss) === 'the_static' && state.wilds.length > 0) {
    if (!round.disabledWildUid || !state.wilds.some((w) => w.uid === round.disabledWildUid)) {
      const fix = new Rng(round.rngState);
      round.disabledWildUid = pickStaticDisabledUid(state.wilds, fix);
      round.rngState = fix.state;
    }
  }

  // Mega Depo: every 2nd hand (2, 4, …) shelves one Wild Card for this hand only.
  if (round.blind.boss === 'mega_depo') {
    const handNumber = round.handsPlayed + 1;
    if (handNumber % 2 === 0 && state.wilds.length > 0) {
      const fix = new Rng(round.rngState);
      round.disabledWildUid = pickStaticDisabledUid(state.wilds, fix, round.disabledWildUid);
      round.rngState = fix.state;
    } else {
      round.disabledWildUid = null;
    }
  }

  if (wildActive(state, 'snowball')) {
    for (const w of state.wilds) if (w.id === 'snowball') w.counter += 1;
  }
  if (wildActive(state, 'snowdrift')) {
    for (const w of state.wilds) if (w.id === 'snowdrift') w.counter += 3;
  }

  const { played, held } = selectedInHandOrder(state, ids);
  const rng = new Rng(round.rngState);
  const result = scoreHand(scoreContext(state), played, held, rng);
  round.rngState = rng.state;

  round.score += result.total;
  round.playedTypes.push(result.handType);
  round.handsPlayed += 1;
  // Hand effects never push you below $0, but they do not erase event debt either.
  state.money = Math.max(Math.min(0, state.money), state.money + result.moneyDelta);
  if (result.moneyDelta > 0) state.stats.moneyEarned += result.moneyDelta;

  const stats = state.stats;
  stats.handsPlayed += 1;
  stats.typeCounts[result.handType] = (stats.typeCounts[result.handType] ?? 0) + 1;
  if (result.total > stats.bestHand) {
    stats.bestHand = result.total;
    stats.bestHandType = result.handType;
  }

  const playedSet = new Set(ids);
  round.hand = round.hand.filter((id) => !playedSet.has(id));
  // Played cards are revealed.
  round.faceDownIds = round.faceDownIds.filter((id) => round.hand.includes(id));
  if (result.shattered.length) {
    const gone = new Set(result.shattered);
    state.deck = state.deck.filter((c) => !gone.has(c.id));
    round.drawPile = round.drawPile.filter((id) => !gone.has(id));
  }
  // Inventory Check: non-scoring kickers are shelved to the bottom of the draw pile.
  if (hasInventoryCheck(round.blind.boss)) {
    const scoring = new Set(result.scoringIds);
    const shattered = new Set(result.shattered);
    for (const id of ids) {
      if (scoring.has(id) || shattered.has(id)) continue;
      round.drawPile.push(id);
    }
  }

  let spectral = false;
  const spectralDealer = wildActive(state, 'spectral_dealer');
  if (
    spectralDealer &&
    !round.spectralUsed &&
    round.score < round.blind.target &&
    result.total < round.blind.target * SPECTRAL_THRESHOLD
  ) {
    round.spectralUsed = true;
    spectral = true;
  } else {
    round.handsLeft -= 1;
  }

  // Old saves only: Victor Graves is retired.
  if (round.blind.boss === 'the_house') round.handSize = Math.max(1, round.handSize - 1);

  let outcome: PlayOutcome = 'continue';
  if (round.score >= round.blind.target) {
    outcome = 'won';
    winRound(state, round, true);
  } else {
    if (bossRule(round.blind.boss) === 'emlakci') {
      // Kira Zammı: the landlord raises the rent after every hand that falls short.
      round.blind.target += rentRaise(blindInfo(state.seed, state.ante, 'boss', state.difficulty).target);
    }
    if (bossRule(round.blind.boss) === 'bekci' && round.hand.length > 0) {
      // Düdük: the watchman chases off random held cards before the refill.
      const whistle = new Rng(round.rngState);
      const chased = new Set(pickChasedIds(round.hand, whistle));
      round.rngState = whistle.state;
      round.hand = round.hand.filter((id) => !chased.has(id));
      round.faceDownIds = round.faceDownIds.filter((id) => !chased.has(id));
      round.chasedIds = [...chased];
    }
    drawUp(round);
    const outOfCards = round.hand.length === 0;
    if (round.handsLeft <= 0 || outOfCards) {
      const phoenix = state.wilds.find((w) => w.id === 'ashen_phoenix');
      if (phoenix && !isWildDisabled(state, phoenix.uid)) {
        state.wilds = state.wilds.filter((w) => w !== phoenix);
        state.phoenixSaves += 1;
        state.notice = isRunWinningBlind(state)
          ? t('The Ashen Phoenix saved your run, but the final boss still stands. Shop, then face it again!')
          : t('The Ashen Phoenix burned to ash and saved your run!');
        outcome = 'saved';
        winRound(state, round, false);
      } else {
        outcome = 'lost';
        state.phase = 'game_over';
      }
    } else {
      if (bossRule(round.blind.boss) === 'the_static' && state.wilds.length > 0) {
        // Next hand: re-roll the disabled Wild Card, preferring a different one.
        const prevUid = round.disabledWildUid;
        round.disabledWildUid = pickStaticDisabledUid(state.wilds, rng, prevUid);
        round.rngState = rng.state;
      } else if (round.blind.boss === 'mega_depo') {
        // Clear until the next even hand re-selects at playHand start.
        round.disabledWildUid = null;
      }
      if (round.blind.boss === 'bingol') {
        round.blind.shadeSuit = lakeSuitForHand(state.seed, state.ante, round.handsPlayed);
      }
      if (hasInventoryCheck(round.blind.boss)) round.freeDiscardAvailable = true;
      refreshKopekFaceDown(round);
    }
  }
  return { state, result, outcome, spectral };
}

function winRound(state: GameState, round: RoundState, beaten: boolean): void {
  if (beaten) {
    state.stats.roundsWon += 1;
    for (const w of state.wilds) if (w.id === 'infinity_mirror') w.counter += 1;
    if (round.blind.kind === 'boss') {
      for (const w of state.wilds) if (w.id === 'ashen_phoenix') w.counter += 1;
    }
  }
  grantBlueSeals(state, round);
  state.cashout = computeCashout(state, round, beaten);
  state.phase = 'cashout';
}

/**
 * Blue Seal: each blue-sealed card still held in hand when the round ends
 * gives the Playbook of the last poker hand played (while there is room).
 */
export function grantBlueSeals(state: GameState, round: RoundState): ConsumableId[] {
  const last = round.playedTypes[round.playedTypes.length - 1];
  if (!last) return [];
  const map = cardMap(state);
  const granted: ConsumableId[] = [];
  for (const id of round.hand) {
    if (map.get(id)?.seal !== 'blue') continue;
    if (state.consumables.length >= MAX_CONSUMABLES) break;
    const pb: ConsumableId = `playbook:${last}`;
    state.consumables.push(pb);
    granted.push(pb);
  }
  if (granted.length) {
    const msg =
      granted.length > 1
        ? t('Blue Seal: +{n} {hand} Playbooks.', { n: granted.length, hand: HAND_INFO[last].name })
        : t('Blue Seal: +{n} {hand} Playbook.', { n: granted.length, hand: HAND_INFO[last].name });
    state.sealNote = msg;
  }
  return granted;
}

/** The very first shop of a run (after the Ante 1 Small Blind). */
function isFirstShop(state: GameState): boolean {
  return state.ante === 1 && state.blindIndex === 0;
}

function makeShop(state: GameState, rerolls: number, keepPacks?: ShopItem[]) {
  const guaranteeRare = startDeckOf(state).rareFirstShop && isFirstShop(state) && rerolls === 0;
  return generateShop(state.seed, state.ante, state.blindIndex, rerolls, state.wilds, state.stats.typeCounts, {
    guaranteeRare,
    keepPacks,
  });
}

export function discardCards(prev: GameState, ids: string[]): GameState {
  const block = discardBlockReason(prev, ids);
  if (block) fail(block);
  const state = clone(prev);
  const round = state.round!;
  selectedInHandOrder(state, ids);
  const set = new Set(ids);
  round.hand = round.hand.filter((id) => !set.has(id));
  // Discarded face-down cards are revealed (leave the face-down set).
  round.faceDownIds = round.faceDownIds.filter((id) => !set.has(id) && round.hand.includes(id));
  if (hasInventoryCheck(round.blind.boss) && round.freeDiscardAvailable) {
    round.freeDiscardAvailable = false;
  } else {
    round.discardsLeft -= 1;
  }
  round.discardsUsed += 1;
  state.stats.cardsDiscarded += ids.length;
  if (wildActive(state, 'deepwater_hustler')) {
    for (const w of state.wilds) if (w.id === 'deepwater_hustler') w.counter += 4 * ids.length;
  }
  drawUp(round);
  // New draws stay face-up until the next scoring hand re-rolls Köpek face-downs.
  round.faceDownIds = round.faceDownIds.filter((id) => round.hand.includes(id));
  return state;
}

function isRunWinningBlind(state: GameState): boolean {
  return !state.endless && state.ante === FINAL_ANTE && state.blindIndex === 2;
}

/** The final boss was only survived (phoenix), so the player faces it again after the shop. */
export function willRetryBlind(state: GameState): boolean {
  if (state.retryBlind) return true;
  return state.phase === 'cashout' && isRunWinningBlind(state) && !roundBeaten(state);
}

/** True when the round being cashed out was actually beaten (not just survived by the phoenix). */
function roundBeaten(state: GameState): boolean {
  const round = state.round;
  return !!round && round.score >= round.blind.target;
}

export function cashOut(prev: GameState): GameState {
  if (prev.phase !== 'cashout' || !prev.cashout) fail('Nothing to cash out.');
  const state = clone(prev);
  const total = state.cashout!.reduce((a, l) => a + l.amount, 0);
  state.money += total;
  state.stats.moneyEarned += total;
  state.cashout = null;
  state.notice = null;
  state.sealNote = null;
  if (isRunWinningBlind(state)) {
    if (roundBeaten(state)) {
      state.phase = 'victory';
      state.round = null;
      return state;
    }
    // Survived the final boss only thanks to the phoenix: the run is not won.
    // Shop as usual, then face the same boss again.
    state.retryBlind = true;
  }
  state.round = null;
  state.phase = 'shop';
  state.packOffer = null;
  state.shop = makeShop(state, 0);
  applyShopTags(state);
  return state;
}

export function continueEndless(prev: GameState): GameState {
  if (prev.phase !== 'victory') fail('The run is not won yet.');
  const state = clone(prev);
  state.endless = true;
  state.phase = 'shop';
  state.packOffer = null;
  state.shop = makeShop(state, 0);
  applyShopTags(state);
  return state;
}

export function rerollShop(prev: GameState): GameState {
  if (prev.phase !== 'shop' || !prev.shop) fail('The shop is closed.');
  if (prev.packOffer) fail('Finish opening your pack first.');
  const cost = rerollCost(prev.shop, prev.wilds);
  if (prev.money < cost) fail(`Rerolling costs $${cost}.`);
  const state = clone(prev);
  state.money -= cost;
  const old = prev.shop;
  const free = old.freeRerolls ?? 0;
  const packs = old.items.filter((it) => it.kind === 'pack' && !it.tag);
  state.shop = makeShop(state, old.rerolls + 1, packs);
  state.shop.freeRerolls = Math.max(0, free - 1);
  state.shop.freeRerollsUsed = (old.freeRerollsUsed ?? 0) + (free > 0 ? 1 : 0);
  // Rerolling restocks the shelves, not the back room.
  if (old.sidePlays) state.shop.sidePlays = old.sidePlays;
  if (old.sideGame) state.shop.sideGame = old.sideGame;
  // Tag rewards stay on the shelf until bought.
  for (const item of old.items) if (item.tag && !item.sold) state.shop.items.push({ ...item });
  return state;
}

export interface SideGameReport {
  state: GameState;
  outcome: SideGameOutcome;
}

/** Plays one back-room side game in the shop (dice or slots). */
export function playSideGame(prev: GameState, game: SideGameId, stake: number, bet: DiceBet = 'over'): SideGameReport {
  const block = sideGameBlockReason(prev, stake);
  if (block) fail(block);
  const outcome = rollSideGame(prev, game, stake, bet);
  const state = clone(prev);
  state.money += outcome.payout - stake;
  state.shop!.sidePlays = (prev.shop!.sidePlays ?? 0) + 1;
  state.shop!.sideGame = outcome;
  state.stats.sideGamesPlayed = (state.stats.sideGamesPlayed ?? 0) + 1;
  state.stats.sideGameNet = (state.stats.sideGameNet ?? 0) + outcome.payout - stake;
  return { state, outcome };
}

export function buyBlockReason(state: GameState, index: number): string | null {
  const item = state.shop?.items[index];
  if (state.phase !== 'shop' || !item) return t('The shop is closed.');
  if (state.packOffer) return t('Finish opening your pack first.');
  if (item.sold) return t('Already sold.');
  if (state.money < item.price) return t('You need ${n}.', { n: item.price });
  if (item.kind === 'wild' && item.edition !== 'negative' && wildSlotsUsed(state.wilds) >= MAX_WILDS) {
    return t('You can hold {n} Wild Cards. Sell one first.', { n: MAX_WILDS });
  }
  if (item.kind === 'consumable' && state.consumables.length >= MAX_CONSUMABLES) {
    return t('You can hold {n} Playbooks or Tarots. Use or sell one first.', { n: MAX_CONSUMABLES });
  }
  if (item.kind === 'service' && item.id === 'shredder' && state.deck.length <= MIN_DECK_SIZE) {
    return `Your deck cannot go below ${MIN_DECK_SIZE} cards.`;
  }
  return null;
}

/** Buy a shop item. Services need the chosen deck card ids. Packs open a pick UI. */
export function buyItem(prev: GameState, index: number, cardIds: string[] = []): GameState {
  const block = buyBlockReason(prev, index);
  if (block) fail(block);
  const state = clone(prev);
  const item = state.shop!.items[index];
  if (item.kind === 'pack') {
    return openPack(state, index);
  }
  if (item.kind === 'wild') {
    state.wilds.push({ uid: `w${state.nextUid++}`, id: item.id, counter: 0, ...(item.edition ? { edition: item.edition } : {}) });
    state.stats.wildsBought += 1;
  } else if (item.kind === 'consumable') {
    state.consumables.push(item.id);
  } else {
    const offer = new Set(serviceOffer(prev, index));
    if (cardIds.some((id) => !offer.has(id))) fail('Pick from the offered cards.');
    applyService(state, item.id, cardIds);
  }
  state.money -= item.price;
  item.sold = true;
  return state;
}

function openPack(state: GameState, index: number): GameState {
  const item = state.shop!.items[index];
  if (item.kind !== 'pack') fail('Not a pack.');
  const pack = PACKS[item.id];
  const rng = streamRng(state.seed, 'pack', state.ante, state.blindIndex, state.shop!.rerolls, index, state.stats.packsOpened);
  const options = generatePackOptions(rng, pack, {
    ante: state.ante,
    ownedWilds: new Set(state.wilds.map((w) => w.id)),
    typeCounts: state.stats.typeCounts,
    nextCardId: () => `pack-${state.nextUid++}`,
    deck: state.deck,
  });
  const edRng = streamRng(state.seed, 'pack-edition', state.ante, state.blindIndex, state.shop!.rerolls, index, state.stats.packsOpened);
  for (const opt of options) {
    if (opt.kind !== 'wild') continue;
    const edition = rollEdition(edRng);
    if (edition) opt.edition = edition;
  }
  state.money -= item.price;
  item.sold = true;
  state.stats.packsOpened += 1;
  const offer: PackOffer = {
    packId: item.id,
    shopIndex: index,
    options,
    picksLeft: Math.min(pack.picks, options.length),
    taken: [],
  };
  state.packOffer = offer;
  return state;
}

export function packPickBlockReason(state: GameState, optionIndex: number): string | null {
  const offer = state.packOffer;
  if (!offer) return t('No pack is open.');
  if (offer.picksLeft <= 0) return t('No picks left.');
  if (optionIndex < 0 || optionIndex >= offer.options.length) return t('Invalid pick.');
  if (offer.taken.includes(optionIndex)) return t('Already taken.');
  const opt = offer.options[optionIndex];
  if (opt.kind === 'wild' && opt.edition !== 'negative' && wildSlotsUsed(state.wilds) >= MAX_WILDS) {
    return t('You can hold {n} Wild Cards.', { n: MAX_WILDS });
  }
  if (opt.kind === 'consumable' && state.consumables.length >= MAX_CONSUMABLES) {
    return t('You can hold {n} Playbooks or Tarots.', { n: MAX_CONSUMABLES });
  }
  return null;
}

/** Take one option from the open pack. */
export function pickFromPack(prev: GameState, optionIndex: number): GameState {
  const block = packPickBlockReason(prev, optionIndex);
  if (block) fail(block);
  const state = clone(prev);
  const offer = state.packOffer!;
  const opt = offer.options[optionIndex];
  if (opt.kind === 'wild') {
    state.wilds.push({ uid: `w${state.nextUid++}`, id: opt.id, counter: 0, ...(opt.edition ? { edition: opt.edition } : {}) });
    state.stats.wildsBought += 1;
  } else if (opt.kind === 'consumable') {
    state.consumables.push(opt.id);
  } else if (opt.kind === 'playing') {
    state.deck.push({ ...opt.card });
  } else if (opt.kind === 'upgrade') {
    const card = state.deck.find((c) => c.id === opt.card.id);
    if (!card) fail('Card not in deck.');
    if (opt.enhancement) card.enhancement = opt.enhancement;
    if (opt.seal) card.seal = opt.seal;
  } else if (opt.kind === 'enhancement') {
    const rng = streamRng(state.seed, 'pack-enh', state.nextUid);
    state.deck.push({
      id: `enh-${state.nextUid++}`,
      rank: rng.pick(RANKS),
      suit: rng.pick(SUITS),
      enhancement: opt.enhancement,
    });
  }
  offer.taken.push(optionIndex);
  offer.picksLeft -= 1;
  if (offer.picksLeft <= 0) state.packOffer = null;
  return state;
}

/** Skip remaining pack picks and close the offer. */
export function skipPack(prev: GameState): GameState {
  if (!prev.packOffer) fail('No pack is open.');
  const state = clone(prev);
  state.packOffer = null;
  return state;
}

/**
 * The deck cards a service offers: a few random ones, not the whole deck.
 * Deterministic per seed, shop restock and slot, so reopening shows the same
 * cards (a reroll restocks the service and its offer).
 */
export function serviceOffer(state: GameState, index: number): string[] {
  const rng = streamRng(state.seed, 'service-offer', state.ante, state.blindIndex, state.endless ? 1 : 0, state.shop?.rerolls ?? 0, index);
  return rng.shuffle(state.deck.map((c) => c.id).sort()).slice(0, SERVICE_OFFER_SIZE);
}

function applyService(state: GameState, id: keyof typeof SERVICES, cardIds: string[]): void {
  const service = SERVICES[id];
  const unique = [...new Set(cardIds)];
  if (unique.length === 0) fail('Pick at least one card.');
  if (unique.length > service.picks) fail(`Pick at most ${service.picks} card(s).`);
  const map = cardMap(state);
  for (const cid of unique) if (!map.has(cid)) fail('Card not in deck.');
  if (service.enhancement) {
    for (const cid of unique) map.get(cid)!.enhancement = service.enhancement;
  } else if (service.seal) {
    for (const cid of unique) map.get(cid)!.seal = service.seal;
  } else if (id === 'shredder') {
    if (state.deck.length - unique.length < MIN_DECK_SIZE) fail(`Your deck cannot go below ${MIN_DECK_SIZE} cards.`);
    const set = new Set(unique);
    state.deck = state.deck.filter((c) => !set.has(c.id));
  } else if (id === 'copier') {
    const src = map.get(unique[0])!;
    const copy: Card = { ...src, id: `${cardCode(src)}+${state.nextUid++}` };
    const at = state.deck.indexOf(src);
    state.deck.splice(at + 1, 0, copy);
  }
}

export function sellWild(prev: GameState, uid: string): GameState {
  const inst = prev.wilds.find((w) => w.uid === uid);
  if (!inst) fail('No such Wild Card.');
  if (prev.phase === 'game_over' || prev.phase === 'victory') fail('The run is over.');
  const state = clone(prev);
  state.wilds = state.wilds.filter((w) => w.uid !== uid);
  state.money += instSellValue(inst);
  return state;
}

export function moveWild(prev: GameState, from: number, to: number): GameState {
  if (from === to || from < 0 || to < 0 || from >= prev.wilds.length || to >= prev.wilds.length) return prev;
  const state = clone(prev);
  const [w] = state.wilds.splice(from, 1);
  state.wilds.splice(to, 0, w);
  return state;
}

export function sellConsumable(prev: GameState, index: number): GameState {
  if (!prev.consumables[index]) fail('No such card.');
  const state = clone(prev);
  state.consumables.splice(index, 1);
  state.money += 1;
  return state;
}

export interface ConsumableReport {
  state: GameState;
  /** Playbooks: the hand that levelled up. */
  type: HandType | null;
  /** Tarots: the card that was used. */
  tarot: TarotDef | null;
  /** Short summary for a toast. */
  message: string;
  /** Hand cards destroyed (The Pyre). */
  destroyed: string[];
}

/** Why a tarot cannot be used right now with these selected hand cards, or null. */
export function tarotBlockReason(state: GameState, index: number, cardIds: string[] = []): string | null {
  const id = state.consumables[index];
  const def = id ? tarotOf(id) : null;
  if (!def) return t('No such Tarot.');
  if (state.phase === 'game_over' || state.phase === 'victory') return t('The run is over.');
  const round = state.round;
  if (def.timing === 'round' && (state.phase !== 'round' || !round)) return t('Use it during a blind.');
  if (def.maxCards === 0) return null;
  const unique = new Set(cardIds);
  if (unique.size !== cardIds.length) return t('Duplicate card selection.');
  if (cardIds.length < def.minCards || cardIds.length > def.maxCards) {
    if (def.minCards === def.maxCards)
      return def.minCards > 1
        ? t('Select exactly {n} cards in hand.', { n: def.minCards })
        : t('Select exactly {n} card in hand.', { n: def.minCards });
    return def.minCards <= 1
      ? t('Select up to {n} cards in hand.', { n: def.maxCards })
      : t('Select {min} to {max} cards in hand.', { min: def.minCards, max: def.maxCards });
  }
  for (const cid of cardIds) {
    if (!round!.hand.includes(cid)) return t('That card is not in your hand.');
    if (round!.faceDownIds.includes(cid)) return t('Face-down cards cannot be targeted.');
  }
  if (def.id === 'the_pyre' && state.deck.length - cardIds.length < MIN_DECK_SIZE) {
    return `Your deck cannot go below ${MIN_DECK_SIZE} cards.`;
  }
  return null;
}

function runTarot(state: GameState, def: TarotDef, cardIds: string[]): { message: string; destroyed: string[] } {
  state.stats.tarotsUsed = (state.stats.tarotsUsed ?? 0) + 1;
  const round = state.round;
  if (def.id === 'the_purse') {
    const gain = Math.min(PURSE_MAX, Math.max(0, state.money));
    state.money += gain;
    state.stats.moneyEarned += gain;
    return { message: t('The Purse paid ${n}.', { n: gain }), destroyed: [] };
  }
  if (def.id === 'the_well') {
    round!.discardsLeft += 1;
    return { message: t('The Well: +1 discard this blind.'), destroyed: [] };
  }
  // Card targets, kept in hand order (leftmost first).
  const wanted = new Set(cardIds);
  const ordered = round!.hand.filter((cid) => wanted.has(cid));
  if (def.id === 'the_pyre') {
    state.deck = state.deck.filter((c) => !wanted.has(c.id));
    round!.hand = round!.hand.filter((cid) => !wanted.has(cid));
    round!.drawPile = round!.drawPile.filter((cid) => !wanted.has(cid));
    return {
      message:
        ordered.length > 1
          ? t('The Pyre burned {n} cards.', { n: ordered.length })
          : t('The Pyre burned {n} card.', { n: ordered.length }),
      destroyed: ordered,
    };
  }
  const map = cardMap(state);
  const note = transformCards(
    def,
    ordered.map((cid) => map.get(cid)!),
  );
  return { message: `${def.name}: ${note}.`, destroyed: [] };
}

/** Use a Playbook (any time) or a Tarot (`cardIds` = selected hand cards, when it targets cards). */
export function applyConsumable(prev: GameState, index: number, cardIds: string[] = []): ConsumableReport {
  const id = prev.consumables[index];
  if (!id) fail('No such card.');
  if (!isPlaybook(id)) {
    const block = tarotBlockReason(prev, index, cardIds);
    if (block) fail(block);
    const def = tarotOf(id)!;
    const state = clone(prev);
    state.consumables.splice(index, 1);
    const { message, destroyed } = runTarot(state, def, def.maxCards === 0 ? [] : cardIds);
    return { state, type: null, tarot: def, message, destroyed };
  }
  const state = clone(prev);
  state.consumables.splice(index, 1);
  const type = playbookType(id);
  state.handLevels[type] += 1;
  return { state, type, tarot: null, message: '', destroyed: [] };
}

/* ---------------- Blind skipping and tags ---------------- */

/** The tag the current blind would give if skipped, or null if it cannot be skipped. */
export function skipTag(state: GameState): TagId | null {
  if (state.phase !== 'blind_select' || state.blindIndex > 1 || state.retryBlind) return null;
  return blindTag(state.seed, state.ante, state.blindIndex);
}

export function skipBlockReason(state: GameState): string | null {
  if (state.phase !== 'blind_select') return t('Not choosing a blind right now.');
  if (state.event) return t('Deal with the event first.');
  if (state.blindIndex > 1) return t('The boss blind cannot be skipped.');
  if (state.retryBlind) return t('This blind cannot be skipped.');
  return null;
}

export interface SkipReport {
  state: GameState;
  tag: TagDef;
  /** One-line result for a toast. */
  message: string;
}

/**
 * Skip the Small or Big Blind: no reward, no cash-out and no shop, but the
 * blind's tag. Moves straight on to the next blind of the ante.
 */
export function skipBlind(prev: GameState): SkipReport {
  const block = skipBlockReason(prev);
  if (block) fail(block);
  const state = clone(prev);
  const tag = TAGS[blindTag(state.seed, state.ante, state.blindIndex)];
  let message = t('{name} saved for later.', { name: tag.name });
  if (tag.id === 'windfall') {
    state.money += WINDFALL_MONEY;
    state.stats.moneyEarned += WINDFALL_MONEY;
    message = t('Windfall: +${n}!', { n: WINDFALL_MONEY });
  } else if (tag.id === 'scholar') {
    const type = scholarHand(state.stats.typeCounts);
    state.handLevels[type] += 1;
    message = t('Scholar: {hand} is now Lv.{n}.', { hand: HAND_INFO[type].name, n: state.handLevels[type] });
  } else {
    state.tags = [...(state.tags ?? []), tag.id];
  }
  state.stats.blindsSkipped = (state.stats.blindsSkipped ?? 0) + 1;
  state.skippedBlinds = [...(state.skippedBlinds ?? []), state.blindIndex];
  state.blindIndex += 1;
  state.notice = null;
  return { state, tag, message };
}

/** Pay out every pending shop tag into the shop that just opened. */
function applyShopTags(state: GameState): void {
  const shop = state.shop;
  const pending = state.tags ?? [];
  if (!shop || pending.length === 0) return;
  const keep: TagId[] = [];
  let sale = false;
  for (const id of pending) {
    if (TAGS[id].timing !== 'shop') {
      keep.push(id);
      continue;
    }
    if (id === 'sale') sale = true;
    else if (id === 'free_rerolls') shop.freeRerolls = (shop.freeRerolls ?? 0) + FREE_REROLLS;
    else if (id === 'joker_pack') shop.items.push(tagItem({ kind: 'pack', id: 'joker_jumbo', price: 0, sold: false }, id));
    else if (id === 'arcana_pack') shop.items.push(tagItem({ kind: 'pack', id: 'arcana_mega', price: 0, sold: false }, id));
    else if (id === 'rare_wild') {
      const rng = streamRng(state.seed, 'tag-rare', state.ante, state.blindIndex, shop.items.length);
      const rare = pickRareWildItem(rng, new Set(state.wilds.map((w) => w.id)), new Set(shop.items.map((it) => it.id)));
      if (rare) shop.items.push(tagItem({ ...rare, price: Math.ceil(rare.price / 2) }, id));
    }
  }
  if (sale) for (const item of shop.items) item.price = Math.ceil(item.price / 2);
  state.tags = keep;
}

function tagItem(item: ShopItem, tag: TagId): ShopItem {
  return { ...item, tag };
}

export function leaveShop(prev: GameState): GameState {
  if (prev.phase !== 'shop') fail('The shop is closed.');
  if (prev.packOffer) fail('Finish opening your pack first.');
  const state = clone(prev);
  state.shop = null;
  state.packOffer = null;
  if (state.retryBlind) {
    state.retryBlind = false;
    state.phase = 'blind_select';
    return state;
  }
  state.blindIndex += 1;
  const afterBoss = state.blindIndex > 2;
  if (afterBoss) {
    state.blindIndex = 0;
    state.ante += 1;
    state.skippedBlinds = [];
  }
  state.phase = 'blind_select';
  const event = rollEvent(state, afterBoss);
  if (event) {
    state.event = { id: event, result: null };
    state.eventsSeen = [...(state.eventsSeen ?? []), event];
  }
  return state;
}

export interface EventReport {
  state: GameState;
  result: EventResult;
}

/** Makes a choice in the current casino event. Mini games pass their outcome in `input`. */
export function chooseEvent(prev: GameState, choice: EventChoiceId, input?: FightInput | RaceInput | CupsInput): EventReport {
  const block = eventChoiceBlock(prev, choice);
  if (block) fail(block);
  const state = clone(prev);
  const result = applyEventChoice(state, choice, input, MAX_CONSUMABLES);
  state.event = { ...state.event!, result };
  return { state, result };
}

/** Closes the event panel once its result was shown. */
export function dismissEvent(prev: GameState): GameState {
  if (!prev.event) return prev;
  if (!prev.event.result) fail(t('Make a choice first.'));
  const state = clone(prev);
  const fatal = !!prev.event.result.fatal;
  state.event = null;
  if (fatal) {
    state.phase = 'game_over';
    state.endCause = 'roulette';
  }
  return state;
}

export function wildDef(inst: WildInstance) {
  return WILDS[inst.id];
}
