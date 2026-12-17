import type { CSSProperties, ReactNode } from 'react';
import { ENHANCEMENT_INFO, parseCards, type Enhancement, type Rank, type Seal, type Suit } from '../core/cards';
import { SEAL_INFO } from '../core/editions';
import { HAND_COLORS, HAND_INFO } from '../core/hands';
import { PACKS } from '../core/packs';
import { isPlaybook, playbookType, SERVICES } from '../core/shop';
import { tarotOf, type TarotDef, type TarotId } from '../core/tarot';
import type { ConsumableId, PackFamily, PackId, ServiceId } from '../core/types';
import { useCardTip, type TipTone } from './CardTip';
import { BigPixelCard, CardCanvas, ICONS, MiniPixelCard, PAL, Sprite, type Grid } from './pixel';
import { EnhancementTip, PackTip, PlaybookTip, ServiceTip, TarotTip } from './tips';
import { t } from '../i18n/lang';

/**
 * Playbooks, booster packs, deck services and enhancement picks all use the
 * Wild Card frame (.wc / .wc-frame / .wc-name), with pixel art drawn on the
 * same 60×90 cream card, so every card in the game shares one look.
 */
interface GoodsFrameProps {
  kind: string;
  edge: string;
  glow: string;
  art: ReactNode;
  name: string;
  sub?: string;
  badge?: ReactNode;
  price?: number;
  featured?: boolean;
  compact?: boolean;
  className?: string;
  style?: CSSProperties;
  ariaLabel: string;
  tip?: (() => ReactNode) | null;
  tipTone?: TipTone;
}

