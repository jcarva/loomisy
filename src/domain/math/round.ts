import { EPS } from './eps';

/** Rounds to the nearest integer, halves up, with a tolerance of `EPS` (R-EV-29, R-CX-9). */
export function roundHalfUp(x: number): number {
  return Math.floor(x + 0.5 + EPS);
}
