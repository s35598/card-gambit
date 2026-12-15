/**
 * Daily challenge: everyone gets the same seed for the same UTC day, so a
 * friend in another time zone plays the exact same run until midnight UTC.
 */

const pad = (n: number) => String(n).padStart(2, '0');

/** UTC calendar day as YYYY-MM-DD. */
export function utcDayKey(date: Date = new Date()): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** Seed for the daily challenge of the UTC day containing `date`, e.g. DAILY-20261215. */
export function dailySeed(date: Date = new Date()): string {
  return `DAILY-${utcDayKey(date).replace(/-/g, '')}`;
}

export function isDailySeed(seed: string): boolean {
  return /^DAILY-\d{8}$/.test(seed);
}

/** Milliseconds until the next daily challenge (next UTC midnight). */
export function msUntilNextDaily(date: Date = new Date()): number {
  const next = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1);
  return next - date.getTime();
}
