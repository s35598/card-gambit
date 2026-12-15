import { useEffect, useState, type ReactNode } from 'react';

/**
 * Art pipeline: optional images live under public/art/ as `<name>.png`, with an
 * optimized `<name>.webp` generated next to them by scripts/optimize-art.mjs,
 * which also writes public/art/index.json listing what exists. Consumers use the
 * WebP, then the PNG, and otherwise render their SVG/CSS placeholder, so
 * dropping a PNG into public/art/ is enough to replace a placeholder.
 * See public/art/README.md for the expected files.
 */
export const ART_PATHS = {
  logo: 'art/logo',
  cardBack: 'art/card-back',
  background: 'art/background',
  wildcard: (slot: string) => `art/wildcards/${slot}`,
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

type ArtIndex = Record<string, string[]>;
let indexPromise: Promise<ArtIndex | null> | null = null;

/** The generated list of art files; `null` if it is missing, in which case we probe. */
function loadIndex(): Promise<ArtIndex | null> {
  indexPromise ??= fetch(artUrl('art/index.json'))
    .then((r) => (r.ok ? (r.json() as Promise<ArtIndex>) : null))
    .catch(() => null);
  return indexPromise;
}

function resolveArt(base: string): Promise<string | false> {
  const known = cache.get(base);
  if (known !== undefined) return Promise.resolve(known);
  let p = pending.get(base);
  if (!p) {
    p = (async () => {
      const index = await loadIndex();
      const key = base.replace(/^art\//, '');
      const exts = index ? (index[key] ?? []) : ['webp', 'png'];
      for (const ext of exts) {
        const url = artUrl(`${base}.${ext}`);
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
  return <img className={className} src={url} alt={alt} draggable={false} />;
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
