import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { type Card } from '../core/cards';
import { buyBlockReason, nextBlind, packPickBlockReason, serviceOffer } from '../core/game';
import { MIN_DECK_SIZE, rerollCost, SERVICES } from '../core/shop';
import { TAGS } from '../core/tags';
import type { GameState, PackId, ServiceId, ShopItem } from '../core/types';
import { WILDS } from '../core/wildcards';
import { ConsumableCard, PackCard, ServiceCard } from '../ui/GoodsCards';
import { TagBadge } from '../ui/TagBadge';
import { PlayingCard } from '../ui/PlayingCard';
import { WildCardView } from '../ui/WildCardView';
import { sortDeck } from './Modals';
import { PackOpen } from './PackOpen';
import { SlotCorner, SlotIcon, SlotModal, type PlaySideGame } from './SideGames';
import { sidePlaysLeft } from '../core/sideGames';
import { fmtInt } from './format';
import { blindDisplayName } from '../core/blinds';
import { t } from '../i18n/lang';

interface ShopActions {
  buy: (index: number, cardIds?: string[]) => void;
  reroll: () => void;
  leave: () => void;
  pickPack: (optionIndex: number) => void;
  skipPack: () => void;
  /** Sell owned cards from inside the pack screen when the slots are full. */
  sellWild?: (uid: string) => void;
  sellConsumable?: (index: number) => void;
  /** The slot machine corner. */
  playSide?: PlaySideGame;
}

export function Shop({ state, actions }: { state: GameState; actions: ShopActions }) {
  const shop = state.shop!;
  const [picking, setPicking] = useState<number | null>(null);
  const [slotOpen, setSlotOpen] = useState(false);
  const wide = useMediaQuery(WIDE_SHOP);
  const sideLeft = sidePlaysLeft(state);
  const cost = rerollCost(shop, state.wilds);
  const next = nextBlind(state);
  const nextLabel = next.kind === 'small' ? `Ante ${next.ante}` : blindDisplayName(next);
  const packOpen = !!state.packOffer;
  const { gridRef, more, scrollMore } = useMoreBelow(shop.items.length);
  // Wide screens lay each section out as its own column (see .shop-shelves in game.css).
  const sections = SHOP_SECTIONS.filter((sec) => shop.items.some((it) => sectionOf(it) === sec.id));

  const tryBuy = (index: number) => {
    const item = shop.items[index];
    const block = buyBlockReason(state, index);
    if (item.kind === 'service' && !block) {
      setPicking(index);
      return;
    }
    actions.buy(index);
  };

  /**
   * Balatro-style shelf: only the card and its buy button. The rules live in
   * the card's tooltip (hover on desktop, long-press on touch).
   */
  const renderItem = (item: ShopItem, i: number) => {
    const block = buyBlockReason(state, i);
    const affordable = state.money >= item.price;
    const featured = !!item.featured || shop.anteSpecialIndex === i;
    return (
      <div
        key={`${item.kind}-${item.id}-${i}`}
        className={`shop-item shop-tile panel shop-${item.kind} ${item.sold ? 'sold' : ''} ${featured ? 'ante-special' : ''}`}
        data-shop-index={i}
        style={{ '--i': i } as CSSProperties}
      >
        {featured && !item.sold && <div className="ante-special-badge pixel">{t('Ante Special')}</div>}
        {item.tag && !item.sold && (
          <div className="shop-tag-badge pixel" title={TAGS[item.tag].name}>
            <TagBadge id={item.tag} size={22} tip={false} />
          </div>
        )}
        <div className="shop-tile-card">
          {item.kind === 'wild' ? (
            <WildCardView def={WILDS[item.id]} price={item.price} featured={featured} edition={item.edition} />
          ) : item.kind === 'consumable' ? (
            <ConsumableCard id={item.id} handLevels={state.handLevels} price={item.price} featured={featured} tip />
          ) : item.kind === 'pack' ? (
            <PackCard id={item.id as PackId} price={item.price} featured={featured} tip />
          ) : (
            <ServiceCard id={item.id} price={item.price} featured={featured} tip />
          )}
        </div>
        <button
          type="button"
          className={`btn ${affordable ? 'btn-gold' : 'btn-ghost'} btn-sm shop-buy`}
          disabled={item.sold || !!block || packOpen}
          title={block ?? undefined}
          onClick={() => tryBuy(i)}
        >
          {item.sold ? t('Sold') : item.kind === 'pack' ? t('Open ${n}', { n: item.price }) : t('Buy ${n}', { n: item.price })}
        </button>
        {!item.sold && block && affordable && <div className="shop-block">{block}</div>}
      </div>
    );
  };

  return (
    <div className="screen shop">
      <div className="shop-head">
        <h2 className="screen-title shop-neon-sign" aria-label={t('The Shop')}>
          <span className="neon-word">{t('SHOP')}</span>
        </h2>
        <div className="shop-head-actions">
          {actions.playSide && !wide && (
            <button
              type="button"
              className={`btn btn-gold side-open ${sideLeft > 0 ? 'ready' : ''}`}
              onClick={() => setSlotOpen(true)}
              disabled={packOpen}
              title={t('One pull per shop. The house keeps an edge.')}
            >
              <span className="side-open-die" aria-hidden>
                <SlotIcon symbol="seven" />
              </span>
              {t('SLOTS')}
            </button>
          )}
          <button type="button" className="btn btn-teal" onClick={actions.reroll} disabled={packOpen || state.money < cost}>
            {cost === 0 ? t('Free reroll ({n})', { n: shop.freeRerolls ?? 0 }) : t('Reroll ${n}', { n: cost })}
          </button>
          <button type="button" className="btn btn-crimson" onClick={actions.leave} disabled={packOpen}>
            {t('Next: {name}', { name: nextLabel })} →
          </button>
        </div>
      </div>

      <div className="shop-body">
      <div className="shop-grid shop-shelves" ref={gridRef} style={{ '--shop-sections': sections.length } as CSSProperties}>
        {sections.map((sec) => (
          <section key={`sec-${sec.id}`} className={`shop-shelf sec-${sec.id}`}>
            <div className={`shop-section-head sec-${sec.id}`}>
              <span className="shop-section-name pixel" title={t(sec.name)}>
                {t(sec.name)}
              </span>
              <span className="shop-section-hint" title={t(sec.hint)}>
                {t(sec.hint)}
              </span>
            </div>
            <div className="shop-shelf-row">
              {shop.items.map((item, i) => (sectionOf(item) === sec.id ? renderItem(item, i) : null))}
            </div>
          </section>
        ))}
      </div>
        {actions.playSide && wide && (
          <aside className="shop-slot-side panel" aria-label={t('SLOTS')}>
            <SlotCorner state={state} onPlay={actions.playSide} disabled={packOpen} />
          </aside>
        )}
      </div>
      {more && !packOpen && picking === null && (
        <div className="shop-more-anchor">
          <button type="button" className="shop-more pixel" onClick={scrollMore}>
            ▼ {t('More below')}
          </button>
        </div>
      )}

      <p className="screen-hint t-muted">
        {t('Interest: earn $1 for every $5 you hold when a round ends. Wild Cards sell for half their price. Next blind:')}{' '}
        <strong className="t-cream">
          {blindDisplayName(next)} · {fmtInt(next.target)}
        </strong>
      </p>

      {picking !== null && shop.items[picking]?.kind === 'service' && (
        <DeckPicker
          state={state}
          service={shop.items[picking].id as ServiceId}
          index={picking}
          onCancel={() => setPicking(null)}
          onConfirm={(ids) => {
            actions.buy(picking, ids);
            setPicking(null);
          }}
        />
      )}

      {slotOpen && !wide && actions.playSide && (
        <SlotModal state={state} onPlay={actions.playSide} onClose={() => setSlotOpen(false)} />
      )}

      {state.packOffer && (
        <PackOpen
          state={state}
          onPick={actions.pickPack}
          onSkip={actions.skipPack}
          onSellWild={actions.sellWild}
          onSellConsumable={actions.sellConsumable}
          pickBlock={(i) => packPickBlockReason(state, i)}
        />
      )}
    </div>
  );
}

