import * as fc from 'fast-check';
import { arbValidPose } from '../../../test/support/construction/arbitraries';
import { degToRad, rotate, rotationMatrix, type Mat3 } from './rotation';

const SEED = 20261202;
const RUNS = 200;
const TOL = 1e-12;

const near = (a: readonly number[], b: readonly number[], tol = TOL) =>
  a.forEach((v, i) => expect(Math.abs(v - b[i])).toBeLessThanOrEqual(tol));

function matMul(a: readonly number[], b: readonly number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < 3; i += 1)
    for (let j = 0; j < 3; j += 1)
      out.push(a[3 * i] * b[j] + a[3 * i + 1] * b[3 + j] + a[3 * i + 2] * b[6 + j]);
  return out;
}

describe('rotationMatrix (R-MOD-2, Appendix A)', () => {
  const t = 30;
  const c = Math.cos(degToRad(t));
  const s = Math.sin(degToRad(t));

  it('yaw > 0: nose direction and the subject-left axis (Appendix A table)', () => {
    const rot = rotationMatrix({ yaw: t, pitch: 0, roll: 0 });
    near(rotate(rot, [0, 0, 1]), [s, 0, c]);
    near(rotate(rot, [1, 0, 0]), [c, 0, -s]);
  });

  it('pitch > 0: nose direction and the subject-left axis', () => {
    const rot = rotationMatrix({ yaw: 0, pitch: t, roll: 0 });
    near(rotate(rot, [0, 0, 1]), [0, s, c]);
    near(rotate(rot, [1, 0, 0]), [1, 0, 0]);
  });

  it('roll > 0: nose direction and the subject-left axis', () => {
    const rot = rotationMatrix({ yaw: 0, pitch: 0, roll: t });
    near(rotate(rot, [0, 0, 1]), [0, 0, 1]);
    near(rotate(rot, [1, 0, 0]), [c, -s, 0]);
  });

  it('is Rz(-roll) * Rx(-pitch) * Ry(yaw) with the three matrices written out', () => {
    const [y, p, l] = [20, -15, 12].map(degToRad);
    const ry = [Math.cos(y), 0, Math.sin(y), 0, 1, 0, -Math.sin(y), 0, Math.cos(y)];
    const rx = [1, 0, 0, 0, Math.cos(p), Math.sin(p), 0, -Math.sin(p), Math.cos(p)];
    const rz = [Math.cos(l), Math.sin(l), 0, -Math.sin(l), Math.cos(l), 0, 0, 0, 1];
    const expected = matMul(rz, matMul(rx, ry));
    near(rotationMatrix({ yaw: 20, pitch: -15, roll: 12 }), expected);
  });

  it('is orthonormal with determinant 1 (property)', () => {
    fc.assert(
      fc.property(arbValidPose(), (pose) => {
        const m = rotationMatrix(pose) as Mat3;
        const mt = [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
        near(matMul(mt, m), [1, 0, 0, 0, 1, 0, 0, 0, 1], 1e-12);
        const det =
          m[0] * (m[4] * m[8] - m[5] * m[7]) -
          m[1] * (m[3] * m[8] - m[5] * m[6]) +
          m[2] * (m[3] * m[7] - m[4] * m[6]);
        expect(Math.abs(det - 1)).toBeLessThanOrEqual(1e-12);
      }),
      { seed: SEED, numRuns: RUNS },
    );
  });
});
