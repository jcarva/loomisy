import { EPS } from '../math/eps';

/**
 * Evaluation constants (domain-evaluation.md, section 17.2).
 *
 * Every value is provisional until the real-paper spike and calibration (LM-058, LM-071,
 * LM-063). Any change to a value or to a formula bumps EVALUATION_VERSION and adds an entry to
 * the snapshot table in constants.test.ts (R-EV-47, AC-EV-42).
 *
 * Units stay as in the table: "short" = short side of the page in px, "R" = drawn ball radius,
 * angles in degrees, `_PM` per mille.
 */
export const EVALUATION_VERSION = 1;

export const EVALUATION_CONSTANTS = Object.freeze({
  BORDER_FRAC: 0.02, // fraction of short side (R-EV-6)
  BG_WINDOW_FRAC: 0.05, // fraction of short side
  INK_T_HIGH_PM: 100, // per mille, darkness floor 0.10 (R-EV-8)
  INK_T_LOW_PM: 50, // per mille, darkness floor 0.05 (R-EV-8)
  SPECK_FRAC: 0.006, // fraction of short side
  SPUR_FRAC: 0.005, // fraction of short side
  WIDE_REL: 3, // times the median stroke width (R-EV-11)
  WIDE_FLOOR_FRAC: 0.02, // fraction of short side (R-EV-11)
  PAPER_MIN: 60, // grey level of 255
  CLIP_LEVEL: 250, // grey level of 255
  CLIP_MAX: 0.2, // fraction of the interior
  INK_MIN_FRAC: 0.1, // skeleton length, fraction of short side
  WIDE_MAX_FRAC: 0.05, // fraction of the interior
  R_SEARCH_MIN_FRAC: 0.03, // fraction of short side
  R_MIN_FRAC: 0.08, // fraction of short side
  BALL_MIN_IN: 0.5, // fraction
  FIT_ITER: 10, // iterations
  OFF_PAGE_MAX: 0.25, // fraction
  INK_MAX_FACTOR: 5, // factor
  NEW_MIN_FRAC: 0.15, // fraction
  PREBLUR: 5, // px
  NOISE_K: 3, // factor
  FOUND_MIN: 0.3, // fraction
  SHIFT_AGREE: 0.7, // fraction
  OK_COVER: 0.9, // coverage
  EXTRA_NOTE_PR: 0.8, // precision
  AHEAD_MIN_COVER: 0.5, // coverage
  ROT_FREE: 5, // degrees
  ROT_STEP: 0.5, // degrees
  REG_TRIM: 0.8, // fraction
  REG_ROT_MAX: 5, // degrees, per seed
  REG_SCALE_MIN: 0.95, // factor
  REG_SCALE_MAX: 1.05, // factor
  REG_SHIFT_MAX: 0.1, // fraction of width and height
  REG_ITER: 10, // iterations
  SEED_MARGIN: 0.2, // fraction
  REG_TOL: 0.05, // R
  REG_MIN_MATCH: 0.6, // fraction
  REF_GRID: 0.01, // R
  NEW_SEP_R: 0.05, // R
  NEW_SEP_PX: 6, // px
  SAMPLE_STEP: 0.02, // R
  MIN_LINE_LEN: 0.2, // R
  SKIP_MAX: 0.5, // fraction of samples
  TAU_IN: 0.06, // R, full credit up to here (R-EV-25)
  TAU_OUT: 0.15, // R, no credit from here (R-EV-25)
  SEARCH: 0.4, // R
  HEAD_MARGIN: 0.5, // R (R-EV-28)
  EXTRA_PENALTY: 0.5, // factor (R-EV-29)
  PASS_MARK: 70, // score points, a multiple of 5 (R-EV-33)
  SHADE_CELL: 0.1, // R
  SHADE_LEN: 0.5, // R
  SHADE_AREA_K: 0.5, // factor
  EXPLAIN_MAX: 2, // items
  EXPLAIN_MIN_LOSS: 0.05, // fraction
  EPS, // shared tolerance (R-EV-48)
} as const);
