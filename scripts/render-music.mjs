/* global window */
// Renders every soundtrack song to MP3 for listening outside the game.
// Usage: node scripts/render-music.mjs [outDir] [trackId...]
// Needs Playwright's Chromium and ffmpeg on PATH.
import { build } from 'vite';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

// Playwright may be installed globally rather than as a project dependency.
const { chromium } = createRequire(import.meta.url)('playwright');

const outDir = resolve(process.argv[2] ?? 'music-preview');
const only = process.argv.slice(3);
mkdirSync(outDir, { recursive: true });

const result = await build({
  configFile: false,
  logLevel: 'warn',
  build: {
    write: false,
    minify: false,
    lib: { entry: resolve('src/audio/offline.ts'), formats: ['iife'], name: 'CG', fileName: 'cg' },
  },
});
const code = (Array.isArray(result) ? result[0] : result).output[0].code;

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setContent('<html><body></body></html>');
await page.addScriptTag({ content: code });
const ids = only.length ? only : await page.evaluate(() => Object.keys(window.CG.TRACKS));

for (const id of ids) {
  const res = await page.evaluate(async (tid) => {
    const buf = await window.CG.renderTrack(tid, 1);
    const wav = window.CG.toWav(buf);
    let bin = '';
    for (let i = 0; i < wav.length; i += 0x8000) bin += String.fromCharCode(...wav.subarray(i, i + 0x8000));
    return { b64: btoa(bin), stats: window.CG.stats(buf), title: window.CG.TRACKS[tid].title };
  }, id);
  const wavPath = join(outDir, `${id}.wav`);
  writeFileSync(wavPath, Buffer.from(res.b64, 'base64'));
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', wavPath, '-codec:a', 'libmp3lame', '-b:a', '128k',
    '-metadata', `title=${res.title}`, join(outDir, `${id}.mp3`)]);
  rmSync(wavPath);
  console.log(`${id.padEnd(18)} ${res.title.padEnd(24)} ${res.stats.seconds.toFixed(0)}s peak ${res.stats.peak.toFixed(2)} rms ${res.stats.rmsDb.toFixed(1)} dB`);
}
await browser.close();
