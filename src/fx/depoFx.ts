/**
 * Helpers for Depo Canavarı cinematic FX (intro / laugh / defeat).
 */

/** Same threshold as the laughing boss face (weak hand vs blind target). */
export const DEPO_LAUGH_SHARE = 0.08;

export function shouldDepoLaugh(opts: {
  outcome: 'continue' | 'won' | 'lost' | 'saved';
  total: number;
  target: number;
}): boolean {
  if (opts.outcome === 'won' || opts.outcome === 'saved') return false;
  if (opts.outcome === 'lost') return true;
  const share = opts.target > 0 ? opts.total / opts.target : 0;
  return share < DEPO_LAUGH_SHARE;
}

/**
 * Hands-between-laughs gate. `cooldown` is hands still blocked after a laugh.
 * Returns the next cooldown and whether a laugh may play now.
 */
export function tickDepoLaughCooldown(cooldown: number, wantsLaugh: boolean): { play: boolean; next: number } {
  if (wantsLaugh && cooldown <= 0) return { play: true, next: 2 };
  if (cooldown > 0) return { play: false, next: cooldown - 1 };
  return { play: false, next: 0 };
}
