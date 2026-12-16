import type { Card, Suit } from './cards';
import { isFace, SUIT_NAME, SUIT_SYMBOL } from './cards';
import type { HandType } from './hands';
import type { Rng } from './rng';
import type { ScoreContext, ScoreEventKind, WildId, WildInstance } from './types';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'legendary';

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

/** Extra scoring triggers for live cards this hand (card id → extra count). */
export type RetriggerMap = Map<string, { extra: number; uid: string }>;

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
  /** Choose which live scored cards get extra triggers this hand. */
  pickRetriggers?: (live: Card[], h: HandCtx, inst: WildInstance, rng: Rng) => Array<{ card: Card; extra: number }>;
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
    pickRetriggers: (live, _h, _i, rng) => (live.length ? [{ card: live[rng.int(live.length)], extra: 1 }] : []),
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
    text: '[x:×2 Mult] if you play 3 or fewer cards.',
    flavor: 'Less clutter. More multiplier.',
    glyph: '◇',
    colors: ['#14282a', '#3a3a3a'],
    onHand: (h, _i, emit) => {
      if (h.played.length <= 3) emit('xmult', 2, '×2 Mult');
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

  // ----- Expansion set (wild-33 … wild-60) -----
  {
    id: 'blue_chip',
    name: 'Blue Chip',
    art: 'wild-33',
    rarity: 'common',
    cost: 3,
    text: '[c:+25 Chips].',
    flavor: 'Not the casino kind. Well, mostly.',
    glyph: '●',
    colors: ['#0c2a3a', '#2b4a5c'],
    onHand: (_h, _i, emit) => emit('chips', 25, '+25 Chips'),
  },
  {
    id: 'red_shift',
    name: 'Red Shift',
    art: 'wild-34',
    rarity: 'common',
    cost: 3,
    text: '[m:+3 Mult].',
    flavor: 'Everything looks better through crimson glass.',
    glyph: '▲',
    colors: ['#5e0f1f', '#3a0d1a'],
    onHand: (_h, _i, emit) => emit('mult', 3, '+3 Mult'),
  },
  {
    id: 'ace_high',
    name: 'Ace High',
    art: 'wild-35',
    rarity: 'common',
    cost: 5,
    text: 'Scored Aces give [c:+50 Chips].',
    flavor: 'The top of the deck. The top of the score.',
    glyph: 'A',
    colors: ['#7a5a14', '#0f3a1f'],
    onScoredCard: (card, _h, _i, emit) => {
      if (card.rank === 14) emit('chips', 50, '+50 Ace');
    },
  },
  {
    id: 'pair_bond',
    name: 'Pair Bond',
    art: 'wild-36',
    rarity: 'common',
    cost: 4,
    text: '[m:+12 Mult] if the hand contains a Pair.',
    flavor: 'Two is company. Twelve is Mult.',
    glyph: '⚭',
    colors: ['#1b3b3a', '#5e0f1f'],
    onHand: (h, _i, emit) => {
      if (h.contains.has('pair')) emit('mult', 12, '+12 Mult');
    },
  },
  {
    id: 'misers_mint',
    name: "Miser's Mint",
    art: 'wild-37',
    rarity: 'common',
    cost: 4,
    text: 'Earn [$:$1] when you play a hand with no discards left.',
    flavor: 'Pinching pennies. Printing Mult.',
    glyph: '¢',
    colors: ['#2a1606', '#5c3412'],
    onHand: (h, _i, emit) => {
      if (h.ctx.discardsLeft <= 0) emit('money', 1, '+$1 Miser');
    },
  },
  {
    id: 'coin_flip',
    name: 'Coin Flip',
    art: 'wild-38',
    rarity: 'common',
    cost: 4,
    text: 'Each hand: [k:1 in 2] chance of [x:×2 Mult], otherwise [c:+15 Chips].',
    flavor: 'Call it in the air.',
    glyph: '◔',
    colors: ['#7a5a14', '#14282a'],
    onHand: (_h, _i, emit, rng) => {
      if (rng.chance(0.5)) emit('xmult', 2, 'Heads ×2');
      else emit('chips', 15, 'Tails +15');
    },
  },
  {
    id: 'twin_suns',
    name: 'Twin Suns',
    art: 'wild-39',
    rarity: 'uncommon',
    cost: 6,
    text: '[x:×2 Mult] if the hand contains Two Pair.',
    flavor: 'Two stars. Two pairs. One very warm table.',
    glyph: '◎',
    colors: ['#7a5a14', '#5e0f1f'],
    onHand: (h, _i, emit) => {
      if (h.contains.has('two_pair')) emit('xmult', 2, '×2 Twin Suns');
    },
  },
  {
    id: 'straight_arrow',
    name: 'Straight Arrow',
    art: 'wild-40',
    rarity: 'uncommon',
    cost: 6,
    text: '[x:×2 Mult] if the hand contains a Straight.',
    flavor: 'Never bends. Rarely misses.',
    glyph: '→',
    colors: ['#3a2a12', '#0f4a46'],
    onHand: (h, _i, emit) => {
      if (h.contains.has('straight')) emit('xmult', 2, '×2 Straight');
    },
  },
  {
    id: 'flush_fund',
    name: 'Flush Fund',
    art: 'wild-41',
    rarity: 'uncommon',
    cost: 6,
    text: 'Earn [$:$3] if the hand contains a Flush.',
    flavor: 'Liquidity event.',
    glyph: '$',
    colors: ['#0f3a1f', '#5e0f1f'],
    onHand: (h, _i, emit) => {
      if (h.contains.has('flush')) emit('money', 3, '+$3 Flush');
    },
  },
  {
    id: 'house_band',
    name: 'House Band',
    art: 'wild-42',
    rarity: 'uncommon',
    cost: 7,
    text: '[x:×2.5 Mult] if the hand contains a Full House.',
    flavor: 'Three and two. Drums and bass.',
    glyph: '♫',
    colors: ['#2a1240', '#7a5a14'],
    onHand: (h, _i, emit) => {
      if (h.contains.has('full_house')) emit('xmult', 2.5, '×2.5 House Band');
    },
  },
  {
    id: 'blood_moon',
    name: 'Blood Moon',
    art: 'wild-43',
    rarity: 'uncommon',
    cost: 6,
    text: 'Each ♥ [k:held in hand] gives [m:+4 Mult].',
    flavor: 'It hangs over the felt and waits.',
    glyph: '☽',
    colors: ['#5e0f1f', '#2a0610'],
    onHeldCard: (card, _h, _i, emit) => {
      if (hasSuit(card, 'H')) emit('mult', 4, '+4 Mult');
    },
  },
  {
    id: 'mirror_ace',
    name: 'Mirror Ace',
    art: 'wild-44',
    rarity: 'uncommon',
    cost: 7,
    text: 'Each Ace [k:held in hand] gives [x:×1.5 Mult].',
    flavor: 'Reflects greatness. Keeps the change.',
    glyph: '◇',
    colors: ['#2b4a5c', '#7a5a14'],
    onHeldCard: (card, _h, _i, emit) => {
      if (card.rank === 14) emit('xmult', 1.5, '×1.5 Ace');
    },
  },
  {
    id: 'stone_mason',
    name: 'Stone Mason',
    art: 'wild-45',
    rarity: 'uncommon',
    cost: 6,
    text: 'Etched cards give an extra [c:+40 Chips] when scored.',
    flavor: 'Carves value into every face.',
    glyph: '▣',
    colors: ['#14282a', '#5c3412'],
    onScoredCard: (card, _h, _i, emit) => {
      if (card.enhancement === 'etched') emit('chips', 40, '+40 Etched');
    },
  },
  {
    id: 'spark_coil',
    name: 'Spark Coil',
    art: 'wild-46',
    rarity: 'uncommon',
    cost: 6,
    text: 'Charged cards give an extra [m:+6 Mult] when scored.',
    flavor: 'More voltage. Same warranty void.',
    glyph: 'ϟ',
    colors: ['#0f4a46', '#7a5a14'],
    onScoredCard: (card, _h, _i, emit) => {
      if (card.enhancement === 'charged') emit('mult', 6, '+6 Charged');
    },
  },
  {
    id: 'prism_parade',
    name: 'Prism Parade',
    art: 'wild-47',
    rarity: 'uncommon',
    cost: 6,
    text: 'Prism cards give [m:+8 Mult] when scored.',
    flavor: 'Every colour at once. Loudly.',
    glyph: '◬',
    colors: ['#2a1240', '#0f4a46'],
    onScoredCard: (card, _h, _i, emit) => {
      if (card.enhancement === 'prism') emit('mult', 8, '+8 Prism');
    },
  },
  {
    id: 'suit_sync',
    name: 'Suit Sync',
    art: 'wild-48',
    rarity: 'uncommon',
    cost: 6,
    text: '[c:+100 Chips] if every scored card shares a suit.',
    flavor: 'Harmonised. Colour-coded. Paid.',
    glyph: '≋',
    colors: ['#0c2a3a', '#5e0f1f'],
    onHand: (h, _i, emit) => {
      if (h.scoring.length < 2) return;
      const suit = h.scoring[0].suit;
      if (h.scoring.every((c) => hasSuit(c, suit))) emit('chips', 100, '+100 Suit Sync');
    },
  },
  {
    id: 'snowdrift',
    name: 'Snowdrift',
    art: 'wild-49',
    rarity: 'uncommon',
    cost: 5,
    text: 'Gains [c:+3 Chips] every time you play a hand.',
    status: (i) => `Currently +${i.counter} Chips`,
    flavor: 'Soft. Quiet. Unstoppable.',
    glyph: '❄',
    colors: ['#2b4a5c', '#14282a'],
    onHand: (_h, inst, emit) => {
      if (inst.counter > 0) emit('chips', inst.counter, `+${inst.counter} Chips`);
    },
  },
  {
    id: 'deck_diet',
    name: 'Deck Diet',
    art: 'wild-50',
    rarity: 'uncommon',
    cost: 6,
    text: '[m:+3 Mult] for every card below 52 in your deck.',
    flavor: 'Less deck. More Mult. Consult your dealer.',
    glyph: '✂',
    colors: ['#14282a', '#3a0d1a'],
    onHand: (h, _i, emit) => {
      const thin = Math.max(0, 52 - (h.ctx.deckSize ?? 52));
      const m = thin * 3;
      if (m > 0) emit('mult', m, `+${m} Diet`);
    },
  },
  {
    id: 'ante_scaler',
    name: 'Ante Scaler',
    art: 'wild-51',
    rarity: 'uncommon',
    cost: 5,
    text: '[m:+Mult] equal to the current Ante.',
    status: () => null,
    flavor: 'Grows with the blinds. Never shrinks.',
    glyph: '⬆',
    colors: ['#0f3a1f', '#7a5a14'],
    onHand: (h, _i, emit) => {
      const a = h.ctx.ante ?? 1;
      if (a > 0) emit('mult', a, `+${a} Ante`);
    },
  },
  {
    id: 'spare_burn',
    name: 'Spare Burn',
    art: 'wild-52',
    rarity: 'uncommon',
    cost: 6,
    text: '[k:+1 discard] every round.',
    flavor: 'One more chance to fold the wrong card.',
    glyph: '♨',
    colors: ['#5e0f1f', '#14282a'],
    discards: 1,
  },
  {
    id: 'iron_reserve',
    name: 'Iron Reserve',
    art: 'wild-53',
    rarity: 'uncommon',
    cost: 6,
    text: 'Iron cards [k:held in hand] also give [m:+10 Mult].',
    flavor: 'Cold steel. Warm Mult.',
    glyph: '⛨',
    colors: ['#14282a', '#2b4a5c'],
    onHeldCard: (card, _h, _i, emit) => {
      if (card.enhancement === 'iron') emit('mult', 10, '+10 Iron');
    },
  },
  {
    id: 'crystal_chorus',
    name: 'Crystal Chorus',
    art: 'wild-54',
    rarity: 'rare',
    cost: 8,
    text: 'Each Crystal card scored gives [x:×1.5 Mult].',
    flavor: 'They sing in shards.',
    glyph: '◈',
    colors: ['#0f4a46', '#2a1240'],
    onScoredCard: (card, _h, _i, emit) => {
      if (card.enhancement === 'crystal') emit('xmult', 1.5, '×1.5 Crystal');
    },
  },
  {
    id: 'quad_stack',
    name: 'Quad Stack',
    art: 'wild-55',
    rarity: 'rare',
    cost: 8,
    text: '[x:×3 Mult] if the hand contains Four of a Kind.',
    flavor: 'Four of a kind. Three of a Mult.',
    glyph: '⚃',
    colors: ['#5c3412', '#3a0d1a'],
    onHand: (h, _i, emit) => {
      if (h.contains.has('four_kind')) emit('xmult', 3, '×3 Quads');
    },
  },
  {
    id: 'spare_hand',
    name: 'Spare Hand',
    art: 'wild-56',
    rarity: 'rare',
    cost: 8,
    text: '[k:+1 hand] every round.',
    flavor: 'The dealer misdealt. You keep it.',
    glyph: '✚',
    colors: ['#0f4a46', '#7a5a14'],
    hands: 1,
  },
  {
    id: 'echo_chamber',
    name: 'Echo Chamber',
    art: 'wild-57',
    rarity: 'rare',
    cost: 9,
    text: 'Every scored card [k:triggers twice].',
    flavor: 'What you play, you hear again.',
    glyph: '◎',
    colors: ['#2a1240', '#0c2a3a'],
    pickRetriggers: (live) => live.map((card) => ({ card, extra: 1 })),
  },
  {
    id: 'wild_stack',
    name: 'Wild Stack',
    art: 'wild-58',
    rarity: 'rare',
    cost: 8,
    text: '[x:×1.2 Mult] for every Wild Card you own (including this one).',
    flavor: 'The more the merrier. And the deadlier.',
    glyph: '☰',
    colors: ['#3a0d1a', '#0f4a46'],
    onHand: (h, _i, emit) => {
      const n = h.ctx.wilds.length;
      for (let i = 0; i < n; i++) emit('xmult', 1.2, '×1.2 Stack');
    },
  },
  {
    id: 'felt_legend',
    name: 'Felt Legend',
    art: 'wild-59',
    rarity: 'legendary',
    cost: 12,
    text: '[x:×2 Mult]. [k:+1 hand size].',
    flavor: 'They still tell stories about this card.',
    glyph: '★',
    colors: ['#7a5a14', '#5e0f1f'],
    handSize: 1,
    onHand: (_h, _i, emit) => emit('xmult', 2, '×2 Legend'),
  },
  {
    id: 'infinity_mirror',
    name: 'Infinity Mirror',
    art: 'wild-60',
    rarity: 'legendary',
    cost: 14,
    text: 'One random scored card [k:triggers three times]. Gains [x:×0.15 Mult] for every round you win.',
    status: (i) => `Currently ×${(1 + 0.15 * i.counter).toFixed(2)} Mult`,
    flavor: 'Look closer. Closer. There you are again.',
    glyph: '∞',
    colors: ['#2a1240', '#7a5a14'],
    pickRetriggers: (live, _h, _i, rng) => (live.length ? [{ card: live[rng.int(live.length)], extra: 2 }] : []),
    onHand: (_h, inst, emit) => {
      const x = 1 + 0.15 * inst.counter;
      if (x > 1) emit('xmult', x, `×${x.toFixed(2)} Mirror`);
    },
  },
  // ----- Off-suit support (wild-61..63): reasons to play something other than a Flush -----
  {
    id: 'rainbow_hustle',
    name: 'Rainbow Hustle',
    art: 'wild-61',
    rarity: 'common',
    cost: 5,
    text: '[m:+4 Mult] for each different suit among scored cards, if the hand is not a Flush.',
    flavor: 'Four colours, one pocket.',
    glyph: '✣',
    colors: ['#5e0f1f', '#0c2a3a'],
    onHand: (h, _i, emit) => {
      if (h.contains.has('flush')) return;
      const suits = new Set(h.scoring.map((c) => c.suit));
      if (h.scoring.some((c) => c.enhancement === 'prism')) suits.add('S').add('H').add('C').add('D');
      if (suits.size) emit('mult', 4 * suits.size, `+${4 * suits.size} Rainbow`);
    },
  },
  {
    id: 'kindred_ranks',
    name: 'Kindred Ranks',
    art: 'wild-62',
    rarity: 'uncommon',
    cost: 6,
    text: 'Each scored card that shares its rank with another scored card gives [c:+15 Chips] and [m:+2 Mult].',
    flavor: 'Blood is thicker than suits.',
    glyph: '≡',
    colors: ['#3a2a12', '#2a1240'],
    onScoredCard: (card, h, _i, emit) => {
      if (!h.scoring.some((o) => o !== card && o.rank === card.rank)) return;
      emit('chips', 15, '+15 Chips');
      emit('mult', 2, '+2 Mult');
    },
  },
  {
    id: 'underdog',
    name: 'Underdog',
    art: 'wild-63',
    rarity: 'uncommon',
    cost: 7,
    text: '[x:×1.75 Mult] if the hand is a Pair, Two Pair or Three of a Kind.',
    flavor: 'Nobody bets on the little guy. Bet on the little guy.',
    glyph: '⋈',
    colors: ['#0f4a46', '#3a0d1a'],
    onHand: (h, _i, emit) => {
      if (h.type === 'pair' || h.type === 'two_pair' || h.type === 'three_kind') emit('xmult', 1.75, '×1.75 Underdog');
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
