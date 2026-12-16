import type { Phase } from '../core/types';

const TUTORIAL_KEY = 'card-gambit:tutorial:v1';

export interface TutorialStep {
  id: string;
  /** The coach only shows this step while the run is in this phase. */
  phase: Phase;
  title: string;
  body: string;
  /** CSS selector of the element to spotlight (first visible match wins). */
  target: string;
  /** Fallback targets, tried in order when `target` is missing (mobile layouts). */
  alt?: string[];
}

export const TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    id: 'blinds',
    phase: 'blind_select',
    title: 'Pick your blind',
    body: 'Every ante has three blinds: Small, Big and a Boss. Each one sets a score target. Hit it to win cash. Press Play to sit down.',
    target: '.blind-card.current',
  },
  {
    id: 'select',
    phase: 'round',
    title: 'Pick cards',
    body: 'Tap up to 5 cards to select them. Pairs, straights, flushes: any poker hand counts. Score = Chips × Mult.',
    target: '.hand-row',
  },
  {
    id: 'play',
    phase: 'round',
    title: 'Play the hand',
    body: 'Play Hand scores the selected cards. Hands are limited per blind, so make each one count.',
    target: '.act-play',
  },
  {
    id: 'discard',
    phase: 'round',
    title: 'Discard',
    body: 'Discard throws the selected cards away and draws new ones. It costs no hand, but discards are limited too.',
    target: '.act-discard',
  },
  {
    id: 'target',
    phase: 'round',
    title: 'Beat the target',
    body: 'Your score fills this bar. Reach the blind’s target before you run out of hands, or the run ends.',
    target: '.sb-score',
    alt: ['.sb-blind'],
  },
  {
    id: 'shop',
    phase: 'shop',
    title: 'The shop',
    body: 'After each blind you can spend your $ here: Wild Cards, Playbooks that level up hands, booster packs and deck services. Leftover cash earns interest.',
    target: '.shop-grid',
  },
  {
    id: 'wilds',
    phase: 'shop',
    title: 'Wild Cards',
    body: 'Wild Cards are your jokers. Bought ones sit in this tray and trigger on every hand, left to right. Drag to reorder. Tap one to sell it. You can hold 5.',
    target: '.tray-wilds',
  },
];

export interface TutorialProgress {
  /** Index into TUTORIAL_STEPS of the next step to show. */
  step: number;
  done: boolean;
}

/** New players start at step 0; anyone who has already played skips it (no surprise popups for veterans). */
export function initialTutorial(hasPlayedBefore: boolean): TutorialProgress {
  return hasPlayedBefore ? { step: TUTORIAL_STEPS.length, done: true } : { step: 0, done: false };
}

export function currentTutorialStep(progress: TutorialProgress, phase: Phase): TutorialStep | null {
  if (progress.done) return null;
  const step = TUTORIAL_STEPS[progress.step];
  if (!step) return null;
  return step.phase === phase ? step : null;
}

/**
 * When the player moves on without pressing Next (e.g. hits Play during the
 * blind step), jump to the first remaining step for the phase they are in.
 */
export function syncTutorial(progress: TutorialProgress, phase: Phase): TutorialProgress {
  if (progress.done) return progress;
  const cur = TUTORIAL_STEPS[progress.step];
  if (!cur || cur.phase === phase) return progress;
  const idx = TUTORIAL_STEPS.findIndex((s, i) => i > progress.step && s.phase === phase);
  return idx === -1 ? progress : { step: idx, done: false };
}

export function advanceTutorial(progress: TutorialProgress): TutorialProgress {
  const step = progress.step + 1;
  return step >= TUTORIAL_STEPS.length ? { step: TUTORIAL_STEPS.length, done: true } : { step, done: false };
}

export function skipTutorial(): TutorialProgress {
  return { step: TUTORIAL_STEPS.length, done: true };
}

/** One-based step number for the "2 / 7" counter. */
export function tutorialCounter(progress: TutorialProgress): { index: number; total: number } {
  return { index: Math.min(progress.step + 1, TUTORIAL_STEPS.length), total: TUTORIAL_STEPS.length };
}

export function loadTutorial(hasPlayedBefore: boolean): TutorialProgress {
  try {
    const raw = localStorage.getItem(TUTORIAL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<TutorialProgress>;
      if (typeof parsed.step === 'number') {
        const step = Math.max(0, Math.min(TUTORIAL_STEPS.length, Math.floor(parsed.step)));
        return { step, done: !!parsed.done || step >= TUTORIAL_STEPS.length };
      }
    }
  } catch {
    // Fall through to the default.
  }
  return initialTutorial(hasPlayedBefore);
}

export function saveTutorial(progress: TutorialProgress): void {
  try {
    localStorage.setItem(TUTORIAL_KEY, JSON.stringify(progress));
  } catch {
    // Private mode: the coach simply shows again next time.
  }
}

/** Menu "Replay tutorial": start from step 0 on the next run. */
export function resetTutorial(): void {
  saveTutorial({ step: 0, done: false });
}
