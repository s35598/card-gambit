#!/usr/bin/env node
/**
 * Generates the 64×64 portraits of the five "rogues" bosses (Marcello Vane,
 * Baron Augustus Crane, Professor Quintus Hale, Silas Crowe, Madame Ophelia
 * Gris) in the four boss moods: menacing, laughing, angry, defeated.
 *
 * Original characters, painted procedurally so they sit next to the
 * cinematic portrait bosses: each portrait is painted at 256×256 with soft,
 * lit shapes (ellipsoid shading, a key light, a coloured rim light, hard
 * dramatic shadows and ink hatching), then downscaled to 64×64 and quantized
 * to a 32-colour palette, the same density as the other portraits. A few
 * pixel-exact details (eye glints, mood marks, "menacing" glyphs) are drawn
 * after the downscale so they stay crisp.
 *
 * Re-run safely (overwrites): `node scripts/gen-boss-faces.mjs`, then
 * `npm run art` writes the WebP siblings and the index.
 * `node scripts/gen-boss-faces.mjs --sheet out.png` also writes a preview sheet.
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'art', 'faces');
const R = 256; // paint resolution
const S = 64; // output resolution
const MOODS = ['menacing', 'laughing', 'angry', 'defeated'];

/* ================================================================== */
/* maths & colour                                                     */
/* ================================================================== */

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const norm3 = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
};
const luma = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];

/** Deterministic value noise in [0, 1]. */
function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function noise(u, v, f) {
  const x = u * f;
  const y = v * f;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const tx = x - xi;
  const ty = y - yi;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const a = lerp(hash(xi, yi), hash(xi + 1, yi), sx);
  const b = lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), sx);
  return lerp(a, b, sy);
}

/** Hair strands radiating from (ox, oy): streaky along the strand, fine across it. */
function strands(c, u, v, ox, oy, k = 1) {
  const a = Math.atan2(v - oy, u - ox);
  const r = Math.hypot(u - ox, v - oy);
  const n = 0.6 * noise(a * 2.2, r * 0.25, 40) + 0.4 * noise(a * 2.2 + 3, r * 0.25, 95);
  return mul(c, 1 - 0.3 * k + 0.6 * k * n);
}

/* ================================================================== */
/* signed-distance shapes (normalized 0..1 coordinates)               */
/* ================================================================== */

const shape = (d, box) => ({ d, box });
const BIG = [-1, -1, 2, 2];

const circle = (cx, cy, r) => shape((u, v) => Math.hypot(u - cx, v - cy) - r, [cx - r, cy - r, cx + r, cy + r]);

function ellipse(cx, cy, rx, ry, rot = 0) {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const m = Math.max(rx, ry);
  return shape(
    (u, v) => {
      const x = u - cx;
      const y = v - cy;
      const px = (x * c + y * s) / rx;
      const py = (-x * s + y * c) / ry;
      const k = Math.hypot(px, py) || 1e-6;
      const gx = (px * c) / rx - (py * s) / ry;
      const gy = (px * s) / rx + (py * c) / ry;
      return ((k - 1) * k) / (Math.hypot(gx, gy) || 1e-6);
    },
    [cx - m, cy - m, cx + m, cy + m],
  );
}

function box(cx, cy, hw, hh, round = 0, rot = 0) {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const m = Math.hypot(hw, hh);
  return shape(
    (u, v) => {
      const x = u - cx;
      const y = v - cy;
      const px = Math.abs(x * c + y * s) - hw + round;
      const py = Math.abs(-x * s + y * c) - hh + round;
      return Math.hypot(Math.max(px, 0), Math.max(py, 0)) + Math.min(Math.max(px, py), 0) - round;
    },
    [cx - m, cy - m, cx + m, cy + m],
  );
}

function poly(pts) {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return shape(
    (u, v) => {
      let d = (u - pts[0][0]) ** 2 + (v - pts[0][1]) ** 2;
      let s = 1;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i++) {
        const ex = pts[j][0] - pts[i][0];
        const ey = pts[j][1] - pts[i][1];
        const wx = u - pts[i][0];
        const wy = v - pts[i][1];
        const t = clamp01((wx * ex + wy * ey) / (ex * ex + ey * ey));
        const bx = wx - ex * t;
        const by = wy - ey * t;
        d = Math.min(d, bx * bx + by * by);
        const c1 = v >= pts[i][1];
        const c2 = v < pts[j][1];
        const c3 = ex * wy > ey * wx;
        if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
      }
      return s * Math.sqrt(d);
    },
    [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
  );
}

/** Quadratic / cubic Bézier sampled to a polyline. */
function bez(p0, p1, p2, p3, n = 18) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = 1 - t;
    if (p3) {
      out.push([
        a * a * a * p0[0] + 3 * a * a * t * p1[0] + 3 * a * t * t * p2[0] + t * t * t * p3[0],
        a * a * a * p0[1] + 3 * a * a * t * p1[1] + 3 * a * t * t * p2[1] + t * t * t * p3[1],
      ]);
    } else {
      out.push([a * a * p0[0] + 2 * a * t * p1[0] + t * t * p2[0], a * a * p0[1] + 2 * a * t * p1[1] + t * t * p2[1]]);
    }
  }
  return out;
}

/** Stroke along a polyline; width `r` is a number or a function of t (0..1). */
function stroke(pts, r) {
  const rf = typeof r === 'function' ? r : () => r;
  const lens = [0];
  for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = lens[lens.length - 1] || 1;
  let rmax = 0;
  for (let i = 0; i <= 10; i++) rmax = Math.max(rmax, rf(i / 10));
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return shape(
    (u, v) => {
      let best = 1e9;
      for (let i = 1; i < pts.length; i++) {
        const ax = pts[i - 1][0];
        const ay = pts[i - 1][1];
        const ex = pts[i][0] - ax;
        const ey = pts[i][1] - ay;
        const l2 = ex * ex + ey * ey || 1e-9;
        const h = clamp01(((u - ax) * ex + (v - ay) * ey) / l2);
        const dist = Math.hypot(u - ax - ex * h, v - ay - ey * h);
        const t = (lens[i - 1] + h * (lens[i] - lens[i - 1])) / total;
        best = Math.min(best, dist - rf(t));
      }
      return best;
    },
    [Math.min(...xs) - rmax, Math.min(...ys) - rmax, Math.max(...xs) + rmax, Math.max(...ys) + rmax],
  );
}
const taper =
  (r0, r1 = 0) =>
  (t) =>
    lerp(r0, r1, t);
const belly = (r) => (t) => r * Math.sin(Math.PI * Math.min(1, Math.max(0.08, t)));

const unite = (...ss) =>
  shape(
    (u, v) => {
      let d = 1e9;
      for (const s of ss) d = Math.min(d, s.d(u, v));
      return d;
    },
    [
      Math.min(...ss.map((s) => s.box[0])),
      Math.min(...ss.map((s) => s.box[1])),
      Math.max(...ss.map((s) => s.box[2])),
      Math.max(...ss.map((s) => s.box[3])),
    ],
  );
const blend = (a, b, k) =>
  shape(
    (u, v) => {
      const da = a.d(u, v);
      const db = b.d(u, v);
      const h = clamp01(0.5 + (0.5 * (db - da)) / k);
      return lerp(db, da, h) - k * h * (1 - h);
    },
    [Math.min(a.box[0], b.box[0]), Math.min(a.box[1], b.box[1]), Math.max(a.box[2], b.box[2]), Math.max(a.box[3], b.box[3])],
  );
const inter = (a, b) =>
  shape(
    (u, v) => Math.max(a.d(u, v), b.d(u, v)),
    [Math.max(a.box[0], b.box[0]), Math.max(a.box[1], b.box[1]), Math.min(a.box[2], b.box[2]), Math.min(a.box[3], b.box[3])],
  );
const minus = (a, b) => shape((u, v) => Math.max(a.d(u, v), -b.d(u, v)), a.box);
/** Half-planes: everything above / below a y, left / right of an x. */
const above = (y) => shape((u, v) => v - y, [-1, -1, 2, y]);
const below = (y) => shape((u, v) => y - v, [-1, y, 2, 2]);
const all = shape(() => -1, BIG);
/** Outline band of width w around a shape's edge. */
const ring = (s, w) => shape((u, v) => Math.abs(s.d(u, v)) - w, [s.box[0] - w, s.box[1] - w, s.box[2] + w, s.box[3] + w]);

/* ================================================================== */
/* painter                                                            */
/* ================================================================== */

/** Camera: the frame shows the scene zoomed by Z around (CX, CY). */
const Z = 1.5;
const CX = 0.5;
const CY = 0.53;
const toU = (px) => CX + ((px + 0.5) / R - 0.5) / Z;
const toV = (py) => CY + ((py + 0.5) / R - 0.5) / Z;
const toPx = (u) => ((u - CX) * Z + 0.5) * R;
const toPy = (v) => ((v - CY) * Z + 0.5) * R;

class Painter {
  constructor() {
    this.c = new Float32Array(R * R * 3);
  }
  /**
   * Paint `s` with `col` (rgb or fn(u, v, d) → rgb). Options: alpha (number
   * or fn), feather (soft edge width, normalized), mode normal|multiply|add|screen.
   */
  fill(s, col, o = {}) {
    const feather = o.feather ?? 1.1 / R / Z;
    const alpha = o.alpha ?? 1;
    const mode = o.mode ?? 'normal';
    const pad = feather * 1.5;
    const x0 = Math.max(0, Math.floor(toPx(s.box[0] - pad)));
    const y0 = Math.max(0, Math.floor(toPy(s.box[1] - pad)));
    const x1 = Math.min(R - 1, Math.ceil(toPx(s.box[2] + pad)));
    const y1 = Math.min(R - 1, Math.ceil(toPy(s.box[3] + pad)));
    const fc = typeof col === 'function';
    const fa = typeof alpha === 'function';
    for (let py = y0; py <= y1; py++) {
      const v = toV(py);
      for (let px = x0; px <= x1; px++) {
        const u = toU(px);
        const d = s.d(u, v);
        const cov = clamp01(0.5 - d / feather);
        if (cov <= 0) continue;
        const a = cov * (fa ? alpha(u, v, d) : alpha);
        if (a <= 0) continue;
        const c = fc ? col(u, v, d) : col;
        const i = (py * R + px) * 3;
        for (let k = 0; k < 3; k++) {
          const dst = this.c[i + k];
          if (mode === 'normal') this.c[i + k] = dst + (c[k] - dst) * a;
          else if (mode === 'multiply') this.c[i + k] = dst * lerp(1, c[k] / 255, a);
          else if (mode === 'add') this.c[i + k] = dst + c[k] * a;
          else if (mode === 'screen') this.c[i + k] = 255 - (255 - dst) * (1 - (c[k] / 255) * a);
        }
      }
    }
  }
  shade(s, k, feather = 0.02, alpha = 1) {
    this.fill(s, [255 * k, 255 * k, 255 * k], {
      mode: 'multiply',
      feather,
      alpha,
    });
  }
  glow(s, col, k = 1, feather = 0.04) {
    this.fill(s, col, { mode: 'add', feather, alpha: k });
  }
  grade(fn) {
    for (let py = 0; py < R; py++)
      for (let px = 0; px < R; px++) {
        const i = (py * R + px) * 3;
        const out = fn([this.c[i], this.c[i + 1], this.c[i + 2]], toU(px), toV(py));
        this.c[i] = out[0];
        this.c[i + 1] = out[1];
        this.c[i + 2] = out[2];
      }
  }
  bytes() {
    const b = Buffer.alloc(R * R * 3);
    for (let i = 0; i < b.length; i++) b[i] = Math.max(0, Math.min(255, Math.round(this.c[i])));
    return b;
  }
}

