import { TR_UI } from './tr';

/**
 * Tiny dependency-free i18n.
 *
 * English is the source language: every UI string is written in English and
 * passed through `t()`, which looks it up in the Turkish table when Turkish is
 * active (falling back to English when a line has no translation yet). Data
 * tables (Wild Cards, bosses, tarots…) are swapped in place by `content.ts`.
 */
export type Lang = 'en' | 'tr';

export const LANGS: { id: Lang; label: string; short: string }[] = [
  { id: 'en', label: 'English', short: 'EN' },
  { id: 'tr', label: 'Türkçe', short: 'TR' },
];

const LANG_KEY = 'card-gambit:lang:v1';

function detect(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'en' || saved === 'tr') return saved;
  } catch {
    // ignore
  }
  try {
    const nav = typeof navigator !== 'undefined' ? navigator.language : '';
    if (nav && nav.toLowerCase().startsWith('tr')) return 'tr';
  } catch {
    // ignore
  }
  return 'en';
}

let lang: Lang = typeof window === 'undefined' ? 'en' : detect();
const listeners = new Set<() => void>();
const beforeChange: Array<(next: Lang) => void> = [];

export function getLang(): Lang {
  return lang;
}

/** Runs synchronously before listeners re-render, so data tables are already swapped. */
export function onBeforeLangChange(fn: (next: Lang) => void): void {
  beforeChange.push(fn);
  fn(lang);
}

export function setLang(next: Lang): void {
  if (next === lang) return;
  lang = next;
  try {
    localStorage.setItem(LANG_KEY, next);
  } catch {
    // ignore
  }
  for (const fn of beforeChange) fn(next);
  if (typeof document !== 'undefined') document.documentElement.lang = next;
  for (const fn of listeners) fn();
}

export function onLangChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

type Params = Record<string, string | number>;

function fill(text: string, params?: Params): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m));
}

/** Translate an English UI string. `{name}` placeholders are filled from `params`. */
export function t(en: string, params?: Params): string {
  const text = lang === 'tr' ? (TR_UI[en] ?? en) : en;
  return fill(text, params);
}

/** Pick between inline per-language variants (for strings with markup or plurals). */
export function tx<T>(variants: { en: T; tr: T }): T {
  return variants[lang];
}

/** English plural helper; Turkish nouns do not change after a number. */
export function plural(n: number, one: string, many: string): string {
  return n === 1 ? one : many;
}

/** Locale for number formatting. */
export function numberLocale(): string {
  return lang === 'tr' ? 'tr-TR' : 'en-US';
}
