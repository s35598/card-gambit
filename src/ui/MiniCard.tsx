import { indexToCard, isRed, rankLabel, rankName, SUIT_NAME } from '../core/cards';
import { SuitIcon } from './SuitIcon';
import { t } from '../i18n/lang';

interface MiniCardProps {
  /** Card index 0..51. */
  card: number;
  className?: string;
}

/** Tiny rank-and-suit chip for lists of cards (outs, examples, picker cells). */
export function MiniCard({ card, className = '' }: MiniCardProps) {
  const c = indexToCard(card);
  return (
    <span
      className={`mini-card ${isRed(c.suit) ? 'mini-red' : 'mini-black'} suit-${c.suit} ${className}`}
      role="img"
      aria-label={t('{rank} of {suit}', { rank: rankName(c.rank), suit: SUIT_NAME[c.suit] })}
    >
      <span className="mini-rank">{rankLabel(c.rank)}</span>
      <SuitIcon suit={c.suit} className="mini-suit" />
    </span>
  );
}
