import { describe, expect, it } from 'vitest';
import { CHIP_RECIPES, SFX_SLOTS, chipLength, envelopeSteps, midiToHz } from './chiptune';
import { slotFromPath } from './sfxFiles';
import readme from '../sfx/README.md?raw';

const seeded = () => 0.5;

describe('chiptune SFX recipes', () => {
  it('has a recipe for every slot', () => {
    expect(Object.keys(CHIP_RECIPES).sort()).toEqual([...SFX_SLOTS].sort());
  });

  it.each(SFX_SLOTS)('%s stays short and soft', (slot) => {
    for (const params of [{}, { step: 12, index: 7, pitch: 1.6, random: seeded }]) {
      const sound = CHIP_RECIPES[slot](params);
      expect(sound.notes.length).toBeGreaterThan(0);
      expect(sound.gain).toBeGreaterThan(0);
      expect(sound.gain).toBeLessThanOrEqual(0.5);
      const long = ['big_win', 'win', 'lose', 'game_over', 'achievement', 'tarot', 'pack_open', 'jackpot'].includes(slot);
      expect(chipLength(sound)).toBeLessThanOrEqual(long ? 1.6 : 0.6);
      for (const n of sound.notes) {
        expect(n.t).toBeGreaterThanOrEqual(0);
        expect(n.d).toBeGreaterThan(0);
        expect(n.v).toBeGreaterThan(0);
        expect(n.v).toBeLessThanOrEqual(1);
        // No piercing leads: tonal voices stay below ~C8 even after slides and arps.
        const top = n.midi + Math.max(0, n.slide ?? 0) + Math.max(0, ...(n.arp ?? [0]));
        if (n.wave !== 'noise' && n.wave !== 'metal') expect(midiToHz(top)).toBeLessThan(4200);
      }
    }
  });

  it('chips climb with each scoring step', () => {
    const top = (step: number) => Math.max(...CHIP_RECIPES.chips({ step }).notes.map((n) => n.midi));
    expect(top(1)).toBeGreaterThan(top(0));
    expect(top(5)).toBeGreaterThan(top(1));
  });

  it('talk pitch follows the boss voice', () => {
    const midi = (pitch: number) => CHIP_RECIPES.talk({ pitch, random: seeded }).notes[0].midi;
    expect(midi(2)).toBeCloseTo(midi(1) + 12, 5);
  });

  it('deal staggers a hand', () => {
    expect(CHIP_RECIPES.deal({ index: 3 }).notes[0].t).toBeGreaterThan(CHIP_RECIPES.deal({ index: 0 }).notes[0].t);
  });

  it('envelope steps start at the peak and fade out', () => {
    const steps = envelopeSteps({ d: 0.2, v: 0.8, hold: 0.25 });
    expect(steps[0].v).toBeCloseTo(0.8);
    expect(steps.at(-1)!.v).toBeLessThan(0.1);
    for (let i = 1; i < steps.length; i++) expect(steps[i].v).toBeLessThanOrEqual(steps[i - 1].v);
  });
});

describe('SFX file slots', () => {
  it('maps a file name to its slot', () => {
    expect(slotFromPath('../sfx/boss_slam.mp3')).toBe('boss_slam');
    expect(slotFromPath('/abs/src/sfx/money.ogg')).toBe('money');
  });

  it('README lists every slot', () => {
    for (const slot of SFX_SLOTS) expect(readme).toContain(`\`${slot}\``);
  });
});
