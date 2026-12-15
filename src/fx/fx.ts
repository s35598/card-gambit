import { playSample } from '../audio/sfx';

/**
 * One-shot visual effects: short clips on a black background in public/fx/
 * (`<name>.webm`, with an `.mp4` fallback), screen-blended over the page by
 * <FxLayer />, plus the matching sample (`<name>.ogg` / `.m4a`).
 *
 * Fire and forget: playFx never blocks, never takes pointer events, and the
 * clip is skipped (sound still plays) when the user prefers reduced motion.
 */

export type FxName = 'joker-trigger' | 'big-win';

export interface FxInstance {
  key: string;
  name: FxName;
  /** Bumped on every retrigger so the clip restarts from the first frame. */
  n: number;
  /** Viewport-centered square, in CSS px. */
  x: number;
  y: number;
  size: number;
}

const MAX_ACTIVE = 6;
const SAFETY_MS = 4500;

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

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

export function fxUrl(name: FxName, ext: string): string {
  return `${import.meta.env.BASE_URL}fx/${name}.${ext}`;
}

export interface PlayFxOptions {
  /** Effects sharing a key replace each other (e.g. one per Wild Card). Defaults to the effect name. */
  key?: string;
  /** Clip size relative to the anchor's larger side. */
  scale?: number;
  /** Upper bound for the clip size in px. */
  maxSize?: number;
  /** Sample volume (0..1, before the master volume); 0 skips the sound. */
  gain?: number;
}

/** Plays an effect centered on `anchor` (or the viewport). Returns whether its sound played. */
export function playFx(name: FxName, anchor: Element | null, opts: PlayFxOptions = {}): boolean {
  const soundPlayed = opts.gain === 0 ? false : playSample(name, opts.gain ?? 1);
  if (typeof window === 'undefined' || prefersReducedMotion()) return soundPlayed;

  const r = anchor?.getBoundingClientRect();
  const box = r && r.width > 0 ? r : new DOMRect(0, 0, window.innerWidth, window.innerHeight);
  const size = Math.min(Math.max(box.width, box.height) * (opts.scale ?? 1), opts.maxSize ?? Infinity);
  const key = opts.key ?? name;
  const n = ++counter;
  const inst: FxInstance = { key, name, n, x: box.left + box.width / 2, y: box.top + box.height / 2, size };

  active = [...active.filter((f) => f.key !== key), inst].slice(-MAX_ACTIVE);
  emit();
  window.setTimeout(() => endFx(key, n), SAFETY_MS);
  return soundPlayed;
}

/** Warms the HTTP cache so the first trigger starts instantly. */
export function preloadFx(): void {
  if (typeof document === 'undefined' || prefersReducedMotion()) return;
  const probe = document.createElement('video');
  const ext = probe.canPlayType('video/webm; codecs="vp9"') ? 'webm' : 'mp4';
  (['joker-trigger', 'big-win'] as FxName[]).forEach((name) => {
    void fetch(fxUrl(name, ext), { priority: 'low' } as RequestInit).catch(() => {});
  });
}
