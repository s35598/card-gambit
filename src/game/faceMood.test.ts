import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  FACE_HOLD_MS,
  baselineBossMood,
  baselinePlayerMood,
  bossMoodFromEvent,
  playerMoodFromEvent,
  type FaceContext,
  type FaceEvent,
} from './faceMood';

const idle: FaceContext = { bossActive: false, handsLeft: 4 };
const bossLast: FaceContext = { bossActive: true, handsLeft: 1 };

describe('baselinePlayerMood', () => {
  it('is neutral when idle outside a boss', () => {
    expect(baselinePlayerMood(idle)).toBe('neutral');
  });

  it('is nervous during a boss, especially on the last hand', () => {
    expect(baselinePlayerMood({ bossActive: true, handsLeft: 3 })).toBe('nervous');
    expect(baselinePlayerMood(bossLast)).toBe('nervous');
  });
});

describe('playerMoodFromEvent', () => {
  const scored = (over: Partial<Extract<FaceEvent, { type: 'hand_scored' }>>): FaceEvent => ({
    type: 'hand_scored',
    total: 100,
    target: 1000,
    mult: 2,
    baseMult: 2,
    clearedBlind: false,
    ...over,
  });

  it('maps weak / decent / big / clearing hands', () => {
    expect(playerMoodFromEvent(scored({ total: 50, target: 1000 }), idle)).toBe('sad');
    expect(playerMoodFromEvent(scored({ total: 200, target: 1000 }), idle)).toBe('happy');
    expect(playerMoodFromEvent(scored({ total: 500, target: 1000 }), idle)).toBe('ecstatic');
    expect(playerMoodFromEvent(scored({ total: 1000, target: 1000, clearedBlind: true }), idle)).toBe('shocked');
  });

  it('treats a massive multiplier as shocked', () => {
    expect(playerMoodFromEvent(scored({ total: 100, target: 1000, mult: 20, baseMult: 2 }), idle)).toBe('shocked');
  });

  it('maps lose / burn / discard to angry and boss intro to nervous', () => {
    expect(playerMoodFromEvent({ type: 'blind_lost' }, idle)).toBe('angry');
    expect(playerMoodFromEvent({ type: 'burn' }, idle)).toBe('angry');
    expect(playerMoodFromEvent({ type: 'discard' }, idle)).toBe('angry');
    expect(playerMoodFromEvent({ type: 'boss_intro' }, idle)).toBe('nervous');
  });
});

describe('bossMoodFromEvent', () => {
  it('laughs at weak hands, angers at big ones, defeats on clear', () => {
    expect(bossMoodFromEvent({ type: 'boss_intro' })).toBe('menacing');
    expect(
      bossMoodFromEvent({
        type: 'hand_scored',
        total: 40,
        target: 1000,
        mult: 2,
        baseMult: 2,
        clearedBlind: false,
      }),
    ).toBe('laughing');
    expect(
      bossMoodFromEvent({
        type: 'hand_scored',
        total: 600,
        target: 1000,
        mult: 2,
        baseMult: 2,
        clearedBlind: false,
      }),
    ).toBe('angry');
    expect(
      bossMoodFromEvent({
        type: 'hand_scored',
        total: 1200,
        target: 1000,
        mult: 2,
        baseMult: 2,
        clearedBlind: true,
      }),
    ).toBe('defeated');
    expect(bossMoodFromEvent({ type: 'blind_lost' })).toBe('laughing');
  });

  it('baselines to menacing', () => {
    expect(baselineBossMood()).toBe('menacing');
  });
});

describe('FACE_HOLD_MS', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('is in the 1.5–2.5s reaction window', () => {
    expect(FACE_HOLD_MS).toBeGreaterThanOrEqual(1500);
    expect(FACE_HOLD_MS).toBeLessThanOrEqual(2500);
  });

  it('timed reset returns to baseline after the hold', () => {
    vi.useFakeTimers();
    let mood = playerMoodFromEvent(
      { type: 'hand_scored', total: 500, target: 1000, mult: 2, baseMult: 2, clearedBlind: false },
      idle,
    );
    expect(mood).toBe('ecstatic');
    const id = setTimeout(() => {
      mood = baselinePlayerMood(idle);
    }, FACE_HOLD_MS);
    vi.advanceTimersByTime(FACE_HOLD_MS);
    expect(mood).toBe('neutral');
    clearTimeout(id);
  });
});
