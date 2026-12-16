import { useEffect, useRef, useState } from 'react';
import { sfx } from '../audio/sfx';
import {
  DICE_RETURN,
  diceWinChance,
  maxStake,
  MIN_STAKE,
  outcomeNet,
  SLOT_TRIPLE_RETURN,
  SLOT_TWO_CHERRY_RETURN,
  sideGameBlockReason,
  sidePlaysLeft,
  slotLineName,
  SLOT_SYMBOLS,
  type DiceBet,
  type SideGameId,
  type SideGameOutcome,
  type SlotSymbol,
} from '../core/sideGames';
import type { GameState } from '../core/types';
import { t } from '../i18n/lang';
import { PAL, Sprite, type Grid } from '../ui/pixel';

/** Plays the game and returns the result (state is already committed), or null if refused. */
export type PlaySideGame = (game: SideGameId, stake: number, bet?: DiceBet) => SideGameOutcome | null;

const DICE_MS = 900;
const REEL_STOPS_MS = [800, 1150, 1500];
const IDLE_REELS: SlotSymbol[] = ['cherry', 'seven', 'bell'];

/** Net win that counts as a "big" hit (jackpot fanfare). */
const BIG_WIN = 20;

export function SideGamesModal({ state, onPlay, onClose }: { state: GameState; onPlay: PlaySideGame; onClose: () => void }) {
  const cap = maxStake(state.ante);
  const last = state.shop?.sideGame ?? null;
  const [game, setGame] = useState<SideGameId>(last?.game ?? 'dice');
  const [stake, setStake] = useState(() => Math.max(MIN_STAKE, Math.min(cap, Math.floor(state.money / 4) || MIN_STAKE)));
  /** The outcome being animated / shown. */
  const [shown, setShown] = useState<SideGameOutcome | null>(last);
  const [rolling, setRolling] = useState(false);
  const [rollId, setRollId] = useState(0);
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  const left = sidePlaysLeft(state);
  const maxBet = Math.max(MIN_STAKE, Math.min(cap, state.money));
  const block = sideGameBlockReason(state, stake);
  const canPlay = !rolling && !block;

  const finish = (o: SideGameOutcome) => {
    setRolling(false);
    const net = outcomeNet(o);
    if (net >= BIG_WIN || (o.reels && o.reels.every((s) => s === 'seven'))) sfx.jackpot();
    else if (net > 0) sfx.sideWin();
    else if (net === 0) sfx.money();
    else sfx.sideLose();
  };

  const play = (bet?: DiceBet) => {
    if (!canPlay) return;
    const outcome = onPlay(game, stake, bet);
    if (!outcome) return;
    setShown(outcome);
    setRollId((n) => n + 1);
    setRolling(true);
    if (game === 'dice') {
      sfx.diceRoll();
      timers.current.push(window.setTimeout(() => finish(outcome), DICE_MS));
    } else {
      sfx.slotSpin();
      timers.current.push(window.setTimeout(() => sfx.slotSpin(), 420));
      REEL_STOPS_MS.forEach((ms, i) => timers.current.push(window.setTimeout(() => sfx.reelStop(i), ms)));
      timers.current.push(window.setTimeout(() => finish(outcome), REEL_STOPS_MS[2] + 120));
    }
  };

  const showFor = shown && shown.game === game ? shown : null;
  const done = !!showFor && !rolling;

  return (
    <div className="modal-backdrop" onClick={rolling ? undefined : onClose}>
      <div className="modal panel side-games" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={t('The Back Room')}>
        <div className="modal-head">
          <h2 className="pixel">{t('The Back Room')}</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} disabled={rolling}>
            {t('Back to the shop')}
          </button>
        </div>
        <p className="side-sub t-muted">
          {left > 0
            ? t('One game per shop. The house always keeps an edge, so bet only what you can lose.')
            : t('You already played here. The tables open again after the next blind.')}
        </p>

        <div className="side-tabs" role="tablist">
          {(['dice', 'slots'] as SideGameId[]).map((g) => (
            <button
              key={g}
              type="button"
              role="tab"
              aria-selected={game === g}
              className={`side-tab pixel ${game === g ? 'on' : ''}`}
              disabled={rolling}
              onClick={() => setGame(g)}
            >
              <span className="side-tab-icon" aria-hidden>
                {g === 'dice' ? <DieFace value={5} /> : <SlotIcon symbol="seven" />}
              </span>
              {g === 'dice' ? t('Lucky Dice') : t('One-Armed Bandit')}
            </button>
          ))}
        </div>

        <div className="side-stake">
          <span className="side-stake-label">{t('Stake')}</span>
          <button type="button" className="btn btn-ghost btn-sm" disabled={rolling || stake <= MIN_STAKE} onClick={() => setStake((s) => Math.max(MIN_STAKE, s - 1))}>
            −
          </button>
          <span className="side-stake-value pixel">${stake}</span>
          <button type="button" className="btn btn-ghost btn-sm" disabled={rolling || stake >= maxBet} onClick={() => setStake((s) => Math.min(maxBet, s + 1))}>
            +
          </button>
          <button type="button" className="btn btn-ghost btn-sm" disabled={rolling || stake === maxBet} onClick={() => setStake(maxBet)}>
            {t('Max')}
          </button>
          <span className="side-stake-cap t-muted">{t('House limit ${n} at Ante {ante}', { n: cap, ante: state.ante })}</span>
        </div>

        {game === 'dice' ? (
          <DiceTable key={rollId} outcome={showFor} rolling={rolling} canPlay={canPlay} stake={stake} onBet={play} />
        ) : (
          <SlotMachine key={rollId} outcome={showFor} rolling={rolling} canPlay={canPlay} stake={stake} onPull={() => play()} />
        )}

        <div className={`side-result pixel ${done ? (outcomeNet(showFor!) > 0 ? 'win' : outcomeNet(showFor!) < 0 ? 'lose' : 'push') : ''}`} aria-live="polite">
          {done ? resultLine(showFor!) : rolling ? t('Rolling…') : block && left > 0 ? block : ' '}
        </div>
      </div>
    </div>
  );
}

