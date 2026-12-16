import type { CSSProperties } from 'react';
import type { GameState } from '../core/types';
import { HAND_INFO } from '../core/hands';
import { PlayingCard } from '../ui/PlayingCard';
import { fmtInt } from './format';
import type { ScoringAnim } from './GamePage';
import { t } from '../i18n/lang';

interface PlayAreaProps {
  state: GameState;
  anim: ScoringAnim | null;
}

export function PlayArea({ state, anim }: PlayAreaProps) {
  const round = state.round;
  if (!anim) {
    return (
      <div className="play-area idle">
        <div className="play-idle">
          <div className="play-idle-suits" aria-hidden>
            ♠ ♥ ♣ ♦
          </div>
          {round && round.handsPlayed === 0 ? (
            <p>{t('Select up to 5 cards, then play a hand or discard for new ones.')}</p>
          ) : (
            <p>
              {round ? t('{n} to go.', { n: fmtInt(Math.max(0, round.blind.target - round.score)) }) : ''}{' '}
              <span className="t-muted">{t('Hands left: {n}', { n: round?.handsLeft ?? 0 })}</span>
            </p>
          )}
        </div>
      </div>
    );
  }

  const scoring = new Set(anim.result.scoringIds);
  const big = anim.total !== null && round && anim.total >= round.blind.target * 0.35;

  return (
    <div className="play-area">
      <div className="play-type pixel" key={anim.result.handType}>
        {HAND_INFO[anim.result.handType].name}
        <span className="sb-lvl"> {t('Lv.')}{anim.result.handLevel}</span>
      </div>
      <div className="play-cards" style={{ ['--card-w' as string]: 'clamp(54px, 9vw, 100px)' } as CSSProperties}>
        {anim.played.map((card, i) => {
          const isActive = anim.activeId === card.id;
          const popup = anim.popup && anim.popup.id === card.id ? anim.popup : null;
          const shattered = anim.shattered.includes(card.id);
          return (
            <div
              key={card.id}
              className={`play-slot ${scoring.has(card.id) ? 'scoring' : 'kicker'} ${isActive ? 'trigger' : ''} ${shattered ? 'shattered' : ''}`}
              style={{ ['--i' as string]: i } as CSSProperties}
            >
              <div className="play-shake">
                <PlayingCard
                  card={card}
                  tilt={false}
                  info
                  frozen={anim.result.frozenId === card.id}
                  debuffed={anim.result.debuffedIds.includes(card.id) && anim.result.frozenId !== card.id}
                />
              </div>
              {popup && (
                <span key={popup.key} className={`popup popup-${popup.kind}`}>
                  {popup.label}
                </span>
              )}
            </div>
          );
        })}
      </div>
      {anim.popup && anim.popup.id === 'hand' && (
        <div key={anim.popup.key} className={`popup popup-center popup-${anim.popup.kind}`}>
          {anim.popup.label}
        </div>
      )}
      {anim.total !== null && (
        <div className={`play-total pixel ${big ? 'big' : ''}`} key="total">
          +{fmtInt(anim.total)}
        </div>
      )}
    </div>
  );
}
