import type { CSSProperties } from 'react';
import { HAND_COLORS, HAND_INFO, type HandType } from '../core/hands';
import { consumableText, playbookType } from '../core/shop';
import type { ConsumableId } from '../core/types';
import { RichText } from './RichText';

export interface PlaybookCardProps {
  id: ConsumableId;
  /** Current hand level (shown on the card). */
  level?: number;
  price?: number;
  featured?: boolean;
  compact?: boolean;
  className?: string;
  style?: CSSProperties;
  onClick?: () => void;
  showTip?: boolean;
}

export function PlaybookCard({
  id,
  level = 1,
  price,
  featured,
  compact,
  className = '',
  style,
  onClick,
  showTip = false,
}: PlaybookCardProps) {
  const type = playbookType(id);
  const info = HAND_INFO[type];
  const colors = HAND_COLORS[type];
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      className={`playbook-card-view hand-${type} ${featured ? 'featured' : ''} ${compact ? 'compact' : ''} ${onClick ? 'clickable' : ''} ${className}`}
      style={{ '--pb-ink': colors.ink, '--pb-glow': colors.glow, ...style } as CSSProperties}
      onClick={onClick}
      aria-label={`${info.name} Playbook, level ${level}`}
    >
      <div className="pb-frame">
        <div className="pb-ribbon">Playbook</div>
        <div className="pb-icon" aria-hidden>
          {colors.icon}
        </div>
        <div className="pb-hand pixel">{info.name}</div>
        <div className="pb-level">Lv.{level}</div>
        {price !== undefined && <div className="wc-price">${price}</div>}
        {featured && <div className="pb-featured">Ante Special</div>}
      </div>
      {showTip && (
        <div className="wc-tip" role="tooltip">
          <div className="wc-tip-name">{info.name} Playbook</div>
          <div className="wc-tip-rarity">Hand upgrade</div>
          <div className="wc-tip-text">
            <RichText text={consumableText(id)} />
          </div>
        </div>
      )}
    </Tag>
  );
}

export function playbookHandType(id: ConsumableId): HandType {
  return playbookType(id);
}
