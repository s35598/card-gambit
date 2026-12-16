/**
 * Swaps the game's text tables (Wild Cards, bosses, tarots, …) between English
 * and Turkish in place. The tables stay the single source of truth for rules
 * and numbers; only display fields are replaced. Importing this module once
 * (App does) is enough: it applies the saved language and follows changes.
 */
import { BOSSES, type BossId } from '../core/blinds';
import { ENHANCEMENT_INFO, SUIT_NAME, type Enhancement, type Seal, type Suit } from '../core/cards';
import { START_DECKS, type StartDeckId } from '../core/decks';
import { EDITION_INFO, SEAL_INFO } from '../core/editions';
import { HAND_INFO, type HandType } from '../core/hands';
import { PACK_LIST } from '../core/packs';
import { SERVICES } from '../core/shop';
import { TAGS, type TagId } from '../core/tags';
import { TAROTS, type TarotId } from '../core/tarot';
import type { ServiceId, WildEdition, WildId } from '../core/types';
import { WILDS } from '../core/wildcards';
import { ACHIEVEMENTS } from '../game/achievements';
import { TUTORIAL_STEPS } from '../game/tutorial';
import { getLang, onBeforeLangChange, t, type Lang } from './lang';
import {
  ACHIEVEMENT_TR,
  BOSS_TR,
  DECK_TR,
  EDITION_TR,
  ENHANCEMENT_TR,
  HAND_NAME_TR,
  PACK_FAMILY_TR,
  PACK_SIZE_TR,
  SEAL_TR,
  SERVICE_TR,
  SUIT_NAME_TR,
  TAG_TR,
  TAROT_TR,
  TUTORIAL_TR,
} from './tr/data';
import { WILDS_TR } from './tr/wilds';
import { EVENT_TR } from './tr/events';
import { EVENTS, type EventId } from '../core/events';

type Entry = { target: Record<string, unknown>; en: Record<string, unknown>; tr: () => Record<string, unknown> };

const entries: Entry[] = [];

/** Remember the English values of the fields `tr` will replace. */
function register(target: object, tr: () => Record<string, unknown> | undefined): void {
  const sample = tr();
  if (!sample) return;
  const obj = target as Record<string, unknown>;
  const en: Record<string, unknown> = {};
  for (const k of Object.keys(sample)) en[k] = obj[k];
  entries.push({ target: obj, en, tr: () => tr() ?? {} });
}

for (const id of Object.keys(WILDS) as WildId[]) {
  const tr = WILDS_TR[id];
  register(WILDS[id], () => ({ ...tr, status: tr.status ?? WILDS[id].status }));
}
for (const s of Object.keys(SUIT_NAME) as Suit[]) {
  register(
    {
      get v() {
        return SUIT_NAME[s];
      },
      set v(val: string) {
        SUIT_NAME[s] = val;
      },
    },
    () => ({ v: SUIT_NAME_TR[s] }),
  );
}
for (const h of Object.keys(HAND_INFO) as HandType[]) register(HAND_INFO[h], () => ({ name: HAND_NAME_TR[h] }));
for (const e of Object.keys(ENHANCEMENT_INFO) as Enhancement[]) register(ENHANCEMENT_INFO[e], () => ENHANCEMENT_TR[e]);
for (const e of Object.keys(EDITION_INFO) as WildEdition[]) register(EDITION_INFO[e], () => EDITION_TR[e]);
for (const s of Object.keys(SEAL_INFO) as Seal[]) register(SEAL_INFO[s], () => SEAL_TR[s]);
for (const d of Object.keys(START_DECKS) as StartDeckId[]) register(START_DECKS[d], () => DECK_TR[d]);
for (const id of Object.keys(TAROTS) as TarotId[]) register(TAROTS[id], () => TAROT_TR[id]);
for (const id of Object.keys(TAGS) as TagId[]) register(TAGS[id], () => TAG_TR[id]);
for (const id of Object.keys(BOSSES) as BossId[]) {
  const tr = BOSS_TR[id];
  register(BOSSES[id], () =>
    tr ? { name: tr.name ?? BOSSES[id].name, title: tr.title ?? BOSSES[id].title, rule: tr.rule } : undefined,
  );
}
for (const p of PACK_LIST) {
  const fam = PACK_FAMILY_TR[p.family];
  register(p, () => ({
    name: `${PACK_SIZE_TR[p.size]}${fam.name}`.trim(),
    text: `${fam.blurb}. ${p.options} karttan ${p.picks} tanesini seç.`,
  }));
}
for (const id of Object.keys(SERVICES) as ServiceId[]) {
  const def = SERVICES[id];
  register(def, () => {
    if (def.seal) {
      const name = SEAL_TR[def.seal].name;
      return { name, text: `Destenden rastgele 5 kart: 1 tanesine ${name} vur (varsa eski mührün yerine geçer).` };
    }
    if (def.enhancement) {
      const e = ENHANCEMENT_TR[def.enhancement];
      return {
        name: SERVICE_TR[id]?.name ?? def.name,
        text: `Destenden rastgele 5 kart: 1 tanesini ${e.name} yap: ${e.text.charAt(0).toLocaleLowerCase('tr')}${e.text.slice(1)}.`,
      };
    }
    return SERVICE_TR[id];
  });
}
for (const a of ACHIEVEMENTS) register(a, () => ACHIEVEMENT_TR[a.id]);
for (const s of TUTORIAL_STEPS) register(s, () => TUTORIAL_TR[s.id]);
for (const id of Object.keys(EVENTS) as EventId[]) register(EVENTS[id], () => EVENT_TR[id]);

function apply(lang: Lang): void {
  for (const e of entries) Object.assign(e.target, lang === 'tr' ? e.tr() : e.en);
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang;
    document.title = t('Card Gambit · Neon Poker Roguelike');
  }
}

onBeforeLangChange(apply);

/** For tests: current language after the swap. */
export function contentLang(): Lang {
  return getLang();
}
