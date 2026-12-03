import * as fc from 'fast-check';
import { roundHalfUp, roundTo } from './round';

describe('roundHalfUp', () => {
  it.each([
    [2.5, 3],
    [2.4999, 2],
    [69.49999999999999, 70],
    [69.4999, 69],
    [0, 0],
    [100, 100],
    [-2.5, -2],
    [-0.5, 0],
    [2.5 - 2e-9, 2],
    [2.5 - 0.5e-9, 3],
  ])('rounds %p to %p', (x, expected) => {
    expect(roundHalfUp(x)).toBe(expected);
  });
});

describe('R-OUT-9: roundTo', () => {
  it('rounds with Math.round(v * scale) / scale', () => {
    expect(roundTo(1.005, 100)).toBe(Math.round(1.005 * 100) / 100);
    expect(roundTo(2.675, 100)).toBe(Math.round(2.675 * 100) / 100);
    expect(roundTo(-1.235, 100)).toBe(Math.round(-1.235 * 100) / 100);
    expect(roundTo(1e6 + 0.125, 100)).toBe(Math.round((1e6 + 0.125) * 100) / 100);
    expect(roundTo(0.12345, 1e4)).toBe(0.1235);
  });
  it('turns -0 into 0', () => {
    expect(Object.is(roundTo(-0.004, 100), 0)).toBe(true);
    expect(Object.is(roundTo(-0, 100), 0)).toBe(true);
    expect(Object.is(roundTo(-0.00004, 1e4), 0)).toBe(true);
  });
  it('is idempotent (property)', () => {
    fc.assert(
      fc.property(fc.double({ min: -1e4, max: 1e4, noNaN: true }), (v) => {
        const once = roundTo(v, 100);
        expect(roundTo(once, 100)).toBe(once);
      }),
      { seed: 1, numRuns: 200 },
    );
  });
});
