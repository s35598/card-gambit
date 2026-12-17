import { useEffect, useRef, useState } from 'react';
import { sfx } from '../audio/sfx';
import {
  maxStake,
  MIN_STAKE,
  outcomeNet,
  SLOT_TRIPLE_RETURN,
  SLOT_TWO_CHERRY_RETURN,
  sideGameBlockReason,
  sidePlaysLeft,
  slotLineName,
  SLOT_SYMBOLS,
  type SideGameId,
  type SideGameOutcome,
  type SlotSymbol,
} from '../core/sideGames';
import type { GameState } from '../core/types';
import { t } from '../i18n/lang';
import { Sprite, type Grid } from '../ui/pixel';

/** Plays the game and returns the result (state is already committed), or null if refused. */
export type PlaySideGame = (game: SideGameId, stake: number) => SideGameOutcome | null;

const REEL_STOPS_MS = [800, 1150, 1500];
const IDLE_REELS: SlotSymbol[] = ['cherry', 'seven', 'bell'];

/** Net win that counts as a "big" hit (jackpot fanfare). */
const BIG_WIN = 20;

/**
 * The shop's slot corner: stake, machine, pay table and result in one panel.
 * Wide screens show it beside the shelves; narrow ones open it in a modal.
 */
export function SlotCorner({ state, onPlay, disabled }: { state: GameState; onPlay: PlaySideGame; disabled?: boolean }) {
  const cap = maxStake(state.ante);
  const last = state.shop?.sideGame?.game === 'slots' ? state.shop.sideGame : null;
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
  const canPlay = !rolling && !block && !disabled;

  const finish = (o: SideGameOutcome) => {
    setRolling(false);
    const net = outcomeNet(o);
    if (net >= BIG_WIN || (o.reels && o.reels.every((s) => s === 'seven'))) sfx.jackpot();
    else if (net > 0) sfx.sideWin();
    else if (net === 0) sfx.money();
    else sfx.sideLose();
  };

  const pull = () => {
    if (!canPlay) return;
    const outcome = onPlay('slots', stake);
    if (!outcome) return;
    setShown(outcome);
    setRollId((n) => n + 1);
    setRolling(true);
    sfx.slotSpin();
    timers.current.push(window.setTimeout(() => sfx.slotSpin(), 420));
    REEL_STOPS_MS.forEach((ms, i) => timers.current.push(window.setTimeout(() => sfx.reelStop(i), ms)));
    timers.current.push(window.setTimeout(() => finish(outcome), REEL_STOPS_MS[2] + 120));
  };

  const done = !!shown && !rolling;
  const net = shown ? outcomeNet(shown) : 0;

  return (
    <div className={`slot-corner ${left > 0 ? 'open' : 'closed'}`}>
      <div className="slot-corner-sign pixel" aria-hidden>
        <span className="neon-star">★</span> {t('SLOTS')} <span className="neon-star">★</span>
      </div>
      <p className="side-sub t-muted">
        {left > 0 ? t('One pull per shop. The house keeps an edge.') : t('You already played. The machine opens again after the next blind.')}
      </p>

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

      <SlotMachine key={rollId} outcome={shown} rolling={rolling} canPlay={canPlay} stake={stake} onPull={pull} />

      <div className={`side-result pixel ${done ? (net > 0 ? 'win' : net < 0 ? 'lose' : 'push') : ''}`} aria-live="polite">
        {done ? resultLine(shown!) : rolling ? t('Rolling…') : block && left > 0 ? block : '\u00a0'}
      </div>
    </div>
  );
}

/** Narrow screens: the slot corner in a modal. */
export function SlotModal({ state, onPlay, onClose }: { state: GameState; onPlay: PlaySideGame; onClose: () => void }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal panel side-games" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={t('SLOTS')}>
        <div className="modal-head">
          <span />
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            {t('Back to the shop')}
          </button>
        </div>
        <SlotCorner state={state} onPlay={onPlay} />
      </div>
    </div>
  );
}

function resultLine(o: SideGameOutcome): string {
  const net = outcomeNet(o);
  const what = o.reels ? (slotLineName(o.reels) ?? t('No line')) : '';
  if (net > 0) return `${what} · ${t('You win ${n}!', { n: net })}`;
  if (net === 0) return `${what} · ${t('Stake back')}`;
  return `${what} · ${t('The house takes ${n}', { n: -net })}`;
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
