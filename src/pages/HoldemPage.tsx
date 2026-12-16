import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { cardIndex, parseCards, RANKS, SUITS, SUIT_NAME, indexToCard, rankName } from '../core/cards';
import { pokerCategory, pokerValue } from '../core/evaluator';
import { HAND_INFO, HAND_TYPES } from '../core/hands';
import { callEV, heroOuts, MAX_PLAYERS, requiredEquity, type EquityResult, type OutsResult } from '../core/holdem';
import { MiniCard } from '../ui/MiniCard';
import { PlayingCard } from '../ui/PlayingCard';
import type { EquityRequest, EquityResponse } from '../workers/equity.worker';
import '../styles/lab.css';
import { getLang, numberLocale, t } from '../i18n/lang';

type Slot = number | null;
type Target = { kind: 'player'; player: number; slot: number } | { kind: 'board'; slot: number };

interface Setup {
  players: Slot[][];
  board: Slot[];
}

interface Preset {
  label: string;
  players: string[];
  board?: string;
}

const PRESETS: Preset[] = [
  { label: 'AA vs KK', players: ['AS AH', 'KD KC'] },
  { label: 'Coin flip: AKs vs QQ', players: ['AH KH', 'QS QD'] },
  { label: 'Flush draw vs top pair', players: ['JH TH', 'AS KD'], board: 'KH 7H 2C' },
  { label: 'Straight draw vs aces', players: ['9S 8S', 'AD AC'], board: '7H 6C 2D' },
  { label: 'Two-outer on the turn', players: ['AS AH', 'KD KC'], board: '2C 7H 9D KS' },
  { label: 'Three-way all-in', players: ['AS KD', 'JC JH', '9D 8D'] },
];

const ITERATION_OPTIONS = [100_000, 300_000, 1_000_000];
const ACCENTS = ['var(--gold-bright)', 'var(--teal-bright)', 'var(--crimson-bright)', '#c77dff', '#4fd1ff', 'var(--cream)'];
const STREETS = ['Flop', 'Flop', 'Flop', 'Turn', 'River'];
const RANKS_DESC = [...RANKS].reverse();
const SHORT_RANK = '23456789TJQKA';

const isCard = (c: Slot): c is number => c !== null;
const codes = (s: string) => parseCards(s).map(cardIndex);
const pct = (x: number, digits = 1) => {
  const v = (x * 100).toFixed(digits);
  return getLang() === 'tr' ? `%${v.replace('.', ',')}` : `${v}%`;
};
const fmt = (n: number) => n.toLocaleString(numberLocale());
const cardName = (c: number) => {
  const card = indexToCard(c);
  return t('{rank} of {suit}', { rank: rankName(card.rank), suit: SUIT_NAME[card.suit] });
};

function emptySetup(players: number): Setup {
  return { players: Array.from({ length: players }, () => [null, null]), board: [null, null, null, null, null] };
}

function presetSetup(p: Preset): Setup {
  const board: Slot[] = p.board ? codes(p.board) : [];
  while (board.length < 5) board.push(null);
  return { players: p.players.map(codes), board };
}

function usedCards(setup: Setup): Set<number> {
  return new Set([...setup.players.flat(), ...setup.board].filter(isCard));
}

function slotAt(setup: Setup, t: Target): Slot {
  return t.kind === 'board' ? setup.board[t.slot] : setup.players[t.player][t.slot];
}

function withSlot(setup: Setup, t: Target, card: Slot): Setup {
  if (t.kind === 'board') return { ...setup, board: setup.board.map((c, i) => (i === t.slot ? card : c)) };
  return {
    ...setup,
    players: setup.players.map((hole, p) => (p === t.player ? hole.map((c, s) => (s === t.slot ? card : c)) : hole)),
  };
}

/** The next empty slot in the same group (a player's hole cards or the board), if any. */
function nextEmpty(setup: Setup, t: Target): Target | null {
  const group = t.kind === 'board' ? setup.board : setup.players[t.player];
  for (let k = 1; k < group.length; k++) {
    const i = (t.slot + k) % group.length;
    if (group[i] === null) return t.kind === 'board' ? { kind: 'board', slot: i } : { ...t, slot: i };
  }
  return null;
}

