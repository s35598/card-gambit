/**
 * Optional painted art for casino events. Drop `src/eventArt/<slot>.png`
 * (or .jpg / .webp) and the event shows it instead of the pixel fallback.
 * See `src/eventArt/README.md` for the slot names.
 */

const found = import.meta.glob('../eventArt/*.{png,jpg,jpeg,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

export const EVENT_ART: Record<string, string> = Object.fromEntries(
  Object.entries(found).map(([path, url]) => [path.replace(/^.*\//, '').replace(/\.[^.]+$/, ''), url]),
);

export function eventArt(slot: string): string | null {
  return EVENT_ART[slot] ?? null;
}
