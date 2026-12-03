import { EVALUATION_CONSTANTS as K } from '../constants';
import type { InkSizes } from './types';

/**
 * R-EV-11, exactly in integers: width 2 sqrt(d) - 1 > max(WIDE_REL (2 sqrt(m) - 1), F), with
 * d = inner squared of the skeleton pixel, m = median inner squared, F = WIDE_FLOOR_FRAC short.
 * Wide needs both arms (the width exceeds the larger of the two limits).
 * Floor arm: d >= dFloor (sizes). Relative arm for integer k = WIDE_REL, a = k - 1:
 * r = 4 k^2 m + a^2 - 4 d; holds when r < 0, else when 16 a^2 k^2 m > r^2.
 */
export function isWide(d: number, m: number, wideFloorD: number): boolean {
  if (d < wideFloorD) return false;
  const k = K.WIDE_REL;
  const a = k - 1;
  const r = 4 * k * k * m + a * a - 4 * d;
  if (r < 0) return true;
  return 16 * a * a * k * k * m > r * r;
}

export type WideResult = {
  readonly ink: Uint8Array;
  readonly skeleton: Uint8Array;
  readonly wideArea: number;
  readonly medianInner2: number | null;
};

/**
 * Removes wide marks: for every wide skeleton pixel s, the ink pixels p with
 * |p - s|^2 < inner2(s) (open disc, reading R9). The final skeleton is the pruned skeleton
 * inside the final ink.
 */
export function wideMarks(
  ink: Uint8Array,
  skeleton: Uint8Array,
  inner2: Int32Array,
  sizes: InkSizes,
): WideResult {
  const { width, height } = sizes;
  const values: number[] = [];
  for (let i = 0; i < skeleton.length; i++) if (skeleton[i] === 1) values.push(inner2[i]);
  if (values.length === 0) {
    return {
      ink: ink.slice(),
      skeleton: skeleton.slice(),
      wideArea: 0,
      medianInner2: null,
    };
  }
  const sorted = Int32Array.from(values).sort();
  const m = sorted[(sorted.length - 1 - ((sorted.length - 1) % 2)) / 2];

  const finalInk = ink.slice();
  let wideArea = 0;
  for (let i = 0; i < skeleton.length; i++) {
    if (skeleton[i] === 0) continue;
    const d = inner2[i];
    if (!isWide(d, m, sizes.wideFloorD)) continue;
    const sy = (i / width) | 0;
    const sx = i - sy * width;
    for (let dy = 0; dy * dy < d; dy++) {
      let dx = 0;
      while ((dx + 1) * (dx + 1) + dy * dy < d) dx++;
      const from = sx - dx < 0 ? 0 : sx - dx;
      const to = sx + dx >= width ? width - 1 : sx + dx;
      for (let pass = 0; pass < (dy === 0 ? 1 : 2); pass++) {
        const yy = pass === 0 ? sy - dy : sy + dy;
        if (yy < 0 || yy >= height) continue;
        const row = yy * width;
        for (let x = from; x <= to; x++) {
          if (finalInk[row + x] === 1) {
            finalInk[row + x] = 0;
            wideArea++;
          }
        }
      }
    }
  }
  const finalSkeleton = new Uint8Array(skeleton.length);
  for (let i = 0; i < skeleton.length; i++) finalSkeleton[i] = skeleton[i] & finalInk[i];
  return { ink: finalInk, skeleton: finalSkeleton, wideArea, medianInner2: m };
}
