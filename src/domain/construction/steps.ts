/** The step plan (R-STEP-1...R-STEP-4): a pure regrouping of the ten stages into N steps. */
import { STAGES } from './stages';
import type { ConstructionStage, ConstructionStep } from './types';

export const STEP_COUNT_MIN = 3;
export const STEP_COUNT_MAX = 10;

type Groups = readonly (readonly number[])[];

/** R-STEP-1: groups of 1-based stage numbers, keyed by N. */
const row = (...nums: number[]): readonly number[] => Object.freeze(nums);

export const STEP_TABLE: Readonly<Record<number, Groups>> = Object.freeze({
  3: Object.freeze([row(1, 2, 3, 4), row(5, 6, 7, 8), row(9, 10)]),
  4: Object.freeze([row(1, 2, 3, 4), row(5, 6), row(7, 8), row(9, 10)]),
  5: Object.freeze([row(1, 2), row(3, 4), row(5, 6), row(7, 8), row(9, 10)]),
  6: Object.freeze([row(1, 2), row(3, 4), row(5, 6), row(7, 8), row(9), row(10)]),
  7: Object.freeze([row(1, 2), row(3, 4), row(5, 6), row(7), row(8), row(9), row(10)]),
  8: Object.freeze([row(1), row(2), row(3, 4), row(5, 6), row(7), row(8), row(9), row(10)]),
  9: Object.freeze([row(1), row(2), row(3), row(4), row(5, 6), row(7), row(8), row(9), row(10)]),
  10: Object.freeze([
    row(1),
    row(2),
    row(3),
    row(4),
    row(5),
    row(6),
    row(7),
    row(8),
    row(9),
    row(10),
  ]),
});

export function planSteps(stages: readonly ConstructionStage[], n: number): ConstructionStep[] {
  if (!Number.isInteger(n) || n < STEP_COUNT_MIN || n > STEP_COUNT_MAX) {
    throw new RangeError('planSteps: N must be an integer from 3 to 10');
  }
  if (stages.length !== STAGES.length || stages.some((s, i) => s.id !== STAGES[i].id)) {
    throw new RangeError('planSteps: stages must be the ten construction stages in order');
  }
  const steps: ConstructionStep[] = [];
  STEP_TABLE[n].forEach((group, g) => {
    const own = group.map((num) => stages[num - 1]);
    const newLineIds = own.flatMap((s) => s.lines.map((l) => l.id));
    steps.push({
      index: g + 1,
      stageIds: own.map((s) => s.id),
      titleKeys: own.map((s) => s.titleKey),
      instructionKeys: own.map((s) => s.instructionKey),
      newLineIds,
      targetLineIds: [...(steps[g - 1]?.targetLineIds ?? []), ...newLineIds],
    });
  });
  return steps;
}
