import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  advanceTutorial,
  currentTutorialStep,
  initialTutorial,
  loadTutorial,
  resetTutorial,
  saveTutorial,
  skipTutorial,
  syncTutorial,
  TUTORIAL_STEPS,
} from './tutorial';

function installStorage() {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
  });
  return store;
}

describe('tutorial', () => {
  beforeEach(() => installStorage());
  afterEach(() => vi.unstubAllGlobals());

  it('covers card picking, play, discard, shop and Wild Cards', () => {
    const ids = TUTORIAL_STEPS.map((s) => s.id);
    for (const id of ['select', 'play', 'discard', 'shop', 'wilds']) expect(ids).toContain(id);
  });

  it('starts for new players and stays off for veterans', () => {
    expect(loadTutorial(false)).toEqual({ step: 0, done: false });
    expect(loadTutorial(true).done).toBe(true);
  });

  it('only shows a step in its own phase', () => {
    const p = initialTutorial(false);
    expect(currentTutorialStep(p, 'blind_select')?.id).toBe('blinds');
    expect(currentTutorialStep(p, 'round')).toBeNull();
  });

  it('walks through every step and then finishes', () => {
    let p = initialTutorial(false);
    for (let i = 0; i < TUTORIAL_STEPS.length; i++) p = advanceTutorial(p);
    expect(p.done).toBe(true);
    expect(currentTutorialStep(p, 'shop')).toBeNull();
  });

  it('jumps ahead when the player moves to a later phase', () => {
    const p = syncTutorial(initialTutorial(false), 'round');
    expect(currentTutorialStep(p, 'round')?.id).toBe('select');
    const shop = syncTutorial(p, 'shop');
    expect(currentTutorialStep(shop, 'shop')?.id).toBe('shop');
    // No later blind_select step: stay on the shop steps.
    expect(syncTutorial(shop, 'blind_select')).toBe(shop);
  });

  it('skip, save and replay', () => {
    saveTutorial(skipTutorial());
    expect(loadTutorial(false).done).toBe(true);
    resetTutorial();
    expect(loadTutorial(true)).toEqual({ step: 0, done: false });
  });

  it('clamps corrupt saved progress', () => {
    localStorage.setItem('card-gambit:tutorial:v1', JSON.stringify({ step: 999 }));
    expect(loadTutorial(false).done).toBe(true);
    localStorage.setItem('card-gambit:tutorial:v1', '{oops');
    expect(loadTutorial(false)).toEqual({ step: 0, done: false });
  });
});
