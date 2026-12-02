import * as fc from 'fast-check';
import { arbFrame, arbValidPose } from '../../../test/support/construction/arbitraries';
import { defaultFace, syntheticInput } from '../../../test/support/construction/synthetic';
import { fitConstruction } from './fit';
import type { ConstructionInput } from './types';

const SEED = 20261202;

function deepFreeze<T>(v: T): T {
  if (v && typeof v === 'object') {
    for (const k of Object.keys(v)) deepFreeze((v as Record<string, unknown>)[k]);
    Object.freeze(v);
  }
  return v;
}

describe('fitConstruction', () => {
  it('R-MOD-3: yaw, pitch and roll are the input angles, unchanged, also with jitter (property)', () => {
    let accepted = 0;
    fc.assert(
      fc.property(
        arbValidPose(),
        arbFrame(),
        fc.double({ min: -0.01, max: 0.01, noNaN: true }),
        (pose, { c, r }, jit) => {
          const input = syntheticInput({ ...defaultFace(pose), c, r });
          const lm = {
            ...input.landmarks,
            L2: { x: input.landmarks.L2!.x + jit * r, y: input.landmarks.L2!.y },
          };
          const res = fitConstruction({ ...input, landmarks: lm });
          fc.pre(res.ok);
          if (res.ok) {
            accepted += 1;
            expect(Object.is(res.model.yaw, pose.yaw)).toBe(true);
            expect(Object.is(res.model.pitch, pose.pitch)).toBe(true);
            expect(Object.is(res.model.frame.roll, pose.roll)).toBe(true);
          }
        },
      ),
      { seed: SEED, numRuns: 200 },
    );
    expect(accepted).toBeGreaterThanOrEqual(160); // at least 80 % of the runs were accepted
  });

  it('R-DET-1: a deep-frozen input does not throw and is unchanged', () => {
    const input = syntheticInput(defaultFace({ yaw: 20, pitch: 5, roll: 5 }));
    const before = JSON.stringify(input);
    const frozen = deepFreeze(JSON.parse(before) as ConstructionInput);
    expect(() => fitConstruction(frozen)).not.toThrow();
    expect(() => fitConstruction(frozen, { proportionMode: 'ideal' })).not.toThrow();
    expect(JSON.stringify(frozen)).toBe(before);
  });

  it('returns the model fields in the documented order', () => {
    const res = fitConstruction(syntheticInput(defaultFace({ yaw: 0, pitch: 0, roll: 0 })));
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(Object.keys(res.model)).toEqual([
        'frame',
        'yaw',
        'pitch',
        'tH',
        'tN',
        'tC',
        'wC',
        'jaw',
        'residual',
        'proportionMode',
      ]);
    }
  });
});
