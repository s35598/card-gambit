import { describe, expect, it } from 'vitest';
import { placement, viewportBox } from './fx';

describe('viewport FX placement', () => {
  it('centers a square inside min(vw, vh) for short laptop windows', () => {
    const box = viewportBox(0.9, 640, 1024, 460);
    const side = Math.min(1024, 460) * 0.92;
    expect(box.width).toBeLessThanOrEqual(side + 0.01);
    expect(box.height).toBe(box.width);
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.top).toBeGreaterThanOrEqual(0);
    expect(box.left + box.width).toBeLessThanOrEqual(1024 + 0.01);
    expect(box.top + box.height).toBeLessThanOrEqual(460 + 0.01);
  });

  it('placement({ viewport: true }) ignores anchors and stays on-screen', () => {
    const box = placement(null, { viewport: true, scale: 0.85 }, 1366, 768)!;
    expect(box.width).toBeLessThanOrEqual(Math.min(1366, 768) * 0.92 + 0.01);
    expect(box.left + box.width / 2).toBeCloseTo(1366 / 2, 5);
    expect(box.top + box.height / 2).toBeCloseTo(768 / 2, 5);
  });
});
