import { clamp } from '../math/clamp';
import { EPS } from '../math/eps';
import { roundHalfUp } from '../math/round';
import { EVALUATION_CONSTANTS } from './constants';
import type { ScoredResult } from './types';

const { TAU_IN, TAU_OUT, EXTRA_PENALTY, PASS_MARK } = EVALUATION_CONSTANTS;

/** Credit of a point at distance `d` (in R) from the target line (R-EV-25). */
export function credit(d: number): number {
  if (Number.isNaN(d) || d < 0) {
    throw new RangeError('credit: d must be a number >= 0 or Infinity');
  }
  if (d <= TAU_IN + EPS) return 1;
  if (d >= TAU_OUT - EPS) return 0;
  return (TAU_OUT - d) / (TAU_OUT - TAU_IN);
}

function unit(name: string, v: number): number {
  if (!Number.isFinite(v) || v < -EPS || v > 1 + EPS) {
    throw new RangeError(`computeScore: ${name} must be finite and in 0..1`);
  }
  return clamp(v, 0, 1);
}

/** Integer score 0-100 from recall and precision (R-EV-29). */
export function computeScore(recall: number, precision: number): number {
  const rc = unit('recall', recall);
  const pr = unit('precision', precision);
  const S = 100 * rc * (1 - EXTRA_PENALTY * (1 - pr));
  return clamp(roundHalfUp(S), 0, 100);
}

function assertScore(fn: string, score: number): void {
  if (!Number.isInteger(score) || score < 0 || score > 100) {
    throw new RangeError(`${fn}: score must be an integer in 0..100`);
  }
}

/** A step passes when the integer score reaches the pass mark (R-EV-30). */
export function isPassed(score: number): boolean {
  assertScore('isPassed', score);
  return score >= PASS_MARK;
}

/** Score rounded down to a multiple of 5, for display (R-EV-31). */
export function displayScore(score: number): number {
  assertScore('displayScore', score);
  return 5 * Math.floor(score / 5);
}

/** The four score fields of the result (R-EV-54). */
export function scoreSummary(
  recall: number,
  precision: number,
): Pick<ScoredResult, 'score' | 'displayScore' | 'passed' | 'passMark'> {
  const score = computeScore(recall, precision);
  return { score, displayScore: displayScore(score), passed: isPassed(score), passMark: PASS_MARK };
}
