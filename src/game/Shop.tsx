import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ENHANCEMENT_INFO, type Card } from '../core/cards';
import { EDITION_INFO, SEAL_INFO } from '../core/editions';
import { handBase } from '../core/hands';
import { wildTrigger } from '../ui/tips';
import { buyBlockReason, nextBlind, packPickBlockReason, serviceOffer } from '../core/game';
import { PACKS } from '../core/packs';
import { consumableName, consumableText, isPlaybook, MIN_DECK_SIZE, playbookType, rerollCost, SERVICE_OFFER_SIZE, SERVICES } from '../core/shop';
import { TAGS } from '../core/tags';
import { tarotOf } from '../core/tarot';
import type { ConsumableId, GameState, PackFamily, PackId, ServiceId, ShopItem } from '../core/types';
import { WILDS } from '../core/wildcards';
import { ConsumableCard, PackCard, ServiceCard } from '../ui/GoodsCards';
import { TagBadge } from '../ui/TagBadge';
import { PlayingCard } from '../ui/PlayingCard';
import { RichText } from '../ui/RichText';
import { WildCardView } from '../ui/WildCardView';
import { sortDeck } from './Modals';
import { PackOpen } from './PackOpen';
import { DieFace, SideGamesModal, type PlaySideGame } from './SideGames';
import { sidePlaysLeft } from '../core/sideGames';
import { fmtInt } from './format';
import { blindDisplayName } from '../core/blinds';
import { t } from '../i18n/lang';
import { rarityKind } from '../i18n/terms';

interface ShopActions {
  buy: (index: number, cardIds?: string[]) => void;
  reroll: () => void;
  leave: () => void;
  pickPack: (optionIndex: number) => void;
  skipPack: () => void;
  /** Sell owned cards from inside the pack screen when the slots are full. */
  sellWild?: (uid: string) => void;
  sellConsumable?: (index: number) => void;
  /** Back-room side games (dice, slots). */
  playSide?: PlaySideGame;
}

