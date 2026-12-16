/**
 * Pure Doom-style face / boss-portrait mood helpers.
 * UI holds the timed reaction; these map events → expressions and baselines.
 */

export type PlayerFaceMood = 'neutral' | 'happy' | 'ecstatic' | 'sad' | 'angry' | 'nervous' | 'shocked';
export type BossFaceMood = 'menacing' | 'laughing' | 'angry' | 'defeated' | 'smug' | 'nervous' | 'shocked';

/** How long a reaction sticks before returning to baseline (ms). */
export const FACE_HOLD_MS = 2000;

export type FaceEvent =
  | {
      type: 'hand_scored';
      total: number;
      target: number;
      mult: number;
      baseMult: number;
      clearedBlind: boolean;
    }
  | { type: 'blind_lost' }
  | { type: 'discard' }
  | { type: 'burn' }
  | { type: 'boss_intro' };

export interface FaceContext {
  bossActive: boolean;
  handsLeft: number;
}

/** Idle baseline: nervous on a boss (especially last hand), otherwise neutral. */
export function baselinePlayerMood(ctx: FaceContext): PlayerFaceMood {
  if (ctx.bossActive && ctx.handsLeft <= 1) return 'nervous';
  if (ctx.bossActive) return 'nervous';
  return 'neutral';
}

/**
 * Map a discrete game event to a player face mood.
 * Thresholds (vs blind target): shocked ≥100% or huge mult; ecstatic ≥50%;
 * happy ≥15%; sad below ~8%.
 */
export function playerMoodFromEvent(event: FaceEvent, ctx: FaceContext): PlayerFaceMood {
  switch (event.type) {
    case 'blind_lost':
    case 'burn':
      return 'angry';
    case 'discard':
      return 'angry';
    case 'boss_intro':
      return 'nervous';
    case 'hand_scored': {
      const share = event.target > 0 ? event.total / event.target : 0;
      const hugeMult = event.mult >= Math.max(12, event.baseMult * 4);
      if (event.clearedBlind || share >= 1 || hugeMult) return 'shocked';
      if (share >= 0.5) return 'ecstatic';
      if (share >= 0.15) return 'happy';
      if (share < 0.08) return 'sad';
      return baselinePlayerMood(ctx);
    }
    default:
      return baselinePlayerMood(ctx);
  }
}

/** Boss portrait baseline while the blind is live. */
export function baselineBossMood(): BossFaceMood {
  return 'menacing';
}

export function bossMoodFromEvent(event: FaceEvent): BossFaceMood | null {
  switch (event.type) {
    case 'boss_intro':
      return 'menacing';
    case 'blind_lost':
      return 'laughing';
    case 'hand_scored': {
      if (event.clearedBlind) return 'defeated';
      const share = event.target > 0 ? event.total / event.target : 0;
      // Packs without the extra moods fall back (shocked → angry, nervous/smug → menacing).
      if (event.mult >= Math.max(12, event.baseMult * 4)) return 'shocked';
      if (share >= 0.5) return 'angry';
      if (share >= 0.3) return 'nervous';
      if (share < 0.08) return 'laughing';
      if (share < 0.15) return 'smug';
      return 'menacing';
    }
    default:
      return null;
  }
}