/** Pixel-exact layer drawn on the 64×64 image after the downscale. */
class Pixels {
  constructor(buf) {
    this.b = buf;
  }
  set(x, y, c, a = 1) {
    if (x < 0 || y < 0 || x >= S || y >= S) return;
    const i = (y * S + x) * 3;
    for (let k = 0; k < 3; k++) this.b[i + k] = Math.round(lerp(this.b[i + k], c[k], a));
  }
  get(x, y) {
    const i = (y * S + x) * 3;
    return [this.b[i], this.b[i + 1], this.b[i + 2]];
  }
  /** Glyph from rectangles, slanted by `skew` px per row, with a 1px ink outline. */
  glyph(rects, x, y, col, ink = [10, 6, 14], skew = 0) {
    const on = new Set();
    for (const [rx, ry, w, h] of rects)
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) on.add(`${rx + i - Math.floor((ry + j) * skew)},${ry + j}`);
    const edge = new Set();
    for (const k of on) {
      const [a, b] = k.split(',').map(Number);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!on.has(`${a + dx},${b + dy}`)) edge.add(`${a + dx},${b + dy}`);
    }
    for (const k of edge) {
      const [a, b] = k.split(',').map(Number);
      this.set(x + a, y + b, ink);
    }
    for (const k of on) {
      const [a, b] = k.split(',').map(Number);
      this.set(x + a, y + b, b <= 3 ? mix(col, [255, 255, 255], 0.35) : col);
    }
  }
}

/* ================================================================== */
/* lighting                                                           */
/* ================================================================== */

/** Scene lighting for the character being painted. */
let SCENE = {
  L: norm3([-0.55, -0.5, 0.68]),
  amb: 0.22,
  rim: [255, 80, 60],
  rimDir: [0.9, -0.15],
  rimK: 0.9,
  warm: [255, 238, 220],
};

/**
 * Colour function shading `base` as if it were the front of an ellipsoid
 * centred on (cx, cy) with radii (rx, ry).
 */
function lit(base, e, o = {}) {
  const b = typeof base === 'string' ? hex(base) : base;
  const amb = o.amb ?? SCENE.amb;
  const gloss = o.gloss ?? 0;
  const shin = o.shin ?? 18;
  const rimK = o.rimK ?? SCENE.rimK;
  const L = o.L ?? SCENE.L;
  const H = norm3([L[0], L[1], L[2] + 1]);
  const tex = o.tex;
  const hard = o.hard ?? 0.35;
  return (u, v) => {
    let nx = (u - e.cx) / e.rx;
    let ny = (v - e.cy) / e.ry;
    const q = nx * nx + ny * ny;
    if (q > 0.98) {
      const k = Math.sqrt(0.98 / q);
      nx *= k;
      ny *= k;
    }
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    let diff = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
    // Push towards a two-tone, painted look: a hard terminator.
    diff = lerp(diff, smooth(0.18, 0.42, diff), hard);
    let c = b;
    if (tex) c = tex(c, u, v);
    let out = mul(c, amb + (1 - amb) * diff * (o.gain ?? 1));
    out = [(out[0] * SCENE.warm[0]) / 255, (out[1] * SCENE.warm[1]) / 255, (out[2] * SCENE.warm[2]) / 255];
    if (gloss) {
      const sp = Math.pow(Math.max(0, nx * H[0] + ny * H[1] + nz * H[2]), shin) * gloss;
      out = add(out, [255, 250, 240], sp);
    }
    const rimv = Math.pow(1 - nz, 2.2) * clamp01(nx * SCENE.rimDir[0] + ny * SCENE.rimDir[1]) * rimK;
    out = add(out, SCENE.rim, rimv);
    return out;
  };
}

/* ================================================================== */
/* moods                                                              */
/* ================================================================== */

const MOOD = {
  menacing: {
    browIn: 0.02,
    browOut: -0.01,
    arch: -0.006,
    lid: 0.32,
    look: [0.003, -0.001],
    eyes: 'open',
    mouth: 'smirk',
    dy: 0,
    iris: 0.85,
  },
  laughing: {
    browIn: -0.012,
    browOut: -0.004,
    arch: -0.012,
    lid: 0,
    look: [0, 0],
    eyes: 'happy',
    mouth: 'laugh',
    dy: -0.012,
    iris: 1,
  },
  angry: {
    browIn: 0.03,
    browOut: -0.016,
    arch: 0.004,
    lid: 0.05,
    look: [0, 0],
    eyes: 'open',
    mouth: 'grit',
    dy: 0,
    iris: 0.62,
  },
  defeated: {
    browIn: -0.02,
    browOut: 0.014,
    arch: -0.002,
    lid: 0.55,
    look: [-0.002, 0.007],
    eyes: 'open',
    mouth: 'frown',
    dy: 0.016,
    iris: 0.9,
  },
};

/* ================================================================== */
/* the face                                                           */
/* ================================================================== */

/**
 * Face anchors for a character in a mood (dy tilts the head up/down).
 * Everything above the neck is drawn relative to these.
 */
function anchors(C, M) {
  const dy = M.dy;
  const F = {
    dy,
    y: (v) => v + dy,
    ey: 0.475 + dy, // eye line
    ex: C.eyeGap ?? 0.088, // eye half spacing
    by: 0.437 + dy, // brow line
    ny: 0.6 + dy, // nose tip
    my: 0.685 + dy, // mouth line
    chin: (C.chin ?? 0.77) + dy,
    head: { cx: 0.5, cy: 0.49 + dy, rx: 0.25, ry: 0.33 },
  };
  return F;
}

function faceShape(C, F) {
  const jw = C.jaw ?? 0.16;
  const cw = C.chinW ?? 0.04;
  const cranium = ellipse(0.5, F.y(0.43), C.headW ?? 0.205, 0.25);
  const jaw = poly([
    [0.5 - (C.headW ?? 0.205) + 0.005, F.y(0.47)],
    [0.5 + (C.headW ?? 0.205) - 0.005, F.y(0.47)],
    [0.5 + jw, F.y(0.69)],
    [0.5 + cw, F.chin],
    [0.5 - cw, F.chin],
    [0.5 - jw, F.y(0.69)],
  ]);
  return blend(cranium, jaw, 0.035);
}

function skinFn(C, F) {
  const base = hex(C.skin);
  return lit(base, F.head, {
    tex: (c, u, v) => {
      // Warm cheeks / nose, cooler jaw, faint texture.
      const cheek = Math.exp(-(((Math.abs(u - 0.5) - 0.11) / 0.05) ** 2) - ((v - F.y(0.57)) / 0.04) ** 2);
      const nose = Math.exp(-(((u - 0.505) / 0.02) ** 2) - ((v - F.y(0.6)) / 0.02) ** 2);
      let out = mix(c, [c[0] * 1.08, c[1] * 0.86, c[2] * 0.84], 0.5 * cheek + 0.4 * nose);
      if (C.stubble) {
        const jaw = smooth(F.y(0.62), F.y(0.7), v) * (1 - smooth(0.0, 0.02, Math.abs(u - 0.5) - 0.17));
        out = mix(out, mul(out, 0.62), jaw * C.stubble * (0.55 + 0.45 * noise(u, v, 90)));
      }
      // Mottled skin: warm/cool variation and fine grain.
      const n = noise(u, v, 22);
      out = mix(out, [out[0] * 1.05, out[1] * 0.92, out[2] * 0.95], n * 0.5);
      return mul(out, 0.93 + 0.12 * noise(u, v, 95));
    },
    hard: C.hard ?? 0.2,
    amb: 0.1,
    gain: 1.2,
    L: C.skinLight ? norm3(C.skinLight) : norm3([SCENE.L[0] * 1.05, SCENE.L[1] * 0.8, SCENE.L[2] * 0.9]),
  });
}

function drawEars(P, C, F) {
  const sk = skinFn(C, F);
  for (const s of [-1, 1]) {
    const ex = 0.5 + s * ((C.headW ?? 0.205) + 0.01);
    const ear = ellipse(ex, F.y(0.505), 0.028, 0.052, s * 0.15);
    P.fill(ear, sk);
    P.shade(ellipse(ex + s * 0.004, F.y(0.505), 0.014, 0.032), 0.55, 0.012);
  }
}

function drawHead(P, C, M, F) {
  const sk = skinFn(C, F);
  // neck
  const neck = box(0.5, 0.86, C.neckW ?? 0.1, 0.13, 0.04);
  P.fill(neck, lit(mul(hex(C.skin), 0.92), { cx: 0.5, cy: 0.86, rx: 0.1, ry: 0.5 }));
  P.shade(ellipse(0.5, F.chin + 0.02, 0.13, 0.06), 0.35, 0.04);
  drawEars(P, C, F);
  const face = faceShape(C, F);
  P.fill(face, sk);
  P.fill(ring(face, 0.003), [12, 6, 10], {
    alpha: (u) => 0.6 * clamp01((u - 0.55) * 6),
  });
  // Hard cast shadow on the far side of the face (chiaroscuro).
  P.shade(
    inter(
      face,
      poly([
        [0.6, 0],
        [1, 0],
        [1, 1],
        [0.6, 1],
        [0.655, F.y(0.6)],
        [0.635, F.y(0.45)],
      ]),
    ),
    0.66,
    0.06,
  );
  // Cheekbone hollows and jaw shading.
  P.shade(ellipse(0.635, F.y(0.6), 0.04, 0.06, -0.4), 0.7 - (C.gaunt ?? 0) * 0.2, 0.04);
  if (C.gaunt) P.shade(ellipse(0.365, F.y(0.61), 0.03, 0.05, 0.4), 0.85, 0.04);
  P.shade(inter(face, below(F.y(0.7))), 0.86, 0.05);
  // Brow ridge / eye sockets.
  for (const s of [-1, 1]) P.shade(ellipse(0.5 + s * F.ex, F.ey - 0.006, 0.064, 0.04), s > 0 ? 0.38 : 0.5, 0.035);
  // Cheekbone and brow-ridge highlights on the lit side.
  P.fill(ellipse(0.39, F.y(0.535), 0.045, 0.02, -0.3), [255, 235, 215], {
    mode: 'add',
    feather: 0.03,
    alpha: 0.18,
  });
  P.fill(ellipse(0.41, F.y(0.43), 0.05, 0.014), [255, 235, 215], {
    mode: 'add',
    feather: 0.025,
    alpha: 0.14,
  });
  P.fill(ellipse(0.5, F.chin - 0.025, 0.035, 0.018), [255, 235, 215], {
    mode: 'add',
    feather: 0.025,
    alpha: 0.14,
  });
  // Forehead highlight, nose bridge highlight.
  P.fill(ellipse(0.45, F.y(0.37), 0.08, 0.05), [255, 240, 220], {
    mode: 'add',
    feather: 0.06,
    alpha: 0.12,
  });
}