function resultLine(o: SideGameOutcome): string {
  const net = outcomeNet(o);
  let what = '';
  if (o.dice) what = t('Rolled {n}', { n: o.dice[0] + o.dice[1] });
  else if (o.reels) what = slotLineName(o.reels) ?? t('No line');
  if (net > 0) return `${what} · ${t('You win ${n}!', { n: net })}`;
  if (net === 0) return `${what} · ${t('Stake back')}`;
  return `${what} · ${t('The house takes ${n}', { n: -net })}`;
}

/* ---------- Dice ---------- */

const BET_LABELS: Record<DiceBet, string> = { under: 'Under 7', seven: 'Exactly 7', over: 'Over 7' };

function DiceTable({
  outcome,
  rolling,
  canPlay,
  stake,
  onBet,
}: {
  outcome: SideGameOutcome | null;
  rolling: boolean;
  canPlay: boolean;
  stake: number;
  onBet: (bet: DiceBet) => void;
}) {
  const faces = useTumble(rolling, outcome?.dice ?? [3, 4]);
  return (
    <div className="side-board dice-board">
      <div className={`dice-felt ${rolling ? 'rolling' : ''}`}>
        {faces.map((v, i) => (
          <div key={i} className="die" style={{ animationDelay: `${i * 70}ms` }}>
            <DieFace value={v} />
          </div>
        ))}
      </div>
      <div className="dice-bets">
        {(['under', 'seven', 'over'] as DiceBet[]).map((bet) => (
          <button
            key={bet}
            type="button"
            className={`btn ${bet === 'seven' ? 'btn-crimson' : 'btn-teal'} dice-bet ${outcome?.bet === bet ? 'picked' : ''}`}
            disabled={!canPlay}
            data-sfx="off"
            onClick={() => onBet(bet)}
          >
            <span className="pixel">{t(BET_LABELS[bet])}</span>
            <span className="dice-bet-odds">
              {t('pays ${n}', { n: stake * DICE_RETURN[bet] })} · {Math.round(diceWinChance(bet) * 100)}%
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Random faces while rolling, the real ones once it lands. */
function useTumble(rolling: boolean, final: readonly number[]): number[] {
  const tick = useTicker(rolling, 80);
  if (!rolling) return [...final];
  return final.map((_, i) => 1 + ((tick * 7 + i * 3 + ((tick * (i + 3)) % 5)) % 6));
}

/** Counts up every `ms` while `active`. Boards are remounted per roll (key), so each roll starts at 0. */
function useTicker(active: boolean, ms: number): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => setTick((n) => n + 1), ms);
    return () => window.clearInterval(timer);
  }, [active, ms]);
  return tick;
}

const PIPS: Record<number, [number, number][]> = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [2, 0], [0, 2], [2, 2]],
  5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
};

export function DieFace({ value }: { value: number }) {
  return (
    <svg viewBox="0 0 18 18" shapeRendering="crispEdges" aria-label={String(value)} role="img">
      <rect x="1" y="0" width="16" height="18" fill={PAL.N} />
      <rect x="0" y="1" width="18" height="16" fill={PAL.N} />
      <rect x="1" y="1" width="16" height="16" fill={PAL.C} />
      <rect x="1" y="1" width="16" height="2" fill={PAL.W} />
      <rect x="1" y="15" width="16" height="2" fill="#d8c79f" />
      {(PIPS[value] ?? PIPS[1]).map(([cx, cy], i) => (
        <rect key={i} x={3 + cx * 5} y={3 + cy * 5} width="2" height="2" fill={value === 1 ? PAL.R : PAL.N} />
      ))}
    </svg>
  );
}

/* ---------- Slots ---------- */

