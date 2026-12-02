import { defaultFace, syntheticInput } from '../../../test/support/construction/synthetic';
import { fitConstruction, fitModel } from './fit';
import { axisDeviationDeg, fitFails, fitResidual } from './fitQuality';
import type { ConstructionInput, LoomisModel, Point } from './types';

const T = 2 / 3;
const D = Math.sqrt(5) / 3;
const model = (over: Partial<LoomisModel> = {}): LoomisModel => ({
  frame: { c: { x: 100, y: 100 }, r: 10, roll: 0 },
  yaw: 0,
  pitch: 0,
  tH: T,
  tN: T,
  tC: T,
  wC: 0.5,
  jaw: { y: -1, z: -1 / 6 },
  residual: 0,
  proportionMode: 'fitted',
  ...over,
});
/** Landmarks that exactly match `model()` at yaw 0 (other IDs unused by the quality). */
const exact = (tN = T, tC = T): Record<string, Point> => ({
  L1: { x: 100, y: 100 },
  L2: { x: 100, y: 100 + 10 * tN },
  L3: { x: 100, y: 100 + 10 * (tN + tC) },
  L17: { x: 100 - 10 * D, y: 100 },
  L18: { x: 100 + 10 * D, y: 100 },
});
const inputOf = (lm: Record<string, Point>, yaw = 0): ConstructionInput =>
  ({
    image: { width: 200, height: 200 },
    faceCount: 1,
    faceSizes: [1],
    pose: { yaw, pitch: 0, roll: 0 },
    landmarks: lm,
  }) as ConstructionInput;

describe('R-MOD-6: residual', () => {
  it('matches a hand-computed 5-anchor case', () => {
    const lm = exact();
    lm.L1 = { x: 103, y: 104 }; // |e|^2 = 25, weight 1
    lm.L3 = { x: lm.L3.x, y: lm.L3.y + 2 }; // |e|^2 = 4, weight 0.5
    // sqrt((25 + 0.5 * 4) / 4.5) / 10 = sqrt(6) / 10
    expect(fitResidual(model(), inputOf(lm))).toBeCloseTo(Math.sqrt(6) / 10, 12);
  });

  it('is zero for exact anchors', () => {
    expect(fitResidual(model(), inputOf(exact()))).toBeCloseTo(0, 12);
  });

  it('excludes zero-weight anchors from both sums', () => {
    const lm = exact();
    const m = model({ yaw: 20 }); // |yaw| > 15: the far outline anchor (L18) has weight 0
    const base = fitResidual(m, inputOf(lm, 20));
    lm.L18 = { x: 5000, y: -5000 };
    expect(fitResidual(m, inputOf(lm, 20))).toBe(base);
  });

  it('uses the final t_n and t_c, not the canonical ones', () => {
    const lm = exact(0.8, 0.6);
    const finalRes = fitResidual(model({ tN: 0.8, tC: 0.6 }), inputOf(lm));
    const canonRes = fitResidual(model(), inputOf(lm));
    expect(finalRes).toBeCloseTo(0, 12);
    expect(canonRes).toBeGreaterThan(0.01);
  });
});

describe('R-MOD-6: axis and check 9', () => {
  it('axis deviation is the angle between L1 to L3 and the B to K chord', () => {
    const lm = exact();
    expect(axisDeviationDeg(model(), inputOf(lm))).toBeCloseTo(0, 9);
    lm.L3 = { x: lm.L3.x + 10 * (4 / 3), y: lm.L3.y }; // 45 degrees
    expect(axisDeviationDeg(model(), inputOf(lm))).toBeCloseTo(45, 9);
  });

  it('fitFails at 0.15 and 10 degrees: pass at the limit and +1e-10, fail at +1e-6', () => {
    expect(fitFails({ residual: 0.15, axisDeg: 10 })).toBe(false);
    expect(fitFails({ residual: 0.15 + 1e-10, axisDeg: 10 + 1e-10 })).toBe(false);
    expect(fitFails({ residual: 0.15 + 1e-6, axisDeg: 0 })).toBe(true);
    expect(fitFails({ residual: 0, axisDeg: 10 + 1e-6 })).toBe(true);
    expect(fitFails({ residual: NaN, axisDeg: 0 })).toBe(true);
  });

  it('a chin moved sideways fails on the axis while the residual stays within 0.15', () => {
    const input = syntheticInput(defaultFace({ yaw: 0, pitch: 0, roll: 0 }));
    const l3 = input.landmarks.L3!;
    const moved = {
      ...input,
      landmarks: { ...input.landmarks, L3: { x: l3.x + 0.3 * 300, y: l3.y } },
    };
    const fit = fitModel(moved, 'fitted')!;
    expect(fit.quality.axisDeg).toBeGreaterThan(10);
    expect(fit.quality.residual).toBeLessThanOrEqual(0.15);
    expect(fitFails(fit.quality)).toBe(true);
    expect(fitConstruction(moved)).toEqual({ ok: false, reason: 'FIT_FAILED' });
  });

  it('every accepted model carries a finite residual >= 0', () => {
    const r = fitConstruction(syntheticInput(defaultFace({ yaw: 20, pitch: -5, roll: 7 })));
    expect(r.ok && Number.isFinite(r.model.residual) && r.model.residual >= 0).toBe(true);
  });
});