function drawEyes(P, C, M, F) {
  const lash = hex(C.lash ?? '#1a0f12');
  const iris = hex(C.eye);
  for (const s of [-1, 1]) {
    const cx = 0.5 + s * F.ex;
    const cy = F.ey;
    const tilt = s * (C.eyeTilt ?? -0.12);
    const w = 0.042;
    const h = 0.02;
    const almond = ellipse(cx, cy, w, h, tilt);
    if (M.eyes === 'happy') {
      // Closed, crescent "laughing" eyes.
      const arc = bez([cx - w, cy + 0.004], [cx, cy - 0.022], [cx + w, cy + 0.004]);
      P.fill(stroke(arc, belly(0.0075)), lash);
      P.fill(stroke(bez([cx - w * 0.8, cy + 0.016], [cx, cy + 0.024], [cx + w * 0.8, cy + 0.016]), belly(0.002)), mul(hex(C.skin), 0.5), {
        alpha: 0.7,
      });
      continue;
    }
    // sclera, shaded under the lid
    P.fill(almond, (u, v) => mix([226, 212, 200], [110, 90, 92], smooth(cy + h * 0.6, cy - h, v) * 0.75 + (s > 0 ? 0.25 : 0)));
    const ix = cx + M.look[0] - s * 0.002;
    const iy = cy + M.look[1];
    const ir = 0.019 * M.iris;
    const irisS = inter(circle(ix, iy, ir), almond);
    P.fill(irisS, (u, v) => mix(mul(iris, 1.2), mul(iris, 0.3), clamp01((Math.hypot(u - ix, v - iy) / ir) * 0.8 + (iy - v) * 30)));
    P.fill(inter(ring(circle(ix, iy, ir), 0.002), almond), mul(iris, 0.2));
    P.fill(inter(circle(ix, iy, ir * 0.45), almond), [8, 5, 8]);
    if (C.glowEyes) P.glow(circle(ix, iy, ir * 1.2), mul(iris, 0.9), 0.55, 0.02);
    // upper lid: skin above the lid line
    const lidY = cy - h * 1.1 + M.lid * h * 1.7;
    const lidS = inter(ellipse(cx, cy, w * 1.15, h * 1.6, tilt), above(lidY));
    P.fill(lidS, (u, v) => mul(skinFn(C, F)(u, v), 0.82));
    if (C.eyeshadow) P.fill(lidS, hex(C.eyeshadow), { alpha: 0.6 });
    // lash line: heavy, thicker at the outer corner
    const lx0 = cx - s * w * 1.05;
    const lx1 = cx + s * w * 1.12;
    const lashPts = bez([lx0, cy + 0.002 + M.lid * 0.004], [cx, lidY - 0.004], [lx1, cy - 0.006 - (C.eyeTilt ?? -0.12) * -0.02]);
    P.fill(
      stroke(lashPts, (t) => lerp(0.0035, 0.0075, t)),
      lash,
    );
    // lower lid line
    P.fill(
      stroke(bez([cx - w * 0.9, cy + h * 0.6], [cx, cy + h * 1.25], [cx + w * 0.95, cy + h * 0.5]), belly(0.0018)),
      mul(hex(C.skin), 0.45),
      { alpha: 0.75 },
    );
    // bags / age lines
    if ((C.age ?? 0) > 0.3)
      P.fill(
        stroke(bez([cx - w * 0.7, cy + h * 2.2], [cx, cy + h * 2.9], [cx + w * 0.9, cy + h * 1.8]), belly(0.0016)),
        mul(hex(C.skin), 0.5),
        { alpha: C.age * 0.8 },
      );
    if ((C.age ?? 0) > 0.5)
      for (let i = 0; i < 2; i++)
        P.fill(
          stroke(
            [
              [cx + s * w * 1.2, cy - 0.004 + i * 0.008],
              [cx + s * w * 1.7, cy - 0.01 + i * 0.012],
            ],
            taper(0.0016, 0.0004),
          ),
          mul(hex(C.skin), 0.5),
          { alpha: 0.7 },
        );
  }
}

function drawBrows(P, C, M, F) {
  const col = hex(C.brow);
  for (const s of [-1, 1]) {
    const cx = 0.5 + s * F.ex;
    const inner = [cx - s * 0.038, F.by + M.browIn + 0.006];
    const outer = [cx + s * 0.05, F.by + M.browOut + 0.006];
    const mid = [cx + s * 0.012, F.by + M.arch - 0.008 + (M.browIn + M.browOut) * 0.35];
    const pts = bez(inner, mid, outer);
    const th = C.browW ?? 0.011;
    P.fill(
      stroke(pts, (t) => th * (t < 0.3 ? lerp(0.8, 1.1, t / 0.3) : lerp(1.1, 0.35, (t - 0.3) / 0.7))),
      (u, v) => mix(col, mul(col, 0.55), (s > 0 ? 0.4 : 0) + 0.3 * noise(u, v, 120)),
    );
    if (M.browIn > 0.02) {
      // furrow between the brows
      P.fill(
        stroke(
          [
            [0.5 - s * 0.012, F.by + 0.006],
            [0.5 - s * 0.006, F.by + 0.03],
          ],
          taper(0.0022, 0.0006),
        ),
        mul(hex(C.skin), 0.4),
        { alpha: 0.85 },
      );
    }
    if (M.browIn < -0.015) {
      P.fill(
        stroke(bez([0.5 - 0.04, F.by - 0.035], [0.5, F.by - 0.045], [0.5 + 0.04, F.by - 0.035]), belly(0.0018)),
        mul(hex(C.skin), 0.5),
        { alpha: 0.7 },
      );
    }
  }
}

function drawNose(P, C, M, F) {
  const sk = hex(C.skin);
  const len = C.noseLen ?? 1;
  const tipY = F.y(0.5 + 0.1 * len);
  // shadow side, with a sharp ink edge
  P.shade(
    poly([
      [0.508, F.y(0.52)],
      [0.524, F.y(0.57)],
      [0.54, tipY + 0.008],
      [0.52, tipY + 0.02],
      [0.505, tipY + 0.012],
    ]),
    0.6,
    0.02,
  );
  P.fill(stroke(bez([0.51, F.y(0.53)], [0.522, F.y(0.57)], [0.53, tipY + 0.004]), taper(0.0012, 0.003)), mul(sk, 0.3), { alpha: 0.85 });
  // bridge highlight
  P.fill(
    stroke(
      [
        [0.494, F.y(0.52)],
        [0.492, tipY - 0.012],
      ],
      taper(0.004, 0.006),
    ),
    [255, 240, 225],
    { mode: 'add', alpha: 0.2, feather: 0.01 },
  );
  P.fill(circle(0.496, tipY - 0.004, 0.008), [255, 240, 225], {
    mode: 'add',
    alpha: 0.25,
    feather: 0.008,
  });
  // nostrils and wings
  for (const s of [-1, 1]) P.fill(ellipse(0.502 + s * 0.016, tipY + 0.013, 0.0075, 0.0038, s * 0.3), mul(sk, 0.25));
  P.fill(stroke(bez([0.478, tipY - 0.004], [0.474, tipY + 0.012], [0.49, tipY + 0.017]), belly(0.0022)), mul(sk, 0.42), { alpha: 0.8 });
  P.shade(ellipse(0.505, tipY + 0.03, 0.03, 0.012), 0.75, 0.015);
}

function drawMouth(P, C, M, F) {
  const sk = hex(C.skin);
  const lipC = hex(C.lip ?? '#a05a50');
  const ink = mul(sk, 0.22);
  const my = F.my;
  const w = C.mouthW ?? 0.062;
  const folds = (k, spread = 0) => {
    for (const s of [-1, 1])
      P.fill(
        stroke(
          bez([0.5 + s * 0.03, F.y(0.615)], [0.5 + s * (0.058 + spread), F.y(0.645)], [0.5 + s * (0.062 + spread), my + 0.012]),
          taper(0.0035, 0.0008),
        ),
        mul(sk, 0.35),
        { alpha: k },
      );
  };
  if (M.mouth === 'smirk') {
    folds(0.45 + (C.age ?? 0) * 0.3);
    // lower lip
    P.fill(ellipse(0.5, my + 0.011, w * 0.62, 0.0095), lit(lipC, { cx: 0.5, cy: my, rx: 0.08, ry: 0.04 }, { gloss: C.lipGloss ?? 0.3 }));
    P.fill(stroke(bez([0.5 - w * 0.5, my + 0.02], [0.5, my + 0.025], [0.5 + w * 0.5, my + 0.02]), belly(0.002)), mul(sk, 0.4), {
      alpha: 0.7,
    });
    // upper lip
    P.fill(
      poly([
        [0.5 - w, my + 0.002],
        [0.485, my - 0.008],
        [0.5, my - 0.005],
        [0.515, my - 0.009],
        [0.5 + w, my - 0.01],
        [0.5 + w * 0.4, my + 0.003],
      ]),
      mul(lipC, 0.72),
    );
    const line = bez([0.5 - w, my + 0.003], [0.5, my + 0.006], [0.5 + w * 1.05, my - 0.012]);
    P.fill(
      stroke(line, (t) => lerp(0.0035, 0.0055, t)),
      ink,
    );
    // dimple on the raised side
    P.fill(
      stroke(
        [
          [0.5 + w * 1.05, my - 0.016],
          [0.5 + w * 1.2, my - 0.006],
        ],
        taper(0.0028, 0.0006),
      ),
      mul(sk, 0.35),
    );
    P.shade(ellipse(0.5, my + 0.03, 0.035, 0.012), 0.7, 0.015);
  } else if (M.mouth === 'laugh') {
    folds(0.85, 0.008);
    const open = inter(ellipse(0.5, my + 0.004, w * 1.15, 0.05), below(my - 0.016));
    P.fill(open, [40, 8, 14]);
    P.fill(inter(open, ellipse(0.5, my + 0.045, w * 0.75, 0.022)), lit('#b8404a', { cx: 0.5, cy: my + 0.03, rx: 0.06, ry: 0.03 }));
    P.fill(inter(open, above(my - 0.0)), (u) => mix([250, 246, 236], [180, 170, 160], clamp01((u - 0.47) * 8)));
    P.fill(
      stroke(
        [
          [0.48, my - 0.012],
          [0.48, my],
        ],
        0.0008,
      ),
      [120, 100, 90],
      { alpha: 0.5 },
    );
    P.fill(
      stroke(
        [
          [0.52, my - 0.012],
          [0.52, my],
        ],
        0.0008,
      ),
      [120, 100, 90],
      { alpha: 0.5 },
    );
    // lips around the open mouth
    P.fill(
      minus(ellipse(0.5, my + 0.008, w * 1.28, 0.05), open),
      (u, v) => (v > my + 0.02 ? lit(lipC, { cx: 0.5, cy: my + 0.02, rx: 0.08, ry: 0.06 }, { gloss: 0.05 })(u, v) : mul(lipC, 0.75)),
      { alpha: (u) => (Math.abs(u - 0.5) < w * 1.18 ? 1 : 0) },
    );
    P.fill(stroke(bez([0.5 - w * 1.2, my - 0.008], [0.5, my - 0.022], [0.5 + w * 1.2, my - 0.008]), belly(0.003)), ink);
    P.shade(ellipse(0.5, my + 0.07, 0.04, 0.014), 0.7, 0.015);
  } else if (M.mouth === 'grit') {
    folds(0.95, 0.004);
    const mouth = box(0.5, my + 0.002, w * 1.1, 0.02, 0.008);
    P.fill(mouth, [30, 10, 12]);
    const teeth = box(0.5, my + 0.002, w * 1.0, 0.015, 0.004);
    P.fill(teeth, (u) => mix([248, 240, 222], [170, 155, 140], clamp01((u - 0.47) * 9)));
    P.fill(
      stroke(
        [
          [0.5 - w, my + 0.002],
          [0.5 + w, my + 0.002],
        ],
        0.0012,
      ),
      [60, 30, 30],
    );
    for (let i = -3; i <= 3; i++)
      P.fill(
        stroke(
          [
            [0.5 + i * w * 0.3, my - 0.014],
            [0.5 + i * w * 0.3, my + 0.017],
          ],
          0.0022,
        ),
        [70, 40, 38],
      );
    P.fill(ring(mouth, 0.0025), [25, 8, 10]);
    P.fill(stroke(bez([0.5 - w * 1.15, my - 0.016], [0.5, my - 0.026], [0.5 + w * 1.15, my - 0.016]), belly(0.0035)), mul(lipC, 0.6));
    P.fill(
      stroke(bez([0.5 - w * 1.1, my + 0.02], [0.5, my + 0.03], [0.5 + w * 1.1, my + 0.02]), belly(0.004)),
      lit(lipC, { cx: 0.5, cy: my, rx: 0.08, ry: 0.05 }),
    );
    P.shade(ellipse(0.5, my + 0.045, 0.035, 0.012), 0.7, 0.015);
  } else {
    // defeated: trembling, downturned
    folds(0.5);
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const x = 0.5 - w * 0.95 + t * w * 1.9;
      pts.push([x, my + 0.004 - Math.sin(Math.PI * t) * 0.012 + Math.sin(t * Math.PI * 5) * 0.0025]);
    }
    P.fill(ellipse(0.5, my + 0.013, w * 0.55, 0.008), lit(mul(lipC, 0.85), { cx: 0.5, cy: my, rx: 0.08, ry: 0.04 }));
    P.fill(stroke(pts, belly(0.0034)), ink);
    P.shade(ellipse(0.5, my + 0.03, 0.035, 0.012), 0.72, 0.015);
  }
}