function drawRandom(used: Set<number>, count: number): number[] {
  const pool: number[] = [];
  for (let c = 0; c < 52; c++) if (!used.has(c)) pool.push(c);
  const out: number[] = [];
  for (let i = 0; i < count && pool.length; i++) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return out;
}

function holeLabel(hole: number[]): string {
  const [hi, lo] = [...hole].sort((a, b) => b - a);
  const a = SHORT_RANK[hi >> 2];
  const b = SHORT_RANK[lo >> 2];
  if (a === b) return `${a}${b}`;
  return `${a}${b}${(hi & 3) === (lo & 3) ? 's' : 'o'}`;
}

function madeHand(hole: Slot[], board: number[]): string {
  if (!hole.every(isCard)) return hole.some(isCard) ? t('One card random') : t('Random hand');
  if (board.length < 3) return holeLabel(hole);
  return HAND_INFO[pokerCategory(pokerValue([...hole, ...board]))].name;
}

interface EquityState {
  id: string;
  result: EquityResult | null;
  total: number;
  done: boolean;
  error: string | null;
}

function useEquity(players: Slot[][], board: number[], iterations: number, nonce: number) {
  const workerRef = useRef<Worker | null>(null);
  const [state, setState] = useState<EquityState>({ id: '', result: null, total: 0, done: false, error: null });
  const id = useMemo(() => JSON.stringify({ players, board, iterations, nonce }), [players, board, iterations, nonce]);

  useEffect(() => {
    const worker = new Worker(new URL('../workers/equity.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<EquityResponse>) => {
      const msg = e.data;
      if (msg.type === 'error') setState({ id: msg.id, result: null, total: 0, done: true, error: msg.message });
      else setState({ id: msg.id, result: msg.result, total: msg.total, done: msg.done, error: null });
    };
    workerRef.current = worker;
    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      const request: EquityRequest = {
        type: 'start',
        id,
        players,
        board,
        iterations,
        seed: Math.floor(Math.random() * 2 ** 32),
      };
      workerRef.current?.postMessage(request);
    }, 120);
    return () => clearTimeout(timer);
  }, [id, players, board, iterations]);

  return { ...state, pending: state.id !== id };
}

