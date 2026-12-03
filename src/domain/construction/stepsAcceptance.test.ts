/** Acceptance criteria AC-13 to AC-16 and AC-18 (step part). */
import * as fc from 'fast-check';
import {
  arbFrame,
  arbProportions,
  arbValidPose,
  CLAMPED_PROPORTIONS,
} from '../../../test/support/construction/arbitraries';
import { accepted, presentLineIds } from '../../../test/support/construction/output';
import { defaultFace, syntheticInput } from '../../../test/support/construction/synthetic';
import { construct } from './construct';
import { planSteps } from './steps';
import { STAGES } from './stages';
import type { ConstructionStep, HeadPose } from './types';

const SEED = 20261203;
const ALL_N = [3, 4, 5, 6, 7, 8, 9, 10];
const MODES = ['fitted', 'ideal'] as const;
const FRONT: HeadPose = { yaw: 0, pitch: 0, roll: 0 };
const TURNED: HeadPose = { yaw: 30, pitch: -15, roll: 10 };
const IDS = STAGES.map((s) => s.id);

// Independent copy of the R-STEP-1 table.
const TABLE: Record<number, number[][]> = {
  3: [
    [1, 2, 3, 4],
    [5, 6, 7, 8],
    [9, 10],
  ],
  4: [
    [1, 2, 3, 4],
    [5, 6],
    [7, 8],
    [9, 10],
  ],
  5: [
    [1, 2],
    [3, 4],
    [5, 6],
    [7, 8],
    [9, 10],
  ],
  6: [[1, 2], [3, 4], [5, 6], [7, 8], [9], [10]],
  7: [[1, 2], [3, 4], [5, 6], [7], [8], [9], [10]],
  8: [[1], [2], [3, 4], [5, 6], [7], [8], [9], [10]],
  9: [[1], [2], [3], [4], [5, 6], [7], [8], [9], [10]],
  10: [[1], [2], [3], [4], [5], [6], [7], [8], [9], [10]],
};

const run = (pose: HeadPose) =>
  accepted(construct(syntheticInput(defaultFace(pose)), { proportionMode: 'ideal' }));

const numbers = (steps: ConstructionStep[]) =>
  steps.map((s) => s.stageIds.map((id) => IDS.indexOf(id) + 1));

function checkCumulative(steps: ConstructionStep[]) {
  let prev: string[] = [];
  const seen = new Set<string>();
  for (const s of steps) {
    expect(s.targetLineIds).toEqual([...prev, ...s.newLineIds]);
    expect(new Set(s.targetLineIds)).toEqual(new Set([...prev, ...s.newLineIds]));
    for (const id of s.newLineIds) {
      expect(seen.has(id)).toBe(false);
      seen.add(id);
    }
    prev = [...s.targetLineIds];
  }
}

describe('AC-13: the table', () => {
  const res = run(FRONT);
  it.each(ALL_N)('N = %i covers S1-S10 once, in order, contiguous, as in R-STEP-1', (n) => {
    const steps = planSteps(res.stages, n);
    expect(steps).toHaveLength(n);
    expect(steps.flatMap((s) => s.stageIds)).toEqual(IDS);
    for (const g of numbers(steps)) {
      g.forEach((v, i) => i > 0 && expect(v).toBe(g[i - 1] + 1));
    }
    expect(numbers(steps)).toEqual(TABLE[n]);
  });
  it.each([3, 4, 5, 6, 7, 8, 9])('N = %i to N + 1 refines with exactly one split', (n) => {
    const coarse = numbers(planSteps(res.stages, n));
    const fine = numbers(planSteps(res.stages, n + 1));
    for (const g of fine) {
      expect(coarse.filter((c) => g.every((v) => c.includes(v)))).toHaveLength(1);
    }
    const split = coarse.filter(
      (c) => fine.filter((g) => g.every((v) => c.includes(v))).length > 1,
    );
    expect(split).toHaveLength(1);
    expect(fine.filter((g) => g.every((v) => split[0].includes(v)))).toHaveLength(2);
  });
});

describe('AC-14: N = 6', () => {
  it('groups the stages as [ball, sidePlane] ... [noseMouth]', () => {
    expect(planSteps(run(FRONT).stages, 6).map((s) => s.stageIds)).toEqual([
      ['ball', 'sidePlane'],
      ['centreLine', 'browLine'],
      ['thirds', 'chin'],
      ['jaw', 'ears'],
      ['eyes'],
      ['noseMouth'],
    ]);
  });
});

describe('AC-15: cumulative targets, disjoint new lines', () => {
  it.each([FRONT, TURNED])('holds for every N at %j', (pose) => {
    const res = run(pose);
    for (const n of ALL_N) checkCumulative(planSteps(res.stages, n));
  });
});

describe('AC-16: determinism and the same union for every N', () => {
  const check = (pose: HeadPose) => {
    const input = syntheticInput(defaultFace(pose));
    const res = accepted(construct(input));
    const again = accepted(construct(input));
    for (const n of ALL_N) {
      const a = planSteps(res.stages, n);
      const b = planSteps(again.stages, n);
      expect(a).toStrictEqual(b);
      expect(JSON.stringify(a)).toBe(JSON.stringify(b));
      expect(a.flatMap((s) => s.newLineIds)).toEqual(presentLineIds(res));
    }
  };
  it('front view', () => check(FRONT));
  it('turned pose', () => check(TURNED));
  it('property over valid poses', () => {
    fc.assert(
      fc.property(arbValidPose(), (pose) => check(pose)),
      { numRuns: 100, seed: SEED },
    );
  });
});

describe('AC-18 (step part): property', () => {
  it('every step has a present new line, for every N', () => {
    fc.assert(
      fc.property(
        arbValidPose(),
        arbFrame(),
        fc.oneof(arbProportions(), fc.constant(CLAMPED_PROPORTIONS)),
        fc.constantFrom(...MODES),
        (pose, { c, r }, proportions, mode) => {
          const res = construct(syntheticInput({ ...defaultFace(pose), c, r, proportions }), {
            proportionMode: mode,
          });
          fc.pre(res.ok);
          const ok = accepted(res);
          const present = new Set(presentLineIds(ok));
          for (const n of ALL_N) {
            const steps = planSteps(ok.stages, n);
            for (const s of steps) {
              expect(s.newLineIds.length).toBeGreaterThanOrEqual(1);
              for (const id of s.newLineIds) expect(present.has(id)).toBe(true);
            }
            checkCumulative(steps);
          }
        },
      ),
      { numRuns: 300, seed: SEED },
    );
  });
});
