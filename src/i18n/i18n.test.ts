import { afterEach, describe, expect, it } from 'vitest';
import { BOSSES, blindDisplayName, bossRuleText } from '../core/blinds';
import { HAND_INFO } from '../core/hands';
import { consumableName } from '../core/shop';
import { WILDS } from '../core/wildcards';
import './content';
import { getLang, setLang, t } from './lang';
import { scoreLabel } from './terms';
import { TR_UI } from './tr';

afterEach(() => setLang('en'));

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const markup = (s: string) => [...s.matchAll(/\[([cmx$k]):/g)].map((m) => m[1]).sort();

describe('i18n', () => {
  it('defaults to English and leaves strings untouched', () => {
    expect(getLang()).toBe('en');
    expect(t('Play')).toBe('Play');
    expect(t('Reward: ${n}', { n: 3 })).toBe('Reward: $3');
    expect(WILDS.copper_charm.name).toBe('Copper Charm');
  });

  it('switches UI strings and data tables to Turkish and back', () => {
    setLang('tr');
    expect(t('Play')).toBe('Oyna');
    expect(t('Reward: ${n}', { n: 3 })).toBe('Ödül: $3');
    expect(WILDS.copper_charm.name).toBe('Bakır Uğur');
    expect(HAND_INFO.flush.name).toBe('Renk');
    expect(BOSSES.the_house.title).toBe('Kumarhanenin Sahibi');
    expect(consumableName('playbook:pair')).toBe('Çift Taktik Kitabı');
    expect(blindDisplayName({ kind: 'small', boss: null, name: 'Small Blind' })).toBe('Küçük Kör');
    expect(bossRuleText({ boss: 'the_shade', shadeSuit: 'S' })).toBe('Maça kartları etkisiz.');
    expect(WILDS.snowball.status!({ uid: 'x', id: 'snowball', counter: 4 })).toBe('Şu an +4 Çarpan');
    expect(scoreLabel('+4 Mult')).toBe('+4 Çarpan');
    expect(scoreLabel('×2 Tempo')).toBe('×2 Tempo');
    setLang('en');
    expect(WILDS.copper_charm.name).toBe('Copper Charm');
    expect(HAND_INFO.flush.name).toBe('Flush');
    expect(BOSSES.the_house.title).toBe('Owner of the House');
    expect(scoreLabel('+4 Mult')).toBe('+4 Mult');
  });

  it('keeps every placeholder and markup tag in the Turkish strings', () => {
    for (const [en, tr] of Object.entries(TR_UI)) {
      expect(placeholders(tr), en).toEqual(placeholders(en));
      expect(markup(tr), en).toEqual(markup(en));
    }
  });

  it('keeps the markup of every Wild Card rule', () => {
    const en = Object.fromEntries(Object.values(WILDS).map((w) => [w.id, w.text]));
    setLang('tr');
    for (const w of Object.values(WILDS)) expect(markup(w.text), w.id).toEqual(markup(en[w.id]));
  });
});
