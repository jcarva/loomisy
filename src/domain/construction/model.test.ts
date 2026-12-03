import {
  browPoint,
  canonicalJawY,
  chinCorner,
  chinPoint,
  EYE_LOWER_SAGITTA,
  EYE_UPPER_SAGITTA,
  hairlineOnCentre,
  JAW_Z,
  jawAngle,
  NOSE_HALF,
  nosePoint,
  PHI_EAR_DEG,
  SIDE_OVAL_RADIUS,
  SIDE_PLANE_D,
  sideFrontAtBrow,
  sideSign,
  T_C,
  T_H,
  T_N,
  W_C,
} from './model';

const norm = (v: readonly number[]) => Math.hypot(v[0], v[1], v[2]);

describe('canonical model (R-MOD-1)', () => {
  it('holds the spec constants', () => {
    expect(SIDE_PLANE_D).toBeCloseTo(Math.sqrt(5) / 3, 15);
    expect(SIDE_OVAL_RADIUS).toBe(2 / 3);
    expect([T_H, T_N, T_C]).toEqual([2 / 3, 2 / 3, 2 / 3]);
    expect(W_C).toBe(0.5);
    expect(JAW_Z).toBe(-1 / 6);
    expect(PHI_EAR_DEG).toBe(30);
    expect(NOSE_HALF).toBe(1 / 3);
    expect([EYE_UPPER_SAGITTA, EYE_LOWER_SAGITTA]).toEqual([0.2, 0.12]);
  });

  it('model X points to the subject left', () => {
    expect(sideSign('right')).toBe(-1);
    expect(sideSign('left')).toBe(1);
  });

  it('T and the hairline/nose latitude points on the side oval lie on the unit sphere', () => {
    expect(Math.abs(norm(sideFrontAtBrow('left')) - 1)).toBeLessThan(1e-12);
    expect(Math.abs(norm(sideFrontAtBrow('right')) - 1)).toBeLessThan(1e-12);
    for (const sy of [-1, 1]) {
      const v = [SIDE_PLANE_D, (sy * 2) / 3, 0];
      expect(Math.abs(norm(v) - 1)).toBeLessThan(1e-12);
    }
    expect(Math.abs(norm(hairlineOnCentre()) - 1)).toBeLessThan(1e-12);
  });

  it('builds the points of the table', () => {
    expect(browPoint()).toEqual([0, 0, 1]);
    expect(nosePoint(T_N)).toEqual([0, -T_N, 1]);
    expect(chinPoint(T_N, T_C)).toEqual([0, -(T_N + T_C), 1]);
    expect(chinCorner('left', T_N, T_C, W_C)).toEqual([0.25, -(T_N + T_C), 1]);
    expect(chinCorner('right', T_N, T_C, W_C)[0]).toBe(-0.25);
    expect(canonicalJawY(T_N, T_C)).toBeCloseTo(-(T_N + T_C / 2), 15);
    const j = jawAngle('right', { y: canonicalJawY(T_N, T_C), z: JAW_Z });
    expect(j[0]).toBeCloseTo(-SIDE_PLANE_D, 15);
    expect(j[1]).toBeCloseTo(-1, 15);
    expect(j[2]).toBe(JAW_Z);
  });
});
