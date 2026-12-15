import { SAVE_VERSION } from '../core/game';
import type { GameState } from '../core/types';

const SAVE_KEY = 'card-gambit:save:v1';
const RECORDS_KEY = 'card-gambit:records:v1';
const SETTINGS_KEY = 'card-gambit:settings:v1';

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota or private mode: the run still works, it just won't persist.
  }
}

export function loadGame(): GameState | null {
  const state = read<GameState>(SAVE_KEY);
  if (!state || state.version !== SAVE_VERSION || !Array.isArray(state.deck)) return null;
  return state;
}

export function saveGame(state: GameState): void {
  write(SAVE_KEY, state);
}

export function clearGame(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}

export interface Records {
  bestAnte: number;
  bestHand: number;
  wins: number;
  runs: number;
}

export function loadRecords(): Records {
  return { bestAnte: 0, bestHand: 0, wins: 0, runs: 0, ...read<Records>(RECORDS_KEY) };
}

export function recordRun(state: GameState, won: boolean): Records {
  const r = loadRecords();
  const next: Records = {
    bestAnte: Math.max(r.bestAnte, state.ante),
    bestHand: Math.max(r.bestHand, state.stats.bestHand),
    wins: r.wins + (won ? 1 : 0),
    runs: r.runs + 1,
  };
  write(RECORDS_KEY, next);
  return next;
}

export interface Settings {
  speed: 1 | 2 | 4;
  oddsLab: boolean;
}

export function loadSettings(): Settings {
  return { speed: 1, oddsLab: false, ...read<Settings>(SETTINGS_KEY) };
}

export function saveSettings(s: Settings): void {
  write(SETTINGS_KEY, s);
}

const PENDING_SEED_KEY = 'card-gambit:pending-seed';

/** The menu hands a requested seed to the game page through sessionStorage. */
export function setPendingSeed(seed: string): void {
  try {
    sessionStorage.setItem(PENDING_SEED_KEY, seed);
  } catch {
    // ignore
  }
}

export function takePendingSeed(): string | null {
  try {
    const seed = sessionStorage.getItem(PENDING_SEED_KEY);
    sessionStorage.removeItem(PENDING_SEED_KEY);
    return seed;
  } catch {
    return null;
  }
}
