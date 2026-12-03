import * as fc from 'fast-check';
import { finishLine, headPoint, roundTo } from './lines';
import type { Frame, XY } from './types';

const FRAME: Frame = { c: { x: 100, y: 200 }, r: 50, roll: 0 };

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

describe('R-OUT-3: headPoint', () => {
  it('is (p - c) / r at roll 0', () => {
    expect(headPoint(FRAME, [150, 150])).toEqual([1, -1]);
  });

  it('removes a clockwise roll of 20 degrees (hand case)', () => {
    const roll = 20;
    const a = (roll * Math.PI) / 180;
    const frame: Frame = { ...FRAME, roll };
    // a point straight above the head centre by one radius, rolled clockwise by 20 degrees
    const p: XY = [100 + 50 * Math.sin(a), 200 - 50 * Math.cos(a)];
    const q = headPoint(frame, p);
    expect(q[0]).toBeCloseTo(0, 12);
    expect(q[1]).toBeCloseTo(-1, 12);
  });
});

describe('R-OUT-4, R-OUT-9, Appendix B: finishLine', () => {
  it('rounds both arrays and keeps the same shape', () => {
    const out = finishLine(
      [
        [
          [100.004, 200.006],
          [150.123, 250.456],
        ],
      ],
      FRAME,
    )!;
    expect(out.segments).toEqual([
      [
        [100, 200.01],
        [150.12, 250.46],
      ],
    ]);
    expect(out.segmentsHead[0]).toHaveLength(2);
    expect(out.segmentsHead[0][0]).toEqual([0.0001, 0.0001]);
  });

  it('drops a point whose rounded image point equals the previous one, from both arrays', () => {
    const out = finishLine(
      [
        [
          [10, 10],
          [10.001, 10.002],
          [20, 20],
        ],
      ],
      FRAME,
    )!;
    expect(out.segments[0]).toEqual([
      [10, 10],
      [20, 20],
    ]);
    expect(out.segmentsHead[0]).toHaveLength(2);
  });

  it('drops a polyline with fewer than 2 points and returns null when none is left', () => {
    expect(finishLine([[[1, 1]]], FRAME)).toBeNull();
    expect(
      finishLine(
        [
          [
            [1, 1],
            [1.001, 1],
          ],
        ],
        FRAME,
      ),
    ).toBeNull();
    expect(finishLine([], FRAME)).toBeNull();
    const out = finishLine(
      [
        [[5, 5]],
        [
          [1, 1],
          [2, 2],
        ],
      ],
      FRAME,
    )!;
    expect(out.segments).toHaveLength(1);
    expect(out.segmentsHead).toHaveLength(1);
  });
});
