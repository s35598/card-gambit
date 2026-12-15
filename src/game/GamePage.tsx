import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sfx } from '../audio/sfx';
import { preloadArt, ART_PATHS } from '../art/art';
import { playFx, preloadFx } from '../fx/fx';
import type { Card } from '../core/cards';
import { evaluateHand } from '../core/evaluator';
import {
  buyItem,
  cashOut,
  continueEndless,
  discardBlockReason,
  discardCards,
  GameError,
  handCards,
  isShortHands,
  leaveShop,
  moveWild,
  newGame,
  playBlockReason,
  playHand,
  reorderHand,
  rerollShop,
  sellConsumable,
  sellWild,
  sortHand,
  startRound,
  applyConsumable,
  type PlayReport,
} from '../core/game';
import { HAND_INFO, handBase, type HandType } from '../core/hands';
import { randomSeed } from '../core/rng';
import type { GameState, ScoreEvent, ScoreResult } from '../core/types';
import { WILD_LIST } from '../core/wildcards';
import { BlindSelect, CashoutScreen, EndScreen } from './screens';
import { HandArea } from './HandArea';
import { OddsLab } from './OddsLab';
import { PlayArea } from './PlayArea';
import { clearGame, loadGame, loadSettings, recordRun, saveGame, saveSettings, takePendingSeed, type Settings } from './save';
import { Shop } from './Shop';
import { Sidebar } from './Sidebar';
import { useToasts } from './useToasts';
import { WildTray } from './WildTray';
import { DeckView, RunInfo } from './Modals';
import '../styles/game.css';

export interface ScoringAnim {
  played: Card[];
  result: ScoreResult;
  step: number;
  chips: number;
  mult: number;
  activeId: string | null;
  popup: { id: string; label: string; kind: ScoreEvent['kind']; key: number } | null;
  total: number | null;
  shattered: string[];
}

function initialState(): GameState {
  const pending = takePendingSeed();
  if (pending) {
    const s = newGame(pending);
    saveGame(s);
    return s;
  }
  const saved = loadGame();
  if (saved) return saved;
  const s = newGame(randomSeed());
  saveGame(s);
  return s;
}

/** A single hand scoring at least this share of the blind counts as a big hand. */
const BIG_HAND_SHARE = 0.5;

const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

