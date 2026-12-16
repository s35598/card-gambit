import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { closestCenter, DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { arrayMove, horizontalListSortingStrategy, SortableContext, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Card } from '../core/cards';
import type { GameState } from '../core/types';
import { isDebuffed } from '../core/scoring';
import { hocaRequiredCards, scoreContext } from '../core/game';
import { bossRule } from '../core/blinds';
import { CardBack, PlayingCard } from '../ui/PlayingCard';
import type { ScoringAnim } from './GamePage';
import { t } from '../i18n/lang';

type Popup = ScoringAnim['popup'];

interface SortableCardProps {
  card: Card;
  index: number;
  count: number;
  selected: boolean;
  debuffed: boolean;
  frozen?: boolean;
  faceDown?: boolean;
  disabled: boolean;
  popup: Popup;
  onToggle: (id: string) => void;
}

function SortableCard({
  card,
  index,
  count,
  selected,
  debuffed,
  frozen,
  faceDown,
  disabled,
  popup,
  onToggle,
}: SortableCardProps) {
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({ id: card.id, disabled });
  const mid = (count - 1) / 2;
  const offset = index - mid;
  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    zIndex: isDragging ? 30 : undefined,
    ['--fan-r' as string]: `${offset * 1.6}deg`,
    ['--fan-y' as string]: `${Math.abs(offset) * Math.abs(offset) * 1.2}px`,
    ['--deal-i' as string]: index,
  };
  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`hand-slot ${isDragging ? 'dragging' : ''} ${popup ? 'trigger' : ''}`}
      {...listeners}
    >
      {popup && (
        <span key={popup.key} className={`popup popup-${popup.kind}`}>
          {popup.label}
        </span>
      )}
      <div className="hand-fan">
        <PlayingCard
          card={card}
          selected={selected}
          debuffed={debuffed}
          frozen={frozen}
          faceDown={faceDown}
          onClick={disabled ? undefined : () => onToggle(card.id)}
          info
          className={`deal-in ${selected ? 'hand-lift' : ''}`}
        />
      </div>
    </div>
  );
}

interface HandAreaProps {
  state: GameState;
  cards: Card[];
  selected: string[];
  busy: boolean;
  popup: Popup;
  onToggle: (id: string) => void;
  onReorder: (order: string[]) => void;
  onSort: (by: 'rank' | 'suit') => void;
  onPlay: () => void;
  onDiscard: () => void;
  onDeck: () => void;
}

export function HandArea({ state, cards, selected, busy, popup, onToggle, onReorder, onSort, onPlay, onDiscard, onDeck }: HandAreaProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState({ w: 96, overlap: 0 });
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  const ctx = scoreContext(state);
  const round = state.round;
  const n = Math.max(cards.length, 1);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const W = el.clientWidth - 16;
      const byWidth = window.innerWidth < 700 ? 82 : 108;
      // Short laptop windows: keep hand + action buttons fully on screen.
      const byHeight = Math.floor(window.innerHeight * (window.innerHeight <= 600 ? 0.12 : 0.16));
      const maxW = Math.min(byWidth, Math.max(36, byHeight));
      const w = Math.max(34, Math.min(maxW, W / (n * 0.92)));
      const gap = 6;
      const overlap = n > 1 ? Math.max(-gap, (n * w - W) / (n - 1)) : 0;
      setDims({ w, overlap });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [n]);

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const ids = state.round!.hand;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from < 0 || to < 0) return;
    onReorder(arrayMove(ids, from, to));
  };

  // Matematik Hocası: the Play button waits for exactly 5 cards (or the whole hand).
  const hocaNeed = round && bossRule(round.blind.boss) === 'hoca' ? hocaRequiredCards(round.hand.length) : null;
  const canPlay =
    !busy && selected.length > 0 && (round?.handsLeft ?? 0) > 0 && (hocaNeed === null || selected.length === hocaNeed);
  const canDiscard =
    !busy &&
    selected.length > 0 &&
    ((round?.discardsLeft ?? 0) > 0 || !!round?.freeDiscardAvailable);

  // JoJo preview: leftmost selected card in hand order will be frozen.
  const jojoFrozenId =
    round?.blind.boss === 'jojo' && selected.length > 0
      ? cards.find((c) => selected.includes(c.id))?.id ?? null
      : null;
  const faceDownIds = new Set(round?.faceDownIds ?? []);

  return (
    <div className="hand-area">
      <div
        className="hand-row"
        ref={ref}
        style={{ ['--card-w' as string]: `${dims.w}px`, ['--overlap' as string]: `${dims.overlap}px` }}
      >
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={cards.map((c) => c.id)} strategy={horizontalListSortingStrategy}>
            {cards.map((card, i) => (
              <SortableCard
                key={card.id}
                card={card}
                index={i}
                count={cards.length}
                selected={selected.includes(card.id)}
                debuffed={isDebuffed(card, ctx)}
                frozen={jojoFrozenId === card.id}
                faceDown={faceDownIds.has(card.id)}
                disabled={busy}
                popup={popup && popup.id === card.id ? popup : null}
                onToggle={onToggle}
              />
            ))}
          </SortableContext>
        </DndContext>
      </div>

      <div className="hand-actions">
        <div className="hand-sort">
          <span className="sb-label">{t('Sort')}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onSort('rank')} disabled={busy}>
            {t('Rank')}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onSort('suit')} disabled={busy}>
            {t('Suit')}
          </button>
        </div>
        <button type="button" className="btn btn-crimson btn-lg act-play" onClick={onPlay} disabled={!canPlay}>
          {hocaNeed !== null && selected.length !== hocaNeed ? t('Pick {n}', { n: hocaNeed }) : t('Play hand')}
        </button>
        <button type="button" className="btn btn-teal btn-lg act-discard" onClick={onDiscard} disabled={!canDiscard}>
          {t('Discard')}
        </button>
        <button type="button" className="deck-pile" onClick={onDeck} title={t('View deck')} aria-label={t('View deck')}>
          <div className="deck-pile-cards">
            <CardBack />
          </div>
          <span className="pixel">
            {round?.drawPile.length ?? 0}/{state.deck.length}
          </span>
        </button>
      </div>
      <div className="hand-hint t-muted">{t('Tap cards to select · hover or long-press a card for details · drag to reorder')}</div>
    </div>
  );
}
