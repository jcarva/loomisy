/** Sampling and clipping of curves (R-OUT-8, Appendix B). */
import { EPS } from './limits';
import { type Mat3, type Vec3 } from './rotation';
import { isFrontFacing } from './visibility';

export const ANGLE_STEP_DEG = 2;
export const CLIP_ITERATIONS = 30;
export const EYE_INTERVALS = 16;

/**
 * A model-space curve. `segment` is a straight piece (its end points). `arc` is a function of
 * the angle in degrees from `from` to `to`; `clipped` curves lie on the unit sphere and keep
 * only the parts that face the camera.
 */
export type ModelCurve =
  | { readonly kind: 'segment'; readonly points: readonly Vec3[] }
  | {
      readonly kind: 'arc';
      readonly from: number;
      readonly to: number;
      readonly point: (deg: number) => Vec3;
      readonly closed: boolean;
      readonly clipped: boolean;
    };

/**
 * Angles from a to b: a, every multiple of 2 degrees strictly between them (not within EPS
 * of an end), then b. The multiples are `k * 2` for integer k, never repeated sums.
 */
export function angleList(a: number, b: number): number[] {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const inner: number[] = [];
  for (let k = Math.floor(lo / ANGLE_STEP_DEG) - 1; k <= Math.ceil(hi / ANGLE_STEP_DEG) + 1; k++) {
    const angle = k * ANGLE_STEP_DEG;
    if (angle > lo + EPS && angle < hi - EPS) inner.push(angle);
  }
  if (a > b) inner.reverse();
  return [a, ...inner, b];
}

/** Probe for tests: counts bisection steps. Not used by the code path. */
export type BisectProbe = { iterations: number };

/** Bisection on the angle between a visible and a hidden sample: the final visible end. */
function crossing(
  point: (deg: number) => Vec3,
  rot: Mat3,
  visibleDeg: number,
  hiddenDeg: number,
  probe?: BisectProbe,
): Vec3 {
  let lo = visibleDeg;
  let hi = hiddenDeg;
  for (let i = 0; i < CLIP_ITERATIONS; i++) {
    const mid = (lo + hi) / 2;
    if (isFrontFacing(rot, point(mid))) lo = mid;
    else hi = mid;
    if (probe) probe.iterations += 1;
  }
  return point(lo);
}

/** The visible polylines of an arc, split at the exact crossings. */
function clipArc(
  angles: readonly number[],
  point: (deg: number) => Vec3,
  rot: Mat3,
  probe?: BisectProbe,
): Vec3[][] {
  const out: Vec3[][] = [];
  let run: Vec3[] | null = null;
  for (let i = 0; i < angles.length; i++) {
    const p = point(angles[i]);
    const visible = isFrontFacing(rot, p);
    if (visible) {
      if (!run) {
        run = [];
        if (i > 0) run.push(crossing(point, rot, angles[i], angles[i - 1], probe));
      }
      run.push(p);
    } else if (run) {
      run.push(crossing(point, rot, angles[i - 1], angles[i], probe));
      out.push(run);
      run = null;
    }
  }
  if (run) out.push(run);
  return out;
}

/** Points of a closed curve: the last point is the first point exactly (R-OUT-8). */
export function sampleClosed<T>(angles: readonly number[], point: (deg: number) => T): T[] {
  const points = angles.map((a) => point(a));
  points[points.length - 1] = points[0];
  return points;
}

/** Samples a model curve into polylines of model points (before projection and rounding). */
export function sampleModelCurve(curve: ModelCurve, rot: Mat3, probe?: BisectProbe): Vec3[][] {
  if (curve.kind === 'segment') return [[...curve.points]];
  const angles = angleList(curve.from, curve.to);
  if (curve.clipped) return clipArc(angles, curve.point, rot, probe);
  if (curve.closed) return [sampleClosed(angles, curve.point)];
  return [angles.map((a) => curve.point(a))];
}
