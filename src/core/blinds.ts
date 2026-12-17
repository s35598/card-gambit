import type { Suit } from './cards';
import { SUITS, SUIT_NAME } from './cards';
import { streamRng } from './rng';
import type { HandType } from './hands';
import { getLang, t } from '../i18n/lang';
import { DIFFICULTIES, type DifficultyId } from './difficulty';

export const FINAL_ANTE = 8;

/**
 * Procedural BGM theme id for a boss blind (implemented in `src/audio`).
 * Every boss has its own theme; `boss` is the fallback.
 */
export type BossMusicThemeId =
  | 'boss'
  | 'boss_depo'
  | 'boss_mega_depo'
  | 'boss_doktor'
  | 'boss_ev_genci'
  | 'boss_bingol'
  | 'boss_jojo'
  | 'boss_kopek'
  | 'boss_house'
  | 'boss_mei'
  | 'boss_audrey'
  | 'boss_gattozu'
  | 'boss_finn'
  | 'boss_lola'
  | 'boss_sal'
  | 'boss_nia'
  | 'boss_kenji'
  | 'boss_emil'
  | 'boss_slim'
  | 'boss_zora'
  | 'boss_lou'
  | 'boss_valentino'
  | 'boss_wade'
  | 'boss_marcus'
  | 'boss_pemberton'
  | 'boss_henrik'
  | 'boss_toni'
  | 'boss_pornolef'
  | 'boss_avdol'
  | 'boss_cowboy';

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
  | 'the_house'
  | 'mei'
  | 'audrey'
  | 'gattozu'
  | 'finn'
  | 'lola'
  | 'sal'
  | 'nia'
  | 'kenji'
  | 'emil'
  | 'slim'
  | 'zora'
  | 'lou'
  | 'valentino'
  | 'wade'
  | 'marcus'
  | 'pemberton'
  | 'henrik'
  | 'toni'
  | 'pornolef'
  | 'avdol'
  | 'cowboy';

/** Portrait mood keys under public/art/faces/{assetKey}-{mood}.* */
export type BossPortraitMood = 'menacing' | 'laughing' | 'angry' | 'defeated' | 'smug' | 'nervous' | 'shocked';

/** Extra moods only the 7-expression portrait packs have; older packs fall back. */
export const EXTRA_MOOD_FALLBACK: Record<'smug' | 'nervous' | 'shocked', BossPortraitMood> = {
  smug: 'menacing',
  nervous: 'menacing',
  shocked: 'angry',
};

