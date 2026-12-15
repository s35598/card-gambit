import { useState, type CSSProperties } from 'react';
import { closestCenter, DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { horizontalListSortingStrategy, SortableContext, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { MAX_CONSUMABLES, MAX_WILDS, wildsDisabled } from '../core/game';
import { consumableName, consumableText, playbookType } from '../core/shop';
import type { GameState, WildInstance } from '../core/types';
import { WILDS, wildSellValue } from '../core/wildcards';
import { RichText } from '../ui/RichText';
import { WildCardView } from '../ui/WildCardView';
import type { ScoringAnim } from './GamePage';

interface SortableWildProps {
  inst: WildInstance;
  disabled: boolean;
  bump: number;
  selected: boolean;
  popup: ScoringAnim['popup'];
  onClick: () => void;
}

function SortableWild({ inst, disabled, bump, selected, popup, onClick }: SortableWildProps) {
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({ id: inst.uid });
  const style: CSSProperties = { transform: CSS.Translate.toString(transform), transition, zIndex: isDragging ? 20 : undefined };
  return (
    <div ref={setNodeRef} style={style} className="tray-slot" data-wild-uid={inst.uid} {...listeners}>
      {popup && (
        <span key={popup.key} className={`popup popup-${popup.kind}`}>
          {popup.label}
        </span>
      )}
      <WildCardView def={WILDS[inst.id]} inst={inst} disabled={disabled} bump={bump} selected={selected} onClick={onClick} />
    </div>
  );
}

interface WildTrayProps {
  state: GameState;
  bumps: Record<string, number>;
  popup: ScoringAnim['popup'];
  canSell: boolean;
  busy: boolean;
  onSellWild: (uid: string) => void;
  onMoveWild: (from: number, to: number) => void;
  onUseConsumable: (index: number) => void;
  onSellConsumable: (index: number) => void;
}

export function WildTray({ state, bumps, popup, busy, onSellWild, onMoveWild, onUseConsumable, onSellConsumable }: WildTrayProps) {
  const [inspect, setInspect] = useState<string | null>(null);
  const [inspectConsumable, setInspectConsumable] = useState<number | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  const disabled = wildsDisabled(state);
  const inspected = state.wilds.find((w) => w.uid === inspect);
  const over = state.phase === 'game_over' || state.phase === 'victory';

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = state.wilds.findIndex((w) => w.uid === e.active.id);
    const to = state.wilds.findIndex((w) => w.uid === e.over!.id);
    onMoveWild(from, to);
  };

  return (
    <div className="tray">
      <div className="tray-wilds">
        <div className="tray-label">
          <span>Wild Cards</span>
          <span className="pixel">
            {state.wilds.length}/{MAX_WILDS}
          </span>
        </div>
        <div className="tray-row">
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={state.wilds.map((w) => w.uid)} strategy={horizontalListSortingStrategy}>
              {state.wilds.map((w) => (
                <SortableWild
                  key={w.uid}
                  inst={w}
                  disabled={disabled}
                  bump={bumps[w.uid] ?? 0}
                  selected={inspect === w.uid}
                  popup={popup && popup.id === w.uid ? popup : null}
                  onClick={() => setInspect(inspect === w.uid ? null : w.uid)}
                />
              ))}
            </SortableContext>
          </DndContext>
          {Array.from({ length: Math.max(0, MAX_WILDS - state.wilds.length) }, (_, i) => (
            <div key={`empty-${i}`} className="tray-empty" aria-hidden />
          ))}
        </div>
        {inspected && (
          <div className="tray-inspect panel">
            <div className="tray-inspect-text">
              <strong>{WILDS[inspected.id].name}</strong> <RichText text={WILDS[inspected.id].text} />
              {WILDS[inspected.id].status?.(inspected) && (
                <div className="wc-tip-status">{WILDS[inspected.id].status!(inspected)}</div>
              )}
            </div>
            <div className="tray-inspect-actions">
              <button
                type="button"
                className="btn btn-gold btn-sm"
                disabled={busy || over}
                onClick={() => {
                  onSellWild(inspected.uid);
                  setInspect(null);
                }}
              >
                Sell ${wildSellValue(inspected.id)}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setInspect(null)}>
                Close
              </button>
            </div>
          </div>
        )}
        {disabled && <div className="tray-static">The Static: Wild Cards are disabled this round</div>}
      </div>

      <div className="tray-consumables">
        <div className="tray-label">
          <span>Playbooks</span>
          <span className="pixel">
            {state.consumables.length}/{MAX_CONSUMABLES}
          </span>
        </div>
        <div className="tray-row">
          {state.consumables.map((c, i) => (
            <button
              type="button"
              key={`${c}-${i}`}
              className={`playbook ${inspectConsumable === i ? 'selected' : ''}`}
              onClick={() => setInspectConsumable(inspectConsumable === i ? null : i)}
              title={consumableName(c)}
            >
              <span className="playbook-title pixel">{consumableName(c).replace(' Playbook', '')}</span>
              <span className="playbook-sub">Playbook</span>
              <span className="playbook-hand">{playbookType(c) === 'royal_flush' ? '♛' : '✦'}</span>
            </button>
          ))}
          {Array.from({ length: Math.max(0, MAX_CONSUMABLES - state.consumables.length) }, (_, i) => (
            <div key={`ce-${i}`} className="tray-empty small" aria-hidden />
          ))}
        </div>
        {inspectConsumable !== null && state.consumables[inspectConsumable] && (
          <div className="tray-inspect panel">
            <div className="tray-inspect-text">
              <strong>{consumableName(state.consumables[inspectConsumable])}</strong>{' '}
              <RichText text={consumableText(state.consumables[inspectConsumable])} />
            </div>
            <div className="tray-inspect-actions">
              <button
                type="button"
                className="btn btn-teal btn-sm"
                disabled={busy || over}
                onClick={() => {
                  onUseConsumable(inspectConsumable);
                  setInspectConsumable(null);
                }}
              >
                Use
              </button>
              <button
                type="button"
                className="btn btn-gold btn-sm"
                disabled={busy || over}
                onClick={() => {
                  onSellConsumable(inspectConsumable);
                  setInspectConsumable(null);
                }}
              >
                Sell $1
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
