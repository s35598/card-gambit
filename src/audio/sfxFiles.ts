/**
 * Pre-made SFX slots. Drop an audio file named after a slot into `src/sfx/`
 * (for example `src/sfx/money.mp3`, `src/sfx/boss_slam.ogg`) and that sound
 * plays the file instead of the built-in chiptune version. No code change is
 * needed; see `src/sfx/README.md` for the slot list. Missing or failing files
 * fall back to the chiptune sound.
 */

import type { SfxSlot } from './chiptune';

const found = import.meta.glob('../sfx/*.{mp3,ogg,m4a,wav}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** File path → slot id (file name without folder and extension). */
export function slotFromPath(path: string): string {
  return path.replace(/^.*\//, '').replace(/\.[^.]+$/, '');
}

/** Slot id → bundled file URL. */
export const SFX_FILES: Partial<Record<SfxSlot, string>> = Object.fromEntries(
  Object.entries(found).map(([path, url]) => [slotFromPath(path), url]),
);