export default function GamePage() {
  const [state, setState] = useState<GameState>(initialState);
  const [selected, setSelected] = useState<string[]>([]);
  const [anim, setAnim] = useState<ScoringAnim | null>(null);
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [shake, setShake] = useState<'' | 'shake' | 'shake-hard'>('');
  const [modal, setModal] = useState<'deck' | 'info' | null>(null);
  const [wildBump, setWildBump] = useState<Record<string, number>>({});
  const { toasts, push } = useToasts();
  const alive = useRef(true);
  const busy = anim !== null;

  useEffect(() => {
    alive.current = true;
    preloadArt([ART_PATHS.cardBack, ...WILD_LIST.map((w) => ART_PATHS.wildcard(w.art))]);
    preloadFx();
    return () => {
      alive.current = false;
    };
  }, []);

  const commit = useCallback((next: GameState) => {
    setState(next);
    saveGame(next);
  }, []);

  const updateSettings = (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveSettings(next);
  };

  const guard = (fn: () => void) => {
    try {
      fn();
    } catch (e) {
      if (e instanceof GameError) {
        sfx.error();
        push(e.message, 'error');
      } else {
        throw e;
      }
    }
  };

  const hand = useMemo(() => handCards(state), [state]);

  const toggleSelect = (id: string) => {
    if (busy || state.phase !== 'round') return;
    setSelected((sel) => {
      if (sel.includes(id)) {
        sfx.deselect();
        return sel.filter((x) => x !== id);
      }
      if (sel.length >= 5) {
        sfx.error();
        return sel;
      }
      sfx.select();
      return [...sel, id];
    });
  };

  const runScoring = async (report: PlayReport, played: Card[]) => {
    const speed = settings.speed;
    const { result } = report;
    const wait = (ms: number) => sleep(ms / speed);
    let a: ScoringAnim = {
      played,
      result,
      step: -1,
      chips: result.baseChips,
      mult: result.baseMult,
      activeId: null,
      popup: null,
      total: null,
      shattered: [],
    };
    setAnim(a);
    sfx.play();
    await wait(550);
    let chipStep = 0;
    let multStep = 0;
    for (let i = 0; i < result.events.length; i++) {
      if (!alive.current) return;
      const ev = result.events[i];
      const id = ev.source.type === 'card' ? ev.source.id : ev.source.type === 'wild' ? ev.source.uid : 'hand';
      if (ev.source.type === 'wild') {
        const uid = ev.source.uid;
        setWildBump((b) => ({ ...b, [uid]: (b[uid] ?? 0) + 1 }));
        playFx('joker-trigger', document.querySelector(`[data-wild-uid="${uid}"]`), {
          key: `wild-${uid}`,
          scale: 2.4,
          gain: 0.5,
        });
      }
      a = {
        ...a,
        step: i,
        chips: ev.chips,
        mult: ev.mult,
        activeId: id,
        popup: { id, label: ev.label, kind: ev.kind, key: i },
        shattered: ev.kind === 'shatter' ? [...a.shattered, id] : a.shattered,
      };
      setAnim(a);
      if (ev.kind === 'chips') sfx.chips(chipStep++);
      else if (ev.kind === 'mult') sfx.mult(multStep++);
      else if (ev.kind === 'xmult') sfx.xmult();
      else if (ev.kind === 'money') sfx.money();
      else if (ev.kind === 'shatter') sfx.shatter();
      else if (ev.kind === 'retrigger') sfx.click();
      else if (ev.kind === 'debuffed') sfx.error();
      await wait(Math.max(130, 430 - i * 18));
    }
    if (!alive.current) return;
    a = { ...a, activeId: null, popup: null, total: result.total };
    setAnim(a);
    const target = state.round?.blind.target ?? 1;
    const bigWin =
      (report.outcome === 'won' || result.total >= target * BIG_HAND_SHARE) &&
      playFx('big-win', document.querySelector('.play-area'), { scale: 0.85, maxSize: 760 });
    if (!bigWin) sfx.total();
    if (result.total >= target) setShake('shake-hard');
    else if (result.total >= target * 0.35) setShake('shake');
    window.setTimeout(() => setShake(''), 650);
    await wait(1100);
    if (!alive.current) return;
    setAnim(null);
    setState(report.state);
    if (report.spectral) push('The Spectral Dealer gives you that hand back!', 'good');
    if (report.outcome === 'won' && !bigWin) sfx.win();
    else if (report.outcome === 'saved') {
      sfx.levelUp();
      push(report.state.notice ?? 'Saved!', 'good');
    } else if (report.outcome === 'lost') {
      sfx.lose();
      recordRun(report.state, false);
    }
  };

  const play = () => {
    if (busy) return;
    const reason = playBlockReason(state, selected);
    if (reason) {
      sfx.error();
      push(reason, 'error');
      return;
    }
    guard(() => {
      const report = playHand(state, selected);
      const set = new Set(selected);
      const played = hand.filter((c) => set.has(c.id));
      saveGame(report.state);
      setSelected([]);
      void runScoring(report, played);
    });
  };

  const discard = () => {
    if (busy) return;
    const reason = discardBlockReason(state, selected);
    if (reason) {
      sfx.error();
      push(reason, 'error');
      return;
    }
    guard(() => {
      commit(discardCards(state, selected));
      setSelected([]);
      sfx.discard();
    });
  };

  const selectIds = (ids: string[]) => {
    if (busy) return;
    setSelected(ids.slice(0, 5));
    sfx.select();
  };

  const onReorder = (order: string[]) => commit(reorderHand(state, order));
  const onSort = (by: 'rank' | 'suit') => {
    sfx.click();
    commit(sortHand(state, by));
  };

  const start = () =>
    guard(() => {
      const next = startRound(state);
      commit(next);
      setSelected([]);
      next.round!.hand.forEach((_, i) => sfx.deal(i));
    });

  const doCashOut = () =>
    guard(() => {
      const next = cashOut(state);
      commit(next);
      sfx.money();
      if (next.phase === 'victory') {
        sfx.win();
        recordRun(next, true);
      }
    });

  const newRun = (seed?: string) => {
    clearGame();
    const next = newGame(seed ?? randomSeed());
    commit(next);
    setSelected([]);
    setAnim(null);
    sfx.click();
  };

  const onUseConsumable = (index: number) =>
    guard(() => {
      const { state: next, type } = applyConsumable(state, index);
      commit(next);
      sfx.levelUp();
      push(`${HAND_INFO[type].name} leveled up to Lv.${next.handLevels[type]}!`, 'good');
    });

  const shopActions = {
    buy: (index: number, cardIds?: string[]) =>
      guard(() => {
        const next = buyItem(state, index, cardIds);
        commit(next);
        sfx.buy();
      }),
    reroll: () =>
      guard(() => {
        commit(rerollShop(state));
        sfx.deal(0);
        sfx.click();
      }),
    leave: () =>
      guard(() => {
        commit(leaveShop(state));
        sfx.click();
      }),
  };

  const onSellWild = (uid: string) =>
    guard(() => {
      commit(sellWild(state, uid));
      sfx.sell();
    });
  const onSellConsumable = (index: number) =>
    guard(() => {
      commit(sellConsumable(state, index));
      sfx.sell();
    });
  const onMoveWild = (from: number, to: number) => commit(moveWild(state, from, to));

  const preview = useMemo(() => {
    if (anim) {
      return {
        type: anim.result.handType as HandType,
        level: anim.result.handLevel,
        chips: anim.chips,
        mult: anim.mult,
        total: anim.total,
      };
    }
    if (state.phase !== 'round' || selected.length === 0) return null;
    const set = new Set(selected);
    const cards = hand.filter((c) => set.has(c.id));
    const type = evaluateHand(cards, { shortHands: isShortHands(state) }).type;
    const level = state.handLevels[type];
    const base = handBase(type, level);
    return { type, level, chips: base.chips, mult: base.mult, total: null };
  }, [anim, state, selected, hand]);

  const playedIds = useMemo(() => new Set(anim?.played.map((c) => c.id) ?? []), [anim]);
  const visibleHand = anim ? hand.filter((c) => !playedIds.has(c.id)) : hand;
  const isOver = state.phase === 'game_over' || state.phase === 'victory';

  return (
    <div className={`game phase-${state.phase} ${shake}`}>
      <Sidebar
        state={state}
        preview={preview}
        speed={settings.speed}
        onSpeed={(speed) => updateSettings({ speed })}
        onDeck={() => setModal('deck')}
        onInfo={() => setModal('info')}
        onNewRun={() => newRun()}
        busy={busy}
      />
      {state.phase === 'round' && (
        <OddsLab
          state={state}
          selected={selected}
          enabled={settings.oddsLab}
          busy={busy}
          onToggle={() => updateSettings({ oddsLab: !settings.oddsLab })}
          onSelect={selectIds}
        />
      )}

      <section className="table">
        <WildTray
          state={state}
          bumps={wildBump}
          popup={anim?.popup ?? null}
          canSell={state.phase === 'shop'}
          busy={busy}
          onSellWild={onSellWild}
          onMoveWild={onMoveWild}
          onUseConsumable={onUseConsumable}
          onSellConsumable={onSellConsumable}
        />

        {state.phase === 'blind_select' && <BlindSelect state={state} onStart={start} />}
        {state.phase === 'cashout' && <CashoutScreen state={state} onCashOut={doCashOut} />}
        {state.phase === 'shop' && <Shop state={state} actions={shopActions} />}
        {(state.phase === 'round' || (isOver && state.round)) && (
          <>
            <PlayArea state={state} anim={anim} />
            <HandArea
              state={state}
              cards={visibleHand}
              selected={selected}
              busy={busy || isOver}
              popup={anim?.popup ?? null}
              onToggle={toggleSelect}
              onReorder={onReorder}
              onSort={onSort}
              onPlay={play}
              onDiscard={discard}
              onDeck={() => setModal('deck')}
            />
          </>
        )}
      </section>

      {isOver && !anim && (
        <EndScreen
          state={state}
          onNewRun={() => newRun()}
          onReplay={() => newRun(state.seed)}
          onEndless={() => guard(() => commit(continueEndless(state)))}
        />
      )}

      {modal === 'deck' && <DeckView state={state} onClose={() => setModal(null)} />}
      {modal === 'info' && <RunInfo state={state} onClose={() => setModal(null)} />}

      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.tone}`}>
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}
