import { ceil, floor, max, min, sqrt } from './math';
import type { Vec2 } from './types';

/** A rectangle of per-pixel coverage values (0..1) at page position (x0, y0). */
export type Patch = { x0: number; y0: number; w: number; h: number; cov: Float64Array };

/**
 * Coverage of a stroke: clamp(width / 2 + 0.5 - d, 0, 1) with d the exact distance from the pixel
 * centre (x + 0.5, y + 0.5) to the polyline. Inside one line the coverage is the maximum over its
 * segments, so joints and closed seams are not darker. Returns null when nothing is on the page.
 */
export function strokePatch(
  points: readonly Vec2[],
  closed: boolean,
  width: number,
  pageW: number,
  pageH: number,
): Patch | null {
  if (points.length === 0) return null;
  const reach = width / 2 + 1;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const x0 = max(0, floor(minX - reach));
  const y0 = max(0, floor(minY - reach));
  const x1 = min(pageW, ceil(maxX + reach));
  const y1 = min(pageH, ceil(maxY + reach));
  if (x1 <= x0 || y1 <= y0) return null;
  const w = x1 - x0;
  const h = y1 - y0;
  const cov = new Float64Array(w * h);
  const half = width / 2 + 0.5;
  const n = points.length;
  const segs = n === 1 ? 1 : closed ? n : n - 1;
  for (let s = 0; s < segs; s++) {
    const a = points[s];
    const b = points[(s + 1) % n];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const sx0 = max(x0, floor(min(a.x, b.x) - reach));
    const sx1 = min(x1, ceil(max(a.x, b.x) + reach));
    const sy0 = max(y0, floor(min(a.y, b.y) - reach));
    const sy1 = min(y1, ceil(max(a.y, b.y) + reach));
    for (let y = sy0; y < sy1; y++) {
      const py = y + 0.5;
      const row = (y - y0) * w - x0;
      for (let x = sx0; x < sx1; x++) {
        const px = x + 0.5;
        let t = len2 === 0 ? 0 : ((px - a.x) * dx + (py - a.y) * dy) / len2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = a.x + t * dx - px;
        const ey = a.y + t * dy - py;
        const d = sqrt(ex * ex + ey * ey);
        const c = half - d;
        if (c > 0) {
          const v = c > 1 ? 1 : c;
          if (v > cov[row + x]) cov[row + x] = v;
        }
      }
    }
  }
  return { x0, y0, w, h, cov };
}

/**
 * Even-odd polygon fill with 4 x 4 sub-pixel samples per pixel (coverage = count / 16, exact).
 * Returns null when the polygon does not touch the page.
 */
export function fillPatch(polygon: readonly Vec2[], pageW: number, pageH: number): Patch | null {
  if (polygon.length < 3) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of polygon) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const x0 = max(0, floor(minX));
  const y0 = max(0, floor(minY));
  const x1 = min(pageW, ceil(maxX));
  const y1 = min(pageH, ceil(maxY));
  if (x1 <= x0 || y1 <= y0) return null;
  const w = x1 - x0;
  const h = y1 - y0;
  const counts = new Uint8Array(w * h);
  const n = polygon.length;
  const xs: number[] = [];
  for (let sy = y0 * 4; sy < y1 * 4; sy++) {
    const y = (sy + 0.5) / 4;
    xs.length = 0;
    for (let i = 0; i < n; i++) {
      const a = polygon[i];
      const b = polygon[(i + 1) % n];
      if (a.y <= y !== b.y <= y) xs.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x));
    }
    xs.sort((p, q) => p - q);
    const row = (floor(sy / 4) - y0) * w - x0;
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const m0 = max(ceil(4 * xs[i] - 0.5), x0 * 4);
      const m1 = min(ceil(4 * xs[i + 1] - 0.5), x1 * 4);
      for (let m = m0; m < m1; m++) counts[row + (m >> 2)]++;
    }
  }
  const cov = new Float64Array(w * h);
  for (let i = 0; i < cov.length; i++) cov[i] = counts[i] / 16;
  return { x0, y0, w, h, cov };
}

/** Multiplies the transmittance by (1 - darkness * coverage): crossings get darker like pencil. */
export function inkPatch(
  transmittance: Float64Array,
  pageW: number,
  patch: Patch,
  darkness: number,
) {
  for (let y = 0; y < patch.h; y++) {
    const src = y * patch.w;
    const dst = (patch.y0 + y) * pageW + patch.x0;
    for (let x = 0; x < patch.w; x++) {
      const c = patch.cov[src + x];
      if (c > 0) transmittance[dst + x] *= 1 - darkness * c;
    }
  }
}

/** Removes ink under the patch; `residual` is the share of ink that stays (0 = clean erase). */
export function erasePatch(
  transmittance: Float64Array,
  pageW: number,
  patch: Patch,
  residual: number,
) {
  for (let y = 0; y < patch.h; y++) {
    const src = y * patch.w;
    const dst = (patch.y0 + y) * pageW + patch.x0;
    for (let x = 0; x < patch.w; x++) {
      const c = patch.cov[src + x];
      if (c > 0)
        transmittance[dst + x] = 1 - (1 - transmittance[dst + x]) * (1 - c * (1 - residual));
    }
  }
}
