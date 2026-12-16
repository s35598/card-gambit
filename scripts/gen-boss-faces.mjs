#!/usr/bin/env node
/**
 * Generates the 64×64 pixel portraits for the neighbourhood bosses
 * (Emlakçı, Matematik Hocası, Gece Bekçisi, Okey Dayı, Kaynana) in the four
 * boss moods: menacing, laughing, angry, defeated.
 *
 * Original characters drawn from primitives (shaded ellipses, banded light,
 * rim light in the boss colour) so they sit next to the existing portrait
 * bosses. Re-run safely (overwrites): `node scripts/gen-boss-faces.mjs`,
 * then `npm run art` writes the WebP siblings and the index.
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'art', 'faces');
const S = 64;
const MOODS = ['menacing', 'laughing', 'angry', 'defeated'];

/* ---------------- tiny raster ---------------- */

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t));
const mul = (a, k) => a.map((v) => Math.max(0, Math.min(255, Math.round(v * k))));
const clamp01 = (v) => Math.max(0, Math.min(1, v));

class Canvas {
  constructor() {
    this.px = Array.from({ length: S * S }, () => [0, 0, 0]);
    /** Which layer owns the pixel (0 = background), for outlines. */
    this.tag = new Uint8Array(S * S);
  }
  get(x, y) {
    return this.px[y * S + x];
  }
  set(x, y, c, tag) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= S || y >= S) return;
    this.px[y * S + x] = c;
    if (tag !== undefined) this.tag[y * S + x] = tag;
  }
  /** Fill every pixel where `inside(x, y)`; colour from `shade(x, y)`. */
  fill(inside, shade, tag = 1) {
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const cx = x + 0.5;
        const cy = y + 0.5;
        if (inside(cx, cy)) this.set(x, y, typeof shade === 'function' ? shade(cx, cy) : shade, tag);
      }
  }
  /** Dark outline where a tagged pixel touches background or another tag. */
  outline(tag, color, against = [0]) {
    const marks = [];
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        if (this.tag[y * S + x] !== tag) continue;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= S || ny >= S) continue;
          if (against.includes(this.tag[ny * S + nx])) {
            marks.push([x, y]);
            break;
          }
        }
      }
    for (const [x, y] of marks) this.px[y * S + x] = color;
  }
  /** Apply a colour transform to every non-background pixel (mood tints). */
  tint(fn) {
    for (let i = 0; i < S * S; i++) if (this.tag[i] !== 0) this.px[i] = fn(this.px[i], i % S, Math.floor(i / S));
  }
  buffer() {
    const b = Buffer.alloc(S * S * 3);
    this.px.forEach((c, i) => {
      b[i * 3] = c[0];
      b[i * 3 + 1] = c[1];
      b[i * 3 + 2] = c[2];
    });
    return b;
  }
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

const ellipse = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

/**
 * Banded 3D-ish shading of an ellipsoid: light from the upper left,
 * rim light in `rim` on the right edge. Returns a shade function.
 */
function bandShade(cx, cy, rx, ry, base, { rim, bands = 5, dark = 0.6, light = 1.18, rimK = 0.55 } = {}) {
  const shadow = mul(base, dark);
  const hi = mul(base, light);
  return (x, y) => {
    const nx = (x - cx) / rx;
    const ny = (y - cy) / ry;
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    // Radial light centred up-left: round bands instead of a vertical seam.
    let l = clamp01(1.05 - 0.62 * Math.hypot(nx + 0.38, ny + 0.42) + 0.1 * nz);
    // Ordered (Bayer 4×4) dither between bands keeps the pixel look without hard seams.
    const t = (BAYER[(Math.floor(y) & 3) * 4 + (Math.floor(x) & 3)] + 0.5) / 16 - 0.5;
    l = clamp01(Math.round(l * (bands - 1) + t * 0.7) / (bands - 1));
    let c = l < 0.5 ? mix(shadow, base, l * 2) : mix(base, hi, (l - 0.5) * 2);
    if (rim && nx > 0.8 && ny > -0.6) c = mix(c, rim, rimK);
    return c;
  };
}

/* ---------------- shared body parts ---------------- */

const HEAD = { cx: 32, cy: 29, rx: 12.5, ry: 15 };
const EYE_Y = 28;
const EYE_L = 27;
const EYE_R = 37;
const MOUTH_Y = 38;

