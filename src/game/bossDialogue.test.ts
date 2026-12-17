import { describe, expect, it } from 'vitest';
import { BOSSES, FAVOURITE_BOSSES, FINAL_ANTE, type BossId } from '../core/blinds';
import { finalIntroPool } from './bossFinale';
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
  introPool,
  banterPool,
  hurtPool,
  lastHandPool,
  linePool,
  gloatPool,
  INTRO_OPENER,
  typedChars,
} from './bossDialogue';
import { BOSS_BANTER } from './bossBanter';
import { BOSS_BANTER_MORE } from './bossBanterMore';
import { BOSS_TALK_EXTRA } from './bossTalkExtra';
import { createLineMemory } from './dialogueMemory';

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
    // Every distinct script in the pool shows up.
    expect(intros.size).toBe(new Set(introPool('kopek').map((s) => JSON.stringify(s))).size);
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

describe('varied boss talk', () => {
  it('every character boss has a big pool of lines', () => {
    for (const id of portraitBosses) {
      expect(BOSS_TALK_EXTRA[id], id).toBeTruthy();
      expect(new Set(introPool(id).map((s) => JSON.stringify(s))).size, id).toBeGreaterThanOrEqual(6);
      expect(banterPool(id).length, id).toBeGreaterThanOrEqual(10);
      expect(hurtPool(id).length, id).toBeGreaterThanOrEqual(6);
      expect(lastHandPool(id).length, id).toBeGreaterThanOrEqual(4);
      expect(linePool(id, 'defeat').length, id).toBeGreaterThanOrEqual(5);
      expect(linePool(id, 'victory').length, id).toBeGreaterThanOrEqual(5);
      expect(gloatPool(id).length, id).toBeGreaterThanOrEqual(4);
    }
  });

  it('keeps the new lines bubble-sized and the intros 2–4 lines long', () => {
    for (const extra of Object.values(BOSS_TALK_EXTRA)) {
      for (const script of extra!.intro) {
        expect(script.length).toBeGreaterThanOrEqual(2);
        expect(script.length).toBeLessThanOrEqual(4);
      }
      const lines = [
        ...extra!.intro.flat().map(introText),
        ...extra!.banter.flat(),
        ...extra!.hurt.flat(),
        ...extra!.lastHand.flat(),
        ...extra!.taunt,
        ...extra!.defeat,
        ...extra!.victory,
        ...extra!.gloat,
      ];
      for (const line of lines) {
        expect(line.length, line).toBeLessThanOrEqual(64);
        expect(line.trim()).toBe(line);
      }
    }
  });

  it('with a memory, goes through the whole pool before repeating', () => {
    const memo = createLineMemory();
    const pool = banterPool('mei');
    const seen = Array.from({ length: pool.length }, (_, n) => pickBanter('mei', 'SAME', 1, n, memo)[0].text);
    expect(new Set(seen).size).toBe(pool.length);
    // Same seed + ante every fight: intros still rotate.
    const intros = new Set(Array.from({ length: 4 }, () => JSON.stringify(pickBossIntro('kenji', 'SAME', 2, memo))));
    expect(intros.size).toBe(4);
    const wins = new Set(Array.from({ length: 5 }, () => pickBossLine('lou', 'victory', 'SAME', 3, 0, memo)));
    expect(wins.size).toBe(5);
  });

  it('after a full cycle, the oldest line comes back first', () => {
    const memo = createLineMemory();
    const n = linePool('zora', 'defeat').length;
    const first = Array.from({ length: n }, () => pickBossLine('zora', 'defeat', 'Z', 1, 0, memo));
    expect(pickBossLine('zora', 'defeat', 'Z', 1, 0, memo)).toBe(first[0]);
  });

  it('Ev Genci always opens with his line', () => {
    expect(INTRO_OPENER.ev_genci).toBe('PİŞŞT...BENİ SİK');
    const memo = createLineMemory();
    for (let i = 0; i < 20; i++) {
      const script = pickBossIntro('ev_genci', `EG${i}`, 2, i % 2 ? memo : undefined);
      expect(introText(script[0])).toBe('PİŞŞT...BENİ SİK');
      expect(introSpeaker(script[0], 'ev_genci')).toBe('ev_genci');
      expect(script.length).toBeGreaterThan(1);
    }
  });

  it('gattozu0 says gooner in everything he says', () => {
    const g = 'gattozu' as const;
    const has = (s: string) => /gooner/i.test(s);
    for (const script of introPool(g)) expect(script.some((l) => has(introText(l))), JSON.stringify(script)).toBe(true);
    for (const [jab] of banterPool(g)) expect(has(jab), jab).toBe(true);
    for (const pair of hurtPool(g)) expect(has(pair.join(' ')), pair.join(' / ')).toBe(true);
    for (const [push] of lastHandPool(g)) expect(has(push), push).toBe(true);
    for (const kind of ['taunt', 'defeat', 'victory'] as const) {
      for (const line of linePool(g, kind)) expect(has(line), line).toBe(true);
    }
  });

  it('gattozu0 never says "kanka" (Eren, 2026-12-16)', () => {
    const g = 'gattozu' as const;
    const lines = [
      ...introPool(g).flat().map((l) => introText(l)),
      ...banterPool(g).flat(),
      ...hurtPool(g).flat(),
      ...lastHandPool(g).flat(),
      ...(['taunt', 'defeat', 'victory'] as const).flatMap((k) => linePool(g, k)),
    ];
    for (const line of lines) expect(line, line).not.toMatch(/kanka/i);
  });

  it('Ev Genci talks are "gencim", never "kanka" (Eren, 2026-12-16)', () => {
    const g = 'ev_genci' as const;
    const lines = [
      ...introPool(g).flat().map((l) => introText(l)),
      ...banterPool(g).flat(),
      ...hurtPool(g).flat(),
      ...lastHandPool(g).flat(),
      ...(['taunt', 'defeat', 'victory'] as const).flatMap((k) => linePool(g, k)),
    ];
    for (const line of lines) expect(line, line).not.toMatch(/kanka/i);
    expect(lines.some((l) => /gencim/i.test(l))).toBe(true);
  });

  it('keeps Avdol and Pornolef in every Avdol intro', () => {
    for (const script of introPool('avdol')) {
      expect(introSpeaker(script[0], 'avdol')).toBe('pornolef');
      expect(introText(script[0])).toBe('MUHAMMAD AVDOL!!');
      expect(introText(script[1])).toBe('YES I AM!');
    }
  });
});

