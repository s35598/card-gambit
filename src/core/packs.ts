import { ENHANCEMENT_INFO, RANKS, SUITS, type Card, type Enhancement } from './cards';
import { HAND_TYPES, type HandType } from './hands';
import type { Rng } from './rng';
import { playbookWeights, rarityWeights } from './shopOdds';
import { rollTarot, tarotConsumable, type TarotId } from './tarot';
import type { ConsumableId, PackFamily, PackId, PackOption, PackSize, WildId } from './types';
import { WILD_LIST, type Rarity } from './wildcards';

export interface PackDef {
  id: PackId;
  family: PackFamily;
  size: PackSize;
  name: string;
  text: string;
  /** Cards shown when opened. */
  options: number;
  /** How many the player may keep. */
  picks: number;
  price: number;
  glyph: string;
  colors: [string, string];
}

const SIZES: Record<PackSize, { options: number; picks: number; label: string; priceBump: number }> = {
  normal: { options: 3, picks: 1, label: '', priceBump: 0 },
  jumbo: { options: 5, picks: 1, label: 'Jumbo ', priceBump: 2 },
  mega: { options: 5, picks: 2, label: 'Mega ', priceBump: 4 },
};

const FAMILY: Record<
  PackFamily,
  { baseName: string; basePrice: number; glyph: string; colors: [string, string]; blurb: string }
> = {
  joker: {
    baseName: 'Joker Pack',
    basePrice: 4,
    glyph: '★',
    colors: ['#0f4a46', '#5e0f1f'],
    blurb: 'Wild Cards for your tray',
  },
  standard: {
    baseName: 'Standard Pack',
    basePrice: 4,
    glyph: '♠',
    colors: ['#14282a', '#7a5a14'],
    blurb: 'Playing cards for your deck',
  },
  playbook: {
    baseName: 'Playbook Pack',
    basePrice: 5,
    glyph: '✦',
    colors: ['#2a1240', '#0c2a3a'],
    blurb: 'Hand-type upgrades',
  },
  enhancement: {
    baseName: 'Enhancement Kit',
    basePrice: 5,
    glyph: '✧',
    colors: ['#5c3412', '#0f4a46'],
    blurb: 'Enhanced cards for your deck',
  },
  arcana: {
    baseName: 'Arcana Pack',
    basePrice: 4,
    glyph: '☾',
    colors: ['#2a1a5e', '#5e0f3f'],
    blurb: 'Tarot cards to use mid-round',
  },
};

function makeId(family: PackFamily, size: PackSize): PackId {
  return `${family}_${size}`;
}

function buildPack(family: PackFamily, size: PackSize): PackDef {
  const f = FAMILY[family];
  const s = SIZES[size];
  return {
    id: makeId(family, size),
    family,
    size,
    name: `${s.label}${f.baseName}`.trim(),
    text: `${f.blurb}. Choose ${s.picks} of ${s.options}.`,
    options: s.options,
    picks: s.picks,
    price: f.basePrice + s.priceBump,
    glyph: f.glyph,
    colors: f.colors,
  };
}

export const PACK_LIST: readonly PackDef[] = (['joker', 'standard', 'playbook', 'enhancement', 'arcana'] as PackFamily[]).flatMap((family) =>
  (['normal', 'jumbo', 'mega'] as PackSize[]).map((size) => buildPack(family, size)),
);

export const PACKS: Record<PackId, PackDef> = Object.fromEntries(PACK_LIST.map((p) => [p.id, p])) as Record<PackId, PackDef>;

/** Relative odds a shop pack slot rolls each family. */
export const PACK_FAMILY_WEIGHTS: Record<PackFamily, number> = {
  joker: 30,
  standard: 25,
  playbook: 15,
  enhancement: 20,
  arcana: 15,
};

/** Relative odds for pack size. */
export const PACK_SIZE_WEIGHTS: Record<PackSize, number> = {
  normal: 60,
  jumbo: 28,
  mega: 12,
};

const ENHANCEMENTS = Object.keys(ENHANCEMENT_INFO) as Enhancement[];

/**
 * Pack family odds by stage of the run. Early shops lean on Joker packs so a
 * run can find its engine; later shops shift toward Playbooks, Tarots and
 * enhancement kits that scale an existing build.
 */
export function packFamilyWeights(ante: number): Record<PackFamily, number> {
  if (ante <= 1) return { joker: 50, standard: 20, playbook: 8, enhancement: 14, arcana: 8 };
  if (ante <= 3) return { joker: 35, standard: 22, playbook: 14, enhancement: 17, arcana: 12 };
  if (ante <= 5) return { ...PACK_FAMILY_WEIGHTS };
  return { joker: 24, standard: 14, playbook: 24, enhancement: 20, arcana: 18 };
}