function background(c, def) {
  const bg = hex(def.bg);
  const glow = hex(def.color);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x - 32, y - 26) / 34;
      let col = mix(mix(bg, glow, 0.42), bg, clamp01(d));
      col = mul(col, 1 - 0.35 * clamp01((d - 0.6) * 2));
      c.set(x, y, col, 0);
    }
  def.pattern?.(c, bg, glow);
}

function shoulders(c, def) {
  const cloth = hex(def.cloth);
  const shade = bandShade(32, 70, 30, 24, cloth, { rim: hex(def.color), bands: 3 });
  c.fill((x, y) => y > 45 && ellipse(32, 70, 30, 24)(x, y), shade, 2);
  // neck
  const skin = hex(def.skin);
  c.fill((x, y) => x > 27 && x < 37 && y > 38 && y < 50, (x) => mul(skin, x < 32 ? 0.72 : 0.62), 3);
  def.collar?.(c);
}

function head(c, def) {
  const skin = hex(def.skin);
  const sh = bandShade(HEAD.cx, HEAD.cy, HEAD.rx, HEAD.ry, skin, { rim: hex(def.color), rimK: 0.35 });
  // Slightly squarer jaw: ellipse union with a rounded box at the bottom.
  const inside = (x, y) =>
    ellipse(HEAD.cx, HEAD.cy, HEAD.rx, HEAD.ry)(x, y) ||
    (y > 30 && y < 41 && Math.abs(x - 32) < HEAD.rx - 1.8 - (y - 30) * 0.32);
  c.fill(inside, sh, 4);
  // ears
  for (const ex of [19.4, 44.6]) {
    c.fill(ellipse(ex, 30, 2, 3.2), (x) => mul(skin, x < 32 ? 0.9 : 0.75), 4);
    c.set(Math.round(ex - 0.5), 30, mul(skin, 0.6), 4);
  }
}

