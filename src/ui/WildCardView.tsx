import { useRef, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { ArtImage, ART_PATHS } from '../art/art';
import { EDITION_INFO } from '../core/editions';
import type { WildEdition, WildInstance } from '../core/types';
import type { WildDef } from '../core/wildcards';
import { useCardTip } from './CardTip';
import { WildTip } from './tips';

function WildPlaceholder({ def }: { def: WildDef }) {
  const [a, b] = def.colors;
  const gid = `wcg-${def.id}`;
  return (
    <svg className="wc-placeholder" viewBox="0 0 60 90" aria-hidden>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
        <pattern id={`${gid}-p`} width="8" height="8" patternUnits="userSpaceOnUse">
          <path d="M0 4 L4 0 L8 4 L4 8 Z" fill="none" stroke="rgba(217,164,65,0.18)" strokeWidth="0.6" />
        </pattern>
      </defs>
      <rect width="60" height="90" fill={`url(#${gid})`} />
      <rect width="60" height="90" fill={`url(#${gid}-p)`} />
      <rect x="3" y="3" width="54" height="84" rx="3" fill="none" stroke="#d9a441" strokeWidth="1" />
      <rect x="5.5" y="5.5" width="49" height="79" rx="2" fill="none" stroke="rgba(217,164,65,0.45)" strokeWidth="0.5" />
      <path d="M3 13 L13 3 M47 3 L57 13 M3 77 L13 87 M47 87 L57 77" stroke="#d9a441" strokeWidth="0.8" />
      <path d="M30 22 L48 42 L30 62 L12 42 Z" fill="rgba(3,16,18,0.55)" stroke="#ffd36b" strokeWidth="1" />
      <path d="M30 26 L44.5 42 L30 58 L15.5 42 Z" fill="none" stroke="rgba(255,211,107,0.4)" strokeWidth="0.5" />
      <text x="30" y="43" textAnchor="middle" dominantBaseline="middle" fontSize="17" fill="#f3e6c8" className="wc-glyph">
        {def.glyph}
      </text>
      <circle cx="30" cy="14" r="1.5" fill="#e8334f" />
      <circle cx="30" cy="70" r="1.5" fill="#e8334f" />
    </svg>
  );
}

export interface WildCardViewProps {
  def: WildDef;
  inst?: WildInstance;
  disabled?: boolean;
  selected?: boolean;
  bump?: number;
  price?: number;
  /** Hover / long-press tooltip with the full rules. */
  showTip?: boolean;
  /** Ante Special foil. */
  featured?: boolean;
  /** Foil / Holo / Polychrome / Negative; defaults to the instance's edition. */
  edition?: WildEdition;
  /** Pointer-follow tilt; default true. */
  tilt?: boolean;
  className?: string;
  style?: CSSProperties;
  onClick?: () => void;
  children?: ReactNode;
}

export function WildCardView({
  def,
  inst,
  disabled,
  selected,
  bump,
  price,
  showTip = true,
  featured,
  edition: editionProp,
  tilt = true,
  className = '',
  style,
  onClick,
  children,
}: WildCardViewProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const edition = editionProp ?? inst?.edition;
  const tip = useCardTip(showTip ? () => <WildTip def={def} inst={inst} price={price} edition={edition} /> : null, edition ? 'violet' : 'teal');

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!tilt || e.pointerType !== 'mouse' || !frameRef.current) return;
    const rect = frameRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    frameRef.current.style.setProperty('--wc-rx', `${(-py * 14).toFixed(1)}deg`);
    frameRef.current.style.setProperty('--wc-ry', `${(px * 18).toFixed(1)}deg`);
  };
  const onLeave = (e: PointerEvent<HTMLDivElement>) => {
    frameRef.current?.style.setProperty('--wc-rx', '0deg');
    frameRef.current?.style.setProperty('--wc-ry', '0deg');
    tip.onPointerLeave(e);
  };

  return (
    <div
      className={`wc wild r-${def.rarity} ${featured ? 'goods-featured' : ''} ${edition ? `wc-ed wc-ed-${edition}` : ''} ${disabled ? 'wc-disabled' : ''} ${selected ? 'wc-selected' : ''} ${onClick ? 'wc-clickable' : ''} ${className}`}
      style={style}
      onClick={onClick}
      {...tip}
      onPointerMove={(e) => {
        onMove(e);
        tip.onPointerMove(e);
      }}
      onPointerLeave={onLeave}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={`${edition ? `${EDITION_INFO[edition].name} ` : ''}${def.name}: ${def.text.replace(/\[[a-z$]:([^\]]+)\]/g, '$1')}`}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      <div className="wc-body" key={bump}>
        <div ref={frameRef} className={`wc-frame ${bump ? 'wc-bump' : ''}`}>
          <ArtImage path={ART_PATHS.wildcard(def.art)} alt="" className="wc-img" fallback={<WildPlaceholder def={def} />} />
          <div className={`wc-gem r-${def.rarity}`} aria-hidden />
          <div className="wc-name">{def.name}</div>
          {price !== undefined && <div className="wc-price">${price}</div>}
          {featured && <div className="goods-foil" aria-hidden />}
          {edition && <div className="wc-edition-fx" aria-hidden />}
          {edition && <div className="wc-edition-badge pixel">{EDITION_INFO[edition].name}</div>}
          {disabled && (
            <div className="wc-lock" aria-hidden>
              <span className="wc-lock-x">✕</span>
            </div>
          )}
        </div>
      </div>
      {children}
    </div>
  );
}
