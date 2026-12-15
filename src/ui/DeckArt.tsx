import type { ReactElement } from 'react';
import type { StartDeckId } from '../core/decks';
import { MiniPixelCard, PAL, Sprite, type Grid } from './pixel';

/**
 * Pixel-art card backs for the starting decks. Drawn on the same 60×90 canvas
 * and palette as the Wild Cards, so the deck picker matches the rest of the game.
 */
interface BackTheme {
  /** Body colour of the card back. */
  body: string;
  /** Lattice / trim colour. */
  lattice: string;
  /** Inner border colour. */
  trim: string;
  /** Medallion paper. */
  medal: string;
}

export const DECK_THEMES: Record<StartDeckId, BackTheme> = {
  standard: { body: PAL.K, lattice: PAL.T, trim: PAL.t, medal: PAL.C },
  red: { body: '#7a1622', lattice: PAL.R, trim: PAL.r, medal: PAL.C },
  gold: { body: '#8a5a12', lattice: '#b07a1e', trim: PAL.g, medal: '#fff1c4' },
  half: { body: '#3f2770', lattice: '#5d3f9c', trim: PAL.p, medal: PAL.C },
  ghost: { body: '#232a3a', lattice: '#36405a', trim: PAL.s, medal: '#e4ecf3' },
};

const SPADE: Grid = [
  '......N......',
  '.....NkN.....',
  '....NkkkN....',
  '...NkkkkkN...',
  '..NkkkkkkkN..',
  '.NkWkkkkkKKN.',
  'NkWkkkkkkkKKN',
  'NkkkkkkkkkKKN',
  'NkkkkNkNkKKKN',
  '.NNNNNkNNNNN.',
  '....NNkNN....',
  '...NkkkKKN...',
  '...NNNNNNN...',
];

const HEART: Grid = [
  '..NNN...NNN..',
  '.NrrrN.NrrRN.',
  'NrWWrrNrrrRRN',
  'NrWrrrrrrrRRN',
  'NrrrrrrrrrRRN',
  'NrrrrrrrrRRRN',
  '.NrrrrrrrRRN.',
  '..NrrrrrRRN..',
  '...NrrrRRN...',
  '....NrRRN....',
  '.....NRN.....',
  '......N......',
];

const COIN: Grid = [
  '....NNNNN....',
  '..NNgggggNN..',
  '.NggWggNgggN.',
  '.NgWNNNNNNgN.',
  'NggNggNgggGGN',
  'NggNggNgggGGN',
  'NgggNNNNNgGGN',
  'NgggggNggNGGN',
  'NgggggNggNGGN',
  '.NgNNNNNNGGN.',
  '.NggggNgGGGN.',
  '..NNGGGGGNN..',
  '....NNNNN....',
];

const GHOST: Grid = [
  '....NNNNN....',
  '..NNWWWWWNN..',
  '.NWWWWWWWWsN.',
  '.NWWWWWWWWsN.',
  'NWWNNWWNNWWsN',
  'NWWNNWWNNWWsN',
  'NWWWWWWWWWWsN',
  'NWWWWNNNWWWsN',
  'NWWWWWWWWWWsN',
  'NWWWWWWWWWssN',
  'NWsWWWsWWWssN',
  'NsNsWsNsWsNsN',
  '.N.NsN.NsN.N.',
];

const MOON: Grid = ['.ss.', 'ss..', 's...', 'ss..', '.ss.'];

/** A small 3-pixel plus, the lattice motif. */
function Lattice({ color, step = 8 }: { color: string; step?: number }) {
  const dots: ReactElement[] = [];
  let row = 0;
  for (let y = 9; y <= 82; y += step / 2, row++) {
    const off = row % 2 === 0 ? 0 : step / 2;
    for (let x = 9 + off; x <= 51; x += step) {
      dots.push(
        <g key={`${x}-${y}`}>
          <rect x={x - 1} y={y} width={3} height={1} fill={color} />
          <rect x={x} y={y - 1} width={1} height={3} fill={color} />
        </g>,
      );
    }
  }
  return <g>{dots}</g>;
}

