/** fast-check generators for construction tests. */
import * as fc from 'fast-check';
import type { HeadPose, Point } from '../../../src/domain/construction/types';
import { DEFAULT_IMAGE } from './synthetic';

export const POSE_LIMITS = Object.freeze({ yaw: 45, pitch: 20, roll: 20 });
const EXACT = [-1, 0, 1];

const angle = (max: number) =>
  fc.oneof(
    { weight: 3, arbitrary: fc.double({ min: -max, max, noNaN: true, noDefaultInfinity: true }) },
    { weight: 1, arbitrary: fc.constantFrom(...EXACT.map((k) => k * max)) },
  );

/** Poses within the limits, including the exact bounds. */
export const arbValidPose = (): fc.Arbitrary<HeadPose> =>
  fc.record({
    yaw: angle(POSE_LIMITS.yaw),
    pitch: angle(POSE_LIMITS.pitch),
    roll: angle(POSE_LIMITS.roll),
  });

/** c and r that keep every landmark in the image and the face above both size minimums. */
export const arbFrame = (
  image: { width: number; height: number } = DEFAULT_IMAGE,
): fc.Arbitrary<{ c: Point; r: number }> =>
  fc.record({
    c: fc.record({
      x: fc.double({
        min: image.width / 2 - 60,
        max: image.width / 2 + 60,
        noNaN: true,
        noDefaultInfinity: true,
      }),
      y: fc.double({
        min: image.height / 2 - 100,
        max: image.height / 2 + 100,
        noNaN: true,
        noDefaultInfinity: true,
      }),
    }),
    r: fc.double({ min: 200, max: 300, noNaN: true, noDefaultInfinity: true }),
  });

const range = (min: number, max: number) =>
  fc.oneof(
    { weight: 3, arbitrary: fc.double({ min, max, noNaN: true, noDefaultInfinity: true }) },
    { weight: 1, arbitrary: fc.constantFrom(min, max) },
  );

/** Proportions across their clamp ranges (jaw y between its clamps for the thirds drawn). */
export const arbProportions = () =>
  fc
    .record({
      tN: range(0.5, 0.85),
      tC: range(0.5, 0.85),
      wC: range(0.3, 0.8),
      zJ: range(-1 / 3, 0),
      jawFrac: fc.double({ min: 0, max: 1, noNaN: true, noDefaultInfinity: true }),
    })
    .map(({ tN, tC, wC, zJ, jawFrac }) => ({
      tN,
      tC,
      wC,
      // y_J in [y_K, -t_n] = [-(t_n + t_c), -t_n]
      jaw: { y: -tN - jawFrac * tC, z: zJ },
    }));

/** Clamped-extreme proportions (the other end of the ranges `arbProportions` draws from). */
export const CLAMPED_PROPORTIONS: {
  tN: number;
  tC: number;
  wC: number;
  jaw: { y: number; z: number };
} = {
  tN: 0.95,
  tC: 0.4,
  wC: 0.9,
  jaw: { y: -1.1, z: -1 / 3 },
};
