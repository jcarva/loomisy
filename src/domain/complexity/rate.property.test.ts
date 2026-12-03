import * as fc from 'fast-check';
import { arbModel, arbExtras, modelFrom } from '../../../test/support/complexity/model';
import { arbValidPose, POSE_LIMITS } from '../../../test/support/construction/arbitraries';
import { rateComplexity } from './rate';

const RUNS = { seed: 16, numRuns: 500 };
const RANK = { easy: 0, medium: 1, hard: 2 } as const;
const AXES = ['yaw', 'pitch', 'roll'] as const;

describe('AC-CX-5: mirror property', () => {
  it('gives equal output for mirrored yaw and roll with pitch held', () => {
    fc.assert(
      fc.property(arbValidPose(), arbExtras(), (pose, extras) => {
        const a = rateComplexity(modelFrom(pose, extras));
        const b = rateComplexity(modelFrom({ ...pose, yaw: -pose.yaw, roll: -pose.roll }, extras));
        expect(b).toEqual(a);
      }),
      RUNS,
    );
  });

  it('gives equal output for negated pitch with the rest held', () => {
    fc.assert(
      fc.property(arbValidPose(), arbExtras(), (pose, extras) => {
        const a = rateComplexity(modelFrom(pose, extras));
        const b = rateComplexity(modelFrom({ ...pose, pitch: -pose.pitch }, extras));
        expect(b).toEqual(a);
      }),
      RUNS,
    );
  });
});

describe('AC-CX-6: monotonic', () => {
  it('never lowers score, tier or base points when one |angle| grows', () => {
    fc.assert(
      fc.property(
        arbValidPose(),
        fc.constantFrom(...AXES),
        fc.double({ min: 0, max: 1, noNaN: true }),
        arbExtras(),
        (pose, axis, t, extras) => {
          const max = POSE_LIMITS[axis];
          const small = Math.abs(pose[axis]);
          const bigger = Math.min(max, small + t * (max - small));
          const grown = { ...pose, [axis]: bigger };
          const lo = rateComplexity(modelFrom({ ...pose, [axis]: small }, extras));
          const hi = rateComplexity(modelFrom(grown, extras));
          expect(hi.score).toBeGreaterThanOrEqual(lo.score);
          expect(RANK[hi.tier]).toBeGreaterThanOrEqual(RANK[lo.tier]);
          expect(hi.basePoints).toBeGreaterThanOrEqual(lo.basePoints);
        },
      ),
      RUNS,
    );
  });
});

describe('AC-CX-7 and AC-CX-8: shape and independence', () => {
  it('returns valid, JSON-safe output', () => {
    fc.assert(
      fc.property(arbModel(), (m) => {
        const r = rateComplexity(m);
        expect(Number.isInteger(r.score) && r.score >= 0 && r.score <= 100).toBe(true);
        expect(Number.isInteger(r.basePoints) && r.basePoints >= 10 && r.basePoints <= 30).toBe(
          true,
        );
        expect(r.reasons.length).toBeGreaterThanOrEqual(1);
        expect(r.reasons.length).toBeLessThanOrEqual(2);
        for (const f of r.factors) {
          expect(f.value).toBeGreaterThanOrEqual(0);
          expect(f.value).toBeLessThanOrEqual(1);
          expect(Number.isFinite(f.contribution)).toBe(true);
          expect(Object.is(f.value, -0) || Object.is(f.contribution, -0)).toBe(false);
        }
        expect(JSON.parse(JSON.stringify(r))).toEqual(r);
      }),
      RUNS,
    );
  });

  it('does not depend on anything but the pose', () => {
    fc.assert(
      fc.property(arbValidPose(), arbExtras(), arbExtras(), (pose, e1, e2) => {
        expect(rateComplexity(modelFrom(pose, e1))).toEqual(rateComplexity(modelFrom(pose, e2)));
      }),
      RUNS,
    );
  });
});
