import { useEffect, useState, type CSSProperties } from 'react';
import { cardLabel } from '../core/cards';
import { PACKS } from '../core/packs';
import { consumableName, consumableText, playbookType } from '../core/shop';
import type { GameState, PackOption } from '../core/types';
import { WILDS } from '../core/wildcards';
import { PackCard } from '../ui/PackCard';
import { PlaybookCard } from '../ui/PlaybookCard';
import { PlayingCard } from '../ui/PlayingCard';
import { RichText } from '../ui/RichText';
import { WildCardView } from '../ui/WildCardView';

interface PackOpenProps {
  state: GameState;
  onPick: (optionIndex: number) => void;
  onSkip: () => void;
  pickBlock: (optionIndex: number) => string | null;
}

export function PackOpen({ state, onPick, onSkip, pickBlock }: PackOpenProps) {
  const offer = state.packOffer!;
  const pack = PACKS[offer.packId];
  const [phase, setPhase] = useState<'rip' | 'fan'>('rip');

  useEffect(() => {
    const t = window.setTimeout(() => setPhase('fan'), 700);
    return () => window.clearTimeout(t);
  }, [offer.packId, offer.shopIndex]);

  return (
    <div className="modal-backdrop pack-backdrop">
      <div className={`modal panel pack-open phase-${phase}`} role="dialog" aria-label={pack.name}>
        <div className="pack-open-head">
          <h2>{pack.name}</h2>
          <p className="t-muted">
            Choose {offer.picksLeft} more · {pack.text}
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
                  <OptionFace
                    opt={opt}
                    level={opt.kind === 'consumable' ? state.handLevels[playbookType(opt.id)] : 1}
                  />
                  <span className="pack-option-label">{optionCaption(opt)}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="picker-actions">
          <button type="button" className="btn btn-ghost" onClick={onSkip}>
            {offer.picksLeft > 0 && offer.taken.length === 0 ? 'Skip pack' : 'Done'}
          </button>
        </div>
      </div>
    </div>
  );
}

function OptionFace({ opt, level }: { opt: PackOption; level: number }) {
  if (opt.kind === 'wild') return <WildCardView def={WILDS[opt.id]} showTip={false} tilt={false} />;
  if (opt.kind === 'consumable') return <PlaybookCard id={opt.id} level={level} compact />;
  if (opt.kind === 'playing') return <PlayingCard card={opt.card} tilt={false} />;
  return (
    <div className="goods-card service-card" style={{ '--svc': '#ffd36b' } as CSSProperties}>
      <span className="goods-glyph">✧</span>
      <span className="goods-title pixel">{opt.enhancement}</span>
    </div>
  );
}

function optionCaption(opt: PackOption): string {
  if (opt.kind === 'wild') return WILDS[opt.id].name;
  if (opt.kind === 'consumable') return consumableName(opt.id);
  if (opt.kind === 'playing') {
    const base = cardLabel(opt.card);
    return opt.card.enhancement ? `${base} · ${opt.card.enhancement}` : base;
  }
  return opt.enhancement;
}

export function PackOptionTip({ opt }: { opt: PackOption }) {
  if (opt.kind === 'consumable') return <RichText text={consumableText(opt.id)} />;
  if (opt.kind === 'wild') return <RichText text={WILDS[opt.id].text} />;
  return null;
}
