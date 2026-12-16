#!/usr/bin/env node
/**
 * Generates indie-pixel 60×90 Wild Card portraits for wild-33 … wild-63.
 * Palette matches public/art/manifest.json. Re-run safely (overwrites).
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'art', 'wildcards');

const P = {
  ink: [0x18, 0x1e, 0x2a],
  cream: [0xf3, 0xe2, 0xbe],
  crimson: [0xb0, 0x26, 0x32],
  teal: [0x28, 0x86, 0x86],
  dark: [0x16, 0x4e, 0x54],
  gold: [0xe2, 0xaa, 0x34],
};

const W = 60;
const H = 90;

function buf() {
  const data = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H; i++) {
    data[i * 3] = P.cream[0];
    data[i * 3 + 1] = P.cream[1];
    data[i * 3 + 2] = P.cream[2];
  }
  return data;
}

function set(data, x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  data[i] = c[0];
  data[i + 1] = c[1];
  data[i + 2] = c[2];
}

function fillRect(data, x0, y0, w, h, c) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(data, x, y, c);
}

function frame(data) {
  fillRect(data, 0, 0, W, H, P.ink);
  fillRect(data, 3, 3, W - 6, H - 6, P.cream);
  // corner dots
  for (const [x, y] of [
    [6, 6],
    [W - 7, 6],
    [6, H - 7],
    [W - 7, H - 7],
  ]) {
    set(data, x, y, P.ink);
  }
}

function disc(data, cx, cy, r, c) {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r) set(data, cx + x, cy + y, c);
}

function diamond(data, cx, cy, r, c) {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.abs(x) + Math.abs(y) <= r) set(data, cx + x, cy + y, c);
}

/** Subject drawers keyed by art slot number (33–60). Keep art in upper ~70%. */
const SUBJECTS = {
  33: (d) => {
    // blue chip stack
    disc(d, 30, 38, 12, P.teal);
    disc(d, 30, 38, 8, P.dark);
    disc(d, 30, 38, 3, P.gold);
    fillRect(d, 18, 48, 24, 4, P.teal);
    fillRect(d, 20, 52, 20, 4, P.dark);
  },
  34: (d) => {
    // red triangle / shift
    for (let y = 0; y < 22; y++) fillRect(d, 30 - y, 22 + y, y * 2 + 1, 1, P.crimson);
    fillRect(d, 28, 48, 4, 12, P.gold);
  },
  35: (d) => {
    // ace / A
    fillRect(d, 22, 24, 16, 4, P.gold);
    fillRect(d, 18, 28, 8, 28, P.crimson);
    fillRect(d, 34, 28, 8, 28, P.crimson);
    fillRect(d, 22, 38, 16, 4, P.gold);
    diamond(d, 30, 22, 4, P.teal);
  },
  36: (d) => {
    // pair bond rings
    disc(d, 22, 36, 10, P.gold);
    disc(d, 22, 36, 7, P.cream);
    disc(d, 38, 36, 10, P.crimson);
    disc(d, 38, 36, 7, P.cream);
  },
  37: (d) => {
    // mint coin
    disc(d, 30, 36, 14, P.gold);
    disc(d, 30, 36, 10, P.dark);
    fillRect(d, 27, 28, 6, 16, P.gold);
  },
  38: (d) => {
    // coin flip
    disc(d, 30, 34, 13, P.gold);
    fillRect(d, 24, 30, 12, 3, P.crimson);
    fillRect(d, 28, 48, 4, 10, P.ink);
  },
  39: (d) => {
    // twin suns
    disc(d, 20, 32, 10, P.gold);
    disc(d, 40, 40, 10, P.crimson);
  },
  40: (d) => {
    // arrow
    fillRect(d, 12, 34, 28, 4, P.teal);
    for (let i = 0; i < 10; i++) fillRect(d, 38 + i, 30 + i, 2, 12 - i * 2, P.gold);
  },
  41: (d) => {
    // flush fund bag
    fillRect(d, 20, 28, 20, 24, P.crimson);
    fillRect(d, 24, 24, 12, 6, P.gold);
    disc(d, 30, 40, 4, P.gold);
  },
  42: (d) => {
    // house / full house
    fillRect(d, 18, 36, 24, 18, P.teal);
    for (let y = 0; y < 14; y++) fillRect(d, 30 - y, 22 + y, y * 2 + 1, 1, P.crimson);
    fillRect(d, 26, 44, 8, 10, P.gold);
  },
  43: (d) => {
    // blood moon
    disc(d, 30, 34, 14, P.crimson);
    disc(d, 36, 30, 10, P.cream);
  },
  44: (d) => {
    // mirror ace
    diamond(d, 30, 36, 14, P.teal);
    diamond(d, 30, 36, 8, P.gold);
    diamond(d, 30, 36, 3, P.cream);
  },
  45: (d) => {
    // stone / etched brick
    fillRect(d, 16, 26, 28, 28, P.dark);
    fillRect(d, 18, 28, 11, 11, P.teal);
    fillRect(d, 31, 28, 11, 11, P.ink);
    fillRect(d, 18, 41, 11, 11, P.ink);
    fillRect(d, 31, 41, 11, 11, P.gold);
  },
  46: (d) => {
    // spark coil
    fillRect(d, 26, 22, 8, 30, P.gold);
    for (let i = 0; i < 5; i++) fillRect(d, 18, 24 + i * 6, 24, 2, P.teal);
    set(d, 30, 18, P.crimson);
    set(d, 29, 17, P.crimson);
    set(d, 31, 17, P.crimson);
  },
  47: (d) => {
    // prism
    for (let y = 0; y < 20; y++) {
      fillRect(d, 30 - y, 24 + y, 1, 1, P.crimson);
      fillRect(d, 30 + y, 24 + y, 1, 1, P.teal);
      fillRect(d, 30 - y, 24 + y, y * 2, 1, y % 3 === 0 ? P.gold : P.dark);
    }
  },
  48: (d) => {
    // suit sync waves
    for (let i = 0; i < 4; i++) {
      fillRect(d, 12, 26 + i * 8, 36, 3, i % 2 ? P.crimson : P.teal);
    }
  },
  49: (d) => {
    // snowdrift
    disc(d, 30, 40, 14, P.cream);
    fillRect(d, 12, 48, 36, 8, P.teal);
    fillRect(d, 10, 52, 40, 4, P.dark);
  },
  50: (d) => {
    // deck diet / scissors
    fillRect(d, 18, 24, 18, 24, P.crimson);
    fillRect(d, 22, 28, 10, 16, P.cream);
    disc(d, 40, 30, 5, P.gold);
    disc(d, 40, 46, 5, P.gold);
    fillRect(d, 38, 34, 3, 10, P.ink);
  },
  51: (d) => {
    // ante scaler arrow up
    for (let y = 0; y < 14; y++) fillRect(d, 30 - y, 22 + y, y * 2 + 1, 1, P.gold);
    fillRect(d, 26, 36, 8, 20, P.teal);
  },
  52: (d) => {
    // spare burn flame
    for (let y = 0; y < 20; y++) fillRect(d, 30 - Math.floor(y / 2), 48 - y, Math.floor(y / 2) * 2 + 1, 1, y < 10 ? P.gold : P.crimson);
    fillRect(d, 22, 48, 16, 6, P.ink);
  },
  53: (d) => {
    // iron shield
    disc(d, 30, 36, 14, P.dark);
    disc(d, 30, 36, 10, P.teal);
    fillRect(d, 28, 24, 4, 24, P.gold);
    fillRect(d, 20, 34, 20, 4, P.gold);
  },
  54: (d) => {
    // crystal chorus
    diamond(d, 20, 36, 8, P.teal);
    diamond(d, 30, 28, 8, P.gold);
    diamond(d, 40, 36, 8, P.crimson);
  },
  55: (d) => {
    // quad stack dice
    fillRect(d, 16, 24, 14, 14, P.crimson);
    fillRect(d, 30, 24, 14, 14, P.teal);
    fillRect(d, 16, 40, 14, 14, P.gold);
    fillRect(d, 30, 40, 14, 14, P.dark);
    for (const [x, y] of [
      [22, 30],
      [36, 30],
      [22, 46],
      [36, 46],
    ])
      set(d, x, y, P.cream);
  },
  56: (d) => {
    // spare hand plus
    fillRect(d, 26, 22, 8, 32, P.teal);
    fillRect(d, 14, 34, 32, 8, P.teal);
    fillRect(d, 28, 24, 4, 28, P.gold);
    fillRect(d, 16, 36, 28, 4, P.gold);
  },
  57: (d) => {
    // echo chamber rings
    disc(d, 30, 36, 16, P.dark);
    disc(d, 30, 36, 12, P.cream);
    disc(d, 30, 36, 8, P.teal);
    disc(d, 30, 36, 4, P.gold);
  },
  58: (d) => {
    // wild stack cards
    fillRect(d, 18, 30, 16, 24, P.crimson);
    fillRect(d, 24, 26, 16, 24, P.teal);
    fillRect(d, 30, 22, 16, 24, P.gold);
    fillRect(d, 32, 24, 12, 20, P.cream);
  },
  59: (d) => {
    // felt legend star
    diamond(d, 30, 34, 16, P.gold);
    diamond(d, 30, 34, 10, P.crimson);
    diamond(d, 30, 34, 4, P.cream);
    fillRect(d, 14, 52, 32, 4, P.teal);
  },
  60: (d) => {
    // infinity mirror
    disc(d, 22, 36, 10, P.teal);
    disc(d, 38, 36, 10, P.crimson);
    disc(d, 22, 36, 5, P.cream);
    disc(d, 38, 36, 5, P.cream);
    fillRect(d, 26, 34, 8, 4, P.gold);
  },
  61: (d) => {
    // rainbow hustle: four suit-coloured bands in an arch
    disc(d, 30, 46, 20, P.crimson);
    disc(d, 30, 46, 16, P.gold);
    disc(d, 30, 46, 12, P.teal);
    disc(d, 30, 46, 8, P.dark);
    disc(d, 30, 46, 4, P.cream);
    fillRect(d, 8, 47, 44, 20, P.cream);
  },
  62: (d) => {
    // kindred ranks: two matching cards side by side
    fillRect(d, 14, 24, 16, 24, P.ink);
    fillRect(d, 15, 25, 14, 22, P.teal);
    fillRect(d, 30, 28, 16, 24, P.ink);
    fillRect(d, 31, 29, 14, 22, P.crimson);
    fillRect(d, 19, 31, 6, 2, P.gold);
    fillRect(d, 19, 37, 6, 2, P.gold);
    fillRect(d, 35, 35, 6, 2, P.gold);
    fillRect(d, 35, 41, 6, 2, P.gold);
  },
  63: (d) => {
    // underdog: a little fish
    disc(d, 28, 38, 9, P.teal);
    for (let i = 0; i < 8; i++) fillRect(d, 36 + i, 38 - i, 1, i * 2 + 1, P.gold);
    disc(d, 24, 36, 2, P.ink);
    fillRect(d, 20, 50, 4, 4, P.dark);
    fillRect(d, 30, 54, 3, 3, P.dark);
  },
};

await mkdir(root, { recursive: true });
// 33–60 were later hand-redrawn (PR #10); only generate slots that have no drawn art yet.
for (let n = 61; n <= 63; n++) {
  const data = buf();
  frame(data);
  SUBJECTS[n](data);
  // keep bottom ribbon area clearer (name overlay in UI)
  fillRect(data, 5, 72, 50, 12, P.cream);
  const file = path.join(root, `wild-${String(n).padStart(2, '0')}.png`);
  await sharp(data, { raw: { width: W, height: H, channels: 3 } })
    .png({ compressionLevel: 9, palette: true })
    .toFile(file);
  console.log('[art] wrote', path.basename(file));
}
console.log('[art] expansion wild cards 33–63 ready.');
