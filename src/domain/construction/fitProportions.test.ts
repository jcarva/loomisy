import * as fc from 'fast-check';
import {
  arbFrame,
  arbProportions,
  arbValidPose,
} from '../../../test/support/construction/arbitraries';
import {
  defaultFace,
  syntheticInput,
  type SyntheticFace,
} from '../../../test/support/construction/synthetic';
import { fitProportions } from './fitProportions';
import { fitConstruction } from './fit';
import { JAW_Z, SIDE_PLANE_D, T_C, T_N } from './model';
import { projectPoint } from './projection';
import { rotationMatrix } from './rotation';
import type { ConstructionInput, HeadPose, Point } from './types';

const SEED = 20261202;
const RUNS = 300;
const POSE0: HeadPose = { yaw: 0, pitch: 0, roll: 0 };

/** Runs pass 2 with the true frame of the synthetic face. */
function pass2(
  face: SyntheticFace,
  mode: 'fitted' | 'ideal' = 'fitted',
  input?: ConstructionInput,
) {
  const inp = input ?? syntheticInput(face);
  const frame = { c: face.c, r: face.r, roll: face.pose.roll };
  return fitProportions(inp, frame, rotationMatrix(face.pose), mode)!;
}
const withLm = (i: ConstructionInput, id: string, p: Point): ConstructionInput => ({
  ...i,
  landmarks: { ...i.landmarks, [id]: p },
});

describe('R-MOD-5 step 1-2: thirds (fitted)', () => {
  it('round-trips t_n and t_c inside their clamp ranges (property)', () => {
    fc.assert(
      fc.property(arbValidPose(), arbFrame(), arbProportions(), (pose, { c, r }, proportions) => {
        const out = pass2({ ...defaultFace(pose), c, r, proportions });
        expect(Math.abs(out.tN - proportions.tN)).toBeLessThan(1e-9);
        expect(Math.abs(out.tC - proportions.tC)).toBeLessThan(1e-9);
        expect(Math.abs(out.wC - proportions.wC)).toBeLessThan(1e-9);
        expect(out.tH).toBe(2 / 3);
      }),
      { seed: SEED, numRuns: RUNS },
    );
  });

  it('fits t_c with the clamped t_n fixed (order case)', () => {
    const out = pass2({
      ...defaultFace({ yaw: 10, pitch: 5, roll: 2 }),
      proportions: { tN: 0.95, tC: 0.6 },
    });
    expect(out.tN).toBe(0.85);
    // K sits 0.95 + 0.6 below B, so t_c absorbs 0.7 before its own clamp
    expect(out.tC).toBeCloseTo(0.7, 9);
  });

  it('clamps t_n, t_c, w_c at both ends', () => {
    const f = defaultFace(POSE0);
    expect(pass2({ ...f, proportions: { tN: 0.3 } }).tN).toBe(0.5);
    expect(pass2({ ...f, proportions: { tN: 1.0 } }).tN).toBe(0.85);
    expect(pass2({ ...f, proportions: { tC: 0.2 } }).tC).toBe(0.5);
    expect(pass2({ ...f, proportions: { tC: 1.4 } }).tC).toBe(0.85);
    expect(pass2({ ...f, proportions: { wC: 0.1 } }).wC).toBe(0.3);
    expect(pass2({ ...f, proportions: { wC: 1.2 } }).wC).toBe(0.8);
  });

  it('the 1-D solutions are minima on jittered input', () => {
    const face = defaultFace({ yaw: 12, pitch: -8, roll: 4 });
    const input = syntheticInput(face);
    const jittered = withLm(
      withLm(input, 'L2', { x: input.landmarks.L2!.x + 4, y: input.landmarks.L2!.y - 7 }),
      'L3',
      {
        x: input.landmarks.L3!.x - 5,
        y: input.landmarks.L3!.y + 6,
      },
    );
    const frame = { c: face.c, r: face.r, roll: 4 };
    const rot = rotationMatrix(face.pose);
    const out = pass2(face, 'fitted', jittered);
    const dist = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
    const costN = (t: number) => dist(projectPoint(frame, rot, [0, -t, 1]), jittered.landmarks.L2!);
    const costC = (t: number) =>
      dist(projectPoint(frame, rot, [0, -(out.tN + t), 1]), jittered.landmarks.L3!);
    for (const d of [1e-4, -1e-4]) {
      expect(costN(out.tN + d)).toBeGreaterThanOrEqual(costN(out.tN));
      expect(costC(out.tC + d)).toBeGreaterThanOrEqual(costC(out.tC));
    }
  });
});

describe('R-MOD-5 step 3: w_c', () => {
  const asym = (yaw: number) => {
    const face = defaultFace({ yaw, pitch: 3, roll: 2 });
    const frame = { c: face.c, r: face.r, roll: 2 };
    const rot = rotationMatrix(face.pose);
    const y = -(T_N + T_C);
    let i = syntheticInput(face);
    i = withLm(i, 'L15', projectPoint(frame, rot, [-0.2, y, 1]));
    i = withLm(i, 'L16', projectPoint(frame, rot, [0.35, y, 1]));
    return pass2(face, 'fitted', i).wC;
  };

  it('uses the sum of both sides up to |yaw| 15 (with EPS) and 2*|x_near| beyond', () => {
    expect(asym(0)).toBeCloseTo(0.55, 9);
    expect(asym(15)).toBeCloseTo(0.55, 9);
    expect(asym(15 + 1e-10)).toBeCloseTo(0.55, 9);
    expect(asym(-15 - 1e-10)).toBeCloseTo(0.55, 9);
    expect(asym(15 + 1e-6)).toBeCloseTo(0.4, 5); // near = right (x = -0.2)
    expect(asym(-15 - 1e-6)).toBeCloseTo(0.7, 5); // near = left (x = 0.35)
  });
});