export function Shop({ state, actions }: { state: GameState; actions: ShopActions }) {
  const shop = state.shop!;
  const [picking, setPicking] = useState<number | null>(null);
  const [backRoom, setBackRoom] = useState(false);
  const sideLeft = sidePlaysLeft(state);
  const cost = rerollCost(shop, state.wilds);
  const next = nextBlind(state);
  const nextLabel = next.kind === 'small' ? `Ante ${next.ante}` : blindDisplayName(next);
  const packOpen = !!state.packOffer;
  const { gridRef, more, scrollMore } = useMoreBelow(shop.items.length);
  // Wide screens lay each section out as its own column (see .by-section in game.css).
  const sections = SHOP_SECTIONS.filter((sec) => shop.items.some((it) => sectionOf(it) === sec.id));
  const secCol = (sec: ShopSection) => sections.findIndex((s) => s.id === sec) + 1;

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
        <h2 className="screen-title">{t('The Shop')}</h2>
        <div className="shop-head-actions">
          {actions.playSide && (
            <button
              type="button"
              className={`btn btn-gold side-open ${sideLeft > 0 ? 'ready' : ''}`}
              onClick={() => setBackRoom(true)}
              disabled={packOpen}
              title={t('Dice and slots: one game per shop')}
            >
              <span className="side-open-die" aria-hidden>
                <DieFace value={sideLeft > 0 ? 6 : 1} />
              </span>
              {t('Back Room')}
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

      <div
        className="shop-grid by-section"
        ref={gridRef}
        style={{ '--shop-sections': sections.length } as CSSProperties}
      >
        {sections.map((sec) => (
          <div
            key={`sec-${sec.id}`}
            className={`shop-section-head sec-${sec.id}`}
            style={{ order: sectionOrder(sec.id, -1), '--sec-col': secCol(sec.id) } as CSSProperties}
          >
            <span className="shop-section-name pixel" title={t(sec.name)}>
              {t(sec.name)}
            </span>
            <span className="shop-section-hint" title={t(sec.hint)}>
              {t(sec.hint)}
            </span>
          </div>
        ))}
        {shop.items.map((item, i) => {
          const block = buyBlockReason(state, i);
          const affordable = state.money >= item.price;
          const featured = !!item.featured || shop.anteSpecialIndex === i;
          return (
            <div
              key={`${item.kind}-${item.id}-${i}`}
              className={`shop-item panel shop-${item.kind} ${item.sold ? 'sold' : ''} ${featured ? 'ante-special' : ''}`}
              data-shop-index={i}
              style={{ '--i': i, order: sectionOrder(sectionOf(item), i), '--sec-col': secCol(sectionOf(item)) } as CSSProperties}
            >
              {featured && !item.sold && <div className="ante-special-badge pixel">{t('Ante Special')}</div>}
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
                    kind={`${item.edition ? `${EDITION_INFO[item.edition].name} · ` : ''}${rarityKind(WILDS[item.id].rarity)}`}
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
                      kind={t('Playbook · hand upgrade')}
                      kindClass="k-playbook"
                      text={consumableText(item.id)}
                      note={<PlaybookLevelLine id={item.id} level={state.handLevels[playbookType(item.id)]} />}
                    />
                  ) : (
                    <ShopInfo
                      name={consumableName(item.id)}
                      kind={t('Tarot {n} · one use', { n: tarotOf(item.id)?.numeral ?? '' })}
                      kindClass="k-tarot"
                      text={consumableText(item.id)}
                      note={tarotOf(item.id)?.timing === 'round' ? t('Use during a blind') : t('Use any time')}
                    />
                  )}
                </>
              ) : item.kind === 'pack' ? (
                <>
                  <PackCard id={item.id as PackId} price={item.price} featured={featured} tip />
                  <ShopInfo
                    name={PACKS[item.id].name}
                    kind={t('Booster pack · keep {picks} of {options}', { picks: PACKS[item.id].picks, options: PACKS[item.id].options })}
                    kindClass="k-pack"
                    text={packContents(item.id as PackId)}
                  />
                </>
              ) : (
                <>
                  <ServiceCard id={item.id} price={item.price} featured={featured} tip />
                  <ShopInfo
                    name={SERVICES[item.id].name}
                    kind={t('Deck service · applied now')}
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
                {item.sold ? t('Sold') : item.kind === 'pack' ? t('Open ${n}', { n: item.price }) : t('Buy ${n}', { n: item.price })}
              </button>
              {!item.sold && block && affordable && <div className="shop-block">{block}</div>}
            </div>
          );
        })}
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

      {backRoom && actions.playSide && (
        <SideGamesModal state={state} onPlay={actions.playSide} onClose={() => setBackRoom(false)} />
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

/** CSS grid `order`: keeps DOM order (buy indices, effects) while showing items grouped. */
function sectionOrder(sec: ShopSection, index: number): number {
  return SHOP_SECTIONS.findIndex((s) => s.id === sec) * 100 + index + 1;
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
      {t('Lv.')}{level} <RichText text={`[c:${now.chips}] × [m:${now.mult}]`} /> → {t('Lv.')}{level + 1}{' '}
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
  return t('Opens {n} {contents}. Keep [k:{picks}].', { n: p.options, contents: t(PACK_CONTENTS[p.family]), picks: p.picks });
}

function serviceText(id: ServiceId): string {
  const s = SERVICES[id];
  if (s.enhancement) {
    const e = ENHANCEMENT_INFO[s.enhancement];
    return t('{offer} random cards from your deck: pick {n}. It becomes [k:{name}]: {rule}.', {
      offer: SERVICE_OFFER_SIZE,
      n: s.picks,
      name: e.name,
      rule: e.rich,
    });
  }
  if (s.seal) return t('{offer} random cards from your deck: stamp {n}: {rule}.', { offer: SERVICE_OFFER_SIZE, n: s.picks, rule: SEAL_INFO[s.seal].rich });
  return s.text;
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
