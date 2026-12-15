/**
 * Shared cinematic helpers for portrait bosses (Depo, Doktor, Ev Genci,
 * Bingöl, Mega Depo, …). Thresholds match the laughing boss face.
 */

/** Weak hand vs blind target — same share as the laughing face mood. */
export const BOSS_LAUGH_SHARE = 0.08;

export function shouldBossLaugh(opts: {
  outcome: 'continue' | 'won' | 'lost' | 'saved';
  total: number;
  target: number;
  /** Override share threshold (defaults to BOSS_LAUGH_SHARE). */
  laughShare?: number;
}): boolean {
  if (opts.outcome === 'won' || opts.outcome === 'saved') return false;
  if (opts.outcome === 'lost') return true;
  const share = opts.target > 0 ? opts.total / opts.target : 0;
  return share < (opts.laughShare ?? BOSS_LAUGH_SHARE);
}

/**
 * Hands-between-laughs gate. `cooldown` is hands still blocked after a laugh.
 * Returns the next cooldown and whether a laugh may play now.
 */
export function tickBossLaughCooldown(
  cooldown: number,
  wantsLaugh: boolean,
  blockHands = 2,
): { play: boolean; next: number } {
  if (wantsLaugh && cooldown <= 0) return { play: true, next: Math.max(1, blockHands) };
  if (cooldown > 0) return { play: false, next: cooldown - 1 };
  return { play: false, next: 0 };
}

/** @deprecated Prefer shouldBossLaugh. */
export const DEPO_LAUGH_SHARE = BOSS_LAUGH_SHARE;
/** @deprecated Prefer shouldBossLaugh. */
export const shouldDepoLaugh = shouldBossLaugh;
/** @deprecated Prefer tickBossLaughCooldown. */
export const tickDepoLaughCooldown = tickBossLaughCooldown;