/** Eyes, brows, nose, mouth for a mood. Optional `age` adds wrinkles. */
function face(c, def, mood) {
  const skin = hex(def.skin);
  const ink = [24, 16, 14];
  const white = [236, 228, 214];
  const iris = hex(def.eyes ?? '#3a2618');
  const lineC = mul(skin, 0.5);
  const browC = hex(def.brow ?? def.hair ?? '#2a1d16');

  // Eye sockets (shadow under the brow)
  for (const ex of [EYE_L, EYE_R]) {
    for (let dx = -3; dx <= 3; dx++) c.set(ex + dx - 0.5, EYE_Y - 1, mul(skin, 0.78));
  }

  const eye = (ex, side) => {
    if (mood === 'laughing') {
      // closed, happy arcs ^ ^
      c.set(ex - 2.5, EYE_Y + 0.5, ink);
      c.set(ex - 1.5, EYE_Y - 0.5, ink);
      c.set(ex - 0.5, EYE_Y - 0.5, ink);
      c.set(ex + 0.5, EYE_Y - 0.5, ink);
      c.set(ex + 1.5, EYE_Y + 0.5, ink);
      return;
    }
    const squint = mood === 'menacing' || mood === 'angry';
    // white
    for (let dx = -2; dx <= 2; dx++) {
      c.set(ex + dx - 0.5, EYE_Y, white);
      if (!squint) c.set(ex + dx - 0.5, EYE_Y + 1, white);
    }
    // iris / pupil (defeated looks down)
    const py = mood === 'defeated' ? EYE_Y + 1 : EYE_Y;
    const px = mood === 'menacing' ? ex + (side < 0 ? 0.5 : -0.5) : ex;
    c.set(px - 0.5, py, iris);
    c.set(px + 0.5, py, iris);
    if (!squint) {
      c.set(px - 0.5, py + (mood === 'defeated' ? 0 : 1), ink);
      c.set(px + 0.5, py + (mood === 'defeated' ? 0 : 1), iris);
    }
    // upper lid line
    for (let dx = -2; dx <= 2; dx++) c.set(ex + dx - 0.5, EYE_Y - 1, ink);
    if (mood === 'angry') {
      c.set(ex + (side < 0 ? 1.5 : -2.5), EYE_Y, ink);
      c.set(ex + (side < 0 ? 0.5 : -1.5), EYE_Y, ink);
    }
    // bags
    if (def.age) c.set(ex - 0.5, EYE_Y + 2, lineC);
  };
  eye(EYE_L, -1);
  eye(EYE_R, 1);

  // Brows (2px thick), shape by mood
  const brow = (ex, side) => {
    for (let dx = -3; dx <= 3; dx++) {
      const inner = side < 0 ? dx : -dx; // +3 = towards the nose
      let dy;
      if (mood === 'angry') dy = Math.round(inner * 0.7);
      else if (mood === 'menacing') dy = Math.round(inner * 0.4);
      else if (mood === 'defeated') dy = -Math.round(inner * 0.6) - 0;
      else dy = -1 + (Math.abs(dx) === 3 ? 1 : 0); // laughing: raised arch
      const y = EYE_Y - 3 + dy;
      c.set(ex + dx - 0.5, y, browC);
      if (def.thickBrows || Math.abs(dx) < 2) c.set(ex + dx - 0.5, y - 1, browC);
    }
  };
  brow(EYE_L, -1);
  brow(EYE_R, 1);

  // Nose
  for (let y = EYE_Y + 4; y <= EYE_Y + 6; y++) c.set(33.5, y, mul(skin, 0.8));
  c.set(30.5, EYE_Y + 7, mul(skin, 0.6));
  c.set(31.5, EYE_Y + 7, mul(skin, 0.68));
  c.set(33.5, EYE_Y + 7, mul(skin, 0.6));
  c.set(32.5, EYE_Y + 6, mul(skin, 1.12));
  c.set(32.5, EYE_Y + 5, mul(skin, 1.08));

  if (def.age) {
    // forehead lines + cheek folds
    for (let dx = -4; dx <= 4; dx++) c.set(32 + dx, HEAD.cy - 10, mul(skin, 0.82));
    for (let dx = -3; dx <= 3; dx++) c.set(32 + dx, HEAD.cy - 8, mul(skin, 0.86));
    c.set(26.5, MOUTH_Y - 3, lineC);
    c.set(25.5, MOUTH_Y - 1, lineC);
    c.set(38.5, MOUTH_Y - 3, lineC);
    c.set(39.5, MOUTH_Y - 1, lineC);
  }

  mouth(c, def, mood);

  if (mood === 'defeated') {
    // sweat drop
    const drop = [150, 200, 235];
    c.set(41.5, EYE_Y - 4, drop);
    c.set(41.5, EYE_Y - 3, drop);
    c.set(42.5, EYE_Y - 3, drop);
    c.set(41.5, EYE_Y - 2, mix(drop, [255, 255, 255], 0.5));
  }
  if (mood === 'angry') {
    // anger vein
    const vein = [200, 40, 40];
    for (const [x, y] of [
      [39, 18],
      [41, 18],
      [40, 19],
      [39, 20],
      [41, 20],
    ])
      c.set(x, y, vein);
  }
}

function mouth(c, def, mood) {
  const skin = hex(def.skin);
  const lip = hex(def.lip ?? '#a5584a');
  const dark = [40, 12, 14];
  const teeth = [236, 232, 220];
  const y = MOUTH_Y;
  if (mood === 'menacing') {
    // lopsided smirk
    for (let dx = -3; dx <= 3; dx++) c.set(32 + dx, y + (dx > 1 ? -1 : 0), dark);
    c.set(36, y - 2, dark);
    c.set(33, y + 1, mul(skin, 0.75));
    c.set(32, y + 1, mul(skin, 0.75));
  } else if (mood === 'laughing') {
    // wide open laugh
    for (let dy = 0; dy <= 4; dy++) {
      const half = dy === 0 ? 4 : dy < 3 ? 4 : dy === 3 ? 3 : 2;
      for (let dx = -half; dx <= half; dx++) c.set(32 + dx, y - 1 + dy, dy === 0 ? teeth : dark);
    }
    for (let dx = -2; dx <= 2; dx++) c.set(32 + dx, y + 2, [190, 80, 80]); // tongue
    for (let dx = -4; dx <= 4; dx++) c.set(32 + dx, y - 2, lip);
  } else if (mood === 'angry') {
    // shouting, gritted teeth
    for (let dy = 0; dy <= 3; dy++) {
      const half = dy === 3 ? 3 : 4;
      for (let dx = -half; dx <= half; dx++) c.set(32 + dx, y - 1 + dy, dy === 0 || dy === 2 ? teeth : dark);
    }
    for (let dx = -3; dx <= 3; dx += 2) {
      c.set(32 + dx, y - 1, dark);
      c.set(32 + dx, y + 1, dark);
    }
  } else {
    // defeated: wobbly frown
    for (let dx = -3; dx <= 3; dx++) c.set(32 + dx, y + (Math.abs(dx) >= 3 ? 1 : 0), dark);
    c.set(31, y - 1, mul(lip, 0.9));
    c.set(32, y - 1, mul(lip, 0.9));
    c.set(33, y - 1, mul(lip, 0.9));
  }
}

