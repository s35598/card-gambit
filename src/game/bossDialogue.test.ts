import { describe, expect, it } from 'vitest';
import { BOSSES, type BossId } from '../core/blinds';
import {
  BOSS_DIALOGUE,
  bossDialogue,
  bossTimbre,
  moodReaction,
  bossVoice,
  introSpeaker,
  introText,
  pickBanter,
  pickBossIntro,
  pickBossLine,
  pickDefeat,
  pickHurt,
  pickLastHand,
  PLAYER_VOICE,
  typedChars,
} from './bossDialogue';
import { BOSS_BANTER } from './bossBanter';
import { BOSS_BANTER_MORE } from './bossBanterMore';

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
    // Its own scripts plus the two where the player talks back.
    expect(intros.size).toBe(BOSS_DIALOGUE.kopek!.intro.length + 2);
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

describe('more boss talk', () => {
  it('every character boss has extra banter and a last-hand exchange', () => {
    for (const id of portraitBosses) {
      const more = BOSS_BANTER_MORE[id];
      expect(more, id).toBeTruthy();
      expect(more!.intro.length, id).toBeGreaterThanOrEqual(2);
      expect(more!.banter.length, id).toBeGreaterThan(0);
      expect(more!.hurt.length, id).toBeGreaterThan(0);
      expect(more!.lastHand.length, id).toBeGreaterThan(0);
    }
  });

  it('keeps the extra lines bubble-sized', () => {
    for (const more of Object.values(BOSS_BANTER_MORE)) {
      const lines = [...more!.intro.map(introText), ...more!.banter.flat(), ...more!.hurt.flat(), ...more!.lastHand.flat()];
      for (const line of lines) {
        expect(line.length, line).toBeLessThanOrEqual(64);
        expect(line.trim()).toBe(line);
      }
    }
  });

  it('the boss opens the last-hand exchange and the player answers', () => {
    const turns = pickLastHand('lola', 'S', 2);
    expect(turns.map((t) => t.speaker)).toEqual(['lola', 'player']);
    expect(pickLastHand('lola', 'S', 2)).toEqual(turns);
    expect(pickLastHand('the_miser', 'S', 2)).toEqual([]);
  });

  it('mixes the new jabs into the mid-fight pool', () => {
    const jabs = new Set(Array.from({ length: 80 }, (_, n) => pickBanter('sal', 'X', 3, n)[0].text));
    for (const [jab] of BOSS_BANTER_MORE.sal!.banter) expect(jabs.has(jab), jab).toBe(true);
  });

  it('reacts out loud by mood, each boss in its own timbre', () => {
    expect(moodReaction('laughing')).toBe('laugh');
    expect(moodReaction('angry')).toBe('angry');
    expect(moodReaction('shocked')).toBe('shock');
    expect(moodReaction('defeated')).toBe('defeat');
    expect(moodReaction('menacing')).toBeNull();
    const timbres = new Set(portraitBosses.map((id) => bossTimbre(id)));
    expect(timbres.size).toBeGreaterThanOrEqual(4);
    expect(bossTimbre('player')).toBe('pulse25');
  });
});
