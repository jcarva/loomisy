/** Acceptance criteria AC-1, AC-4, AC-5, AC-11 and AC-12 of domain-construction.md. */
import * as fc from 'fast-check';
import {
  arbFrame,
  arbProportions,
  arbValidPose,
  POSE_LIMITS,
} from '../../../test/support/construction/arbitraries';
import {
  defaultFace,
  syntheticInput,
  type SyntheticFace,
} from '../../../test/support/construction/synthetic';
import { fitConstruction } from './fit';
import { hairlineOnCentre } from './model';
import { rotate, rotationMatrix } from './rotation';
import {
  type ConstructionInput,
  type HeadPose,
  LANDMARK_IDS,
  type LoomisModel,
  REJECTION_REASONS,
  type RejectionReason,
} from './types';
import { EPS } from './limits';

const SEED = 20261202;
const MODES = ['fitted', 'ideal'] as const;

const upValues = (m: LoomisModel) => {
  const rot = rotationMatrix({ yaw: m.yaw, pitch: m.pitch, roll: 0 });
  const up = (v: readonly [number, number, number]) => rotate(rot, v)[1];
  return {
    H: up(hairlineOnCentre(m.tH)),
    B: up([0, 0, 1]),
    N: up([0, -m.tN, 1]),
    K: up([0, -(m.tN + m.tC), 1]),
  };
};

describe('AC-1: round trip on synthetic canonical landmarks', () => {
  const check = (face: SyntheticFace, mode: 'fitted' | 'ideal') => {
    const res = fitConstruction(syntheticInput(face), { proportionMode: mode });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const { c, r } = res.model.frame;
    expect(Math.hypot(c.x - face.c.x, c.y - face.c.y)).toBeLessThanOrEqual(0.01 * face.r);
    expect(Math.abs(r - face.r)).toBeLessThanOrEqual(0.01 * face.r);
    expect(res.model.residual).toBeLessThan(0.01);
  };

  it('holds for any valid pose and frame, both modes (property, 500 runs)', () => {
    fc.assert(
      fc.property(arbValidPose(), arbFrame(), fc.constantFrom(...MODES), (pose, { c, r }, mode) =>
        check({ ...defaultFace(pose), c, r }, mode),
      ),
      { seed: SEED, numRuns: 500 },
    );
  });

  it('holds at the 27 corner poses', () => {
    for (const yaw of [-45, 0, 45])
      for (const pitch of [-20, 0, 20])
        for (const roll of [-20, 0, 20])
          for (const mode of MODES) check(defaultFace({ yaw, pitch, roll }), mode);
  });

  it('holds around the far-anchor switch at yaw +-15 and +-15.000001', () => {
    for (const yaw of [15, -15, 15.000001, -15.000001])
      for (const mode of MODES) check(defaultFace({ yaw, pitch: 7, roll: -4 }), mode);
  });
});

describe('AC-4: strict order along up', () => {
  const ordered = (m: LoomisModel) => {
    const v = upValues(m);
    expect(v.H - v.B).toBeGreaterThan(EPS);
    expect(v.B - v.N).toBeGreaterThan(EPS);
    expect(v.N - v.K).toBeGreaterThan(EPS);
  };

  it('holds for accepted inputs with jitter, any proportions, both modes (property)', () => {
    let accepted = 0;
    const jitter = fc.double({ min: -0.02, max: 0.02, noNaN: true, noDefaultInfinity: true });
    fc.assert(
      fc.property(
        arbValidPose(),
        arbFrame(),
        arbProportions(),
        fc.constantFrom(...MODES),
        fc.array(fc.tuple(jitter, jitter), { minLength: 18, maxLength: 18 }),
        (pose, { c, r }, proportions, mode, jit) => {
          const base = syntheticInput({ ...defaultFace(pose), c, r, proportions });
          const lm = Object.fromEntries(
            LANDMARK_IDS.map((id, k) => [
              id,
              {
                x: base.landmarks[id]!.x + jit[k][0] * r,
                y: base.landmarks[id]!.y + jit[k][1] * r,
              },
            ]),
          );
          const res = fitConstruction({ ...base, landmarks: lm }, { proportionMode: mode });
          fc.pre(res.ok);
          if (res.ok) {
            accepted += 1;
            ordered(res.model);
          }
        },
      ),
      { seed: SEED, numRuns: 500 },
    );
    expect(accepted).toBeGreaterThanOrEqual(400); // at least 80 % of the runs were accepted
  });

  it('holds at pitch +-20, yaw +-45 with t_n, t_c at both clamp ends', () => {
    for (const pitch of [-20, 20])
      for (const yaw of [-45, 45])
        for (const tN of [0.5, 0.85])
          for (const tC of [0.5, 0.85])
            for (const mode of MODES) {
              const res = fitConstruction(
                syntheticInput({
                  ...defaultFace({ yaw, pitch, roll: 0 }),
                  proportions: { tN, tC },
                }),
                { proportionMode: mode },
              );
              expect(res.ok).toBe(true);
              if (res.ok) ordered(res.model);
            }
  });
});

