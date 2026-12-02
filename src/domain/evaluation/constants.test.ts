import { EPS } from '../math/eps';
import { EVALUATION_CONSTANTS, EVALUATION_VERSION } from './constants';
import { computeScore, credit, displayScore, isPassed, scoreSummary } from './score';
import { placeOnPage } from './placement';

// AC-EV-42 / R-EV-47. Append-only: when a constant or a formula changes, bump EVALUATION_VERSION
// and ADD an entry. Editing an existing entry to make a change pass is wrong; the test cannot
// tell, so review must check that entries of older versions are untouched.
// Each new evaluation formula adds its fixed-input outputs as a new optional group of the
// current version's entry, only in the item that introduces the formula. Merged entries are
// never edited afterwards (append-only; editing one is a blocking review finding).
type Snapshot = {
  constants: Record<string, number>;
  outputs: {
    credit?: Record<string, number>;
    scores?: Record<string, [score: number, shown: number, passed: boolean]>;
    placement?: [x: number, y: number];
  };
};

const SNAPSHOTS: Record<number, Snapshot> = {
  1: {
    constants: {
      BORDER_FRAC: 0.02,
      BG_WINDOW_FRAC: 0.05,
      INK_T_HIGH_PM: 100,
      INK_T_LOW_PM: 50,
      SPECK_FRAC: 0.006,
      SPUR_FRAC: 0.005,
      WIDE_REL: 3,
      WIDE_FLOOR_FRAC: 0.02,
      PAPER_MIN: 60,
      CLIP_LEVEL: 250,
      CLIP_MAX: 0.2,
      INK_MIN_FRAC: 0.1,
      WIDE_MAX_FRAC: 0.05,
      R_SEARCH_MIN_FRAC: 0.03,
      R_MIN_FRAC: 0.08,
      BALL_MIN_IN: 0.5,
      FIT_ITER: 10,
      OFF_PAGE_MAX: 0.25,
      INK_MAX_FACTOR: 5,
      NEW_MIN_FRAC: 0.15,
      PREBLUR: 5,
      NOISE_K: 3,
      FOUND_MIN: 0.3,
      SHIFT_AGREE: 0.7,
      OK_COVER: 0.9,
      EXTRA_NOTE_PR: 0.8,
      AHEAD_MIN_COVER: 0.5,
      ROT_FREE: 5,
      ROT_STEP: 0.5,
      REG_TRIM: 0.8,
      REG_ROT_MAX: 5,
      REG_SCALE_MIN: 0.95,
      REG_SCALE_MAX: 1.05,
      REG_SHIFT_MAX: 0.1,
      REG_ITER: 10,
      SEED_MARGIN: 0.2,
      REG_TOL: 0.05,
      REG_MIN_MATCH: 0.6,
      REF_GRID: 0.01,
      NEW_SEP_R: 0.05,
      NEW_SEP_PX: 6,
      SAMPLE_STEP: 0.02,
      MIN_LINE_LEN: 0.2,
      SKIP_MAX: 0.5,
      TAU_IN: 0.06,
      TAU_OUT: 0.15,
      SEARCH: 0.4,
      HEAD_MARGIN: 0.5,
      EXTRA_PENALTY: 0.5,
      PASS_MARK: 70,
      SHADE_CELL: 0.1,
      SHADE_LEN: 0.5,
      SHADE_AREA_K: 0.5,
      EXPLAIN_MAX: 2,
      EXPLAIN_MIN_LOSS: 0.05,
      EPS: 1e-9,
    },
    outputs: {
      credit: { '0': 1, '0.06': 1, '0.087': 0.7000000000000001, '0.105': 0.5, '0.15': 0, '0.3': 0 },
      // key: recall,precision
      scores: {
        '0.832,0.95': [81, 80, true],
        '0.6666666666666666,0.9': [63, 60, false],
        '0.75,0.84': [69, 65, false],
        '0.7,1': [70, 70, true],
        '1,0.4': [70, 70, true],
        '1,0.39': [70, 70, true],
        '1,0.38': [69, 65, false],
      },
      placement: [878.5212330981434, 509.2563172846339],
    },
  },
};

describe('evaluation constants', () => {
  const snap = SNAPSHOTS[EVALUATION_VERSION];

  it('has a positive integer version with a snapshot entry', () => {
    expect(Number.isInteger(EVALUATION_VERSION) && EVALUATION_VERSION > 0).toBe(true);
    expect(snap).toBeDefined();
  });

  it('matches the snapshot of this version (a changed value needs a version bump)', () => {
    expect(EVALUATION_CONSTANTS).toStrictEqual(snap?.constants);
    expect(Object.keys(EVALUATION_CONSTANTS)).toHaveLength(56);
  });

  it('reproduces the recorded formula outputs', () => {
    const out = snap?.outputs;
    for (const [d, v] of Object.entries(out?.credit ?? {})) {
      expect(credit(Number(d))).toBeCloseTo(v, 12);
    }
    for (const [key, [score, shown, passed]] of Object.entries(out?.scores ?? {})) {
      const [rc, pr] = key.split(',').map(Number) as [number, number];
      expect(computeScore(rc, pr)).toBe(score);
      expect(displayScore(score)).toBe(shown);
      expect(isPassed(score)).toBe(passed);
    }
    const p = placeOnPage(
      { C: { x: 800, y: 600 }, R: 120, phi: 7, delta: -3 },
      { x: 0.6, y: -0.8 },
    );
    expect(p.x).toBeCloseTo(out?.placement?.[0] ?? NaN, 12);
    expect(p.y).toBeCloseTo(out?.placement?.[1] ?? NaN, 12);
  });

  it('is frozen and shares EPS', () => {
    expect(Object.isFrozen(EVALUATION_CONSTANTS)).toBe(true);
    expect(EVALUATION_CONSTANTS.EPS).toBe(EPS);
  });

  it('has sane distances and a pass mark that is a multiple of 5 (R-EV-33)', () => {
    const c = EVALUATION_CONSTANTS;
    expect(c.TAU_IN).toBeLessThan(c.TAU_OUT);
    expect(c.TAU_OUT).toBeLessThan(c.SEARCH);
    expect(Number.isInteger(c.PASS_MARK) && c.PASS_MARK % 5 === 0).toBe(true);
    expect(scoreSummary(1, 1).passMark).toBe(c.PASS_MARK);
  });
});
