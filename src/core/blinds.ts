import type { Suit } from './cards';
import { SUITS, SUIT_NAME } from './cards';
import { streamRng } from './rng';
import { getLang, t } from '../i18n/lang';

export const FINAL_ANTE = 8;

/**
 * Procedural BGM theme id for a boss blind (implemented in `src/audio`).
 * Every boss has its own theme; `boss` is the fallback.
 */
export type BossMusicThemeId =
  | 'boss'
  | 'boss_static'
  | 'boss_depo'
  | 'boss_mega_depo'
  | 'boss_doktor'
  | 'boss_ev_genci'
  | 'boss_bingol'
  | 'boss_jojo'
  | 'boss_kopek'
  | 'boss_emlakci'
  | 'boss_hoca'
  | 'boss_bekci'
  | 'boss_okey_dayi'
  | 'boss_kaynana'
  | 'boss_miser'
  | 'boss_blackout'
  | 'boss_taxman'
  | 'boss_squeeze'
  | 'boss_monolith'
  | 'boss_hourglass'
  | 'boss_contrarian'
  | 'boss_lowball'
  | 'boss_shade'
  | 'boss_house';

export type BlindKind = 'small' | 'big' | 'boss';
export const BLIND_KINDS: readonly BlindKind[] = ['small', 'big', 'boss'];

export type BossId =
  | 'the_miser'
  | 'the_blackout'
  | 'the_taxman'
  | 'the_squeeze'
  | 'the_monolith'
  | 'the_static'
  | 'the_hourglass'
  | 'the_contrarian'
  | 'the_lowball'
  | 'the_shade'
  | 'depo_canavari'
  | 'doktor'
  | 'ev_genci'
  | 'bingol'
  | 'mega_depo'
  | 'jojo'
  | 'kopek'
  | 'emlakci'
  | 'hoca'
  | 'bekci'
  | 'okey_dayi'
  | 'kaynana'
  | 'the_house';

/** Portrait mood keys under public/art/faces/{assetKey}-{mood}.* */
export type BossPortraitMood = 'menacing' | 'laughing' | 'angry' | 'defeated';

export interface BossDef {
  id: BossId;
  name: string;
  rule: string;
  targetMult: number;
  color: string;
  glyph: string;
  /**
   * Face stem under public/art/faces/{assetKey}-{mood}.* (default `boss`).
   * FX stems are independent (`introClip` / `laughClip` / `defeatClip`).
   * A future JoJo boss only needs a new entry + matching assets.
   */
  assetKey?: string;
  /** When true, BlindSelect / HUD show the boss portraits. */
  hasPortrait?: boolean;
  /** Full-screen Boss Intro clip stem under public/fx/ (e.g. `depo-intro`). */
  introClip?: string;
  /** Viewport laugh clip stem (SFX volume + music duck). */
  laughClip?: string;
  /** Defeat clip stem when the blind is cleared. */
  defeatClip?: string;
  /** Default portrait mood when the face first appears. */
  portrait?: BossPortraitMood;
  /** Extra-dramatic intro (final boss treatment). */
  dramatic?: boolean;
  /**
   * Inventory Check: first discard each hand is free; non-scoring kickers
   * are shelved to the bottom of the draw pile (Depo / Mega Depo).
   */
  inventoryCheck?: boolean;
  /** Prefer `{assetKey}-{mood}-full` art on the Boss Intro (falls back to HUD size). */
  fullPortrait?: boolean;
  /**
   * Procedural BGM theme for this boss blind (see `src/audio/tracks`).
   * Omit to use the generic `boss` loop.
   */
  musicTheme?: BossMusicThemeId;
}

/** Shared cinematic pack helper — keeps JoJo / future bosses one-liners. */
function cinematicPack(
  key: string,
  extra: Partial<BossDef> = {},
): Pick<BossDef, 'assetKey' | 'hasPortrait' | 'introClip' | 'laughClip' | 'defeatClip' | 'portrait'> & Partial<BossDef> {
  return {
    assetKey: key,
    hasPortrait: true,
    introClip: `${key}-intro`,
    laughClip: `${key}-laugh`,
    defeatClip: `${key}-defeat`,
    portrait: 'menacing',
    ...extra,
  };
}

/** Portrait-only pack (no video clips): faces + HUD portrait, dialogue on the intro. */
function portraitPack(key: string): Pick<BossDef, 'assetKey' | 'hasPortrait' | 'portrait'> {
  return { assetKey: key, hasPortrait: true, portrait: 'menacing' };
}

