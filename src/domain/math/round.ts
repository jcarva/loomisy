import { EPS } from './eps';

/** Rounds to the nearest integer, halves up, with a tolerance of `EPS` (R-EV-29, R-CX-9). */
export function roundHalfUp(x: number): number {
  return Math.floor(x + 0.5 + EPS);
}

/** `Math.round(v * scale) / scale` with -0 turned into 0 (construction R-OUT-9, R-CX-12). */
export function roundTo(v: number, scale: number): number {
  const rounded = Math.round(v * scale) / scale;
  return rounded === 0 ? 0 : rounded;
}
