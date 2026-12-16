/**
 * Pre-rendered music slots. Drop an audio file named after a track id into
 * `src/music/` (for example `src/music/menu.mp3`, `src/music/boss_doktor.ogg`)
 * and that slot plays the file on loop instead of the procedural song.
 * No code change is needed; see `src/music/README.md` for the slot list.
 * Missing or failing files fall back to the procedural version.
 */

import type { TrackId } from './tracks';

const found = import.meta.glob('../music/*.{mp3,ogg,m4a,wav}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** Slot id → bundled file URL. */
export const MUSIC_FILES: Partial<Record<TrackId, string>> = Object.fromEntries(
  Object.entries(found).map(([path, url]) => [path.replace(/^.*\//, '').replace(/\.[^.]+$/, ''), url]),
);

/**
 * When at least one slot of a playlist has a file, rotate only through the
 * slots that do, so file songs and procedural songs don't alternate.
 */
export function filledFirst<T extends TrackId>(list: readonly T[], files: Partial<Record<TrackId, string>> = MUSIC_FILES): T[] {
  const filled = list.filter((id) => !!files[id]);
  return filled.length > 0 ? filled : [...list];
}