/** JoJo-style ink hatching: short parallel strokes. */
function hatch(P, x, y, n, dx, dy, len, col, alpha = 0.6, w = 0.0018) {
  for (let i = 0; i < n; i++) {
    const ox = x + i * dx;
    const oy = y + i * dy;
    P.fill(
      stroke(
        [
          [ox, oy],
          [ox + len[0], oy + len[1]],
        ],
        taper(w, w * 0.3),
      ),
      col,
      { alpha },
    );
  }
}

function drawFaceDetails(P, C, M, F) {
  drawBrows(P, C, M, F);
  drawEyes(P, C, M, F);
  drawNose(P, C, M, F);
  drawMouth(P, C, M, F);
  const ink = mul(hex(C.skin), 0.3);
  // cheek hatching (stronger on the shadow side)
  hatch(P, 0.625, F.y(0.545), 4, 0.009, -0.002, [0.006, 0.034], ink, 0.6);
  // chin cleft / chin line
  P.fill(stroke(bez([0.48, F.chin - 0.014], [0.5, F.chin - 0.004], [0.52, F.chin - 0.014]), belly(0.0018)), ink, { alpha: 0.5 });
  if (C.mole) P.fill(circle(C.mole[0], F.y(C.mole[1]), 0.0035), [60, 30, 30]);
}

/* ================================================================== */
/* shared props                                                       */
/* ================================================================== */

function bgRadial(P, inner, outer, cx = 0.5, cy = 0.45, r = 0.65) {
  const a = hex(inner);
  const b = hex(outer);
  P.fill(all, (u, v) => mix(a, b, smooth(0, r, Math.hypot(u - cx, (v - cy) * 0.9))));
}

/** Broad shoulders silhouette, with a jacket colour function. */
function shoulders(w = 0.43, top = 0.84) {
  return blend(
    poly([
      [0.5 - w, 1.05],
      [0.5 - w + 0.02, top + 0.06],
      [0.5 - 0.12, top],
      [0.5 + 0.12, top],
      [0.5 + w - 0.02, top + 0.06],
      [0.5 + w, 1.05],
    ]),
    ellipse(0.5, 1.0, w, 0.15),
    0.05,
  );
}

function cardProp(P, cx, cy, rot, suitCol = '#c8243c') {
  const c = box(cx, cy, 0.04, 0.058, 0.008, rot);
  P.fill(box(cx + 0.006, cy + 0.006, 0.04, 0.058, 0.008, rot), [0, 0, 0], {
    alpha: 0.4,
    feather: 0.01,
  });
  P.fill(c, (u) => mix([252, 248, 236], [200, 190, 175], clamp01((u - cx + 0.04) * 8)));
  P.fill(box(cx, cy, 0.034, 0.052, 0.006, rot), [180, 30, 50], { alpha: 0 });
  // diamond
  const s = Math.sin(rot);
  const k = Math.cos(rot);
  const rp = (x, y) => [cx + x * k - y * s, cy + x * s + y * k];
  P.fill(poly([rp(0, -0.022), rp(0.015, 0), rp(0, 0.022), rp(-0.015, 0)]), hex(suitCol));
  P.fill(poly([rp(-0.028, -0.048), rp(-0.018, -0.048), rp(-0.018, -0.036), rp(-0.028, -0.036)]), hex(suitCol));
}

/* ================================================================== */
/* characters                                                         */
/* ================================================================== */