const SYMBOL_GRIDS: Record<SlotSymbol, Grid> = {
  cherry: [
    '........EEEE...',
    '........E..E...',
    '.......E...E...',
    '......E....E...',
    '.....E.....E...',
    '....E......E...',
    '..NNN.....NNN..',
    '.NrrRN...NrrRN.',
    'NrWRRRN.NrWRRRN',
    'NRRRRRN.NRRRRRN',
    'NRRRRRN.NRRRRRN',
    '.NRRRN...NRRRN.',
    '..NNN.....NNN..',
  ],
  bell: [
    '......NN......',
    '.....NggN.....',
    '....NgggGN....',
    '...NggggGGN...',
    '...NgWggGGN...',
    '...NgWggGGN...',
    '..NggggggGGN..',
    '..NggggggGGN..',
    '.NgggggggGGGN.',
    '.NNNNNNNNNNNN.',
    '......NGN.....',
    '.......N......',
  ],
  bar: [
    '.NNNNNNNNNNNN.',
    'NRRRRRRRRRRRRN',
    'NRCCRRRCRRCCRN',
    'NRCRCRCRCRCRCN',
    'NRCCRRCCCRCCRN',
    'NRCRCRCRCRCRCN',
    'NRCCRRCRCRCRCN',
    'NRRRRRRRRRRRRN',
    '.NNNNNNNNNNNN.',
  ],
  seven: [
    'NNNNNNNNNNNNN.',
    'NgggggggggggN.',
    'NRRRRRRRRRRRN.',
    'NNNNNNNNRRRN..',
    '.......NRRN...',
    '......NRRN....',
    '......NRRN....',
    '.....NRRN.....',
    '.....NRRN.....',
    '....NRRN......',
    '....NRRN......',
    '....NNNN......',
  ],
  skull: [
    '....NNNNNN....',
    '...NsssssWN...',
    '..NsssssssWN..',
    '..NssssssssN..',
    '..NsNNssNNsN..',
    '..NsNNssNNsN..',
    '..NssssssssN..',
    '...NsssNsssN..',
    '...NssNNssN...',
    '....NsNsNsN...',
    '....NNNNNN....',
  ],
};

export function SlotIcon({ symbol }: { symbol: SlotSymbol }) {
  const grid = SYMBOL_GRIDS[symbol];
  const w = Math.max(...grid.map((r) => r.length));
  const h = grid.length;
  const size = 16;
  return (
    <svg viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" aria-label={symbol} role="img">
      <Sprite grid={grid} x={Math.floor((size - w) / 2)} y={Math.floor((size - h) / 2)} />
    </svg>
  );
}

function SlotMachine({
  outcome,
  rolling,
  canPlay,
  stake,
  onPull,
}: {
  outcome: SideGameOutcome | null;
  rolling: boolean;
  canPlay: boolean;
  stake: number;
  onPull: () => void;
}) {
  const reels = useReels(rolling, outcome?.reels ?? IDLE_REELS);
  const win = !rolling && outcome && outcome.payout > outcome.stake;
  return (
    <div className="side-board slot-board">
      <div className={`slot-machine ${rolling ? 'spinning' : ''} ${win ? 'won' : ''}`}>
        <div className="slot-marquee pixel">
          <span>★</span> {t('LUCKY 7')} <span>★</span>
        </div>
        <div className="slot-window">
          {reels.map((r, i) => (
            <div key={i} className={`slot-reel ${r.spinning ? 'spin' : 'stopped'}`}>
              <SlotIcon symbol={r.symbol} />
            </div>
          ))}
        </div>
        <button type="button" className="btn btn-gold slot-pull" disabled={!canPlay} data-sfx="off" onClick={onPull}>
          {t('Pull ${n}', { n: stake })}
        </button>
      </div>
      <div className="slot-pays">
        <div className="slot-pays-title pixel">{t('Pays (stake ×)')}</div>
        {(['seven', 'bar', 'bell', 'cherry'] as SlotSymbol[]).map((s) => (
          <div key={s} className="slot-pay-row">
            <span className="slot-pay-icons">
              <SlotIcon symbol={s} />
              <SlotIcon symbol={s} />
              <SlotIcon symbol={s} />
            </span>
            <span className="slot-pay-x">×{SLOT_TRIPLE_RETURN[s]}</span>
          </div>
        ))}
        <div className="slot-pay-row">
          <span className="slot-pay-icons">
            <SlotIcon symbol="cherry" />
            <SlotIcon symbol="cherry" />
            <span className="slot-any">?</span>
          </span>
          <span className="slot-pay-x">×{SLOT_TWO_CHERRY_RETURN}</span>
        </div>
        <div className="slot-pay-row t-muted">
          <span className="slot-pay-icons">
            <SlotIcon symbol="skull" />
          </span>
          <span className="slot-pay-x">{t('nothing')}</span>
        </div>
      </div>
    </div>
  );
}

/** Each reel flickers through symbols until its stop time, then shows the real result. */
function useReels(rolling: boolean, final: readonly SlotSymbol[]): { symbol: SlotSymbol; spinning: boolean }[] {
  const step = 70;
  const tick = useTicker(rolling, step);
  const elapsed = tick * step;
  return final.map((symbol, i) =>
    !rolling || elapsed >= REEL_STOPS_MS[i]
      ? { symbol, spinning: false }
      : { symbol: SLOT_SYMBOLS[(tick + i * 2) % SLOT_SYMBOLS.length], spinning: true },
  );
}
