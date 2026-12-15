/**
 * Pure timing helpers for the full-screen Boss Intro cinematic.
 * Durations are at 1× speed; callers divide by the run's speed setting.
 */

export type BossIntroStage = 'impact' | 'portrait' | 'name' | 'meta' | 'ready' | 'done';

export interface BossIntroTiming {
  /** Screen shake + vignette pulse. */
  impactMs: number;
  /** Portrait / clip glitch-in starts. */
  portraitMs: number;
  /** First letter of the name slam. */
  nameStartMs: number;
  /** Delay between letters (ms at 1×). */
  letterMs: number;
  /** Ante / rule / target fade-in after the name finishes. */
  metaAfterNameMs: number;
  /** Fight CTA + click-anywhere become active (min wall time). */
  readyMs: number;
}

export function bossIntroTiming(dramatic: boolean): BossIntroTiming {
  if (dramatic) {
    return {
      impactMs: 0,
      portraitMs: 180,
      nameStartMs: 520,
      letterMs: 95,
      metaAfterNameMs: 280,
      readyMs: 1800,
    };
  }
  return {
    impactMs: 0,
    portraitMs: 120,
    nameStartMs: 380,
    letterMs: 70,
    metaAfterNameMs: 220,
    readyMs: 1500,
  };
}

/** Wall-clock ms until the name reveal finishes for `letterCount` letters. */
export function nameRevealEndMs(timing: BossIntroTiming, letterCount: number): number {
  const n = Math.max(1, letterCount);
  return timing.nameStartMs + (n - 1) * timing.letterMs + timing.letterMs;
}

export function metaRevealMs(timing: BossIntroTiming, letterCount: number): number {
  return nameRevealEndMs(timing, letterCount) + timing.metaAfterNameMs;
}

/** Scale a 1× duration by speed (2× / 4×) and collapse under reduced motion. */
export function scaleIntroMs(ms: number, speed: number, reduced: boolean): number {
  if (reduced) return Math.min(ms, 40);
  return Math.max(0, ms / Math.max(1, speed));
}

/** Grapheme-ish split that keeps spaces as slam slots (rendered as gaps). */
export function bossNameLetters(name: string): string[] {
  return Array.from(name);
}
