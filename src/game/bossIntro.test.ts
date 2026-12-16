import { describe, expect, it } from 'vitest';
import { BOSSES, bossIntroConfig } from '../core/blinds';
import {
  bossIntroTiming,
  bossNameLetters,
  metaRevealMs,
  nameRevealEndMs,
  scaleIntroMs,
} from './bossIntro';

describe('bossIntroTiming', () => {
  it('keeps Fight ready after ~1.5s for normal bosses', () => {
    const t = bossIntroTiming(false);
    expect(t.readyMs).toBe(1500);
    expect(t.letterMs).toBeGreaterThan(0);
    expect(t.nameStartMs).toBeLessThan(t.readyMs);
  });

  it('stretches The House dramatic intro', () => {
    const normal = bossIntroTiming(false);
    const dramatic = bossIntroTiming(true);
    expect(dramatic.readyMs).toBeGreaterThan(normal.readyMs);
    expect(dramatic.letterMs).toBeGreaterThan(normal.letterMs);
  });
});

describe('name / meta reveal math', () => {
  it('places meta after the last letter', () => {
    const t = bossIntroTiming(false);
    const letters = bossNameLetters('Depo Canavarı');
    const nameEnd = nameRevealEndMs(t, letters.length);
    const meta = metaRevealMs(t, letters.length);
    expect(nameEnd).toBeGreaterThan(t.nameStartMs);
    expect(meta).toBe(nameEnd + t.metaAfterNameMs);
  });

  it('splits names into grapheme letters including spaces', () => {
    expect(bossNameLetters('The House')).toEqual(['T', 'h', 'e', ' ', 'H', 'o', 'u', 's', 'e']);
  });
});

describe('scaleIntroMs', () => {
  it('divides by speed and collapses under reduced motion', () => {
    expect(scaleIntroMs(1000, 1, false)).toBe(1000);
    expect(scaleIntroMs(1000, 2, false)).toBe(500);
    expect(scaleIntroMs(1000, 4, false)).toBe(250);
    expect(scaleIntroMs(1000, 1, true)).toBe(40);
  });
});

describe('bossIntroConfig', () => {
  it('exposes Depo intro clip and portrait', () => {
    const cfg = bossIntroConfig('depo_canavari');
    expect(cfg.introClip).toBe('depo-intro');
    expect(cfg.laughClip).toBe('depo-laugh');
    expect(cfg.defeatClip).toBe('depo-defeat');
    expect(cfg.portrait).toBe('menacing');
    expect(cfg.assetKey).toBe('boss');
    expect(cfg.dramatic).toBe(false);
    expect(cfg.accent).toBe(BOSSES.depo_canavari.color);
  });

  it('wires Doktor / Ev Genci / Bingöl / Mega Depo cinematic packs', () => {
    expect(bossIntroConfig('doktor')).toMatchObject({
      assetKey: 'tenma',
      introClip: 'tenma-intro',
      laughClip: 'tenma-laugh',
      defeatClip: 'tenma-defeat',
      hasPortrait: true,
    });
    expect(bossIntroConfig('ev_genci').assetKey).toBe('evgenci');
    expect(bossIntroConfig('bingol').assetKey).toBe('bingol');
    expect(bossIntroConfig('mega_depo').assetKey).toBe('megadepo');
    expect(bossIntroConfig('jojo')).toMatchObject({
      assetKey: 'jojo',
      introClip: 'jojo-intro',
      laughClip: 'jojo-laugh',
      defeatClip: 'jojo-defeat',
      hasPortrait: true,
    });
    expect(bossIntroConfig('kopek')).toMatchObject({
      assetKey: 'kopek',
      introClip: 'kopek-intro',
      fullPortrait: true,
      hasPortrait: true,
    });
  });

  it('marks the final boss (Victor Graves) as dramatic with his portrait', () => {
    const cfg = bossIntroConfig('the_house');
    expect(cfg.dramatic).toBe(true);
    expect(cfg.hasPortrait).toBe(true);
    expect(cfg.assetKey).toBe('victor');
  });

  it('gives the special bosses the dramatic intro too', () => {
    for (const id of ['henrik', 'toni', 'pornolef', 'avdol', 'cowboy'] as const) expect(bossIntroConfig(id).dramatic, id).toBe(true);
    expect(bossIntroConfig('mei').dramatic).toBe(false);
  });

  it('defaults glyph-only bosses to non-dramatic without a clip', () => {
    const cfg = bossIntroConfig('the_miser');
    expect(cfg.introClip).toBeUndefined();
    expect(cfg.portrait).toBeUndefined();
    expect(cfg.dramatic).toBe(false);
    expect(cfg.glyph).toBe(BOSSES.the_miser.glyph);
  });
});
