import { BOSSES, FAVOURITE_BOSSES, type BossId } from '../core/blinds';
import type { PlayOutcome } from '../core/game';
import { HAND_INFO, HAND_TYPES, type HandType } from '../core/hands';
import type { GameState, ScoreResult, WildId } from '../core/types';
import { WILDS } from '../core/wildcards';
import { t } from '../i18n/lang';

const ACHIEVEMENTS_KEY = 'card-gambit:achievements:v1';

/** Portrait / named bosses that get their own defeat badge. */
export const PORTRAIT_BOSS_ACHIEVEMENTS: { boss: BossId; id: AchievementId }[] = [
  { boss: 'depo_canavari', id: 'boss_depo' },
  { boss: 'doktor', id: 'boss_doktor' },
  { boss: 'ev_genci', id: 'boss_ev_genci' },
  { boss: 'bingol', id: 'boss_bingol' },
  { boss: 'mega_depo', id: 'boss_mega_depo' },
  { boss: 'jojo', id: 'boss_jojo' },
  { boss: 'kopek', id: 'boss_kopek' },
  { boss: 'emil', id: 'boss_static' },
];

export type AchievementId =
  | 'first_blind'
  | 'first_boss'
  | 'ante_champion'
  | 'boss_depo'
  | 'boss_doktor'
  | 'boss_ev_genci'
  | 'boss_bingol'
  | 'boss_mega_depo'
  | 'boss_jojo'
  | 'boss_kopek'
  | 'boss_static'
  | 'ten_grand'
  | 'endless_deep'
  | 'full_tray'
  | 'pack_rat'
  | 'royalty'
  | 'flush_royalty'
  | 'fat_stacks'
  | 'clean_sweep'
  | 'high_roller'
  | 'lucky_break'
  | 'favourite_nine';

