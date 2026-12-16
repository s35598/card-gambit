import { useEffect, useState, type CSSProperties } from 'react';
import { sfx } from '../audio/sfx';
import { cardChips, cardLabel, ENHANCEMENT_INFO } from '../core/cards';
import { instSellValue, wildSlotsUsed } from '../core/editions';
import { MAX_CONSUMABLES, MAX_WILDS } from '../core/game';
import { PACKS } from '../core/packs';
import { consumableName, consumableText } from '../core/shop';
import type { GameState, PackOption } from '../core/types';
import { WILDS } from '../core/wildcards';
import { ConsumableCard, EnhancementCard, PackCard } from '../ui/GoodsCards';
import { PlayingCard } from '../ui/PlayingCard';
import { RichText } from '../ui/RichText';
import { WildCardView } from '../ui/WildCardView';
import { t } from '../i18n/lang';
import { rarityLabel } from '../i18n/terms';

interface PackOpenProps {
  state: GameState;
  onPick: (optionIndex: number) => void;
  onSkip: () => void;
  pickBlock: (optionIndex: number) => string | null;
  onSellWild?: (uid: string) => void;
  onSellConsumable?: (index: number) => void;
}

export function PackOpen({ state, onPick, onSkip, pickBlock, onSellWild, onSellConsumable }: PackOpenProps) {
  const offer = state.packOffer!;
  const pack = PACKS[offer.packId];
  const [phase, setPhase] = useState<'rip' | 'fan'>('rip');
  // Rip sound as each new pack opens.
  useEffect(() => void sfx.packOpen(), [offer.packId, offer.shopIndex]);

  useEffect(() => {
    const timer = window.setTimeout(() => setPhase('fan'), 700);
    return () => window.clearTimeout(timer);
  }, [offer.packId, offer.shopIndex]);

  return (
    <div className="modal-backdrop pack-backdrop">
      <div className={`modal panel pack-open phase-${phase}`} role="dialog" aria-label={pack.name}>
        <div className="pack-open-head">
          <h2>{pack.name}</h2>
          <p className="t-muted">
            {pack.text.replace(/\.\s*(Choose|\d+ karttan).*$/, '')} · {t('pick {n} more', { n: offer.picksLeft })}
          </p>
        </div>

        {phase === 'rip' ? (
          <div className="pack-rip" aria-hidden>
            <PackCard id={offer.packId} />
            <div className="pack-rip-flash" />
          </div>
        ) : (
          <div className="pack-fan" style={{ '--n': offer.options.length } as CSSProperties}>
            {offer.options.map((opt, i) => {
              const taken = offer.taken.includes(i);
              const block = pickBlock(i);
              return (
                <button
                  key={i}
                  type="button"
                  className={`pack-option ${taken ? 'taken' : ''} ${block ? 'blocked' : ''}`}
                  style={{ '--i': i } as CSSProperties}
                  disabled={taken || offer.picksLeft <= 0 || !!block}
                  title={block ?? undefined}
                  onClick={() => onPick(i)}
                >
                  <OptionFace opt={opt} handLevels={state.handLevels} />
                  {opt.kind !== 'wild' && <span className="pack-option-label">{optionCaption(opt)}</span>}
                  {opt.kind === 'wild' && (
                    <span className={`pack-option-label shop-item-kind r-${WILDS[opt.id].rarity}`}>
                      {rarityLabel(WILDS[opt.id].rarity)}
                    </span>
                  )}
                  <span className="pack-option-desc">
                    <PackOptionTip opt={opt} />
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {phase === 'fan' && offer.picksLeft > 0 && (
          <MakeRoom state={state} onSellWild={onSellWild} onSellConsumable={onSellConsumable} />
        )}

        <div className="picker-actions">
          <button type="button" className="btn btn-ghost" onClick={onSkip}>
            {offer.picksLeft > 0 && offer.taken.length === 0 ? t('Skip pack') : t('Done')}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * When the pack offers a Wild Card or a Playbook/Tarot but those slots are full,
 * list the owned cards with a Sell button so the player can swap without
 * leaving the pack (the tray is hidden behind this dialog).
 */
function MakeRoom({
  state,
  onSellWild,
  onSellConsumable,
}: {
  state: GameState;
  onSellWild?: (uid: string) => void;
  onSellConsumable?: (index: number) => void;
}) {
  const offer = state.packOffer!;
  const open = offer.options.filter((_, i) => !offer.taken.includes(i));
  const wildsFull =
    !!onSellWild &&
    wildSlotsUsed(state.wilds) >= MAX_WILDS &&
    open.some((o) => o.kind === 'wild' && o.edition !== 'negative');
  const consFull =
    !!onSellConsumable && state.consumables.length >= MAX_CONSUMABLES && open.some((o) => o.kind === 'consumable');
  if (!wildsFull && !consFull) return null;
  return (
    <div className="pack-room">
      <p className="pack-room-title">
        {wildsFull && consFull
          ? t('Your slots are full. Sell a card to make room:')
          : wildsFull
            ? t('Your Wild Card slots are full ({n}/{max}). Sell one to make room:', {
                n: wildSlotsUsed(state.wilds),
                max: MAX_WILDS,
              })
            : t('Your Playbook/Tarot slots are full ({n}/{max}). Sell one to make room:', {
                n: state.consumables.length,
                max: MAX_CONSUMABLES,
              })}
      </p>
      <div className="pack-room-row">
        {wildsFull &&
          state.wilds.map((w) => (
            <div key={w.uid} className="pack-room-card">
              <WildCardView def={WILDS[w.id]} inst={w} tilt={false} />
              <span className="pack-room-name">{WILDS[w.id].name}</span>
              <button type="button" className="btn btn-crimson btn-sm" onClick={() => onSellWild!(w.uid)}>
                {t('Sell ${n}', { n: instSellValue(w) })}
              </button>
            </div>
          ))}
        {consFull &&
          state.consumables.map((c, i) => (
            <div key={`${c}-${i}`} className="pack-room-card">
              <ConsumableCard id={c} handLevels={state.handLevels} tip />
              <span className="pack-room-name">{consumableName(c)}</span>
              <button type="button" className="btn btn-crimson btn-sm" onClick={() => onSellConsumable!(i)}>
                {t('Sell ${n}', { n: 1 })}
              </button>
            </div>
          ))}
      </div>
    </div>
  );
}

function OptionFace({ opt, handLevels }: { opt: PackOption; handLevels: Record<string, number> }) {
  if (opt.kind === 'wild') return <WildCardView def={WILDS[opt.id]} edition={opt.edition} tilt={false} />;
  if (opt.kind === 'consumable') return <ConsumableCard id={opt.id} handLevels={handLevels} tip />;
  if (opt.kind === 'playing') return <PlayingCard card={opt.card} tilt={false} info />;
  return <EnhancementCard enhancement={opt.enhancement} />;
}

function optionCaption(opt: PackOption): string {
  if (opt.kind === 'wild') return WILDS[opt.id].name;
  if (opt.kind === 'consumable') return consumableName(opt.id);
  if (opt.kind === 'playing') {
    const base = cardLabel(opt.card);
    return opt.card.enhancement ? `${base} · ${ENHANCEMENT_INFO[opt.card.enhancement].name}` : base;
  }
  return ENHANCEMENT_INFO[opt.enhancement].name;
}

/** Short rules line under each pack option, so the pick is clear without hovering. */
export function PackOptionTip({ opt }: { opt: PackOption }) {
  if (opt.kind === 'consumable') return <RichText text={consumableText(opt.id)} />;
  if (opt.kind === 'wild') return <RichText text={WILDS[opt.id].text} />;
  if (opt.kind === 'playing') {
    const enh = opt.card.enhancement;
    return <RichText text={enh ? ENHANCEMENT_INFO[enh].rich : t('[c:+{n} Chips] when scored', { n: cardChips(opt.card.rank) })} />;
  }
  return <RichText text={ENHANCEMENT_INFO[opt.enhancement].rich} />;
}
