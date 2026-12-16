import { describe, expect, it } from 'vitest';
import { BOSSES, type BossId } from '../core/blinds';
import { BOSS_DIALOGUE, bossDialogue, bossVoice, pickBossIntro, pickBossLine, typedChars } from './bossDialogue';

const portraitBosses = (Object.keys(BOSSES) as BossId[]).filter((id) => BOSSES[id].hasPortrait);

describe('boss dialogue', () => {
  it('every portrait (character) boss talks', () => {
    for (const id of portraitBosses) {
      const d = bossDialogue(id);
      expect(d, id).toBeTruthy();
      expect(d!.intro.length).toBeGreaterThan(0);
      for (const script of d!.intro) {
        expect(script.length).toBeGreaterThanOrEqual(2);
        expect(script.length).toBeLessThanOrEqual(3);
      }
      expect(d!.taunt.length).toBeGreaterThan(0);
      expect(d!.defeat.length).toBeGreaterThan(0);
      expect(d!.victory.length).toBeGreaterThan(0);
    }
  });

  it('only character bosses have lines (glyph bosses stay silent)', () => {
    for (const id of Object.keys(BOSS_DIALOGUE) as BossId[]) expect(BOSSES[id].hasPortrait, id).toBe(true);
    expect(bossDialogue('the_house')).toBeNull();
    expect(bossDialogue(null)).toBeNull();
    expect(pickBossIntro('the_miser', 'S', 1)).toEqual([]);
    expect(pickBossLine('the_miser', 'taunt', 'S', 1)).toBeNull();
  });

  it('keeps lines short enough for the bubble', () => {
    for (const d of Object.values(BOSS_DIALOGUE)) {
      for (const line of [...d!.intro.flat(), ...d!.taunt, ...d!.defeat, ...d!.victory]) {
        expect(line.length, line).toBeLessThanOrEqual(64);
        expect(line.trim()).toBe(line);
      }
    }
  });

  it('is deterministic per seed + ante', () => {
    expect(pickBossIntro('hoca', 'SEED1', 3)).toEqual(pickBossIntro('hoca', 'SEED1', 3));
    expect(pickBossLine('jojo', 'defeat', 'SEED1', 4)).toBe(pickBossLine('jojo', 'defeat', 'SEED1', 4));
    const intros = new Set(Array.from({ length: 30 }, (_, i) => pickBossIntro('kopek', `S${i}`, 3).join('|')));
    expect(intros.size).toBe(BOSS_DIALOGUE.kopek!.intro.length);
  });

  it('varies repeated taunts with the counter', () => {
    const seen = new Set(Array.from({ length: 20 }, (_, n) => pickBossLine('bekci', 'taunt', 'T', 2, n)));
    expect(seen.size).toBeGreaterThan(1);
  });

  it('gives each boss a typewriter voice', () => {
    for (const id of portraitBosses) expect(bossVoice(id)).toBeGreaterThan(0);
    expect(bossVoice(null)).toBe(1);
  });

  it('types one character per step and clamps to the line', () => {
    expect(typedChars('Merhaba', 0)).toBe(0);
    expect(typedChars('Merhaba', 28 * 3)).toBe(3);
    expect(typedChars('Merhaba', 1e6)).toBe(7);
    // Turkish characters count as one each.
    expect(typedChars('Düüüt', 1e6)).toBe(5);
  });
});