export interface AchievementDef {
  id: AchievementId;
  title: string;
  description: string;
  /** Shown while locked. */
  hint: string;
  glyph: string;
  color: string;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  {
    id: 'first_blind',
    title: 'First Blood',
    description: 'Clear your first blind.',
    hint: 'Beat any Small or Big Blind.',
    glyph: '⚔',
    color: '#2bb3a3',
  },
  {
    id: 'first_boss',
    title: 'Boss Breaker',
    description: 'Beat your first boss blind.',
    hint: 'Survive a Boss Blind.',
    glyph: '☠',
    color: '#e8334f',
  },
  {
    id: 'ante_champion',
    title: 'Ante Champion',
    description: 'Win a run by clearing Ante 8.',
    hint: 'Beat the final showdown on Ante 8.',
    glyph: '♛',
    color: '#ffd36b',
  },
  {
    id: 'boss_depo',
    title: 'Warehouse Cleared',
    description: 'Defeat Depo Canavarı.',
    hint: 'Beat the Inventory Check boss.',
    glyph: '▣',
    color: '#6b4a12',
  },
  {
    id: 'boss_doktor',
    title: 'Surgery Survivors',
    description: 'Defeat Doktor.',
    hint: 'Beat Doktor.',
    glyph: '✚',
    color: '#3d6a78',
  },
  {
    id: 'boss_ev_genci',
    title: 'Roommate Evicted',
    description: 'Defeat Ev Genci.',
    hint: 'Beat Ev Genci.',
    glyph: '⌂',
    color: '#6b4a3a',
  },
  {
    id: 'boss_bingol',
    title: 'Lake Dried',
    description: 'Defeat Bingöl.',
    hint: 'Beat Bingöl.',
    glyph: '≈',
    color: '#1e5a7a',
  },
  {
    id: 'boss_mega_depo',
    title: 'Mega Clearance',
    description: 'Defeat Mega Depo Canavarı.',
    hint: 'Beat Mega Depo Canavarı.',
    glyph: '▦',
    color: '#c47a12',
  },
  {
    id: 'boss_jojo',
    title: 'Time Resumes',
    description: 'Defeat JoJo.',
    hint: 'Beat JoJo.',
    glyph: '❄',
    color: '#7a3db8',
  },
  {
    id: 'boss_kopek',
    title: 'Good Boy Gone',
    description: 'Defeat Beyefendi Köpek.',
    hint: 'Beat Beyefendi Köpek.',
    glyph: '◉',
    color: '#d4782a',
  },
  {
    id: 'boss_static',
    title: 'Signal Restored',
    description: 'Defeat Emil Sprocket.',
    hint: 'Beat Emil Sprocket.',
    glyph: '≋',
    color: '#2b6b8a',
  },
  {
    id: 'ten_grand',
    title: 'Ten Grand',
    description: 'Score 10,000+ in a single hand.',
    hint: 'Score 10,000 points in one play.',
    glyph: '✦',
    color: '#ffd36b',
  },
  {
    id: 'endless_deep',
    title: 'Endless Depths',
    description: 'Reach Ante 12 in endless mode.',
    hint: 'Push past Ante 8 into deep endless.',
    glyph: '∞',
    color: '#62f0d9',
  },
  {
    id: 'full_tray',
    title: 'Full Tray',
    description: 'Hold 5 Wild Cards at once.',
    hint: 'Fill every Wild Card slot.',
    glyph: '★',
    color: '#c084fc',
  },
  {
    id: 'pack_rat',
    title: 'Pack Rat',
    description: 'Open 10 booster packs.',
    hint: 'Crack open packs in the shop.',
    glyph: '▤',
    color: '#d9a441',
  },
  {
    id: 'royalty',
    title: 'Royalty',
    description: 'Play a Royal Flush.',
    hint: 'Land the royal treatment.',
    glyph: '♚',
    color: '#ffd36b',
  },
  {
    id: 'flush_royalty',
    title: 'Straight Fire',
    description: 'Play a Straight Flush.',
    hint: 'Five in a suited row.',
    glyph: '♛',
    color: '#ff7d92',
  },
  {
    id: 'fat_stacks',
    title: 'Fat Stacks',
    description: 'Win a run holding $50 or more.',
    hint: 'Cash out Ante 8 with deep pockets.',
    glyph: '$',
    color: '#ffd36b',
  },
  {
    id: 'clean_sweep',
    title: 'Clean Sweep',
    description: 'Beat a boss without discarding.',
    hint: 'Clear a Boss Blind with zero discards.',
    glyph: '◇',
    color: '#62f0d9',
  },
  {
    id: 'high_roller',
    title: 'High Roller',
    description: 'Earn $1,000 across all runs.',
    hint: 'Bank a lifetime $1,000.',
    glyph: '¢',
    color: '#d9a441',
  },
  {
    id: 'lucky_break',
    title: 'Lucky Break',
    description: 'Win $20 or more on one back-room side game.',
    hint: 'Beat the house at dice or slots, big.',
    glyph: '⚂',
    color: '#e8334f',
  },
  {
    id: 'favourite_nine',
    title: 'The Full Line-up',
    description: 'Defeat all nine main line-up bosses.',
    hint: 'Henrik, Toni, Pornolef, Avdol, Cowboy, Depo, Doktor, Ev Genci and gattozu0 all wait for you.',
    glyph: '★',
    color: '#ffd36b',
  },
];

/** Net win on a single side game that unlocks Lucky Break. */
export const LUCKY_BREAK_NET = 20;

export const ACHIEVEMENT_BY_ID: Record<AchievementId, AchievementDef> = Object.fromEntries(
  ACHIEVEMENTS.map((a) => [a.id, a]),
) as Record<AchievementId, AchievementDef>;

