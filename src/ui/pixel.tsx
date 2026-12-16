import type { Rank, Suit } from '../core/cards';
import type { ReactElement, ReactNode } from 'react';

/**
 * Tiny pixel-art kit for the in-game card art (Playbooks, packs, services).
 * Everything draws onto a 60×90 SVG canvas, the same size and palette as the
 * illustrated Wild Card PNGs, so all cards share one look.
 */
export const PAL: Record<string, string> = {
  N: '#1a1d29', // navy ink / frame
  C: '#f2e2bf', // cream paper
  W: '#fff6e0', // highlight
  R: '#b0222f', // crimson
  r: '#e0485a', // light crimson
  T: '#24807f', // teal
  t: '#4cc2b2', // light teal
  K: '#14504e', // deep teal
  G: '#e0a83a', // gold
  g: '#f7d575', // light gold
  B: '#1d5fc4', // diamond blue
  E: '#1f7a3c', // club green
  S: '#8b96a3', // steel
  s: '#c9d2da', // light steel
  P: '#8f5bd6', // violet
  p: '#c9a6ff', // light violet
  D: '#5c3a12', // dark brown
};

export type Grid = readonly string[];

/** Draws a character grid as merged pixel runs. '.' (and space) is transparent. */
export function Sprite({
  grid,
  x = 0,
  y = 0,
  colors,
}: {
  grid: Grid;
  x?: number;
  y?: number;
  /** Override or extend the palette for this sprite. */
  colors?: Record<string, string>;
}) {
  const rects: ReactElement[] = [];
  grid.forEach((row, ry) => {
    let cx = 0;
    while (cx < row.length) {
      const ch = row[cx];
      if (ch === '.' || ch === ' ') {
        cx++;
        continue;
      }
      let end = cx + 1;
      while (end < row.length && row[end] === ch) end++;
      const fill = colors?.[ch] ?? PAL[ch] ?? ch;
      rects.push(<rect key={`${ry}-${cx}`} x={x + cx} y={y + ry} width={end - cx} height={1} fill={fill} />);
      cx = end;
    }
  });
  return <g>{rects}</g>;
}

export function gridSize(grid: Grid): { w: number; h: number } {
  return { w: Math.max(...grid.map((r) => r.length)), h: grid.length };
}

/** The shared card blank: navy frame, cream paper, corner rivets (matches the Wild Card PNGs). */
export function CardCanvas({ children, paper = PAL.C, className }: { children?: ReactNode; paper?: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 60 90" shapeRendering="crispEdges" aria-hidden>
      <rect width="60" height="90" fill={PAL.N} />
      <rect x="2" y="2" width="56" height="86" fill={paper} />
      <rect x="3" y="3" width="2" height="2" fill={PAL.N} />
      <rect x="55" y="3" width="2" height="2" fill={PAL.N} />
      <rect x="3" y="85" width="2" height="2" fill={PAL.N} />
      <rect x="55" y="85" width="2" height="2" fill={PAL.N} />
      {children}
    </svg>
  );
}

/* ---------- 3×5 pixel font for card ranks ---------- */
const FONT: Record<string, Grid> = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'],
  K: ['#.#', '##.', '#..', '##.', '#.#'],
  Q: ['.#.', '#.#', '#.#', '##.', '.##'],
  J: ['..#', '..#', '..#', '#.#', '.#.'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
  '2': ['##.', '..#', '.#.', '#..', '###'],
  '3': ['##.', '..#', '.#.', '..#', '##.'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '##.', '..#', '##.'],
  '6': ['.##', '#..', '###', '#.#', '###'],
  '7': ['###', '..#', '.#.', '.#.', '.#.'],
  '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '##.'],
};

const RANK_CH: Record<Rank, string> = {
  2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: 'T', 11: 'J', 12: 'Q', 13: 'K', 14: 'A',
};

/* ---------- 5×5 suit pips ---------- */
const PIP: Record<Suit, Grid> = {
  H: ['#.#.#', '#####', '#####', '.###.', '..#..'],
  D: ['..#..', '.###.', '#####', '.###.', '..#..'],
  S: ['..#..', '.###.', '#####', '#####', '.#.#.'],
  C: ['.###.', '.###.', '#####', '#####', '..#..'],
};
export const SUIT_INK: Record<Suit, string> = { H: PAL.R, D: PAL.B, S: PAL.N, C: PAL.E };

function recolor(grid: Grid, color: string): { grid: Grid; colors: Record<string, string> } {
  return { grid, colors: { '#': color } };
}

