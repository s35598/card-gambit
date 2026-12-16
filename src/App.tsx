import { Fragment, lazy, Suspense } from 'react';
import { MusicController } from './audio/MusicController';
import { useBackgroundArt } from './art/art';
import { href, useRoute, type Route } from './router';
import { Logo } from './ui/Logo';
import { SoundControl } from './ui/SoundControl';
import { FxLayer } from './fx/FxLayer';
import { CardTipLayer } from './ui/CardTip';
import { MenuPage } from './pages/MenuPage';
import { t } from './i18n/lang';
import { useLang } from './i18n/useLang';
import './i18n/content';
import { LangSwitch } from './ui/LangSwitch';

const GamePage = lazy(() => import('./game/GamePage'));
const CollectionPage = lazy(() => import('./pages/CollectionPage').then((m) => ({ default: m.CollectionPage })));
const HoldemPage = lazy(() => import('./pages/HoldemPage'));
const LearnPage = lazy(() => import('./pages/LearnPage'));
const AchievementsPage = lazy(() => import('./pages/AchievementsPage').then((m) => ({ default: m.AchievementsPage })));

const NAV: { route: Route; label: string; short: string }[] = [
  { route: 'play', label: 'Play', short: 'Play' },
  { route: 'collection', label: 'Collection', short: 'Cards' },
  { route: 'achievements', label: 'Achievements', short: 'Badges' },
  { route: 'holdem', label: 'Equity Lab', short: 'Equity' },
  { route: 'learn', label: 'Probability 101', short: 'Learn' },
];

export default function App() {
  const route = useRoute();
  const lang = useLang();
  useBackgroundArt();

  return (
    <div className={`app crt route-${route} lang-${lang}`}>
      <MusicController route={route} />
      {/* Remount everything below on a language switch so module-level text tables re-render. */}
      <Fragment key={lang}>
      <header className="topbar">
        <a className="topbar-logo" href={href('menu')} aria-label={t('Card Gambit home')}>
          <Logo />
        </a>
        <nav aria-label={t('Main')}>
          {NAV.map((n) => (
            <a key={n.route} className={`navlink ${route === n.route ? 'active' : ''}`} href={href(n.route)}>
              <span className="nav-long">{t(n.label)}</span>
              <span className="nav-short">{t(n.short)}</span>
            </a>
          ))}
        </nav>
        <LangSwitch className="topbar-lang" />
        <SoundControl />
      </header>
      <main className="app-main">
        <Suspense fallback={<div className="page loading pixel">{t('Shuffling…')}</div>}>
          {route === 'play' && <GamePage />}
          {route === 'achievements' && <AchievementsPage />}
          {route === 'collection' && <CollectionPage />}
          {route === 'holdem' && <HoldemPage />}
          {route === 'learn' && <LearnPage />}
          {route === 'menu' && <MenuPage />}
        </Suspense>
      </main>
      <FxLayer />
      <CardTipLayer />
      </Fragment>
    </div>
  );
}
