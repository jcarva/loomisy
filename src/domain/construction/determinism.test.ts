import * as fc from 'fast-check';
import {
  arbFrame,
  arbProportions,
  arbValidPose,
} from '../../../test/support/construction/arbitraries';
import { defaultFace, syntheticInput } from '../../../test/support/construction/synthetic';
import { fitConstruction } from './fit';

const SEED = 20261202;
const RUNS = 300;

describe('R-DET-2: determinism', () => {
  it('two calls give identical results, accepted and rejected, in both modes (property)', () => {
    fc.assert(
      fc.property(
        arbValidPose(),
        arbFrame(),
        arbProportions(),
        fc.double({ min: -0.3, max: 0.3, noNaN: true }),
        fc.constantFrom('fitted', 'ideal' as const),
        (pose, { c, r }, proportions, shift, mode) => {
          const base = syntheticInput({ ...defaultFace(pose), c, r, proportions });
          // a large shift makes some inputs fail the fit, so rejections are covered too
          const l3 = base.landmarks.L3!;
          const input = {
            ...base,
            landmarks: { ...base.landmarks, L3: { x: l3.x + shift * r, y: l3.y } },
          };
          const a = fitConstruction(input, { proportionMode: mode });
          const b = fitConstruction(input, { proportionMode: mode });
          expect(a).toStrictEqual(b);
          expect(JSON.stringify(a)).toBe(JSON.stringify(b));
        },
      ),
      { seed: SEED, numRuns: RUNS },
    );
  });
});
