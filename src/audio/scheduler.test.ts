import { describe, expect, it } from 'vitest';
import {
  collectUpcomingSteps,
  loopSteps,
  resetClock,
  stepDuration,
  ticksToCover,
  type SequencerClock,
} from './scheduler';

describe('stepDuration', () => {
  it('matches quarter-note BPM with 16ths', () => {
    // 120 BPM → quarter = 0.5s → 16th = 0.125s
    expect(stepDuration(120, 16)).toBeCloseTo(0.125, 6);
  });

  it('scales with BPM', () => {
    expect(stepDuration(60, 16)).toBeCloseTo(0.25, 6);
    expect(stepDuration(108, 16)).toBeCloseTo((60 / 108) * 0.25, 6);
  });
});

describe('loopSteps', () => {
  it('multiplies bars by stepsPerBar', () => {
    expect(loopSteps(16, 16)).toBe(256);
    expect(loopSteps(24, 16)).toBe(384);
  });
});

describe('collectUpcomingSteps', () => {
  const config = { bpm: 120, stepsPerBar: 16, bars: 2, scheduleAhead: 0.2 };

  it('schedules every step inside the lookahead window without gaps', () => {
    const clock = resetClock(0, 0);
    const first = collectUpcomingSteps(clock, config, 0);
    // 0.2s ahead at 0.125s/step → steps at 0, 0.125 → 2 steps (0.25 is not < 0.2)
    expect(first.map((s) => s.time)).toEqual([0, 0.125]);
    expect(first.map((s) => s.step)).toEqual([0, 1]);
    expect(clock.nextNoteTime).toBeCloseTo(0.25, 6);
    expect(clock.currentStep).toBe(2);
  });

  it('continues without drift across ticks', () => {
    const clock: SequencerClock = { nextNoteTime: 0, currentStep: 0 };
    const all: number[] = [];
    for (let t = 0; t < 1.0; t += 0.025) {
      const batch = collectUpcomingSteps(clock, config, t);
      for (const s of batch) all.push(s.time);
    }
    // Times must be strictly increasing by exactly one step duration.
    const dur = stepDuration(120, 16);
    expect(all.length).toBeGreaterThan(6);
    for (let i = 1; i < all.length; i++) {
      expect(all[i] - all[i - 1]).toBeCloseTo(dur, 8);
    }
  });

  it('wraps step indices inside the loop', () => {
    const total = loopSteps(2, 16); // 32
    const clock: SequencerClock = { nextNoteTime: 0, currentStep: total - 1 };
    const steps = collectUpcomingSteps(clock, { ...config, scheduleAhead: 0.3 }, 0);
    expect(steps[0].step).toBe(total - 1);
    expect(steps[1].step).toBe(0);
    expect(steps[1].bar).toBe(0);
    expect(steps[0].bar).toBe(1);
  });

  it('reports bar and beat correctly', () => {
    const clock = resetClock(0, 0);
    // 16 sixteenths × 0.125s = 2s to reach bar 1
    const steps = collectUpcomingSteps(clock, { ...config, scheduleAhead: 2.1 }, 0);
    const s16 = steps.find((s) => s.step === 16);
    expect(s16?.bar).toBe(1);
    expect(s16?.beat).toBe(0);
    const s5 = steps.find((s) => s.step === 5);
    expect(s5?.bar).toBe(0);
    expect(s5?.beat).toBe(5);
  });
});

describe('ticksToCover', () => {
  it('returns enough ticks to cover a window', () => {
    expect(ticksToCover(1, 25, 0.2)).toBeGreaterThan(40);
  });
});
