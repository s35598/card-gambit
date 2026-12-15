import { useEffect, useRef } from 'react';

/**
 * Ambient menu background: pixel-art cards, chips and twinkles drifting over
 * the felt. The canvas is drawn at 1/PIXEL resolution and upscaled with
 * nearest-neighbour filtering, so it costs almost nothing per frame. It caps
 * at ~30 fps, stops when the tab is hidden (requestAnimationFrame), and
 * renders a single still frame for prefers-reduced-motion.
 */

const PALETTE: Record<string, string> = {
  G: '#d9a441',
  g: '#ffd36b',
  C: '#f3e6c8',
  R: '#e8334f',
  r: '#a3142c',
  m: '#5e0c1b',
  T: '#2bb3a3',
  t: '#62f0d9',
  K: '#1b2430',
  W: '#fff6e0',
};

const PIPS: Record<string, string[]> = {
  heart: ['.R.R.', 'RRRRR', 'RRRRR', '.RRR.', '..R..'],
  diamond: ['..R..', '.RRR.', 'RRRRR', '.RRR.', '..R..'],
  spade: ['..K..', '.KKK.', 'KKKKK', '..K..', '.KKK.'],
  club: ['.KKK.', '.KKK.', 'KKKKK', 'KKKKK', '..K..'],
};

function makeSprite(w: number, h: number, pixel: (x: number, y: number) => string | null): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const key = pixel(x, y);
      if (!key) continue;
      g.fillStyle = PALETTE[key];
      g.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

const CARD_W = 10;
const CARD_H = 14;

function cardShape(x: number, y: number): 'corner' | 'border' | 'body' {
  const cx = x === 0 || x === CARD_W - 1;
  const cy = y === 0 || y === CARD_H - 1;
  if (cx && cy) return 'corner';
  return cx || cy ? 'border' : 'body';
}

function cardFront(pip: string[]): HTMLCanvasElement {
  return makeSprite(CARD_W, CARD_H, (x, y) => {
    const shape = cardShape(x, y);
    if (shape === 'corner') return null;
    if (shape === 'border') return 'G';
    const px = x - 2;
    const py = y - 4;
    const p = pip[py]?.[px];
    if (p && p !== '.') return p;
    if (x === 1 && y === 1) return pip === PIPS.spade || pip === PIPS.club ? 'K' : 'R';
    return 'C';
  });
}

function cardBack(): HTMLCanvasElement {
  return makeSprite(CARD_W, CARD_H, (x, y) => {
    const shape = cardShape(x, y);
    if (shape === 'corner') return null;
    if (shape === 'border') return 'G';
    const d = Math.abs(x - 4.5) + Math.abs(y - 6.5);
    if (d <= 2) return 'g';
    if (d <= 3) return 'T';
    return (x + y) % 2 === 0 ? 'm' : 'r';
  });
}

function chip(body: string, inner: string): HTMLCanvasElement {
  return makeSprite(9, 9, (x, y) => {
    const dx = x - 4;
    const dy = y - 4;
    const r2 = dx * dx + dy * dy;
    if (r2 > 18) return null;
    if (r2 > 9) return dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy) ? 'C' : body;
    if (r2 > 4) return 'K';
    return inner;
  });
}

const TWINKLE = makeSpriteLazy(() => makeSprite(3, 3, (x, y) => (x === 1 || y === 1 ? (x === 1 && y === 1 ? 'W' : 'g') : null)));

function makeSpriteLazy<T>(fn: () => T): () => T {
  let v: T | undefined;
  return () => (v ??= fn());
}

interface Sprite {
  kind: 'card' | 'chip' | 'twinkle';
  front: HTMLCanvasElement;
  back?: HTMLCanvasElement;
  x: number;
  y: number;
  vx: number;
  vy: number;
  scale: number;
  alpha: number;
  phase: number;
  spin: number;
}

