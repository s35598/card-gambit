/**
 * Soundtrack registry: compiles every song once and groups them into
 * playlists (menu rotation, one in-run tune per ante, one theme per boss).
 */

import type { BossMusicThemeId } from '../core/blinds';
import { compileSong, type TrackDef, type TrackGroup } from './song';
import { BOSS_SONGS } from './songs/bosses';
import {
  END_GAME_OVER,
  END_VICTORY,
  MAIN_SONGS,
  MENU_AFTER_HOURS,
  MENU_NEON_LOUNGE,
  MENU_SUNDAY_TABLE,
  PLAY_CHIP_HUSTLE,
  PLAY_HIGH_ROLLER,
  PLAY_LUCKY_STREAK,
  PLAY_NIGHT_SHIFT,
} from './songs/main';

export type { TrackDef, TrackGroup };
export { midiToFreq } from './engine';
export type { BossMusicThemeId };

export type MenuTrackId = 'menu' | 'menu_sunday' | 'menu_after_hours';
export type PlayTrackId = 'play' | 'play_lucky' | 'play_high_roller' | 'play_night_shift';
export type EndTrackId = 'gameover' | 'victory';
export type TrackId = MenuTrackId | PlayTrackId | EndTrackId | BossMusicThemeId;

export const DEFAULT_BOSS_THEME: BossMusicThemeId = 'boss';

const compiled = new Map<string, TrackDef>();
for (const spec of [...MAIN_SONGS, ...BOSS_SONGS]) {
  if (compiled.has(spec.id)) throw new Error(`Duplicate song id ${spec.id}`);
  compiled.set(spec.id, compileSong(spec));
}

export const TRACKS = Object.fromEntries(compiled) as Record<TrackId, TrackDef>;

export const MENU_TRACK = TRACKS.menu;
export const PLAY_TRACK = TRACKS.play;
export const BOSS_TRACK = TRACKS.boss;

/** Menu songs rotate: a new one on each visit, and after a couple of loops. */
export const MENU_PLAYLIST: MenuTrackId[] = [MENU_NEON_LOUNGE, MENU_SUNDAY_TABLE, MENU_AFTER_HOURS].map(
  (s) => s.id as MenuTrackId,
);

/** In-run songs: each ante gets the next one, so a run moves through all of them. */
export const PLAY_PLAYLIST: PlayTrackId[] = [PLAY_CHIP_HUSTLE, PLAY_LUCKY_STREAK, PLAY_HIGH_ROLLER, PLAY_NIGHT_SHIFT].map(
  (s) => s.id as PlayTrackId,
);

export const END_TRACKS: Record<'gameover' | 'victory', EndTrackId> = {
  gameover: END_GAME_OVER.id as EndTrackId,
  victory: END_VICTORY.id as EndTrackId,
};

export const BOSS_THEME_TRACKS = Object.fromEntries(BOSS_SONGS.map((s) => [s.id, TRACKS[s.id as TrackId]])) as Record<
  BossMusicThemeId,
  TrackDef
>;

/** In-run tune for an ante (Endless keeps cycling). */
export function playTrackForAnte(ante: number | undefined, playlist: readonly PlayTrackId[] = PLAY_PLAYLIST): PlayTrackId {
  const a = Math.max(1, Math.floor(ante ?? 1));
  return playlist[(a - 1) % playlist.length];
}

export function isTrackId(id: string): id is TrackId {
  return Object.prototype.hasOwnProperty.call(TRACKS, id);
}

export function trackGroup(id: TrackId): TrackGroup {
  return TRACKS[id].group;
}