const CHARACTERS = {
  /* -------- Marcello Vane, "The Pickpocket" (rule: steals your highest card) -------- */
  marcello: {
    scene: {
      L: norm3([-0.6, -0.45, 0.66]),
      amb: 0.2,
      rim: [255, 190, 70],
      rimDir: [0.95, -0.1],
      rimK: 1.1,
      warm: [255, 236, 214],
    },
    skin: '#e2b48c',
    lip: '#a8645a',
    eye: '#d8b030',
    brow: '#14141e',
    lash: '#0e0a10',
    jaw: 0.145,
    chinW: 0.035,
    chin: 0.795,
    mole: [0.425, 0.575],
    accent: [255, 200, 80],
    glyph: [235, 180, 60],
    background(P) {
      bgRadial(P, '#4a2a10', '#08040a', 0.5, 0.4, 0.62);
      // falling cards in the dark
      for (const [x, y, r, a] of [
        [0.1, 0.14, -0.5, 0.35],
        [0.88, 0.1, 0.4, 0.3],
        [0.93, 0.5, -0.2, 0.22],
        [0.06, 0.52, 0.3, 0.2],
      ])
        P.fill(box(x, y, 0.035, 0.05, 0.006, r), [230, 200, 150], { alpha: a });
      P.fill(all, [255, 170, 60], {
        mode: 'add',
        alpha: (u, v) => 0.25 * Math.exp(-(((u - 0.82) / 0.2) ** 2) - ((v - 0.3) / 0.3) ** 2),
      });
    },
    body(P) {
      const sh = shoulders(0.45, 0.85);
      P.fill(sh, lit('#ece6da', { cx: 0.5, cy: 0.95, rx: 0.5, ry: 0.2 }, { amb: 0.3 }));
      // black shirt V and gold tie
      P.fill(
        poly([
          [0.41, 0.84],
          [0.59, 0.84],
          [0.5, 1.02],
        ]),
        lit('#1b1a20', { cx: 0.5, cy: 0.9, rx: 0.1, ry: 0.2 }, { gloss: 0.3 }),
      );
      P.fill(
        poly([
          [0.485, 0.86],
          [0.515, 0.86],
          [0.525, 1.0],
          [0.5, 1.03],
          [0.475, 1.0],
        ]),
        lit('#d4a828', { cx: 0.5, cy: 0.9, rx: 0.06, ry: 0.2 }, { gloss: 0.8, shin: 10 }),
      );
      P.fill(
        poly([
          [0.48, 0.845],
          [0.52, 0.845],
          [0.515, 0.87],
          [0.485, 0.87],
        ]),
        lit('#e6be3a', { cx: 0.5, cy: 0.85, rx: 0.04, ry: 0.04 }, { gloss: 0.8 }),
      );
      // peaked lapels
      for (const s of [-1, 1]) {
        P.fill(
          poly([
            [0.5 + s * 0.09, 0.84],
            [0.5 + s * 0.2, 0.86],
            [0.5 + s * 0.27, 0.85],
            [0.5 + s * 0.22, 0.92],
            [0.5 + s * 0.07, 1.02],
          ]),
          lit('#f6f2ea', { cx: 0.5 + s * 0.15, cy: 0.9, rx: 0.15, ry: 0.15 }),
          {},
        );
        P.fill(
          stroke(
            [
              [0.5 + s * 0.09, 0.84],
              [0.5 + s * 0.07, 1.02],
            ],
            0.003,
          ),
          [120, 110, 100],
          { alpha: 0.7 },
        );
      }
      // gold rose pin
      P.fill(circle(0.33, 0.9, 0.018), lit('#d43a4a', { cx: 0.33, cy: 0.9, rx: 0.02, ry: 0.02 }, { gloss: 0.5 }));
      P.fill(stroke(bez([0.32, 0.895], [0.335, 0.885], [0.34, 0.9]), 0.002), [110, 20, 30]);
    },
    hairBack(P, M, F) {
      P.fill(ellipse(0.5, F.y(0.36), 0.235, 0.2), [16, 16, 26]);
    },
    hairFront(P, M, F) {
      const hairline = poly([
        [0.2, -0.1],
        [0.8, -0.1],
        [0.8, F.y(0.42)],
        [0.71, F.y(0.36)],
        [0.62, F.y(0.315)],
        [0.5, F.y(0.335)],
        [0.38, F.y(0.315)],
        [0.29, F.y(0.36)],
        [0.2, F.y(0.42)],
      ]);
      const mass = inter(blend(ellipse(0.5, F.y(0.33), 0.232, 0.2), ellipse(0.5, F.y(0.2), 0.2, 0.12), 0.04), hairline);
      const base = lit('#15151f', { cx: 0.47, cy: F.y(0.28), rx: 0.26, ry: 0.24 }, { gloss: 0.45, shin: 9, hard: 0.2 });
      P.fill(mass, (u, v) => {
        // slicked-back strands sweeping from the hairline to the crown
        const a = Math.atan2(v - F.y(0.45), u - 0.5);
        const band = Math.pow(0.5 + 0.5 * Math.sin(a * 9 + noise(u, v, 12) * 3), 4);
        const c = strands(base(u, v), u, v, 0.5, F.y(0.5), 1.1);
        return add(c, [90, 110, 190], 0.2 * band * smooth(F.y(0.42), F.y(0.2), v));
      });
      // the single loose curl on the forehead
      const curl = bez([0.54, F.y(0.32)], [0.6, F.y(0.36)], [0.52, F.y(0.42)], [0.55, F.y(0.4)], 24);
      P.fill(stroke(curl, taper(0.009, 0.002)), lit('#22223a', { cx: 0.56, cy: F.y(0.36), rx: 0.05, ry: 0.06 }, { gloss: 0.8 }));
      // forehead shadow under the hair
      P.shade(inter(faceShape(this, F), below(F.y(0.315))), 0.9, 0.03, (u, v) => smooth(F.y(0.4), F.y(0.33), v));
    },
    extras(P, M, F) {
      // gold earring on the far ear
      P.fill(circle(0.712, F.y(0.545), 0.008), lit('#f0c040', { cx: 0.712, cy: F.y(0.545), rx: 0.01, ry: 0.01 }, { gloss: 1 }));
      // gloved hand holding the stolen card
      const hx = 0.27;
      const hy = M.mouth === 'frown' ? 0.9 : 0.8;
      const rot = M.mouth === 'laugh' ? -0.55 : M.mouth === 'grit' ? -0.1 : -0.35;
      cardProp(P, hx - 0.01, hy - 0.11, rot);
      const gold = (cx, cy, rx, ry) => lit('#c8961e', { cx, cy, rx, ry }, { gloss: 1.2, shin: 8, amb: 0.3 });
      P.fill(ellipse(hx, hy, 0.05, 0.06, -0.3), gold(hx, hy, 0.06, 0.07));
      for (const [ox, oy, l] of [
        [-0.02, -0.04, 0.06],
        [0.0, -0.045, 0.065],
      ])
        P.fill(
          stroke(
            [
              [hx + ox, hy + oy],
              [hx + ox - 0.01, hy + oy - l],
            ],
            taper(0.013, 0.01),
          ),
          gold(hx + ox, hy + oy - 0.03, 0.03, 0.05),
        );
      P.fill(
        stroke(bez([hx + 0.04, hy - 0.01], [hx + 0.05, hy - 0.05], [hx + 0.02, hy - 0.07]), taper(0.013, 0.01)),
        gold(hx + 0.04, hy - 0.04, 0.03, 0.04),
      );
      // white cuff
      P.fill(box(hx + 0.02, hy + 0.075, 0.05, 0.022, 0.006, -0.3), lit('#f0ece2', { cx: hx, cy: hy + 0.08, rx: 0.06, ry: 0.03 }));
    },
  },

  /* -------- Baron Augustus Crane, "The Landlord" (rule: rent goes up) -------- */
  crane: {
    scene: {
      L: norm3([-0.5, -0.6, 0.62]),
      amb: 0.2,
      rim: [80, 230, 140],
      rimDir: [0.95, -0.2],
      rimK: 1.0,
      warm: [255, 240, 225],
    },
    skin: '#e6b6a0',
    lip: '#9a5a55',
    eye: '#a8c0c8',
    brow: '#e8e4dc',
    lash: '#2a1a18',
    age: 0.8,
    headW: 0.21,
    jaw: 0.16,
    chinW: 0.05,
    chin: 0.8,
    browW: 0.011,
    accent: [90, 230, 140],
    glyph: [90, 220, 140],
    background(P) {
      bgRadial(P, '#123a26', '#03080a', 0.5, 0.35, 0.7);
      // skyline with lit windows
      const towers = [
        [0.02, 0.5, 0.06],
        [0.09, 0.38, 0.05],
        [0.15, 0.55, 0.05],
        [0.84, 0.42, 0.05],
        [0.9, 0.3, 0.05],
        [0.97, 0.48, 0.05],
      ];
      for (const [x, top, w] of towers) {
        const t = box(x, (top + 1) / 2, w, (1 - top) / 2);
        P.fill(t, [8, 22, 18]);
        P.fill(inter(t, all), (u, v) => {
          const wx = Math.floor(u * 90);
          const wy = Math.floor(v * 70);
          const on = wx % 2 === 0 && wy % 2 === 0 && hash(wx, wy) > 0.55;
          return on ? [200, 230, 120] : [8, 22, 18];
        });
      }
      P.fill(all, [40, 255, 140], {
        mode: 'add',
        alpha: (u, v) => 0.12 * Math.exp(-(((v - 0.75) / 0.2) ** 2)),
      });
    },
    body(P, M, F) {
      const sh = shoulders(0.47, 0.84);
      P.fill(sh, lit('#15261e', { cx: 0.5, cy: 0.95, rx: 0.5, ry: 0.2 }, { gloss: 0.2 }));
      // white cravat with emerald pin
      P.fill(
        poly([
          [0.43, 0.83],
          [0.57, 0.83],
          [0.55, 0.95],
          [0.5, 1.0],
          [0.45, 0.95],
        ]),
        lit('#efe8dc', { cx: 0.5, cy: 0.88, rx: 0.08, ry: 0.12 }),
      );
      for (let i = 0; i < 3; i++)
        P.fill(stroke(bez([0.45 + i * 0.03, 0.85], [0.47 + i * 0.03, 0.9], [0.46 + i * 0.03, 0.96]), 0.002), [160, 150, 140], {
          alpha: 0.6,
        });
      P.fill(ellipse(0.5, 0.9, 0.016, 0.02), lit('#20c070', { cx: 0.5, cy: 0.9, rx: 0.02, ry: 0.02 }, { gloss: 1.4, shin: 12 }));
      P.fill(
        stroke(
          circle(0.5, 0.9, 0.019).d
            ? [
                [0.5, 0.88],
                [0.5, 0.88],
              ]
            : [],
          0.001,
        ),
        [0, 0, 0],
        { alpha: 0 },
      );
      // fur collar: lumpy, textured
      const fur = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        const x = lerp(0.05, 0.95, t);
        const y = 0.86 + Math.abs(t - 0.5) * 0.06 + (Math.abs(t - 0.5) < 0.12 ? 0.1 : 0);
        if (Math.abs(t - 0.5) < 0.1) continue;
        fur.push(circle(x, y, 0.06 + hash(i, 7) * 0.02));
      }
      const furS = unite(...fur);
      P.fill(furS, (u, v) => {
        const n = noise(u, v, 60) * 0.6 + noise(u, v, 140) * 0.4;
        return lit(mix(hex('#5a3a22'), hex('#a8805a'), n), { cx: 0.5, cy: 0.88, rx: 0.5, ry: 0.15 }, { hard: 0.2 })(u, v);
      });
      // monocle chain hanging to the collar
      P.fill(
        stroke(bez([0.64, F.y(0.5)], [0.72, 0.7], [0.62, 0.86]), 0.0025),
        lit('#e0b040', { cx: 0.66, cy: 0.7, rx: 0.06, ry: 0.15 }, { gloss: 1 }),
      );
    },
    hairBack(P, M, F) {
      // silver side hair at the temples
      for (const s of [-1, 1])
        P.fill(
          ellipse(0.5 + s * 0.2, F.y(0.42), 0.05, 0.09),
          lit('#c8c4c0', {
            cx: 0.5 + s * 0.2,
            cy: F.y(0.42),
            rx: 0.06,
            ry: 0.1,
          }),
        );
    },
    hairFront(P, M, F) {
      const silver = (cx, cy, rx, ry) => lit('#ece8e4', { cx, cy, rx, ry }, { hard: 0.25, gloss: 0.3 });
      // mutton chops
      for (const s of [-1, 1]) {
        const chop = blend(
          ellipse(0.5 + s * 0.19, F.y(0.58), 0.03, 0.085, s * 0.2),
          ellipse(0.5 + s * 0.135, F.y(0.665), 0.04, 0.03),
          0.025,
        );
        P.fill(chop, (u, v) => strands(mul(silver(0.5 + s * 0.17, F.y(0.6), 0.08, 0.12)(u, v), 0.75), u, v, 0.5 + s * 0.19, F.y(0.4), 1.2));
      }
      // grand curled handlebar mustache
      const m = M.mouth;
      const lift = m === 'laugh' ? -0.02 : m === 'frown' ? 0.022 : m === 'grit' ? -0.006 : -0.01;
      for (const s of [-1, 1]) {
        const pts = bez(
          [0.5 + s * 0.005, F.y(0.632)],
          [0.5 + s * 0.07, F.y(0.64)],
          [0.5 + s * 0.12, F.y(0.6) + lift],
          [0.5 + s * 0.11, F.y(0.57) + lift * 1.2],
          22,
        );
        P.fill(
          stroke(pts, (t) => (t < 0.5 ? lerp(0.017, 0.012, t * 2) : lerp(0.012, 0.004, (t - 0.5) * 2))),
          (u, v) => mul(silver(0.5 + s * 0.06, F.y(0.63), 0.07, 0.03)(u, v), 0.75 + 0.35 * noise(u, v, 130)),
        );
        const curl = bez(
          [0.5 + s * 0.11, F.y(0.57) + lift * 1.2],
          [0.5 + s * 0.095, F.y(0.555) + lift],
          [0.5 + s * 0.09, F.y(0.575) + lift],
          [0.5 + s * 0.1, F.y(0.583) + lift],
        );
        P.fill(stroke(curl, 0.004), silver(0.5 + s * 0.1, F.y(0.57), 0.03, 0.03));
      }
    },
    hat(P, M, F) {
      // tall top hat, slightly tilted
      const rot = -0.06;
      const crown = box(0.51, F.y(0.11), 0.19, 0.2, 0.02, rot);
      const silk = (u) => {
        const sheen = Math.exp(-(((u - 0.42) / 0.04) ** 2)) * 0.6 + Math.exp(-(((u - 0.63) / 0.02) ** 2)) * 0.3;
        return add([18, 16, 20], [120, 140, 130], sheen);
      };
      P.fill(crown, silk);
      P.fill(box(0.51, F.y(0.27), 0.19, 0.03, 0.004, rot), lit('#1f7a48', { cx: 0.5, cy: F.y(0.27), rx: 0.2, ry: 0.04 }, { gloss: 0.6 }));
      P.fill(box(0.44, F.y(0.27), 0.022, 0.024, 0.004, rot), lit('#e0b040', { cx: 0.44, cy: F.y(0.27), rx: 0.03, ry: 0.03 }, { gloss: 1 }));
      P.fill(box(0.44, F.y(0.27), 0.011, 0.012, 0.002, rot), [20, 50, 30]);
      // brim with a curl
      const brim = blend(
        ellipse(0.5, F.y(0.31), 0.3, 0.035, rot),
        unite(ellipse(0.2, F.y(0.3), 0.03, 0.025), ellipse(0.8, F.y(0.29), 0.03, 0.025)),
        0.03,
      );
      P.fill(brim, (u, v) => add([14, 12, 16], [100, 120, 110], 0.3 * Math.exp(-(((v - F.y(0.3)) / 0.012) ** 2))));
      // hat shadow over the brow
      P.shade(inter(faceShape(this, F), below(F.y(0.3))), 0.45, 0.04, (u, v) => 1 - smooth(F.y(0.33), F.y(0.43), v));
    },
    extras(P, M, F) {
      // monocle on the right eye: gold ring, glass glare
      const cx = 0.5 + 0.088;
      const cy = F.ey;
      const ring = minus(circle(cx, cy, 0.036), circle(cx, cy, 0.029));
      P.fill(circle(cx, cy, 0.03), [200, 240, 255], {
        mode: 'screen',
        alpha: 0.18,
      });
      P.fill(
        poly([
          [cx - 0.02, cy + 0.01],
          [cx + 0.0, cy - 0.025],
          [cx + 0.012, cy - 0.02],
          [cx - 0.01, cy + 0.018],
        ]),
        [255, 255, 255],
        { alpha: 0.45, feather: 0.004 },
      );
      P.fill(ring, lit('#e8b840', { cx, cy, rx: 0.04, ry: 0.04 }, { gloss: 1.4, shin: 8, amb: 0.35 }));
    },
  },

  /* -------- Professor Quintus Hale, "The Theorem" (rule: exactly five cards) -------- */
  hale: {
    scene: {
      L: norm3([-0.45, -0.55, 0.7]),
      amb: 0.22,
      rim: [80, 170, 255],
      rimDir: [0.9, -0.3],
      rimK: 1.2,
      warm: [235, 242, 255],
    },
    skin: '#dcc2ac',
    lip: '#8a5a58',
    eye: '#40b0ff',
    brow: '#d8e0ea',
    lash: '#1a1420',
    age: 0.45,
    gaunt: 1,
    headW: 0.196,
    jaw: 0.135,
    chinW: 0.03,
    chin: 0.8,
    glowEyes: true,
    noseLen: 1.08,
    hideGlint: (mood) => mood === 'menacing' || mood === 'laughing',
    accent: [90, 180, 255],
    glyph: [110, 190, 255],
    background(P) {
      bgRadial(P, '#0e2448', '#02040c', 0.5, 0.4, 0.68);
      // faint chalkboard grid
      P.fill(
        all,
        (u, v) => {
          const g = Math.min(Math.abs(((u * 10) % 1) - 0.5), Math.abs(((v * 10) % 1) - 0.5));
          return g < 0.03 ? [60, 120, 200] : [0, 0, 0];
        },
        { mode: 'add', alpha: 0.18 },
      );
      // pentagon diagram
      const pent = [];
      for (let i = 0; i <= 5; i++) {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
        pent.push([0.5 + Math.cos(a) * 0.42, 0.42 + Math.sin(a) * 0.42]);
      }
      P.fill(stroke(pent, 0.004), [90, 170, 255], { mode: 'add', alpha: 0.5 });
      P.fill(minus(circle(0.5, 0.42, 0.44), circle(0.5, 0.42, 0.436)), [90, 170, 255], { mode: 'add', alpha: 0.3 });
    },
    body(P) {
      const sh = shoulders(0.44, 0.85);
      P.fill(sh, lit('#e8eef2', { cx: 0.5, cy: 0.95, rx: 0.5, ry: 0.2 }, { amb: 0.3 }));
      // black turtleneck
      P.fill(box(0.5, 0.86, 0.085, 0.07, 0.03), lit('#1a1c24', { cx: 0.5, cy: 0.86, rx: 0.1, ry: 0.08 }));
      for (let i = 0; i < 3; i++)
        P.fill(
          stroke(
            [
              [0.42, 0.825 + i * 0.02],
              [0.58, 0.825 + i * 0.02],
            ],
            0.0015,
          ),
          [60, 64, 80],
          { alpha: 0.6 },
        );
      // high coat collar
      for (const s of [-1, 1])
        P.fill(
          poly([
            [0.5 + s * 0.09, 0.8],
            [0.5 + s * 0.22, 0.83],
            [0.5 + s * 0.24, 0.93],
            [0.5 + s * 0.1, 1.02],
          ]),
          lit('#f4f8fa', { cx: 0.5 + s * 0.16, cy: 0.88, rx: 0.12, ry: 0.15 }),
        );
      // pens in the breast pocket
      for (const [x, c] of [
        [0.3, '#d03040'],
        [0.32, '#3070e0'],
        [0.34, '#e8c030'],
      ])
        P.fill(box(x, 0.94, 0.006, 0.04, 0.003), lit(c, { cx: x, cy: 0.94, rx: 0.01, ry: 0.05 }, { gloss: 0.7 }));
    },
    hairBack(P, M, F) {
      P.fill(ellipse(0.5, F.y(0.36), 0.225, 0.19), [180, 190, 205]);
    },
    hairFront(P, M, F) {
      // wild swept-back spikes, like white flames
      const spikes = [
        [0.3, 0.38, 0.12, 0.12],
        [0.35, 0.33, 0.1, 0.05],
        [0.42, 0.31, 0.12, 0.0],
        [0.5, 0.31, 0.15, -0.02],
        [0.58, 0.31, 0.16, 0.02],
        [0.65, 0.33, 0.16, 0.08],
        [0.7, 0.37, 0.15, 0.14],
        [0.73, 0.43, 0.1, 0.16],
        [0.27, 0.45, 0.08, 0.1],
      ];
      const hairCol = (u, v) => {
        const c = lit('#eef2f8', { cx: 0.46, cy: F.y(0.25), rx: 0.3, ry: 0.25 }, { hard: 0.5, rimK: 1.6 })(u, v);
        return strands(c, u, v, 0.5, F.y(0.55), 1);
      };
      P.fill(inter(ellipse(0.5, F.y(0.33), 0.215, 0.12), above(F.y(0.36))), hairCol);
      for (const [x, y, len, lean] of spikes) {
        const tip = [x + lean + 0.04, F.y(y) - len];
        const pts = bez([x, F.y(y) + 0.03], [x + lean * 0.3, F.y(y) - len * 0.5], tip);
        P.fill(stroke(pts, taper(0.04, 0.003)), hairCol);
        P.fill(stroke(pts, taper(0.006, 0.001)), [120, 140, 170], {
          alpha: 0.6,
        });
      }
      P.shade(inter(faceShape(this, F), below(F.y(0.33))), 0.85, 0.03, (u, v) => smooth(F.y(0.42), F.y(0.35), v));
    },
    extras(P, M, F) {
      // geometric tattoo on the near cheek
      const t = [
        [0.39, F.y(0.535)],
        [0.425, F.y(0.6)],
        [0.355, F.y(0.6)],
        [0.39, F.y(0.535)],
      ];
      P.fill(stroke(t, 0.0022), [60, 180, 255]);
      P.glow(stroke(t, 0.004), [40, 120, 255], 0.5, 0.01);
      P.fill(circle(0.39, F.y(0.58), 0.004), [120, 210, 255]);
      // round glasses; the lenses flash white when he is in control
      const glare = M.mouth === 'smirk' || M.mouth === 'laugh' ? 0.92 : M.mouth === 'grit' ? 0.4 : 0.2;
      for (const s of [-1, 1]) {
        const cx = 0.5 + s * 0.088;
        const cy = F.ey + 0.002;
        P.fill(circle(cx, cy, 0.045), (u, v) => mix([170, 220, 255], [255, 255, 255], clamp01((cy - v) * 12 + 0.5 + (cx - u) * 6)), {
          alpha: glare,
        });
        P.fill(
          poly([
            [cx - 0.03, cy + 0.01],
            [cx - 0.005, cy - 0.04],
            [cx + 0.008, cy - 0.035],
            [cx - 0.018, cy + 0.02],
          ]),
          [255, 255, 255],
          { alpha: 0.5 * glare + 0.15, feather: 0.004 },
        );
        P.fill(minus(circle(cx, cy, 0.049), circle(cx, cy, 0.043)), lit('#2a2a36', { cx, cy, rx: 0.05, ry: 0.05 }, { gloss: 0.8 }));
      }
      P.fill(stroke(bez([0.455, F.ey - 0.004], [0.5, F.ey - 0.014], [0.545, F.ey - 0.004]), 0.004), [40, 40, 52]);
      for (const s of [-1, 1])
        P.fill(
          stroke(
            [
              [0.5 + s * 0.137, F.ey - 0.004],
              [0.5 + s * 0.2, F.ey - 0.012],
            ],
            0.0035,
          ),
          [40, 40, 52],
        );
      // chalk in hand
      if (M.mouth !== 'frown') {
        const hx = 0.78;
        const hy = 0.8;
        P.fill(ellipse(hx, hy, 0.045, 0.05, 0.3), lit(this.skin, { cx: hx, cy: hy, rx: 0.05, ry: 0.05 }));
        P.fill(box(hx - 0.01, hy - 0.07, 0.008, 0.035, 0.004, 0.4), lit('#f8f8f0', { cx: hx, cy: hy - 0.07, rx: 0.02, ry: 0.04 }));
        for (const o of [-0.025, -0.005, 0.015])
          P.fill(
            stroke(
              [
                [hx + o, hy - 0.03],
                [hx + o + 0.005, hy - 0.055],
              ],
              taper(0.011, 0.009),
            ),
            lit(this.skin, { cx: hx + o, cy: hy - 0.04, rx: 0.02, ry: 0.03 }),
          );
        P.fill(box(hx + 0.02, hy + 0.06, 0.05, 0.025, 0.006, 0.3), lit('#f4f8fa', { cx: hx, cy: hy + 0.06, rx: 0.06, ry: 0.03 }));
      }
    },
  },

  /* -------- Silas Crowe, "The Night Warden" (rule: discards two held cards) -------- */
  crowe: {
    scene: {
      L: norm3([-0.55, 0.45, 0.7]),
      amb: 0.18,
      rim: [130, 170, 255],
      rimDir: [0.85, -0.45],
      rimK: 1.2,
      warm: [255, 200, 140],
    },
    skin: '#c99878',
    lip: '#8a5048',
    eye: '#ffb030',
    brow: '#2a2428',
    lash: '#120c0c',
    age: 0.5,
    stubble: 1,
    glowEyes: true,
    jaw: 0.16,
    chinW: 0.045,
    chin: 0.79,
    browW: 0.01,
    accent: [255, 180, 60],
    glyph: [140, 170, 255],
    background(P) {
      bgRadial(P, '#18223e', '#020308', 0.5, 0.45, 0.7);
      // moon behind his shoulder
      P.glow(circle(0.8, 0.3, 0.12), [90, 120, 230], 0.35, 0.12);
      // fog
      P.fill(all, [120, 140, 190], {
        mode: 'add',
        alpha: (u, v) => 0.12 * noise(u, v, 6) * smooth(0.4, 1, v),
      });
    },
    body(P) {
      // coat with tall standing collar
      const sh = shoulders(0.46, 0.85);
      P.fill(sh, lit('#2a2018', { cx: 0.5, cy: 0.95, rx: 0.5, ry: 0.2 }, { gloss: 0.5, shin: 10 }));
      for (const s of [-1, 1]) {
        const collar = poly([
          [0.5 + s * 0.07, 0.72],
          [0.5 + s * 0.2, 0.62],
          [0.5 + s * 0.26, 0.86],
          [0.5 + s * 0.12, 0.98],
        ]);
        P.fill(collar, lit('#34281e', { cx: 0.5 + s * 0.18, cy: 0.8, rx: 0.12, ry: 0.2 }, { gloss: 0.6, shin: 10 }));
        P.fill(
          stroke(
            [
              [0.5 + s * 0.2, 0.64],
              [0.5 + s * 0.25, 0.85],
            ],
            0.0025,
          ),
          [10, 8, 6],
        );
      }
      // brass buttons
      for (const y of [0.9, 0.97]) P.fill(circle(0.5, y, 0.012), lit('#d0a040', { cx: 0.5, cy: y, rx: 0.015, ry: 0.015 }, { gloss: 1 }));
      // lantern glowing at the bottom-left, lighting him from below
      const lx = 0.24;
      const ly = 0.86;
      P.glow(circle(lx, ly, 0.2), [255, 150, 40], 0.45, 0.2);
      P.fill(box(lx, ly, 0.05, 0.07, 0.01), [40, 30, 20]);
      P.fill(box(lx, ly, 0.038, 0.055, 0.006), (u, v) => mix([255, 240, 170], [255, 140, 30], Math.hypot(u - lx, v - ly) * 20));
      P.fill(box(lx, ly - 0.08, 0.04, 0.012, 0.004), [60, 45, 30]);
      for (const x of [-0.02, 0, 0.02])
        P.fill(
          stroke(
            [
              [lx + x, ly - 0.055],
              [lx + x, ly + 0.055],
            ],
            0.002,
          ),
          [40, 30, 20],
        );
    },
    hairBack(P, M, F) {
      // long dark hair to the collar
      P.fill(blend(ellipse(0.5, F.y(0.42), 0.25, 0.27), box(0.5, F.y(0.66), 0.23, 0.12, 0.05), 0.05), (u, v) =>
        mul([34, 30, 36], 0.8 + 0.4 * noise(u * 0.3, v, 60)),
      );
    },
    hairFront(P, M, F) {
      // strands framing the face
      for (const s of [-1, 1])
        for (let i = 0; i < 3; i++) {
          const x = 0.5 + s * (0.15 + i * 0.022);
          P.fill(
            stroke(bez([x, F.y(0.32)], [x + s * 0.04, F.y(0.45)], [x + s * 0.03 + s * i * 0.01, F.y(0.6 + i * 0.03)]), taper(0.014, 0.002)),
            lit('#3a3440', { cx: x, cy: F.y(0.45), rx: 0.05, ry: 0.15 }, { gloss: 0.4 }),
          );
        }
    },
    hat(P, M, F) {
      // wide-brimmed hat: hides the brow in shadow so only the eyes burn
      const crown = blend(box(0.5, F.y(0.2), 0.16, 0.12, 0.05), ellipse(0.5, F.y(0.14), 0.15, 0.07), 0.03);
      P.fill(crown, lit('#1e1a1c', { cx: 0.46, cy: F.y(0.2), rx: 0.2, ry: 0.15 }, { gloss: 0.3 }));
      P.fill(box(0.5, F.y(0.29), 0.165, 0.018, 0.004), [70, 40, 30]);
      const brim = ellipse(0.5, F.y(0.32), 0.4, 0.05, -0.04);
      P.fill(brim, (u, v) => add([18, 14, 16], [140, 160, 220], 0.25 * smooth(0.6, 0.9, u) * Math.exp(-(((v - F.y(0.3)) / 0.02) ** 2))));
      P.shade(inter(faceShape(this, F), all), 0.35, 0.05, (u, v) => 1 - smooth(F.y(0.36), F.y(0.5), v));
    },
    extras(P, M, F) {
      // scar through the near eye
      P.fill(
        stroke(
          [
            [0.4, F.y(0.4)],
            [0.415, F.y(0.47)],
            [0.425, F.y(0.56)],
          ],
          belly(0.004),
        ),
        [220, 150, 140],
        { alpha: 0.8 },
      );
      // crow on the far shoulder
      const cx = 0.78;
      const cy = 0.76;
      const raven = (bx, by, rx, ry) => lit('#141420', { cx: bx, cy: by, rx, ry }, { gloss: 0.9, shin: 6, rimK: 1.6 });
      P.fill(ellipse(cx, cy + 0.06, 0.07, 0.09, 0.35), raven(cx, cy + 0.06, 0.08, 0.1));
      P.fill(
        poly([
          [cx + 0.03, cy + 0.1],
          [cx + 0.15, cy + 0.25],
          [cx + 0.06, cy + 0.22],
        ]),
        [14, 14, 22],
      );
      P.fill(circle(cx - 0.02, cy - 0.04, 0.042), raven(cx - 0.02, cy - 0.04, 0.05, 0.05));
      const open = M.mouth === 'laugh' || M.mouth === 'grit';
      P.fill(
        poly([
          [cx - 0.05, cy - 0.055],
          [cx - 0.12, cy - 0.03 - (open ? 0.01 : 0)],
          [cx - 0.05, cy - 0.025],
        ]),
        lit('#5a5a60', { cx: cx - 0.08, cy: cy - 0.04, rx: 0.04, ry: 0.02 }, { gloss: 0.6 }),
      );
      if (open)
        P.fill(
          poly([
            [cx - 0.05, cy - 0.025],
            [cx - 0.11, cy - 0.005],
            [cx - 0.05, cy - 0.01],
          ]),
          lit('#4a4a50', { cx: cx - 0.08, cy: cy - 0.01, rx: 0.04, ry: 0.02 }),
        );
      P.fill(circle(cx - 0.03, cy - 0.05, 0.008), [255, 200, 40]);
      for (let i = 0; i < 3; i++)
        P.fill(
          stroke(bez([cx + 0.0 + i * 0.01, cy + 0.02], [cx + 0.04 + i * 0.01, cy + 0.06], [cx + 0.05 + i * 0.012, cy + 0.12]), 0.002),
          [70, 80, 120],
          { alpha: 0.6 },
        );
    },
  },

  /* -------- Madame Ophelia Gris, "The Matriarch" (rule: enhancements disabled) -------- */
  gris: {
    scene: {
      L: norm3([-0.5, -0.5, 0.7]),
      amb: 0.24,
      rim: [220, 90, 255],
      rimDir: [0.9, -0.2],
      rimK: 1.1,
      warm: [255, 240, 245],
    },
    skin: '#e2c0b2',
    lip: '#5a1838',
    lipGloss: 0.6,
    eye: '#70d0f0',
    eyeshadow: '#6a3a7a',
    brow: '#a8a0a8',
    lash: '#1a0a14',
    age: 0.75,
    headW: 0.195,
    jaw: 0.13,
    chinW: 0.035,
    chin: 0.785,
    eyeTilt: -0.18,
    browW: 0.006,
    mouthW: 0.045,
    mole: [0.565, 0.645],
    accent: [220, 110, 255],
    glyph: [200, 100, 240],
    background(P) {
      bgRadial(P, '#3a1440', '#06020a', 0.5, 0.4, 0.66);
      // black roses in the corners
      for (const [x, y, r] of [
        [0.08, 0.2, 0.08],
        [0.92, 0.16, 0.07],
        [0.06, 0.62, 0.07],
        [0.95, 0.58, 0.08],
      ]) {
        P.fill(circle(x, y, r), lit('#3a0a1e', { cx: x, cy: y, rx: r, ry: r }, { rimK: 0.5 }));
        for (let k = 0; k < 3; k++) {
          const spiral = [];
          for (let i = 0; i <= 14; i++) {
            const a = i * 0.6 + k * 2.1;
            const rr = (r * (i + 2)) / 18;
            spiral.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
          }
          P.fill(stroke(spiral, 0.003), [10, 0, 6], { alpha: 0.8 });
        }
      }
    },
    body(P) {
      const sh = shoulders(0.43, 0.86);
      P.fill(sh, lit('#341638', { cx: 0.5, cy: 0.95, rx: 0.5, ry: 0.2 }, { gloss: 0.4, shin: 12 }));
      // high lace collar with scalloped edge
      const scallops = [];
      for (let i = 0; i < 9; i++) scallops.push(circle(0.4 + i * 0.025, 0.775 + Math.abs(i - 4) * 0.008, 0.016));
      const collar = unite(box(0.5, 0.86, 0.1, 0.08, 0.02), ...scallops);
      P.fill(collar, (u, v) => {
        const lace = 0.5 + 0.5 * Math.sin(u * 200) * Math.sin(v * 200);
        return mul(lit('#4a2050', { cx: 0.5, cy: 0.84, rx: 0.12, ry: 0.1 })(u, v), 0.75 + 0.45 * lace);
      });
      // pearls
      for (let row = 0; row < 2; row++)
        for (let i = 0; i <= 12; i++) {
          const t = i / 12;
          const x = lerp(0.37, 0.63, t);
          const y = 0.865 + row * 0.04 + Math.sin(Math.PI * t) * (0.035 + row * 0.02);
          P.fill(circle(x, y, 0.0105), lit('#f4f0ec', { cx: x, cy: y, rx: 0.012, ry: 0.012 }, { gloss: 1.2, shin: 14, amb: 0.4 }));
        }
      // cameo brooch
      P.fill(ellipse(0.5, 0.82, 0.022, 0.028), lit('#d0a040', { cx: 0.5, cy: 0.82, rx: 0.03, ry: 0.03 }, { gloss: 1 }));
      P.fill(ellipse(0.5, 0.82, 0.015, 0.02), lit('#8a2a5a', { cx: 0.5, cy: 0.82, rx: 0.02, ry: 0.02 }, { gloss: 1.2 }));
    },
    hairBack(P, M, F) {
      P.fill(ellipse(0.5, F.y(0.38), 0.225, 0.2), [150, 145, 155]);
    },
    hairFront(P, M, F) {
      // towering silver updo
      const silver = (u, v) => {
        const c = lit('#d8d4dc', { cx: 0.46, cy: F.y(0.2), rx: 0.28, ry: 0.28 }, { gloss: 0.6, shin: 6, hard: 0.3 })(u, v);
        const a = Math.atan2(v - F.y(0.25), u - 0.5);
        const band = 0.5 + 0.5 * Math.sin(a * 7 + Math.hypot(u - 0.5, v - F.y(0.25)) * 25);
        return strands(mul(c, 0.85 + 0.2 * band), u, v, 0.5, F.y(0.2), 0.8);
      };
      const bun = blend(ellipse(0.5, F.y(0.13), 0.17, 0.14), ellipse(0.5, F.y(0.32), 0.225, 0.13), 0.05);
      const hairline = poly([
        [0.1, -0.1],
        [0.9, -0.1],
        [0.9, F.y(0.42)],
        [0.7, F.y(0.4)],
        [0.62, F.y(0.335)],
        [0.5, F.y(0.325)],
        [0.38, F.y(0.335)],
        [0.3, F.y(0.4)],
        [0.1, F.y(0.42)],
      ]);
      P.fill(inter(bun, hairline), silver);
      // ornament: purple jeweled comb
      P.fill(ellipse(0.62, F.y(0.12), 0.05, 0.018, -0.5), lit('#2a1030', { cx: 0.62, cy: F.y(0.12), rx: 0.05, ry: 0.03 }, { gloss: 0.6 }));
      for (const [x, y] of [
        [0.59, F.y(0.14)],
        [0.62, F.y(0.12)],
        [0.65, F.y(0.1)],
      ])
        P.fill(circle(x, y, 0.009), lit('#c060ff', { cx: x, cy: y, rx: 0.01, ry: 0.01 }, { gloss: 1.5, shin: 10 }));
      P.shade(inter(faceShape(this, F), below(F.y(0.33))), 0.85, 0.03, (u, v) => smooth(F.y(0.42), F.y(0.34), v));
    },
    extras(P, M, F) {
      // pearl drop earrings
      for (const s of [-1, 1]) {
        const x = 0.5 + s * 0.212;
        P.fill(
          stroke(
            [
              [x, F.y(0.54)],
              [x, F.y(0.57)],
            ],
            0.002,
          ),
          [200, 160, 60],
        );
        P.fill(
          circle(x, F.y(0.58), 0.011),
          lit('#f4f0ec', { cx: x, cy: F.y(0.58), rx: 0.012, ry: 0.012 }, { gloss: 1.2, shin: 14, amb: 0.4 }),
        );
      }
      // lip lines
      for (const x of [0.485, 0.5, 0.515])
        P.fill(
          stroke(
            [
              [x, F.my - 0.022],
              [x + 0.002, F.my - 0.012],
            ],
            0.0012,
          ),
          mul(hex(this.skin), 0.55),
          { alpha: 0.6 },
        );
      // black lace fan, held up beside her face
      const fx = 0.27;
      const fy = M.mouth === 'frown' ? 0.98 : 0.88;
      const spread = M.mouth === 'laugh' ? 1.25 : M.mouth === 'frown' ? 0.6 : 1.0;
      const r = 0.2;
      const a0 = -Math.PI / 2 - 0.85 * spread;
      const a1 = -Math.PI / 2 + 0.5 * spread;
      const fanPts = [[fx, fy]];
      for (let i = 0; i <= 16; i++) {
        const a = lerp(a0, a1, i / 16);
        fanPts.push([fx + Math.cos(a) * r, fy + Math.sin(a) * r]);
      }
      const fan = poly(fanPts);
      P.fill(fan, (u, v) => {
        const a = Math.atan2(v - fy, u - fx);
        const d = Math.hypot(u - fx, v - fy);
        const rib = Math.abs(Math.sin(((a - a0) / (a1 - a0)) * Math.PI * 10));
        const lace = 0.5 + 0.5 * Math.sin(d * 260) * Math.sin(a * 60);
        const base = mix([20, 6, 22], [90, 30, 100], (1 - rib) * 0.4 + lace * 0.3 * smooth(0.08, 0.2, d));
        return d > r - 0.02 ? mix(base, [150, 70, 170], 0.5) : base;
      });
      for (let i = 0; i <= 10; i++) {
        const a = lerp(a0, a1, i / 10);
        P.fill(
          stroke(
            [
              [fx, fy],
              [fx + Math.cos(a) * r, fy + Math.sin(a) * r],
            ],
            0.0018,
          ),
          [8, 2, 10],
          { alpha: 0.9 },
        );
      }
      // gloved hand at the pivot
      P.fill(ellipse(fx + 0.01, fy + 0.02, 0.05, 0.045, -0.4), lit('#1c0c20', { cx: fx, cy: fy, rx: 0.06, ry: 0.06 }, { gloss: 0.7 }));
    },
  },
};

