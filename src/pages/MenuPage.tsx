import { useMemo, useState, type CSSProperties } from 'react';
import { sfx } from '../audio/sfx';
import { FINAL_ANTE } from '../core/blinds';
import { normalizeSeed, randomSeed } from '../core/rng';
import { WILDS, WILD_LIST } from '../core/wildcards';
import { clearGame, loadGame, loadRecords, setPendingSeed } from '../game/save';
import { fmtInt } from '../game/format';
import { href, navigate } from '../router';
import { Logo } from '../ui/Logo';
import { MenuBackdrop } from '../ui/MenuBackdrop';
import { PlayingCard } from '../ui/PlayingCard';
import { WildCardView } from '../ui/WildCardView';
import { parseCards } from '../core/cards';
import '../styles/menu.css';

const FAN = ['velvet_oracle', 'crescent_trickster', 'ashen_phoenix', 'gilded_hoarder', 'spectral_dealer'] as const;
const DEMO_HAND = parseCards('TH JH QH KH AH');

export function MenuPage() {
  const save = useMemo(() => loadGame(), []);
  const records = useMemo(() => loadRecords(), []);
  const [seed, setSeed] = useState('');
  const active = save && save.phase !== 'game_over' && save.phase !== 'victory';

  const startNew = (s?: string) => {
    sfx.play();
    clearGame();
    setPendingSeed(s ? normalizeSeed(s) : randomSeed());
    navigate('play');
  };

  return (
    <div className="page menu">
      <MenuBackdrop />
      <section className="menu-hero">
        <Logo className="menu-logo" />
        <p className="menu-tagline">
          A neon roguelike poker deckbuilder. Build wild combos, chase impossible scores, and learn the odds behind every
          draw.
        </p>
        <div className="menu-actions">
          {active && (
            <a
              className="btn btn-gold btn-lg"
              href={href('play')}
              onPointerEnter={() => sfx.hover()}
              onClick={() => sfx.click()}
            >
              Continue · Ante {save.ante}
            </a>
          )}
          <button
            type="button"
            className={`btn ${active ? 'btn-crimson' : 'btn-crimson'} btn-lg`}
            onPointerEnter={() => sfx.hover()}
            onClick={() => startNew()}
          >
            {active ? 'New run' : 'Play'}
          </button>
        </div>
        <form
          className="menu-seed"
          onSubmit={(e) => {
            e.preventDefault();
            if (seed.trim()) startNew(seed);
          }}
        >
          <label htmlFor="seed-input" className="t-muted">
            Seeded run
          </label>
          <input
            id="seed-input"
            className="input"
            placeholder="e.g. NEON-7Q2K"
            value={seed}
            onChange={(e) => setSeed(e.target.value.toUpperCase())}
            maxLength={24}
            autoComplete="off"
            spellCheck={false}
          />
          <button type="submit" className="btn btn-teal" disabled={!seed.trim()}>
            Start
          </button>
        </form>
        {records.runs > 0 && (
          <div className="menu-records t-muted">
            Runs {records.runs} · Wins {records.wins} · Best ante {records.bestAnte} · Best hand {fmtInt(records.bestHand)}
          </div>
        )}
      </section>

      <section className="menu-fan" aria-hidden>
        {FAN.map((id, i) => (
          <div key={id} className="fan-card" style={{ '--i': i - 2 } as CSSProperties}>
            <WildCardView def={WILDS[id]} showTip={false} />
          </div>
        ))}
      </section>

      <section className="menu-grid">
        <div className="panel how">
          <h2>How to play</h2>
          <ol>
            <li>
              Each <b>blind</b> sets a score target. You get a few <span className="t-chips">hands</span> and{' '}
              <span className="t-mult">discards</span> to reach it.
            </li>
            <li>
              Pick up to 5 of your 8 cards and play a poker hand. Score ={' '}
              <span className="chip-tag">Chips</span> × <span className="mult-tag">Mult</span>.
            </li>
            <li>
              Clear the Small and Big blinds, then beat the <b>Boss</b>, which bends the rules. Survive {FINAL_ANTE} antes to win.
            </li>
            <li>
              Spend <span className="t-money">$</span> in the shop on <b>Wild Cards</b>, booster packs, Playbooks that level up hands, and deck
              services. Savings earn interest!
            </li>
            <li>
              Toggle the <span className="t-chips">Odds Lab</span> in a round to see your exact draw odds and the discard with the
              best expected score.
            </li>
          </ol>
          <div className="how-demo" style={{ '--card-w': '54px' } as CSSProperties}>
            {DEMO_HAND.map((c) => (
              <PlayingCard key={c.id} card={c} />
            ))}
          </div>
        </div>

        <div className="menu-side">
          <a className="panel menu-link" href={href('achievements')}>
            <span className="menu-link-icon">★</span>
            <span>
              <h3>Achievements &amp; Stats</h3>
              <span className="t-muted">
                Lifetime badges, boss trophies, best hands, packs opened, and Wild Cards discovered.
              </span>
            </span>
          </a>
          <a className="panel menu-link" href={href('holdem')}>
            <span className="menu-link-icon">♠♥</span>
            <span>
              <h3>Equity Lab</h3>
              <span className="t-muted">
                Texas Hold&apos;em equity for 2–6 players by Monte Carlo in a Web Worker, plus outs and pot odds.
              </span>
            </span>
          </a>
          <a className="panel menu-link" href={href('learn')}>
            <span className="menu-link-icon">∑</span>
            <span>
              <h3>Probability 101</h3>
              <span className="t-muted">Combinations, outs, the rule of 2 and 4, expected value, and why it all works.</span>
            </span>
          </a>
          <div className="panel menu-stats">
            <div>
              <span className="pixel t-gold">{WILD_LIST.length}</span>
              <span className="t-muted">Wild Cards</span>
            </div>
            <div>
              <span className="pixel t-gold">10</span>
              <span className="t-muted">Boss blinds</span>
            </div>
            <div>
              <span className="pixel t-gold">∞</span>
              <span className="t-muted">Endless mode</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
