/** Ball fit, pass 1 (R-MOD-4): weighted least squares for c and r, closed form. */
import { EPS, isAbove, isBelow, WIDTH_FAR_MAX } from './limits';
import {
  browPoint,
  chinPoint,
  nosePoint,
  sideFrontAtBrow,
  T_C,
  T_N,
  WEIGHT_CHIN,
  WEIGHT_GLABELLA,
  WEIGHT_NOSE,
  WEIGHT_OUTLINE,
  type Side,
} from './model';
import { type Mat3, type Vec3, rotate } from './rotation';
import type { ConstructionInput, Point } from './types';

export type Anchor = { readonly landmark: Point; readonly model: Vec3; readonly weight: number };

/** The side turned toward the camera. At yaw 0 (within EPS) the subject's right is used. */
export function nearSide(yaw: number): Side {
  return isBelow(yaw, 0) ? 'left' : 'right';
}

export function otherSide(side: Side): Side {
  return side === 'right' ? 'left' : 'right';
}

/** Outline landmark ID of a side at brow height. */
const OUTLINE = { right: 'L17', left: 'L18' } as const;

/**
 * Anchors in a fixed order: L1, L2, L3, near outline, far outline. N and K use the given
 * thirds (canonical in pass 1, fitted for the residual). Requires a checked input.
 */
export function ballAnchors(
  input: ConstructionInput,
  tN: number = T_N,
  tC: number = T_C,
): readonly Anchor[] {
  const lm = input.landmarks as Readonly<Record<string, Point>>;
  const yaw = (input.pose as { yaw: number }).yaw;
  const near = nearSide(yaw);
  const far = otherSide(near);
  return [
    { landmark: lm.L1, model: browPoint(), weight: WEIGHT_GLABELLA },
    { landmark: lm.L2, model: nosePoint(tN), weight: WEIGHT_NOSE },
    { landmark: lm.L3, model: chinPoint(tN, tC), weight: WEIGHT_CHIN },
    { landmark: lm[OUTLINE[near]], model: sideFrontAtBrow(near), weight: WEIGHT_OUTLINE },
    {
      landmark: lm[OUTLINE[far]],
      model: sideFrontAtBrow(far),
      weight: isAbove(Math.abs(yaw), WIDTH_FAR_MAX) ? 0 : WEIGHT_OUTLINE,
    },
  ];
}

/**
 * Exact weighted least squares for (c.x, c.y, r) by centring on the weighted means.
 * Returns null for a degenerate solve (r not finite or <= EPS).
 */
export function solveBall(anchors: readonly Anchor[], rot: Mat3): { c: Point; r: number } | null {
  let sw = 0;
  let qx = 0;
  let qy = 0;
  let lx = 0;
  let ly = 0;
  const rows: { w: number; qx: number; qy: number; lx: number; ly: number }[] = [];
  for (const a of anchors) {
    if (a.weight === 0) continue; // skipped, not multiplied by 0
    const w3 = rotate(rot, a.model);
    const row = { w: a.weight, qx: w3[0], qy: -w3[1], lx: a.landmark.x, ly: a.landmark.y };
    rows.push(row);
    sw += row.w;
    qx += row.w * row.qx;
    qy += row.w * row.qy;
    lx += row.w * row.lx;
    ly += row.w * row.ly;
  }
  if (sw <= 0) return null;
  qx /= sw;
  qy /= sw;
  lx /= sw;
  ly /= sw;
  let num = 0;
  let den = 0;
  for (const row of rows) {
    const dqx = row.qx - qx;
    const dqy = row.qy - qy;
    num += row.w * ((row.lx - lx) * dqx + (row.ly - ly) * dqy);
    den += row.w * (dqx * dqx + dqy * dqy);
  }
  if (!(den > EPS)) return null;
  const r = num / den;
  if (!Number.isFinite(r) || !(r > EPS)) return null;
  return { c: { x: lx - r * qx, y: ly - r * qy }, r };
}
