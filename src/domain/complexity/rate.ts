import { EPS, PITCH_MAX, ROLL_MAX, YAW_MAX } from '../construction';
import type { LoomisModel } from '../construction';
import { clamp } from '../math/clamp';
import { roundHalfUp, roundTo } from '../math/round';
import {
  BASE_MAX,
  BASE_MIN,
  COMPLEXITY_VERSION,
  REASON_MIN_CONTRIBUTION,
  TIER_EASY_MAX,
  TIER_MEDIUM_MAX,
  W_COMBINED,
  W_ROLL,
  W_TILT,
  W_TURN,
} from './constants';
import { FACTOR_IDS } from './types';
import type { ComplexityRating, ComplexityTier, FactorId } from './types';

type Candidate = Exclude<FactorId, 'combined'>;

const clamp01 = (x: number): number => clamp(x, 0, 1);

/** R-CX-3. Messages name the field, never the value (angles are face-derived data, C-07). */
function assertRateable(model: LoomisModel): void {
  const checks: readonly [string, number, number][] = [
    ['yaw', model.yaw, YAW_MAX],
    ['pitch', model.pitch, PITCH_MAX],
    ['roll', model.frame.roll, ROLL_MAX],
  ];
  for (const [name, value, limit] of checks) {
    if (!Number.isFinite(value)) {
      throw new RangeError(`${name} is not a finite number`);
    }
    if (Math.abs(value) > limit + EPS) {
      throw new RangeError(`${name} is outside the accepted range`);
    }
  }
}

/** Factors of R-CX-4, unrounded. */
function factorValues(model: LoomisModel): Record<FactorId, number> {
  const turn = clamp01(Math.abs(model.yaw) / YAW_MAX);
  const tilt = clamp01(Math.abs(model.pitch) / PITCH_MAX);
  const roll = clamp01(Math.abs(model.frame.roll) / ROLL_MAX);
  return { turn, tilt, roll, combined: turn * tilt };
}

function tierOf(score: number): ComplexityTier {
  if (score <= TIER_EASY_MAX) return 'easy';
  if (score <= TIER_MEDIUM_MAX) return 'medium';
  return 'hard';
}

function basePointsOf(score: number): number {
  return BASE_MIN + roundHalfUp(((BASE_MAX - BASE_MIN) * score) / 100);
}

const REASON_PREFIX = 'complexity.reason.';

/**
 * R-CX-17. Candidates (turn, tilt, roll) with a contribution of at least the minimum are
 * selected largest first; contributions within EPS are a tie and keep the fixed order. Two
 * selections are taken by scanning, not sorting, so the result is deterministic even when
 * ties chain.
 */
export function chooseReasons(contributions: Readonly<Record<Candidate, number>>): string[] {
  const order: Candidate[] = ['turn', 'tilt', 'roll'];
  const pool = order.filter((id) => contributions[id] >= REASON_MIN_CONTRIBUTION - EPS);
  const taken: Candidate[] = [];
  while (taken.length < 2 && pool.length > 0) {
    let best = pool[0] as Candidate;
    for (const id of pool.slice(1)) {
      if (contributions[id] > contributions[best] + EPS) best = id;
    }
    taken.push(best);
    pool.splice(pool.indexOf(best), 1);
  }
  if (taken.length === 0) return [`${REASON_PREFIX}none`];
  if (taken.length === 2 && taken.includes('turn') && taken.includes('tilt')) {
    return [`${REASON_PREFIX}combined`];
  }
  return taken.map((id) => `${REASON_PREFIX}${id}`);
}

/** Rule-based complexity rating from the estimated head angles of a construction model. */
export function rateComplexity(model: LoomisModel): ComplexityRating {
  assertRateable(model);
  const values = factorValues(model);
  const { turn, tilt, roll, combined } = values;

  const raw = W_TURN * turn + W_TILT * tilt + W_ROLL * roll + W_COMBINED * combined;
  const score = Math.min(100, Math.max(0, roundHalfUp(100 * raw)));
  const tier = tierOf(score);
  const contributions: Record<FactorId, number> = {
    turn: 100 * W_TURN * turn,
    tilt: 100 * W_TILT * tilt,
    roll: 100 * W_ROLL * roll,
    combined: 100 * W_COMBINED * combined,
  };

  const factors = FACTOR_IDS.map((id) => ({
    id,
    value: roundTo(values[id], 1e4),
    contribution: roundTo(contributions[id], 100),
    labelKey: `${REASON_PREFIX}${id}`,
  }));

  return {
    version: COMPLEXITY_VERSION,
    score,
    tier,
    tierKey: `complexity.tier.${tier}`,
    basePoints: basePointsOf(score),
    reasons: chooseReasons(contributions),
    factors,
  };
}