/* ================================================================== */
/* mood effects & final pixel pass                                    */
/* ================================================================== */

/** Pixel glyphs as filled rectangles [x, y, w, h]; outlined automatically. */
const GO = [
  [0, 2, 7, 2],
  [5, 2, 2, 8],
  [0, 8, 7, 2],
  [8, 0, 1, 3],
  [10, 0, 1, 3],
];
const fromMap = (rows) => rows.flatMap((r, y) => [...r].map((c, x) => (c === '#' ? [x, y, 1, 1] : null)).filter(Boolean));
const VEIN = fromMap(['.#.....#.', '##.....##', '.##...##.', '..#...#..', '.........', '..#...#..', '.##...##.', '##.....##', '.#.....#.']);
const DROP = [
  [2, 0, 1, 1],
  [1, 1, 3, 1],
  [0, 2, 5, 3],
  [1, 5, 3, 1],
];

function moodGrade(P, C, mood, F) {
  if (mood === 'angry') {
    P.grade((c, u, v) => {
      const m = Math.exp(-(((u - 0.5) / 0.26) ** 2) - ((v - F.y(0.52)) / 0.3) ** 2);
      const red = [c[0] * 1.35 + 20, c[1] * 0.5, c[2] * 0.48];
      return mix(c, red, 0.15 + 0.45 * m);
    });
  } else if (mood === 'defeated') {
    P.grade((c) => {
      const g = luma(c);
      const d = mix(c, [g, g, g], 0.55);
      return [d[0] * 0.78, d[1] * 0.84, d[2] * 1.0 + 8];
    });
    // gloom lines from the forehead
    for (let i = 0; i < 7; i++) {
      const x = 0.37 + i * 0.043;
      P.fill(
        stroke(
          [
            [x, F.y(0.34)],
            [x, F.y(0.44)],
          ],
          taper(0.004, 0.0006),
        ),
        [70, 80, 140],
        { alpha: 0.55 },
      );
    }
    // tears streaming down
    for (const s of [-1, 1]) {
      const x = 0.5 + s * 0.088;
      P.fill(
        stroke(
          [
            [x - 0.01, F.ey + 0.02],
            [x - 0.012, F.y(0.75)],
          ],
          belly(0.007),
        ),
        [200, 230, 255],
        { alpha: 0.5 },
      );
      P.fill(
        stroke(
          [
            [x + 0.012, F.ey + 0.02],
            [x + 0.014, F.y(0.7)],
          ],
          belly(0.005),
        ),
        [200, 230, 255],
        { alpha: 0.35 },
      );
    }
  } else if (mood === 'laughing') {
    P.grade((c) => [c[0] * 1.06 + 4, c[1] * 1.03, c[2] * 0.98]);
  }
}