describe('AC-5: ideal thirds are even at small pitch', () => {
  const evenness = (pitch: number) => {
    // landmarks whose own thirds are far from equal
    const input = syntheticInput({
      ...defaultFace({ yaw: 0, pitch, roll: 0 }),
      proportions: { tN: 0.5, tC: 0.85 },
    });
    const res = fitConstruction(input, { proportionMode: 'ideal' });
    expect(res.ok).toBe(true);
    const v = upValues((res as { model: LoomisModel }).model);
    const gaps = [v.H - v.B, v.B - v.N, v.N - v.K];
    return Math.max(...gaps) / Math.min(...gaps) - 1;
  };

  it.each([-2, -1, 0, 1, 2])('pitch %d: max/min - 1 <= 3 %%', (pitch) => {
    expect(evenness(pitch)).toBeLessThanOrEqual(0.03);
  });

  it('is about 1.35 % at +-2 degrees (Appendix C)', () => {
    expect(evenness(2)).toBeGreaterThan(0.012);
    expect(evenness(2)).toBeLessThan(0.015);
    expect(evenness(-2)).toBeGreaterThan(0.012);
    expect(evenness(-2)).toBeLessThan(0.015);
  });

  it('holds over [-2, 2] (property)', () => {
    fc.assert(
      fc.property(fc.double({ min: -2, max: 2, noNaN: true }), (p) =>
        expect(evenness(p)).toBeLessThanOrEqual(0.03),
      ),
      { seed: SEED, numRuns: 200 },
    );
  });

  it('Appendix C: up values and gaps match the closed forms for pitch in [-20, 20] (property)', () => {
    fc.assert(
      fc.property(fc.double({ min: -20, max: 20, noNaN: true }), (pitch) => {
        const p = (pitch * Math.PI) / 180;
        const m = { yaw: 0, pitch, tH: 2 / 3, tN: 2 / 3, tC: 2 / 3 } as LoomisModel;
        const v = upValues(m);
        expect(Math.abs(v.B - Math.sin(p))).toBeLessThan(1e-12);
        expect(Math.abs(v.B - v.N - (2 / 3) * Math.cos(p))).toBeLessThan(1e-12);
        expect(Math.abs(v.N - v.K - (2 / 3) * Math.cos(p))).toBeLessThan(1e-12);
        expect(
          Math.abs(v.H - v.B - ((2 / 3) * Math.cos(p) - (1 - Math.sqrt(5) / 3) * Math.sin(p))),
        ).toBeLessThan(1e-12);
        expect(v.H - v.B).toBeGreaterThanOrEqual(0.539); // spec rounds 0.5394 to 0.54;
      }),
      { seed: SEED, numRuns: 200 },
    );
  });
});

