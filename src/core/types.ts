import type { BossId, BlindInfo } from './blinds';
import type { Card, Suit } from './cards';
import type { HandType } from './hands';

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
  | 'throne_room';

export interface WildInstance {
  uid: string;
  id: WildId;
  /** Scaling counter (chips gained, bosses defeated, …). */
  counter: number;
  /** Foreseen suit for the Velvet Oracle. */
  suit?: Suit;
}

export type ConsumableId = `playbook:${HandType}`;

export type ServiceId =
  | 'kit:etched'
  | 'kit:charged'
  | 'kit:crystal'
  | 'kit:gilded'
  | 'kit:prism'
  | 'kit:iron'
  | 'shredder'
  | 'copier';

export type ShopItem =
  | { kind: 'wild'; id: WildId; price: number; sold: boolean }
  | { kind: 'consumable'; id: ConsumableId; price: number; sold: boolean }
  | { kind: 'service'; id: ServiceId; price: number; sold: boolean };

export interface ShopState {
  items: ShopItem[];
  rerolls: number;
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
  cashout: CashoutLine[] | null;
  stats: RunStats;
  endless: boolean;
  nextUid: number;
  /** Messages surfaced to the UI once (e.g. "Ashen Phoenix saved the run"). */
  notice: string | null;
  /** Rounds that were survived thanks to the phoenix. */
  phoenixSaves: number;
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