/** An 11×15 pixel playing card (navy outline, white face, rank + pip). */
export function MiniPixelCard({ rank, suit, x, y, face = PAL.W }: { rank: Rank; suit: Suit; x: number; y: number; face?: string }) {
  const ink = SUIT_INK[suit];
  const r = recolor(FONT[RANK_CH[rank]], ink);
  const p = recolor(PIP[suit], ink);
  return (
    <g>
      <rect x={x} y={y} width={11} height={15} fill={PAL.N} />
      <rect x={x + 1} y={y + 1} width={9} height={13} fill={face} />
      <Sprite grid={r.grid} colors={r.colors} x={x + 2} y={y + 2} />
      <Sprite grid={p.grid} colors={p.colors} x={x + 4} y={y + 8} />
      <rect x={x + 1} y={y + 14} width={10} height={1} fill={PAL.N} />
      <rect x={x + 11} y={y + 1} width={1} height={14} fill="rgba(26,29,41,0.35)" />
    </g>
  );
}

/** A 20×28 pixel playing card used on service art; `tint` paints the enhancement. */
export function BigPixelCard({
  rank,
  suit,
  x,
  y,
  face = PAL.W,
  trim,
}: {
  rank: Rank;
  suit: Suit;
  x: number;
  y: number;
  face?: string;
  trim?: string;
}) {
  const ink = SUIT_INK[suit];
  const r = recolor(FONT[RANK_CH[rank]], ink);
  const p = recolor(PIP[suit], ink);
  return (
    <g>
      <rect x={x + 1} y={y + 1} width={20} height={28} fill="rgba(26,29,41,0.35)" />
      <rect x={x} y={y} width={20} height={28} fill={PAL.N} />
      <rect x={x + 1} y={y + 1} width={18} height={26} fill={face} />
      {trim && <rect x={x + 2} y={y + 2} width={16} height={24} fill="none" stroke={trim} strokeWidth={1} transform="translate(0.5 0.5)" />}
      <Sprite grid={r.grid} colors={r.colors} x={x + 3} y={y + 3} />
      <g transform={`translate(${x + 5} ${y + 9}) scale(2)`}>
        <Sprite grid={p.grid} colors={p.colors} />
      </g>
    </g>
  );
}

