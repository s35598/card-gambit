import { describe, expect, it } from 'vitest';
import { BOSS_FX_KEYS, FX_NAMES } from './fx';
import { shouldBossLaugh, tickBossLaughCooldown } from './bossCinematic';
import { shouldDepoLaugh, tickDepoLaughCooldown } from './depoFx';

describe('Boss cinematic FX registry', () => {
  it('registers intro/laugh/defeat for every portrait-boss key', () => {
    for (const key of BOSS_FX_KEYS) {
      expect(FX_NAMES).toContain(`${key}-intro`);
      expect(FX_NAMES).toContain(`${key}-laugh`);
      expect(FX_NAMES).toContain(`${key}-defeat`);
    }
  });
});

describe('shouldBossLaugh', () => {
  it('laughs on weak hands and losses, not on wins', () => {
    expect(shouldBossLaugh({ outcome: 'lost', total: 0, target: 1000 })).toBe(true);
    expect(shouldBossLaugh({ outcome: 'continue', total: 50, target: 1000 })).toBe(true);
    expect(shouldBossLaugh({ outcome: 'continue', total: 200, target: 1000 })).toBe(false);
    expect(shouldBossLaugh({ outcome: 'won', total: 1200, target: 1000 })).toBe(false);
  });
});

describe('tickBossLaughCooldown', () => {
  it('allows a laugh then blocks the next two hands', () => {
    let cd = 0;
    let r = tickBossLaughCooldown(cd, true);
    expect(r.play).toBe(true);
    cd = r.next;
    r = tickBossLaughCooldown(cd, true);
    expect(r.play).toBe(false);
    expect(r.next).toBe(1);
    cd = r.next;
    r = tickBossLaughCooldown(cd, true);
    expect(r.play).toBe(false);
    expect(r.next).toBe(0);
    cd = r.next;
    r = tickBossLaughCooldown(cd, true);
    expect(r.play).toBe(true);
    expect(r.next).toBe(2);
  });
});

describe('Depo aliases', () => {
  it('keeps deprecated Depo helpers as aliases', () => {
    expect(shouldDepoLaugh({ outcome: 'lost', total: 0, target: 1 })).toBe(true);
    expect(tickDepoLaughCooldown(0, true).play).toBe(true);
  });
});
