import * as fc from 'fast-check';

import { EVALUATION_CONSTANTS as K } from '../constants';
import { exceedsShare, idiv, lowerMedianOfHistogram, micro } from './int';

describe('idiv', () => {
  it('equals BigInt floor division', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 2 ** 40 }),
        fc.integer({ min: 1, max: 2 ** 20 }),
        (a, b) => {
          expect(idiv(a, b)).toBe(Number(BigInt(a) / BigInt(b)));
        },
      ),
      { numRuns: 1000, seed: 24 },
    );
  });
  it('handles the edges', () => {
    expect(idiv(0, 7)).toBe(0);
    expect(idiv(6, 7)).toBe(0);
    expect(idiv(7, 7)).toBe(1);
    expect(idiv(13, 7)).toBe(1);
  });
});

describe('micro', () => {
  it('is exact for every fraction constant used by the stage', () => {
    const fractions = [
      K.BORDER_FRAC,
      K.BG_WINDOW_FRAC,
      K.SPECK_FRAC,
      K.SPUR_FRAC,
      K.WIDE_FLOOR_FRAC,
      K.INK_MIN_FRAC,
      K.CLIP_MAX,
      K.WIDE_MAX_FRAC,
    ];
    for (const f of fractions) expect(micro(f) / 1_000_000).toBe(f);
  });
});

describe('lowerMedianOfHistogram', () => {
  it('equals sort-and-pick', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 20 }), { minLength: 1, maxLength: 60 }),
        (xs) => {
          const hist = new Int32Array(21);
          for (const x of xs) hist[x]++;
          const sorted = [...xs].sort((a, b) => a - b);
          expect(lowerMedianOfHistogram(hist, xs.length)).toBe(
            sorted[Math.floor((xs.length - 1) / 2)],
          );
        },
      ),
      { numRuns: 200, seed: 24 },
    );
  });
  it('handles one value and all equal', () => {
    const h = new Int32Array(5);
    h[3] = 1;
    expect(lowerMedianOfHistogram(h, 1)).toBe(3);
    h[3] = 8;
    expect(lowerMedianOfHistogram(h, 8)).toBe(3);
  });
  it('takes the lower of two middle values', () => {
    const h = new Int32Array(5);
    h[1] = 1;
    h[4] = 1;
    expect(lowerMedianOfHistogram(h, 2)).toBe(1);
  });
});

describe('exceedsShare', () => {
  it('matches BigInt cross-multiplication', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 3_000_000 }),
        fc.integer({ min: 1, max: 3_000_000 }),
        fc.integer({ min: 0, max: 1_000_000 }),
        (count, total, frac) => {
          expect(exceedsShare(count, total, frac)).toBe(
            BigInt(count) * 1_000_000n > BigInt(frac) * BigInt(total),
          );
        },
      ),
      { numRuns: 500, seed: 24 },
    );
  });
  it('is false exactly at the share and true one pixel above', () => {
    expect(exceedsShare(200, 1000, micro(0.2))).toBe(false);
    expect(exceedsShare(201, 1000, micro(0.2))).toBe(true);
  });
});
