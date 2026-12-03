import { EVALUATION_CONSTANTS as K } from '../constants';
import { circle, pageSize, render } from '../../../../test/support/render';
import type { RenderScene } from '../../../../test/support/render';
import { distanceField } from './distance';
import { background } from './background';
import { darkness, noiseEstimate } from './darkness';
import { inkMap } from './hysteresis';
import { luma } from './luma';
import { pruneSpurs } from './prune';
import { inkSizes } from './sizes';
import { zhangSuen } from './thin';
import { isWide, wideMarks } from './wide';

const W = 400;
const sizes = inkSizes(W, W); // floor F = 8 px, dFloor 21

function pipeline(ink: Uint8Array) {
  const skeleton = pruneSpurs(zhangSuen(ink, W, W), W, W, sizes);
  const inner = distanceField(
    ink.map((v) => v ^ 1),
    W,
    W,
    false,
  );
  return { skeleton, inner2: inner.dist2, result: wideMarks(ink, skeleton, inner.dist2, sizes) };
}
const rect = (mask: Uint8Array, x0: number, y0: number, x1: number, y1: number) => {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) mask[y * W + x] = 1;
};
const at = (mask: Uint8Array, x: number, y: number) => mask[y * W + x];

describe('isWide (R-EV-11), exact integer test', () => {
  // Exact rational check: 2 sqrt(d) - 1 > max(k (2 sqrt(m) - 1), F) with BigInt algebra.
  const exact = (d: number, m: number, floorD: number) => {
    // floor arm: d >= floorD, restated from F: 4 d 10^12 > (mFloor s + 10^6)^2
    const floorLimit = BigInt(Math.round(K.WIDE_FLOOR_FRAC * 1e6)) * BigInt(W);
    const floorArm = 4n * BigInt(d) * 10n ** 12n > (floorLimit + 10n ** 6n) ** 2n;
    // relative arm: 2 sqrt(d) > 2 k sqrt(m) - a  <=>  4 k a sqrt(m) > 4 k^2 m + a^2 - 4 d
    const k = BigInt(K.WIDE_REL);
    const a = k - 1n;
    const lhs2 = 16n * k * k * a * a * BigInt(m); // (4 k a sqrt m)^2
    const r = 4n * k * k * BigInt(m) + a * a - 4n * BigInt(d);
    const relArm = r < 0n || lhs2 > r * r;
    expect(floorD).toBeGreaterThan(0);
    return floorArm && relArm;
  };
  it('matches the BigInt reference over a grid of d and m', () => {
    const bad: string[] = [];
    for (let m = 1; m <= 400; m += 3) {
      for (let d = 1; d <= 400; d++)
        if (isWide(d, m, sizes.wideFloorD) !== exact(d, m, sizes.wideFloorD)) bad.push(`${d},${m}`);
    }
    expect(bad).toEqual([]);
  });
  it('is exact on the ties and agrees with the float formula away from them', () => {
    // m = 1: widths 1, relative threshold 3: d = 4 gives exactly 3 (not wide), d = 5 is wide.
    expect(isWide(4, 1, 1)).toBe(false);
    expect(isWide(5, 1, 1)).toBe(true);
    const F = K.WIDE_FLOOR_FRAC * W;
    for (let m = 1; m <= 5000; m += 37) {
      for (let d = 1; d <= 5000; d += 11) {
        const lhs = 2 * Math.sqrt(d) - 1;
        const rhs = Math.max(K.WIDE_REL * (2 * Math.sqrt(m) - 1), F);
        if (Math.abs(lhs - rhs) > 1e-6) expect(isWide(d, m, sizes.wideFloorD)).toBe(lhs > rhs);
      }
    }
  });
  it('is exact on the ties m = j^2: d = (3j - 1)^2 is not wide, one more is', () => {
    const isqrt = (n: bigint) => {
      let x = BigInt(Math.floor(Math.sqrt(Number(n))));
      while (x * x > n) x--;
      while ((x + 1n) * (x + 1n) <= n) x++;
      return x;
    };
    // Same inequality, scaled: 2 sqrt(d) S > 2 k sqrt(m) S - (k - 1) S with S = 10^9 and isqrt.
    const S = 10n ** 9n;
    const scaled = (d: number, m: number) => {
      const k = BigInt(K.WIDE_REL);
      const sd = isqrt(BigInt(d) * S * S);
      const sm = isqrt(BigInt(m) * S * S);
      return 2n * sd - S > k * (2n * sm - S);
    };
    for (let j = 1; j <= 70; j++) {
      const m = j * j;
      const tie = (3 * j - 1) ** 2;
      expect(isWide(tie, m, 1)).toBe(false);
      expect(isWide(tie + 1, m, 1)).toBe(true);
      expect(scaled(tie, m)).toBe(false);
      expect(scaled(tie + 1, m)).toBe(true);
    }
    // Away from ties the scaled form agrees on non-square m too.
    for (let m = 2; m <= 300; m += 7) {
      for (let d = 1; d <= 600; d += 5) expect(isWide(d, m, 1)).toBe(scaled(d, m));
    }
  });
  it('uses the floor for every paper size', () => {
    for (const [s, l] of [
      [210, 297],
      [148, 210],
      [215.9, 279.4],
      [228.6, 304.8],
      [139.7, 215.9],
    ]) {
      const { width, height } = pageSize(s, l, 'portrait');
      const z = inkSizes(width, height);
      const F = K.WIDE_FLOOR_FRAC * z.short;
      expect(isWide(z.wideFloorD, 1, z.wideFloorD)).toBe(true);
      expect(2 * Math.sqrt(z.wideFloorD) - 1).toBeGreaterThan(F);
      expect(2 * Math.sqrt(z.wideFloorD - 1) - 1).toBeLessThanOrEqual(F);
    }
  });
});