function vignette(P) {
  P.grade((c, u, v) => {
    const k = 1 - 0.65 * smooth(0.22, 0.55, Math.hypot(u - 0.5, (v - 0.5) * 0.95));
    // Low-key film curve: crush the shadows, keep the highlights.
    return c.map((x) => 255 * Math.pow(clamp01((x * k) / 255), 1.25) * 1.05);
  });
}

/** Scene coordinates → output pixel. */
const fx = (u) => Math.round((toPx(u) / R) * S);
const fy = (v) => Math.round((toPy(v) / R) * S);

function pixelPass(px, C, mood, F) {
  const glyph = C.glyph;
  const M = MOOD[mood];
  if (M.eyes !== 'happy' && !C.hideGlint?.(mood))
    for (const s of [-1, 1]) {
      const x = fx(0.5 + s * F.ex + M.look[0] - s * 0.002 - 0.005);
      const y = fy(F.ey + M.look[1] - 0.006);
      px.set(x, y, [255, 252, 240], 0.85);
    }
  if (mood === 'menacing') {
    for (const [x, y, k] of C.goSpots ?? [
      [1, 3, 1],
      [52, 6, 0.85],
      [2, 17, 0.7],
    ])
      px.glyph(GO, x, y, mul(glyph, k), [10, 6, 14], 0.25);
  } else if (mood === 'angry') {
    px.glyph(VEIN, fx(0.6), fy(F.y(0.355)), [255, 40, 40], [60, 0, 0]);
  } else if (mood === 'defeated') {
    px.glyph(DROP, fx(0.66), fy(F.y(0.42)), [170, 210, 255], [20, 30, 60]);
  }
}

