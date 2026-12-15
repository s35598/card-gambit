/**
 * Pure helpers for SFX playback: pitch/volume variation, per-key cooldowns,
 * and rising pitch across a scoring sequence.
 */

export interface PlaybackVariation {
  /** Playback rate multiplier (1 = original pitch). */
  rate: number;
  /** Gain multiplier (1 = nominal volume). */
  gain: number;
}

export interface VariationOptions {
  /** Half-width of uniform pitch jitter around 1 (e.g. 0.06 → 0.94–1.06). */
  pitchSpread?: number;
  /** Half-width of uniform gain jitter around 1. */
  gainSpread?: number;
  /** Optional deterministic RNG in [0, 1). */
  random?: () => number;
}

/** Slight random pitch and volume so repeated one-shots don't sound robotic. */
export function varyPlayback(opts: VariationOptions = {}): PlaybackVariation {
  const rand = opts.random ?? Math.random;
  const pitchSpread = opts.pitchSpread ?? 0.06;
  const gainSpread = opts.gainSpread ?? 0.12;
  return {
    rate: 1 + (rand() * 2 - 1) * pitchSpread,
    gain: 1 + (rand() * 2 - 1) * gainSpread,
  };
}

/**
 * Rising pitch for successive scoring triggers.
 * step 0 → 1.0, each step +`perStep` (default +4% / card).
 */
export function scoringPitchRate(step: number, perStep = 0.04, max = 1.48): number {
  const s = Math.max(0, Math.floor(step));
  return Math.min(max, 1 + s * perStep);
}

export interface CooldownGate {
  /** True if this key may fire at `nowMs`. */
  allow(key: string, nowMs: number): boolean;
  /** Record a successful trigger. */
  mark(key: string, nowMs: number): void;
  /** Try to fire: mark and return true, or return false if cooling down. */
  try(key: string, nowMs: number): boolean;
  /** Clear all cooldown state (tests / mute). */
  reset(): void;
}

/** Per-sound cooldown so rapid retriggers don't stack into noise. */
export function createCooldownGate(defaultMs: number, overrides: Record<string, number> = {}): CooldownGate {
  const last = new Map<string, number>();
  const gapFor = (key: string) => overrides[key] ?? defaultMs;
  return {
    allow(key, nowMs) {
      const prev = last.get(key);
      if (prev === undefined) return true;
      return nowMs - prev >= gapFor(key);
    },
    mark(key, nowMs) {
      last.set(key, nowMs);
    },
    try(key, nowMs) {
      if (!this.allow(key, nowMs)) return false;
      this.mark(key, nowMs);
      return true;
    },
    reset() {
      last.clear();
    },
  };
}
