import { useState, type CSSProperties, type ReactNode } from 'react';
import { ENHANCEMENT_INFO, type Card } from '../core/cards';
import { EDITION_INFO, SEAL_INFO } from '../core/editions';
import { handBase } from '../core/hands';
import { wildTrigger } from '../ui/tips';
import { buyBlockReason, nextBlind, packPickBlockReason } from '../core/game';
import { PACKS } from '../core/packs';
import { consumableName, consumableText, isPlaybook, MIN_DECK_SIZE, playbookType, rerollCost, SERVICES } from '../core/shop';
import { TAGS } from '../core/tags';
import { tarotOf } from '../core/tarot';
import type { ConsumableId, GameState, PackFamily, PackId, ServiceId } from '../core/types';
import { WILDS } from '../core/wildcards';
import { ConsumableCard, PackCard, ServiceCard } from '../ui/GoodsCards';
import { TagBadge } from '../ui/TagBadge';
import { PlayingCard } from '../ui/PlayingCard';
import { RichText } from '../ui/RichText';
import { WildCardView } from '../ui/WildCardView';
import { sortDeck } from './Modals';
import { PackOpen } from './PackOpen';
import { fmtInt } from './format';

interface ShopActions {
  buy: (index: number, cardIds?: string[]) => void;
  reroll: () => void;
  leave: () => void;
  pickPack: (optionIndex: number) => void;
  skipPack: () => void;
}

export function Shop({ state, actions }: { state: GameState; actions: ShopActions }) {
  const shop = state.shop!;
  const [picking, setPicking] = useState<number | null>(null);
  const cost = rerollCost(shop, state.wilds);
  const next = nextBlind(state);
  const nextLabel = next.kind === 'small' ? `Ante ${next.ante}` : next.name;
  const packOpen = !!state.packOffer;

  const tryBuy = (index: number) => {
    const item = shop.items[index];
    const block = buyBlockReason(state, index);
    if (item.kind === 'service' && !block) {
      setPicking(index);
      return;
    }
    actions.buy(index);
  };

  return (
    <div className="screen shop">
      <div className="shop-head">
        <h2 className="screen-title">The Shop</h2>
        <div className="shop-head-actions">
          <button type="button" className="btn btn-teal" onClick={actions.reroll} disabled={packOpen || state.money < cost}>
            {cost === 0 ? `Free reroll (${shop.freeRerolls})` : `Reroll $${cost}`}
          </button>
          <button type="button" className="btn btn-crimson" onClick={actions.leave} disabled={packOpen}>
            Next: {nextLabel} →
          </button>
        </div>
      </div>

      <div className="shop-grid">
        {shop.items.map((item, i) => {
          const block = buyBlockReason(state, i);
          const affordable = state.money >= item.price;
          const featured = !!item.featured || shop.anteSpecialIndex === i;
          return (
            <div
              key={`${item.kind}-${item.id}-${i}`}
              className={`shop-item panel shop-${item.kind} ${item.sold ? 'sold' : ''} ${featured ? 'ante-special' : ''}`}
              style={{ '--i': i } as CSSProperties}
            >
              {featured && !item.sold && <div className="ante-special-badge pixel">Ante Special</div>}
              {item.tag && !item.sold && (
                <div className="shop-tag-badge pixel">
                  <TagBadge id={item.tag} size={24} tip={false} /> <span className="shop-tag-name">{TAGS[item.tag].name}</span>
                </div>
              )}
              {item.kind === 'wild' ? (
                <>
                  <WildCardView def={WILDS[item.id]} price={item.price} featured={featured} edition={item.edition} />
                  <ShopInfo
                    name={WILDS[item.id].name}
                    kind={`${item.edition ? `${EDITION_INFO[item.edition].name} · ` : ''}${WILDS[item.id].rarity} wild card`}
                    kindClass={`r-${WILDS[item.id].rarity}`}
                    text={WILDS[item.id].text}
                    note={
                      item.edition ? (
                        <RichText text={`${EDITION_INFO[item.edition].name}: ${EDITION_INFO[item.edition].short}`} />
                      ) : (
                        wildTrigger(WILDS[item.id])
                      )
                    }
                  />
                </>
              ) : item.kind === 'consumable' ? (
                <>
                  <ConsumableCard id={item.id} handLevels={state.handLevels} price={item.price} featured={featured} tip />
                  {isPlaybook(item.id) ? (
                    <ShopInfo
                      name={consumableName(item.id)}
                      kind="Playbook · hand upgrade"
                      kindClass="k-playbook"
                      text={consumableText(item.id)}
                      note={<PlaybookLevelLine id={item.id} level={state.handLevels[playbookType(item.id)]} />}
                    />
                  ) : (
                    <ShopInfo
                      name={consumableName(item.id)}
                      kind={`Tarot ${tarotOf(item.id)?.numeral ?? ''} · one use`}
                      kindClass="k-tarot"
                      text={consumableText(item.id)}
                      note={tarotOf(item.id)?.timing === 'round' ? 'Use during a blind' : 'Use any time'}
                    />
                  )}
                </>
              ) : item.kind === 'pack' ? (
                <>
                  <PackCard id={item.id as PackId} price={item.price} featured={featured} tip />
                  <ShopInfo
                    name={PACKS[item.id].name}
                    kind={`Booster pack · keep ${PACKS[item.id].picks} of ${PACKS[item.id].options}`}
                    kindClass="k-pack"
                    text={packContents(item.id as PackId)}
                  />
                </>
              ) : (
                <>
                  <ServiceCard id={item.id} price={item.price} featured={featured} tip />
                  <ShopInfo
                    name={SERVICES[item.id].name}
                    kind="Deck service · applied now"
                    kindClass="k-service"
                    text={serviceText(item.id)}
                  />
                </>
              )}
              <button
                type="button"
                className={`btn ${affordable ? 'btn-gold' : 'btn-ghost'} btn-sm shop-buy`}
                disabled={item.sold || !!block || packOpen}
                title={block ?? undefined}
                onClick={() => tryBuy(i)}
              >
                {item.sold ? 'Sold' : item.kind === 'pack' ? `Open $${item.price}` : `Buy $${item.price}`}
              </button>
              {!item.sold && block && affordable && <div className="shop-block">{block}</div>}
            </div>
          );
        })}
      </div>

      <p className="screen-hint t-muted">
        Interest: earn $1 for every $5 you hold when a round ends. Wild Cards sell for half their price. Next blind:{' '}
        <strong className="t-cream">
          {next.name} · {fmtInt(next.target)}
        </strong>
      </p>

      {picking !== null && shop.items[picking]?.kind === 'service' && (
        <DeckPicker
          state={state}
          service={shop.items[picking].id as ServiceId}
          onCancel={() => setPicking(null)}
          onConfirm={(ids) => {
            actions.buy(picking, ids);
            setPicking(null);
          }}
        />
      )}

      {state.packOffer && (
        <PackOpen
          state={state}
          onPick={actions.pickPack}
          onSkip={actions.skipPack}
          pickBlock={(i) => packPickBlockReason(state, i)}
        />
      )}
    </div>
  );
}

