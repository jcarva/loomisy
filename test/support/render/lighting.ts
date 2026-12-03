import { hypot, max, min } from './math';
import { fillPatch } from './raster';
import { boxBlur } from './camera';
import type { Lighting, Rect } from './types';

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

function rectInside(r: Rect, x: number, y: number): number {
  return min(x - r.x0, r.x1 - x, y - r.y0, r.y1 - y);
}

/**
 * Lighting on the page value field (pre-turn page px). Gradients and shadows multiply, glare adds
 * afterwards, so the order of the list does not matter between the two groups.
 */
export function applyLighting(
  value: Float64Array,
  width: number,
  height: number,
  lighting: readonly Lighting[],
): void {
  const glares: Extract<Lighting, { kind: 'glare' }>[] = [];
  for (const item of lighting) {
    if (item.kind === 'glare') {
      glares.push(item);
    } else if (item.kind === 'gradient') {
      const len = hypot(item.direction.x, item.direction.y);
      const ux = item.direction.x / len;
      const uy = item.direction.y / len;
      const proj = [0, width * ux, height * uy, width * ux + height * uy];
      const lo = min(...proj);
      const hi = max(...proj);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const t = ((x + 0.5) * ux + (y + 0.5) * uy - lo) / (hi - lo);
          value[y * width + x] *= item.from + (item.to - item.from) * t;
        }
      }
    } else if (item.shape.type === 'halfplane') {
      const { point, normal } = item.shape;
      const len = hypot(normal.x, normal.y);
      const ramp = max(item.edge, 1);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const d = ((x + 0.5 - point.x) * normal.x + (y + 0.5 - point.y) * normal.y) / len;
          value[y * width + x] *= 1 - item.strength * clamp01(0.5 + d / ramp);
        }
      }
    } else {
      const patch = fillPatch(item.shape.points, width, height);
      if (!patch) continue;
      const full = new Float64Array(width * height);
      for (let y = 0; y < patch.h; y++) {
        for (let x = 0; x < patch.w; x++) {
          full[(patch.y0 + y) * width + patch.x0 + x] = patch.cov[y * patch.w + x];
        }
      }
      if (item.edge > 0) boxBlur(full, width, height, item.edge / 2);
      for (let i = 0; i < full.length; i++) value[i] *= 1 - item.strength * full[i];
    }
  }
  for (const g of glares) {
    const ramp = max(g.falloff, 1);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        let inside: number;
        if (g.shape.type === 'rect') {
          inside = rectInside(g.shape.rect, px, py);
        } else {
          const { cx, cy, rx, ry } = g.shape;
          inside = (1 - hypot((px - cx) / rx, (py - cy) / ry)) * min(rx, ry);
        }
        const c = clamp01(0.5 + inside / ramp);
        if (c > 0) value[y * width + x] += g.amount * c;
      }
    }
  }
}