/* ================================================================== */
/* render                                                             */
/* ================================================================== */

async function render(key, mood) {
  const C = CHARACTERS[key];
  const M = MOOD[mood];
  SCENE = { ...SCENE, ...C.scene };
  const F = anchors(C, M);
  const P = new Painter();
  C.background(P, M, F);
  C.body?.(P, M, F);
  C.hairBack?.(P, M, F);
  drawHead(P, C, M, F);
  drawFaceDetails(P, C, M, F);
  C.hairFront?.call(C, P, M, F);
  C.hat?.call(C, P, M, F);
  C.extras?.call(C, P, M, F);
  moodGrade(P, C, mood, F);
  vignette(P);
  const small = await sharp(P.bytes(), {
    raw: { width: R, height: R, channels: 3 },
  })
    .resize(S, S, { kernel: 'lanczos3' })
    .sharpen({ sigma: 0.6 })
    .raw()
    .toBuffer();
  const px = new Pixels(Buffer.from(small));
  pixelPass(px, C, mood, F);
  return px.b;
}

async function writePng(raw, file) {
  await sharp(raw, { raw: { width: S, height: S, channels: 3 } })
    .png({ palette: true, colours: 32, dither: 0.35, effort: 10 })
    .toFile(file);
}

const sheetArg = process.argv.indexOf('--sheet');
await mkdir(OUT, { recursive: true });
const sheetTiles = [];
for (const key of Object.keys(CHARACTERS)) {
  for (const mood of MOODS) {
    const raw = await render(key, mood);
    const file = path.join(OUT, `${key}-${mood}.png`);
    await writePng(raw, file);
    sheetTiles.push({
      file,
      row: Object.keys(CHARACTERS).indexOf(key),
      col: MOODS.indexOf(mood),
    });
  }
  console.log(`faces: ${key} (${MOODS.length} moods)`);
}

if (sheetArg > 0) {
  const scale = 4;
  const T = S * scale;
  const rows = Object.keys(CHARACTERS).length;
  const composites = [];
  for (const t of sheetTiles) {
    composites.push({
      input: await sharp(t.file).resize(T, T, { kernel: 'nearest' }).toBuffer(),
      left: 8 + t.col * (T + 8),
      top: 8 + t.row * (T + 8),
    });
  }
  await sharp({
    create: {
      width: 8 + 4 * (T + 8),
      height: 8 + rows * (T + 8),
      channels: 3,
      background: '#142028',
    },
  })
    .composite(composites)
    .png()
    .toFile(process.argv[sheetArg + 1]);
}
