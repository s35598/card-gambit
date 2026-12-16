import { useCallback, useRef, useState } from 'react';
import type { AchievementDef } from './achievements';

export interface Toast {
  id: number;
  text: string;
  tone: 'info' | 'error' | 'good';
}

export interface AchievementToast {
  id: number;
  def: AchievementDef;
}

/** How long an achievement toast stays on screen (ms). Keep in sync with --ach-life in achievements.css. */
export const ACH_TOAST_MS = 7000;
/** Gap between achievements unlocked at the same moment, so each gets its own entrance and sound. */
export const ACH_STAGGER_MS = 1100;

export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [achievements, setAchievements] = useState<AchievementToast[]>([]);
  const next = useRef(1);
  /** When the next achievement toast may appear (staggers simultaneous unlocks). */
  const achSlot = useRef(0);

  const push = useCallback((text: string, tone: Toast['tone'] = 'info') => {
    const id = next.current++;
    setToasts((t) => [...t.slice(-2), { id, text, tone }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'error' ? 2200 : 2800);
  }, []);

  const dismissAchievement = useCallback((id: number) => {
    setAchievements((t) => t.filter((x) => x.id !== id));
  }, []);

  /**
   * Shows an achievement toast. Unlocks that land together are queued
   * ACH_STAGGER_MS apart. `onShow` fires as the toast appears (for its sound).
   * Returns the delay before it appears.
   */
  const pushAchievement = useCallback(
    (def: AchievementDef, onShow?: () => void, leadMs = 0) => {
      const id = next.current++;
      const now = performance.now();
      const at = Math.max(now + leadMs, achSlot.current);
      achSlot.current = at + ACH_STAGGER_MS;
      const delay = at - now;
      window.setTimeout(() => {
        setAchievements((t) => [...t.slice(-2), { id, def }]);
        onShow?.();
        window.setTimeout(() => dismissAchievement(id), ACH_TOAST_MS);
      }, delay);
      return delay;
    },
    [dismissAchievement],
  );

  return { toasts, achievements, push, pushAchievement, dismissAchievement };
}
