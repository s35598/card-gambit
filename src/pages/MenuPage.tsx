import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { sfx } from '../audio/sfx';
import { FINAL_ANTE } from '../core/blinds';
import { dailySeed, utcDayKey } from '../core/daily';
import { START_DECK_LIST, type StartDeckId } from '../core/decks';
import { DIFFICULTIES, DIFFICULTY_LIST, difficultyName, isDifficultyId, type DifficultyId } from '../core/difficulty';
import { BASE_DISCARDS, START_MONEY } from '../core/game';
import { normalizeSeed, randomSeed } from '../core/rng';
import { WILDS, WILD_LIST } from '../core/wildcards';
import { clearGame, loadGame, loadRecords, setPendingSeed } from '../game/save';
import { fmtInt } from '../game/format';
import { resetTutorial } from '../game/tutorial';
import { href, navigate } from '../router';
import { DeckBackArt } from '../ui/DeckArt';
import { Logo } from '../ui/Logo';
import { MenuBackdrop } from '../ui/MenuBackdrop';
import { PlayingCard } from '../ui/PlayingCard';
import { WildCardView } from '../ui/WildCardView';
import { parseCards } from '../core/cards';
import { getLang, t } from '../i18n/lang';
import { LangSwitch } from '../ui/LangSwitch';
import '../styles/menu.css';

const FAN = ['velvet_oracle', 'crescent_trickster', 'ashen_phoenix', 'gilded_hoarder', 'spectral_dealer'] as const;
const DEMO_HAND = parseCards('TH JH QH KH AH');

