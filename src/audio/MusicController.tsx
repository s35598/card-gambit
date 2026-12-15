import { useEffect } from 'react';
import { bossMusicTheme } from '../core/blinds';
import type { GameState } from '../core/types';
import type { Route } from '../router';
import { setMusicScene, type MusicScene } from './music';
import { DEFAULT_BOSS_THEME, type TrackId } from './tracks';

/** Map app route + optional run phase to a music scene. */
export function resolveMusicScene(route: Route, state: GameState | null): MusicScene {
  if (route !== 'play') return 'menu';
  if (!state) return 'play';
  if (state.phase === 'shop') return 'shop';
  if (state.phase === 'game_over' || state.phase === 'victory') return 'menu';
  if (state.phase === 'round' && state.round?.blind.boss) return 'boss';
  return 'play';
}

/**
 * Resolve which procedural loop to play. Boss blinds use the boss entry's
 * `musicTheme` (default: generic `boss`) so each portrait boss can have its
 * own cue; the Boss Intro screen keeps play music until Fight starts the round.
 */
export function resolveMusicTrack(route: Route, state: GameState | null): TrackId | null {
  const scene = resolveMusicScene(route, state);
  if (scene === 'none') return null;
  if (scene === 'menu') return 'menu';
  if (scene === 'play' || scene === 'shop') return 'play';
  if (scene === 'boss') {
    const boss = state?.round?.blind.boss ?? null;
    return bossMusicTheme(boss) ?? DEFAULT_BOSS_THEME;
  }
  return null;
}

/** Keeps procedural BGM in sync with the current route (non-play pages). */
export function MusicController({ route }: { route: Route }) {
  useEffect(() => {
    if (route === 'play') return;
    const scene = resolveMusicScene(route, null);
    setMusicScene(scene, resolveMusicTrack(route, null));
  }, [route]);

  useEffect(() => () => setMusicScene('none'), []);
  return null;
}

/** Call from GamePage whenever the run phase / blind changes. */
export function syncGameMusic(state: GameState): void {
  const scene = resolveMusicScene('play', state);
  setMusicScene(scene, resolveMusicTrack('play', state));
}
