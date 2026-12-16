/**
 * Remembers which boss lines were shown lately (per boss and kind of line),
 * so the pickers in `bossDialogue.ts` go through a character's whole pool
 * before any line comes back. Kept in localStorage, so a new run doesn't open
 * with the same jokes as the last one.
 */

export const DIALOGUE_MEMORY_KEY = 'card-gambit:dialogue-recent:v1';

export interface LineMemory {
  /** Keys shown in this bucket, oldest first. */
  recent(bucket: string): readonly string[];
  /** Mark a key as just shown; keeps at most `cap` keys in the bucket. */
  remember(bucket: string, key: string, cap: number): void;
}

/** Short stable key for a line (FNV-1a, base 36), so the store stays small. */
export function lineKey(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

type Store = Record<string, string[]>;

/** A memory over any load/save pair (in-memory if both are omitted). */
export function createLineMemory(load: () => Store = () => ({}), save: (s: Store) => void = () => {}): LineMemory {
  let store: Store | null = null;
  const get = (): Store => (store ??= load());
  return {
    recent: (bucket) => get()[bucket] ?? [],
    remember(bucket, key, cap) {
      const s = get();
      const list = (s[bucket] ?? []).filter((k) => k !== key);
      list.push(key);
      s[bucket] = cap > 0 ? list.slice(-cap) : [];
      save(s);
    },
  };
}

function loadStore(): Store {
  try {
    const raw = localStorage.getItem(DIALOGUE_MEMORY_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Store) : {};
  } catch {
    return {};
  }
}

function saveStore(s: Store): void {
  try {
    localStorage.setItem(DIALOGUE_MEMORY_KEY, JSON.stringify(s));
  } catch {
    // storage full or blocked: the memory still works for this session
  }
}

/** The game's shared memory (localStorage-backed). */
export const dialogueMemory: LineMemory = createLineMemory(loadStore, saveStore);
