export type ComplexityTier = 'easy' | 'medium' | 'hard';

export type FactorId = 'turn' | 'tilt' | 'roll' | 'combined';

/** The factors in their fixed output order (R-CX-12). */
export const FACTOR_IDS: readonly FactorId[] = Object.freeze([
  'turn',
  'tilt',
  'roll',
  'combined',
] as const);

export interface ComplexityFactor {
  readonly id: FactorId;
  /** Factor in [0, 1], rounded to 1e-4. */
  readonly value: number;
  /** Score points (100 * weight * factor), rounded to 1e-2. */
  readonly contribution: number;
  readonly labelKey: string;
}

export interface ComplexityRating {
  readonly version: number;
  /** Integer 0 to 100. */
  readonly score: number;
  readonly tier: ComplexityTier;
  readonly tierKey: string;
  /** Integer, BASE_MIN to BASE_MAX. */
  readonly basePoints: number;
  /** One or two translation keys. */
  readonly reasons: readonly string[];
  readonly factors: readonly ComplexityFactor[];
}
