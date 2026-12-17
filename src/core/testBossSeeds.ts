import { bossForAnte, FINAL_ANTE, type BossId } from './blinds';

/** Test helper: a seed + ante where `boss` is the boss blind (Endless antes for non-favourites). */
export function seedWithBoss(boss: BossId, prefix: string, tries = 400): { seed: string; ante: number } {
  for (let i = 0; i < tries; i++) {
    const seed = `${prefix}${i}`;
    for (let ante = 1; ante <= FINAL_ANTE + 8; ante++) if (bossForAnte(seed, ante) === boss) return { seed, ante };
  }
  throw new Error(`no seed with ${boss}`);
}
