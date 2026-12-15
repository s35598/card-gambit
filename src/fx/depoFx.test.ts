import { describe, expect, it } from 'vitest';
import { FX_NAMES } from './fx';
import { shouldDepoLaugh, tickDepoLaughCooldown } from './depoFx';

describe('Depo FX registry', () => {
  it('registers depo-intro, depo-laugh, and depo-defeat', () => {
    expect(FX_NAMES).toContain('depo-intro');
    expect(FX_NAMES).toContain('depo-laugh');
    expect(FX_NAMES).toContain('depo-defeat');
  });
});

describe('shouldDepoLaugh', () => {
  it('laughs on weak hands and losses, not on wins', () => {
    expect(shouldDepoLaugh({ outcome: 'lost', total: 0, target: 1000 })).toBe(true);
    expect(shouldDepoLaugh({ outcome: 'continue', total: 50, target: 1000 })).toBe(true);
    expect(shouldDepoLaugh({ outcome: 'continue', total: 200, target: 1000 })).toBe(false);
    expect(shouldDepoLaugh({ outcome: 'won', total: 1200, target: 1000 })).toBe(false);
  });
});

describe('tickDepoLaughCooldown', () => {
  it('allows a laugh then blocks the next two hands', () => {
    let cd = 0;
    let r = tickDepoLaughCooldown(cd, true);
    expect(r.play).toBe(true);
    cd = r.next;
    r = tickDepoLaughCooldown(cd, true);
    expect(r.play).toBe(false);
    expect(r.next).toBe(1);
    cd = r.next;
    r = tickDepoLaughCooldown(cd, true);
    expect(r.play).toBe(false);
    expect(r.next).toBe(0);
    cd = r.next;
    r = tickDepoLaughCooldown(cd, true);
    expect(r.play).toBe(true);
    expect(r.next).toBe(2);
  });
});
