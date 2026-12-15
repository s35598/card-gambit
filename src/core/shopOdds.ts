import { HAND_TYPES, type HandType } from './hands';
import type { Rarity } from './wildcards';

/** Base rarity odds for Wild Cards in the shop and joker packs. Legendary is rare. */
export function rarityWeights(ante: number): Record<Rarity, number> {
  return {
    common: 55,
    uncommon: 28,
    rare: 10 + Math.min(8, ante),
    legendary: Math.max(1, Math.floor(ante / 2)),
  };
}

/** Static base weights before favourite-hand boosting. */
export const PLAYBOOK_BASE_WEIGHTS: Record<HandType, number> = {
  high_card: 4,
  pair: 10,
  two_pair: 10,
  three_kind: 9,
  straight: 8,
  flush: 8,
  full_house: 6,
  four_kind: 3,
  straight_flush: 1.5,
  royal_flush: 0.5,
};

/**
 * Playbook weights biased toward the player's most-played hand types this run.
 * Each play of a hand type multiplies its base weight by (1 + boost * share),
 * so your favourite hand shows up more often in shops and Playbook packs.
 */
export function playbookWeights(
  typeCounts: Partial<Record<HandType, number>> = {},
  boost = 2.5,
): Record<HandType, number> {
  const total = HAND_TYPES.reduce((sum, t) => sum + (typeCounts[t] ?? 0), 0);
  const out = { ...PLAYBOOK_BASE_WEIGHTS };
  if (total <= 0) return out;
  for (const t of HAND_TYPES) {
    const share = (typeCounts[t] ?? 0) / total;
    out[t] = PLAYBOOK_BASE_WEIGHTS[t] * (1 + boost * share);
  }
  return out;
}

/** The hand type with the highest play count (ties → first in HAND_TYPES order). */
export function mostPlayedHand(typeCounts: Partial<Record<HandType, number>>): HandType | null {
  let best: HandType | null = null;
  let bestCount = 0;
  for (const t of HAND_TYPES) {
    const n = typeCounts[t] ?? 0;
    if (n > bestCount) {
      best = t;
      bestCount = n;
    }
  }
  return bestCount > 0 ? best : null;
}
