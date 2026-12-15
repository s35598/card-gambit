import { useEffect } from 'react';
import type { Route } from '../router';
import type { GameState } from '../core/types';
import { setMusicScene, type MusicScene } from './music';

/** Map app route + optional run phase to a music scene. */
export function resolveMusicScene(route: Route, state: GameState | null): MusicScene {
  if (route !== 'play') return 'menu';
  if (!state) return 'play';
  if (state.phase === 'shop') return 'shop';
  if (state.phase === 'game_over' || state.phase === 'victory') return 'menu';
  if (state.phase === 'round' && state.round?.blind.boss) return 'boss';
  return 'play';
}

/** Keeps procedural BGM in sync with the current route (non-play pages). */
export function MusicController({ route }: { route: Route }) {
  useEffect(() => {
    if (route === 'play') return;
    setMusicScene(resolveMusicScene(route, null));
  }, [route]);

  useEffect(() => () => setMusicScene('none'), []);
  return null;
}

/** Call from GamePage whenever the run phase / blind changes. */
export function syncGameMusic(state: GameState): void {
  setMusicScene(resolveMusicScene('play', state));
}