function buildSprites(w: number, h: number): Sprite[] {
  const fronts = [cardFront(PIPS.heart), cardFront(PIPS.spade), cardFront(PIPS.diamond), cardFront(PIPS.club)];
  const back = cardBack();
  const chips = [chip('r', 'R'), chip('T', 't'), chip('G', 'g')];
  const count = Math.max(10, Math.min(30, Math.round((w * h) / 2600)));
  const rand = (a: number, b: number) => a + Math.random() * (b - a);
  const sprites: Sprite[] = [];
  for (let i = 0; i < count; i++) {
    const roll = i % 5;
    const near = Math.random() < 0.3;
    const kind: Sprite['kind'] = roll < 2 ? 'card' : roll < 4 ? 'chip' : 'twinkle';
    sprites.push({
      kind,
      front: kind === 'card' ? fronts[i % fronts.length] : kind === 'chip' ? chips[i % chips.length] : TWINKLE(),
      back: kind === 'card' ? back : undefined,
      x: rand(0, w),
      y: rand(0, h),
      vx: rand(-1.2, 1.2) * (near ? 1.6 : 1),
      vy: -rand(1.5, 3.5) * (near ? 1.6 : 1),
      scale: near ? 2 : 1,
      alpha: kind === 'twinkle' ? 0.9 : near ? 0.38 : 0.2,
      phase: rand(0, Math.PI * 2),
      spin: rand(0.25, 0.6) * (Math.random() < 0.5 ? -1 : 1),
    });
  }
  return sprites.sort((a, b) => a.scale - b.scale);
}

const PIXEL = 3;
const FRAME_MS = 1000 / 30;

export function MenuBackdrop() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext('2d');
    if (!canvas || !g) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0;
    let h = 0;
    let sprites: Sprite[] = [];

    const resize = () => {
      w = Math.ceil(window.innerWidth / PIXEL);
      h = Math.ceil(window.innerHeight / PIXEL);
      canvas.width = w;
      canvas.height = h;
      g.imageSmoothingEnabled = false;
      sprites = buildSprites(w, h);
    };

    const draw = (t: number) => {
      g.clearRect(0, 0, w, h);
      const s = t / 1000;
      for (const sp of sprites) {
        const sw = sp.front.width * sp.scale;
        const sh = sp.front.height * sp.scale;
        const bob = Math.sin(s * 0.8 + sp.phase) * 1.5;
        const x = Math.round(sp.x);
        const y = Math.round(sp.y + bob);
        if (sp.kind === 'twinkle') {
          g.globalAlpha = sp.alpha * Math.max(0, Math.sin(s * 1.6 + sp.phase)) ** 3;
          g.drawImage(sp.front, x, y, sw, sh);
          continue;
        }
        g.globalAlpha = sp.alpha;
        if (sp.kind === 'card') {
          // Flip around the vertical axis: squash the width, show the back while it faces away.
          const c = Math.cos(s * sp.spin + sp.phase);
          const fw = Math.max(1, Math.round(sw * Math.abs(c)));
          g.drawImage(c >= 0 ? sp.front : sp.back!, x + Math.round((sw - fw) / 2), y, fw, sh);
        } else {
          const c = Math.cos(s * sp.spin * 1.6 + sp.phase);
          const fh = Math.max(1, Math.round(sh * (0.35 + 0.65 * Math.abs(c))));
          g.drawImage(sp.front, x, y + Math.round((sh - fh) / 2), sw, fh);
        }
      }
      g.globalAlpha = 1;
    };

    const step = (dt: number) => {
      for (const sp of sprites) {
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        const pad = 30;
        if (sp.y < -pad) {
          sp.y = h + Math.random() * 10;
          sp.x = Math.random() * w;
        }
        if (sp.x < -pad) sp.x = w + pad / 2;
        else if (sp.x > w + pad) sp.x = -pad / 2;
      }
    };

    resize();
    if (reduced) {
      draw(0);
      const onResize = () => {
        resize();
        draw(0);
      };
      window.addEventListener('resize', onResize);
      return () => window.removeEventListener('resize', onResize);
    }

    let raf = 0;
    let last = 0;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (t - last < FRAME_MS) return;
      const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
      last = t;
      step(dt);
      draw(t);
    };
    raf = requestAnimationFrame(loop);
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={ref} className="menu-backdrop" aria-hidden />;
}
