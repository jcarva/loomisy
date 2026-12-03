import * as fc from 'fast-check';
import { checkInput } from '../../../src/domain/construction/validate';
import { projectPoint } from '../../../src/domain/construction/projection';
import { rotationMatrix } from '../../../src/domain/construction/rotation';
import { LANDMARK_IDS } from '../../../src/domain/construction/types';
import { arbProportions, arbValidPose } from './arbitraries';
import { defaultFace, DEFAULT_IMAGE, syntheticInput, syntheticLandmarks } from './synthetic';

const SEED = 20261202;

describe('synthetic helper', () => {
  it('returns all 18 landmarks (R-IN-2)', () => {
    const lm = syntheticLandmarks(defaultFace({ yaw: 10, pitch: 5, roll: 3 }));
    expect(Object.keys(lm)).toEqual([...LANDMARK_IDS]);
  });

  it('defaultFace passes checks 1-8 for every valid pose and proportion (property)', () => {
    fc.assert(
      fc.property(arbValidPose(), arbProportions(), (pose, proportions) => {
        const input = syntheticInput({ ...defaultFace(pose), proportions });
        expect(checkInput(input)).toBeNull();
        for (const id of LANDMARK_IDS) {
          const p = input.landmarks[id]!;
          expect(p.x).toBeGreaterThanOrEqual(0);
          expect(p.x).toBeLessThanOrEqual(DEFAULT_IMAGE.width);
          expect(p.y).toBeGreaterThanOrEqual(0);
          expect(p.y).toBeLessThanOrEqual(DEFAULT_IMAGE.height);
        }
      }),
      { seed: SEED, numRuns: 300 },
    );
  });

  it('anchors equal projectPoint of their model points', () => {
    const face = defaultFace({ yaw: 20, pitch: -10, roll: 5 });
    const lm = syntheticLandmarks(face);
    const rot = rotationMatrix(face.pose);
    const frame = { c: face.c, r: face.r, roll: 5 };
    expect(lm.L1).toEqual(projectPoint(frame, rot, [0, 0, 1]));
    expect(lm.L17).toEqual(projectPoint(frame, rot, [-Math.sqrt(5) / 3, 0, 2 / 3]));
  });

  it('is plain JSON data', () => {
    const input = syntheticInput(defaultFace({ yaw: 0, pitch: 0, roll: 0 }));
    expect(JSON.parse(JSON.stringify(input))).toEqual(input);
  });
});
