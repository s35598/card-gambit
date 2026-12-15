import type { CSSProperties } from 'react';
import { PACKS } from '../core/packs';
import type { PackId } from '../core/types';

export function PackCard({
  id,
  price,
  featured,
  className = '',
}: {
  id: PackId;
  price?: number;
  featured?: boolean;
  className?: string;
}) {
  const pack = PACKS[id];
  const [a, b] = pack.colors;
  return (
    <div
      className={`pack-card size-${pack.size} family-${pack.family} ${featured ? 'featured' : ''} ${className}`}
      style={{ '--pack-a': a, '--pack-b': b } as CSSProperties}
      aria-label={pack.name}
    >
      <div className="pack-seal" aria-hidden>
        {pack.size === 'mega' ? 'MEGA' : pack.size === 'jumbo' ? 'JUMBO' : 'PACK'}
      </div>
      <div className="pack-glyph" aria-hidden>
        {pack.glyph}
      </div>
      <div className="pack-title pixel">{pack.name}</div>
      <div className="pack-sub">
        {pack.picks} of {pack.options}
      </div>
      {price !== undefined && <div className="wc-price">${price}</div>}
    </div>
  );
}