function moodTint(c, def, mood) {
  if (mood === 'angry') {
    c.tint((p, x, y) => (c.tag[y * S + x] === 4 || c.tag[y * S + x] === 3 ? mix(p, [215, 50, 40], 0.38) : p));
  } else if (mood === 'defeated') {
    c.tint((p) => {
      const g = (p[0] + p[1] + p[2]) / 3;
      return mix(p, [g * 0.9, g * 0.95, g * 1.08], 0.45);
    });
  }
}

/* ---------------- props ---------------- */

const outlineInk = [12, 10, 14];

function mustache(c, def, color, wide = 5, droop = 1) {
  const m = hex(color);
  const y = MOUTH_Y - 3;
  for (let dx = -wide; dx <= wide; dx++) {
    const drop = Math.abs(dx) > wide - 2 ? droop : 0;
    c.set(32 + dx, y + drop, m, 5);
    if (Math.abs(dx) < wide - 1) c.set(32 + dx, y + 1, mul(m, 0.8), 5);
  }
  c.set(32, y, mul(m, 1.15), 5);
}

function glasses(c, color = '#1c1c22', lens = '#9fc4d8') {
  const f = hex(color);
  const l = hex(lens);
  for (const ex of [EYE_L, EYE_R]) {
    for (let dx = -4; dx <= 3; dx++) {
      c.set(ex + dx, EYE_Y - 2, f, 6);
      c.set(ex + dx, EYE_Y + 3, f, 6);
    }
    for (let dy = -2; dy <= 3; dy++) {
      c.set(ex - 4, EYE_Y + dy, f, 6);
      c.set(ex + 3, EYE_Y + dy, f, 6);
    }
    // glint
    c.set(ex - 2, EYE_Y - 1, mix(l, [255, 255, 255], 0.6));
  }
  c.set(31, EYE_Y - 1, f, 6);
  c.set(32, EYE_Y - 1, f, 6);
  c.set(33, EYE_Y - 1, f, 6);
  c.set(22, EYE_Y - 1, f, 6);
  c.set(42, EYE_Y - 1, f, 6);
}

/* ---------------- characters ---------------- */

