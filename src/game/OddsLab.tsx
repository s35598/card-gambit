import { useEffect, useMemo, useRef, useState } from 'react';
import { cardLabel, isRed } from '../core/cards';
import { drawPileCards, handCards, isShortHands, scoreContext } from '../core/game';
import { HAND_INFO, HAND_TYPES, handRankIndex } from '../core/hands';
import type { DiscardAdvice, DrawOdds } from '../core/odds';
import type { GameState } from '../core/types';
import type { OddsRequest } from '../workers/odds.worker';
import { fmtInt, fmtPct } from './format';
import { t } from '../i18n/lang';

interface OddsLabProps {
  state: GameState;
  selected: string[];
  enabled: boolean;
  busy: boolean;
  onToggle: () => void;
  onSelect: (ids: string[]) => void;
}

function useOddsWorker(enabled: boolean) {
  const workerRef = useRef<Worker | null>(null);
  const [draw, setDraw] = useState<{ odds: DrawOdds; ms: number; id: number } | null>(null);
  const [advice, setAdvice] = useState<{ advice: DiscardAdvice; ms: number; id: number } | null>(null);
  const latest = useRef({ draw: 0, suggest: 0 });
  const nextId = useRef(1);

  useEffect(() => {
    if (!enabled) return;
    const worker = new Worker(new URL('../workers/odds.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent) => {
      const { id, kind, result, ms } = e.data;
      if (kind === 'draw' && id === latest.current.draw) setDraw({ odds: result, ms, id });
      if (kind === 'suggest' && id === latest.current.suggest) setAdvice({ advice: result, ms, id });
    };
    workerRef.current = worker;
    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, [enabled]);

  const send = (req: Omit<OddsRequest, 'id'>) => {
    const id = nextId.current++;
    latest.current[req.kind] = id;
    workerRef.current?.postMessage({ ...req, id } as OddsRequest);
    return id;
  };

  return { draw, advice, send, latest };
}

export function OddsLab({ state, selected, enabled, busy, onToggle, onSelect }: OddsLabProps) {
  const { draw, advice, send, latest } = useOddsWorker(enabled);
  const round = state.round!;
  const hand = useMemo(() => handCards(state), [state]);
  const handKey = round.hand.join(',');
  const selKey = [...selected].sort().join(',');
  const pileKey = `${round.drawPile.length}:${round.handSize}:${round.discardsLeft}:${round.score}`;

  useEffect(() => {
    if (!enabled || busy) return;
    const t = window.setTimeout(() => {
      send({
        kind: 'draw',
        input: {
          hand,
          discardIds: selected,
          drawPile: drawPileCards(state),
          handSize: round.handSize,
          shortHands: isShortHands(state),
        },
      });
    }, 120);
    return () => window.clearTimeout(t);
    // Recompute only when the inputs that matter change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, busy, handKey, selKey, pileKey]);

  useEffect(() => {
    if (!enabled || busy) return;
    const t = window.setTimeout(() => {
      send({
        kind: 'suggest',
        input: {
          hand,
          drawPile: drawPileCards(state),
          handSize: round.handSize,
          ctx: scoreContext(state),
          needed: Math.max(0, round.blind.target - round.score),
          maxDiscard: round.discardsLeft > 0 ? 5 : 0,
        },
      });
    }, 200);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, busy, handKey, pileKey]);

  const drawStale = !draw || draw.id !== latest.current.draw;
  const adviceStale = !advice || advice.id !== latest.current.suggest;
  const byId = new Map(hand.map((c) => [c.id, c]));
  const label = (ids: string[]) =>
    ids.map((id) => {
      const c = byId.get(id);
      return c ? (
        <span key={id} className={`mini-card ${isRed(c.suit) ? 'red' : ''} suit-${c.suit}`}>
          {cardLabel(c)}
        </span>
      ) : null;
    });

  return (
    <div className={`odds-lab ${enabled ? 'on' : ''}`}>
      <button type="button" className="odds-toggle" onClick={onToggle} aria-pressed={enabled}>
        <span className="odds-switch" aria-hidden>
          <span />
        </span>
        <span className="pixel">{t('Odds Lab')}</span>
        <span className="t-muted odds-toggle-sub">{enabled ? t('on') : t('probability helper')}</span>
      </button>

      {enabled && (
        <div className="odds-body">
          <div className="odds-section">
            <div className="odds-caption">
              {selected.length === 0 ? (
                <>{t('Select cards to see what discarding them could draw.')}</>
              ) : (
                <>
                  {t('Discard {n}, draw {k} from {total}:', { n: selected.length, k: draw?.odds.draws ?? '…', total: round.drawPile.length })}
                </>
              )}
            </div>
            {draw && (
              <div className={`odds-bars ${drawStale ? 'stale' : ''}`}>
                {HAND_TYPES.slice(1).map((t) => {
                  const i = handRankIndex(t);
                  const p = draw.odds.atLeast[i];
                  const better = i > handRankIndex(draw.odds.currentType);
                  return (
                    <div key={t} className={`odds-bar ${better ? 'better' : 'have'} ${p === 0 ? 'zero' : ''}`}>
                      <span className="odds-name">{HAND_INFO[t].name}+</span>
                      <span className="odds-track">
                        <span className="odds-fill" style={{ width: `${p * 100}%` }} />
                      </span>
                      <span className="odds-pct">{p === 0 ? '0%' : fmtPct(p)}</span>
                    </div>
                  );
                })}
                <div className="odds-meta t-muted">
                  {draw.odds.exact
                    ? t('Exact: all {n} equally likely draws enumerated', { n: fmtInt(draw.odds.outcomes) })
                    : t('Monte Carlo: {n} sampled draws', { n: fmtInt(draw.odds.outcomes) })}{' '}
                  · {draw.ms.toFixed(0)} ms · {t('now: {hand}', { hand: HAND_INFO[draw.odds.currentType].name })}
                </div>
              </div>
            )}
          </div>

          <div className="odds-section">
            <div className="odds-caption">{t('Best discard by expected score')}</div>
            {adviceStale && <div className="odds-thinking t-muted">{t('Simulating…')}</div>}
            {advice && !adviceStale && (
              <div className="odds-advice">
                <div className="advice-row">
                  <span className="t-muted">{t('Play now:')}</span>
                  <span>
                    {HAND_INFO[advice.advice.playNow.type].name} <b className="t-cream">{fmtInt(advice.advice.playNow.score)}</b>
                  </span>
                </div>
                {advice.advice.best && round.discardsLeft > 0 ? (
                  <>
                    <div className="advice-best">
                      <div className="advice-cards">{label(advice.advice.best.discardIds)}</div>
                      <div>
                        EV <b className="t-chips">{fmtInt(advice.advice.best.ev)}</b>
                        <span className="t-muted"> · {t('beats blind {p}', { p: fmtPct(advice.advice.best.pBeat, 0) })}</span>
                      </div>
                    </div>
                    {advice.advice.best.ev <= advice.advice.playNow.score ? (
                      <div className="advice-verdict">{t('Playing now beats any discard on average.')}</div>
                    ) : (
                      <div className="advice-verdict good">
                        {t('Discarding is worth about +{n} on average.', { n: fmtInt(advice.advice.best.ev - advice.advice.playNow.score) })}
                      </div>
                    )}
                    <div className="advice-buttons">
                      <button type="button" className="btn btn-teal btn-sm" onClick={() => onSelect(advice.advice.best!.discardIds)} disabled={busy}>
                        {t('Select discard')}
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => onSelect(advice.advice.playNow.ids)} disabled={busy}>
                        {t('Select best play')}
                      </button>
                    </div>
                    <details className="advice-more">
                      <summary>{t('Other options')}</summary>
                      {advice.advice.options.slice(1).map((o) => (
                        <div key={o.discardIds.join()} className="advice-alt">
                          <span className="advice-cards">{label(o.discardIds)}</span>
                          <span>EV {fmtInt(o.ev)}</span>
                        </div>
                      ))}
                      <div className="odds-meta t-muted">
                        {t('{n} discards × {k} shared random draws', { n: advice.advice.evaluated, k: advice.advice.samples })} · {advice.ms.toFixed(0)} ms
                      </div>
                    </details>
                  </>
                ) : (
                  <div className="advice-buttons">
                    <span className="t-muted">{t('No discards left.')}</span>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => onSelect(advice.advice.playNow.ids)} disabled={busy}>
                      {t('Select best play')}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