describe('wideMarks', () => {
  it('removes exactly the open discs of the wide skeleton pixels (brute force)', () => {
    const ink = new Uint8Array(W * W);
    rect(ink, 100, 100, 160, 160);
    rect(ink, 160, 129, 300, 131); // thin stroke leaving the square
    const { skeleton, inner2, result } = pipeline(ink);
    const m = result.medianInner2 as number;
    const want = ink.slice();
    let removed = 0;
    for (let i = 0; i < skeleton.length; i++) {
      if (skeleton[i] === 0 || !isWide(inner2[i], m, sizes.wideFloorD)) continue;
      const sx = i % W;
      const sy = Math.floor(i / W);
      for (let y = 0; y < W; y++)
        for (let x = 0; x < W; x++)
          if ((x - sx) ** 2 + (y - sy) ** 2 < inner2[i] && want[y * W + x] === 1) {
            want[y * W + x] = 0;
          }
    }
    for (let i = 0; i < want.length; i++) removed += ink[i] - want[i];
    expect(result.wideArea).toBe(removed);
    expect(result.ink.findIndex((v, i) => v !== want[i])).toBe(-1);
    // Final skeleton is inside the final ink.
    expect(result.skeleton.findIndex((v, i) => v === 1 && result.ink[i] !== 1)).toBe(-1);
    // The thin stroke far from the square survives.
    for (let x = 200; x < 300; x++) expect(at(result.ink, x, 129)).toBe(1);
    expect(result.wideArea).toBeGreaterThan(2000);
  });

  it('two squares joined by a thin stroke: the stroke far from them is kept, their cores go', () => {
    const squares = new Uint8Array(W * W);
    rect(squares, 60, 100, 120, 160);
    rect(squares, 280, 100, 340, 160);
    rect(squares, 60, 300, 340, 302); // a thin line elsewhere keeps the median width thin
    const joined = squares.slice();
    rect(joined, 120, 129, 280, 131);
    const b = pipeline(joined).result;
    const reach = Math.ceil(K.WIDE_FLOOR_FRAC * W);
    // The stroke beyond WIDE_FLOOR px (plus the squares' disc reach) from the squares is kept.
    for (let x = 120 + 30 + reach; x < 280 - 30 - reach; x++) expect(at(b.ink, x, 129)).toBe(1);
    // The core of each square is removed.
    expect(at(b.ink, 90, 130)).toBe(0);
    expect(at(b.ink, 310, 130)).toBe(0);
    // The separate thin line is untouched.
    for (let x = 60; x < 340; x++) expect(at(b.ink, x, 300)).toBe(1);
  });

  it('keeps a drawing made entirely of thick isolated strokes (no wide marks)', () => {
    const size = { width: 400, height: 400 };
    const scene: RenderScene = {
      size,
      seed: 5,
      stroke: { width: 6, darkness: 0.5 },
      lines: [
        {
          id: 'c',
          role: 'construction',
          points: circle(200, 200, 120, { pxPerUnit: 1 }),
          closed: true,
        },
        {
          id: 'l',
          role: 'construction',
          points: [
            { x: 60, y: 60 },
            { x: 340, y: 60 },
          ],
          closed: false,
        },
      ],
    };
    const { page } = render(scene);
    const Y = luma(page.data, W * W);
    const D = darkness(Y, background(Y, sizes));
    const n = noiseEstimate(D, sizes);
    const ink = inkMap(D, n.tLow, n.tHigh, sizes);
    expect(pipeline(ink).result.wideArea).toBe(0);
    // 6 px wide strokes against an 8 px floor.
    expect(K.WIDE_FLOOR_FRAC * W).toBeGreaterThan(6);
  });

  it('has no median and removes nothing on an empty skeleton', () => {
    const r = wideMarks(new Uint8Array(W * W), new Uint8Array(W * W), new Int32Array(W * W), sizes);
    expect(r.medianInner2).toBeNull();
    expect(r.wideArea).toBe(0);
  });
});
