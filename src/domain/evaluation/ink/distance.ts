import type { DistanceField } from './types';

const floor = Math.floor;
const NONE = 0x7fffffff;

/**
 * Exact squared Euclidean distance to the nearest feature pixel (feature = 1), with an optional
 * nearest-feature index (R-EV-4). Integer lower envelope of parabolas (Felzenszwalb and
 * Huttenlocher; Meijster, Roerdink and Hesselink). Ties go to the smallest y * width + x: phase 1
 * keeps the smaller x, phase 2 the earlier (smaller y) parabola. No feature at all: 0x7fffffff
 * and -1 everywhere. With `invert`, the feature pixels are the zeros of the mask.
 */
export function distanceField(
  feature: Uint8Array,
  width: number,
  height: number,
  withNearest: boolean,
  invert = false,
): DistanceField {
  const n = width * height;
  const dist2 = new Int32Array(n);
  const nearest = new Int32Array(withNearest ? n : 0);
  let any = false;
  const on = invert ? 0 : 1; // the value that marks a feature pixel
  for (let i = 0; i < n && !any; i++) any = feature[i] === on;
  if (!any) {
    dist2.fill(NONE);
    if (withNearest) nearest.fill(-1);
    return { dist2, nearest };
  }
  const inf = width + height;
  // Phase 1: along each row, horizontal distance to the nearest feature, and its x.
  const g = new Int32Array(n);
  const nx = new Int32Array(withNearest ? n : 0);
  const leftX = new Int32Array(width);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let last = -1;
    for (let x = 0; x < width; x++) {
      if (feature[row + x] === on) last = x;
      leftX[x] = last;
    }
    last = -1;
    for (let x = width - 1; x >= 0; x--) {
      if (feature[row + x] === on) last = x;
      const l = leftX[x];
      let dist = inf;
      let at = -1;
      if (l >= 0) {
        dist = x - l;
        at = l;
      }
      if (last >= 0 && last - x < dist) {
        dist = last - x;
        at = last;
      }
      g[row + x] = dist;
      if (withNearest) nx[row + x] = at;
    }
  }
  // Phase 2: along each column, lower envelope of f(i) = (y - i)^2 + g[i]^2.
  const s = new Int32Array(height); // parabola rows
  const sg = new Int32Array(height); // g^2 of those rows
  const t = new Int32Array(height); // first row each parabola owns
  for (let x = 0; x < width; x++) {
    let q = 0;
    s[0] = 0;
    const g0 = g[x];
    sg[0] = g0 * g0;
    t[0] = 0;
    for (let u = 1, at = x + width; u < height; u++, at += width) {
      const gu = g[at];
      const gu2 = gu * gu;
      while (q >= 0) {
        const i = s[q];
        const row = t[q];
        // Pop while u is strictly better at the start of the last parabola's range.
        if ((row - i) * (row - i) + sg[q] > (row - u) * (row - u) + gu2) q--;
        else break;
      }
      if (q < 0) {
        q = 0;
        s[0] = u;
        sg[0] = gu2;
        t[0] = 0;
      } else {
        const i = s[q];
        const w = 1 + floor((u * u - i * i + gu2 - sg[q]) / (2 * (u - i)));
        if (w < height) {
          q++;
          s[q] = u;
          sg[q] = gu2;
          t[q] = w;
        }
      }
    }
    for (let y = height - 1, at = (height - 1) * width + x; y >= 0; y--, at -= width) {
      const i = s[q];
      dist2[at] = (y - i) * (y - i) + sg[q];
      if (withNearest) nearest[at] = i * width + nx[i * width + x];
      if (y === t[q]) q--;
    }
  }
  return { dist2, nearest };
}
