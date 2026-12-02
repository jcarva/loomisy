/** Individual proportions, pass 2 (R-MOD-5). c and r stay fixed from pass 1. */
import { clamp } from '../math/clamp';
import { nearSide, otherSide } from './fitBall';
import { EPS, isAbove } from './limits';
import {
  browPoint,
  JAW_Z,
  JAW_SIN_MIN,
  JAW_SIN_SPAN,
  JAW_Z_RANGE,
  nosePoint,
  SIDE_PLANE_D,
  sideSign,
  T_C,
  T_H,
  T_N,
  T_RANGE,
  W_C_RANGE,
  WC_BOTH_SIDES_MAX_YAW,
} from './model';
import {
  backProjectToFacePlane,
  backProjectToSidePlane,
  imageStep,
  projectPoint,
} from './projection';
import type { Mat3 } from './rotation';
import { degToRad } from './rotation';
import type { ConstructionInput, Frame, JawAngle, Point, ProportionMode } from './types';

export type Proportions = {
  tH: number;
  tN: number;
  tC: number;
  wC: number;
  jaw: JawAngle;
};

/** Returns null when a back-projection is singular (not possible for a checked input). */
export function fitProportions(
  input: ConstructionInput,
  frame: Frame,
  rot: Mat3,
  mode: ProportionMode,
): Proportions | null {
  const lm = input.landmarks as Readonly<Record<string, Point>>;
  const yaw = (input.pose as { yaw: number }).yaw;
  const g = imageStep(frame, rot, [0, 1, 0]);
  const gg = g.x * g.x + g.y * g.y;
  if (!(gg > EPS)) return null;
  const alongUp = (a: Point, b: Point) => ((a.x - b.x) * g.x + (a.y - b.y) * g.y) / gg;

  // 1-2: thirds (fitted mode only)
  let tN = T_N;
  let tC = T_C;
  if (mode === 'fitted') {
    tN = clamp(alongUp(projectPoint(frame, rot, browPoint()), lm.L2), T_RANGE.min, T_RANGE.max);
    tC = clamp(alongUp(projectPoint(frame, rot, nosePoint(tN)), lm.L3), T_RANGE.min, T_RANGE.max);
  }

  // 3: chin width from the face plane
  const near = nearSide(yaw);
  const chinId = { right: 'L15', left: 'L16' } as const;
  const bpNear = backProjectToFacePlane(frame, rot, lm[chinId[near]]);
  const bpFar = backProjectToFacePlane(frame, rot, lm[chinId[otherSide(near)]]);
  if (!bpNear || !bpFar) return null;
  const wRaw = isAbove(Math.abs(yaw), WC_BOTH_SIDES_MAX_YAW)
    ? 2 * Math.abs(bpNear.x)
    : Math.abs(bpNear.x) + Math.abs(bpFar.x);
  const wC = clamp(wRaw, W_C_RANGE.min, W_C_RANGE.max);

  // 4: jaw, near side
  const s = Math.abs(Math.sin(degToRad(yaw)));
  let zJ = JAW_Z;
  const jawId = { right: 'L13', left: 'L14' } as const;
  const jawLm = lm[jawId[near]];
  if (isAbove(s, JAW_SIN_MIN)) {
    const bp = backProjectToSidePlane(frame, rot, jawLm, near);
    if (!bp) return null;
    zJ = JAW_Z + Math.min(1, (s - JAW_SIN_MIN) / JAW_SIN_SPAN) * (bp.z - JAW_Z);
  }
  zJ = clamp(zJ, JAW_Z_RANGE.min, JAW_Z_RANGE.max);
  const base = projectPoint(frame, rot, [sideSign(near) * SIDE_PLANE_D, 0, zJ]);
  const yK = -(tN + tC);
  const yJ = clamp(alongUp(jawLm, base), yK, -tN);

  // 5: hairline stays canonical
  return { tH: T_H, tN, tC, wC, jaw: { y: yJ, z: zJ } };
}
