/** Weak-perspective projection and back-projection (R-MOD-2, Appendix B). */
import { type Mat3, type Vec3, rotate } from './rotation';
import { type Side, SIDE_PLANE_D, sideSign } from './model';
import type { Frame, Point } from './types';

/** Image point of a model point: `(c.x + r*w.x, c.y - r*w.y)` with `w = Rot * v`. */
export function projectPoint(frame: Frame, rot: Mat3, v: Vec3): Point {
  const w = rotate(rot, v);
  return { x: frame.c.x + frame.r * w[0], y: frame.c.y - frame.r * w[1] };
}

/** Image vector of a model direction. */
export function imageStep(frame: Frame, rot: Mat3, dir: Vec3): Point {
  const w = rotate(rot, dir);
  return { x: frame.r * w[0], y: -frame.r * w[1] };
}

/**
 * Solves  [a b; c d] (u, v) = (e, f)  by Cramer's rule. Returns null if singular.
 */
function solve2(a: number, b: number, c: number, d: number, e: number, f: number) {
  const det = a * d - b * c;
  if (det === 0 || !Number.isFinite(det)) return null;
  return { u: (e * d - b * f) / det, v: (a * f - e * c) / det };
}

/** Model (x, y) of the image point `p` on the face plane z = 1. Null if singular. */
export function backProjectToFacePlane(
  frame: Frame,
  rot: Mat3,
  p: Point,
): { x: number; y: number } | null {
  // p.x - c.x = r*(R00 x + R01 y + R02); c.y - p.y = r*(R10 x + R11 y + R12)
  const e = (p.x - frame.c.x) / frame.r - rot[2];
  const f = (frame.c.y - p.y) / frame.r - rot[5];
  const s = solve2(rot[0], rot[1], rot[3], rot[4], e, f);
  return s && { x: s.u, y: s.v };
}

/** Model (y, z) of the image point `p` on the side plane x = +-d. Null if singular. */
export function backProjectToSidePlane(
  frame: Frame,
  rot: Mat3,
  p: Point,
  side: Side,
): { y: number; z: number } | null {
  const x = sideSign(side) * SIDE_PLANE_D;
  const e = (p.x - frame.c.x) / frame.r - rot[0] * x;
  const f = (frame.c.y - p.y) / frame.r - rot[3] * x;
  const s = solve2(rot[1], rot[2], rot[4], rot[5], e, f);
  return s && { y: s.u, z: s.v };
}