export interface BossDef {
  id: BossId;
  name: string;
  /** Short epithet shown under the name ("The Dealer"). */
  title?: string;
  /**
   * Engine rule this boss uses, as the id of the boss that first had it
   * (e.g. Mei Lin plays by The Contrarian's rule). Defaults to its own id.
   */
  ruleOf?: BossId;
  /** Special boss: late antes only, dramatic intro. */
  special?: boolean;
  /** Kept only so old saves still load; never rolled and hidden from the collection. */
  retired?: boolean;
  /** Portrait pack has all 7 moods (smug / nervous / shocked too). */
  sevenMoods?: boolean;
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

/** Cowboy: how many of the highest played cards Dead Eye shoots each hand. */
export const COWBOY_SHOTS = 2;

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

/** Eren's 7-expression portraits: 64px HUD faces plus 128px `-full` intro art. */
function facePack(key: string): Pick<BossDef, 'assetKey' | 'hasPortrait' | 'portrait' | 'fullPortrait' | 'sevenMoods'> {
  return { assetKey: key, hasPortrait: true, portrait: 'menacing', fullPortrait: true, sevenMoods: true };
}

export const BOSSES: Record<BossId, BossDef> = {
  the_miser: { id: 'the_miser', name: 'The Miser', rule: 'No discards this round.', targetMult: 2, color: '#8a6d2b', glyph: '¢', retired: true },
  the_blackout: { id: 'the_blackout', name: 'The Blackout', rule: 'Face cards are debuffed.', targetMult: 2, color: '#3b3f5c', glyph: '◐', retired: true },
  the_taxman: { id: 'the_taxman', name: 'The Taxman', rule: 'Lose $1 for every card you play.', targetMult: 2, color: '#6b8a2b', glyph: '%', retired: true },
  the_squeeze: { id: 'the_squeeze', name: 'The Squeeze', rule: 'Hand size is reduced by 1.', targetMult: 2, color: '#8a2b5e', glyph: '⇲', retired: true },
  the_monolith: { id: 'the_monolith', name: 'The Monolith', rule: 'An enormous blind: 3× the base score.', targetMult: 3, color: '#5c5c5c', glyph: '▮', retired: true },
  the_static: {
    id: 'the_static',
    name: 'The Static',
    rule: 'One random Wild Card is disabled each hand.',
    targetMult: 2,
    color: '#2b6b8a',
    glyph: '≋',
    retired: true,
  },
  the_hourglass: { id: 'the_hourglass', name: 'The Hourglass', rule: 'Only 2 hands this round.', targetMult: 1.25, color: '#a3742c', glyph: '⧗', retired: true },
  the_contrarian: { id: 'the_contrarian', name: 'The Contrarian', rule: 'Repeating a hand type this round scores nothing (×0 Mult).', targetMult: 2, color: '#6d2b8a', glyph: '≠', retired: true },
  the_lowball: { id: 'the_lowball', name: 'The Lowball', rule: 'Base Chips and Mult of every hand are halved.', targetMult: 2, color: '#2b8a6d', glyph: '½', retired: true },
  the_shade: { id: 'the_shade', name: 'The Shade', rule: 'All {suit} are debuffed.', targetMult: 2, color: '#1f2b3a', glyph: '◒', retired: true },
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
    // Eren's 7-expression Gemini portrait (2026-12-16) replaces the old clips.
    ...facePack('evgenci'),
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
    retired: true,
  },
  hoca: {
    id: 'hoca',
    name: 'Matematik Hocası',
    rule: 'Yoklama: every hand must use exactly 5 cards (or your whole hand if you hold fewer).',
    targetMult: 2,
    color: '#4a5a9a',
    glyph: '∑',
    retired: true,
  },
  bekci: {
    id: 'bekci',
    name: 'Gece Bekçisi',
    rule: 'Düdük: after every hand, 2 random cards you held are chased off (discarded).',
    targetMult: 2,
    color: '#3a4a6b',
    glyph: '☾',
    retired: true,
  },
  okey_dayi: {
    id: 'okey_dayi',
    name: 'Okey Dayı',
    rule: 'Okey!: each hand, the highest-ranked card you play is taken and scores nothing.',
    targetMult: 2,
    color: '#8a5a2a',
    glyph: '◫',
    retired: true,
  },
  kaynana: {
    id: 'kaynana',
    name: 'Kaynana',
    rule: 'Çeyiz Kontrolü: card enhancements have no effect this blind.',
    targetMult: 2.25,
    color: '#9a3a6a',
    glyph: '✿',
    retired: true,
  },
  mei: {
    id: 'mei',
    name: 'Mei Lin',
    title: 'The Dealer',
    rule: 'House Rules: repeating a hand type this round scores nothing (×0 Mult).',
    targetMult: 2,
    color: '#b8324a',
    glyph: '≠',
    ...facePack('mei'),
    ruleOf: 'the_contrarian',
    musicTheme: 'boss_mei',
  },
  audrey: {
    id: 'audrey',
    name: 'Audrey Vance',
    title: 'The Auditor',
    rule: 'Audit: lose $1 for every card you play.',
    targetMult: 2,
    color: '#c9a24a',
    glyph: '%',
    ...facePack('audrey'),
    ruleOf: 'the_taxman',
    musicTheme: 'boss_audrey',
  },
  gattozu: {
    id: 'gattozu',
    name: 'gattozu0',
    title: 'The Pickpocket',
    rule: 'Sticky Fingers: each hand, the highest-ranked card you play is pocketed and scores nothing.',
    targetMult: 2,
    color: '#5a3a8a',
    glyph: '◫',
    ...facePack('gattozu'),
    ruleOf: 'okey_dayi',
    musicTheme: 'boss_gattozu',
  },
  finn: {
    id: 'finn',
    name: "Finn O'Hara",
    title: 'The Bouncer',
    rule: 'Bounced: after every hand, 2 random cards you held are thrown out (discarded).',
    targetMult: 2,
    color: '#b8582a',
    glyph: '☾',
    ...facePack('finn'),
    ruleOf: 'bekci',
    musicTheme: 'boss_finn',
  },
  lola: {
    id: 'lola',
    name: 'Lola Reyes',
    title: 'The Bartender',
    rule: 'Last Call: only 2 hands this round.',
    targetMult: 1.25,
    color: '#a3742c',
    glyph: '⧗',
    ...facePack('lola'),
    ruleOf: 'the_hourglass',
    musicTheme: 'boss_lola',
  },
  sal: {
    id: 'sal',
    name: 'Big Sal',
    title: 'The Loan Shark',
    rule: 'Interest: every hand that does not clear the blind raises the target by 10%.',
    targetMult: 1.75,
    color: '#2f7a4a',
    glyph: '₺',
    ...facePack('sal'),
    ruleOf: 'emlakci',
    musicTheme: 'boss_sal',
  },
  nia: {
    id: 'nia',
    name: 'Nia Brooks',
    title: 'The Card Counter',
    rule: 'Counted: no discards this round.',
    targetMult: 2,
    color: '#8a6d2b',
    glyph: '¢',
    ...facePack('nia'),
    ruleOf: 'the_miser',
    musicTheme: 'boss_nia',
  },
  kenji: {
    id: 'kenji',
    name: 'Kenji Mori',
    title: 'The Statistician',
    rule: 'Sample Size: every hand must use exactly 5 cards (or your whole hand if you hold fewer).',
    targetMult: 2,
    color: '#4a5a9a',
    glyph: '∑',
    ...facePack('kenji'),
    ruleOf: 'hoca',
    musicTheme: 'boss_kenji',
  },
  emil: {
    id: 'emil',
    name: 'Emil Sprocket',
    title: 'The Inventor',
    rule: 'Short Circuit: one random Wild Card is disabled each hand.',
    targetMult: 2,
    color: '#2b6b8a',
    glyph: '≋',
    ...facePack('emil'),
    ruleOf: 'the_static',
    musicTheme: 'boss_emil',
  },
  slim: {
    id: 'slim',
    name: 'Slim Malone',
    title: 'The Bookie',
    rule: 'Hand size is reduced by 1.',
    targetMult: 2,
    color: '#3f7a3a',
    glyph: '⇲',
    ...facePack('slim'),
    ruleOf: 'the_squeeze',
    musicTheme: 'boss_slim',
  },
  zora: {
    id: 'zora',
    name: 'Madame Zora',
    title: 'The Fortune Teller',
    rule: 'Bad Omen: all {suit} are debuffed.',
    targetMult: 2,
    color: '#7a3d8a',
    glyph: '◒',
    ...facePack('zora'),
    ruleOf: 'the_shade',
    musicTheme: 'boss_zora',
  },
  lou: {
    id: 'lou',
    name: 'Lucky Lou',
    title: 'The Old Gambler',
    rule: 'Rusty Luck: base Chips and Mult of every hand are halved.',
    targetMult: 2,
    color: '#2b8a6d',
    glyph: '½',
    ...facePack('lou'),
    ruleOf: 'the_lowball',
    musicTheme: 'boss_lou',
  },
  valentino: {
    id: 'valentino',
    name: 'Don Valentino',
    title: 'The Godfather',
    rule: "An offer you can't refuse: 3× the base score.",
    targetMult: 3,
    color: '#3a3a3a',
    glyph: '▮',
    ...facePack('valentino'),
    ruleOf: 'the_monolith',
    musicTheme: 'boss_valentino',
  },
  wade: {
    id: 'wade',
    name: 'Wade Callahan',
    title: 'The Cowboy',
    rule: 'No Kings in This Town: face cards are debuffed.',
    targetMult: 2,
    color: '#8a5a2a',
    glyph: '◐',
    ...facePack('wade'),
    ruleOf: 'the_blackout',
    musicTheme: 'boss_wade',
  },
  marcus: {
    id: 'marcus',
    name: 'Marcus Bell',
    title: 'The Card Sharp',
    rule: 'No Marked Cards: card enhancements have no effect this blind.',
    targetMult: 2.25,
    color: '#9a3a6a',
    glyph: '✿',
    ...facePack('marcus'),
    ruleOf: 'kaynana',
    musicTheme: 'boss_marcus',
  },
  pemberton: {
    id: 'pemberton',
    name: 'Lord Pemberton',
    title: 'The Aristocrat',
    rule: 'Odd Tastes: even-ranked cards (2, 4, 6, 8, 10) are debuffed.',
    targetMult: 2,
    color: '#a38a3a',
    glyph: '♔',
    ...facePack('pemberton'),
    musicTheme: 'boss_pemberton',
  },
  henrik: {
    id: 'henrik',
    name: 'Henrik Kaval',
    title: 'The Mustached Super Agent',
    rule: 'Fading Charisma: every hand you play this round has 1 less Mult than the last (−1, −2, …).',
    targetMult: 2.5,
    color: '#2a4a7a',
    glyph: '✦',
    ...facePack('henrik'),
    special: true,
    musicTheme: 'boss_henrik',
  },
  toni: {
    id: 'toni',
    name: 'Toni Yarabant',
    title: 'Scarface',
    rule: "Protection Money: every hand costs $2. If you are broke, that hand's Mult is halved.",
    targetMult: 2.5,
    color: '#8a1a1a',
    glyph: '✖',
    ...facePack('toni'),
    special: true,
    musicTheme: 'boss_toni',
  },
  pornolef: {
    id: 'pornolef',
    name: 'Pornolef',
    title: 'The Silver Knight',
    rule: 'Swordsmanship: each hand, one random card you play is sliced and scores nothing.',
    targetMult: 2.5,
    color: '#9aa8c0',
    glyph: '⚔',
    ...facePack('pornolef'),
    special: true,
    musicTheme: 'boss_pornolef',
  },
  avdol: {
    id: 'avdol',
    name: 'Muhammad Avdol',
    title: 'The Fire Prophet',
    rule: 'Prophecy: before each hand he names a hand type. Playing it scores nothing (×0 Mult).',
    targetMult: 2.5,
    color: '#c4441a',
    glyph: '☀',
    ...facePack('avdol'),
    special: true,
    musicTheme: 'boss_avdol',
  },
  cowboy: {
    id: 'cowboy',
    name: 'Cowboy',
    title: 'The Outlaw',
    rule: `Dead Eye: each hand, the ${COWBOY_SHOTS} highest-ranked cards you play are shot and score nothing.`,
    targetMult: 2.5,
    color: '#7a4a24',
    glyph: '✧',
    ...facePack('cowboy'),
    special: true,
    musicTheme: 'boss_cowboy',
  },
  the_house: {
    id: 'the_house',
    name: 'Victor Graves',
    title: 'Owner of the House',
    rule: 'Final boss: every hand you play shrinks your hand size by 1.',
    targetMult: 2.5,
    color: '#a3142c',
    glyph: '♛',
    ...facePack('victor'),
    dramatic: true,
    musicTheme: 'boss_house',
    // Eren 2026-12-17: the final boss is gone; Ante 8 is one of the favourites instead.
    retired: true,
  },
};