export interface LifetimeStats {
  runsPlayed: number;
  runsWon: number;
  bestHandScore: number;
  highestAnte: number;
  bossesBeatenTotal: number;
  bossesBeaten: Partial<Record<BossId, number>>;
  favouriteHandType: HandType | null;
  typeCounts: Partial<Record<HandType, number>>;
  totalMoneyEarned: number;
  packsOpened: number;
  wildsDiscovered: WildId[];
  handsPlayed: number;
  /** Wild Cards the player has laid eyes on (shop, packs, tray) — powers the Collection. */
  wildsSeen: WildId[];
  /** Bosses the player has faced or seen on the blind select — powers the Collection. */
  bossesSeen: BossId[];
}

export interface AchievementsSave {
  unlocked: Partial<Record<AchievementId, number>>;
  stats: LifetimeStats;
}

export function emptyLifetimeStats(): LifetimeStats {
  return {
    runsPlayed: 0,
    runsWon: 0,
    bestHandScore: 0,
    highestAnte: 0,
    bossesBeatenTotal: 0,
    bossesBeaten: {},
    favouriteHandType: null,
    typeCounts: {},
    totalMoneyEarned: 0,
    packsOpened: 0,
    wildsDiscovered: [],
    handsPlayed: 0,
    wildsSeen: [],
    bossesSeen: [],
  };
}

export function emptyAchievements(): AchievementsSave {
  return { unlocked: {}, stats: emptyLifetimeStats() };
}

function favouriteFromCounts(counts: Partial<Record<HandType, number>>): HandType | null {
  let best: HandType | null = null;
  let bestN = 0;
  for (const t of HAND_TYPES) {
    const n = counts[t] ?? 0;
    if (n > bestN) {
      bestN = n;
      best = t;
    }
  }
  return bestN > 0 ? best : null;
}

function readRaw(): AchievementsSave | null {
  try {
    const raw = localStorage.getItem(ACHIEVEMENTS_KEY);
    return raw ? (JSON.parse(raw) as AchievementsSave) : null;
  } catch {
    return null;
  }
}

function writeRaw(value: AchievementsSave): void {
  try {
    localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify(value));
  } catch {
    // Quota / private mode — play continues without persistence.
  }
}

export function loadAchievements(): AchievementsSave {
  const raw = readRaw();
  const base = emptyAchievements();
  if (!raw || typeof raw !== 'object') return base;
  return {
    unlocked: { ...base.unlocked, ...(raw.unlocked ?? {}) },
    stats: { ...base.stats, ...(raw.stats ?? {}), bossesBeaten: { ...base.stats.bossesBeaten, ...(raw.stats?.bossesBeaten ?? {}) }, typeCounts: { ...base.stats.typeCounts, ...(raw.stats?.typeCounts ?? {}) }, wildsDiscovered: Array.isArray(raw.stats?.wildsDiscovered) ? raw.stats.wildsDiscovered : [], wildsSeen: Array.isArray(raw.stats?.wildsSeen) ? raw.stats.wildsSeen : [], bossesSeen: Array.isArray(raw.stats?.bossesSeen) ? raw.stats.bossesSeen : [] },
  };
}

export function saveAchievements(data: AchievementsSave): void {
  writeRaw(data);
}

/** Test helper — wipe the achievements key. */
export function clearAchievements(): void {
  try {
    localStorage.removeItem(ACHIEVEMENTS_KEY);
  } catch {
    // ignore
  }
}

export type ProgressEvent =
  | {
      type: 'hand';
      /** State before the play (still has the round / boss id). */
      before: GameState;
      after: GameState;
      result: ScoreResult;
      outcome: PlayOutcome;
    }
  | { type: 'shop'; before: GameState; after: GameState }
  | { type: 'cashout'; before: GameState; after: GameState }
  | { type: 'run_end'; state: GameState; won: boolean }
  | { type: 'endless_continue'; state: GameState }
  | { type: 'ante_reached'; state: GameState };

function unlock(data: AchievementsSave, id: AchievementId, newly: AchievementId[]): void {
  if (data.unlocked[id]) return;
  data.unlocked[id] = Date.now();
  newly.push(id);
}

