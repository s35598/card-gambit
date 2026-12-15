export const HAND_TYPES = [
  'high_card',
  'pair',
  'two_pair',
  'three_kind',
  'straight',
  'flush',
  'full_house',
  'four_kind',
  'straight_flush',
  'royal_flush',
] as const;

export type HandType = (typeof HAND_TYPES)[number];

export interface HandInfo {
  name: string;
  chips: number;
  mult: number;
  levelChips: number;
  levelMult: number;
  example: string;
}

export const HAND_INFO: Record<HandType, HandInfo> = {
  high_card: { name: 'High Card', chips: 5, mult: 1, levelChips: 10, levelMult: 1, example: 'AS 9D 7C 4H 2S' },
  pair: { name: 'Pair', chips: 10, mult: 2, levelChips: 15, levelMult: 1, example: 'KS KH' },
  two_pair: { name: 'Two Pair', chips: 20, mult: 2, levelChips: 20, levelMult: 1, example: '8S 8D 4C 4H' },
  three_kind: { name: 'Three of a Kind', chips: 30, mult: 3, levelChips: 20, levelMult: 2, example: '7S 7H 7D' },
  straight: { name: 'Straight', chips: 30, mult: 4, levelChips: 30, levelMult: 3, example: '5C 6D 7H 8S 9C' },
  flush: { name: 'Flush', chips: 35, mult: 4, levelChips: 15, levelMult: 2, example: '2H 6H 9H JH KH' },
  full_house: { name: 'Full House', chips: 40, mult: 4, levelChips: 25, levelMult: 2, example: 'QS QH QD 3C 3S' },
  four_kind: { name: 'Four of a Kind', chips: 60, mult: 7, levelChips: 30, levelMult: 3, example: '9S 9H 9D 9C' },
  straight_flush: { name: 'Straight Flush', chips: 100, mult: 8, levelChips: 40, levelMult: 4, example: '6S 7S 8S 9S TS' },
  royal_flush: { name: 'Royal Flush', chips: 120, mult: 10, levelChips: 50, levelMult: 4, example: 'TD JD QD KD AD' },
};

export function handBase(type: HandType, level: number): { chips: number; mult: number } {
  const info = HAND_INFO[type];
  const extra = Math.max(0, level - 1);
  return { chips: info.chips + info.levelChips * extra, mult: info.mult + info.levelMult * extra };
}

export function handRankIndex(type: HandType): number {
  return HAND_TYPES.indexOf(type);
}

/** Hand types whose card pattern is "contained" in a hand, e.g. a Full House contains a Pair. */
export function containedHands(type: HandType): Set<HandType> {
  const set = new Set<HandType>([type]);
  switch (type) {
    case 'royal_flush':
    case 'straight_flush':
      set.add('straight').add('flush').add('straight_flush');
      break;
    case 'four_kind':
      set.add('three_kind').add('pair');
      break;
    case 'full_house':
      set.add('three_kind').add('pair').add('two_pair');
      break;
    case 'three_kind':
      set.add('pair');
      break;
    case 'two_pair':
      set.add('pair');
      break;
  }
  return set;
}
