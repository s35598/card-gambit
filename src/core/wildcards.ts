import type { Card, Suit } from './cards';
import { isFace, SUIT_NAME, SUIT_SYMBOL } from './cards';
import type { HandType } from './hands';
import type { Rng } from './rng';
import type { ScoreContext, ScoreEventKind, WildId, WildInstance } from './types';

export type Rarity = 'common' | 'uncommon' | 'rare';

export interface HandCtx {
  ctx: ScoreContext;
  type: HandType;
  contains: Set<HandType>;
  played: Card[];
  scoring: Card[];
  held: Card[];
  /** Money including anything earned earlier in this hand. */
  money: () => number;
}

export type Emit = (kind: ScoreEventKind, amount: number, label: string) => void;

export interface WildDef {
  id: WildId;
  name: string;
  /** Art slot: public/art/wildcards/<art>.png (or .webp). */
  art: string;
  rarity: Rarity;
  cost: number;
  /**
   * Rules text. Inline markup: [c:…] chips, [m:…] mult, [x:…] xmult, [$:…] money,
   * [k:…] keyword. `{n}` is replaced by the instance counter, `{suit}` by its suit.
   */
  text: string;
  /** Extra line shown on owned instances, e.g. the current scaling value. */
  status?: (inst: WildInstance) => string | null;
  flavor: string;
  glyph: string;
  colors: [string, string];
  // Passive modifiers
  handSize?: number;
  hands?: number;
  discards?: number;
  interestCap?: number;
  rerollDiscount?: number;
  shortHands?: boolean;
  // Scoring hooks
  onScoredCard?: (card: Card, h: HandCtx, inst: WildInstance, emit: Emit, rng: Rng) => void;
  onHeldCard?: (card: Card, h: HandCtx, inst: WildInstance, emit: Emit, rng: Rng) => void;
  onHand?: (h: HandCtx, inst: WildInstance, emit: Emit, rng: Rng) => void;
}

export function hasSuit(card: Card, suit: Suit): boolean {
  return card.suit === suit || card.enhancement === 'prism';
}

