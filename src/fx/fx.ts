import { duckMusic } from '../audio/music';
import { playSample } from '../audio/sfx';

/**
 * One-shot visual effects: short clips on a black background in public/fx/
 * (`<name>.webm`, with an `.mp4` fallback), screen-blended over the page by
 * <FxLayer />, plus the matching sample (`<name>.ogg` / `.m4a`).
 *
 * Fire and forget: playFx never blocks, never takes pointer events (except
 * explicitly skippable clips), and the clip is skipped (sound still plays)
 * when the user prefers reduced motion.
 */

/** Portrait-boss cinematic stems under public/fx/{key}-{intro|laugh|defeat}.* */
export const BOSS_FX_KEYS = ['depo', 'tenma', 'evgenci', 'bingol', 'megadepo', 'jojo', 'kopek'] as const;
export type BossFxKey = (typeof BOSS_FX_KEYS)[number];

const BOSS_FX_NAMES = BOSS_FX_KEYS.flatMap(
  (k) => [`${k}-intro`, `${k}-laugh`, `${k}-defeat`] as const,
);

export type FxName =
  | 'joker-trigger'
  | 'big-win'
  | 'boss-intro'
  | 'card-burn'
  | 'game-over'
  | 'level-up'
  | 'shop-buy'
  | (typeof BOSS_FX_NAMES)[number];

export const FX_NAMES: readonly FxName[] = [
  'joker-trigger',
  'big-win',
  'boss-intro',
  'card-burn',
  'game-over',
  'level-up',
  'shop-buy',
  ...BOSS_FX_NAMES,
];

/** FX clips that carry their own soundtrack and should duck BGM. */
const DUCK_MUSIC: Partial<Record<FxName, number>> = Object.fromEntries(
  BOSS_FX_KEYS.flatMap((k) => [
    [`${k}-intro`, 3.5],
    [`${k}-laugh`, 5],
    [`${k}-defeat`, 4],
  ]),
) as Partial<Record<FxName, number>>;

const SAFETY_MS: Partial<Record<FxName, number>> = {
  'big-win': 4500,
  'boss-intro': 4500,
  ...Object.fromEntries(
    BOSS_FX_KEYS.flatMap((k) => [
      [`${k}-intro`, 4000],
      [`${k}-laugh`, 5500],
      [`${k}-defeat`, 4500],
    ]),
  ),
};

/**
 * Where the card sits inside card-burn's 360×360 frame, as fractions of the
 * frame. Passing it as `fit` lines the burning card up with a real one.
 */
export const CARD_BURN_FIT: FxFit = { x: 103 / 360, y: 63 / 360, w: 153 / 360, h: 235 / 360 };

