import { EPS, PITCH_MAX, ROLL_MAX, YAW_MAX } from '../construction';

/**
 * Complexity rating constants (domain-complexity.md, sections 6, 7 and 10).
 *
 * Every value here, and the limits and EPS imported from the construction module, belongs to
 * the rating version (R-CX-14). Any change to one of them, or to a formula, bumps
 * COMPLEXITY_VERSION and adds an entry to the append-only snapshot table in constants.test.ts
 * (AC-CX-17). The weights are the spec's starting values; LM-041 tunes and freezes them.
 */
export const COMPLEXITY_VERSION = 1;

export const W_TURN = 0.5;
export const W_TILT = 0.3;
export const W_ROLL = 0.1;
export const W_COMBINED = 0.1;
/** Inclusive upper score bound of the `easy` tier (R-CX-10). */
export const TIER_EASY_MAX = 33;
/** Inclusive upper score bound of the `medium` tier (R-CX-10). */
export const TIER_MEDIUM_MAX = 66;
export const BASE_MIN = 10;
export const BASE_MAX = 30;
/** Smallest contribution, in score points, that can be a reason (R-CX-17). */
export const REASON_MIN_CONTRIBUTION = 3;

export const COMPLEXITY_CONSTANTS = Object.freeze({
  W_TURN,
  W_TILT,
  W_ROLL,
  W_COMBINED,
  TIER_EASY_MAX,
  TIER_MEDIUM_MAX,
  BASE_MIN,
  BASE_MAX,
  REASON_MIN_CONTRIBUTION,
  YAW_MAX,
  PITCH_MAX,
  ROLL_MAX,
  EPS,
});
