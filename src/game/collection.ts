import { BOSSES, FAVOURITE_BOSSES, isFavouriteBoss, type BossDef, type BossId } from '../core/blinds';
import { upcomingBlinds } from '../core/game';
import type { GameState, WildId } from '../core/types';
import { WILD_LIST, WILDS, type WildDef } from '../core/wildcards';
import { loadAchievements, saveAchievements, type AchievementsSave, type LifetimeStats } from './achievements';

/** Everything on screen right now that counts as "seen" for the Collection. */
export function seenInState(state: GameState): { wilds: WildId[]; bosses: BossId[] } {
  const wilds = new Set<WildId>();
  const bosses = new Set<BossId>();
  for (const w of state.wilds) wilds.add(w.id);
  for (const item of state.shop?.items ?? []) if (item.kind === 'wild') wilds.add(item.id);
  for (const opt of state.packOffer?.options ?? []) if (opt.kind === 'wild') wilds.add(opt.id);
  if (state.phase === 'blind_select') {
    for (const b of upcomingBlinds(state)) if (b.boss) bosses.add(b.boss);
  }
  if (state.round?.blind.boss) bosses.add(state.round.blind.boss);
  return {
    wilds: [...wilds].filter((id) => id in WILDS),
    bosses: [...bosses].filter((id) => id in BOSSES),
  };
}

/**
 * Merge what the player can see into the save. Returns null when nothing is
 * new, so callers can skip a localStorage write on every state change.
 */
export function observeSeen(prev: AchievementsSave, state: GameState): AchievementsSave | null {
  const seen = seenInState(state);
  const wildSet = new Set(prev.stats.wildsSeen ?? []);
  const bossSet = new Set(prev.stats.bossesSeen ?? []);
  const newWilds = seen.wilds.filter((id) => !wildSet.has(id));
  const newBosses = seen.bosses.filter((id) => !bossSet.has(id));
  if (newWilds.length === 0 && newBosses.length === 0) return null;
  return {
    ...prev,
    stats: {
      ...prev.stats,
      wildsSeen: [...wildSet, ...newWilds],
      bossesSeen: [...bossSet, ...newBosses],
    },
  };
}

/** Load → observe → persist (only when something new appeared). */
export function trackSeen(state: GameState): boolean {
  const next = observeSeen(loadAchievements(), state);
  if (!next) return false;
  saveAchievements(next);
  return true;
}

export interface WildEntry {
  def: WildDef;
  seen: boolean;
  owned: boolean;
}

export interface BossEntry {
  def: BossDef;
  seen: boolean;
  beaten: number;
}

const RARITY_ORDER = { common: 0, uncommon: 1, rare: 2, legendary: 3 } as const;

/** Every Wild Card, in catalogue order, with seen / owned flags. Old saves count held and beaten as seen. */
export function wildEntries(stats: LifetimeStats): WildEntry[] {
  const owned = new Set(stats.wildsDiscovered);
  const seen = new Set([...(stats.wildsSeen ?? []), ...owned]);
  return WILD_LIST.map((def) => ({ def, seen: seen.has(def.id), owned: owned.has(def.id) }));
}

export function sortWildEntries(entries: WildEntry[], by: 'catalogue' | 'rarity'): WildEntry[] {
  if (by === 'catalogue') return entries;
  return [...entries].sort((a, b) => RARITY_ORDER[a.def.rarity] - RARITY_ORDER[b.def.rarity]);
}

/** Every boss, read straight from the BOSSES table, so new bosses join automatically. The favourites (main run) go first. */
export function bossEntries(stats: LifetimeStats): BossEntry[] {
  const seen = new Set<BossId>(stats.bossesSeen ?? []);
  for (const id of Object.keys(stats.bossesBeaten) as BossId[]) if ((stats.bossesBeaten[id] ?? 0) > 0) seen.add(id);
  const defs = Object.values(BOSSES).filter((d) => !d.retired);
  const favourites = FAVOURITE_BOSSES.map((id) => BOSSES[id]);
  // Favourites first, then the Endless-only bosses (regular, then special).
  const ordered = [
    ...favourites,
    ...defs.filter((d) => !isFavouriteBoss(d.id) && !d.special),
    ...defs.filter((d) => !isFavouriteBoss(d.id) && d.special),
  ];
  return ordered.map((def) => ({ def, seen: seen.has(def.id), beaten: stats.bossesBeaten[def.id] ?? 0 }));
}

export function collectionProgress(stats: LifetimeStats): { wildsSeen: number; wildsTotal: number; bossesSeen: number; bossesTotal: number } {
  const w = wildEntries(stats);
  const b = bossEntries(stats);
  return {
    wildsSeen: w.filter((e) => e.seen).length,
    wildsTotal: w.length,
    bossesSeen: b.filter((e) => e.seen).length,
    bossesTotal: b.length,
  };
}