const defs: WildDef[] = [
  // ----- Illustrated (public/art/wildcards/wild-01..12) -----
  {
    id: 'velvet_oracle',
    name: 'Velvet Oracle',
    art: 'wild-01',
    rarity: 'uncommon',
    cost: 6,
    text: 'Foresees a new suit every round. Scored cards of the foreseen suit give [m:+5 Mult].',
    status: (i) => (i.suit ? `Foreseen: ${SUIT_SYMBOL[i.suit]} ${SUIT_NAME[i.suit]}` : 'Foresees a suit when the round starts'),
    flavor: 'The crystal never lies. The cat sometimes does.',
    glyph: '◉',
    colors: ['#3a0d1a', '#0f4a46'],
    onScoredCard: (card, _h, inst, emit) => {
      if (inst.suit && hasSuit(card, inst.suit)) emit('mult', 5, '+5 Mult');
    },
  },
  {
    id: 'brass_tempo',
    name: 'Brass Tempo',
    art: 'wild-02',
    rarity: 'uncommon',
    cost: 7,
    text: '[x:×2 Mult] if 3 or more scoring cards are arranged in ascending rank order, left to right.',
    flavor: 'Tick. Tock. Check. Raise.',
    glyph: '⌚',
    colors: ['#5c3a12', '#1b3b3a'],
    onHand: (h, _i, emit) => {
      if (h.scoring.length < 3) return;
      const ascending = h.scoring.every((c, i) => i === 0 || c.rank >= h.scoring[i - 1].rank);
      if (ascending) emit('xmult', 2, '×2 Tempo');
    },
  },
  {
    id: 'clover_rook',
    name: 'Clover Rook',
    art: 'wild-03',
    rarity: 'common',
    cost: 5,
    text: 'Shop rerolls cost [$:$2] less. Each scored card has a [k:1 in 4] chance to give [$:$1].',
    flavor: 'Shiny things find their way to him.',
    glyph: '♧',
    colors: ['#14261c', '#6b4a12'],
    rerollDiscount: 2,
    onScoredCard: (_c, _h, _i, emit, rng) => {
      if (rng.chance(0.25)) emit('money', 1, '+$1 Lucky');
    },
  },
  {
    id: 'neon_pip_colossus',
    name: 'Neon Pip Colossus',
    art: 'wild-04',
    rarity: 'uncommon',
    cost: 6,
    text: 'Rolls two dice every hand: [m:+Mult] equal to the total. Doubles give [x:×2 Mult] instead.',
    flavor: 'Built from every lucky roll that ever hit the felt.',
    glyph: '⚄',
    colors: ['#0f4a46', '#5e0f1f'],
    onHand: (_h, _i, emit, rng) => {
      const a = rng.range(1, 6);
      const b = rng.range(1, 6);
      if (a === b) emit('xmult', 2, `Doubles ${a}+${b}! ×2`);
      else emit('mult', a + b, `Rolled ${a}+${b}: +${a + b} Mult`);
    },
  },
  {
    id: 'deepwater_hustler',
    name: 'Deepwater Hustler',
    art: 'wild-05',
    rarity: 'common',
    cost: 5,
    text: 'Gains [c:+4 Chips] for every card you discard.',
    status: (i) => `Currently +${i.counter} Chips`,
    flavor: 'Your trash. His treasure.',
    glyph: '≈',
    colors: ['#0c2a3a', '#2b4a5c'],
    onHand: (_h, inst, emit) => {
      if (inst.counter > 0) emit('chips', inst.counter, `+${inst.counter} Chips`);
    },
  },
  {
    id: 'crescent_trickster',
    name: 'Crescent Trickster',
    art: 'wild-06',
    rarity: 'uncommon',
    cost: 7,
    text: 'Each hand, one random scored card [k:triggers twice].',
    flavor: 'Now you see it. Now you see it again.',
    glyph: '☾',
    colors: ['#2a1240', '#6b4a12'],
  },
  {
    id: 'gilded_hoarder',
    name: 'Gilded Hoarder',
    art: 'wild-07',
    rarity: 'uncommon',
    cost: 6,
    text: 'Raises the interest cap by [$:$5], so you earn interest on up to $50.',
    flavor: 'Every coin is a scale. Every scale is armor.',
    glyph: '$',
    colors: ['#0f3a1f', '#7a5a14'],
    interestCap: 5,
  },
  {
    id: 'knights_table',
    name: "Knight's Table",
    art: 'wild-08',
    rarity: 'uncommon',
    cost: 6,
    text: '[c:+100 Chips] and [m:+8 Mult] if the hand contains a Straight.',
    flavor: 'Always thinking two ranks ahead.',
    glyph: '♞',
    colors: ['#3a0d1a', '#1b3b3a'],
    onHand: (h, _i, emit) => {
      if (!h.contains.has('straight')) return;
      emit('chips', 100, '+100 Chips');
      emit('mult', 8, '+8 Mult');
    },
  },
  {
    id: 'spectral_dealer',
    name: 'Spectral Dealer',
    art: 'wild-09',
    rarity: 'common',
    cost: 5,
    text: 'Once per round, if a hand scores under 25% of the blind, you [k:get that hand back].',
    flavor: 'Some dealers never leave the table.',
    glyph: '☁',
    colors: ['#0f4a46', '#3a0d1a'],
  },
  {
    id: 'lodestone_lure',
    name: 'Lodestone Lure',
    art: 'wild-10',
    rarity: 'uncommon',
    cost: 6,
    text: 'Each scored card that shares a rank or a suit with another scored card gives [m:+3 Mult].',
    flavor: 'Like attracts like. Pairs attract chips.',
    glyph: '∩',
    colors: ['#5e0f1f', '#0f4a46'],
    onScoredCard: (card, h, _i, emit) => {
      const match = h.scoring.some(
        (o) => o !== card && (o.rank === card.rank || o.suit === card.suit || o.enhancement === 'prism' || card.enhancement === 'prism'),
      );
      if (match) emit('mult', 3, '+3 Mult');
    },
  },
  {
    id: 'sandglass_sorceress',
    name: 'Sandglass Sorceress',
    art: 'wild-11',
    rarity: 'rare',
    cost: 8,
    text: '[k:+1 hand] and [k:+1 discard] every round.',
    flavor: 'She keeps the sand from falling. For a price.',
    glyph: '⧗',
    colors: ['#0c2a3a', '#5e0f1f'],
    hands: 1,
    discards: 1,
  },
  {
    id: 'ashen_phoenix',
    name: 'Ashen Phoenix',
    art: 'wild-12',
    rarity: 'rare',
    cost: 9,
    text: 'Gains [x:×0.5 Mult] for every Boss Blind you defeat. If you would lose a round, it [k:burns to ash] and saves the run.',
    status: (i) => `Currently ×${(1 + 0.5 * i.counter).toFixed(1)} Mult`,
    flavor: 'Bet everything. Rise anyway.',
    glyph: '♨',
    colors: ['#5e0f1f', '#7a5a14'],
    onHand: (_h, inst, emit) => {
      const x = 1 + 0.5 * inst.counter;
      if (x > 1) emit('xmult', x, `×${x.toFixed(1)} Mult`);
    },
  },

  // ----- Placeholder art (public/art/wildcards/wild-13..32 when supplied) -----
  {
    id: 'copper_charm',
    name: 'Copper Charm',
    art: 'wild-13',
    rarity: 'common',
    cost: 3,
    text: '[m:+4 Mult].',
    flavor: 'Found it heads up on the casino carpet.',
    glyph: '¢',
    colors: ['#5c3412', '#2a1606'],
    onHand: (_h, _i, emit) => emit('mult', 4, '+4 Mult'),
  },
  {
    id: 'heartbreaker',
    name: 'Heartbreaker',
    art: 'wild-14',
    rarity: 'common',
    cost: 5,
    text: 'Scored ♥ cards give [m:+3 Mult].',
    flavor: 'Plays with your heart. Wins anyway.',
    glyph: '♥',
    colors: ['#5e0f1f', '#2a0610'],
    onScoredCard: (card, _h, _i, emit) => {
      if (hasSuit(card, 'H')) emit('mult', 3, '+3 Mult');
    },
  },
  {
    id: 'prospector',
    name: 'Prospector',
    art: 'wild-15',
    rarity: 'common',
    cost: 5,
    text: 'Scored ♦ cards give [$:$1].',
    flavor: 'There is gold in them thar diamonds.',
    glyph: '♦',
    colors: ['#7a5a14', '#3a0d1a'],
    onScoredCard: (card, _h, _i, emit) => {
      if (hasSuit(card, 'D')) emit('money', 1, '+$1');
    },
  },
  {
    id: 'gravedigger',
    name: 'Gravedigger',
    art: 'wild-16',
    rarity: 'common',
    cost: 5,
    text: 'Scored ♠ cards give [c:+40 Chips].',
    flavor: 'Calls a spade a spade. Then buries it.',
    glyph: '♠',
    colors: ['#14282a', '#031012'],
    onScoredCard: (card, _h, _i, emit) => {
      if (hasSuit(card, 'S')) emit('chips', 40, '+40 Chips');
    },
  },
  {
    id: 'clubhouse',
    name: 'Clubhouse',
    art: 'wild-17',
    rarity: 'common',
    cost: 5,
    text: 'Scored ♣ cards give [c:+15 Chips] and [m:+2 Mult].',
    flavor: 'Members only. Membership: one club.',
    glyph: '♣',
    colors: ['#0f3a1f', '#031012'],
    onScoredCard: (card, _h, _i, emit) => {
      if (!hasSuit(card, 'C')) return;
      emit('chips', 15, '+15 Chips');
      emit('mult', 2, '+2 Mult');
    },
  },
  {
    id: 'double_vision',
    name: 'Double Vision',
    art: 'wild-18',
    rarity: 'common',
    cost: 4,
    text: '[m:+8 Mult] if the hand contains a Pair.',
    flavor: 'Is that two kings, or one very tired king?',
    glyph: '∞',
    colors: ['#1b3b3a', '#5e0f1f'],
    onHand: (h, _i, emit) => {
      if (h.contains.has('pair')) emit('mult', 8, '+8 Mult');
    },
  },
  {
    id: 'hat_trick',
    name: 'Hat Trick',
    art: 'wild-19',
    rarity: 'uncommon',
    cost: 6,
    text: '[x:×2 Mult] if the hand contains Three of a Kind.',
    flavor: 'Three rabbits. One hat. No refunds.',
    glyph: '⚑',
    colors: ['#2a1240', '#1b3b3a'],
    onHand: (h, _i, emit) => {
      if (h.contains.has('three_kind')) emit('xmult', 2, '×2 Mult');
    },
  },
  {
    id: 'riptide',
    name: 'Riptide',
    art: 'wild-20',
    rarity: 'uncommon',
    cost: 6,
    text: '[x:×2 Mult] if the hand contains a Flush.',
    flavor: 'One suit. One current. No way back.',
    glyph: '≋',
    colors: ['#0c2a3a', '#0f4a46'],
    onHand: (h, _i, emit) => {
      if (h.contains.has('flush')) emit('xmult', 2, '×2 Mult');
    },
  },
  {
    id: 'courtiers',
    name: 'Courtiers',
    art: 'wild-21',
    rarity: 'common',
    cost: 5,
    text: 'Scored face cards give [c:+30 Chips].',
    flavor: 'They bow, they scrape, they score.',
    glyph: '♔',
    colors: ['#3a0d1a', '#7a5a14'],
    onScoredCard: (card, _h, _i, emit) => {
      if (isFace(card.rank)) emit('chips', 30, '+30 Chips');
    },
  },
  {
    id: 'small_fry',
    name: 'Small Fry',
    art: 'wild-22',
    rarity: 'common',
    cost: 4,
    text: 'Scored 2s, 3s, 4s and 5s give [m:+4 Mult].',
    flavor: 'Underestimated. Under-ranked. Over-delivering.',
    glyph: '⁵',
    colors: ['#0f4a46', '#14282a'],
    onScoredCard: (card, _h, _i, emit) => {
      if (card.rank <= 5) emit('mult', 4, '+4 Mult');
    },
  },
  {
    id: 'snowball',
    name: 'Snowball',
    art: 'wild-23',
    rarity: 'uncommon',
    cost: 6,
    text: 'Gains [m:+1 Mult] every time you play a hand.',
    status: (i) => `Currently +${i.counter} Mult`,
    flavor: 'Starts small. Never stops.',
    glyph: '❄',
    colors: ['#2b4a5c', '#0c2a3a'],
    onHand: (_h, inst, emit) => {
      if (inst.counter > 0) emit('mult', inst.counter, `+${inst.counter} Mult`);
    },
  },
  {
    id: 'minimalist',
    name: 'Minimalist',
    art: 'wild-24',
    rarity: 'uncommon',
    cost: 6,
    text: '[x:×3 Mult] if you play 3 or fewer cards.',
    flavor: 'Less clutter. More multiplier.',
    glyph: '◇',
    colors: ['#14282a', '#3a3a3a'],
    onHand: (h, _i, emit) => {
      if (h.played.length <= 3) emit('xmult', 3, '×3 Mult');
    },
  },
  {
    id: 'glass_cannon',
    name: 'Glass Cannon',
    art: 'wild-25',
    rarity: 'rare',
    cost: 8,
    text: '[x:×3 Mult]. You get [k:1 fewer hand] every round.',
    flavor: 'Hits like a truck. Breaks like a wine glass.',
    glyph: '✶',
    colors: ['#5e0f1f', '#2b4a5c'],
    hands: -1,
    onHand: (_h, _i, emit) => emit('xmult', 3, '×3 Mult'),
  },
  {
    id: 'deep_pockets',
    name: 'Deep Pockets',
    art: 'wild-26',
    rarity: 'uncommon',
    cost: 6,
    text: '[k:+1 hand size].',
    flavor: 'Room for one more. Always.',
    glyph: '⊔',
    colors: ['#3a2a12', '#14282a'],
    handSize: 1,
  },
  {
    id: 'last_call',
    name: 'Last Call',
    art: 'wild-27',
    rarity: 'uncommon',
    cost: 6,
    text: '[x:×2.5 Mult] on the final hand of the round.',
    flavor: 'The bar closes. The stakes do not.',
    glyph: '⌛',
    colors: ['#3a0d1a', '#0c2a3a'],
    onHand: (h, _i, emit) => {
      if (h.ctx.handsLeft === 1) emit('xmult', 2.5, '×2.5 Last Call');
    },
  },
  {
    id: 'high_roller',
    name: 'High Roller',
    art: 'wild-28',
    rarity: 'uncommon',
    cost: 6,
    text: '[m:+1 Mult] for every [$:$5] you hold.',
    flavor: 'Money talks. It mostly says "Mult".',
    glyph: '♚',
    colors: ['#7a5a14', '#0f3a1f'],
    onHand: (h, _i, emit) => {
      const m = Math.floor(Math.max(0, h.money()) / 5);
      if (m > 0) emit('mult', m, `+${m} Mult`);
    },
  },
  {
    id: 'tip_jar',
    name: 'Tip Jar',
    art: 'wild-29',
    rarity: 'common',
    cost: 4,
    text: 'Earn [$:$2] for every unused discard when you win a round.',
    flavor: 'Thanks for not making a mess.',
    glyph: '⊍',
    colors: ['#2a1606', '#7a5a14'],
  },
  {
    id: 'curator',
    name: 'Curator',
    art: 'wild-30',
    rarity: 'uncommon',
    cost: 6,
    text: 'Enhanced cards give [m:+5 Mult] when scored.',
    flavor: 'Appreciates the finer things. Like Mult.',
    glyph: '❦',
    colors: ['#2a1240', '#5e0f1f'],
    onScoredCard: (card, _h, _i, emit) => {
      if (card.enhancement) emit('mult', 5, '+5 Mult');
    },
  },
  {
    id: 'corner_cutter',
    name: 'Corner Cutter',
    art: 'wild-31',
    rarity: 'rare',
    cost: 8,
    text: 'Flushes and Straights can be made with [k:4 cards].',
    flavor: 'Why walk five steps when four will do?',
    glyph: '⌐',
    colors: ['#14282a', '#5e0f1f'],
    shortHands: true,
  },
  {
    id: 'throne_room',
    name: 'Throne Room',
    art: 'wild-32',
    rarity: 'uncommon',
    cost: 7,
    text: 'Each King [k:held in hand] gives [x:×1.5 Mult].',
    flavor: 'The king does not play. The king presides.',
    glyph: '♕',
    colors: ['#7a5a14', '#3a0d1a'],
    onHeldCard: (card, _h, _i, emit) => {
      if (card.rank === 13) emit('xmult', 1.5, '×1.5 Mult');
    },
  },
];

export const WILDS: Record<WildId, WildDef> = Object.fromEntries(defs.map((d) => [d.id, d])) as Record<WildId, WildDef>;
export const WILD_LIST: readonly WildDef[] = defs;

export function wildSellValue(id: WildId): number {
  return Math.max(1, Math.floor(WILDS[id].cost / 2));
}

export function activeWilds(wilds: WildInstance[], disabled: boolean): WildInstance[] {
  return disabled ? [] : wilds;
}

export function sumModifier(
  wilds: WildInstance[],
  key: 'handSize' | 'hands' | 'discards' | 'interestCap' | 'rerollDiscount',
): number {
  return wilds.reduce((acc, w) => acc + (WILDS[w.id][key] ?? 0), 0);
}

export function hasWild(wilds: WildInstance[], id: WildId): boolean {
  return wilds.some((w) => w.id === id);
}
