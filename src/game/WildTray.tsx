import { useState, type CSSProperties, type ReactNode } from 'react';
import { closestCenter, DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { horizontalListSortingStrategy, SortableContext, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { isWildDisabled, MAX_CONSUMABLES, MAX_WILDS, tarotBlockReason } from '../core/game';
import { consumableName, consumableText } from '../core/shop';
import { tarotOf, tarotSelectHint } from '../core/tarot';
import type { ConsumableId, GameState, WildInstance } from '../core/types';
import { instSellValue, wildSlotsUsed } from '../core/editions';
import { WILDS } from '../core/wildcards';
import { ConsumableCard } from '../ui/GoodsCards';
import { RichText } from '../ui/RichText';
import { WildCardView } from '../ui/WildCardView';
import type { ScoringAnim } from './GamePage';
import { getLang, t } from '../i18n/lang';
import { BOSSES, bossRule } from '../core/blinds';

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

/** A sold or destroyed card kept in its slot, fading out, while its burn effect plays over it. */
export type TrayGhost = { key: string; index: number } & (
  | { kind: 'wild'; inst: WildInstance }
  | { kind: 'playbook'; id: ConsumableId }
);

function ConsumableFace({ id, handLevels }: { id: ConsumableId; handLevels: Record<string, number> }) {
  return <ConsumableCard id={id} handLevels={handLevels} compact tip />;
}

/** Splices each ghost back in at the index its card had. */
function withGhosts(items: ReactNode[], ghosts: TrayGhost[], render: (g: TrayGhost) => ReactNode): ReactNode[] {
  const out = [...items];
  [...ghosts].sort((a, b) => a.index - b.index).forEach((g) => out.splice(Math.min(g.index, out.length), 0, render(g)));
  return out;
}

interface WildTrayProps {
  state: GameState;
  bumps: Record<string, number>;
  popup: ScoringAnim['popup'];
  ghosts: TrayGhost[];
  canSell: boolean;
  busy: boolean;
  /** Hand cards currently selected (Tarot targets). */
  selected: string[];
  onSellWild: (uid: string) => void;
  onMoveWild: (from: number, to: number) => void;
  onUseConsumable: (index: number) => void;
  onSellConsumable: (index: number) => void;
}

export function WildTray({
  state,
  bumps,
  popup,
  ghosts,
  busy,
  selected,
  onSellWild,
  onMoveWild,
  onUseConsumable,
  onSellConsumable,
}: WildTrayProps) {
  const [inspect, setInspect] = useState<string | null>(null);
  const [inspectConsumable, setInspectConsumable] = useState<number | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  const disabledUid = state.round?.disabledWildUid ?? null;
  const disableBanner =
    !!disabledUid &&
    (bossRule(state.round?.blind.boss) === 'the_static' || state.round?.blind.boss === 'mega_depo');
  const disableLabel =
    state.round?.blind.boss === 'mega_depo' ? 'Mega Depo' : BOSSES.the_static.name;
  const inspected = state.wilds.find((w) => w.uid === inspect);
  const over = state.phase === 'game_over' || state.phase === 'victory';
  const wildGhosts = ghosts.filter((g) => g.kind === 'wild');
  const playbookGhosts = ghosts.filter((g) => g.kind === 'playbook');
  const inspectedId = inspectConsumable !== null ? state.consumables[inspectConsumable] : undefined;
  const inspectedTarot = inspectedId ? tarotOf(inspectedId) : null;
  const tarotBlock = inspectedTarot && inspectConsumable !== null ? tarotBlockReason(state, inspectConsumable, selected) : null;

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
          <span>{t('Wild Cards')}</span>
          <span className="pixel">
            {wildSlotsUsed(state.wilds)}/{MAX_WILDS}
          </span>
        </div>
        <div className="tray-row">
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={state.wilds.map((w) => w.uid)} strategy={horizontalListSortingStrategy}>
              {withGhosts(
                state.wilds.map((w) => (
                  <SortableWild
                    key={w.uid}
                    inst={w}
                    disabled={isWildDisabled(state, w.uid)}
                    bump={bumps[w.uid] ?? 0}
                    selected={inspect === w.uid}
                    popup={popup && popup.id === w.uid ? popup : null}
                    onClick={() => setInspect(inspect === w.uid ? null : w.uid)}
                  />
                )),
                wildGhosts,
                (g) =>
                  g.kind === 'wild' && (
                    <div key={`ghost-${g.key}`} className="tray-slot tray-burning" aria-hidden>
                      <WildCardView def={WILDS[g.inst.id]} inst={g.inst} showTip={false} />
                    </div>
                  ),
              )}
            </SortableContext>
          </DndContext>
          {Array.from({ length: Math.max(0, MAX_WILDS - wildSlotsUsed(state.wilds) - wildSlotsUsed(wildGhosts.map((g) => (g.kind === 'wild' ? g.inst : {})))) }, (_, i) => (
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
                {t('Sell ${n}', { n: instSellValue(inspected) })}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setInspect(null)}>
                {t('Close')}
              </button>
            </div>
          </div>
        )}
        {disableBanner && (
          <div className="tray-static">
            {(() => {
              const locked = state.wilds.find((w) => w.uid === disabledUid);
              return locked
                ? t('{boss}: {name} is shelved this hand', { boss: disableLabel, name: WILDS[locked.id].name })
                : t('{boss}: one Wild Card is shelved this hand', { boss: disableLabel });
            })()}
          </div>
        )}
      </div>

      <div className="tray-consumables">
        <div className="tray-label">
          <span>{t('Consumables')}</span>
          <span className="pixel">
            {state.consumables.length}/{MAX_CONSUMABLES}
          </span>
        </div>
        <div className="tray-row">
          {withGhosts(
            state.consumables.map((c, i) => (
              <button
                type="button"
                key={`${c}-${i}`}
                className={`playbook ${inspectConsumable === i ? 'selected' : ''}`}
                data-consumable-index={i}
                onClick={() => setInspectConsumable(inspectConsumable === i ? null : i)}
                title={consumableName(c)}
              >
                <ConsumableFace id={c} handLevels={state.handLevels} />
              </button>
            )),
            playbookGhosts,
            (g) =>
              g.kind === 'playbook' && (
                <div key={`ghost-${g.key}`} className="playbook tray-burning" aria-hidden>
                  <ConsumableFace id={g.id} handLevels={state.handLevels} />
                </div>
              ),
          )}
          {Array.from({ length: Math.max(0, MAX_CONSUMABLES - state.consumables.length - playbookGhosts.length) }, (_, i) => (
            <div key={`ce-${i}`} className="tray-empty small" aria-hidden />
          ))}
        </div>
        {inspectConsumable !== null && state.consumables[inspectConsumable] && (
          <div className="tray-inspect panel">
            <div className="tray-inspect-text">
              <strong>{consumableName(state.consumables[inspectConsumable])}</strong>{' '}
              <RichText text={consumableText(state.consumables[inspectConsumable])} />
              {tarotBlock && <div className="tray-tarot-hint">{tarotBlock}</div>}
              {!tarotBlock && inspectedTarot && inspectedTarot.maxCards > 0 && (
                <div className="tray-tarot-hint ok">
                  {t('{n} selected', { n: selected.length })} · {tarotSelectHint(inspectedTarot).toLocaleLowerCase(getLang())}
                </div>
              )}
            </div>
            <div className="tray-inspect-actions">
              <button
                type="button"
                className="btn btn-teal btn-sm"
                disabled={busy || over || !!tarotBlock}
                onClick={() => {
                  onUseConsumable(inspectConsumable);
                  setInspectConsumable(null);
                }}
              >
                {t('Use')}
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
                {t('Sell ${n}', { n: 1 })}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