/** The engine rule a boss plays by (its own id unless it borrows one). */
export function bossRule(boss: BossId | null | undefined): BossId | null {
  if (!boss) return null;
  return BOSSES[boss]?.ruleOf ?? boss;
}

/** Portrait mood this boss can actually show (older packs lack the extra moods). */
export function portraitMoodFor(boss: BossId | null | undefined, mood: BossPortraitMood): BossPortraitMood {
  if (mood === 'smug' || mood === 'nervous' || mood === 'shocked') {
    if (!boss || !BOSSES[boss]?.sevenMoods) return EXTRA_MOOD_FALLBACK[mood];
  }
  return mood;
}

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
    dramatic: def.dramatic ?? (id === 'the_house' || !!def.special),
  };
}

/** Procedural BGM theme for a boss blind; defaults to the generic `boss` loop. */
export function bossMusicTheme(boss: BossId | null | undefined): BossMusicThemeId {
  if (!boss) return 'boss';
  return BOSSES[boss].musicTheme ?? 'boss';
}

/** Every boss still in the game (retired ones only live on in old saves). Endless mode rolls from all of them. */
export const REGULAR_BOSSES: BossId[] = (Object.keys(BOSSES) as BossId[]).filter((b) => !BOSSES[b].retired);

/**
 * Eren's favourites (2026-12-17): the only bosses of antes 1–8, in a random
 * order per seed with no repeats. Everyone else waits for Endless mode.
 */
