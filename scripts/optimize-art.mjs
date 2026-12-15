#!/usr/bin/env node
/**
 * Art pipeline for public/art/.
 *
 * For every PNG it:
 *  - recompresses oversized PNGs (> 450 KB) with palette quantization, in place;
 *  - writes/refreshes a sibling .webp (what the game actually loads);
 *  - turns an opaque logo.png into a transparent one (black background -> alpha) and trims it.
 *
 * It is idempotent, and `npm run build` runs it first, so dropping a new PNG
 * (e.g. public/art/wildcards/wild-13.png) into the repo is enough.
 */
import { readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'art');
const PNG_BUDGET = 450 * 1024;

let sharp;
try {
  sharp = (await import('sharp')).default;
} catch {
  console.warn('[art] sharp is not installed; skipping art optimization.');
  process.exit(0);
}

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (entry.name.toLowerCase().endsWith('.png')) yield full;
  }
}

async function mtime(file) {
  try {
    return (await stat(file)).mtimeMs;
  } catch {
    return 0;
  }
}

/** Black -> transparent, keeping colors identical when composited over black. */
async function knockOutBlack(file) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const max = Math.max(r, g, b);
    // Soft threshold so the faint background noise disappears entirely.
    const a = Math.max(0, Math.min(255, ((max - 14) / (110 - 14)) * 255));
    const scale = a > 0 ? 255 / Math.max(a, max) : 0;
    out[j] = Math.min(255, r * scale);
    out[j + 1] = Math.min(255, g * scale);
    out[j + 2] = Math.min(255, b * scale);
    out[j + 3] = a;
  }
  const buffer = await sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } })
    .trim({ threshold: 1 })
    .png({ compressionLevel: 9, palette: true, quality: 95, effort: 10 })
    .toBuffer();
  await writeFile(file, buffer);
  console.log(`[art] logo: knocked out black background -> ${path.relative(root, file)}`);
}

let processed = 0;
for await (const file of walk(root)) {
  const rel = path.relative(root, file);
  const meta = await sharp(file).metadata();

  if (rel === 'logo.png' && !meta.hasAlpha) await knockOutBlack(file);

  const size = (await stat(file)).size;
  if (size > PNG_BUDGET) {
    const buffer = await sharp(file).png({ compressionLevel: 9, palette: true, quality: 90, effort: 10, dither: 0.6 }).toBuffer();
    if (buffer.length < size) {
      await writeFile(file, buffer);
      console.log(`[art] recompressed ${rel}: ${(size / 1024).toFixed(0)} KB -> ${(buffer.length / 1024).toFixed(0)} KB`);
    }
  }

  const webp = file.replace(/\.png$/i, '.webp');
  if ((await mtime(webp)) < (await mtime(file))) {
    const transparent = (await sharp(file).metadata()).hasAlpha;
    await sharp(file)
      .webp(transparent ? { quality: 60, alphaQuality: 70, effort: 6 } : { quality: 80, effort: 6 })
      .toFile(webp);
    console.log(`[art] wrote ${path.relative(root, webp)} (${((await stat(webp)).size / 1024).toFixed(0)} KB)`);
  }
  processed++;
}
console.log(`[art] ${processed} PNG file(s) checked.`);