function mergeWilds(stats: LifetimeStats, state: GameState): void {
  const set = new Set(stats.wildsDiscovered);
  for (const w of state.wilds) set.add(w.id);
  stats.wildsDiscovered = [...set];
}

function bumpTypeCounts(stats: LifetimeStats, type: HandType): void {
  stats.typeCounts[type] = (stats.typeCounts[type] ?? 0) + 1;
  stats.favouriteHandType = favouriteFromCounts(stats.typeCounts);
}

function applyHandStats(stats: LifetimeStats, before: GameState, after: GameState, result: ScoreResult): void {
  stats.handsPlayed += 1;
  stats.bestHandScore = Math.max(stats.bestHandScore, result.total);
  stats.highestAnte = Math.max(stats.highestAnte, after.ante);
  stats.totalMoneyEarned += Math.max(0, after.stats.moneyEarned - before.stats.moneyEarned);
  bumpTypeCounts(stats, result.handType);
  mergeWilds(stats, after);

  if (after.phase === 'cashout' && before.round?.blind.kind === 'boss' && after.stats.roundsWon > before.stats.roundsWon) {
    const boss = before.round.blind.boss;
    if (boss) {
      stats.bossesBeaten[boss] = (stats.bossesBeaten[boss] ?? 0) + 1;
      stats.bossesBeatenTotal += 1;
    }
  }
}

function checkHandUnlocks(
  data: AchievementsSave,
  before: GameState,
  after: GameState,
  result: ScoreResult,
  outcome: PlayOutcome,
  newly: AchievementId[],
): void {
  if (result.total >= 10_000) unlock(data, 'ten_grand', newly);
  if (result.handType === 'royal_flush') unlock(data, 'royalty', newly);
  if (result.handType === 'straight_flush') unlock(data, 'flush_royalty', newly);

  const cleared = outcome === 'won' && after.phase === 'cashout';
  if (cleared) {
    unlock(data, 'first_blind', newly);
    const blind = before.round?.blind;
    if (blind?.kind === 'boss') {
      unlock(data, 'first_boss', newly);
      const portrait = PORTRAIT_BOSS_ACHIEVEMENTS.find((p) => p.boss === blind.boss);
      if (portrait) unlock(data, portrait.id, newly);
      if (FAVOURITE_BOSSES.every((b) => (data.stats.bossesBeaten[b] ?? 0) > 0)) unlock(data, 'favourite_nine', newly);
      const discardsUsed = before.round?.discardsUsed ?? 0;
      if (discardsUsed === 0) unlock(data, 'clean_sweep', newly);
    }
  }

  if (after.wilds.length >= 5) unlock(data, 'full_tray', newly);
  if (data.stats.totalMoneyEarned >= 1000) unlock(data, 'high_roller', newly);
  if (after.endless && after.ante >= 12) unlock(data, 'endless_deep', newly);
}

function applyShop(data: AchievementsSave, before: GameState, after: GameState, newly: AchievementId[]): void {
  const packsDelta = after.stats.packsOpened - before.stats.packsOpened;
  if (packsDelta > 0) data.stats.packsOpened += packsDelta;
  data.stats.totalMoneyEarned += Math.max(0, after.stats.moneyEarned - before.stats.moneyEarned);
  data.stats.highestAnte = Math.max(data.stats.highestAnte, after.ante);
  mergeWilds(data.stats, after);
  if (after.wilds.length >= 5) unlock(data, 'full_tray', newly);
  if (data.stats.packsOpened >= 10) unlock(data, 'pack_rat', newly);
  if (data.stats.totalMoneyEarned >= 1000) unlock(data, 'high_roller', newly);
  const side = after.shop?.sideGame;
  if (side && (after.stats.sideGamesPlayed ?? 0) > (before.stats.sideGamesPlayed ?? 0) && side.payout - side.stake >= LUCKY_BREAK_NET) {
    unlock(data, 'lucky_break', newly);
  }
}