const CHARACTERS = {
  emlakci: {
    color: '#3fb86a',
    bg: '#0b1a12',
    skin: '#d6a07a',
    hair: '#141418',
    cloth: '#2b2f3a',
    eyes: '#2a1a10',
    pattern(c, bg, glow) {
      // skyline silhouettes with lit windows
      const sky = mix(bg, glow, 0.12);
      const towers = [
        [0, 30, 9],
        [9, 22, 7],
        [50, 26, 8],
        [58, 18, 6],
      ];
      for (const [x0, top, w] of towers) {
        for (let y = top; y < 48; y++)
          for (let x = x0; x < x0 + w; x++) {
            const win = (x - x0) % 3 === 1 && (y - top) % 4 === 2;
            c.set(x, y, win ? mix(glow, [255, 240, 160], 0.4) : sky, 0);
          }
      }
    },
    collar(c) {
      // white shirt V + green tie + lapels
      const shirt = [226, 224, 214];
      const tie = hex('#2f9a5a');
      c.fill((x, y) => y > 46 && Math.abs(x - 32) < (y - 44) * 0.55, shirt, 7);
      c.fill((x, y) => y > 47 && Math.abs(x - 32) < (y < 50 ? 1.3 : 2.2), (x, y) => (y < 50 ? tie : mul(tie, x < 32 ? 1 : 0.75)), 7);
      c.fill((x, y) => y > 47 && Math.abs(x - 32) > (y - 44) * 0.55 && Math.abs(x - 32) < (y - 44) * 0.55 + 3, [20, 22, 30], 7);
    },
    drawHair(c) {
      // slicked-back, shiny, with a side part
      const h = hex(this.hair);
      const sh = bandShade(32, 22, 14, 11, h, { rim: hex(this.color), light: 2.4, bands: 4 });
      c.fill((x, y) => ellipse(32, 21, 13.6, 9.5)(x, y) && y < 22 + (x < 26 || x > 38 ? 4 : 0), sh, 8);
      for (let x = 24; x < 40; x += 3) c.set(x, 15, mix(h, [120, 130, 150], 0.5), 8);
      c.set(27, 14, [8, 8, 10], 8);
      c.set(27, 15, [8, 8, 10], 8);
    },
    extras(c, mood) {
      mustache(c, this, '#1a1412', 4, 0);
      // gold tooth in the smile
      if (mood === 'menacing') c.set(35, MOUTH_Y - 1, [240, 200, 70]);
      if (mood === 'laughing') c.set(34, MOUTH_Y - 1, [240, 200, 70]);
      // phone at the ear
      if (mood !== 'defeated') {
        c.fill((x, y) => x > 44 && x < 49 && y > 25 && y < 36, [30, 32, 40], 9);
        c.fill((x, y) => x > 45 && x < 48 && y > 26 && y < 34, hex(this.color), 9);
        c.fill(ellipse(47, 38, 3.4, 3), hex(this.skin), 9);
      }
    },
  },
  hoca: {
    color: '#6b86e8',
    bg: '#0c1220',
    skin: '#e0b494',
    hair: '#b8b6b0',
    cloth: '#6a5a44',
    eyes: '#3a3024',
    brow: '#8a877e',
    age: true,
    pattern(c, bg) {
      // chalkboard with formulas
      const board = [26, 52, 40];
      const chalk = [190, 210, 196];
      for (let y = 4; y < 44; y++)
        for (let x = 2; x < 62; x++) {
          const edge = x === 2 || x === 61 || y === 4;
          c.set(x, y, edge ? [92, 64, 40] : board, 0);
        }
      const marks = [
        // "x²" top-left
        [6, 8], [8, 8], [7, 9], [6, 10], [8, 10], [10, 7], [11, 7], [11, 8], [10, 9], [11, 9],
        // "+ =" lines
        [5, 14], [6, 13], [6, 14], [6, 15], [7, 14], [9, 13], [10, 13], [11, 13], [9, 15], [10, 15], [11, 15],
        // "π" right
        [52, 8], [53, 8], [54, 8], [55, 8], [53, 9], [53, 10], [55, 9], [55, 10],
        // "Σ" right lower
        [52, 14], [53, 14], [54, 14], [53, 15], [52, 16], [53, 17], [52, 18], [53, 18], [54, 18],
        // "5" big, left
        [6, 22], [7, 22], [8, 22], [6, 23], [6, 24], [7, 24], [8, 25], [8, 26], [6, 27], [7, 27],
        // "÷" right
        [55, 23], [53, 25], [54, 25], [55, 25], [56, 25], [57, 25], [55, 27],
      ];
      for (const [x, y] of marks) c.set(x, y, chalk, 0);
      void bg;
    },
    collar(c) {
      const shirt = [214, 220, 228];
      c.fill((x, y) => y > 46 && Math.abs(x - 32) < (y - 44) * 0.5, shirt, 7);
      // knitted vest V
      c.fill((x, y) => y > 49 && Math.abs(x - 32) > (y - 44) * 0.5 && Math.abs(x - 32) < (y - 44) * 0.5 + 6, (x, y) => ((x + y) % 3 === 0 ? [78, 70, 110] : [96, 86, 136]), 7);
    },
    drawHair(c) {
      // bald top, grey tufts on the sides
      const h = hex(this.hair);
      for (const side of [-1, 1]) {
        c.fill((x, y) => ellipse(32 + side * 11.5, 26, 3.6, 6)(x, y) && y > 19, (x, y) => (y < 23 ? mul(h, 1.1) : (x + y) % 5 === 0 ? mul(h, 0.75) : h), 8);
      }
      // head shine
      c.set(28, 17, [255, 236, 214]);
      c.set(29, 16, [255, 236, 214]);
      c.set(30, 16, [250, 226, 204]);
    },
    extras(c, mood) {
      glasses(c, '#2a241e');
      mustache(c, this, '#9c9890', 5, 1);
      // chalk in hand (menacing) / pointing stick (angry)
      if (mood === 'menacing' || mood === 'angry') {
        const stick = [150, 100, 50];
        for (let i = 0; i < 12; i++) c.set(46 + i * 0.6, 58 - i * 1.6, stick, 9);
        c.fill(ellipse(46, 58, 3.4, 3), hex(this.skin), 9);
      }
    },
  },
  bekci: {
    color: '#8fb0ff',
    bg: '#070b18',
    skin: '#c99473',
    hair: '#1e1a18',
    cloth: '#24305a',
    eyes: '#2a1c12',
    thickBrows: true,
    pattern(c, bg, glow) {
      // moon + stars + street lamp glow
      const moon = [236, 230, 190];
      c.fill(ellipse(52, 10, 5, 5), moon, 0);
      c.fill(ellipse(54.5, 8.5, 4.5, 4.5), mix(bg, glow, 0.3), 0);
      for (const [x, y] of [
        [6, 6],
        [14, 12],
        [9, 20],
        [45, 20],
        [58, 26],
        [20, 4],
      ])
        c.set(x, y, [210, 220, 255], 0);
      for (let y = 30; y < 64; y++) c.set(4, y, [40, 44, 60], 0);
      c.fill(ellipse(5, 28, 3, 2.2), [255, 220, 130], 0);
    },
    collar(c) {
      // uniform collar with gold buttons, whistle cord
      const col = hex('#1a2448');
      c.fill((x, y) => y > 45 && y < 52 && Math.abs(x - 32) > 2 && Math.abs(x - 32) < 9, col, 7);
      c.set(32, 53, [226, 180, 70], 7);
      c.set(32, 58, [226, 180, 70], 7);
      for (let i = 0; i < 9; i++) c.set(25 + i * 0.4, 48 + i, [200, 60, 50], 7);
      // badge
      c.fill(ellipse(41, 54, 2.2, 2.2), [226, 180, 70], 7);
    },
    drawHair(c) {
      // short dark sides
      const h = hex(this.hair);
      for (const side of [-1, 1]) c.fill((x, y) => ellipse(32 + side * 11.6, 25, 2.4, 5)(x, y), h, 8);
    },
    hat(c) {
      // bekçi cap: navy crown, black visor, gold band + badge
      const navy = hex('#1f2a52');
      const sh = bandShade(32, 14, 15, 7, navy, { rim: hex(this.color), light: 1.5 });
      c.fill((x, y) => ellipse(32, 14, 15, 7)(x, y) && y < 19, sh, 10);
      c.fill((x, y) => y >= 17 && y < 20 && Math.abs(x - 32) < 13.5, [20, 24, 40], 10);
      for (let x = 20; x <= 44; x++) c.set(x, 17, [210, 168, 60], 10);
      c.fill((x, y) => y >= 20 && y < 22 && Math.abs(x - 32) < 12 - (y - 20) * 1, [10, 10, 14], 10);
      c.fill(ellipse(32, 13, 2.4, 2.4), [226, 186, 70], 10);
      c.set(32, 13, [140, 100, 30], 10);
    },
    extras(c, mood) {
      mustache(c, this, '#16120f', 6, 2);
      if (mood === 'menacing' || mood === 'angry') {
        // whistle in the mouth corner
        const w = [190, 196, 206];
        c.fill((x, y) => x > 35 && x < 41 && y > MOUTH_Y - 1 && y < MOUTH_Y + 2, w, 9);
        c.set(40, MOUTH_Y - 1, mul(w, 0.7), 9);
        c.set(38, MOUTH_Y, [70, 76, 90], 9);
      }
      if (mood === 'angry') {
        // "düüüt" sound lines
        for (const [x, y] of [
          [44, 34],
          [46, 33],
          [44, 38],
          [46, 39],
          [47, 36],
          [49, 36],
        ])
          c.set(x, y, [255, 240, 200]);
      }
    },
  },
  okeydayi: {
    color: '#e0954a',
    bg: '#1a0f08',
    skin: '#c88a64',
    hair: '#e6e2da',
    cloth: '#4a3a2c',
    eyes: '#2c1c10',
    brow: '#d8d4cc',
    age: true,
    pattern(c, bg, glow) {
      // okey tiles stacked on the sides + tea steam
      const tile = [232, 220, 196];
      const pips = [
        [178, 38, 44],
        [30, 80, 150],
        [20, 20, 24],
        [210, 150, 40],
      ];
      const stack = (x0, y0, n, k) => {
        for (let t = 0; t < n; t++) {
          const y = y0 - t * 6;
          for (let yy = y; yy < y + 5; yy++) for (let xx = x0; xx < x0 + 8; xx++) c.set(xx, yy, yy === y + 4 ? mul(tile, 0.7) : tile, 0);
          const p = pips[(t + k) % pips.length];
          c.set(x0 + 3, y + 1, p, 0);
          c.set(x0 + 4, y + 1, p, 0);
          c.set(x0 + 3, y + 2, p, 0);
          c.set(x0 + 4, y + 2, p, 0);
        }
      };
      stack(2, 52, 5, 0);
      stack(54, 52, 4, 2);
      void bg;
      void glow;
    },
    collar(c) {
      // collarless shirt + knitted vest
      const shirt = [212, 200, 176];
      c.fill((x, y) => y > 46 && Math.abs(x - 32) < 5, shirt, 7);
      c.fill((x, y) => y > 49 && Math.abs(x - 32) >= 5 && Math.abs(x - 32) < 14, (x, y) => ((x * 2 + y) % 4 < 2 ? [92, 62, 40] : [110, 76, 50]), 7);
    },
    drawHair(c) {
      const h = hex(this.hair);
      for (const side of [-1, 1]) c.fill((x, y) => ellipse(32 + side * 11.8, 26, 2.6, 5)(x, y), h, 8);
    },
    hat(c) {
      // kasket (flat cap)
      const cap = hex('#5a4a3a');
      const sh = bandShade(32, 16, 15, 6.5, cap, { rim: hex(this.color), bands: 3 });
      c.fill((x, y) => ellipse(31, 16, 15, 6.5)(x, y) && y < 20, (x, y) => ((x + y) % 4 === 0 ? mul(sh(x, y), 0.88) : sh(x, y)), 10);
      c.fill((x, y) => y >= 19 && y < 21.5 && x > 18 && x < 46 - (y - 19), [44, 34, 26], 10);
    },
    extras(c, mood) {
      mustache(c, this, '#f0ece4', 6, 2);
      // tea glass (ince belli) bottom right
      const glassC = [200, 210, 220];
      const tea = [178, 52, 24];
      const gx = 47;
      for (let y = 49; y < 62; y++) {
        const w = y < 53 ? 4 : y < 56 ? 2.5 : 4;
        for (let x = gx - w; x <= gx + w; x++) c.set(x, y, Math.abs(x - gx) >= w - 0.6 ? glassC : y < 51 ? mix(tea, [255, 200, 150], 0.3) : tea, 9);
      }
      for (let x = gx - 6; x <= gx + 6; x++) c.set(x, 62, [230, 230, 236], 9);
      if (mood !== 'defeated') {
        c.set(gx - 1, 46, [200, 200, 210]);
        c.set(gx, 45, [200, 200, 210]);
        c.set(gx + 1, 43, [200, 200, 210]);
      }
      // the taken tile in his fingers (menacing / laughing)
      if (mood === 'menacing' || mood === 'laughing') {
        c.fill(ellipse(16, 56, 3.6, 3), hex(this.skin), 9);
        for (let y = 47; y < 54; y++) for (let x = 13; x < 19; x++) c.set(x, y, y === 53 ? [170, 160, 140] : [236, 226, 204], 9);
        c.set(15, 49, [178, 38, 44], 9);
        c.set(16, 49, [178, 38, 44], 9);
        c.set(15, 50, [178, 38, 44], 9);
        c.set(16, 50, [178, 38, 44], 9);
      }
    },
  },
  kaynana: {
    color: '#e0559a',
    bg: '#1a0814',
    skin: '#e2ad8e',
    hair: '#5a4038',
    cloth: '#6a2a4a',
    eyes: '#3a2418',
    brow: '#5a4038',
    lip: '#b04a5a',
    age: true,
    pattern(c, bg, glow) {
      // lace doily dots
      for (let y = 2; y < 64; y += 6)
        for (let x = 2 + ((y / 6) % 2) * 3; x < 64; x += 6) {
          const d = Math.hypot(x - 32, y - 28);
          if (d > 20) c.set(x, y, mix(bg, glow, 0.35), 0);
        }
    },
    collar(c) {
      // cardigan + pearl necklace
      const card = [120, 46, 84];
      c.fill((x, y) => y > 46 && Math.abs(x - 32) < 6, [210, 180, 190], 7);
      c.fill((x, y) => y > 48 && Math.abs(x - 32) >= 6 && Math.abs(x - 32) < 9, card, 7);
      for (let i = -5; i <= 5; i++) c.set(32 + i, 49 + Math.round((i * i) / 9), [244, 240, 230], 7);
    },
    drawHair(c) {
      // grey-brown fringe peeking from the scarf
      const h = hex(this.hair);
      c.fill((x, y) => y > 16 && y < 19.5 && Math.abs(x - 32) < 10, (x, y) => ((x + y) % 3 ? h : mul(h, 1.3)), 8);
    },
    hat(c) {
      // floral headscarf (eşarp) framing the face, knotted under the chin
      const base = hex('#8a2e5e');
      const flower = hex('#f2c94c');
      const leaf = hex('#3aa08a');
      const inside = (x, y) => {
        const outer = ellipse(32, 27, 17, 20)(x, y) && y < 46;
        const faceHole = ellipse(32, 30.5, 12.5, 14)(x, y) && y > 17;
        return outer && !faceHole;
      };
      const sh = bandShade(32, 26, 17, 20, base, { rim: hex(this.color), bands: 3 });
      c.fill(inside, (x, y) => {
        const fx = (Math.floor(x) + Math.floor(y) * 5) % 14;
        if (fx === 0 && Math.floor(y) % 3 === 0) return flower;
        if (fx === 7 && Math.floor(y) % 3 === 1) return leaf;
        return sh(x, y);
      }, 10);
      // knot
      c.fill(ellipse(32, 46, 3.4, 2.4), mul(base, 0.85), 10);
      c.fill((x, y) => y > 46 && y < 52 && Math.abs(x - 32 - (y - 46) * 0.6) < 1.6, mul(base, 0.7), 10);
    },
    extras(c, mood) {
      // reading glasses on the nose tip, gold earrings
      const f = [196, 160, 70];
      for (const ex of [EYE_L, EYE_R]) {
        for (let dx = -3; dx <= 2; dx++) {
          c.set(ex + dx, EYE_Y + 2, f, 6);
          c.set(ex + dx, EYE_Y + 5, f, 6);
        }
        c.set(ex - 3, EYE_Y + 3, f, 6);
        c.set(ex - 3, EYE_Y + 4, f, 6);
        c.set(ex + 2, EYE_Y + 3, f, 6);
        c.set(ex + 2, EYE_Y + 4, f, 6);
      }
      c.set(31, EYE_Y + 3, f, 6);
      c.set(32, EYE_Y + 3, f, 6);
      // mole
      c.set(37, MOUTH_Y - 4, [110, 60, 50]);
      if (mood === 'angry') {
        // wagging finger
        c.fill(ellipse(48, 52, 3.6, 3.4), hex(this.skin), 9);
        for (let y = 40; y < 50; y++) {
          c.set(48, y, hex(this.skin), 9);
          c.set(49, y, mul(hex(this.skin), 0.8), 9);
        }
      }
      if (mood === 'laughing') {
        // covering-mouth hand (gossip laugh)
        c.fill(ellipse(40, MOUTH_Y + 2, 4.2, 3.4), hex(this.skin), 9);
        for (let i = 0; i < 4; i++) c.set(37 + i * 2, MOUTH_Y, mul(hex(this.skin), 0.75), 9);
      }
    },
  },
};

function draw(key, mood) {
  const def = CHARACTERS[key];
  const c = new Canvas();
  background(c, def);
  shoulders(c, def);
  head(c, def);
  def.drawHair?.(c, mood);
  face(c, def, mood);
  def.hat?.(c, mood);
  def.extras?.(c, mood);
  moodTint(c, def, mood);
  // Outlines: body against background, head/hat against background and body.
  c.outline(2, outlineInk);
  c.outline(4, mul(hex(def.skin), 0.42), [0, 2]);
  c.outline(10, outlineInk, [0, 2]);
  c.outline(9, outlineInk, [0, 2]);
  c.outline(8, outlineInk, [0]);
  return c;
}

await mkdir(OUT, { recursive: true });
for (const key of Object.keys(CHARACTERS)) {
  for (const mood of MOODS) {
    const c = draw(key, mood);
    const file = path.join(OUT, `${key}-${mood}.png`);
    await sharp(c.buffer(), { raw: { width: S, height: S, channels: 3 } }).png().toFile(file);
  }
  console.log(`faces: ${key} (${MOODS.length} moods)`);
}