/** At this width the slot machine sits beside the shelves instead of behind a button. */
const WIDE_SHOP = '(min-width: 1100px)';

function useMediaQuery(query: string): boolean {
  const get = () => typeof window !== 'undefined' && !!window.matchMedia?.(query).matches;
  const [match, setMatch] = useState(get);
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}

type ShopSection = 'wild' | 'goods' | 'pack';

/** Shop items are grouped by type so Wild Cards, one-use goods and packs read apart at a glance. */
const SHOP_SECTIONS: { id: ShopSection; name: string; hint: string }[] = [
  { id: 'wild', name: 'Wild Cards', hint: 'Stay in your tray and work every hand' },
  { id: 'goods', name: 'Playbooks, Tarots & services', hint: 'One-time upgrades for your hands and deck' },
  { id: 'pack', name: 'Booster packs', hint: 'Open now, keep the best cards' },
];

function sectionOf(item: ShopItem): ShopSection {
  if (item.kind === 'wild') return 'wild';
  if (item.kind === 'pack') return 'pack';
  return 'goods';
}

/** Shows a "more below" cue while the shop grid has items scrolled out of view. */
function useMoreBelow(itemCount: number) {
  const gridRef = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const check = useCallback(() => {
    const el = gridRef.current;
    if (el) setMore(el.scrollTop + el.clientHeight < el.scrollHeight - 6);
  }, []);
  useEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    check();
    el.addEventListener('scroll', check, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(check) : null;
    ro?.observe(el);
    window.addEventListener('resize', check);
    return () => {
      el.removeEventListener('scroll', check);
      ro?.disconnect();
      window.removeEventListener('resize', check);
    };
  }, [check, itemCount]);
  const scrollMore = () => {
    const el = gridRef.current;
    el?.scrollBy({ top: el.clientHeight * 0.8, behavior: 'smooth' });
  };
  return { gridRef, more, scrollMore };
}

interface DeckPickerProps {
  state: GameState;
  service: ServiceId;
  /** Shop slot: decides which random deck cards are offered, and the price. */
  index: number;
  onCancel: () => void;
  onConfirm: (ids: string[]) => void;
}

function DeckPicker({ state, service, index, onCancel, onConfirm }: DeckPickerProps) {
  const def = SERVICES[service];
  const price = state.shop?.items[index]?.price ?? def.price;
  const offerIds = new Set(serviceOffer(state, index));
  const offered = state.deck.filter((c) => offerIds.has(c.id));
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
          {t('{offer} random cards from your deck. Pick {n}.', { offer: offered.length, n: maxPick })}
        </p>
        <div className="deck-grid deck-offer" style={{ '--card-w': '72px' } as CSSProperties}>
          {sortDeck(offered).map((c) => (
            <PlayingCard key={c.id} card={c} selected={picked.includes(c.id)} onClick={() => toggle(c)} tilt={false} info />
          ))}
        </div>
        <div className="picker-actions">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            {t('Cancel')}
          </button>
          <button type="button" className="btn btn-gold" disabled={picked.length === 0} onClick={() => onConfirm(picked)}>
            {t('Buy & apply ${n}', { n: price })}
          </button>
        </div>
      </div>
    </div>
  );
}