export const BOSSES: Record<BossId, BossDef> = {
  the_miser: { id: 'the_miser', name: 'The Miser', rule: 'No discards this round.', targetMult: 2, color: '#8a6d2b', glyph: '¢', musicTheme: 'boss_miser' },
  the_blackout: { id: 'the_blackout', name: 'The Blackout', rule: 'Face cards are debuffed.', targetMult: 2, color: '#3b3f5c', glyph: '◐', musicTheme: 'boss_blackout' },
  the_taxman: { id: 'the_taxman', name: 'The Taxman', rule: 'Lose $1 for every card you play.', targetMult: 2, color: '#6b8a2b', glyph: '%', musicTheme: 'boss_taxman' },
  the_squeeze: { id: 'the_squeeze', name: 'The Squeeze', rule: 'Hand size is reduced by 1.', targetMult: 2, color: '#8a2b5e', glyph: '⇲', musicTheme: 'boss_squeeze' },
  the_monolith: { id: 'the_monolith', name: 'The Monolith', rule: 'An enormous blind: 3× the base score.', targetMult: 3, color: '#5c5c5c', glyph: '▮', musicTheme: 'boss_monolith' },
  the_static: {
    id: 'the_static',
    name: 'The Static',
    rule: 'One random Wild Card is disabled each hand.',
    targetMult: 2,
    color: '#2b6b8a',
    glyph: '≋',
    musicTheme: 'boss_static',
  },
  the_hourglass: { id: 'the_hourglass', name: 'The Hourglass', rule: 'Only 2 hands this round.', targetMult: 1.25, color: '#a3742c', glyph: '⧗', musicTheme: 'boss_hourglass' },
  the_contrarian: { id: 'the_contrarian', name: 'The Contrarian', rule: 'Repeating a hand type this round scores nothing (×0 Mult).', targetMult: 2, color: '#6d2b8a', glyph: '≠', musicTheme: 'boss_contrarian' },
  the_lowball: { id: 'the_lowball', name: 'The Lowball', rule: 'Base Chips and Mult of every hand are halved.', targetMult: 2, color: '#2b8a6d', glyph: '½', musicTheme: 'boss_lowball' },
  the_shade: { id: 'the_shade', name: 'The Shade', rule: 'All {suit} are debuffed.', targetMult: 2, color: '#1f2b3a', glyph: '◒', musicTheme: 'boss_shade' },
  depo_canavari: {
    id: 'depo_canavari',
    name: 'Depo Canavarı',
    rule: 'Inventory Check: first discard each hand is free. Kickers are shelved to the bottom of the deck.',
    targetMult: 2,
    color: '#6b4a12',
    glyph: '▣',
    // Legacy face pack is boss-*; FX stems stay depo-*.
    assetKey: 'boss',
    hasPortrait: true,
    introClip: 'depo-intro',
    laughClip: 'depo-laugh',
    defeatClip: 'depo-defeat',
    portrait: 'menacing',
    inventoryCheck: true,
    musicTheme: 'boss_depo',
  },
  doktor: {
    id: 'doktor',
    name: 'Doktor',
    rule: "Each hand, before scoring, the lowest-ranked card you play is operated on and removed from scoring.",
    targetMult: 2,
    color: '#3d6a78',
    glyph: '✚',
    ...cinematicPack('tenma'),
    musicTheme: 'boss_doktor',
  },
  ev_genci: {
    id: 'ev_genci',
    name: 'Ev Genci',
    rule: 'Hand size is reduced by 1 this blind (your roommate ate one of your cards).',
    targetMult: 2,
    color: '#6b4a3a',
    glyph: '⌂',
    ...cinematicPack('evgenci'),
    musicTheme: 'boss_ev_genci',
  },
  bingol: {
    id: 'bingol',
    name: 'Bingöl',
    rule: 'Each hand, {suit} fall into the lake and are debuffed (score nothing).',
    targetMult: 2,
    color: '#1e5a7a',
    glyph: '≈',
    ...cinematicPack('bingol'),
    musicTheme: 'boss_bingol',
  },
  mega_depo: {
    id: 'mega_depo',
    name: 'Mega Depo Canavarı',
    rule: 'Inventory Check plus every 2nd hand a random Wild Card is shelved (disabled) for that hand only.',
    targetMult: 2.5,
    color: '#c47a12',
    glyph: '▦',
    ...cinematicPack('megadepo'),
    inventoryCheck: true,
    musicTheme: 'boss_mega_depo',
  },
  jojo: {
    id: 'jojo',
    name: 'JoJo',
    rule: 'Za Warudo: the first played card of each hand is frozen and contributes no chips.',
    targetMult: 2,
    color: '#7a3db8',
    glyph: '❄',
    ...cinematicPack('jojo'),
    musicTheme: 'boss_jojo',
  },
  kopek: {
    id: 'kopek',
    name: 'Beyefendi Köpek',
    rule: 'Kılık Değiştirme: each hand, 2 random cards in your hand are dealt face-down (revealed when played or discarded).',
    targetMult: 2,
    color: '#d4782a',
    glyph: '◉',
    ...cinematicPack('kopek'),
    /** 128×128 full-body art for Boss Intro. */
    fullPortrait: true,
    musicTheme: 'boss_kopek',
  },
  emlakci: {
    id: 'emlakci',
    name: 'Emlakçı',
    rule: 'Kira Zammı: every hand that does not clear the blind raises the target by 10%.',
    targetMult: 1.75,
    color: '#2f7a4a',
    glyph: '₺',
    ...portraitPack('emlakci'),
    musicTheme: 'boss_emlakci',
  },
  hoca: {
    id: 'hoca',
    name: 'Matematik Hocası',
    rule: 'Yoklama: every hand must use exactly 5 cards (or your whole hand if you hold fewer).',
    targetMult: 2,
    color: '#4a5a9a',
    glyph: '∑',
    ...portraitPack('hoca'),
    musicTheme: 'boss_hoca',
  },
  bekci: {
    id: 'bekci',
    name: 'Gece Bekçisi',
    rule: 'Düdük: after every hand, 2 random cards you held are chased off (discarded).',
    targetMult: 2,
    color: '#3a4a6b',
    glyph: '☾',
    ...portraitPack('bekci'),
    musicTheme: 'boss_bekci',
  },
  okey_dayi: {
    id: 'okey_dayi',
    name: 'Okey Dayı',
    rule: 'Okey!: each hand, the highest-ranked card you play is taken and scores nothing.',
    targetMult: 2,
    color: '#8a5a2a',
    glyph: '◫',
    ...portraitPack('okeydayi'),
    musicTheme: 'boss_okey_dayi',
  },
  kaynana: {
    id: 'kaynana',
    name: 'Kaynana',
    rule: 'Çeyiz Kontrolü: card enhancements have no effect this blind.',
    targetMult: 2.25,
    color: '#9a3a6a',
    glyph: '✿',
    ...portraitPack('kaynana'),
    musicTheme: 'boss_kaynana',
  },
  the_house: {
    id: 'the_house',
    name: 'The House',
    rule: 'Final boss: every hand you play shrinks your hand size by 1.',
    targetMult: 2.5,
    color: '#a3142c',
    glyph: '♛',
    introClip: 'boss-intro',
    dramatic: true,
    musicTheme: 'boss_house',
  },
};

