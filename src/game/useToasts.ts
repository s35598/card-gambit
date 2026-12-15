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

export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [achievements, setAchievements] = useState<AchievementToast[]>([]);
  const next = useRef(1);

  const push = useCallback((text: string, tone: Toast['tone'] = 'info') => {
    const id = next.current++;
    setToasts((t) => [...t.slice(-2), { id, text, tone }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'error' ? 2200 : 2800);
  }, []);

  const pushAchievement = useCallback((def: AchievementDef) => {
    const id = next.current++;
    setAchievements((t) => [...t.slice(-2), { id, def }]);
    window.setTimeout(() => setAchievements((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  return { toasts, achievements, push, pushAchievement };
}
