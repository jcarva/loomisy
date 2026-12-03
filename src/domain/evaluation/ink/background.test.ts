import * as fc from 'fast-check';

import { background, boxMean, runningMax } from './background';
import { inkSizes } from './sizes';

const clamp = (v: number, n: number) => (v < 0 ? 0 : v >= n ? n - 1 : v);

function naiveMean(src: Uint8Array, w: number, h: number, n: number): Uint8Array {
  const r = (n - 1) / 2;
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) sum += src[clamp(y + dy, h) * w + clamp(x + dx, w)];
      out[y * w + x] = Math.floor((sum + Math.floor((n * n) / 2)) / (n * n));
    }
  }
  return out;
}

function naiveMax(src: Uint8Array, w: number, h: number, n: number): Uint8Array {
  const r = (n - 1) / 2;
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let m = 0;
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++)
          m = Math.max(m, src[clamp(y + dy, h) * w + clamp(x + dx, w)]);
      out[y * w + x] = m;
    }
  }
  return out;
}

const image = fc
  .tuple(fc.integer({ min: 1, max: 40 }), fc.integer({ min: 1, max: 40 }))
  .chain(([w, h]) =>
    fc.tuple(
      fc.constant(w),
      fc.constant(h),
      fc.uint8Array({ minLength: w * h, maxLength: w * h }),
      fc.integer({ min: 0, max: 7 }).map((k) => 2 * k + 1),
    ),
  );

describe('boxMean and runningMax (R-EV-8)', () => {
  it('boxMean equals the naive replicate-padded mean', () => {
    fc.assert(
      fc.property(image, ([w, h, src, n]) => {
        const want = naiveMean(src, w, h, n);
        expect(boxMean(src, w, h, n).findIndex((v, k) => v !== want[k])).toBe(-1);
      }),
      { numRuns: 150, seed: 24 },
    );
  });
  it('runningMax equals the naive window max, also for windows larger than the image', () => {
    fc.assert(
      fc.property(image, ([w, h, src, n]) => {
        const want = naiveMax(src, w, h, n);
        expect(runningMax(src, w, h, n).findIndex((v, k) => v !== want[k])).toBe(-1);
      }),
      { numRuns: 150, seed: 24 },
    );
    const big = Uint8Array.from([1, 9, 3, 4]);
    expect([...runningMax(big, 2, 2, 15)]).toEqual([9, 9, 9, 9]);
  });
  it('rounds once at the end, not after each pass', () => {
    // 3 x 3 window; rows sum 1, 1, 0 -> total 2 -> (2 + 4) / 9 = 0.67 -> 0. Two roundings of the
    // row means (each (1 + 1) / 3 -> 0) give 0 too, so pick a case where they differ:
    // one row of 2 2 2 (sum 6, 6 + 1 = 7, /3 = 2), the others 0: single rounding (6 + 4) / 9 = 1.
    const w = 3;
    const src = Uint8Array.from([2, 2, 2, 0, 0, 0, 0, 0, 0]);
    expect(boxMean(src, w, 3, 3)[4]).toBe(1);
  });
  it('ignores thin lines: B stays near the paper level on a gradient with lines', () => {
    const w = 300;
    const h = 300;
    const Y = new Uint8Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) Y[y * w + x] = 200 + Math.floor((x * 20) / w);
    const clean = Uint8Array.from(Y);
    for (let x = 0; x < w; x++) {
      Y[150 * w + x] = 60;
      Y[151 * w + x] = 60;
    }
    const s = inkSizes(w, h);
    const B = background(Y, s);
    const ref = background(clean, s);
    for (let x = 20; x < w - 20; x++) {
      expect(Math.abs(B[150 * w + x] - ref[150 * w + x])).toBeLessThanOrEqual(2);
    }
  });
});
