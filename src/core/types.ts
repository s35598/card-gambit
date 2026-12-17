import type { SideGameOutcome } from './sideGames';
import type { ActiveEvent, BlindMods, EventId } from './events';
import type { BossId, BlindInfo } from './blinds';
import type { Card, Enhancement, Seal, Suit } from './cards';
import type { StartDeckId } from './decks';
import type { DifficultyId } from './difficulty';
import type { HandType } from './hands';
import type { TagId } from './tags';
import type { TarotId } from './tarot';

export type WildId =
  | 'velvet_oracle'
  | 'brass_tempo'
  | 'clover_rook'
  | 'neon_pip_colossus'
  | 'deepwater_hustler'
  | 'crescent_trickster'
  | 'gilded_hoarder'
  | 'knights_table'
  | 'spectral_dealer'
  | 'lodestone_lure'
  | 'sandglass_sorceress'
  | 'ashen_phoenix'
  | 'copper_charm'
  | 'heartbreaker'
  | 'prospector'
  | 'gravedigger'
  | 'clubhouse'
  | 'double_vision'
  | 'hat_trick'
  | 'riptide'
  | 'courtiers'
  | 'small_fry'
  | 'snowball'
  | 'minimalist'
  | 'glass_cannon'
  | 'deep_pockets'
  | 'last_call'
  | 'high_roller'
  | 'tip_jar'
  | 'curator'
  | 'corner_cutter'
  | 'throne_room'
  // Expansion set (wild-33 … wild-60)
  | 'blue_chip'
  | 'red_shift'
  | 'ace_high'
  | 'pair_bond'
  | 'misers_mint'
  | 'coin_flip'
  | 'twin_suns'
  | 'straight_arrow'
  | 'flush_fund'
  | 'house_band'
  | 'blood_moon'
  | 'mirror_ace'
  | 'stone_mason'
  | 'spark_coil'
  | 'prism_parade'
  | 'suit_sync'
  | 'snowdrift'
  | 'deck_diet'
  | 'ante_scaler'
  | 'spare_burn'
  | 'iron_reserve'
  | 'crystal_chorus'
  | 'quad_stack'
  | 'spare_hand'
  | 'echo_chamber'
  | 'wild_stack'
  | 'felt_legend'
  | 'infinity_mirror'
  | 'rainbow_hustle'
  | 'kindred_ranks'
  | 'underdog';

/** Rare shiny Wild Card variants (see core/editions.ts). */
export type WildEdition = 'foil' | 'holo' | 'polychrome' | 'negative';

export interface WildInstance {
  uid: string;
  id: WildId;
  /** Scaling counter (chips gained, bosses defeated, …). */
  counter: number;
  /** Foreseen suit for the Velvet Oracle. */
  suit?: Suit;
  /** Foil / Holographic / Polychrome / Negative (missing = plain). */
  edition?: WildEdition;
}

/** Playbooks level up a hand; tarots are one-shot cards used mid-round. Both share the consumable slots. */
export type ConsumableId = `playbook:${HandType}` | `tarot:${TarotId}`;

export type ServiceId =
  | 'kit:etched'
  | 'kit:charged'
  | 'kit:crystal'
  | 'kit:gilded'
  | 'kit:prism'
  | 'kit:iron'
  | 'shredder'
  | 'copier'
  | 'seal:red'
  | 'seal:gold'
  | 'seal:blue';

export type PackFamily = 'joker' | 'standard' | 'playbook' | 'enhancement' | 'arcana' | 'upgrade';
export type PackSize = 'normal' | 'jumbo' | 'mega';
export type PackId = `${PackFamily}_${PackSize}`;

export type PackOption =
  | { kind: 'wild'; id: WildId; edition?: WildEdition }
  | { kind: 'consumable'; id: ConsumableId }
  | { kind: 'playing'; card: Card }
  | { kind: 'enhancement'; enhancement: Enhancement }
  /** Deck Upgrade Pack: puts an enhancement or a seal on a card already in the deck. */
  | { kind: 'upgrade'; card: Card; enhancement?: Enhancement; seal?: Seal };

export interface PackOffer {
  packId: PackId;
  /** Shop slot index this offer came from (for marking sold / UI). */
  shopIndex: number;
  options: PackOption[];
  /** How many options the player may still take. */
  picksLeft: number;
  /** Indices already taken from `options`. */
  taken: number[];
}

export type ShopItem = (
  | { kind: 'wild'; id: WildId; price: number; sold: boolean; featured?: boolean; edition?: WildEdition }
  | { kind: 'consumable'; id: ConsumableId; price: number; sold: boolean; featured?: boolean }
  | { kind: 'service'; id: ServiceId; price: number; sold: boolean; featured?: boolean }
  | { kind: 'pack'; id: PackId; price: number; sold: boolean; featured?: boolean }
) & {
  /** Added by a skip tag; kept on the shelf when the shop is rerolled. */
  tag?: TagId;
};

export interface ShopState {
  items: ShopItem[];
  rerolls: number;
  /** One featured ante special (index into items), or null if none. */
  anteSpecialIndex: number | null;
  /** Reroll Tag: rerolls left that cost nothing. */
  freeRerolls?: number;
  /** Free rerolls already used (they do not raise the reroll price). */
  freeRerollsUsed?: number;
  /** Side games played in this shop visit (missing in old saves = none). */
  sidePlays?: number;
  /** Result of the last side game in this shop, shown in the back room. */
  sideGame?: SideGameOutcome | null;
}