function GoodsFrame({
  kind,
  edge,
  glow,
  art,
  name,
  sub,
  badge,
  price,
  featured,
  compact,
  className = '',
  style,
  ariaLabel,
  tip = null,
  tipTone = 'gold',
}: GoodsFrameProps) {
  const tipHandlers = useCardTip(tip, tipTone);
  return (
    <div
      className={`wc goods goods-${kind} ${featured ? 'goods-featured' : ''} ${compact ? 'compact' : ''} ${className}`}
      style={{ '--wc-edge': edge, '--wc-glow': glow, ...style } as CSSProperties}
      role="img"
      aria-label={ariaLabel}
      {...(tip ? tipHandlers : {})}
    >
      <div className="wc-body">
        <div className="wc-frame">
          {art}
          {badge && <div className="goods-badge">{badge}</div>}
          <div className="wc-name">
            {name}
            {sub && <span className="goods-sub">{sub}</span>}
          </div>
          {price !== undefined && <div className="wc-price">${price}</div>}
          {featured && <div className="goods-foil" aria-hidden />}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Playbook ---------------- */

function PlaybookArt({ id }: { id: ConsumableId }) {
  const type = playbookType(id);
  const glow = HAND_COLORS[type].glow;
  const cards = parseCards(HAND_INFO[type].example).slice(0, 5);
  const n = cards.length;
  const step = n >= 5 ? 8 : n === 4 ? 9 : 10;
  const width = 11 + step * (n - 1);
  const x0 = Math.round(30 - width / 2);
  const mid = (n - 1) / 2;
  return (
    <CardCanvas className="wc-img">
      {/* Felt table */}
      <rect x="7" y="22" width="46" height="34" fill={PAL.N} />
      <rect x="8" y="23" width="44" height="32" fill={PAL.K} />
      <rect x="9" y="24" width="42" height="30" fill={PAL.T} />
      <rect x="9" y="24" width="42" height="1" fill={PAL.t} />
      {/* Hand-colour bookmark ribbon */}
      <rect x="24" y="5" width="12" height="13" fill={PAL.N} />
      <rect x="25" y="5" width="10" height="11" fill={glow} />
      <rect x="25" y="5" width="2" height="11" fill="rgba(255,255,255,0.35)" />
      <rect x="25" y="16" width="3" height="1" fill={glow} />
      <rect x="32" y="16" width="3" height="1" fill={glow} />
      <Sprite grid={ICONS.book} x={24} y={7} colors={{ W: PAL.W, S: glow }} />
      {cards.map((c, i) => (
        <MiniPixelCard
          key={i}
          rank={c.rank}
          suit={c.suit}
          x={x0 + i * step}
          y={31 + Math.round(Math.abs(i - mid) * 1.5)}
        />
      ))}
      {/* Gold rule under the table */}
      <rect x="12" y="58" width="36" height="2" fill={PAL.G} />
      <rect x="12" y="60" width="36" height="1" fill={PAL.N} />
    </CardCanvas>
  );
}

export interface PlaybookCardProps {
  id: ConsumableId;
  /** Current hand level (shown on the card). */
  level?: number;
  price?: number;
  featured?: boolean;
  compact?: boolean;
  className?: string;
  style?: CSSProperties;
  /** Hover / long-press tooltip. */
  tip?: boolean;
}

export function PlaybookCard({ id, level = 1, price, featured, compact, className, style, tip }: PlaybookCardProps) {
  const type = playbookType(id);
  const colors = HAND_COLORS[type];
  return (
    <GoodsFrame
      kind="playbook"
      edge={colors.glow}
      glow={`color-mix(in srgb, ${colors.glow} 45%, transparent)`}
      art={<PlaybookArt id={id} />}
      name={HAND_INFO[type].name}
      sub={t('Playbook')}
      badge={`${t('Lv.')}${level}`}
      price={price}
      featured={featured}
      compact={compact}
      className={className}
      style={style}
      ariaLabel={t('{hand} Playbook, level {n}', { hand: HAND_INFO[type].name, n: level })}
      tip={tip ? () => <PlaybookTip id={id} level={level} /> : null}
      tipTone="violet"
    />
  );
}

/* ---------------- Tarot ---------------- */

const TAROT_ICON: Record<TarotId, keyof typeof ICONS> = {
  the_smith: 'plate',
  the_alchemist: 'leaf',
  the_lantern: 'lens',
  the_spark: 'bolt',
  the_painter: 'brush',
  the_ladder: 'ladder',
  the_mirror: 'mirror',
  the_pyre: 'flame',
  the_purse: 'purse',
  the_well: 'drop',
};

/** Night-sky arch under a numeral plaque, with a crescent, stars and a big emblem. */
function TarotArt({ def }: { def: TarotDef }) {
  const sky = '#241a4a';
  const deep = '#160f30';
  const stars: [number, number][] = [
    [13, 24], [46, 27], [14, 44], [45, 46], [20, 19], [39, 53], [12, 54], [47, 36],
  ];
  return (
    <CardCanvas className="wc-img">
      {/* Gold frame */}
      <rect x="6" y="6" width="48" height="56" fill={PAL.N} />
      <rect x="7" y="7" width="46" height="54" fill={PAL.G} />
      {/* Arched night window */}
      <rect x="9" y="17" width="42" height="42" fill={deep} />
      <rect x="11" y="14" width="38" height="3" fill={deep} />
      <rect x="14" y="12" width="32" height="2" fill={deep} />
      <rect x="10" y="18" width="40" height="40" fill={sky} />
      <rect x="12" y="15" width="36" height="3" fill={sky} />
      <rect x="15" y="13" width="30" height="2" fill={sky} />
      {/* Accent horizon */}
      <rect x="10" y="50" width="40" height="8" fill={def.color} opacity="0.35" />
      <rect x="10" y="50" width="40" height="1" fill={def.color} opacity="0.8" />
      {stars.map(([x, y], i) => (
        <rect key={i} x={x} y={y} width="1" height="1" fill={i % 3 === 0 ? PAL.g : PAL.W} />
      ))}
      {/* Crescent */}
      <rect x="41" y="17" width="4" height="5" fill={PAL.g} />
      <rect x="40" y="18" width="1" height="3" fill={PAL.g} />
      <rect x="42" y="17" width="3" height="4" fill={sky} />
      {/* Emblem halo + icon (11×11 scaled ×2) */}
      <rect x="17" y="24" width="26" height="26" fill={def.color} opacity="0.22" />
      <rect x="19" y="22" width="22" height="30" fill={def.color} opacity="0.12" />
      <g transform="translate(19 26) scale(2)">
        <Sprite grid={ICONS[TAROT_ICON[def.id]]} />
      </g>
      {/* Numeral plaque on the top of the frame */}
      <rect x="19" y="3" width="22" height="9" fill={PAL.N} />
      <rect x="20" y="4" width="20" height="7" fill={PAL.C} />
      <rect x="20" y="10" width="20" height="1" fill={def.color} />
      <text x="30" y="9.5" textAnchor="middle" fontFamily="'Press Start 2P', monospace" fontSize="4" fill={PAL.N}>
        {def.numeral}
      </text>
    </CardCanvas>
  );
}

export interface TarotCardProps {
  def: TarotDef;
  price?: number;
  featured?: boolean;
  compact?: boolean;
  className?: string;
  style?: CSSProperties;
  tip?: boolean;
}

export function TarotCard({ def, price, featured, compact, className, style, tip }: TarotCardProps) {
  return (
    <GoodsFrame
      kind="tarot"
      edge={def.color}
      glow={`color-mix(in srgb, ${def.color} 45%, transparent)`}
      art={<TarotArt def={def} />}
      name={compact ? def.name.replace(/^The /, '') : def.name}
      sub="Tarot"
      price={price}
      featured={featured}
      compact={compact}
      className={className}
      style={style}
      ariaLabel={`${def.name} Tarot`}
      tip={tip ? () => <TarotTip def={def} /> : null}
      tipTone="violet"
    />
  );
}

/** Playbook or Tarot, whichever the consumable id is. */
export function ConsumableCard({
  id,
  handLevels,
  ...rest
}: Omit<PlaybookCardProps, 'level'> & { handLevels: Record<string, number> }) {
  const tarot = tarotOf(id);
  if (tarot) return <TarotCard def={tarot} {...rest} />;
  const level = isPlaybook(id) ? (handLevels[playbookType(id)] ?? 1) : 1;
  return <PlaybookCard id={id} level={level} {...rest} />;
}

/* ---------------- Booster pack ---------------- */

const FAMILY_ICON: Record<PackFamily, { icon: keyof typeof ICONS; colors?: Record<string, string> }> = {
  joker: { icon: 'star' },
  standard: { icon: 'spade' },
  playbook: { icon: 'book', colors: { S: PAL.P } },
  enhancement: { icon: 'gem' },
  arcana: { icon: 'sparkle' },
  upgrade: { icon: 'ladder' },
};

const STAR5 = ['..N..', '.NgN.', 'NgggN', '.NgN.', '..N..'];

function PackArt({ id }: { id: PackId }) {
  const pack = PACKS[id];
  const [a, b] = pack.colors;
  const fam = FAMILY_ICON[pack.family];
  const zig = (y: number, flip: boolean) =>
    Array.from({ length: 18 }, (_, i) => (
      <rect key={`${y}-${i}`} x={12 + i * 2} y={flip ? y + (i % 2) : y + 1 - (i % 2)} width={2} height={1} fill={PAL.N} />
    ));
  const stars = pack.size === 'mega' ? 2 : pack.size === 'jumbo' ? 1 : 0;
  return (
    <CardCanvas className="wc-img">
      {/* Shadow */}
      <rect x="14" y="10" width="36" height="54" fill="rgba(26,29,41,0.25)" />
      {/* Pouch body */}
      <rect x="12" y="8" width="36" height="54" fill={PAL.N} />
      <rect x="13" y="9" width="34" height="52" fill={a} />
      <rect x="13" y="35" width="34" height="26" fill={b} />
      {/* Crimped seals */}
      <rect x="13" y="9" width="34" height="5" fill={PAL.G} />
      <rect x="13" y="56" width="34" height="5" fill={PAL.G} />
      {Array.from({ length: 17 }, (_, i) => (
        <rect key={`c${i}`} x={13 + i * 2} y="10" width="1" height="3" fill={PAL.D} />
      ))}
      {Array.from({ length: 17 }, (_, i) => (
        <rect key={`d${i}`} x={13 + i * 2} y="57" width="1" height="3" fill={PAL.D} />
      ))}
      {zig(7, false)}
      {zig(62, true)}
      {/* Foil shine */}
      <rect x="16" y="16" width="2" height="38" fill="rgba(255,255,255,0.28)" />
      <rect x="19" y="16" width="1" height="38" fill="rgba(255,255,255,0.15)" />
      {/* Emblem: gold diamond */}
      {Array.from({ length: 21 }, (_, i) => {
        const half = 10 - Math.abs(i - 10);
        return <rect key={`e${i}`} x={30 - half - 1} y={25 + i} width={half * 2 + 2} height={1} fill={PAL.N} />;
      })}
      {Array.from({ length: 19 }, (_, i) => {
        const half = 9 - Math.abs(i - 9);
        return <rect key={`f${i}`} x={30 - half} y={26 + i} width={half * 2} height={1} fill={i < 9 ? PAL.g : PAL.G} />;
      })}
      <Sprite grid={ICONS[fam.icon]} x={25} y={30} colors={fam.colors} />
      {Array.from({ length: stars }, (_, i) => (
        <Sprite key={`s${i}`} grid={STAR5} x={40 - i * 6} y={16} />
      ))}
    </CardCanvas>
  );
}

const PACK_EDGE: Record<PackFamily, string> = {
  joker: '#e8334f',
  standard: '#62f0d9',
  playbook: '#c084fc',
  enhancement: '#ffd36b',
  arcana: '#8f5bd6',
  upgrade: '#7ee081',
};

export function PackCard({
  id,
  price,
  featured,
  className,
  tip,
}: {
  id: PackId;
  price?: number;
  featured?: boolean;
  className?: string;
  tip?: boolean;
}) {
  const pack = PACKS[id];
  const edge = PACK_EDGE[pack.family];
  return (
    <GoodsFrame
      kind="pack"
      edge={edge}
      glow={`color-mix(in srgb, ${edge} 45%, transparent)`}
      art={<PackArt id={id} />}
      name={pack.name}
      badge={`${pack.picks}/${pack.options}`}
      price={price}
      featured={featured}
      className={`pack-${pack.size} ${className ?? ''}`}
      ariaLabel={pack.name}
      tip={tip ? () => <PackTip id={id} price={price} /> : null}
    />
  );
}

/* ---------------- Deck services and enhancement picks ---------------- */

export const ENH_PAPER: Record<Enhancement, { face: string; trim: string; icon: keyof typeof ICONS }> = {
  etched: { face: '#d6f2ee', trim: PAL.T, icon: 'pen' },
  charged: { face: '#f9d9dd', trim: PAL.R, icon: 'bolt' },
  crystal: { face: '#e3f8ff', trim: '#5fc3e4', icon: 'lens' },
  gilded: { face: PAL.g, trim: PAL.G, icon: 'leaf' },
  prism: { face: '#eadbff', trim: PAL.P, icon: 'prism' },
  iron: { face: PAL.s, trim: PAL.S, icon: 'plate' },
};

function EnhancedCardArt({ enhancement, rank = 14, suit = 'S', tool }: { enhancement: Enhancement; rank?: Rank; suit?: Suit; tool?: boolean }) {
  const p = ENH_PAPER[enhancement];
  return (
    <CardCanvas className="wc-img">
      {/* Glow halo */}
      <rect x="12" y="12" width="32" height="40" fill={p.trim} opacity="0.18" />
      <rect x="14" y="10" width="28" height="44" fill={p.trim} opacity="0.12" />
      <BigPixelCard rank={rank} suit={suit} x={18} y={16} face={p.face} trim={p.trim} />
      {tool && (
        <g transform="translate(33 37) scale(1.4)">
          <Sprite grid={ICONS[p.icon]} />
        </g>
      )}
      <rect x="12" y="58" width="36" height="2" fill={p.trim} />
      <rect x="12" y="60" width="36" height="1" fill={PAL.N} />
    </CardCanvas>
  );
}

/** 11×11 wax seal with a ribbon tail, recoloured per seal. */
const SEAL_SPRITE: Grid = [
  '...NNNNN...',
  '..NaaaaaN..',
  '.NabbbbbaN.',
  'NabbcccbbaN',
  'NabcbbbcbaN',
  'NabcbbbcbaN',
  'NabbcccbbaN',
  '.NabbbbbaN.',
  '..NaaaaaN..',
  '..NaN.NaN..',
  '..NN...NN..',
];

export const SEAL_ART: Record<Seal, { a: string; b: string; c: string; card: { rank: Rank; suit: Suit } }> = {
  red: { a: '#5e0f1f', b: '#e8334f', c: '#ffb3c0', card: { rank: 13, suit: 'H' } },
  gold: { a: '#6b4a12', b: '#e0a83a', c: '#fff1a8', card: { rank: 12, suit: 'D' } },
  blue: { a: '#0e2a66', b: '#2f6fe0', c: '#b8d4ff', card: { rank: 11, suit: 'S' } },
};

function SealArt({ seal }: { seal: Seal }) {
  const c = SEAL_ART[seal];
  return (
    <CardCanvas className="wc-img">
      <rect x="12" y="12" width="32" height="40" fill={c.b} opacity="0.16" />
      <BigPixelCard rank={c.card.rank} suit={c.card.suit} x={14} y={14} />
      {/* Drips of wax */}
      <rect x="35" y="26" width="2" height="2" fill={c.b} />
      <rect x="40" y="30" width="1" height="2" fill={c.b} />
      <g transform="translate(29 30) scale(1.5)">
        <Sprite grid={SEAL_SPRITE} colors={{ a: c.a, b: c.b, c: c.c }} />
      </g>
      <rect x="12" y="58" width="36" height="2" fill={c.b} />
      <rect x="12" y="60" width="36" height="1" fill={PAL.N} />
    </CardCanvas>
  );
}

function ServiceArt({ id }: { id: ServiceId }) {
  const s = SERVICES[id];
  if (s.enhancement) return <EnhancedCardArt enhancement={s.enhancement} tool />;
  if (s.seal) return <SealArt seal={s.seal} />;
  if (id === 'shredder') {
    return (
      <CardCanvas className="wc-img">
        <BigPixelCard rank={7} suit="H" x={14} y={14} />
        {/* Cut line */}
        {Array.from({ length: 11 }, (_, i) => (
          <rect key={i} x={12 + i * 2} y={28 + (i % 2)} width={1} height={1} fill={PAL.R} />
        ))}
        <g transform="translate(30 33) scale(1.6)">
          <Sprite grid={ICONS.scissors} />
        </g>
        <rect x="12" y="58" width="36" height="2" fill={PAL.R} />
        <rect x="12" y="60" width="36" height="1" fill={PAL.N} />
      </CardCanvas>
    );
  }
  return (
    <CardCanvas className="wc-img">
      <BigPixelCard rank={12} suit="D" x={12} y={12} />
      <BigPixelCard rank={12} suit="D" x={26} y={22} />
      <g transform="translate(8 44) scale(1.2)">
        <Sprite grid={ICONS.copy} />
      </g>
      <rect x="12" y="58" width="36" height="2" fill={PAL.T} />
      <rect x="12" y="60" width="36" height="1" fill={PAL.N} />
    </CardCanvas>
  );
}

function serviceEdge(id: ServiceId): string {
  const s = SERVICES[id];
  if (s.enhancement) return ENHANCEMENT_INFO[s.enhancement].color;
  if (s.seal) return SEAL_INFO[s.seal].color;
  return id === 'shredder' ? '#e8334f' : '#62f0d9';
}

export function ServiceCard({
  id,
  price,
  featured,
  className,
  tip,
}: {
  id: ServiceId;
  price?: number;
  featured?: boolean;
  className?: string;
  tip?: boolean;
}) {
  const s = SERVICES[id];
  const edge = serviceEdge(id);
  return (
    <GoodsFrame
      kind="service"
      edge={edge}
      glow={`color-mix(in srgb, ${edge} 40%, transparent)`}
      art={<ServiceArt id={id} />}
      name={s.name}
      price={price}
      featured={featured}
      className={className}
      ariaLabel={s.name}
      tip={tip ? () => <ServiceTip id={id} price={price} /> : null}
    />
  );
}

/** Legacy pack option: a bare enhancement (new packs offer enhanced playing cards instead). */
export function EnhancementCard({ enhancement, className, tip }: { enhancement: Enhancement; className?: string; tip?: boolean }) {
  const info = ENHANCEMENT_INFO[enhancement];
  return (
    <GoodsFrame
      kind="enhancement"
      edge={info.color}
      glow={`color-mix(in srgb, ${info.color} 40%, transparent)`}
      art={<EnhancedCardArt enhancement={enhancement} />}
      name={info.name}
      sub={t('Enhancement')}
      className={className}
      ariaLabel={`${info.name}: ${info.text}`}
      tip={tip ? () => <EnhancementTip enhancement={enhancement} /> : null}
    />
  );
}
