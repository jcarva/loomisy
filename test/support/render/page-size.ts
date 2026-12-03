import { roundHalfUp } from '../../../src/domain/math/round';

/**
 * R-CP-20: the long side is 1600 px, the short side round-half-up(1600 * short / long).
 * A test mirror until capture's pageSizeFor exists (LM-021); then this re-exports it.
 */
export function pageSize(
  shortMm: number,
  longMm: number,
  orientation: 'portrait' | 'landscape',
): { width: number; height: number } {
  const short = roundHalfUp((1600 * shortMm) / longMm);
  return orientation === 'portrait'
    ? { width: short, height: 1600 }
    : { width: 1600, height: short };
}
