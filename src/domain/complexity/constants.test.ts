import { EPS, PITCH_MAX, ROLL_MAX, YAW_MAX } from '../construction';
import { modelOf } from '../../../test/support/complexity/model';
import { COMPLEXITY_CONSTANTS, COMPLEXITY_VERSION } from './constants';
import { rateComplexity } from './rate';

// AC-CX-17 / R-CX-14. Append-only: when a constant (including a construction limit or EPS) or
// a formula changes, bump COMPLEXITY_VERSION and ADD an entry. Editing an existing entry to
// make a change pass is wrong; the test cannot tell, so review must check that entries of
// older versions are untouched (a blocking finding otherwise).
interface Expected {
  score: number;
  tier: string;
  basePoints: number;
  reasons: string[];
  values: number[];
  contributions: number[];
}
interface Snapshot {
  constants: Record<string, number>;
  /** key: "yaw,pitch,roll" */
  outputs: Record<string, Expected>;
}

const K = 'complexity.reason.';
const SNAPSHOTS: Record<number, Snapshot> = {
  1: {
    constants: {
      W_TURN: 0.5,
      W_TILT: 0.3,
      W_ROLL: 0.1,
      W_COMBINED: 0.1,
      TIER_EASY_MAX: 33,
      TIER_MEDIUM_MAX: 66,
      BASE_MIN: 10,
      BASE_MAX: 30,
      REASON_MIN_CONTRIBUTION: 3,
      YAW_MAX: 45,
      PITCH_MAX: 20,
      ROLL_MAX: 20,
      EPS: 1e-9,
    },
    outputs: {
      '0,0,0': {
        score: 0,
        tier: 'easy',
        basePoints: 10,
        reasons: [`${K}none`],
        values: [0, 0, 0, 0],
        contributions: [0, 0, 0, 0],
      },
      '45,0,0': {
        score: 50,
        tier: 'medium',
        basePoints: 20,
        reasons: [`${K}turn`],
        values: [1, 0, 0, 0],
        contributions: [50, 0, 0, 0],
      },
      '0,-20,0': {
        score: 30,
        tier: 'easy',
        basePoints: 16,
        reasons: [`${K}tilt`],
        values: [0, 1, 0, 0],
        contributions: [0, 30, 0, 0],
      },
      '0,0,20': {
        score: 10,
        tier: 'easy',
        basePoints: 12,
        reasons: [`${K}roll`],
        values: [0, 0, 1, 0],
        contributions: [0, 0, 10, 0],
      },
      '30,10,5': {
        score: 54,
        tier: 'medium',
        basePoints: 21,
        reasons: [`${K}combined`],
        values: [0.6667, 0.5, 0.25, 0.3333],
        contributions: [33.33, 15, 2.5, 3.33],
      },
      '45,8,0': {
        score: 66,
        tier: 'medium',
        basePoints: 23,
        reasons: [`${K}combined`],
        values: [1, 0.4, 0, 0.4],
        contributions: [50, 12, 0, 4],
      },
      '45,8.5,0': {
        score: 67,
        tier: 'hard',
        basePoints: 23,
        reasons: [`${K}combined`],
        values: [1, 0.425, 0, 0.425],
        contributions: [50, 12.75, 0, 4.25],
      },
      '-45,20,0': {
        score: 90,
        tier: 'hard',
        basePoints: 28,
        reasons: [`${K}combined`],
        values: [1, 1, 0, 1],
        contributions: [50, 30, 0, 10],
      },
      '45,20,20': {
        score: 100,
        tier: 'hard',
        basePoints: 30,
        reasons: [`${K}combined`],
        values: [1, 1, 1, 1],
        contributions: [50, 30, 10, 10],
      },
    },
  },
};

describe('complexity constants', () => {
  const snap = SNAPSHOTS[COMPLEXITY_VERSION];

  it('has a positive integer version with a snapshot entry', () => {
    expect(Number.isInteger(COMPLEXITY_VERSION) && COMPLEXITY_VERSION > 0).toBe(true);
    expect(snap).toBeDefined();
  });

  it('matches the snapshot of this version (a changed value needs a version bump)', () => {
    expect(COMPLEXITY_CONSTANTS).toStrictEqual(snap?.constants);
    expect(Object.keys(COMPLEXITY_CONSTANTS)).toHaveLength(13);
  });

  it('reproduces the recorded outputs', () => {
    for (const [key, e] of Object.entries(snap?.outputs ?? {})) {
      const [yaw, pitch, roll] = key.split(',').map(Number) as [number, number, number];
      const r = rateComplexity(modelOf({ yaw, pitch, roll }));
      expect(r.score).toBe(e.score);
      expect(r.tier).toBe(e.tier);
      expect(r.basePoints).toBe(e.basePoints);
      expect(r.reasons).toEqual(e.reasons);
      expect(r.factors.map((f) => f.value)).toEqual(e.values);
      expect(r.factors.map((f) => f.contribution)).toEqual(e.contributions);
    }
  });

  it('bites: a changed snapshot value is not equal', () => {
    const changed = { ...snap?.constants, W_TURN: 0.55 };
    expect(COMPLEXITY_CONSTANTS).not.toStrictEqual(changed);
  });

  it('is frozen and imports the construction limits', () => {
    expect(Object.isFrozen(COMPLEXITY_CONSTANTS)).toBe(true);
    expect(COMPLEXITY_CONSTANTS.YAW_MAX).toBe(YAW_MAX);
    expect(COMPLEXITY_CONSTANTS.PITCH_MAX).toBe(PITCH_MAX);
    expect(COMPLEXITY_CONSTANTS.ROLL_MAX).toBe(ROLL_MAX);
    expect(COMPLEXITY_CONSTANTS.EPS).toBe(EPS);
  });

  it('AC-CX-12: weights are not negative and sum to 1', () => {
    const c = COMPLEXITY_CONSTANTS;
    const ws = [c.W_TURN, c.W_TILT, c.W_ROLL, c.W_COMBINED];
    for (const w of ws) expect(w).toBeGreaterThanOrEqual(0);
    expect(Math.abs(ws.reduce((a, b) => a + b, 0) - 1)).toBeLessThanOrEqual(1e-12);
  });
});
