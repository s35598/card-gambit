#!/usr/bin/env node
/**
 * Art pipeline for public/art/.
 *
 * For every PNG it:
 *  - recompresses oversized PNGs (> 450 KB) with palette quantization, in place;
 *  - writes a sibling .webp (what the game actually loads) whenever the PNG's
 *    content changed, lossless when that is about as small (pixel art);
 *  - turns an opaque logo.png into a transparent one (black background -> alpha) and trims it.
 *
 * It then writes public/art/index.json: for each image, the formats that exist,
 * a content hash (used to cache-bust URLs) and the pixel size. The game never
 * requests a file that isn't listed.
 *
 * It is idempotent, and `npm run dev` / `npm run build` run it first, so
 * dropping a new PNG into the repo is enough, including replacing an existing
 * one under the same filename (e.g. public/art/wildcards/wild-01.png).
 */
import { createHash } from 'node:crypto';
import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'art');
const PNG_BUDGET = 450 * 1024;

let sharp = null;
try {
  sharp = (await import('sharp')).default;
} catch {
  console.warn('[art] sharp is not installed; skipping art optimization.');
}

async function* walk(dir, ext = '.png') {
  if (!(await mtime(dir))) return;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full, ext);
    else if (entry.name.toLowerCase().endsWith(ext)) yield full;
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

const indexPath = path.join(root, 'index.json');
let previous = {};
try {
  previous = JSON.parse(await readFile(indexPath, 'utf8'));
} catch {
  // first run, or an unreadable index: everything gets regenerated
}
const previousHash = (key) => (Array.isArray(previous[key]) ? null : (previous[key]?.v ?? null));
const hashOf = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 10);
const posixKey = (file) => path.relative(root, file).split(path.sep).join('/').replace(/\.[^.]+$/, '');

function pngSize(buf) {
  if (buf.length < 24 || buf.toString('ascii', 12, 16) !== 'IHDR') return {};
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

async function exists(file) {
  return (await mtime(file)) > 0;
}

/**
 * Lossy WebP is far smaller for painted art, but smears the hard edges of
 * pixel art, which in turn compresses well losslessly. Keep lossless whenever
 * it costs at most 15% more than lossy.
 */
async function writeWebp(file, webp) {
  const { hasAlpha } = await sharp(file).metadata();
  const lossy = await sharp(file)
    .webp(hasAlpha ? { quality: 60, alphaQuality: 70, effort: 6 } : { quality: 80, effort: 6 })
    .toBuffer();
  const lossless = await sharp(file).webp({ lossless: true, effort: 6 }).toBuffer();
  const useLossless = lossless.length <= lossy.length * 1.15;
  await writeFile(webp, useLossless ? lossless : lossy);
  const kb = ((useLossless ? lossless : lossy).length / 1024).toFixed(0);
  console.log(`[art] wrote ${path.relative(root, webp)} (${kb} KB, ${useLossless ? 'lossless' : 'lossy'})`);
}

const index = {};
let processed = 0;
for await (const file of walk(root)) {
  const rel = path.relative(root, file);
  const key = posixKey(file);

  if (sharp) {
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
  }

  // Change detection uses content hashes, not mtimes: a fresh git checkout
  // gives every file the same arbitrary mtime.
  const buf = await readFile(file);
  const v = hashOf(buf);
  const webp = file.replace(/\.png$/i, '.webp');
  let webpFresh = (await exists(webp)) && previousHash(key) === v;
  if (!webpFresh && sharp) {
    await writeWebp(file, webp);
    webpFresh = true;
  }
  index[key] = { files: webpFresh ? ['webp', 'png'] : ['png'], v, ...pngSize(buf) };
  processed++;
}
console.log(`[art] ${processed} PNG file(s) checked.`);

for await (const file of walk(root, '.webp')) {
  const key = posixKey(file);
  if (index[key]) continue;
  const meta = sharp ? await sharp(file).metadata() : {};
  index[key] = { files: ['webp'], v: hashOf(await readFile(file)), w: meta.width, h: meta.height };
}

const sorted = Object.fromEntries(Object.entries(index).sort(([a], [b]) => a.localeCompare(b)));
await writeFile(indexPath, JSON.stringify(sorted, null, 2) + '\n');
console.log(`[art] index.json lists ${Object.keys(sorted).length} image(s).`);
