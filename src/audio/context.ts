/**
 * Shared Web Audio context and unlock gate.
 * Nothing creates an AudioContext until the first pointer/key gesture.
 */

let ctx: AudioContext | null = null;
let unlocked = false;
const unlockListeners = new Set<() => void>();

function unlock() {
  if (unlocked) return;
  unlocked = true;
  ['pointerdown', 'keydown', 'touchend'].forEach((type) => window.removeEventListener(type, unlock, true));
  const ac = getAudioContext();
  if (ac?.state === 'suspended') void ac.resume();
  unlockListeners.forEach((fn) => fn());
}

if (typeof window !== 'undefined') {
  ['pointerdown', 'keydown', 'touchend'].forEach((type) => window.addEventListener(type, unlock, true));
}

export function isAudioUnlocked(): boolean {
  return unlocked;
}

export function onAudioUnlock(fn: () => void): () => void {
  unlockListeners.add(fn);
  if (unlocked) fn();
  return () => unlockListeners.delete(fn);
}

/** Returns null until the first user gesture (autoplay policy). */
export function getAudioContext(): AudioContext | null {
  if (!unlocked) return null;
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Test helper: force-unlock without a gesture. */
export function __forceUnlockForTests(): void {
  unlocked = true;
}

/** Test helper: reset unlock + context. */
export function __resetAudioContextForTests(): void {
  if (ctx) {
    void ctx.close().catch(() => undefined);
  }
  ctx = null;
  unlocked = false;
}