function ShopInfo({
  name,
  kind,
  kindClass = '',
  text,
  note,
}: {
  name: string;
  kind: string;
  kindClass?: string;
  text: string;
  note?: ReactNode;
}) {
  return (
    <div className="shop-item-info">
      <div className="shop-item-name pixel">{name}</div>
      <div className={`shop-item-kind ${kindClass}`}>{kind}</div>
      <div className="shop-item-text">
        <RichText text={text} />
      </div>
      {note && <div className="shop-item-note">{note}</div>}
    </div>
  );
}

function PlaybookLevelLine({ id, level }: { id: ConsumableId; level: number }) {
  const type = playbookType(id);
  const now = handBase(type, level);
  const next = handBase(type, level + 1);
  return (
    <>
      Lv.{level} <RichText text={`[c:${now.chips}] × [m:${now.mult}]`} /> → Lv.{level + 1}{' '}
      <RichText text={`[c:${next.chips}] × [m:${next.mult}]`} />
    </>
  );
}

const PACK_CONTENTS: Record<PackFamily, string> = {
  joker: 'random Wild Cards for your tray',
  standard: 'playing cards to add to your deck',
  playbook: 'Playbooks that level up a poker hand',
  enhancement: 'enhanced playing cards ([k:Etched], [k:Charged], [k:Crystal] …) for your deck',
  arcana: 'Tarot cards you use during a blind',
};

function packContents(id: PackId): string {
  const p = PACKS[id];
  return `Opens ${p.options} ${PACK_CONTENTS[p.family]}. Keep [k:${p.picks}].`;
}

function serviceText(id: ServiceId): string {
  const s = SERVICES[id];
  if (s.enhancement) {
    const e = ENHANCEMENT_INFO[s.enhancement];
    return `Pick up to ${s.picks} cards in your deck. They become [k:${e.name}]: ${e.rich}.`;
  }
  if (s.seal) return `Stamp 1 card: ${SEAL_INFO[s.seal].rich}.`;
  return s.text;
}

interface DeckPickerProps {
  state: GameState;
  service: ServiceId;
  onCancel: () => void;
  onConfirm: (ids: string[]) => void;
}

function DeckPicker({ state, service, onCancel, onConfirm }: DeckPickerProps) {
  const def = SERVICES[service];
  const [picked, setPicked] = useState<string[]>([]);
  const maxPick =
    service === 'shredder' ? Math.min(def.picks, Math.max(0, state.deck.length - MIN_DECK_SIZE)) : def.picks;
  const toggle = (c: Card) =>
    setPicked((p) => (p.includes(c.id) ? p.filter((x) => x !== c.id) : p.length < maxPick ? [...p, c.id] : p));
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal panel deck-picker" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={def.name}>
        <h2>{def.name}</h2>
        <p>{def.text}</p>
        <p className="t-muted">
          Choose up to {maxPick} card{maxPick === 1 ? '' : 's'} ({picked.length} selected).
        </p>
        <div className="deck-grid" style={{ '--card-w': '54px' } as CSSProperties}>
          {sortDeck(state.deck).map((c) => (
            <PlayingCard key={c.id} card={c} selected={picked.includes(c.id)} onClick={() => toggle(c)} tilt={false} info />
          ))}
        </div>
        <div className="picker-actions">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="btn btn-gold" disabled={picked.length === 0} onClick={() => onConfirm(picked)}>
            Buy &amp; apply ${def.price}
          </button>
        </div>
      </div>
    </div>
  );
}