export interface RoundState {
  blind: BlindInfo;
  drawPile: string[];
  hand: string[];
  handsLeft: number;
  discardsLeft: number;
  handSize: number;
  score: number;
  playedTypes: HandType[];
  rngState: number;
  spectralUsed: boolean;
  handsPlayed: number;
  /**
   * Wild Card uid disabled for the current hand (The Static every hand;
   * Mega Depo Canavarı on every 2nd hand). Null when none.
   */
  disabledWildUid: string | null;
  /**
   * Inventory Check bosses: the next discard action this hand does not
   * consume a discard. Refreshed after each scored hand (and at round start).
   */
  freeDiscardAvailable: boolean;
  /**
   * Beyefendi Köpek: card ids currently shown face-down in hand.
   * Re-rolled at the start of each scoring hand; cleared when played/discarded.
   */
  faceDownIds: string[];
  /** Gece Bekçisi: held cards chased off after the last hand (for the UI; missing in old saves). */
  chasedIds?: string[];
  /** How many discard actions happened this blind (for no-discard achievements). */
  discardsUsed: number;
}

export interface CashoutLine {
  label: string;
  amount: number;
}

export interface RunStats {
  handsPlayed: number;
  cardsDiscarded: number;
  bestHand: number;
  bestHandType: HandType | null;
  typeCounts: Partial<Record<HandType, number>>;
  moneyEarned: number;
  roundsWon: number;
  wildsBought: number;
  packsOpened: number;
  /** Small / Big Blinds skipped for a tag (missing in old saves). */
  blindsSkipped?: number;
  /** Tarot cards used (missing in old saves). */
  tarotsUsed?: number;
  /** Side games (dice, slots) played (missing in old saves). */
  sideGamesPlayed?: number;
  /** Money won minus money lost on side games. */
  sideGameNet?: number;
  /** Casino events resolved (missing in old saves). */
  eventsSeen?: number;
}

export type Phase = 'blind_select' | 'round' | 'cashout' | 'shop' | 'game_over' | 'victory';

export interface GameState {
  version: number;
  seed: string;
  ante: number;
  blindIndex: number;
  phase: Phase;
  money: number;
  deck: Card[];
  handLevels: Record<HandType, number>;
  wilds: WildInstance[];
  consumables: ConsumableId[];
  round: RoundState | null;
  shop: ShopState | null;
  /** Active booster pack the player is opening (null when none). */
  packOffer: PackOffer | null;
  cashout: CashoutLine[] | null;
  stats: RunStats;
  endless: boolean;
  nextUid: number;
  /** Messages surfaced to the UI once (e.g. "Ashen Phoenix saved the run"). */
  notice: string | null;
  /** Rounds that were survived thanks to the phoenix. */
  phoenixSaves: number;
  /** Starting deck picked for this run (missing in old saves = standard). */
  startDeck?: StartDeckId;
  /** Missing in old saves: counts as normal. */
  difficulty?: DifficultyId;
  /**
   * The current blind was survived (Ashen Phoenix) but not beaten and must be
   * fought again after the shop. Only used for the run-winning final boss.
   */
  retryBlind?: boolean;
  /** Skip tags waiting for the next shop or blind (missing in old saves = none). */
  tags?: TagId[];
  /** Blind indices skipped in the current ante (for the blind select screen). */
  skippedBlinds?: number[];
  /** Blue Seal reward line for the cash-out screen (cleared on cash out). */
  sealNote?: string | null;
  /** Casino event waiting on the blind select screen (missing = none). */
  event?: ActiveEvent | null;
  /** Events already met this run, so they do not repeat too soon. */
  eventsSeen?: EventId[];
  /** Event effects for the next blind's round (+/- hands, discards). */
  nextBlindMods?: BlindMods | null;
  /** How the run ended when it was not a lost blind (missing = a lost blind). */
  endCause?: 'roulette' | null;
}

/** Everything scoring needs to know about the run, independent of React. */
export interface ScoreContext {
  handLevels: Record<HandType, number>;
  wilds: WildInstance[];
  /** When true, every Wild Card is ignored (test helper / legacy). */
  wildsDisabled: boolean;
  /** The Static: this Wild Card uid is excluded from scoring this hand. */
  disabledWildUid?: string | null;
  money: number;
  /** Hands left *before* this hand is played. */
  handsLeft: number;
  discardsLeft: number;
  boss: BossId | null;
  shadeSuit?: Suit;
  /** Hand types already played this round (for The Contrarian). */
  playedTypes?: HandType[];
  /** Current ante (for ante-scaling Wild Cards). */
  ante?: number;
  /** Muhammad Avdol: the hand type foreseen for this hand (scores ×0). */
  prophecy?: HandType | null;
  /** Cards currently in the run deck (for deck-thinning synergies). */
  deckSize?: number;
}

export type ScoreSource = { type: 'card'; id: string } | { type: 'wild'; uid: string } | { type: 'hand' } | { type: 'boss' };

export type ScoreEventKind = 'chips' | 'mult' | 'xmult' | 'money' | 'retrigger' | 'shatter' | 'debuffed' | 'note';

export interface ScoreEvent {
  kind: ScoreEventKind;
  amount: number;
  source: ScoreSource;
  label: string;
  /** Running totals after this event, for the count-up animation. */
  chips: number;
  mult: number;
}

export interface ScoreResult {
  handType: HandType;
  handLevel: number;
  scoringIds: string[];
  debuffedIds: string[];
  /** JoJo Za Warudo: card id frozen this hand (also listed in debuffedIds). */
  frozenId: string | null;
  baseChips: number;
  baseMult: number;
  events: ScoreEvent[];
  chips: number;
  mult: number;
  total: number;
  moneyDelta: number;
  shattered: string[];
}
