import { t } from '../i18n/lang';

export type Suit = 'S' | 'H' | 'D' | 'C';
/** 2..10, J=11, Q=12, K=13, A=14 */
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export type Enhancement = 'etched' | 'charged' | 'crystal' | 'gilded' | 'prism' | 'iron';

/** Card seals (bought as a shop service). A card holds at most one. */
export type Seal = 'red' | 'gold' | 'blue';

export interface Card {
  id: string;
  rank: Rank;
  suit: Suit;
  enhancement?: Enhancement;
  seal?: Seal;
}

export const SUITS: readonly Suit[] = ['S', 'H', 'D', 'C'];
export const RANKS: readonly Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

export const SUIT_SYMBOL: Record<Suit, string> = { S: '♠', H: '♥', D: '♦', C: '♣' };
export const SUIT_NAME: Record<Suit, string> = { S: 'Spades', H: 'Hearts', D: 'Diamonds', C: 'Clubs' };
export const SUIT_INDEX: Record<Suit, number> = { S: 0, H: 1, D: 2, C: 3 };

export function isRed(suit: Suit): boolean {
  return suit === 'H' || suit === 'D';
}

export function rankLabel(rank: Rank): string {
  switch (rank) {
    case 11:
      return 'J';
    case 12:
      return 'Q';
    case 13:
      return 'K';
    case 14:
      return 'A';
    default:
      return String(rank);
  }
}

export function rankName(rank: Rank): string {
  switch (rank) {
    case 11:
      return t('Jack');
    case 12:
      return t('Queen');
    case 13:
      return t('King');
    case 14:
      return t('Ace');
    default:
      return String(rank);
  }
}

/** Chips a card contributes when it scores: pip value, faces 10, aces 11. */
export function cardChips(rank: Rank): number {
  if (rank === 14) return 11;
  if (rank >= 11) return 10;
  return rank;
}

export function isFace(rank: Rank): boolean {
  return rank >= 11 && rank <= 13;
}

export function cardLabel(card: Pick<Card, 'rank' | 'suit'>): string {
  return `${rankLabel(card.rank)}${SUIT_SYMBOL[card.suit]}`;
}

/** Compact code like "AS", "TD", "7H": handy for tests and the equity calculator. */
export function cardCode(card: Pick<Card, 'rank' | 'suit'>): string {
  const r = card.rank === 10 ? 'T' : rankLabel(card.rank);
  return `${r}${card.suit}`;
}

const CODE_RANKS: Record<string, Rank> = {
  '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9,
  T: 10, '10': 10, J: 11, Q: 12, K: 13, A: 14,
};

/** Parse "AS", "10h", "Td" etc. into a card (id = code). */
export function parseCard(code: string): Card {
  const trimmed = code.trim().toUpperCase();
  const suit = trimmed.slice(-1) as Suit;
  const rank = CODE_RANKS[trimmed.slice(0, -1)];
  if (!rank || !SUITS.includes(suit)) throw new Error(`Bad card code: ${code}`);
  return { id: `${rank === 10 ? 'T' : rankLabel(rank)}${suit}`, rank, suit };
}

export function parseCards(codes: string): Card[] {
  return codes
    .split(/[\s,]+/)
    .filter(Boolean)
    .map(parseCard);
}

export function standardDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ id: `${rankLabel(rank)}${suit}`, rank, suit });
    }
  }
  return deck;
}

/** Integer 0..51 used by fast evaluators: rankIndex * 4 + suitIndex. */
export function cardIndex(card: Pick<Card, 'rank' | 'suit'>): number {
  return (card.rank - 2) * 4 + SUIT_INDEX[card.suit];
}

export function indexToCard(index: number): Card {
  const rank = ((index >> 2) + 2) as Rank;
  const suit = SUITS[index & 3];
  return { id: `${rank === 10 ? 'T' : rankLabel(rank)}${suit}`, rank, suit };
}

export const ENHANCEMENT_INFO: Record<
  Enhancement,
  { name: string; text: string; /** Same rule with RichText markup. */ rich: string; short: string; color: string }
> = {
  etched: { name: 'Etched', text: '+30 Chips when scored', rich: '[c:+30 Chips] when scored', short: '+30', color: '#4fd1ff' },
  charged: { name: 'Charged', text: '+4 Mult when scored', rich: '[m:+4 Mult] when scored', short: '+4 M', color: '#ff4f7b' },
  crystal: {
    name: 'Crystal',
    text: '×2 Mult when scored. 1 in 4 chance to shatter',
    rich: '[x:×2 Mult] when scored. [k:1 in 4] chance to shatter',
    short: '×2',
    color: '#b9f3ff',
  },
  gilded: { name: 'Gilded', text: 'Earn $2 when scored', rich: 'Earn [$:$2] when scored', short: '$2', color: '#ffd23f' },
  prism: { name: 'Prism', text: 'Counts as every suit', rich: 'Counts as [k:every suit]', short: 'ALL', color: '#c77dff' },
  iron: { name: 'Iron', text: '×1.5 Mult while held in hand', rich: '[x:×1.5 Mult] while [k:held in hand]', short: '×1.5', color: '#9aa7b8' },
};
