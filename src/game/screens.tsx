import { useEffect, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { sfx } from '../audio/sfx';
import { blindDisplayName, BOSSES, bossAssetKey, bossRuleText, FINAL_ANTE, isFinalAnte } from '../core/blinds';
import { t } from '../i18n/lang';
import { startDeckOf } from '../core/decks';
import { upcomingBlinds } from '../core/game';
import { blindTag, TAGS } from '../core/tags';
import { HAND_INFO, type HandType } from '../core/hands';
import type { GameState } from '../core/types';
import { WILDS } from '../core/wildcards';
import { playFx, stopFx } from '../fx/fx';
import { FacePortrait } from '../ui/FacePortrait';
import { RichText } from '../ui/RichText';
import { TagBadge } from '../ui/TagBadge';
import { WildCardView } from '../ui/WildCardView';
import { fmtInt } from './format';
import { pickBossLine } from './bossDialogue';
import { dialogueMemory } from './dialogueMemory';

export function BlindSelect({ state, onStart, onSkip }: { state: GameState; onStart: () => void; onSkip: () => void }) {
  const blinds = upcomingBlinds(state);
  const pending = state.tags ?? [];
  return (
    <div className="screen blind-select">
      <h2 className="screen-title">
        Ante {state.ante}
        <span className="t-muted"> / {FINAL_ANTE}</span>
      </h2>
      {pending.length > 0 && (
        <div className="pending-tags" aria-label={t('Tags waiting')}>
          <span className="t-muted">{t('Tags waiting:')}</span>
          {pending.map((id, i) => (
            <TagBadge key={`${id}-${i}`} id={id} size={33} />
          ))}
        </div>
      )}
      <div className="blind-row">
        {blinds.map((b, i) => {
          const boss = b.boss ? BOSSES[b.boss] : null;
          const status = i < state.blindIndex ? 'done' : i === state.blindIndex ? 'current' : 'later';
          const portraitMood = status === 'done' ? 'defeated' : 'menacing';
          const skippable = !boss && status !== 'done' && !(status === 'current' && state.retryBlind);
          const tag = skippable ? TAGS[blindTag(state.seed, state.ante, i)] : null;
          return (
            <div
              key={b.kind}
              className={`blind-card panel ${status} ${boss ? 'boss' : ''}`}
              style={boss ? ({ '--boss': boss.color } as CSSProperties) : undefined}
            >
              {boss?.hasPortrait ? (
                <FacePortrait
                  kind="boss"
                  mood={portraitMood}
                  assetKey={bossAssetKey(boss.id)}
                  className="blind-face"
                />
              ) : (
                <div className="blind-chip" aria-hidden>
                  <span>{boss ? boss.glyph : b.kind === 'small' ? 'S' : 'B'}</span>
                </div>
              )}
              {boss && isFinalAnte(b.ante) && !state.endless && <div className="blind-final-badge pixel">{t('Final showdown')}</div>}
              <div className="blind-name pixel">{blindDisplayName(b)}</div>
              {boss ? <div className="blind-rule">{bossRuleText(b)}</div> : <div className="blind-rule t-muted">{t('No special rule')}</div>}
              <div className="blind-target">
                <span className="t-muted">{t('Score at least')}</span>
                <span className="pixel">{fmtInt(b.target)}</span>
              </div>
              <div className="blind-reward t-money">{t('Reward: ${n}', { n: b.reward })}</div>
              {tag && (
                <div className="blind-skip-tag" style={{ '--tag': tag.color } as CSSProperties}>
                  <TagBadge id={tag.id} size={36} />
                  <div className="blind-skip-text">
                    <span className="blind-skip-name pixel">{tag.name}</span>
                    <RichText text={tag.text} />
                  </div>
                </div>
              )}
              {status === 'current' && (
                <div className="blind-actions">
                  <button type="button" className="btn btn-crimson btn-lg" onClick={onStart} autoFocus>
                    {t('Play')}
                  </button>
                  {tag && (
                    <button
                      type="button"
                      className="btn btn-ghost blind-skip-btn"
                      onClick={onSkip}
                      title={t('No reward, no cash-out, no shop. Take the tag instead.')}
                    >
                      {t('Skip')}
                    </button>
                  )}
                </div>
              )}
              {status === 'done' && (
                <div className="blind-status pixel">{state.skippedBlinds?.includes(i) ? t('Skipped') : t('Defeated')}</div>
              )}
              {status === 'later' && <div className="blind-status t-muted pixel">{t('Up next')}</div>}
            </div>
          );
        })}
      </div>
      <p className="screen-hint t-muted">
        {t(
          'Beat every blind to clear the ante. Skipping a Small or Big Blind gives up its reward and the shop after it, but earns its tag. Clear the boss of Ante {n} to win the run.',
          { n: FINAL_ANTE },
        )}
      </p>
    </div>
  );
}

export function CashoutScreen({ state, onCashOut }: { state: GameState; onCashOut: () => void }) {
  const lines = state.cashout ?? [];
  const total = lines.reduce((a, l) => a + l.amount, 0);
  return (
    <div className="screen cashout">
      <div className="panel cashout-panel">
        <h2>{state.notice ? t('Saved by the Phoenix!') : t('Blind cleared!')}</h2>
        {state.notice && <p className="t-muted">{state.notice}</p>}
        {state.sealNote && <p className="cashout-seal">{state.sealNote}</p>}
        <div className="cashout-lines">
          {lines.map((l, i) => (
            <div key={l.label} className="cashout-line" style={{ animationDelay: `${0.15 + i * 0.25}s` }}>
              <span>{l.label}</span>
              <span className="t-money pixel">+${l.amount}</span>
            </div>
          ))}
        </div>
        <button
          type="button"
          className="btn btn-gold btn-lg cashout-btn"
          onClick={onCashOut}
          style={{ animationDelay: `${0.2 + lines.length * 0.25}s` }}
          autoFocus
        >
          {t('Cash out ${n}', { n: total })}
        </button>
      </div>
    </div>
  );
}

interface EndScreenProps {
  state: GameState;
  onNewRun: () => void;
  onReplay: () => void;
  onEndless: () => void;
}

export function EndScreen({ state, onNewRun, onReplay, onEndless }: EndScreenProps) {
  const won = state.phase === 'victory';
  const lostTo = !won ? state.round?.blind.boss : null;
  // Picked once per end screen, so a re-render doesn't swap the quote.
  const [quoteText] = useState(() => (lostTo ? pickBossLine(lostTo, 'victory', state.seed, state.ante, 0, dialogueMemory) : null));
  const bossQuote = lostTo && quoteText ? { boss: lostTo, text: quoteText } : null;
  const [copied, setCopied] = useState(false);
  const counts = Object.entries(state.stats.typeCounts) as [HandType, number][];
  const favorite = counts.sort((a, b) => b[1] - a[1])[0];
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(state.seed);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard may be blocked; the seed is visible anyway
    }
  };

  useEffect(() => {
    if (won) return;
    if (!playFx('game-over', null, { cssPlaced: true, layer: 'under', hold: true })) sfx.lose();
    return () => stopFx('game-over');
  }, [won]);

  // Portalled so the dim, the effect layer and the dialog stack in the same (root) context.
  return createPortal(
    <>
      <div className="end-dim" aria-hidden />
      <div className="modal-backdrop end-backdrop">
        <div className={`modal panel end-screen ${won ? 'won' : 'lost'}`} role="dialog" aria-labelledby="end-title">
          <h1 id="end-title">{won ? t('The House Falls!') : t('Busted!')}</h1>
          <p className="end-sub">
            {won
              ? t('You beat all {n} antes. Keep going in Endless mode or start fresh.', { n: FINAL_ANTE })
              : state.endCause === 'roulette'
                ? t('Süleyman Çakır’s revolver ended your run in Ante {n}.', { n: state.ante })
                : t('Your run ended on {blind} in Ante {n}.', {
                  blind: state.round ? blindDisplayName(state.round.blind) : t('a blind'),
                  n: state.ante,
                })}
          </p>
          {bossQuote && (
            <div className="end-boss-quote" style={{ '--boss': BOSSES[bossQuote.boss].color } as CSSProperties}>
              <FacePortrait
                kind="boss"
                mood="laughing"
                assetKey={bossAssetKey(bossQuote.boss)}
                className="end-boss-face"
              />
              <p>
                <span className="pixel">{BOSSES[bossQuote.boss].name}</span>
                <q>{bossQuote.text}</q>
              </p>
            </div>
          )}
          <div className="end-stats">
            <div>
              <span className="sb-label">{t('Ante reached')}</span>
              <span className="pixel">{state.ante}</span>
            </div>
            <div>
              <span className="sb-label">{t('Best hand')}</span>
              <span className="pixel t-mult">{fmtInt(state.stats.bestHand)}</span>
              <span className="t-muted">
                {state.stats.bestHandType ? HAND_INFO[state.stats.bestHandType].name : '-'}
              </span>
            </div>
            <div>
              <span className="sb-label">{t('Hands played')}</span>
              <span className="pixel">{state.stats.handsPlayed}</span>
            </div>
            <div>
              <span className="sb-label">{t('Favorite hand')}</span>
              <span className="pixel t-chips">{favorite ? HAND_INFO[favorite[0]].name : '-'}</span>
            </div>
            <div>
              <span className="sb-label">{t('Money earned')}</span>
              <span className="pixel t-money">${state.stats.moneyEarned}</span>
            </div>
            <div>
              <span className="sb-label">{t('Cards discarded')}</span>
              <span className="pixel">{state.stats.cardsDiscarded}</span>
            </div>
          </div>
          {state.wilds.length > 0 && (
            <div className="end-wilds" style={{ ['--wc-w' as string]: '64px' } as CSSProperties}>
              {state.wilds.map((w) => (
                <WildCardView key={w.uid} def={WILDS[w.id]} inst={w} showTip={false} />
              ))}
            </div>
          )}
          <div className="end-seed">
            {t('Seed')} <span className="pixel">{state.seed}</span>
            <span className="t-muted">· {startDeckOf(state).name}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={copy}>
              {copied ? t('Copied!') : t('Copy')}
            </button>
          </div>
          <div className="end-actions">
            {won && (
              <button type="button" className="btn btn-gold btn-lg" onClick={onEndless}>
                {t('Endless mode')}
              </button>
            )}
            <button type="button" className="btn btn-teal btn-lg" onClick={onReplay}>
              {t('Replay seed')}
            </button>
            <button type="button" className="btn btn-crimson btn-lg" onClick={onNewRun} autoFocus>
              {t('New run')}
            </button>
          </div>
        </div>
      </div>
    </>,
    document.body,
  );
}
