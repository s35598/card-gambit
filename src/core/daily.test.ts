import { describe, expect, it } from 'vitest';
import { dailySeed, isDailySeed, msUntilNextDaily, utcDayKey } from './daily';
import { newGame, startRound } from './game';
import { normalizeSeed } from './rng';

describe('daily challenge seed', () => {
  it('is the same for every moment of one UTC day', () => {
    const morning = new Date('2026-12-15T00:00:00Z');
    const night = new Date('2026-12-15T23:59:59.999Z');
    expect(dailySeed(morning)).toBe('DAILY-20261215');
    expect(dailySeed(night)).toBe('DAILY-20261215');
  });

  it('uses the UTC day, not the local one', () => {
    // 01:30 in Istanbul (UTC+3) on the 16th is still the 15th in UTC.
    expect(dailySeed(new Date('2026-12-16T01:30:00+03:00'))).toBe('DAILY-20261215');
    expect(utcDayKey(new Date('2026-12-16T01:30:00+03:00'))).toBe('2026-12-15');
  });

  it('changes at UTC midnight and pads months and days', () => {
    expect(dailySeed(new Date('2026-12-16T00:00:00Z'))).toBe('DAILY-20261216');
    expect(dailySeed(new Date('2027-01-05T12:00:00Z'))).toBe('DAILY-20270105');
    expect(dailySeed(new Date('2026-12-31T23:59:59Z'))).not.toBe(dailySeed(new Date('2027-01-01T00:00:00Z')));
  });

  it('survives seed normalization and drives the same run', () => {
    const seed = dailySeed(new Date('2026-12-15T10:00:00Z'));
    expect(normalizeSeed(seed)).toBe(seed);
    expect(isDailySeed(seed)).toBe(true);
    expect(isDailySeed('NEON-7Q2K')).toBe(false);
    expect(startRound(newGame(seed)).round!.hand).toEqual(startRound(newGame(seed)).round!.hand);
  });

  it('counts down to the next UTC midnight', () => {
    expect(msUntilNextDaily(new Date('2026-12-15T23:00:00Z'))).toBe(3_600_000);
  });
});
