import { useEffect, useState, type ReactNode } from 'react';

/**
 * Art pipeline: optional images live under public/art/ as `<name>.png`, with an
 * optimized `<name>.webp` generated next to them by scripts/optimize-art.mjs,
 * which also writes public/art/index.json (formats, content hash, pixel size).
 * Everything is keyed by filename: consumers use the WebP, then the PNG, and
 * otherwise render their SVG/CSS placeholder. Dropping in a PNG, or replacing
 * one under the same name, is enough; URLs carry the content hash so browsers
 * never show a cached old version. See public/art/README.md for the filenames.
 */
/**
 * Per-boss expression swaps. Beyefendi Köpek's wide-mouthed laugh read as scary
 * (Eren, 2026-12-16), so his laugh shows the calm smug grin instead.
 */
const BOSS_MOOD_ALIAS: Record<string, Record<string, string>> = {
  kopek: { laughing: 'menacing' },
};

export const ART_PATHS = {
  logo: 'art/logo',
  cardBack: 'art/card-back',
  background: 'art/background',
  wildcard: (slot: string) => `art/wildcards/${slot}`,
  face: (mood: string) => `art/faces/face-${mood}`,
  /**
   * `assetKey` defaults to the shared `boss` pack; portrait bosses pass their own.
   * Pass `full: true` for `{assetKey}-{mood}-full` (Boss Intro / large display).
   */
  bossFace: (mood: string, assetKey = 'boss', full = false) => {
    const m = BOSS_MOOD_ALIAS[assetKey]?.[mood] ?? mood;
    return full ? `art/faces/${assetKey}-${m}-full` : `art/faces/${assetKey}-${m}`;
  },
} as const;

export function artUrl(path: string): string {
  return `${import.meta.env.BASE_URL}${path}`;
}

/** Resolved image URL, `null` while probing, or `false` if no file exists. */
type ArtResult = string | false | null;
const cache = new Map<string, string | false>();
const pending = new Map<string, Promise<string | false>>();

function tryLoad(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = url;
  });
}

interface ArtEntry {
  files: string[];
  /** Content hash, appended as ?v= so a replaced file is never served from cache. */
  v?: string;
  w?: number;
  h?: number;
}
type ArtIndex = Record<string, ArtEntry | string[]>;
let indexPromise: Promise<ArtIndex | null> | null = null;
let loadedIndex: ArtIndex | null = null;

/** Below this width an image is treated as low-res pixel art and upscaled without smoothing. */
const PIXEL_ART_MAX_WIDTH = 500;

/** The generated list of art files; `null` if it is missing, in which case we probe. */
function loadIndex(): Promise<ArtIndex | null> {
  indexPromise ??= fetch(artUrl('art/index.json'), { cache: 'no-cache' })
    .then((r) => (r.ok ? (r.json() as Promise<ArtIndex>) : null))
    .catch(() => null)
    .then((index) => (loadedIndex = index));
  return indexPromise;
}

function entryFor(index: ArtIndex | null, base: string): ArtEntry | null {
  const raw = index?.[base.replace(/^art\//, '')];
  if (!raw) return null;
  return Array.isArray(raw) ? { files: raw } : raw;
}

/** True when the indexed image is small enough to be pixel art that should stay crisp when scaled up. */
export function isPixelArt(base: string): boolean {
  const w = entryFor(loadedIndex, base)?.w;
  return w !== undefined && w < PIXEL_ART_MAX_WIDTH;
}

function resolveArt(base: string): Promise<string | false> {
  const known = cache.get(base);
  if (known !== undefined) return Promise.resolve(known);
  let p = pending.get(base);
  if (!p) {
    p = (async () => {
      const index = await loadIndex();
      const entry = entryFor(index, base);
      const exts = index ? (entry?.files ?? []) : ['webp', 'png'];
      const version = entry?.v ? `?v=${entry.v}` : '';
      for (const ext of exts) {
        const url = artUrl(`${base}.${ext}${version}`);
        if (await tryLoad(url)) return url;
      }
      return false as const;
    })().then((result) => {
      cache.set(base, result);
      pending.delete(base);
      return result;
    });
    pending.set(base, p);
  }
  return p;
}

/** Warm the cache, e.g. for shop items about to appear. */
export function preloadArt(bases: string[]): void {
  bases.forEach((b) => void resolveArt(b));
}

export function useArt(base: string): ArtResult {
  const [result, setResult] = useState<ArtResult>(() => cache.get(base) ?? null);
  useEffect(() => {
    let alive = true;
    void resolveArt(base).then((r) => {
      if (alive) setResult(r);
    });
    return () => {
      alive = false;
    };
  }, [base]);
  return cache.get(base) ?? result;
}

interface ArtImageProps {
  path: string;
  alt: string;
  className?: string;
  fallback: ReactNode;
}

export function ArtImage({ path, alt, className, fallback }: ArtImageProps) {
  const url = useArt(path);
  if (!url) return <>{fallback}</>;
  const cls = [className, isPixelArt(path) ? 'art-pixel' : ''].filter(Boolean).join(' ');
  return <img className={cls || undefined} src={url} alt={alt} draggable={false} />;
}

/** Applies public/art/background.(webp|png) behind the app if it exists. */
export function useBackgroundArt(): void {
  const url = useArt(ART_PATHS.background);
  useEffect(() => {
    const root = document.documentElement;
    if (url) root.style.setProperty('--bg-art', `url("${url}")`);
    else root.style.removeProperty('--bg-art');
  }, [url]);
}