describe('final showdown on Ante 8 (Eren, 2026-12-17)', () => {
  it('every favourite has its own final scripts, used only on Ante 8', () => {
    for (const boss of FAVOURITE_BOSSES) {
      const pool = finalIntroPool(boss);
      expect(pool.length, boss).toBeGreaterThan(0);
      const texts = pool.map((script) => script.map(introText).join('|'));
      const finalScript = pickBossIntro(boss, 'FINALE', FINAL_ANTE);
      const opener = boss === 'ev_genci' ? 1 : 0;
      expect(texts, boss).toContain(finalScript.slice(opener).map(introText).join('|'));
      const early = pickBossIntro(boss, 'FINALE', 3).slice(opener).map(introText).join('|');
      expect(texts, boss).not.toContain(early);
    }
  });

  it('guests in final scripts are other favourites or the player', () => {
    for (const boss of FAVOURITE_BOSSES) {
      for (const script of finalIntroPool(boss)) {
        for (const line of script) {
          const who = introSpeaker(line, boss);
          expect(who === 'player' || FAVOURITE_BOSSES.includes(who as BossId), `${boss}: ${who}`).toBe(true);
        }
      }
    }
  });

  it('keeps the character rules in the finale too', () => {
    const lines = (speaker: BossId) =>
      FAVOURITE_BOSSES.flatMap((b) => finalIntroPool(b).flat().filter((l) => introSpeaker(l, b) === speaker)).map(introText);
    for (const l of lines('gattozu')) expect(l, l).toMatch(/gooner/i);
    for (const l of lines('ev_genci')) expect(l, l).not.toMatch(/kanka/i);
    expect(lines('ev_genci').some((l) => /gencim/i.test(l))).toBe(true);
    expect(introText(pickBossIntro('ev_genci', 'X', FINAL_ANTE)[0])).toBe('PİŞŞT...BENİ SİK');
    for (const script of finalIntroPool('avdol')) {
      expect(introText(script[0])).toBe('MUHAMMAD AVDOL!!');
      expect(introText(script[1])).toBe('YES I AM!');
    }
  });
});
