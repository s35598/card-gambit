import { useState, type CSSProperties } from 'react';
import { ENHANCEMENT_INFO, type Card } from '../core/cards';
import { buyBlockReason, nextBlind, packPickBlockReason } from '../core/game';
import { PACKS } from '../core/packs';
import { consumableName, consumableText, MIN_DECK_SIZE, playbookType, rerollCost, SERVICES } from '../core/shop';
import type { GameState, PackId, ServiceId } from '../core/types';
import { WILDS } from '../core/wildcards';
import { PackCard } from '../ui/PackCard';
import { PlaybookCard } from '../ui/PlaybookCard';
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
            Reroll ${cost}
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
              className={`shop-item panel ${item.sold ? 'sold' : ''} ${featured ? 'ante-special' : ''}`}
              style={{ '--i': i } as CSSProperties}
            >
              {featured && !item.sold && <div className="ante-special-badge pixel">Ante Special</div>}
              {item.kind === 'wild' ? (
                <>
                  <WildCardView def={WILDS[item.id]} price={item.price} showTip={false} />
                  <div className="shop-item-info">
                    <div className="shop-item-name pixel">{WILDS[item.id].name}</div>
                    <div className={`shop-item-kind r-${WILDS[item.id].rarity}`}>{WILDS[item.id].rarity} wild card</div>
                    <div className="shop-item-text">
                      <RichText text={WILDS[item.id].text} />
                    </div>
                  </div>
                </>
              ) : item.kind === 'consumable' ? (
                <>
                  <PlaybookCard id={item.id} level={state.handLevels[playbookType(item.id)]} price={item.price} featured={featured} />
                  <div className="shop-item-info">
                    <div className="shop-item-name pixel">{consumableName(item.id)}</div>
                    <div className="shop-item-kind">Consumable · Lv.{state.handLevels[playbookType(item.id)]} now</div>
                    <div className="shop-item-text">
                      <RichText text={consumableText(item.id)} />
                    </div>
                  </div>
                </>
              ) : item.kind === 'pack' ? (
                <>
                  <PackCard id={item.id as PackId} price={item.price} featured={featured} />
                  <div className="shop-item-info">
                    <div className="shop-item-name pixel">{PACKS[item.id].name}</div>
                    <div className="shop-item-kind">
                      Booster · {PACKS[item.id].picks} of {PACKS[item.id].options}
                    </div>
                    <div className="shop-item-text">{PACKS[item.id].text}</div>
                  </div>
                </>
              ) : (
                <>
                  <ServiceCard id={item.id} price={item.price} featured={featured} />
                  <div className="shop-item-info">
                    <div className="shop-item-name pixel">{SERVICES[item.id].name}</div>
                    <div className="shop-item-kind">Deck service</div>
                    <div className="shop-item-text">{SERVICES[item.id].text}</div>
                  </div>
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

function ServiceCard({ id, price, featured }: { id: ServiceId; price: number; featured?: boolean }) {
  const s = SERVICES[id];
  const color = s.enhancement ? ENHANCEMENT_INFO[s.enhancement].color : id === 'shredder' ? '#e8334f' : '#62f0d9';
  return (
    <div className={`goods-card service-card ${featured ? 'featured' : ''}`} style={{ '--svc': color } as CSSProperties}>
      <span className="goods-glyph">{s.glyph}</span>
      <span className="goods-title pixel">{s.name}</span>
      <span className="goods-sub">Service</span>
      <span className="wc-price">${price}</span>
    </div>
  );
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
            <PlayingCard key={c.id} card={c} selected={picked.includes(c.id)} onClick={() => toggle(c)} tilt={false} />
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