/** Pack size odds by ante: Jumbo and Mega packs grow more common later. */
export function packSizeWeights(ante: number): Record<PackSize, number> {
  if (ante <= 2) return { normal: 72, jumbo: 22, mega: 6 };
  if (ante <= 5) return { ...PACK_SIZE_WEIGHTS };
  return { normal: 45, jumbo: 35, mega: 20 };
}

export function rollPackId(rng: Rng, ante?: number, opts: { family?: PackFamily } = {}): PackId {
  const famW = ante === undefined ? PACK_FAMILY_WEIGHTS : packFamilyWeights(ante);
  const sizeW = ante === undefined ? PACK_SIZE_WEIGHTS : packSizeWeights(ante);
  const families = Object.keys(famW) as PackFamily[];
  const sizes = Object.keys(sizeW) as PackSize[];
  const rolled = rng.weighted(
    families,
    families.map((f) => famW[f]),
  );
  const family = opts.family ?? rolled;
  const size = rng.weighted(
    sizes,
    sizes.map((s) => sizeW[s]),
  );
  return makeId(family, size);
}

export interface PackGenContext {
  ante: number;
  ownedWilds: Set<WildId>;
  typeCounts: Partial<Record<HandType, number>>;
  nextCardId: () => string;
}

function pickWild(rng: Rng, ante: number, owned: Set<WildId>, taken: Set<WildId>): WildId | null {
  const weights = rarityWeights(ante);
  const rarities = Object.keys(weights) as Rarity[];
  const available = WILD_LIST.filter((w) => !owned.has(w.id) && !taken.has(w.id));
  if (available.length === 0) return null;
  const rarity = rng.weighted(
    rarities,
    rarities.map((r) => weights[r]),
  );
  const pool = available.filter((w) => w.rarity === rarity);
  return rng.pick(pool.length ? pool : available).id;
}

function pickPlaybook(rng: Rng, typeCounts: Partial<Record<HandType, number>>, taken: Set<HandType>): ConsumableId {
  const weights = playbookWeights(typeCounts);
  const available = HAND_TYPES.filter((t) => !taken.has(t));
  const pool = available.length ? available : [...HAND_TYPES];
  const type = rng.weighted(
    pool,
    pool.map((t) => weights[t]),
  );
  return `playbook:${type}`;
}

function randomPlayingCard(rng: Rng, id: string, enhancement?: Enhancement): Card {
  return {
    id,
    rank: rng.pick(RANKS),
    suit: rng.pick(SUITS),
    ...(enhancement ? { enhancement } : {}),
  };
}

/** Generate the face-up options inside a booster pack. */
export function generatePackOptions(rng: Rng, pack: PackDef, ctx: PackGenContext): PackOption[] {
  const options: PackOption[] = [];
  const takenWilds = new Set<WildId>();
  const takenHands = new Set<HandType>();
  const takenEnh = new Set<Enhancement>();
  const takenTarots = new Set<TarotId>();

  for (let i = 0; i < pack.options; i++) {
    switch (pack.family) {
      case 'joker': {
        const id = pickWild(rng, ctx.ante, ctx.ownedWilds, takenWilds);
        if (!id) break;
        takenWilds.add(id);
        options.push({ kind: 'wild', id });
        break;
      }
      case 'playbook': {
        const id = pickPlaybook(rng, ctx.typeCounts, takenHands);
        takenHands.add(id.slice('playbook:'.length) as HandType);
        options.push({ kind: 'consumable', id });
        break;
      }
      case 'arcana': {
        const id = rollTarot(rng, takenTarots);
        takenTarots.add(id);
        options.push({ kind: 'consumable', id: tarotConsumable(id) });
        break;
      }
      case 'standard': {
        const enhanced = rng.chance(0.22) ? rng.pick(ENHANCEMENTS) : undefined;
        options.push({ kind: 'playing', card: randomPlayingCard(rng, ctx.nextCardId(), enhanced) });
        break;
      }
      case 'enhancement': {
        const pool = ENHANCEMENTS.filter((e) => !takenEnh.has(e));
        const enhancement = rng.pick(pool.length ? pool : ENHANCEMENTS);
        takenEnh.add(enhancement);
        options.push({ kind: 'playing', card: randomPlayingCard(rng, ctx.nextCardId(), enhancement) });
        break;
      }
    }
  }
  return options;
}