export function MenuPage() {
  const save = useMemo(() => loadGame(), []);
  const records = useMemo(() => loadRecords(), []);
  const [seed, setSeed] = useState('');
  /** Seed waiting for a starting deck; undefined = picker closed, null = random seed. */
  const [picking, setPicking] = useState<string | null | undefined>(undefined);
  const active = save && save.phase !== 'game_over' && save.phase !== 'victory';
  const today = dailySeed();

  const launch = (s: string, deck: StartDeckId, difficulty: DifficultyId) => {
    sfx.play();
    clearGame();
    setPendingSeed(s, deck, difficulty);
    navigate('play');
  };

  const startNew = (s?: string) => {
    sfx.click();
    setPicking(s ? normalizeSeed(s) : null);
  };

  /** Daily challenge: same seed, Standard Deck and Normal difficulty for everyone. */
  const startDaily = () => launch(today, 'standard', 'normal');

  return (
    <div className="page menu">
      <MenuBackdrop />
      <section className="menu-hero">
        <Logo className="menu-logo" />
        <p className="menu-tagline">
          {t('A neon roguelike poker deckbuilder. Build wild combos, chase impossible scores, and learn the odds behind every draw.')}
        </p>
        <LangSwitch className="menu-lang" />
        <div className="menu-actions">
          {active && (
            <a
              className="btn btn-gold btn-lg"
              href={href('play')}
              onPointerEnter={() => sfx.hover()}
              onClick={() => sfx.click()}
            >
              {t('Continue · Ante {n}', { n: save.ante })}
            </a>
          )}
          <button
            type="button"
            className={`btn ${active ? 'btn-crimson' : 'btn-crimson'} btn-lg`}
            onPointerEnter={() => sfx.hover()}
            onClick={() => startNew()}
          >
            {active ? t('New run') : t('Play')}
          </button>
          <button
            type="button"
            className="btn btn-teal btn-lg menu-daily"
            onPointerEnter={() => sfx.hover()}
            onClick={startDaily}
            title={t('Seed {seed}: the same run for everyone until midnight UTC', { seed: today })}
          >
            {t('Daily challenge')}
            <span className="menu-daily-date">{utcDayKey()} UTC</span>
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
            {t('Seeded run')}
          </label>
          <input
            id="seed-input"
            className="input"
            placeholder={t('e.g. NEON-7Q2K')}
            value={seed}
            onChange={(e) => setSeed(e.target.value.toUpperCase())}
            maxLength={24}
            autoComplete="off"
            spellCheck={false}
          />
          <button type="submit" className="btn btn-teal" disabled={!seed.trim()}>
            {t('Start')}
          </button>
        </form>
        {records.runs > 0 && (
          <div className="menu-records t-muted">
            {t('Runs {runs} · Wins {wins} · Best ante {ante} · Best hand {hand}', { runs: records.runs, wins: records.wins, ante: records.bestAnte, hand: fmtInt(records.bestHand) })}
          </div>
        )}
      </section>

      {picking !== undefined && (
        <DeckPicker
          seed={picking}
          onPick={(deck, difficulty) => {
            rememberDifficulty(difficulty);
            launch(picking ?? randomSeed(), deck, difficulty);
          }}
          onClose={() => setPicking(undefined)}
        />
      )}

      <section className="menu-fan" aria-hidden>
        {FAN.map((id, i) => (
          <div key={id} className="fan-card" style={{ '--i': i - 2 } as CSSProperties}>
            <WildCardView def={WILDS[id]} showTip={false} />
          </div>
        ))}
      </section>

      <section className="menu-grid">
        <div className="panel how">
          <h2>{t('How to play')}</h2>
          {getLang() === 'tr' ? (
            <ol>
              <li>
                Her <b>kör</b> bir puan hedefi koyar. Hedefe ulaşmak için birkaç <span className="t-chips">elin</span> ve{' '}
                <span className="t-mult">atma hakkın</span> var.
              </li>
              <li>
                8 kartından en fazla 5 tanesini seçip bir poker eli oyna. Puan ={' '}
                <span className="chip-tag">Fiş</span> × <span className="mult-tag">Çarpan</span>.
              </li>
              <li>
                Küçük ve Büyük körleri geç, sonra kuralları büken <b>Boss</b>&apos;u yen. Kazanmak için {FINAL_ANTE} ante dayan.
              </li>
              <li>
                Mağazada <span className="t-money">$</span> harca: <b>Jokerler</b>, paketler, elleri geliştiren Taktik Kitapları ve deste
                hizmetleri. Biriktirdiğin para faiz getirir!
              </li>
              <li>
                Bir el sırasında <span className="t-chips">Olasılık Lab</span>&apos;ını açıp kesin çekme olasılıklarını ve en iyi beklenen
                puanı veren atmayı gör.
              </li>
            </ol>
          ) : (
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
          )}
          <div className="how-demo" style={{ '--card-w': '54px' } as CSSProperties}>
            {DEMO_HAND.map((c) => (
              <PlayingCard key={c.id} card={c} />
            ))}
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm how-tutorial"
            onClick={() => {
              sfx.click();
              resetTutorial();
              navigate('play');
            }}
          >
            {t('Replay the tutorial')}
          </button>
        </div>

        <div className="menu-side">
          <a className="panel menu-link" href={href('collection')}>
            <span className="menu-link-icon">▦</span>
            <span>
              <h3>{t('Collection')}</h3>
              <span className="t-muted">
                {t('Every Wild Card and boss you have met. Unseen ones stay as dark silhouettes until you find them.')}
              </span>
            </span>
          </a>
          <a className="panel menu-link" href={href('achievements')}>
            <span className="menu-link-icon">★</span>
            <span>
              <h3>{t('Achievements & Stats')}</h3>
              <span className="t-muted">
                {t('Lifetime badges, boss trophies, best hands, packs opened, and Wild Cards discovered.')}
              </span>
            </span>
          </a>
          <a className="panel menu-link" href={href('holdem')}>
            <span className="menu-link-icon">♠♥</span>
            <span>
              <h3>{t('Equity Lab')}</h3>
              <span className="t-muted">
                {t("Texas Hold'em equity for 2–6 players by Monte Carlo in a Web Worker, plus outs and pot odds.")}
              </span>
            </span>
          </a>
          <a className="panel menu-link" href={href('learn')}>
            <span className="menu-link-icon">∑</span>
            <span>
              <h3>{t('Probability 101')}</h3>
              <span className="t-muted">{t('Combinations, outs, the rule of 2 and 4, expected value, and why it all works.')}</span>
            </span>
          </a>
          <div className="panel menu-stats">
            <div>
              <span className="pixel t-gold">{WILD_LIST.length}</span>
              <span className="t-muted">{t('Wild Cards')}</span>
            </div>
            <div>
              <span className="pixel t-gold">10</span>
              <span className="t-muted">{t('Boss blinds')}</span>
            </div>
            <div>
              <span className="pixel t-gold">∞</span>
              <span className="t-muted">{t('Endless mode')}</span>
            </div>
          </div>
        </div>
      </section>

      <footer className="menu-footer">
        <span className="menu-footer-by">{t('Made by Eren')}</span>
        <nav className="menu-footer-links" aria-label={t('Creator links')}>
          {CREATOR_LINKS.map((l) => (
            <a
              key={l.label}
              className={`menu-footer-link menu-footer-${l.label.toLowerCase()}`}
              href={l.url}
              target="_blank"
              rel="noopener noreferrer"
              onPointerEnter={() => sfx.hover()}
              onClick={() => sfx.click()}
            >
              <PixelIcon rows={l.icon} />
              <span>{l.label}</span>
            </a>
          ))}
        </nav>
      </footer>
    </div>
  );
}

