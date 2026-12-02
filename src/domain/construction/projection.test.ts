import * as fc from 'fast-check';
import { arbFrame, arbValidPose } from '../../../test/support/construction/arbitraries';
import { SIDE_PLANE_D } from './model';
import {
  backProjectToFacePlane,
  backProjectToSidePlane,
  imageStep,
  projectPoint,
} from './projection';
import { rotationMatrix } from './rotation';

const SEED = 20261202;
const RUNS = 300;
const frame0 = { c: { x: 100, y: 200 }, r: 50, roll: 0 };

describe('projectPoint (R-MOD-2)', () => {
  it('matches (c.x + r*w.x, c.y - r*w.y) on hand values', () => {
    const rot = rotationMatrix({ yaw: 0, pitch: 0, roll: 0 });
    const p = projectPoint(frame0, rot, [0.5, 0.25, 1]);
    expect(p.x).toBeCloseTo(125, 12);
    expect(p.y).toBeCloseTo(187.5, 12);
  });

  it('R-IN-3: yaw > 0 moves B right of c, pitch > 0 moves B above c', () => {
    expect(
      projectPoint(frame0, rotationMatrix({ yaw: 10, pitch: 0, roll: 0 }), [0, 0, 1]).x,
    ).toBeGreaterThan(100);
    expect(
      projectPoint(frame0, rotationMatrix({ yaw: 0, pitch: 10, roll: 0 }), [0, 0, 1]).y,
    ).toBeLessThan(200);
  });

  it('R-IN-3: roll > 0 turns the B to K vector clockwise from straight down', () => {
    const rot = rotationMatrix({ yaw: 0, pitch: 0, roll: 10 });
    const b = projectPoint(frame0, rot, [0, 0, 1]);
    const k = projectPoint(frame0, rot, [0, -1, 1]);
    // down in the image is +y; clockwise on screen from down points to the image left
    expect(k.y - b.y).toBeGreaterThan(0);
    expect(k.x - b.x).toBeLessThan(0);
  });

  it('imageStep is the image vector of a model direction', () => {
    const rot = rotationMatrix({ yaw: 0, pitch: 0, roll: 0 });
    expect(imageStep(frame0, rot, [0, 1, 0])).toEqual({ x: 0, y: -50 });
  });
});

describe('back-projection (R-MOD-2, Appendix B)', () => {
  it('inverts projection on the face plane and both side planes (property)', () => {
    fc.assert(
      fc.property(
        arbValidPose(),
        arbFrame(),
        fc.double({ min: -1, max: 1, noNaN: true }),
        fc.double({ min: -1, max: 1, noNaN: true }),
        (pose, { c, r }, a, b) => {
          const frame = { c, r, roll: pose.roll };
          const rot = rotationMatrix(pose);
          const face = backProjectToFacePlane(frame, rot, projectPoint(frame, rot, [a, b, 1]));
          expect(face).not.toBeNull();
          expect(Math.abs((face as { x: number }).x - a)).toBeLessThan(1e-9);
          expect(Math.abs((face as { y: number }).y - b)).toBeLessThan(1e-9);
          if (Math.abs(Math.sin((pose.yaw * Math.PI) / 180)) > 0.2) {
            for (const [side, sx] of [
              ['right', -1],
              ['left', 1],
            ] as const) {
              const q = projectPoint(frame, rot, [sx * SIDE_PLANE_D, a, b]);
              const s = backProjectToSidePlane(frame, rot, q, side);
              expect(s).not.toBeNull();
              expect(Math.abs((s as { y: number }).y - a)).toBeLessThan(1e-8);
              expect(Math.abs((s as { z: number }).z - b)).toBeLessThan(1e-8);
            }
          }
        },
      ),
      { seed: SEED, numRuns: RUNS },
    );
  });

  it('returns null for a singular plane (side plane at yaw 0)', () => {
    const rot = rotationMatrix({ yaw: 0, pitch: 0, roll: 0 });
    expect(backProjectToSidePlane(frame0, rot, { x: 100, y: 200 }, 'left')).toBeNull();
  });
});
