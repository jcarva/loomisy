import { EPS } from '../math/eps';

/** The one shared tolerance (R-DET-3); re-exported so complexity can import it from here. */
export { EPS } from '../math/eps';

/** Limits of R-IN-5 (inclusive) and fit-quality limits of R-MOD-6, spec values unchanged. */
export const YAW_MAX = 45;
export const PITCH_MAX = 20;
export const ROLL_MAX = 20;
export const MIN_FACE_FRACTION = 0.2;
export const MIN_FACE_PX = 150;
/** Above this |yaw| the far outline landmark gets weight 0 in the ball fit (R-MOD-4). */
export const WIDTH_FAR_MAX = 15;
/** Visibility cut-offs of R-MOD-7 (degrees, inclusive): the far side lines, far ear, far jaw. */
export const SIDE_FAR_MAX = 5;
export const EAR_FAR_MAX = 15;
export const JAW_FAR_MAX = 25;
export const FIT_MAX_RESIDUAL = 0.15;
export const FIT_MAX_AXIS_DEG = 10;

/** "Greater than limit" with the tolerance (R-DET-3). */
export function isAbove(value: number, limit: number): boolean {
  return value > limit + EPS;
}

/** "Less than limit" with the tolerance (R-DET-3). */
export function isBelow(value: number, limit: number): boolean {
  return value < limit - EPS;
}