export const FAVOURITE_BOSSES: readonly BossId[] = [
  'henrik',
  'toni',
  'pornolef',
  'avdol',
  'cowboy',
  'depo_canavari',
  'doktor',
  'ev_genci',
  'gattozu',
];

/** True for a favourite boss (the main-run line-up). */
export function isFavouriteBoss(boss: BossId | null | undefined): boolean {
  return !!boss && FAVOURITE_BOSSES.includes(boss);
}

/** The favourites in this seed's random order; antes 1–8 take the first eight. */
export function favouriteOrder(seed: string): BossId[] {
  return streamRng(seed, 'boss-order').shuffle([...FAVOURITE_BOSSES]);
}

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
const ANTE_BASE = [300, 900, 2000, 4500, 9000, 17000, 30000, 52000];

export function anteBase(ante: number): number {
  if (ante <= ANTE_BASE.length) return ANTE_BASE[Math.max(0, ante - 1)];
  const extra = ante - ANTE_BASE.length;
  const raw = ANTE_BASE[ANTE_BASE.length - 1] * Math.pow(1.85, extra);
  const mag = Math.pow(10, Math.floor(Math.log10(raw)) - 1);
  return Math.round(raw / mag) * mag;
}

/** True on the last ante of the main run (the final showdown). */
export function isFinalAnte(ante: number): boolean {
  return ante === FINAL_ANTE;
}