export interface FxFit {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FxBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** `over` draws above everything; `under` draws between a modal's dim and its dialog (see .end-dim). */
export type FxLayerName = 'over' | 'under';

export interface FxInstance {
  key: string;
  name: FxName;
  /** Bumped on every retrigger so the clip restarts from the first frame. */
  n: number;
  /** Viewport box in CSS px, or null when the clip's CSS class positions it. */
  box: FxBox | null;
  layer: FxLayerName;
  /** Keep the final frame on screen until stopFx. */
  hold: boolean;
  /** Loop the video (seamless laugh bed). */
  loop: boolean;
  /** Click/tap dismisses the overlay (non-blocking skip). */
  skippable: boolean;
}

const MAX_ACTIVE = 8;
const DEFAULT_SAFETY_MS = 4500;

let active: FxInstance[] = [];
const listeners = new Set<() => void>();
let counter = 0;

function emit() {
  listeners.forEach((fn) => fn());
}

export function subscribeFx(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function activeFx(): FxInstance[] {
  return active;
}

export function endFx(key: string, n: number): void {
  const before = active.length;
  active = active.filter((f) => !(f.key === key && f.n === n));
  if (active.length !== before) emit();
}

/** Removes an effect (including a held one) by key. */
export function stopFx(key: string): void {
  const before = active.length;
  active = active.filter((f) => f.key !== key);
  if (active.length !== before) emit();
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

export function fxUrl(name: FxName, ext: string): string {
  return `${import.meta.env.BASE_URL}fx/${name}.${ext}`;
}

export interface PlayFxOptions {
  /** Effects sharing a key replace each other (e.g. one per Wild Card). Defaults to the effect name. */
  key?: string;
  /** Square clip size relative to the anchor's larger side (or the viewport when `viewport` is set). */
  scale?: number;
  /** Upper bound for the square clip size in px. */
  maxSize?: number;
  /** Stretch the clip so this region of its frame covers the anchor exactly (overrides scale). */
  fit?: FxFit;
  /**
   * Center the clip on the viewport and size it with
   * `min(innerWidth, innerHeight) * scale`, capped so it never clips.
   */
  viewport?: boolean;
  /** Let the clip's CSS class place it instead of an anchor. */
  cssPlaced?: boolean;
  layer?: FxLayerName;
  /** Freeze on the last frame instead of disappearing. */
  hold?: boolean;
  /** Loop the video element. */
  loop?: boolean;
  /** Allow click-to-dismiss (pointer events on this clip only). */
  skippable?: boolean;
  /** Override auto-end safety timeout (ms). */
  durationMs?: number;
  /** Sample volume (0..1, before the master volume); 0 skips the sound. */
  gain?: number;
  /** Duck music for this many seconds (defaults from DUCK_MUSIC for Depo clips). */
  duckSec?: number;
}

/** Largest square that fits in the viewport (leaves a small margin). */
export function viewportSide(vw = window.innerWidth, vh = window.innerHeight): number {
  return Math.min(vw, vh) * 0.92;
}

/** Centered square sized against min(vw, vh) so short windows never clip FX. */
export function viewportBox(scale = 0.88, maxSize?: number, vw = window.innerWidth, vh = window.innerHeight): FxBox {
  const side = viewportSide(vw, vh);
  const size = Math.min(side * scale, maxSize ?? Infinity, side);
  return {
    left: (vw - size) / 2,
    top: (vh - size) / 2,
    width: size,
    height: size,
  };
}

export function placement(anchor: Element | null, opts: PlayFxOptions, vw = window.innerWidth, vh = window.innerHeight): FxBox | null {
  if (opts.cssPlaced) return null;
  if (opts.viewport || !anchor) return viewportBox(opts.scale ?? 0.88, opts.maxSize, vw, vh);

  const r = anchor.getBoundingClientRect();
  const rect = r.width > 0 ? r : new DOMRect(0, 0, vw, vh);
  if (opts.fit) {
    const width = rect.width / opts.fit.w;
    const height = rect.height / opts.fit.h;
    // Keep burn overlays from overflowing a short viewport vertically.
    const maxH = vh * 0.95;
    const maxW = vw * 0.95;
    const scale = Math.min(1, maxW / width, maxH / height);
    const w = width * scale;
    const h = height * scale;
    const left = rect.left + rect.width / 2 - (opts.fit.x + opts.fit.w / 2) * w;
    const top = rect.top + rect.height / 2 - (opts.fit.y + opts.fit.h / 2) * h;
    return { left, top, width: w, height: h };
  }
  const raw = Math.min(Math.max(rect.width, rect.height) * (opts.scale ?? 1), opts.maxSize ?? Infinity);
  const size = Math.min(raw, viewportSide(vw, vh));
  let left = rect.left + rect.width / 2 - size / 2;
  let top = rect.top + rect.height / 2 - size / 2;
  left = Math.min(Math.max(0, left), vw - size);
  top = Math.min(Math.max(0, top), vh - size);
  return { left, top, width: size, height: size };
}

/** Plays an effect on `anchor` (or the viewport). Returns whether its sound played. */
export function playFx(name: FxName, anchor: Element | null, opts: PlayFxOptions = {}): boolean {
  const soundPlayed = opts.gain === 0 ? false : playSample(name, opts.gain ?? 1);
  const duckSec = opts.duckSec ?? DUCK_MUSIC[name];
  if (soundPlayed && duckSec) duckMusic(duckSec);

  if (typeof window === 'undefined' || prefersReducedMotion()) return soundPlayed;

  const key = opts.key ?? name;
  const n = ++counter;
  const hold = opts.hold ?? false;
  const loop = opts.loop ?? false;
  const skippable = opts.skippable ?? false;
  const inst: FxInstance = {
    key,
    name,
    n,
    box: placement(anchor, opts),
    layer: opts.layer ?? 'over',
    hold,
    loop,
    skippable,
  };

  active = [...active.filter((f) => f.key !== key), inst].slice(-MAX_ACTIVE);
  emit();
  if (!hold) {
    const ms = opts.durationMs ?? SAFETY_MS[name] ?? DEFAULT_SAFETY_MS;
    window.setTimeout(() => endFx(key, n), ms);
  }
  return soundPlayed;
}

/** Warms the HTTP cache so the first trigger starts instantly. */
export function preloadFx(): void {
  if (typeof document === 'undefined' || prefersReducedMotion()) return;
  const probe = document.createElement('video');
  const ext = probe.canPlayType('video/webm; codecs="vp9"') ? 'webm' : 'mp4';
  FX_NAMES.forEach((name) => {
    void fetch(fxUrl(name, ext), { priority: 'low' } as RequestInit).catch(() => {});
  });
}
