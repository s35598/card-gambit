import { useState, type CSSProperties } from 'react';
import { ENHANCEMENT_INFO, type Card } from '../core/cards';
import { buyBlockReason } from '../core/game';
import { BLIND_KINDS, blindInfo } from '../core/blinds';
import { HAND_INFO } from '../core/hands';
import { consumableName, consumableText, MIN_DECK_SIZE, playbookType, rerollCost, SERVICES } from '../core/shop';
import type { GameState, ServiceId } from '../core/types';
import { WILDS } from '../core/wildcards';
import { PlayingCard } from '../ui/PlayingCard';
import { RichText } from '../ui/RichText';
import { WildCardView } from '../ui/WildCardView';
import { sortDeck } from './Modals';
import { fmtInt } from './format';

interface ShopActions {
  buy: (index: number, cardIds?: string[]) => void;
  reroll: () => void;
  leave: () => void;
}

export function Shop({ state, actions }: { state: GameState; actions: ShopActions }) {
  const shop = state.shop!;
  const [picking, setPicking] = useState<number | null>(null);
  const cost = rerollCost(shop, state.wilds);
  const nextAnte = state.blindIndex === 2 ? state.ante + 1 : state.ante;
  const next = blindInfo(state.seed, nextAnte, BLIND_KINDS[(state.blindIndex + 1) % 3]);
  const nextLabel = state.blindIndex === 2 ? `Ante ${nextAnte}` : next.name;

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
          <button type="button" className="btn btn-teal" onClick={actions.reroll} disabled={state.money < cost}>
            Reroll ${cost}
          </button>
          <button type="button" className="btn btn-crimson" onClick={actions.leave}>
            Next: {nextLabel} →
          </button>
        </div>
      </div>

      <div className="shop-grid">
        {shop.items.map((item, i) => {
          const block = buyBlockReason(state, i);
          const affordable = state.money >= item.price;
          return (
            <div key={`${item.id}-${i}`} className={`shop-item panel ${item.sold ? 'sold' : ''}`} style={{ '--i': i } as CSSProperties}>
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
                  <div className="goods-card playbook-card">
                    <span className="goods-glyph">✦</span>
                    <span className="goods-title pixel">{HAND_INFO[playbookType(item.id)].name}</span>
                    <span className="goods-sub">Playbook</span>
                    <span className="wc-price">${item.price}</span>
                  </div>
                  <div className="shop-item-info">
                    <div className="shop-item-name pixel">{consumableName(item.id)}</div>
                    <div className="shop-item-kind">Consumable · Lv.{state.handLevels[playbookType(item.id)]} now</div>
                    <div className="shop-item-text">
                      <RichText text={consumableText(item.id)} />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <ServiceCard id={item.id} price={item.price} />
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
                disabled={item.sold || !!block}
                title={block ?? undefined}
                onClick={() => tryBuy(i)}
              >
                {item.sold ? 'Sold' : `Buy $${item.price}`}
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

      {picking !== null && (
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
    </div>
  );
}

function ServiceCard({ id, price }: { id: ServiceId; price: number }) {
  const s = SERVICES[id];
  const color = s.enhancement ? ENHANCEMENT_INFO[s.enhancement].color : id === 'shredder' ? '#e8334f' : '#62f0d9';
  return (
    <div className="goods-card service-card" style={{ '--svc': color } as CSSProperties}>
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
