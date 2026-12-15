import { describe, expect, it } from 'vitest';
import { createCooldownGate, scoringPitchRate, varyPlayback } from './sfxUtil';

describe('varyPlayback', () => {
  it('stays near 1 with deterministic mid RNG', () => {
    const v = varyPlayback({ random: () => 0.5, pitchSpread: 0.06, gainSpread: 0.1 });
    expect(v.rate).toBeCloseTo(1, 5);
    expect(v.gain).toBeCloseTo(1, 5);
  });

  it('spreads pitch and gain at the extremes', () => {
    const lo = varyPlayback({ random: () => 0, pitchSpread: 0.08, gainSpread: 0.2 });
    const hi = varyPlayback({ random: () => 0.999999, pitchSpread: 0.08, gainSpread: 0.2 });
    expect(lo.rate).toBeCloseTo(0.92, 2);
    expect(hi.rate).toBeCloseTo(1.08, 2);
    expect(lo.gain).toBeLessThan(1);
    expect(hi.gain).toBeGreaterThan(1);
  });
});

describe('scoringPitchRate', () => {
  it('rises per step and clamps', () => {
    expect(scoringPitchRate(0)).toBe(1);
    expect(scoringPitchRate(1)).toBeCloseTo(1.04, 5);
    expect(scoringPitchRate(5)).toBeCloseTo(1.2, 5);
    expect(scoringPitchRate(100)).toBe(1.48);
  });
});

describe('createCooldownGate', () => {
  it('allows the first trigger then blocks until the gap elapses', () => {
    const gate = createCooldownGate(80, { chips: 40 });
    expect(gate.try('click', 1000)).toBe(true);
    expect(gate.try('click', 1050)).toBe(false);
    expect(gate.try('click', 1080)).toBe(true);
    expect(gate.try('chips', 2000)).toBe(true);
    expect(gate.try('chips', 2020)).toBe(false);
    expect(gate.try('chips', 2040)).toBe(true);
  });

  it('tracks keys independently and resets', () => {
    const gate = createCooldownGate(100);
    expect(gate.try('a', 0)).toBe(true);
    expect(gate.try('b', 0)).toBe(true);
    expect(gate.allow('a', 50)).toBe(false);
    gate.reset();
    expect(gate.allow('a', 50)).toBe(true);
  });
});
