import * as fc from 'fast-check';

import { distanceField } from './distance';

function brute(feature: Uint8Array, w: number, h: number) {
  const dist2 = new Int32Array(w * h).fill(0x7fffffff);
  const nearest = new Int32Array(w * h).fill(-1);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      for (let fy = 0; fy < h; fy++) {
        for (let fx = 0; fx < w; fx++) {
          if (feature[fy * w + fx] !== 1) continue;
          const d = (x - fx) ** 2 + (y - fy) ** 2;
          // Row-major scan: the first feature with the smallest d is the smallest index.
          if (d < dist2[y * w + x]) {
            dist2[y * w + x] = d;
            nearest[y * w + x] = fy * w + fx;
          }
        }
      }
    }
  }
  return { dist2, nearest };
}

describe('distanceField (R-EV-4)', () => {
  it('equals brute force, nearest ties to the smallest index', () => {
    const masks = fc
      .tuple(
        fc.integer({ min: 1, max: 24 }),
        fc.integer({ min: 1, max: 24 }),
        fc.integer({ min: 0, max: 100 }),
      )
      .chain(([w, h, density]) =>
        fc.tuple(
          fc.constant(w),
          fc.constant(h),
          fc
            .uint8Array({ minLength: w * h, maxLength: w * h, min: 0, max: 99 })
            .map((a) => a.map((v) => (v < density ? 1 : 0))),
        ),
      );
    fc.assert(
      fc.property(masks, ([w, h, feature]) => {
        const want = brute(feature, w, h);
        const got = distanceField(feature, w, h, true);
        expect(got.dist2.findIndex((v, i) => v !== want.dist2[i])).toBe(-1);
        expect(got.nearest.findIndex((v, i) => v !== want.nearest[i])).toBe(-1);
        const plain = distanceField(feature, w, h, false);
        expect(plain.dist2.findIndex((v, i) => v !== want.dist2[i])).toBe(-1);
        expect(plain.nearest.length).toBe(0);
      }),
      { numRuns: 120, seed: 24 },
    );
  });

  it('empty mask gives 0x7fffffff and -1; full mask gives 0 and the own index', () => {
    const empty = distanceField(new Uint8Array(12), 4, 3, true);
    expect([...empty.dist2]).toEqual(new Array(12).fill(0x7fffffff));
    expect([...empty.nearest]).toEqual(new Array(12).fill(-1));
    const full = distanceField(new Uint8Array(12).fill(1), 4, 3, true);
    expect([...full.dist2]).toEqual(new Array(12).fill(0));
    expect([...full.nearest]).toEqual([...Array(12).keys()]);
  });

  it('is exact at the far corner of a full-size page', () => {
    const w = 1131;
    const h = 1600;
    const feature = new Uint8Array(w * h);
    feature[0] = 1;
    const f = distanceField(feature, w, h, true);
    expect(f.dist2[w * h - 1]).toBe((w - 1) ** 2 + (h - 1) ** 2);
    expect(f.nearest[w * h - 1]).toBe(0);
  });
});