/* ---------- 11×11 icons ---------- */
export const ICONS: Record<string, Grid> = {
  brush: [
    '........NN.',
    '.......NsSN',
    '......NsSN.',
    '.....NsSN..',
    '....NDDN...',
    '...NDDN....',
    '..NppN.....',
    '.NpPPN.....',
    'NpPPN......',
    'NPPN.......',
    '.NN........',
  ],
  ladder: [
    'ND.....DN..',
    'NDNNNNNDN..',
    'NDgggggDN..',
    'ND.....DN..',
    'NDNNNNNDN..',
    'NDgggggDN..',
    'ND.....DN..',
    'NDNNNNNDN..',
    'NDgggggDN..',
    'ND.....DN..',
    'NN.....NN..',
  ],
  mirror: [
    '...NNNNN...',
    '..NGGGGGN..',
    '.NGWttttGN.',
    '.NGWtttTGN.',
    '.NGttttTGN.',
    '.NGtttTTGN.',
    '..NGGGGGN..',
    '...NNGNN...',
    '....NGN....',
    '...NGGGN...',
    '..NNNNNNN..',
  ],
  flame: [
    '.....N.....',
    '....NrN....',
    '...NrrN....',
    '...NrgrN...',
    '..NrrgrrN..',
    '.NrrgggrN..',
    '.NrgggWgrN.',
    'NrrgWWWgrN.',
    'NrgWWWWgrrN',
    '.NrgWWWgrN.',
    '..NNNNNNN..',
  ],
  purse: [
    '...NNNNN...',
    '....NGN....',
    '...NDDDN...',
    '..NDgggDN..',
    '.NDggNggDN.',
    'NDggNNNggDN',
    'NDgggNgggDN',
    'NDggNNNggDN',
    'NDgggNgggDN',
    '.NDgggggDN.',
    '..NNNNNNN..',
  ],
  drop: [
    '.....N.....',
    '....NtN....',
    '....NtN....',
    '...NtttN...',
    '..NWttttN..',
    '..NWttttN..',
    '.NWtttttTN.',
    '.NttttttTN.',
    '.NtttttTTN.',
    '..NTTTTTN..',
    '...NNNNN...',
  ],
  star: [
    '.....N.....',
    '....NgN....',
    '....NgN....',
    'NNNNNgNNNNN',
    '.NggggggGN.',
    '..NggggGN..',
    '..NggGGGN..',
    '.NgGNNNGGN.',
    '.NGN...NGN.',
    '.NN.....NN.',
    '...........',
  ],
  spade: [
    '.....N.....',
    '....NWN....',
    '...NWWWN...',
    '..NWWWWWN..',
    '.NWWWWWWWN.',
    'NWWWWWWWWWN',
    'NWWWWWWWWWN',
    '.NWWNWNWWN.',
    '..NN.W.NN..',
    '....NWN....',
    '...NNNNN...',
  ],
  book: [
    '...........',
    '.NNN...NNN.',
    'NWWWN.NWWWN',
    'NWSSWNWSSWN',
    'NWWWWNWWWWN',
    'NWSSWNWSSWN',
    'NWWWWNWWWWN',
    'NWSSWNWSSWN',
    'NWWWWNWWWWN',
    '.NNNNNNNNN.',
    '...........',
  ],
  gem: [
    '...........',
    '...NNNNN...',
    '..NWttttN..',
    '.NWtttttTN.',
    'NNNNNNNNNNN',
    '.NtttttTTN.',
    '..NttttTN..',
    '...NtTTN...',
    '....NTN....',
    '.....N.....',
    '...........',
  ],
  scissors: [
    'NN.......NN',
    'NsN.....NsN',
    '.NsN...NsN.',
    '..NsN.NsN..',
    '...NsNsN...',
    '....NGN....',
    '...NRNRN...',
    '..NR.N.RN..',
    '.NRR...RRN.',
    '.NRR...RRN.',
    '..NN...NN..',
  ],
  copy: [
    'NNNNNNN....',
    'NWWWWWN....',
    'NWNNNNNNN..',
    'NWNWWWWWN..',
    'NWNWWWWWN..',
    'NNNWWWWWN..',
    '..NWWWWWN.N',
    '..NWWWWWNNN',
    '..NNNNNNNNN',
    '.......NNN.',
    '........N..',
  ],
  sparkle: [
    '.....N.....',
    '....NgN....',
    '....NgN....',
    '...NggGN...',
    'NNNggWgGNNN',
    'NgggWWWgggN',
    'NNNGgWgGNNN',
    '...NGgGN...',
    '....NGN....',
    '....NGN....',
    '.....N.....',
  ],
  bolt: [
    '.....NNNN..',
    '....NgggN..',
    '...NggGN...',
    '..NggGN....',
    '.NggGNNNN..',
    'NgggggggN..',
    'NNNNNgGN...',
    '...NgGN....',
    '..NgGN.....',
    '.NGN.......',
    '.NN........',
  ],
  pen: [
    '........NN.',
    '.......NrrN',
    '......NWNrN',
    '.....NWtN..',
    '....NWtN...',
    '...NWtN....',
    '..NWtN.....',
    '.NGtN......',
    '.NGN.......',
    'NNN........',
    '...........',
  ],
  lens: [
    '..NNNNN....',
    '.NtWWttN...',
    'NtWttttTN..',
    'NtWttttTN..',
    'NttttttTN..',
    'NtttttTTN..',
    '.NTTTTTN...',
    '..NNNNNGN..',
    '.......NGN.',
    '........NGN',
    '.........NN',
  ],
  leaf: [
    '......NNNN.',
    '....NNgggN.',
    '...NgggGGN.',
    '..NgggGGGN.',
    '.NggGGGGN..',
    '.NgGGGGN...',
    'NgGGGNN....',
    'NGGNN......',
    'NNN........',
    'N..........',
    '...........',
  ],
  prism: [
    '.....N.....',
    '....NWN....',
    '....NWN....',
    '...NWpPN...',
    '...NWpPN...',
    '..NWppPPN..',
    '..NrrtgGN..',
    '.NrrrttgGN.',
    '.NrrttggGN.',
    'NNNNNNNNNNN',
    '...........',
  ],
  plate: [
    'NNNNNNNNNNN',
    'NsWsssssSSN',
    'NWsssssssSN',
    'NsssNssSSSN',
    'NssssssssSN',
    'NsssssssSSN',
    'NssssssNSSN',
    'NssssssssSN',
    'NsSSSSSSSSN',
    'NNNNNNNNNNN',
    '...........',
  ],
};
