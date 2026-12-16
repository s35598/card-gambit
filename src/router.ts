import { useSyncExternalStore } from 'react';

export type Route = 'menu' | 'play' | 'holdem' | 'learn' | 'achievements' | 'collection';

const ROUTES: Record<string, Route> = {
  '': 'menu',
  play: 'play',
  holdem: 'holdem',
  learn: 'learn',
  achievements: 'achievements',
  collection: 'collection',
};

function current(): Route {
  const hash = window.location.hash.replace(/^#\/?/, '').split(/[?/]/)[0];
  return ROUTES[hash] ?? 'menu';
}

function subscribe(cb: () => void) {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
}

/** Hash routing keeps deep links working on GitHub Pages without a 404 fallback. */
export function useRoute(): Route {
  return useSyncExternalStore(subscribe, current, () => 'menu');
}

export function href(route: Route): string {
  return route === 'menu' ? '#/' : `#/${route}`;
}

export function navigate(route: Route): void {
  window.location.hash = href(route);
}
