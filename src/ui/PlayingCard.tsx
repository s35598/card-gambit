import { memo, useRef, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { SEAL_INFO } from '../core/editions';
import { ENHANCEMENT_INFO, isFace, isRed, rankLabel, rankName, SUIT_NAME, type Card } from '../core/cards';
import { ArtImage, ART_PATHS } from '../art/art';
import { SuitIcon } from './SuitIcon';
import { useCardTip } from './CardTip';
import { PlayingCardTip } from './tips';
import { t } from '../i18n/lang';

/** Pip positions (x%, y%) for number cards; pips below the middle are drawn upside down. */
const PIPS: Record<number, [number, number][]> = {
  2: [[50, 22], [50, 78]],
  3: [[50, 22], [50, 50], [50, 78]],
  4: [[30, 22], [70, 22], [30, 78], [70, 78]],
  5: [[34, 30], [66, 30], [50, 50], [34, 70], [66, 70]],
  6: [[30, 22], [70, 22], [30, 50], [70, 50], [30, 78], [70, 78]],
  7: [[26, 20], [74, 20], [50, 33], [26, 50], [74, 50], [26, 80], [74, 80]],
  8: [[30, 22], [70, 22], [50, 36], [30, 50], [70, 50], [50, 64], [30, 78], [70, 78]],
  9: [[30, 20], [70, 20], [30, 40], [70, 40], [50, 50], [30, 60], [70, 60], [30, 80], [70, 80]],
  10: [[30, 20], [70, 20], [50, 30], [30, 40], [70, 40], [30, 60], [70, 60], [50, 70], [30, 80], [70, 80]],
};

function FaceArt({ card }: { card: Card }) {
  const letter = rankLabel(card.rank);
  return (
    <div className="pc-face-art">
      <svg viewBox="0 0 20 14" shapeRendering="crispEdges" className="pc-crown" aria-hidden>
        <path
          d="M2 4h2v2h2V3h2v3h4V3h2v3h2V4h2v8H2z"
          fill="var(--pc-gold)"
          stroke="var(--pc-ink)"
          strokeWidth="0.6"
        />
        <rect x="9" y="7" width="2" height="2" fill="var(--pc-suit)" />
        <rect x="4.5" y="8" width="1.5" height="1.5" fill="var(--pc-teal)" />
        <rect x="14" y="8" width="1.5" height="1.5" fill="var(--pc-teal)" />
      </svg>
      <span className="pc-face-letter">{letter}</span>
      <SuitIcon suit={card.suit} className="pc-face-suit" />
    </div>
  );
}

export interface PlayingCardProps {
  card: Card;
  selected?: boolean;
  debuffed?: boolean;
  /** JoJo Za Warudo ice / time-stop overlay. */
  frozen?: boolean;
  faceDown?: boolean;
  tilt?: boolean;
  className?: string;
  style?: CSSProperties;
  onClick?: () => void;
  children?: ReactNode;
  title?: string;
  /** Hover / long-press tooltip with chips and enhancement effect. */
  info?: boolean;
}

function PlayingCardImpl({
  card,
  selected,
  debuffed,
  frozen,
  faceDown,
  tilt = true,
  className = '',
  style,
  onClick,
  children,
  title,
  info,
}: PlayingCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const tip = useCardTip(
    info ? () => <PlayingCardTip card={card} debuffed={debuffed} frozen={frozen} faceDown={faceDown} /> : null,
    card.enhancement || card.seal ? 'gold' : 'teal',
  );

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    tip.onPointerMove(e);
    if (!tilt || e.pointerType !== 'mouse' || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    ref.current.style.setProperty('--rx', `${(-py * 18).toFixed(1)}deg`);
    ref.current.style.setProperty('--ry', `${(px * 22).toFixed(1)}deg`);
    ref.current.style.setProperty('--gx', `${((px + 0.5) * 100).toFixed(0)}%`);
    ref.current.style.setProperty('--gy', `${((py + 0.5) * 100).toFixed(0)}%`);
  };
  const onLeave = (e: PointerEvent<HTMLDivElement>) => {
    tip.onPointerLeave(e);
    ref.current?.style.setProperty('--rx', '0deg');
    ref.current?.style.setProperty('--ry', '0deg');
  };

  const red = isRed(card.suit);
  const enh = card.enhancement;
  const label = `${t('{rank} of {suit}', { rank: rankName(card.rank), suit: SUIT_NAME[card.suit] })}${enh ? ` (${ENHANCEMENT_INFO[enh].name})` : ''}${card.seal ? `, ${SEAL_INFO[card.seal].name}` : ''}`;
  const classes = [
    'pc',
    red ? 'pc-red' : 'pc-black',
    `pc-suit-${card.suit}`,
    enh ? `pc-enh-${enh}` : '',
    selected ? 'pc-selected' : '',
    frozen ? 'pc-frozen' : debuffed ? 'pc-debuffed' : '',
    faceDown ? 'pc-down' : '',
    onClick ? 'pc-clickable' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      ref={ref}
      className={classes}
      style={style}
      data-card-id={card.id}
      {...tip}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      onClick={onClick}
      role={onClick ? 'button' : 'img'}
      aria-pressed={onClick ? !!selected : undefined}
      aria-label={faceDown ? t('Face-down card') : label}
      title={title}
      tabIndex={onClick ? 0 : undefined}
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
      <div className="pc-inner">
        {faceDown ? (
          <CardBack />
        ) : (
          <div className="pc-front">
            <div className="pc-corner pc-tl">
              <span className="pc-rank">{rankLabel(card.rank)}</span>
              <SuitIcon suit={card.suit} className="pc-corner-suit" />
            </div>
            <div className="pc-center">
              {card.rank === 14 ? (
                <SuitIcon suit={card.suit} className="pc-ace" />
              ) : isFace(card.rank) ? (
                <FaceArt card={card} />
              ) : (
                PIPS[card.rank].map(([x, y], i) => (
                  <SuitIcon
                    key={i}
                    suit={card.suit}
                    className={`pc-pip ${y > 50 ? 'pc-pip-flip' : ''}`}
                    style={{ left: `${x}%`, top: `${y}%` }}
                  />
                ))
              )}
            </div>
            <div className="pc-corner pc-br">
              <span className="pc-rank">{rankLabel(card.rank)}</span>
              <SuitIcon suit={card.suit} className="pc-corner-suit" />
            </div>
            {enh && <div className="pc-enh-badge">{ENHANCEMENT_INFO[enh].name}</div>}
            {card.seal && <SealMark seal={card.seal} />}
            <div className="pc-shine" />
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

export const PlayingCard = memo(PlayingCardImpl);

/** 7×7 pixel wax seal stamped on the card's right edge. */
const SEAL_GRID = ['..aaa..', '.abbba.', 'abbcbba', 'abcccba', 'abbcbba', '.abbba.', '..aaa..'];
const SEAL_COLORS = {
  red: { a: '#5e0f1f', b: '#e8334f', c: '#ffb3c0' },
  gold: { a: '#6b4a12', b: '#e0a83a', c: '#fff1a8' },
  blue: { a: '#0e2a66', b: '#2f6fe0', c: '#b8d4ff' },
} as const;

export function SealMark({ seal, className = '' }: { seal: NonNullable<Card['seal']>; className?: string }) {
  const c = SEAL_COLORS[seal];
  return (
    <svg className={`pc-seal pc-seal-${seal} ${className}`} viewBox="0 0 7 7" shapeRendering="crispEdges" aria-hidden>
      {SEAL_GRID.flatMap((row, y) =>
        [...row].map((ch, x) =>
          ch === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={c[ch as 'a' | 'b' | 'c']} />,
        ),
      )}
    </svg>
  );
}

export function CardBack() {
  return (
    <div className="pc-back">
      <ArtImage
        path={ART_PATHS.cardBack}
        alt=""
        className="pc-back-img"
        fallback={
          <svg viewBox="0 0 60 90" className="pc-back-svg" aria-hidden>
            <defs>
              <pattern id="lattice" width="10" height="10" patternUnits="userSpaceOnUse">
                <path d="M0 5 L5 0 L10 5 L5 10 Z" fill="none" stroke="#d9a441" strokeWidth="0.7" />
              </pattern>
            </defs>
            <rect width="60" height="90" rx="4" fill="#0d3534" />
            <rect x="3" y="3" width="54" height="84" rx="3" fill="url(#lattice)" stroke="#d9a441" strokeWidth="1" />
            <path d="M30 30 L42 45 L30 60 L18 45 Z" fill="#b0172f" stroke="#ffd36b" strokeWidth="1" />
            <circle cx="30" cy="45" r="4" fill="#ffd36b" />
          </svg>
        }
      />
    </div>
  );
}
