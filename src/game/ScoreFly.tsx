import { prefersReducedMotion } from '../fx/fx';
import { fmtInt } from './format';

interface ScoreFlyProps {
  amount: number;
  /** Bumps to re-trigger the fly animation. */
  token: number;
}

/**
 * Flies a "+N" label from the play-area total toward the round-score counter.
 * Uses CSS transforms only; skipped when prefers-reduced-motion is on.
 */
export function ScoreFly({ amount, token }: ScoreFlyProps) {
  if (!amount || prefersReducedMotion()) return null;

  return (
    <div className="score-fly" aria-hidden key={token}>
      <span className="score-fly-num pixel">+{fmtInt(amount)}</span>
    </div>
  );
}
