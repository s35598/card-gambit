import { standardDeck, type Card } from './cards';

/** Starting decks chosen on the menu before a new run. */
export type StartDeckId = 'standard' | 'red' | 'gold' | 'half' | 'ghost';

export interface StartDeckDef {
  id: StartDeckId;
  name: string;
  text: string;
  /** Short glyph shown on the picker tile. */
  glyph: string;
  /** Extra discards every round. */
  discardBonus: number;
  /** Extra starting money. */
  moneyBonus: number;
  /** The first shop guarantees a rare Wild Card. */
  rareFirstShop: boolean;
  cards: () => Card[];
}

export const START_DECKS: Record<StartDeckId, StartDeckDef> = {
  standard: {
    id: 'standard',
    name: 'Standard Deck',
    text: 'The classic 52 cards. No tricks.',
    glyph: '♠',
    discardBonus: 0,
    moneyBonus: 0,
    rareFirstShop: false,
    cards: standardDeck,
  },
  red: {
    id: 'red',
    name: 'Red Deck',
    text: '+1 discard every round.',
    glyph: '♥',
    discardBonus: 1,
    moneyBonus: 0,
    rareFirstShop: false,
    cards: standardDeck,
  },
  gold: {
    id: 'gold',
    name: 'Gold Deck',
    text: 'Start the run with +$10.',
    glyph: '$',
    discardBonus: 0,
    moneyBonus: 10,
    rareFirstShop: false,
    cards: standardDeck,
  },
  half: {
    id: 'half',
    name: 'Half Deck',
    text: 'Only Spades and Hearts: 26 cards, so Flushes come easy.',
    glyph: '½',
    discardBonus: 0,
    moneyBonus: 0,
    rareFirstShop: false,
    cards: () => standardDeck().filter((c) => c.suit === 'S' || c.suit === 'H'),
  },
  ghost: {
    id: 'ghost',
    name: 'Ghost Deck',
    text: 'The first shop always offers a rare Wild Card.',
    glyph: '☽',
    discardBonus: 0,
    moneyBonus: 0,
    rareFirstShop: true,
    cards: standardDeck,
  },
};

export const START_DECK_LIST: StartDeckDef[] = Object.values(START_DECKS);

/** Old saves have no deck field: they were Standard runs. */
export function startDeckOf(state: { startDeck?: StartDeckId | null }): StartDeckDef {
  return START_DECKS[state.startDeck ?? 'standard'] ?? START_DECKS.standard;
}

export function isStartDeckId(value: unknown): value is StartDeckId {
  return typeof value === 'string' && value in START_DECKS;
}