describe('R-MOD-5 step 4: jaw', () => {
  const yawForS = (s: number) => (Math.asin(s) * 180) / Math.PI;
  const zOf = (yaw: number, z: number, y = -1) =>
    pass2({ ...defaultFace({ yaw, pitch: 0, roll: 0 }), proportions: { jaw: { y, z } } }).jaw.z;

  it('keeps the canonical z_J up to s = 0.2 (with EPS)', () => {
    expect(zOf(yawForS(0.2), 0)).toBeCloseTo(JAW_Z, 12);
    expect(zOf(yawForS(0.2) + 1e-10, 0)).toBeCloseTo(JAW_Z, 12);
    expect(zOf(5, 0)).toBeCloseTo(JAW_Z, 12);
  });

  it('blends toward the back-projected z between s = 0.2 and 0.5', () => {
    const yaw = yawForS(0.35);
    expect(zOf(yaw, -0.3)).toBeCloseTo(JAW_Z + 0.5 * (-0.3 - JAW_Z), 9);
    expect(zOf(yawForS(0.2) + 1e-6 * 1000, 0)).toBeGreaterThan(JAW_Z); // just past the switch
  });

  it('recovers z_bp from s = 0.5 (yaw 30) on', () => {
    expect(zOf(30, -0.3)).toBeCloseTo(-0.3, 9);
    expect(zOf(-30 - 1e-3, -0.1)).toBeCloseTo(-0.1, 9);
    expect(zOf(45, -0.25)).toBeCloseTo(-0.25, 9);
  });

  it('clamps z_J to [-1/3, 0] and y_J to [y_K, -t_n]', () => {
    expect(zOf(40, -0.6)).toBeCloseTo(-1 / 3, 12);
    expect(zOf(40, 0.3)).toBeCloseTo(0, 12);
    const f = (y: number) =>
      pass2({ ...defaultFace(POSE0), proportions: { jaw: { y, z: JAW_Z } } }).jaw.y;
    expect(f(-0.1)).toBeCloseTo(-T_N, 12);
    expect(f(-2)).toBeCloseTo(-(T_N + T_C), 12);
    expect(f(-1)).toBeCloseTo(-1, 9);
  });

  it('uses the near side landmark: L13 for yaw > 0, L14 for yaw < 0 (far side is the mirror)', () => {
    for (const [yaw, nearId, farId] of [
      [40, 'L13', 'L14'],
      [-40, 'L14', 'L13'],
    ] as const) {
      const face = defaultFace({ yaw, pitch: 0, roll: 0 });
      const frame = { c: face.c, r: face.r, roll: 0 };
      const rot = rotationMatrix(face.pose);
      const sx = nearId === 'L13' ? -1 : 1;
      let i = syntheticInput(face);
      i = withLm(i, nearId, projectPoint(frame, rot, [sx * SIDE_PLANE_D, -1, -0.3]));
      i = withLm(i, farId, projectPoint(frame, rot, [-sx * SIDE_PLANE_D, -1, -0.05]));
      expect(pass2(face, 'fitted', i).jaw.z).toBeCloseTo(-0.3, 9);
    }
  });
});

describe('ideal mode', () => {
  it('keeps t_n = t_c = 2/3 for any landmarks, still fits w_c and J, t_h = 2/3', () => {
    const face = {
      ...defaultFace({ yaw: 35, pitch: 6, roll: 3 }),
      proportions: { tN: 0.5, tC: 0.85 },
    };
    const ideal = pass2(face, 'ideal');
    expect([ideal.tN, ideal.tC, ideal.tH]).toEqual([T_N, T_C, 2 / 3]);
    expect(ideal.wC).toBeCloseTo(0.5, 9);
  });

  it('gives the same w_c and J as fitted mode when the true thirds are canonical', () => {
    const face = defaultFace({ yaw: 35, pitch: 6, roll: 3 });
    const a = pass2(face, 'ideal');
    const b = pass2(face, 'fitted');
    for (const [x, y] of [
      [a.tN, b.tN],
      [a.tC, b.tC],
      [a.wC, b.wC],
      [a.jaw.y, b.jaw.y],
      [a.jaw.z, b.jaw.z],
    ]) {
      expect(Math.abs(x - y)).toBeLessThan(1e-9);
    }
  });

  it('fitConstruction defaults to fitted mode', () => {
    const r = fitConstruction(syntheticInput(defaultFace(POSE0)));
    expect(r.ok && r.model.proportionMode).toBe('fitted');
    const i = fitConstruction(syntheticInput(defaultFace(POSE0)), { proportionMode: 'ideal' });
    expect(i.ok && i.model.proportionMode).toBe('ideal');
  });
});