function applyRunEnd(data: AchievementsSave, state: GameState, won: boolean, newly: AchievementId[]): void {
  data.stats.runsPlayed += 1;
  if (won) data.stats.runsWon += 1;
  data.stats.bestHandScore = Math.max(data.stats.bestHandScore, state.stats.bestHand);
  data.stats.highestAnte = Math.max(data.stats.highestAnte, state.ante);
  mergeWilds(data.stats, state);
  // Merge run type counts that might have been missed if only run_end fires — prefer cumulative already tracked.
  if (won) {
    unlock(data, 'ante_champion', newly);
    if (state.money >= 50) unlock(data, 'fat_stacks', newly);
  }
  if (data.stats.totalMoneyEarned >= 1000) unlock(data, 'high_roller', newly);
}

/**
 * Apply a gameplay event to lifetime stats and unlock achievements.
 * Returns a new save object plus any ids unlocked this call (for toasts).
 */
export function applyProgress(prev: AchievementsSave, event: ProgressEvent): { save: AchievementsSave; unlocked: AchievementId[] } {
  const data: AchievementsSave = {
    unlocked: { ...prev.unlocked },
    stats: {
      ...prev.stats,
      bossesBeaten: { ...prev.stats.bossesBeaten },
      typeCounts: { ...prev.stats.typeCounts },
      wildsDiscovered: [...prev.stats.wildsDiscovered],
      wildsSeen: [...(prev.stats.wildsSeen ?? [])],
      bossesSeen: [...(prev.stats.bossesSeen ?? [])],
    },
  };
  const newly: AchievementId[] = [];

  switch (event.type) {
    case 'hand':
      applyHandStats(data.stats, event.before, event.after, event.result);
      checkHandUnlocks(data, event.before, event.after, event.result, event.outcome, newly);
      break;
    case 'shop':
      applyShop(data, event.before, event.after, newly);
      break;
    case 'cashout': {
      const earned = Math.max(0, event.after.stats.moneyEarned - event.before.stats.moneyEarned);
      data.stats.totalMoneyEarned += earned;
      data.stats.highestAnte = Math.max(data.stats.highestAnte, event.after.ante);
      mergeWilds(data.stats, event.after);
      if (data.stats.totalMoneyEarned >= 1000) unlock(data, 'high_roller', newly);
      break;
    }
    case 'run_end':
      applyRunEnd(data, event.state, event.won, newly);
      break;
    case 'endless_continue':
    case 'ante_reached':
      data.stats.highestAnte = Math.max(data.stats.highestAnte, event.state.ante);
      if (event.state.endless && event.state.ante >= 12) unlock(data, 'endless_deep', newly);
      mergeWilds(data.stats, event.state);
      break;
  }

  return { save: data, unlocked: newly };
}

/** Load → apply → persist. Returns newly unlocked achievement ids. */
export function trackProgress(event: ProgressEvent): AchievementId[] {
  const { save, unlocked } = applyProgress(loadAchievements(), event);
  saveAchievements(save);
  return unlocked;
}

export function favouriteHandLabel(stats: LifetimeStats): string {
  if (!stats.favouriteHandType) return '—';
  return HAND_INFO[stats.favouriteHandType].name;
}

export function bossBeatenLabel(stats: LifetimeStats): string {
  const names = (Object.keys(stats.bossesBeaten) as BossId[])
    .filter((id) => (stats.bossesBeaten[id] ?? 0) > 0)
    .map((id) => BOSSES[id].name);
  if (names.length === 0) return t('None yet');
  return t('{n} ({k} kinds)', { n: stats.bossesBeatenTotal, k: names.length });
}

export function wildDiscoveredCount(stats: LifetimeStats): number {
  return stats.wildsDiscovered.filter((id) => id in WILDS).length;
}