/** Bosses of antes 1..`upTo` for this seed (endless antes built one after another). */
function bossSequence(seed: string, upTo: number): BossId[] {
  const seq = favouriteOrder(seed).slice(0, Math.min(upTo, FINAL_ANTE));
  for (let ante = FINAL_ANTE + 1; ante <= upTo; ante++) {
    // Endless: every active boss can come back, never twice in a row.
    const previous = seq[ante - 2];
    const depoSeen = seq.includes('depo_canavari');
    const pool = REGULAR_BOSSES.filter((b) => {
      if (b === previous) return false;
      // Mega Depo only after regular Depo has shown up earlier in the run.
      if (b === 'mega_depo' && !depoSeen) return false;
      return true;
    });
    seq.push(streamRng(seed, 'boss', ante).pick(pool));
  }
  return seq;
}

/** True when Depo Canavarı already appeared on an earlier ante of this seed. */
export function depoAppearedBefore(seed: string, ante: number): boolean {
  return bossSequence(seed, ante - 1).includes('depo_canavari');
}

export function bossForAnte(seed: string, ante: number): BossId {
  return bossSequence(seed, Math.max(1, ante))[Math.max(1, ante) - 1];
}

/** Muhammad Avdol: hand types he can foresee (the common ones, so the prophecy bites). */
export const PROPHECY_TYPES: readonly HandType[] = ['pair', 'two_pair', 'three_kind', 'straight', 'flush', 'full_house'];

/** Muhammad Avdol: the hand type he names before hand number `handsPlayed + 1`. */
export function prophecyForHand(seed: string, ante: number, handsPlayed: number): HandType {
  return streamRng(seed, 'prophecy', ante, handsPlayed).pick(PROPHECY_TYPES);
}

/** Toni Yarabant: protection money taken every hand. */
export const TONI_FEE = 2;

export function shadeSuitForAnte(seed: string, ante: number): Suit {
  return streamRng(seed, 'shade', ante).pick(SUITS);
}

/** Bingöl: suit that falls into the lake this hand. */
export function lakeSuitForHand(seed: string, ante: number, handsPlayed: number): Suit {
  return streamRng(seed, 'lake', ante, handsPlayed).pick(SUITS);
}

export function blindInfo(seed: string, ante: number, kind: BlindKind, difficulty: DifficultyId = 'normal'): BlindInfo {
  const base = anteBase(ante) * (DIFFICULTIES[difficulty] ?? DIFFICULTIES.normal).targetMult;
  if (kind === 'small') return { ante, kind, name: 'Small Blind', target: Math.round(base), reward: 3, boss: null };
  if (kind === 'big') return { ante, kind, name: 'Big Blind', target: Math.round(base * 1.5), reward: 4, boss: null };
  const boss = bossForAnte(seed, ante);
  const def = BOSSES[boss];
  return {
    ante,
    kind,
    name: def.name,
    target: Math.round(base * def.targetMult),
    reward: isFinalAnte(ante) ? 8 : 5,
    boss,
    shadeSuit:
      bossRule(boss) === 'the_shade'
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
