/** Canonical model parts and model-point builders (R-MOD-1). Model units are ball radii. */
import type { JawAngle } from './types';
import type { Vec3 } from './rotation';

export type Side = 'right' | 'left';

/** Model X points to the subject's left: right = -1, left = +1. */
export function sideSign(side: Side): -1 | 1 {
  return side === 'right' ? -1 : 1;
}

/** Side planes x = +-d. */
export const SIDE_PLANE_D = Math.sqrt(5) / 3;
export const SIDE_OVAL_RADIUS = 2 / 3;
export const T_H = 2 / 3;
export const T_N = 2 / 3;
export const T_C = 2 / 3;
export const W_C = 0.5;
export const JAW_Z = -1 / 6;
export const PHI_EAR_DEG = 30;
export const NOSE_HALF = 1 / 3;

/** Eye arc sagitta as a fraction of the corner distance (R-ST-2; tuned under OQ-9). */
export const EYE_UPPER_SAGITTA = 0.2;
export const EYE_LOWER_SAGITTA = 0.12;

/** Clamp ranges of R-MOD-5. */
export const T_RANGE = Object.freeze({ min: 0.5, max: 0.85 });
export const W_C_RANGE = Object.freeze({ min: 0.3, max: 0.8 });
export const JAW_Z_RANGE = Object.freeze({ min: -1 / 3, max: 0 });

/** |yaw| up to this value uses both chin sides for w_c (R-MOD-5 step 3). */
export const WC_BOTH_SIDES_MAX_YAW = 15;
/** |sin yaw| up to this value keeps the canonical z_J (R-MOD-5 step 4). */
export const JAW_SIN_MIN = 0.2;
export const JAW_SIN_SPAN = 0.3;

/** Anchor weights of R-MOD-4. */
export const WEIGHT_GLABELLA = 1;
export const WEIGHT_NOSE = 1;
export const WEIGHT_CHIN = 0.5;
export const WEIGHT_OUTLINE = 1;

/** B, the brow point. */
export function browPoint(): Vec3 {
  return [0, 0, 1];
}

/** N, on the face plane. */
export function nosePoint(tN: number): Vec3 {
  return [0, -tN, 1];
}

/** K, on the face plane. */
export function chinPoint(tN: number, tC: number): Vec3 {
  return [0, -(tN + tC), 1];
}

/** C+-, the chin corners. */
export function chinCorner(side: Side, tN: number, tC: number, wC: number): Vec3 {
  return [(sideSign(side) * wC) / 2, -(tN + tC), 1];
}

/** J+-, the jaw angles (jaw holds the near side; the far side is the mirror). */
export function jawAngle(side: Side, jaw: JawAngle): Vec3 {
  return [sideSign(side) * SIDE_PLANE_D, jaw.y, jaw.z];
}

/** Canonical jaw y = -(t_n + t_c / 2). */
export function canonicalJawY(tN: number, tC: number): number {
  return -(tN + tC / 2);
}

/** T, the front edge of the side oval at brow height: (+-d, 0, 2/3). */
export function sideFrontAtBrow(side: Side): Vec3 {
  return [sideSign(side) * SIDE_PLANE_D, 0, SIDE_OVAL_RADIUS];
}

/** The hairline latitude point on the centre line, (0, t_h, sqrt(1 - t_h^2)). */
export function hairlineOnCentre(tH: number = T_H): Vec3 {
  return [0, tH, Math.sqrt(1 - tH * tH)];
}
