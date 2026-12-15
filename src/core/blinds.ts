import type { Suit } from './cards';
import { SUITS, SUIT_NAME } from './cards';
import { streamRng } from './rng';

export const FINAL_ANTE = 8;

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
  | 'the_house';

export interface BossDef {
  id: BossId;
  name: string;
  rule: string;
  targetMult: number;
  color: string;
  glyph: string;
  /** When true, BlindSelect / HUD show the warehouse-monster portraits. */
  hasPortrait?: boolean;
  /**
   * Optional full-screen Boss Intro clip stem under public/fx/
   * (e.g. `depo-intro` → depo-intro.webm/mp4). A future "Doktor" boss can
   * plug in by setting this and dropping matching assets.
   */
  introClip?: string;
  /** Portrait mood key under public/art/faces/boss-{mood}.* */
  portrait?: 'menacing' | 'laughing' | 'angry' | 'defeated';
  /** Extra-dramatic intro (final boss treatment). */
  dramatic?: boolean;
}

export const BOSSES: Record<BossId, BossDef> = {
  the_miser: { id: 'the_miser', name: 'The Miser', rule: 'No discards this round.', targetMult: 2, color: '#8a6d2b', glyph: '¢' },
  the_blackout: { id: 'the_blackout', name: 'The Blackout', rule: 'Face cards are debuffed.', targetMult: 2, color: '#3b3f5c', glyph: '◐' },
  the_taxman: { id: 'the_taxman', name: 'The Taxman', rule: 'Lose $1 for every card you play.', targetMult: 2, color: '#6b8a2b', glyph: '%' },
  the_squeeze: { id: 'the_squeeze', name: 'The Squeeze', rule: 'Hand size is reduced by 1.', targetMult: 2, color: '#8a2b5e', glyph: '⇲' },
  the_monolith: { id: 'the_monolith', name: 'The Monolith', rule: 'An enormous blind: 3× the base score.', targetMult: 3, color: '#5c5c5c', glyph: '▮' },
  the_static: {
    id: 'the_static',
    name: 'The Static',
    rule: 'One random Wild Card is disabled each hand.',
    targetMult: 2,
    color: '#2b6b8a',
    glyph: '≋',
  },
  the_hourglass: { id: 'the_hourglass', name: 'The Hourglass', rule: 'Only 2 hands this round.', targetMult: 1.25, color: '#a3742c', glyph: '⧗' },
  the_contrarian: { id: 'the_contrarian', name: 'The Contrarian', rule: 'Repeating a hand type this round scores nothing (×0 Mult).', targetMult: 2, color: '#6d2b8a', glyph: '≠' },
  the_lowball: { id: 'the_lowball', name: 'The Lowball', rule: 'Base Chips and Mult of every hand are halved.', targetMult: 2, color: '#2b8a6d', glyph: '½' },
  the_shade: { id: 'the_shade', name: 'The Shade', rule: 'All {suit} are debuffed.', targetMult: 2, color: '#1f2b3a', glyph: '◒' },
  depo_canavari: {
    id: 'depo_canavari',
    name: 'Depo Canavarı',
    rule: 'Inventory Check: first discard each hand is free. Kickers are shelved to the bottom of the deck.',
    targetMult: 2,
    color: '#6b4a12',
    glyph: '▣',
    hasPortrait: true,
    introClip: 'depo-intro',
    portrait: 'menacing',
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
  },
};

/** Resolve intro presentation for a boss (defaults keep glyph-only bosses working). */
export function bossIntroConfig(id: BossId): Required<Pick<BossDef, 'color' | 'glyph' | 'dramatic'>> &
  Pick<BossDef, 'introClip' | 'portrait' | 'hasPortrait'> & { name: string; accent: string } {
  const def = BOSSES[id];
  return {
    name: def.name,
    color: def.color,
    accent: def.color,
    glyph: def.glyph,
    introClip: def.introClip,
    portrait: def.portrait ?? (def.hasPortrait ? 'menacing' : undefined),
    hasPortrait: def.hasPortrait,
    dramatic: def.dramatic ?? id === 'the_house',
  };
}

const REGULAR_BOSSES: BossId[] = (Object.keys(BOSSES) as BossId[]).filter((b) => b !== 'the_house');

/** The harshest rules stay out of the opening antes. The Static is ante 3+. */
const BOSS_MIN_ANTE: Partial<Record<BossId, number>> = {
  the_monolith: 3,
  the_hourglass: 2,
  the_static: 3,
  depo_canavari: 2,
};

export interface BlindInfo {
  ante: number;
  kind: BlindKind;
  name: string;
  target: number;
  reward: number;
  boss: BossId | null;
  shadeSuit?: Suit;
}

const ANTE_BASE = [300, 700, 1400, 3000, 6000, 11000, 20000, 35000];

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

export function bossForAnte(seed: string, ante: number): BossId {
  if (isFinalBossAnte(ante)) return 'the_house';
  const previous = ante > 1 && !isFinalBossAnte(ante - 1) ? bossForAnte(seed, ante - 1) : null;
  const pool = REGULAR_BOSSES.filter((b) => b !== previous && (BOSS_MIN_ANTE[b] ?? 1) <= ante);
  return streamRng(seed, 'boss', ante).pick(pool);
}

export function shadeSuitForAnte(seed: string, ante: number): Suit {
  return streamRng(seed, 'shade', ante).pick(SUITS);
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
    shadeSuit: boss === 'the_shade' ? shadeSuitForAnte(seed, ante) : undefined,
  };
}

export function bossRuleText(info: Pick<BlindInfo, 'boss' | 'shadeSuit'>): string {
  if (!info.boss) return '';
  const def = BOSSES[info.boss];
  return def.rule.replace('{suit}', info.shadeSuit ? SUIT_NAME[info.shadeSuit] : 'one suit');
}