export default function HoldemPage() {
  const [setup, setSetup] = useState<Setup>(() => presetSetup(PRESETS[0]));
  const [target, setTarget] = useState<Target | null>(null);
  const [iterations, setIterations] = useState(ITERATION_OPTIONS[1]);
  const [nonce, setNonce] = useState(0);
  const [pot, setPot] = useState('100');
  const [call, setCall] = useState('25');

  const board = useMemo(() => setup.board.filter(isCard), [setup.board]);
  const used = useMemo(() => usedCards(setup), [setup]);
  const equity = useEquity(setup.players, board, iterations, nonce);
  const result = equity.result;

  const allKnown = setup.players.every((h) => h.every(isCard));
  const outs = useMemo<OutsResult | null>(
    () => (allKnown && (board.length === 3 || board.length === 4) ? heroOuts(setup.players, board) : null),
    [allKnown, setup.players, board],
  );

  const playerCount = setup.players.length;
  const equities = setup.players.map((_, p) => result?.players[p]?.equity ?? 0);
  const best = Math.max(...equities);
  const showResults = !!result && result.players.length === playerCount;

  const street =
    board.length === 0 ? 'Preflop' : board.length < 3 ? 'Partial flop' : board.length === 3 ? 'Flop' : board.length === 4 ? 'Turn' : 'River';

  const setPlayerCount = (n: number) => {
    setSetup((s) => {
      const players = s.players.slice(0, n);
      while (players.length < n) players.push([null, null]);
      return { ...s, players };
    });
    setTarget(null);
  };

  const pick = (card: number) => {
    if (!target) return;
    const next = withSlot(setup, target, card);
    setSetup(next);
    setTarget(nextEmpty(next, target));
  };

  const randomizePlayer = (p: number) => {
    const others = new Set(used);
    setup.players[p].forEach((c) => isCard(c) && others.delete(c));
    const [a, b] = drawRandom(others, 2);
    setSetup((s) => ({ ...s, players: s.players.map((h, i) => (i === p ? [a, b] : h)) }));
  };

  const dealNextStreet = () => {
    const filled = board.length;
    const count = filled < 3 ? 3 - filled : 1;
    const cards = drawRandom(used, count);
    setSetup((s) => {
      const next = [...s.board];
      for (const c of cards) next[next.indexOf(null)] = c;
      return { ...s, board: next };
    });
  };

  const clearBoard = () => setSetup((s) => ({ ...s, board: [null, null, null, null, null] }));

  const potNum = Math.max(0, Number(pot) || 0);
  const callNum = Math.max(0, Number(call) || 0);
  const heroEquity = showResults ? result.players[0].equity : null;

  const progress = equity.total ? (result?.trials ?? 0) / equity.total : 0;
  const stdErr = showResults && !result.exact && result.trials > 0
    ? Math.max(...result.players.map((p) => Math.sqrt((p.equity * (1 - p.equity)) / result.trials)))
    : 0;

  return (
    <div className="page lab-page eq-page">
      <header className="lab-hero">
        <h1>{t("Hold'em Equity Lab")}</h1>
        <p className="lab-lede">
          {t(
            "Set the hole cards and board, and watch each hand's share of the pot converge live. Leave a slot empty to deal it at random in every trial. Exact enumeration kicks in automatically when the runouts are few enough.",
          )}
        </p>
      </header>

      <section className="panel eq-toolbar" aria-label={t('Setup')}>
        <div className="eq-toolbar-row">
          <div className="eq-field">
            <span className="eq-label">{t('Players')}</span>
            <div className="seg" role="group" aria-label={t('Number of players')}>
              {Array.from({ length: MAX_PLAYERS - 1 }, (_, i) => i + 2).map((n) => (
                <button
                  key={n}
                  className={`seg-btn ${n === playerCount ? 'active' : ''}`}
                  onClick={() => setPlayerCount(n)}
                  aria-pressed={n === playerCount}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div className="eq-field">
            <span className="eq-label">{t('Trials')}</span>
            <div className="seg" role="group" aria-label={t('Monte Carlo trials')}>
              {ITERATION_OPTIONS.map((n) => (
                <button
                  key={n}
                  className={`seg-btn ${n === iterations ? 'active' : ''}`}
                  onClick={() => setIterations(n)}
                  aria-pressed={n === iterations}
                >
                  {n >= 1_000_000 ? `${n / 1_000_000}M` : `${n / 1000}k`}
                </button>
              ))}
            </div>
          </div>
          <div className="eq-toolbar-actions">
            <button className="btn btn-ghost btn-sm" onClick={() => setNonce((n) => n + 1)}>
              {t('Rerun')}
            </button>
            <button className="btn btn-crimson btn-sm" onClick={() => setSetup(emptySetup(playerCount))}>
              {t('Clear all')}
            </button>
          </div>
        </div>
        <div className="eq-presets">
          <span className="eq-label">{t('Presets')}</span>
          {PRESETS.map((p) => (
            <button
              key={p.label}
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setSetup(presetSetup(p));
                setTarget(null);
              }}
            >
              {t(p.label)}
            </button>
          ))}
        </div>
      </section>

      <section className="eq-table" aria-label={t('Board')}>
        <div className="eq-table-head">
          <span className="eq-street pixel">{t(street)}</span>
          <div className="eq-table-actions">
            <button className="btn btn-teal btn-sm" onClick={dealNextStreet} disabled={board.length === 5}>
              {t('Deal {street}', { street: t(board.length < 3 ? 'flop' : board.length === 3 ? 'turn' : 'river') })}
            </button>
            <button className="btn btn-ghost btn-sm" onClick={clearBoard} disabled={board.length === 0}>
              {t('Clear board')}
            </button>
          </div>
        </div>
        <div className="eq-board">
          {setup.board.map((c, i) => (
            <div key={i} className={`eq-board-slot ${i >= 3 ? 'gap-before' : ''}`}>
              <CardSlot
                card={c}
                active={target?.kind === 'board' && target.slot === i}
                onOpen={() => setTarget({ kind: 'board', slot: i })}
                label={`${STREETS[i]} card`}
                placeholder="+"
              />
              <span className="eq-slot-label">{i === 0 || i >= 3 ? t(STREETS[i]) : '\u00a0'}</span>
            </div>
          ))}
        </div>
        <div className="eq-status" aria-live="polite">
          <div className="eq-progress" aria-hidden>
            <div
              className={`eq-progress-fill ${equity.done && !equity.pending ? 'is-done' : ''}`}
              style={{ width: `${(equity.pending ? 0 : progress) * 100}%` }}
            />
          </div>
          <span className="eq-status-text">
            {equity.error
              ? equity.error
              : equity.pending || !showResults
                ? t('Shuffling…')
                : result.exact
                  ? t('Exact: all {n} runouts enumerated', { n: fmt(result.trials) })
                  : t('Monte Carlo: {n} / {total} trials · ±{err} (95%)', {
                      n: fmt(result.trials),
                      total: fmt(equity.total),
                      err: pct(1.96 * stdErr, 2),
                    })}
          </span>
        </div>
      </section>

      <section
        className="eq-players"
        aria-label={t('Players')}
        style={{ '--cols': playerCount <= 4 ? playerCount : 3 } as CSSProperties}
      >
        {setup.players.map((hole, p) => {
          const stats = showResults ? result.players[p] : null;
          const leader = !!stats && stats.equity === best && best > 0;
          return (
            <article
              key={p}
              className={`panel eq-player ${leader ? 'is-leader' : ''} ${equity.pending ? 'is-stale' : ''}`}
              style={{ '--accent': ACCENTS[p] } as CSSProperties}
            >
              <header className="eq-player-head">
                <span className="eq-player-name pixel">{p === 0 ? t('P1 · Hero') : `P${p + 1}`}</span>
                {leader && <span className="eq-leader-tag pixel">{t('Leader')}</span>}
                <span className="eq-player-hand">{madeHand(hole, board)}</span>
              </header>
              <div className="eq-player-body">
                <div className="eq-hole">
                  {hole.map((c, s) => (
                    <CardSlot
                      key={s}
                      card={c}
                      active={target?.kind === 'player' && target.player === p && target.slot === s}
                      onOpen={() => setTarget({ kind: 'player', player: p, slot: s })}
                      label={t('Player {p} card {c}', { p: p + 1, c: s + 1 })}
                      placeholder="?"
                    />
                  ))}
                </div>
                <div className="eq-stats">
                  <div className="eq-equity pixel">{stats ? pct(stats.equity) : '--'}</div>
                  <div className="eq-wt">
                    <span>{t('Win')} {stats ? pct(stats.win) : '--'}</span>
                    <span>{t('Tie')} {stats ? pct(stats.tie) : '--'}</span>
                  </div>
                </div>
              </div>
              <div className="eq-bar" aria-hidden>
                <div className="eq-bar-fill" style={{ width: `${(stats?.equity ?? 0) * 100}%` }} />
              </div>
              <div className="eq-player-actions">
                <button className="btn btn-ghost btn-sm" onClick={() => randomizePlayer(p)}>
                  {t('Random hand')}
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => setSetup((s) => ({ ...s, players: s.players.map((h, i) => (i === p ? [null, null] : h)) }))}
                  disabled={!hole.some(isCard)}
                >
                  {t('Clear')}
                </button>
              </div>
            </article>
          );
        })}
      </section>

      <section className="eq-analysis" aria-label={t('Outs and pot odds')}>
        <h2 className="eq-analysis-title">{t('Outs and pot odds')}</h2>
        <OutsPanel outs={outs} street={street} />
        <div className="panel eq-pot">
          <div className="panel-title">{t('Pot odds')}</div>
          <div className="eq-pot-inputs">
            <label className="eq-input">
              <span className="eq-label">{t('Pot size')}</span>
              <input className="input" type="number" min={0} inputMode="decimal" value={pot} onChange={(e) => setPot(e.target.value)} />
            </label>
            <label className="eq-input">
              <span className="eq-label">{t('To call')}</span>
              <input className="input" type="number" min={0} inputMode="decimal" value={call} onChange={(e) => setCall(e.target.value)} />
            </label>
          </div>
          <PotOdds pot={potNum} call={callNum} equity={heroEquity} multiway={playerCount > 2} />
        </div>
        <div className="panel eq-dist">
          <div className="panel-title">{t('Hero’s final hand')}</div>
          {showResults ? (
            <ul className="eq-dist-list">
              {HAND_TYPES.map((type, i) => {
                const share = result.heroCategories[i];
                if (!share) return null;
                return (
                  <li key={type}>
                    <span className="eq-dist-name">{HAND_INFO[type].name}</span>
                    <span className="eq-dist-bar">
                      <span style={{ width: `${Math.max(1, share * 100)}%` }} />
                    </span>
                    <span className="eq-dist-pct">{pct(share, share < 0.01 ? 2 : 1)}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="t-muted">{t('Waiting for results…')}</p>
          )}
        </div>
      </section>

      {target && (
        <CardPicker
          title={
            target.kind === 'board'
              ? t('{street} card', { street: t(STREETS[target.slot]) })
              : t('Player {p} · card {c}', { p: target.player + 1, c: target.slot + 1 })
          }
          used={used}
          current={slotAt(setup, target)}
          onPick={pick}
          onRandom={() => pick(drawRandom(used, 1)[0])}
          onClear={() => {
            setSetup(withSlot(setup, target, null));
            setTarget(null);
          }}
          onClose={() => setTarget(null)}
        />
      )}
    </div>
  );
}

function CardSlot({
  card,
  active,
  onOpen,
  label,
  placeholder,
}: {
  card: Slot;
  active: boolean;
  onOpen: () => void;
  label: string;
  placeholder: string;
}) {
  if (card === null) {
    return (
      <button className={`eq-slot-empty ${active ? 'is-active' : ''}`} onClick={onOpen} aria-label={t('{label}: empty, pick a card', { label })}>
        <span className="pixel">{placeholder}</span>
      </button>
    );
  }
  return (
    <div className={`eq-slot-card ${active ? 'is-active' : ''}`}>
      <PlayingCard card={indexToCard(card)} tilt={false} onClick={onOpen} title={t('{label}: {card} (click to change)', { label, card: cardName(card) })} />
    </div>
  );
}

function CardPicker({
  title,
  used,
  current,
  onPick,
  onRandom,
  onClear,
  onClose,
}: {
  title: string;
  used: Set<number>;
  current: Slot;
  onPick: (card: number) => void;
  onRandom: () => void;
  onClear: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="panel modal eq-picker" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="eq-picker-head">
          <div className="panel-title">{title}</div>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>
            {t('Done')}
          </button>
        </div>
        <div className="eq-picker-grid">
          {SUITS.map((suit) =>
            RANKS_DESC.map((rank) => {
              const idx = cardIndex({ rank, suit });
              const taken = used.has(idx) && idx !== current;
              return (
                <button
                  key={idx}
                  className={`eq-pick ${idx === current ? 'is-current' : ''}`}
                  disabled={taken}
                  onClick={() => onPick(idx)}
                  aria-label={`${cardName(idx)}${taken ? ` ${t('(in use)')}` : ''}`}
                >
                  <MiniCard card={idx} />
                </button>
              );
            }),
          )}
        </div>
        <div className="eq-picker-actions">
          <button className="btn btn-teal btn-sm" onClick={onRandom}>
            {t('Random card')}
          </button>
          {current !== null && (
            <button className="btn btn-crimson btn-sm" onClick={onClear}>
              {t('Remove card')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function OutsPanel({ outs, street }: { outs: OutsResult | null; street: string }) {
  if (!outs) {
    return (
      <div className="panel eq-outs">
        <div className="panel-title">{t('Hero’s outs')}</div>
        <p className="t-muted">
          {street === 'Flop' || street === 'Turn'
            ? t('Outs are counted card by card, so every hole card has to be known. Fill in the empty slots (or press Random hand).')
            : street === 'River'
              ? t('The river is out, so there is nothing left to draw: the equity above is final.')
              : t('Outs are counted on the flop and the turn. Deal a flop to see which cards would rescue the hero.')}
        </p>
      </div>
    );
  }
  const next = outs.street === 'flop' ? 'turn' : 'river';
  const count = outs.outs.length;
  const rows: { label: string; next: number; river: number | null; note: string }[] = [
    { label: t('Exact, hero’s view'), next: outs.nextCard, river: outs.byRiver, note: t('{n} unseen', { n: outs.unseen }) },
    { label: t('Exact, all hands up'), next: outs.knownNextCard, river: outs.knownByRiver, note: t('{n} live', { n: outs.live }) },
    { label: t('Rule of 2 and 4'), next: outs.rule.nextCard, river: outs.rule.byRiver, note: `${count} × ${pct(0.02, 0)} / ${pct(0.04, 0)}` },
  ];

  return (
    <div className="panel eq-outs">
      <div className="panel-title">{t('Hero’s outs')}</div>
      <p className="eq-outs-headline">
        {getLang() === 'tr' ? (
          <>
            Kahraman {outs.street === 'flop' ? 'flopta' : 'turnde'}{' '}
            <strong className={outs.status === 'behind' ? 't-mult' : outs.status === 'ahead' ? 't-chips' : 't-money'}>
              {outs.status === 'behind' ? 'geride' : outs.status === 'ahead' ? 'önde' : 'berabere'}
            </strong>
            .{' '}
          </>
        ) : (
          <>
        Hero is <strong className={outs.status === 'behind' ? 't-mult' : outs.status === 'ahead' ? 't-chips' : 't-money'}>{outs.status}</strong>{' '}
        on the {outs.street}.{' '}
          </>
        )}
        {outs.status === 'ahead'
          ? t('No outs needed: here are the cards that would flip the lead.')
          : outs.status === 'tied'
            ? count === 1
              ? t('{n} card would put the hero ahead outright.', { n: count })
              : t('{n} cards would put the hero ahead outright.', { n: count })
            : count
              ? count === 1
                ? t('{n} card on the {street} would put the hero level or ahead.', { n: count, street: t(next) })
                : t('{n} cards on the {street} would put the hero level or ahead.', { n: count, street: t(next) })
              : t('No single {street} card saves the hero.', { street: t(next) })}
      </p>
      {outs.status !== 'ahead' && (
        <div className="eq-outs-cards">
          <span className="eq-outs-count pixel">{count}</span>
          <div className="mini-row">
            {outs.outs.map((c) => (
              <MiniCard key={c} card={c} />
            ))}
          </div>
        </div>
      )}
      {outs.dangerCards.length > 0 && (
        <div className="eq-outs-cards is-danger">
          <span className="eq-outs-count pixel">{outs.dangerCards.length}</span>
          <div className="mini-row">
            {outs.dangerCards.map((c) => (
              <MiniCard key={c} card={c} />
            ))}
          </div>
        </div>
      )}
      {outs.status !== 'ahead' && (
        <table className="lab-table eq-outs-table">
          <thead>
            <tr>
              <th />
              <th>{t('Next card')}</th>
              <th>{outs.street === 'flop' ? t('By the river') : '\u00a0'}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}>
                <th scope="row">
                  {r.label}
                  <small>{r.note}</small>
                </th>
                <td>{pct(r.next)}</td>
                <td>{r.river === null ? '' : pct(r.river)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="eq-note">
        {outs.status === 'ahead'
          ? t('The hero dodges them on the next card {p} of the time (with all hands face up).', {
              p: pct(1 - outs.dangerCards.length / outs.live),
            })
          : t(
              'At the table you can’t see your opponents’ cards, so you divide by the {unseen} cards you haven’t seen. With every hand face up only {live} can come. “By the river” means at least one out in the next two cards; the equity above is the full story, including runner-runner hands and outs that get outdrawn.',
              { unseen: outs.unseen, live: outs.live },
            )}
      </p>
    </div>
  );
}

function PotOdds({ pot, call, equity, multiway }: { pot: number; call: number; equity: number | null; multiway: boolean }) {
  const need = requiredEquity(pot, call);
  if (call <= 0) {
    return <p className="t-muted">{t('Enter an amount to call. Checking is free, so any equity is enough.')}</p>;
  }
  const ratio = pot / call;
  const ev = equity === null ? null : callEV(equity, pot, call);
  const verdict = ev === null ? null : Math.abs(ev) < 1e-9 ? 'even' : ev > 0 ? 'good' : 'bad';
  return (
    <div className="eq-pot-result">
      <div className="eq-pot-gauge" aria-hidden>
        <div className="eq-pot-fill" style={{ width: `${(equity ?? 0) * 100}%` }} />
        <div className="eq-pot-mark" style={{ left: `${need * 100}%` }} />
      </div>
      <dl className="eq-pot-stats">
        <div>
          <dt>{t('Required')}</dt>
          <dd className="t-money">{pct(need)}</dd>
        </div>
        <div>
          <dt>{t('Hero equity')}</dt>
          <dd className="t-chips">{equity === null ? '--' : pct(equity)}</dd>
        </div>
        <div>
          <dt>{t('EV of call')}</dt>
          <dd className={ev !== null && ev < 0 ? 't-mult' : 't-chips'}>
            {ev === null ? '--' : `${ev >= 0 ? '+' : '−'}${Math.abs(ev).toFixed(1)}`}
          </dd>
        </div>
      </dl>
      {verdict && (
        <div className={`eq-verdict is-${verdict} pixel`}>
          {verdict === 'good' ? t('Profitable call') : verdict === 'bad' ? t('Unprofitable call') : t('Break-even call')}
        </div>
      )}
      {getLang() === 'tr' ? (
        <p className="eq-note">
          {fmt(pot)} fişlik bir potu kazanmak için {fmt(call)} riske atıyorsun: pot oranı {ratio.toFixed(ratio < 10 ? 1 : 0).replace('.', ',')}{' '}
          / 1. Call, zamanın {fmt(call)} ÷ ({fmt(pot)} + {fmt(call)}) = {pct(need)} kadarında kazanınca başa baş olur.
          {equity !== null && (
            <>
              {' '}
              Kahraman potun {pct(equity)} kadarını kazanıyor{multiway ? ' (bütün masaya karşı)' : ''}, yani her call ortalamada{' '}
              {Math.abs(ev!).toFixed(1).replace('.', ',')} fiş {ev! >= 0 ? 'kazandırır' : 'kaybettirir'} ({pct(equity)} × {fmt(pot)} −{' '}
              {pct(1 - equity)} × {fmt(call)}). Bu, kartların başka bahis olmadan açıldığını varsayar.
            </>
          )}
        </p>
      ) : (
      <p className="eq-note">
        You risk {fmt(call)} to win a pot of {fmt(pot)}: pot odds of {ratio.toFixed(ratio < 10 ? 1 : 0)} to 1. Calling breaks
        even when you win {fmt(call)} ÷ ({fmt(pot)} + {fmt(call)}) = {pct(need)} of the time.
        {equity !== null && (
          <>
            {' '}
            The hero wins {pct(equity)} of the pot{multiway ? ' against the whole field' : ''}, so on average each call{' '}
            {ev! >= 0 ? 'earns' : 'loses'} {Math.abs(ev!).toFixed(1)} chips ({pct(equity)} × {fmt(pot)} − {pct(1 - equity)} ×{' '}
            {fmt(call)}). This assumes the cards are dealt out with no more betting.
          </>
        )}
      </p>
      )}
    </div>
  );
}