/** 9x9 pixel glyphs drawn on the game's pixel grid. */
const GITHUB_ICON = [
  '..#...#..',
  '.##...##.',
  '.#######.',
  '#########',
  '##.###.##',
  '#########',
  '.#######.',
  '..#...#..',
  '.##...##.',
];
const LINKEDIN_ICON = [
  '#########',
  '#.##.####',
  '#########',
  '#.##...##',
  '#.##.#.##',
  '#.##.#.##',
  '#.##.#.##',
  '#.##.#.##',
  '#########',
];

const CREATOR_LINKS = [
  { label: 'GitHub', url: 'https://github.com/s35598', icon: GITHUB_ICON },
  { label: 'LinkedIn', url: 'https://www.linkedin.com/in/erenkilic01/', icon: LINKEDIN_ICON },
] as const;

function PixelIcon({ rows }: { rows: readonly string[] }) {
  return (
    <svg
      className="menu-footer-icon"
      viewBox={`0 0 ${rows[0].length} ${rows.length}`}
      shapeRendering="crispEdges"
      aria-hidden
    >
      {rows.flatMap((row, y) =>
        [...row].map((ch, x) => (ch === '#' ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} /> : null)),
      )}
    </svg>
  );
}

function DeckPicker({
  seed,
  onPick,
  onClose,
}: {
  seed: string | null;
  onPick: (deck: StartDeckId, difficulty: DifficultyId) => void;
  onClose: () => void;
}) {
  const [difficulty, setDifficulty] = useState<DifficultyId>(recalledDifficulty);
  const diff = DIFFICULTIES[difficulty];
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal panel deck-picker"
        role="dialog"
        aria-label={t('Choose a starting deck')}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h2>{t('Choose a starting deck')}</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label={t('Close')}>
            ✕
          </button>
        </div>
        {seed && <p className="t-muted deck-picker-seed">{t('Seed {seed}', { seed })}</p>}
        <div className="difficulty-picker" role="radiogroup" aria-label={t('Difficulty')}>
          <span className="difficulty-label">{t('Difficulty')}</span>
          {DIFFICULTY_LIST.map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={difficulty === id}
              className={`btn btn-sm difficulty-option difficulty-${id} ${difficulty === id ? 'is-active' : 'btn-ghost'}`}
              onClick={() => {
                sfx.click();
                setDifficulty(id);
              }}
            >
              {difficultyName(id)}
            </button>
          ))}
          <span className="difficulty-note t-muted">{difficultyNote(difficulty)}</span>
        </div>
        <div className="deck-picker-grid">
          {START_DECK_LIST.map((d) => {
            const cards = d.cards().length;
            const discards = BASE_DISCARDS + d.discardBonus;
            const money = START_MONEY + d.moneyBonus + diff.moneyBonus;
            return (
              <button
                key={d.id}
                type="button"
                className={`deck-option deck-${d.id}`}
                onPointerEnter={() => sfx.hover()}
                onClick={() => onPick(d.id, difficulty)}
                aria-label={`${d.name}: ${d.text}`}
              >
                <span className="deck-stack" aria-hidden>
                  <span className="deck-stack-card deck-stack-3" />
                  <span className="deck-stack-card deck-stack-2" />
                  <span className="deck-stack-top">
                    <DeckBackArt id={d.id} className="deck-back" />
                    <span className="deck-shine" />
                  </span>
                </span>
                <span className="deck-option-info">
                  <span className="deck-option-name">{d.name.replace(/ (Deck|Deste)$/, '')}</span>
                  <span className="deck-option-sub">{t('Deck')}</span>
                  <span className="deck-option-text">{d.text}</span>
                  <span className="deck-stats" aria-hidden>
                    <span className={`deck-stat ${cards !== 52 ? 'deck-stat-hot' : ''}`}>{t('{n} cards', { n: cards })}</span>
                    <span className={`deck-stat ${d.discardBonus ? 'deck-stat-hot' : ''}`}>{t('{n} discards', { n: discards })}</span>
                    <span className={`deck-stat ${money !== START_MONEY ? 'deck-stat-hot' : ''}`}>${money}</span>
                    {d.rareFirstShop && <span className="deck-stat deck-stat-hot">{t('Rare Wild')}</span>}
                  </span>
                </span>
                <span className="deck-option-go" aria-hidden>
                  {t('Play')} ▶
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const DIFFICULTY_KEY = 'card-gambit:difficulty:v1';

function recalledDifficulty(): DifficultyId {
  try {
    const v = localStorage.getItem(DIFFICULTY_KEY);
    return isDifficultyId(v) ? v : 'normal';
  } catch {
    return 'normal';
  }
}

function rememberDifficulty(id: DifficultyId): void {
  try {
    localStorage.setItem(DIFFICULTY_KEY, id);
  } catch {
    // ignore
  }
}

function difficultyNote(id: DifficultyId): string {
  if (id === 'easy') return t('Score targets −25%, +$3 to start');
  if (id === 'hard') return t('Score targets +30%');
  return t('The standard game');
}