/** Pixel diamond (|dx|+|dy| <= r) centred on (cx, cy). */
function Diamond({ cx, cy, r, fill }: { cx: number; cy: number; r: number; fill: string }) {
  const rows: ReactElement[] = [];
  for (let dy = -r; dy <= r; dy++) {
    const half = r - Math.abs(dy);
    rows.push(<rect key={dy} x={cx - half} y={cy + dy} width={half * 2 + 1} height={1} fill={fill} />);
  }
  return <g>{rows}</g>;
}

function Emblem({ id, theme }: { id: StartDeckId; theme: BackTheme }) {
  switch (id) {
    case 'standard':
      return <Sprite grid={SPADE} x={24} y={39} colors={{ k: PAL.T, K: PAL.K }} />;
    case 'red':
      return <Sprite grid={HEART} x={24} y={39} />;
    case 'gold':
      return <Sprite grid={COIN} x={24} y={39} />;
    case 'half':
      return (
        <g>
          <g transform="rotate(-12 25 53)">
            <MiniPixelCard rank={14} suit="S" x={20} y={38} />
          </g>
          <g transform="rotate(12 35 53)">
            <MiniPixelCard rank={14} suit="H" x={29} y={38} />
          </g>
        </g>
      );
    case 'ghost':
      return (
        <g>
          <Sprite grid={GHOST} x={24} y={39} colors={{ s: theme.trim }} />
        </g>
      );
  }
}

/** Corner pips in the trim band: suits for the classic decks, motifs for the rest. */
function Corners({ id, theme }: { id: StartDeckId; theme: BackTheme }) {
  const c = theme.trim;
  const spots: [number, number][] = [
    [8, 8],
    [49, 8],
    [8, 79],
    [49, 79],
  ];
  if (id === 'ghost') {
    return (
      <g>
        <Sprite grid={MOON} x={8} y={7} colors={{ s: PAL.W }} />
        <Sprite grid={MOON} x={49} y={77} colors={{ s: PAL.W }} />
      </g>
    );
  }
  return (
    <g>
      {spots.map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <rect x={x} y={y + 1} width={3} height={1} fill={c} />
          <rect x={x + 1} y={y} width={1} height={3} fill={c} />
        </g>
      ))}
    </g>
  );
}

/** The back of a starting deck: navy frame, coloured lattice body, emblem medallion. */
export function DeckBackArt({ id, className }: { id: StartDeckId; className?: string }) {
  const t = DECK_THEMES[id];
  return (
    <svg className={className} viewBox="0 0 60 90" shapeRendering="crispEdges" aria-hidden>
      <rect width="60" height="90" fill={PAL.N} />
      <rect x="2" y="2" width="56" height="86" fill={t.trim} />
      <rect x="3" y="3" width="54" height="84" fill={PAL.N} />
      <rect x="4" y="4" width="52" height="82" fill={t.body} />
      {id === 'half' && <rect x="30" y="4" width="26" height="82" fill="#5a1f4e" />}
      <Lattice color={t.lattice} />
      {/* Inner rule */}
      <rect x="6" y="6" width="48" height="1" fill={t.trim} opacity="0.55" />
      <rect x="6" y="83" width="48" height="1" fill={t.trim} opacity="0.55" />
      <rect x="6" y="6" width="1" height="78" fill={t.trim} opacity="0.55" />
      <rect x="53" y="6" width="1" height="78" fill={t.trim} opacity="0.55" />
      <Corners id={id} theme={t} />
      {/* Medallion */}
      <Diamond cx={30} cy={45} r={21} fill={PAL.N} />
      <Diamond cx={30} cy={45} r={19} fill={t.trim} />
      <Diamond cx={30} cy={45} r={18} fill={PAL.N} />
      <Diamond cx={30} cy={45} r={17} fill={t.medal} />
      <Emblem id={id} theme={t} />
      {/* Top-left sheen */}
      <rect x="4" y="4" width="52" height="1" fill="rgba(255,255,255,0.18)" />
      <rect x="4" y="4" width="1" height="82" fill="rgba(255,255,255,0.12)" />
    </svg>
  );
}
