import { lazy, Suspense } from 'react';
import { useBackgroundArt } from './art/art';
import { href, useRoute, type Route } from './router';
import { Logo } from './ui/Logo';
import { MuteButton } from './ui/MuteButton';
import { MenuPage } from './pages/MenuPage';

const GamePage = lazy(() => import('./game/GamePage'));
const HoldemPage = lazy(() => import('./pages/HoldemPage'));
const LearnPage = lazy(() => import('./pages/LearnPage'));

const NAV: { route: Route; label: string }[] = [
  { route: 'play', label: 'Play' },
  { route: 'holdem', label: 'Equity Lab' },
  { route: 'learn', label: 'Probability 101' },
];

export default function App() {
  const route = useRoute();
  useBackgroundArt();

  return (
    <div className={`app crt route-${route}`}>
      <header className="topbar">
        <a className="topbar-logo" href={href('menu')} aria-label="Card Gambit home">
          <Logo />
        </a>
        <nav aria-label="Main">
          {NAV.map((n) => (
            <a key={n.route} className={`navlink ${route === n.route ? 'active' : ''}`} href={href(n.route)}>
              {n.label}
            </a>
          ))}
        </nav>
        <MuteButton />
      </header>
      <main className="app-main">
        <Suspense fallback={<div className="page loading pixel">Shuffling…</div>}>
          {route === 'play' && <GamePage />}
          {route === 'holdem' && <HoldemPage />}
          {route === 'learn' && <LearnPage />}
          {route === 'menu' && <MenuPage />}
        </Suspense>
      </main>
    </div>
  );
}
