import * as fc from 'fast-check';
import { arbFrame, arbValidPose } from '../../../test/support/construction/arbitraries';
import { defaultFace, syntheticInput } from '../../../test/support/construction/synthetic';
import { type Anchor, ballAnchors, nearSide, solveBall } from './fitBall';
import { fitConstruction, fitModel } from './fit';
import { rotate, rotationMatrix, type Mat3 } from './rotation';
import type { Point } from './types';

const SEED = 20261202;
const RUNS = 300;

/** Test oracle: generic 3x3 weighted normal equations for (cx, cy, r). */
function oracle(anchors: readonly Anchor[], rot: Mat3) {
  const A: number[][] = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  const b = [0, 0, 0];
  for (const a of anchors) {
    const w3 = rotate(rot, a.model);
    const qx = w3[0];
    const qy = -w3[1];
    const rows = [
      { row: [1, 0, qx], rhs: a.landmark.x },
      { row: [0, 1, qy], rhs: a.landmark.y },
    ];
    for (const { row, rhs } of rows) {
      for (let i = 0; i < 3; i += 1) {
        for (let j = 0; j < 3; j += 1) A[i][j] += a.weight * row[i] * row[j];
        b[i] += a.weight * row[i] * rhs;
      }
    }
  }
  // Gaussian elimination with partial pivoting
  const n = 3;
  for (let i = 0; i < n; i += 1) {
    let piv = i;
    for (let k = i + 1; k < n; k += 1) if (Math.abs(A[k][i]) > Math.abs(A[piv][i])) piv = k;
    [A[i], A[piv]] = [A[piv], A[i]];
    [b[i], b[piv]] = [b[piv], b[i]];
    for (let k = i + 1; k < n; k += 1) {
      const f = A[k][i] / A[i][i];
      for (let j = i; j < n; j += 1) A[k][j] -= f * A[i][j];
      b[k] -= f * b[i];
    }
  }
  const x = [0, 0, 0];
  for (let i = n - 1; i >= 0; i -= 1) {
    let sum = b[i];
    for (let j = i + 1; j < n; j += 1) sum -= A[i][j] * x[j];
    x[i] = sum / A[i][i];
  }
  return { c: { x: x[0], y: x[1] }, r: x[2] };
}

const face = (yaw: number) => defaultFace({ yaw, pitch: 5, roll: 3 });
const anchorsOf = (yaw: number) => ballAnchors(syntheticInput(face(yaw)));

