import { accepted, presentLineIds } from '../../../test/support/construction/output';
import { defaultFace, syntheticInput } from '../../../test/support/construction/synthetic';
import { construct } from './construct';
import { planSteps, STEP_COUNT_MAX, STEP_COUNT_MIN, STEP_TABLE } from './steps';
import { STAGES } from './stages';
import type { ConstructionStage, HeadPose, LineId } from './types';

const stagesAt = (pose: Partial<HeadPose> = {}) =>
  accepted(
    construct(syntheticInput(defaultFace({ yaw: 0, pitch: 0, roll: 0, ...pose })), {
      proportionMode: 'ideal',
    }),
  );
const front = stagesAt();
const ALL_N = [3, 4, 5, 6, 7, 8, 9, 10];

function deepFreeze<T>(v: T): T {
  if (v && typeof v === 'object') {
    Object.values(v).forEach(deepFreeze);
    Object.freeze(v);
  }
  return v;
}

describe('planSteps guards (R-STEP-4, I-2)', () => {
  it.each([2, 11, 0, -1, 6.5, NaN, Infinity, -Infinity])('throws for N = %p', (n) => {
    expect(() => planSteps(front.stages, n)).toThrow(RangeError);
  });
  it.each([3, 10])('accepts N = %p', (n) => {
    expect(planSteps(front.stages, n)).toHaveLength(n);
  });
  it('exports the bounds', () => {
    expect([STEP_COUNT_MIN, STEP_COUNT_MAX]).toEqual([3, 10]);
  });
});

describe('planSteps stage guard (I-3)', () => {
  const s = front.stages;
  it.each([
    ['9 entries', s.slice(0, 9)],
    ['11 entries', [...s, s[0]]],
    ['two swapped', [s[1], s[0], ...s.slice(2)]],
    ['empty', []],
  ])('throws for %s', (_name, list) => {
    expect(() => planSteps(list, 6)).toThrow(RangeError);
  });
});

describe('STEP_TABLE (R-STEP-1)', () => {
  it('has exactly the keys 3 to 10 and is frozen', () => {
    expect(Object.keys(STEP_TABLE)).toEqual(ALL_N.map(String));
    expect(Object.isFrozen(STEP_TABLE)).toBe(true);
    for (const n of ALL_N) {
      expect(Object.isFrozen(STEP_TABLE[n])).toBe(true);
      for (const group of STEP_TABLE[n]) expect(Object.isFrozen(group)).toBe(true);
    }
  });
});

describe('planSteps keys (R-STEP-3, R-OUT-6)', () => {
  it('N = 10: one stage per step with its keys', () => {
    const steps = planSteps(front.stages, 10);
    steps.forEach((step, i) => {
      const id = STAGES[i].id;
      expect(step.stageIds).toEqual([id]);
      expect(step.titleKeys).toEqual([`construction.stage.${id}.title`]);
      expect(step.instructionKeys).toEqual([`construction.stage.${id}.instruction`]);
    });
  });
  it('N = 3: step 1 has four titles and instructions in S1-S4 order', () => {
    const [first] = planSteps(front.stages, 3);
    const ids = STAGES.slice(0, 4).map((s) => s.id);
    expect(first.titleKeys).toEqual(ids.map((id) => `construction.stage.${id}.title`));
    expect(first.instructionKeys).toEqual(ids.map((id) => `construction.stage.${id}.instruction`));
  });
  it.each(ALL_N)('N = %i: keys follow stageIds', (n) => {
    for (const step of planSteps(front.stages, n)) {
      expect(step.titleKeys).toEqual(step.stageIds.map((id) => `construction.stage.${id}.title`));
      expect(step.instructionKeys).toEqual(
        step.stageIds.map((id) => `construction.stage.${id}.instruction`),
      );
    }
  });
  it('has the exact property order and is plain JSON', () => {
    for (const n of ALL_N) {
      const steps = planSteps(front.stages, n);
      for (const step of steps) {
        expect(Object.keys(step)).toEqual([
          'index',
          'stageIds',
          'titleKeys',
          'instructionKeys',
          'newLineIds',
          'targetLineIds',
        ]);
      }
      expect(JSON.parse(JSON.stringify(steps))).toEqual(steps);
    }
  });
  it('index runs 1..N (I-1)', () => {
    for (const n of ALL_N) {
      expect(planSteps(front.stages, n).map((s) => s.index)).toEqual(
        Array.from({ length: n }, (_, i) => i + 1),
      );
    }
  });
});

describe('absent lines stay out (R-OUT-4)', () => {
  const inAnyStep = (stages: ConstructionStage[], id: LineId) =>
    ALL_N.some((n) => planSteps(stages, n).some((s) => s.newLineIds.includes(id)));

  it('yaw 30: the far side lines are in no step', () => {
    const res = stagesAt({ yaw: 30 });
    const present = presentLineIds(res);
    const far = ['side.oval.l', 'side.earLine.l', 'browLine.side.l', 'ear.l'] as LineId[];
    for (const id of far) expect(present).not.toContain(id);
    for (const id of far) expect(inAnyStep([...res.stages], id)).toBe(false);
  });
  it('yaw = pitch = roll = 0: the degenerate brow chords are in no step', () => {
    const present = presentLineIds(front);
    const chords = ['browLine.side.l', 'browLine.side.r'] as LineId[];
    for (const id of chords) expect(present).not.toContain(id);
    for (const id of chords) expect(inAnyStep([...front.stages], id)).toBe(false);
  });
});

describe('purity (R-DET-1)', () => {
  it('a deep-frozen input does not throw and gives the same output, with no aliasing', () => {
    const fresh = stagesAt();
    const frozen = deepFreeze(stagesAt()).stages;
    for (const n of ALL_N) {
      const steps = planSteps(frozen, n);
      expect(steps).toStrictEqual(planSteps(fresh.stages, n));
      const arrays = steps.flatMap((s) => [
        s.stageIds,
        s.titleKeys,
        s.instructionKeys,
        s.newLineIds,
        s.targetLineIds,
      ]);
      expect(new Set(arrays).size).toBe(arrays.length);
      const inputArrays = new Set<unknown>(frozen.flatMap((s) => [s.lines]));
      for (const a of arrays) expect(inputArrays.has(a)).toBe(false);
    }
  });
});

describe('empty stage (I-6)', () => {
  it('gives a step with no new lines and does not throw', () => {
    const stages = front.stages.map((s) => (s.id === 'eyes' ? { ...s, lines: [] } : s));
    const steps = planSteps(stages, 6);
    expect(steps[4].stageIds).toEqual(['eyes']);
    expect(steps[4].newLineIds).toEqual([]);
  });
});