/** True when this boss uses Inventory Check (free discard + shelve kickers). */
export function hasInventoryCheck(boss: BossId | null | undefined): boolean {
  return !!boss && !!BOSSES[boss].inventoryCheck;
}

/** Face stem for portraits (defaults to shared `boss` pack). */
export function bossAssetKey(boss: BossId | null | undefined): string {
  if (!boss) return 'boss';
  return BOSSES[boss].assetKey ?? 'boss';
}

/** Resolve intro presentation for a boss (defaults keep glyph-only bosses working). */
export function bossIntroConfig(id: BossId): Required<Pick<BossDef, 'color' | 'glyph' | 'dramatic'>> &
  Pick<
    BossDef,
    'introClip' | 'laughClip' | 'defeatClip' | 'portrait' | 'hasPortrait' | 'assetKey' | 'fullPortrait'
  > & {
    name: string;
    accent: string;
  } {
  const def = BOSSES[id];
  return {
    name: def.name,
    color: def.color,
    accent: def.color,
    glyph: def.glyph,
    assetKey: def.assetKey ?? 'boss',
    introClip: def.introClip,
    laughClip: def.laughClip,
    defeatClip: def.defeatClip,
    portrait: def.portrait ?? (def.hasPortrait ? 'menacing' : undefined),
    hasPortrait: def.hasPortrait,
    fullPortrait: def.fullPortrait,
    dramatic: def.dramatic ?? id === 'the_house',
  };
}

/** Procedural BGM theme for a boss blind; defaults to the generic `boss` loop. */
export function bossMusicTheme(boss: BossId | null | undefined): BossMusicThemeId {
  if (!boss) return 'boss';
  return BOSSES[boss].musicTheme ?? 'boss';
}

const REGULAR_BOSSES: BossId[] = (Object.keys(BOSSES) as BossId[]).filter((b) => b !== 'the_house');

/** The harshest rules stay out of the opening antes. */
const BOSS_MIN_ANTE: Partial<Record<BossId, number>> = {
  the_monolith: 3,
  the_hourglass: 2,
  the_static: 3,
  depo_canavari: 2,
  doktor: 3,
  ev_genci: 2,
  bingol: 2,
  mega_depo: 5,
  jojo: 4,
  kopek: 3,
  emlakci: 3,
  hoca: 2,
  bekci: 2,
  okey_dayi: 2,
  kaynana: 4,
};

