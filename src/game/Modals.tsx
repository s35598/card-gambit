import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { RANKS, rankLabel, SUITS, SUIT_NAME, type Card } from '../core/cards';
import { interestCap } from '../core/game';
import { HAND_INFO, HAND_TYPES, handBase } from '../core/hands';
import type { GameState } from '../core/types';
import { PlayingCard } from '../ui/PlayingCard';
import { SuitIcon } from '../ui/SuitIcon';

const SUIT_ORDER = { S: 0, H: 1, C: 2, D: 3 };

export function sortDeck(cards: Card[]): Card[] {
  return [...cards].sort((a, b) => SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit] || b.rank - a.rank);
}

function Modal({ title, onClose, children, className = '' }: { title: string; onClose: () => void; children: ReactNode; className?: string }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className={`modal panel ${className}`} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function DeckView({ state, onClose }: { state: GameState; onClose: () => void }) {
  const remaining = new Set(state.round?.drawPile ?? state.deck.map((c) => c.id));
  const inRound = !!state.round;
  const pile = state.deck.filter((c) => remaining.has(c.id));
  return (
    <Modal title={inRound ? `Draw pile: ${pile.length} of ${state.deck.length}` : `Your deck: ${state.deck.length} cards`} onClose={onClose} className="deck-modal">
      <p className="t-muted">
        {inRound
          ? 'Bright cards are still in the draw pile, so these are exactly the cards the Odds Lab draws from. Dimmed cards are in your hand or already used.'
          : 'Enhance, shred and copy cards in the shop to shape your odds.'}
      </p>
      <div className="deck-counts">
        {SUITS.map((s) => (
          <span key={s} className={`deck-count suit-${s}`}>
            <SuitIcon suit={s} className="deck-count-icon" title={SUIT_NAME[s]} />
            {pile.filter((c) => c.suit === s).length}
          </span>
        ))}
      </div>
      <div className="rank-counts">
        {[...RANKS].reverse().map((r) => (
          <span key={r}>
            <b>{rankLabel(r)}</b>
            {pile.filter((c) => c.rank === r).length}
          </span>
        ))}
      </div>
      <div className="deck-rows" style={{ '--card-w': '46px' } as CSSProperties}>
        {SUITS.map((s) => (
          <div key={s} className="deck-row">
            {sortDeck(state.deck.filter((c) => c.suit === s)).map((c) => (
              <PlayingCard key={c.id} card={c} tilt={false} info className={remaining.has(c.id) ? '' : 'dim'} />
            ))}
          </div>
        ))}
      </div>
    </Modal>
  );
}

export function RunInfo({ state, onClose }: { state: GameState; onClose: () => void }) {
  return (
    <Modal title="Run info" onClose={onClose} className="info-modal">
      <table className="levels">
        <thead>
          <tr>
            <th>Hand</th>
            <th>Lv</th>
            <th>Chips × Mult</th>
            <th>Played</th>
          </tr>
        </thead>
        <tbody>
          {[...HAND_TYPES].reverse().map((t) => {
            const lvl = state.handLevels[t];
            const base = handBase(t, lvl);
            return (
              <tr key={t} className={lvl > 1 ? 'leveled' : ''}>
                <td>{HAND_INFO[t].name}</td>
                <td className="pixel">{lvl}</td>
                <td>
                  <span className="chip-tag">{base.chips}</span> × <span className="mult-tag">{base.mult}</span>
                </td>
                <td>{state.stats.typeCounts[t] ?? 0}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="info-rules">
        <h3>Rules of the table</h3>
        <ul>
          <li>Score = (hand chips + chips of scoring cards + bonuses) × Mult.</li>
          <li>Only the cards that form the hand score; kickers don’t.</li>
          <li>Wild Cards trigger left to right, so put +Mult before ×Mult. Drag them to reorder.</li>
          <li>
            Interest: $1 per $5 held at the end of a round, up to ${interestCap(state)}.
          </li>
          <li>Unused hands pay $1 each when you clear a blind.</li>
        </ul>
      </div>
    </Modal>
  );
}
