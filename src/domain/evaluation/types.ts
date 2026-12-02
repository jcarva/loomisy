import type { Vec2 } from '../math/vec2';

/** Page placement of the sketch frame (R-EV-54): centre and radius in page px, angles in degrees. */
export type Placement = {
  readonly C: Vec2;
  readonly R: number;
  readonly phi: number;
  readonly delta: number;
};

export type RejectReason =
  | 'LOW_CONTRAST'
  | 'NO_DRAWING'
  | 'UNCLEAR_LINES'
  | 'BALL_NOT_FOUND'
  | 'DRAWING_TOO_SMALL'
  | 'PREVIOUS_LINES_NOT_FOUND'
  | 'OFF_PAGE'
  | 'LINES_HIDDEN'
  | 'NOTHING_NEW'
  | 'TOO_MANY_MARKS';

export type RejectedResult = {
  readonly status: 'rejected';
  readonly reason: RejectReason;
  readonly messageKey: string;
  readonly messageParams?: Readonly<Record<string, string | number>>;
  readonly action?: 'restartDrawing';
  readonly version: number;
};

// Moves to the construction module in LM-014; evaluation then re-exports it.
export type LineRole = 'construction' | 'guide';
export type Finding = 'missing' | 'shifted' | 'incomplete' | 'ok';
export type Direction = 'higher' | 'lower' | 'left' | 'right' | 'bigger' | 'smaller';

export type LineResult = {
  readonly id: string;
  readonly nameKey: string;
  readonly role: LineRole;
  readonly weight: number;
  readonly coverage: number;
  readonly found: boolean;
  readonly finding: Finding;
  readonly direction?: Direction;
};

export type ExplanationItem = {
  readonly key: string;
  readonly params: Readonly<Record<string, string | number | readonly string[]>>;
};

/** Minimal for now; LM-025 and LM-026 add the rest (R-EV-18). */
export type EvaluationReference = {
  readonly schemaVersion: number;
  readonly version: number;
};

export type ScoredResult = {
  readonly status: 'scored';
  readonly version: number;
  readonly score: number;
  readonly displayScore: number;
  readonly passed: boolean;
  readonly passMark: number;
  readonly recall: number;
  readonly precision: number;
  readonly lines: readonly LineResult[];
  readonly notChecked: readonly string[];
  readonly drewAhead: readonly string[];
  readonly explanation: readonly ExplanationItem[];
  readonly warnings: readonly 'ROOM'[];
  readonly placement: Placement;
  readonly reference: EvaluationReference;
};

export type EvaluationResult = RejectedResult | ScoredResult;
