/** n choose k as a float (exact for the sizes used here). */
export function choose(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  k = Math.min(k, n - k);
  let result = 1;
  for (let i = 1; i <= k; i++) {
    result = (result * (n - k + i)) / i;
  }
  return Math.round(result);
}

/**
 * Visit every k-combination of indices 0..n-1. The callback receives a shared
 * index buffer: copy it if you need to keep it.
 */
export function forEachCombination(n: number, k: number, visit: (idx: Int32Array) => void): void {
  if (k > n || k < 0) return;
  const idx = new Int32Array(k);
  for (let i = 0; i < k; i++) idx[i] = i;
  if (k === 0) {
    visit(idx);
    return;
  }
  for (;;) {
    visit(idx);
    let i = k - 1;
    while (i >= 0 && idx[i] === n - k + i) i--;
    if (i < 0) return;
    idx[i]++;
    for (let j = i + 1; j < k; j++) idx[j] = idx[j - 1] + 1;
  }
}

/** All subsets of `items` with size in [minSize, maxSize]. */
export function subsets<T>(items: readonly T[], minSize: number, maxSize: number): T[][] {
  const out: T[][] = [];
  for (let k = minSize; k <= Math.min(maxSize, items.length); k++) {
    forEachCombination(items.length, k, (idx) => {
      out.push(Array.from(idx, (i) => items[i]));
    });
  }
  return out;
}
