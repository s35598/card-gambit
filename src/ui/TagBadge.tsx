import type { CSSProperties } from 'react';
import { TAGS, type TagId } from '../core/tags';
import { useCardTip } from './CardTip';
import { PAL, Sprite, type Grid } from './pixel';
import { TagTip } from './tips';

/** 7×7 glyphs drawn on the tag's label. */
const GLYPHS: Record<TagId, Grid> = {
  windfall: ['...N...', '.NNNNN.', 'NN.N...', '.NNNNN.', '...N.NN', '.NNNNN.', '...N...'],
  sale: ['NN...N.', 'NN..N..', '...N...', '..N....', '.N...NN', 'N....NN', '.......'],
  joker_pack: ['...N...', '..NNN..', 'NNNNNNN', '.NNNNN.', '..NNN..', '.NN.NN.', 'NN...NN'],
  arcana_pack: ['..NNN..', '.NN....', 'NN.....', 'NN.....', 'NN.....', '.NN....', '..NNN..'],
  rare_wild: ['N..N..N', 'NN.N.NN', 'NNNNNNN', 'NNNNNNN', '.NNNNN.', '.......', '.NNNNN.'],
  free_rerolls: ['..NNNN.', '.N...NN', 'N...NNN', 'N......', 'N.....N', '.N...N.', '..NNN..'],
  overtime: ['...N...', '...N...', '...N...', 'NNNNNNN', '...N...', '...N...', '...N...'],
  scholar: ['.NN.NN.', 'N..N..N', 'N..N..N', 'N..N..N', 'N..N..N', 'NNNNNNN', '.......'],
};

/** A pixel luggage tag (24×16) in the tag's colour with its glyph, plus a hover / long-press tip. */
export function TagBadge({ id, size = 40, className = '', tip = true }: { id: TagId; size?: number; className?: string; tip?: boolean }) {
  const tag = TAGS[id];
  const handlers = useCardTip(tip ? () => <TagTip id={id} /> : null, 'gold');
  return (
    <span
      className={`tag-badge ${className}`}
      style={{ '--tag': tag.color, width: size, height: (size * 2) / 3 } as CSSProperties}
      role="img"
      aria-label={tag.name}
      {...(tip ? handlers : {})}
    >
      <svg viewBox="0 0 24 16" shapeRendering="crispEdges" aria-hidden>
        {/* Outline: notched left end, square right end */}
        <rect x="5" y="0" width="19" height="16" fill={PAL.N} />
        <rect x="3" y="2" width="2" height="12" fill={PAL.N} />
        <rect x="1" y="4" width="2" height="8" fill={PAL.N} />
        {/* Body */}
        <rect x="5" y="1" width="18" height="14" fill={tag.color} />
        <rect x="3" y="3" width="2" height="10" fill={tag.color} />
        <rect x="2" y="5" width="1" height="6" fill={tag.color} />
        {/* Shine + shade */}
        <rect x="6" y="2" width="16" height="1" fill="rgba(255,255,255,0.4)" />
        <rect x="5" y="13" width="18" height="2" fill="rgba(0,0,0,0.22)" />
        {/* Eyelet */}
        <rect x="4" y="7" width="3" height="2" fill={PAL.N} />
        <rect x="5" y="7" width="1" height="2" fill={PAL.C} />
        {/* Label panel */}
        <rect x="9" y="3" width="13" height="10" fill={PAL.C} />
        <rect x="9" y="12" width="13" height="1" fill="rgba(0,0,0,0.15)" />
        <Sprite grid={GLYPHS[id]} x={12} y={4} />
      </svg>
    </span>
  );
}