/** Emlakçı: how much the target grows after each hand that does not clear it (share of the opening target). */
export const RENT_RAISE_SHARE = 0.1;

/** Emlakçı: target increase per uncleared hand for this blind. */
export function rentRaise(openingTarget: number): number {
  return Math.max(1, Math.round(openingTarget * RENT_RAISE_SHARE));
}

/** Matematik Hocası: hands must use exactly this many cards. */
export const HOCA_CARDS = 5;

/** Gece Bekçisi: held cards chased off after every hand. */
export const BEKCI_CHASED = 2;

export interface BlindInfo {
  ante: number;
  kind: BlindKind;
  name: string;
  target: number;
  reward: number;
  boss: BossId | null;
  /** The Shade (fixed for the ante) or Bingöl (re-rolled each hand). */
  shadeSuit?: Suit;
}

/** Small Blind target per ante (Big ×1.5, bosses ×targetMult). Tuned up so runs don't snowball. */
const ANTE_BASE = [300, 800, 1800, 4000, 8000, 14000, 24000, 40000];

export function anteBase(ante: number): number {
  if (ante <= ANTE_BASE.length) return ANTE_BASE[Math.max(0, ante - 1)];
  const extra = ante - ANTE_BASE.length;
  const raw = ANTE_BASE[ANTE_BASE.length - 1] * Math.pow(1.85, extra);
  const mag = Math.pow(10, Math.floor(Math.log10(raw)) - 1);
  return Math.round(raw / mag) * mag;
}

function isFinalBossAnte(ante: number): boolean {
  return ante % FINAL_ANTE === 0;
}

/** True when Depo Canavarı already appeared on an earlier non-final ante of this seed. */
export function depoAppearedBefore(seed: string, ante: number): boolean {
  for (let a = 1; a < ante; a++) {
    if (isFinalBossAnte(a)) continue;
    if (bossForAnte(seed, a) === 'depo_canavari') return true;
  }
  return false;
}

export function bossForAnte(seed: string, ante: number): BossId {
  if (isFinalBossAnte(ante)) return 'the_house';
  const previous = ante > 1 && !isFinalBossAnte(ante - 1) ? bossForAnte(seed, ante - 1) : null;
  const pool = REGULAR_BOSSES.filter((b) => {
    if (b === previous) return false;
    if ((BOSS_MIN_ANTE[b] ?? 1) > ante) return false;
    // Mega Depo only after regular Depo has shown up earlier in the run.
    if (b === 'mega_depo' && !depoAppearedBefore(seed, ante)) return false;
    return true;
  });
  return streamRng(seed, 'boss', ante).pick(pool);
}

export function shadeSuitForAnte(seed: string, ante: number): Suit {
  return streamRng(seed, 'shade', ante).pick(SUITS);
}

/** Bingöl: suit that falls into the lake this hand. */
export function lakeSuitForHand(seed: string, ante: number, handsPlayed: number): Suit {
  return streamRng(seed, 'lake', ante, handsPlayed).pick(SUITS);
}

export function blindInfo(seed: string, ante: number, kind: BlindKind): BlindInfo {
  const base = anteBase(ante);
  if (kind === 'small') return { ante, kind, name: 'Small Blind', target: base, reward: 3, boss: null };
  if (kind === 'big') return { ante, kind, name: 'Big Blind', target: Math.round(base * 1.5), reward: 4, boss: null };
  const boss = bossForAnte(seed, ante);
  const def = BOSSES[boss];
  return {
    ante,
    kind,
    name: def.name,
    target: Math.round(base * def.targetMult),
    reward: boss === 'the_house' ? 8 : 5,
    boss,
    shadeSuit:
      boss === 'the_shade'
        ? shadeSuitForAnte(seed, ante)
        : boss === 'bingol'
          ? lakeSuitForHand(seed, ante, 0)
          : undefined,
  };
}

export function bossRuleText(info: Pick<BlindInfo, 'boss' | 'shadeSuit'>): string {
  if (!info.boss) return '';
  const def = BOSSES[info.boss];
  const text = def.rule.replace('{suit}', info.shadeSuit ? SUIT_NAME[info.shadeSuit] : t('one suit'));
  return text.charAt(0).toLocaleUpperCase(getLang()) + text.slice(1);
}

/**
 * Display name of a blind in the current language. `BlindInfo.name` is saved
 * with the run, so it stays in English and is localised here instead.
 */
export function blindDisplayName(info: Pick<BlindInfo, 'kind' | 'boss' | 'name'>): string {
  if (info.boss && BOSSES[info.boss]) return BOSSES[info.boss].name;
  if (info.kind === 'small') return t('Small Blind');
  if (info.kind === 'big') return t('Big Blind');
  return t(info.name);
}
