import { describe, expect, it } from 'vitest';
import { BOSSES, type BossId } from '../core/blinds';
import {
  BOSS_DIALOGUE,
  bossDialogue,
  bossVoice,
  introSpeaker,
  introText,
  pickBanter,
  pickBossIntro,
  pickBossLine,
  pickDefeat,
  pickHurt,
  PLAYER_VOICE,
  typedChars,
} from './bossDialogue';
import { BOSS_BANTER } from './bossBanter';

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
    expect(bossDialogue('the_house')).toBeTruthy();
    expect(bossDialogue('emlakci')).toBeNull();
    expect(bossDialogue(null)).toBeNull();
    expect(pickBossIntro('the_miser', 'S', 1)).toEqual([]);
    expect(pickBossLine('the_miser', 'taunt', 'S', 1)).toBeNull();
  });

  it('keeps lines short enough for the bubble', () => {
    for (const d of Object.values(BOSS_DIALOGUE)) {
      for (const line of [...d!.intro.flat().map(introText), ...d!.taunt, ...d!.defeat, ...d!.victory]) {
        expect(line.length, line).toBeLessThanOrEqual(64);
        expect(line.trim()).toBe(line);
      }
    }
  });

  it('is deterministic per seed + ante', () => {
    expect(pickBossIntro('kenji', 'SEED1', 3)).toEqual(pickBossIntro('kenji', 'SEED1', 3));
    expect(pickBossLine('jojo', 'defeat', 'SEED1', 4)).toBe(pickBossLine('jojo', 'defeat', 'SEED1', 4));
    const intros = new Set(Array.from({ length: 60 }, (_, i) => JSON.stringify(pickBossIntro('kopek', `S${i}`, 3))));
    // Its own scripts plus the one where the player talks back.
    expect(intros.size).toBe(BOSS_DIALOGUE.kopek!.intro.length + 1);
  });

  it("opens Avdol's intro with Pornolef calling his name", () => {
    for (let i = 0; i < 10; i++) {
      const script = pickBossIntro('avdol', `AV${i}`, 5);
      expect(introSpeaker(script[0], 'avdol')).toBe('pornolef');
      expect(introText(script[0])).toBe('MUHAMMAD AVDOL!!');
      expect(introSpeaker(script[1], 'avdol')).toBe('avdol');
      expect(introText(script[1])).toBe('YES I AM!');
    }
  });

  it('every talking boss trades lines with the player', () => {
    for (const id of portraitBosses) {
      const b = BOSS_BANTER[id];
      expect(b, id).toBeTruthy();
      expect(b!.intro.some((l) => typeof l !== 'string' && l.speaker === 'player'), id).toBe(true);
      expect(b!.intro.length).toBeLessThanOrEqual(4);
      expect(b!.banter.length).toBeGreaterThanOrEqual(3);
      expect(b!.hurt.length).toBeGreaterThanOrEqual(2);
      expect(b!.gloat.length).toBeGreaterThan(0);
      for (const line of [...b!.intro.map(introText), ...b!.banter.flat(), ...b!.hurt.flat(), ...b!.gloat]) {
        expect(line.length, line).toBeLessThanOrEqual(64);
        expect(line.trim()).toBe(line);
      }
    }
  });

  it('builds two-sided exchanges', () => {
    expect(pickBanter('mei', 'S', 1).map((t) => t.speaker)).toEqual(['mei', 'player']);
    expect(pickHurt('mei', 'S', 1).map((t) => t.speaker)).toEqual(['player', 'mei']);
    expect(pickDefeat('mei', 'S', 1).map((t) => t.speaker)).toEqual(['mei', 'player']);
    expect(pickBanter('the_miser', 'S', 1)).toEqual([]);
    expect(pickHurt('the_miser', 'S', 1)).toEqual([]);
    expect(bossVoice('player')).toBe(PLAYER_VOICE);
  });

  it('gattozu0 calls the player a gooner', () => {
    expect(BOSS_DIALOGUE.gattozu!.taunt).toContain('You are gooner.');
  });

  it('varies repeated taunts with the counter', () => {
    const seen = new Set(Array.from({ length: 20 }, (_, n) => pickBossLine('finn', 'taunt', 'T', 2, n)));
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