describe('R-MOD-4: ball fit', () => {
  it('(a) equals the generic normal-equation solve on random anchor sets (property)', () => {
    const arbPt = fc.record({
      x: fc.double({ min: 0, max: 1000, noNaN: true }),
      y: fc.double({ min: 0, max: 1400, noNaN: true }),
    });
    fc.assert(
      fc.property(arbValidPose(), fc.array(arbPt, { minLength: 5, maxLength: 5 }), (pose, pts) => {
        const input = syntheticInput({ ...defaultFace(pose) });
        const anchors = ballAnchors(input).map((a, k) => ({ ...a, landmark: pts[k] }));
        const rot = rotationMatrix(pose);
        const got = solveBall(anchors, rot);
        fc.pre(got !== null);
        const want = oracle(anchors, rot);
        const g = got as { c: Point; r: number };
        const tol = 1e-9 * Math.max(1, Math.abs(want.r), Math.abs(want.c.x), Math.abs(want.c.y));
        expect(Math.abs(g.r - want.r)).toBeLessThan(tol);
        expect(Math.abs(g.c.x - want.c.x)).toBeLessThan(tol);
        expect(Math.abs(g.c.y - want.c.y)).toBeLessThan(tol);
      }),
      { seed: SEED, numRuns: RUNS },
    );
  });

  it('(a) recovers the exact frame from synthetic anchors (property)', () => {
    fc.assert(
      fc.property(arbValidPose(), arbFrame(), (pose, { c, r }) => {
        const input = syntheticInput({ ...defaultFace(pose), c, r });
        const got = solveBall(ballAnchors(input), rotationMatrix(pose));
        expect(got).not.toBeNull();
        expect(Math.abs((got as { r: number }).r - r)).toBeLessThan(1e-7);
      }),
      { seed: SEED, numRuns: RUNS },
    );
  });

  it('(b) weights: L3 counts half; anchor order and weights are fixed', () => {
    const input = syntheticInput(face(0));
    const anchors = ballAnchors(input);
    expect(anchors.map((a) => a.weight)).toEqual([1, 1, 0.5, 1, 1]);
    const moved = anchors.map((a, k) =>
      k === 2 ? { ...a, landmark: { x: a.landmark.x, y: a.landmark.y + 20 } } : a,
    );
    const rot = rotationMatrix(face(0).pose);
    const got = solveBall(moved, rot) as { c: Point; r: number };
    const half = oracle(moved, rot);
    const full = oracle(
      moved.map((a, k) => (k === 2 ? { ...a, weight: 1 } : a)),
      rot,
    );
    expect(Math.abs(got.r - half.r)).toBeLessThan(1e-9);
    expect(Math.abs(got.r - full.r)).toBeGreaterThan(1e-3);
  });

  it('(c) near side only: the far outline landmark does not move the fit (yaw 20 and -20)', () => {
    for (const [yaw, far, nearId] of [
      [20, 'L18', 'L17'],
      [-20, 'L17', 'L18'],
    ] as const) {
      const input = syntheticInput(face(yaw));
      const shift = (id: string) => ({
        ...input,
        landmarks: {
          ...input.landmarks,
          [id]: { x: input.landmarks[id as 'L1']!.x + 15, y: input.landmarks[id as 'L1']!.y + 9 },
        },
      });
      const a = fitModel(input, 'fitted')!.model.frame;
      const b = fitModel(shift(far), 'fitted')!.model.frame;
      const c = fitModel(shift(nearId), 'fitted')!.model.frame;
      expect(Object.is(a.r, b.r)).toBe(true);
      expect(Object.is(a.c.x, b.c.x)).toBe(true);
      expect(Object.is(a.c.y, b.c.y)).toBe(true);
      expect(c.r).not.toBe(a.r);
    }
  });

  it('(d) the far weight switches at WIDTH_FAR_MAX', () => {
    const farWeight = (yaw: number) => anchorsOf(yaw)[4].weight;
    expect(farWeight(15)).toBe(1);
    expect(farWeight(15 + 1e-10)).toBe(1);
    expect(farWeight(15 + 1e-6)).toBe(0);
    expect(farWeight(-15 - 1e-10)).toBe(1);
    expect(farWeight(-15 - 1e-6)).toBe(0);
  });

  it('(e) the near side is right at yaw 0 and within EPS of 0', () => {
    expect(nearSide(0)).toBe('right');
    expect(nearSide(1e-10)).toBe('right');
    expect(nearSide(-1e-10)).toBe('right');
    expect(nearSide(1e-6)).toBe('right');
    expect(nearSide(-1e-6)).toBe('left');
    // anchor mapping: right near uses L17, left near uses L18
    const right = ballAnchors(syntheticInput(face(20)));
    expect(right[3].landmark).toEqual(syntheticInput(face(20)).landmarks.L17);
    const left = ballAnchors(syntheticInput(face(-20)));
    expect(left[3].landmark).toEqual(syntheticInput(face(-20)).landmarks.L18);
  });

  it('(f) degenerate solves return null / FIT_FAILED', () => {
    const rot = rotationMatrix({ yaw: 0, pitch: 0, roll: 0 });
    const same = ballAnchors(syntheticInput(face(0))).map((a) => ({
      ...a,
      landmark: { x: 5, y: 5 },
    }));
    expect(solveBall(same, rot)).toBeNull();
    expect(solveBall([], rot)).toBeNull();
    // vertical anchors only, flipped: r <= 0
    const vertical = ballAnchors(syntheticInput(face(0))).map((a, k) => ({
      ...a,
      weight: k < 3 ? a.weight : 0,
      landmark: { x: a.landmark.x, y: 1440 - a.landmark.y },
    }));
    expect(solveBall(vertical, rot)).toBeNull();

    const input = syntheticInput(defaultFace({ yaw: 0, pitch: 0, roll: 0 }));
    const cy = 720;
    const flipped = Object.fromEntries(
      Object.entries(input.landmarks).map(([k, p]) => [k, { x: p!.x, y: 2 * cy - p!.y }]),
    );
    const upsideDown = { ...input, landmarks: flipped };
    // the solve itself can stay positive here; check 9 (axis 180 degrees) rejects it
    expect(fitModel(upsideDown, 'fitted')!.quality.axisDeg).toBeGreaterThan(170);
    expect(fitConstruction(upsideDown)).toEqual({ ok: false, reason: 'FIT_FAILED' });
  });
});
