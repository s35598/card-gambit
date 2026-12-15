import type { Suit } from '../core/cards';

/** 9x9 pixel-art suit glyphs, rendered as crisp SVG paths. */
const BITMAPS: Record<Suit, string[]> = {
  H: [
    '.XX...XX.',
    'XXXX.XXXX',
    'XXXXXXXXX',
    'XXXXXXXXX',
    '.XXXXXXX.',
    '..XXXXX..',
    '...XXX...',
    '....X....',
    '.........',
  ],
  D: [
    '....X....',
    '...XXX...',
    '..XXXXX..',
    '.XXXXXXX.',
    'XXXXXXXXX',
    '.XXXXXXX.',
    '..XXXXX..',
    '...XXX...',
    '....X....',
  ],
  S: [
    '....X....',
    '...XXX...',
    '..XXXXX..',
    '.XXXXXXX.',
    'XXXXXXXXX',
    'XXXXXXXXX',
    '.XX.X.XX.',
    '....X....',
    '...XXX...',
  ],
  C: [
    '...XXX...',
    '..XXXXX..',
    '...XXX...',
    '.XX.X.XX.',
    'XXXXXXXXX',
    '.XX.X.XX.',
    '....X....',
    '...XXX...',
    '.........',
  ],
};

function bitmapToPath(rows: string[]): string {
  let d = '';
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (row[x] !== 'X') {
        x++;
        continue;
      }
      let len = 0;
      while (row[x + len] === 'X') len++;
      d += `M${x} ${y}h${len}v1h-${len}z`;
      x += len;
    }
  });
  return d;
}

const PATHS: Record<Suit, string> = {
  H: bitmapToPath(BITMAPS.H),
  D: bitmapToPath(BITMAPS.D),
  S: bitmapToPath(BITMAPS.S),
  C: bitmapToPath(BITMAPS.C),
};

interface SuitIconProps {
  suit: Suit;
  className?: string;
  style?: React.CSSProperties;
  title?: string;
}

export function SuitIcon({ suit, className, style, title }: SuitIconProps) {
  return (
    <svg
      className={className}
      style={style}
      viewBox="0 0 9 9"
      shapeRendering="crispEdges"
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
    >
      {title && <title>{title}</title>}
      <path d={PATHS[suit]} fill="currentColor" />
    </svg>
  );
}