describe('AC-11: rejection reasons in table order', () => {
  const POSE0: HeadPose = { yaw: 0, pitch: 0, roll: 0 };
  const valid = (): ConstructionInput => syntheticInput(defaultFace(POSE0));
  const pose = (i: ConstructionInput, over: Partial<HeadPose>): HeadPose => ({
    ...(i.pose ?? POSE0),
    ...over,
  });

  const mutators: {
    name: string;
    reason: RejectionReason;
    apply: (i: ConstructionInput) => ConstructionInput;
  }[] = [
    {
      name: '1 no face',
      reason: 'NO_FACE',
      apply: (i) => ({ ...i, faceCount: 0, faceSizes: [], pose: undefined }),
    },
    {
      name: '2 two faces of equal half size',
      reason: 'MULTIPLE_FACES',
      apply: (i) => ({ ...i, faceCount: 2, faceSizes: [i.faceSizes[0], i.faceSizes[0] / 2] }),
    },
    {
      name: '3a missing L12',
      reason: 'FACE_UNCLEAR',
      apply: (i) => {
        const lm: Record<string, unknown> = { ...i.landmarks };
        delete lm.L12;
        return { ...i, landmarks: lm as ConstructionInput['landmarks'] };
      },
    },
    {
      name: '4 L4.x = -1',
      reason: 'FACE_CUT_OFF',
      apply: (i) => ({ ...i, landmarks: { ...i.landmarks, L4: { x: -1, y: 500 } } }),
    },
    {
      name: '5 image too large for the face',
      reason: 'FACE_TOO_SMALL',
      apply: (i) => ({ ...i, image: { width: 3000, height: 3000 } }),
    },
    {
      name: '6 yaw 46',
      reason: 'TURNED_TOO_FAR',
      apply: (i) => ({ ...i, pose: pose(i, { yaw: 46 }) }),
    },
    {
      name: '7 pitch -21',
      reason: 'TILTED_TOO_FAR',
      apply: (i) => ({ ...i, pose: pose(i, { pitch: -21 }) }),
    },
    {
      name: '8 roll 21',
      reason: 'ROLLED_TOO_FAR',
      apply: (i) => ({ ...i, pose: pose(i, { roll: 21 }) }),
    },
    {
      name: '9 L1 moved 0.6 r sideways',
      reason: 'FIT_FAILED',
      apply: (i) => ({
        ...i,
        landmarks: { ...i.landmarks, L1: { x: i.landmarks.L1!.x + 180, y: i.landmarks.L1!.y } },
      }),
    },
  ];

  it('table order equals REJECTION_REASONS', () => {
    expect(mutators.map((m) => m.reason)).toEqual([...REJECTION_REASONS]);
  });

  it('the unmutated input is accepted', () => {
    expect(fitConstruction(valid()).ok).toBe(true);
  });

  it.each(mutators)('$name alone gives its reason', ({ reason, apply }) => {
    expect(fitConstruction(apply(valid()))).toEqual({ ok: false, reason });
  });

  it('the other missing-data variants give FACE_UNCLEAR', () => {
    const i = valid();
    const lowConf = { ...i, confidence: { value: 0.4, threshold: 0.5 } };
    const noPose = { ...i, pose: undefined };
    const nanLm = { ...i, landmarks: { ...i.landmarks, L5: { x: NaN, y: 3 } } };
    const nanYaw = { ...i, pose: { yaw: NaN, pitch: 0, roll: 0 } };
    for (const bad of [lowConf, noPose, nanLm, nanYaw]) {
      expect(fitConstruction(bad)).toEqual({ ok: false, reason: 'FACE_UNCLEAR' });
    }
  });

  it('every subset gives the reason of its lowest-numbered member', () => {
    let checked = 0;
    for (let mask = 1; mask < 1 << mutators.length; mask += 1) {
      const members = mutators.filter((_, k) => (mask >> k) & 1);
      if (
        members.some((m) => m.reason === 'NO_FACE') &&
        members.some((m) => m.reason === 'MULTIPLE_FACES')
      )
        continue;
      const input = members.reduce((acc, m) => m.apply(acc), valid());
      expect(fitConstruction(input)).toEqual({ ok: false, reason: members[0].reason });
      checked += 1;
    }
    expect(checked).toBe(384 - 1);
  });
});

describe('AC-12: pose limits are inclusive', () => {
  const run = (p: HeadPose) => fitConstruction(syntheticInput(defaultFace(p)));

  it('all 8 sign combinations at exactly the limits are accepted', () => {
    for (const sy of [-1, 1])
      for (const sp of [-1, 1])
        for (const sr of [-1, 1]) {
          const res = run({
            yaw: sy * POSE_LIMITS.yaw,
            pitch: sp * POSE_LIMITS.pitch,
            roll: sr * POSE_LIMITS.roll,
          });
          expect(res.ok).toBe(true);
        }
  });

  it('each angle alone at +- its limit is accepted', () => {
    for (const s of [-1, 1]) {
      expect(run({ yaw: s * 45, pitch: 0, roll: 0 }).ok).toBe(true);
      expect(run({ yaw: 0, pitch: s * 20, roll: 0 }).ok).toBe(true);
      expect(run({ yaw: 0, pitch: 0, roll: s * 20 }).ok).toBe(true);
    }
  });

  it('limit + 1e-10 is accepted (EPS) and limit + 1e-6 is rejected with the matching reason', () => {
    for (const s of [-1, 1]) {
      expect(run({ yaw: s * (45 + 1e-10), pitch: 0, roll: 0 }).ok).toBe(true);
      expect(run({ yaw: 0, pitch: s * (20 + 1e-10), roll: 0 }).ok).toBe(true);
      expect(run({ yaw: 0, pitch: 0, roll: s * (20 + 1e-10) }).ok).toBe(true);
      expect(run({ yaw: s * (45 + 1e-6), pitch: 0, roll: 0 })).toEqual({
        ok: false,
        reason: 'TURNED_TOO_FAR',
      });
      expect(run({ yaw: 0, pitch: s * (20 + 1e-6), roll: 0 })).toEqual({
        ok: false,
        reason: 'TILTED_TOO_FAR',
      });
      expect(run({ yaw: 0, pitch: 0, roll: s * (20 + 1e-6) })).toEqual({
        ok: false,
        reason: 'ROLLED_TOO_FAR',
      });
    }
  });
});
