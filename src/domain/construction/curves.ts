/** Curve definitions of Appendix B: model-space curves and image-space marks. */
import {
  browPoint,
  chinCorner,
  chinPoint,
  EYE_LOWER_SAGITTA,
  EYE_UPPER_SAGITTA,
  jawAngle,
  NOSE_HALF,
  PHI_EAR_DEG,
  SIDE_OVAL_RADIUS,
  SIDE_PLANE_D,
  sideSign,
  type Side,
} from './model';
import { degToRad, type Vec3 } from './rotation';
import { EYE_INTERVALS, type ModelCurve } from './sampling';
import type { LineDef } from './stages';
import type { ConstructionInput, Frame, LoomisModel, Point, XY } from './types';

const sin = (deg: number) => Math.sin(degToRad(deg));
const cos = (deg: number) => Math.cos(degToRad(deg));
const asinDeg = (v: number) => (Math.asin(v) * 180) / Math.PI;

const segment = (...points: Vec3[]): ModelCurve => ({ kind: 'segment', points });

/** A latitude of the unit sphere at height t, stopping at the side planes |x| = d. */
function latitude(t: number): ModelCurve {
  const rho = Math.sqrt(1 - t * t);
  const thetaMax = asinDeg(Math.min(1, SIDE_PLANE_D / rho));
  return {
    kind: 'arc',
    from: -thetaMax,
    to: thetaMax,
    point: (deg) => [rho * sin(deg), t, rho * cos(deg)],
    closed: false,
    clipped: true,
  };
}

function ear(side: Side, tN: number): ModelCurve {
  const s = sideSign(side);
  const phi = degToRad(PHI_EAR_DEG);
  return {
    kind: 'arc',
    from: 0,
    to: 360,
    point: (deg) => {
      const b = 1 / 6 + cos(deg) / 6;
      const y = -tN / 2 + (tN / 2) * sin(deg);
      return [s * (SIDE_PLANE_D + b * Math.sin(phi)), y, -b * Math.cos(phi)];
    },
    closed: true,
    clipped: false,
  };
}

/** The model-space curve of a line from S2 to S8; null for the image-space lines. */
export function modelCurve(def: LineDef, model: LoomisModel): ModelCurve | null {
  const { tN, tC, wC, tH, jaw } = model;
  const side = def.side;
  const s = side === null ? 0 : sideSign(side);
  switch (def.id) {
    case 'side.oval.l':
    case 'side.oval.r':
      return {
        kind: 'arc',
        from: 0,
        to: 360,
        point: (deg) => [
          s * SIDE_PLANE_D,
          SIDE_OVAL_RADIUS * sin(deg),
          SIDE_OVAL_RADIUS * cos(deg),
        ],
        closed: true,
        clipped: false,
      };
    case 'side.earLine.l':
    case 'side.earLine.r':
      return segment(
        [s * SIDE_PLANE_D, SIDE_OVAL_RADIUS, 0],
        [s * SIDE_PLANE_D, -SIDE_OVAL_RADIUS, 0],
      );
    case 'centre.ball':
      return {
        kind: 'arc',
        from: 90,
        to: 0,
        point: (deg) => [0, sin(deg), cos(deg)],
        closed: false,
        clipped: true,
      };
    case 'centre.face':
      return segment(browPoint(), chinPoint(tN, tC));
    case 'browLine.ball':
      return latitude(0);
    case 'browLine.side.l':
    case 'browLine.side.r':
      return segment(
        [s * SIDE_PLANE_D, 0, SIDE_OVAL_RADIUS],
        [s * SIDE_PLANE_D, 0, -SIDE_OVAL_RADIUS],
      );
    case 'hairline.ball':
      return latitude(tH);
    case 'noseLine.ball':
      return latitude(-tN);
    case 'noseLine.face':
      return segment([-NOSE_HALF, -tN, 1], [NOSE_HALF, -tN, 1]);
    case 'chin.line':
      return segment(chinCorner('right', tN, tC, wC), chinCorner('left', tN, tC, wC));
    case 'jaw.l':
    case 'jaw.r':
      return segment(jawAngle(side as Side, jaw), chinCorner(side as Side, tN, tC, wC));
    case 'ear.l':
    case 'ear.r':
      return ear(side as Side, tN);
    default:
      return null;
  }
}

/** `ball.outline`: an image-space circle, 0 degrees at image right, clockwise on screen. */
export function ballOutlineCurve(frame: Frame): {
  from: number;
  to: number;
  point: (deg: number) => XY;
} {
  return {
    from: 0,
    to: 360,
    point: (deg) => [frame.c.x + frame.r * cos(deg), frame.c.y + frame.r * sin(deg)],
  };
}

const xy = (p: Point): XY => [p.x, p.y];

/**
 * One circular arc through two corners with a sagitta `h`, bulging toward the unit vector
 * `bulge` (perpendicular to the chord). Returns `intervals + 1` points from `a` to `b`, the
 * ends exact.
 */
export function arcThrough(a: XY, b: XY, bulge: XY, h: number, intervals: number): XY[] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const chord = Math.hypot(dx, dy);
  const tx = dx / chord;
  const ty = dy / chord;
  const r = ((chord * chord) / 4 + h * h) / (2 * h);
  const alpha = 2 * Math.atan((2 * h) / chord);
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  const cx = mx - bulge[0] * (r - h);
  const cy = my - bulge[1] * (r - h);
  const out: XY[] = [];
  for (let k = 0; k <= intervals; k++) {
    const phi = -alpha + (2 * alpha * k) / intervals;
    out.push([
      cx + r * (Math.sin(phi) * tx + Math.cos(phi) * bulge[0]),
      cy + r * (Math.sin(phi) * ty + Math.cos(phi) * bulge[1]),
    ]);
  }
  out[0] = a;
  out[intervals] = b;
  return out;
}

/**
 * The eye outline (R-ST-2): the upper arc outer to inner, then the lower arc inner to outer.
 * The head's up direction in the image is (sin roll, -cos roll); it only picks the bulge side.
 * Returns an empty list when the corners coincide.
 */
export function eyeOutline(outer: Point, inner: Point, roll: number): XY[] {
  const a = xy(outer);
  const b = xy(inner);
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const chord = Math.hypot(dx, dy);
  if (!(chord > 0)) return [];
  const perp: XY = [-dy / chord, dx / chord];
  const up: XY = [sin(roll), -cos(roll)];
  const sign = perp[0] * up[0] + perp[1] * up[1] > 0 ? 1 : -1;
  const upper: XY = [sign * perp[0], sign * perp[1]];
  const lower: XY = [-upper[0], -upper[1]];
  const upperArc = arcThrough(a, b, upper, EYE_UPPER_SAGITTA * chord, EYE_INTERVALS);
  const lowerArc = arcThrough(a, b, lower, EYE_LOWER_SAGITTA * chord, EYE_INTERVALS);
  // lower arc from inner to outer without repeating the inner corner
  const back = lowerArc.slice(0, EYE_INTERVALS).reverse();
  return [...upperArc, ...back];
}

/** Landmark points of S9 and S10; null for the other lines. Requires a checked input. */
export function landmarkPolyline(
  def: LineDef,
  input: ConstructionInput,
  roll: number,
): XY[] | null {
  const lm = input.landmarks as Readonly<Record<string, Point>>;
  switch (def.id) {
    case 'eye.r':
      return eyeOutline(lm.L4, lm.L6, roll);
    case 'eye.l':
      return eyeOutline(lm.L5, lm.L7, roll);
    case 'nose.base':
      return [xy(lm.L8), xy(lm.L2), xy(lm.L9)];
    case 'mouth.line':
      return [xy(lm.L10), xy(lm.L12), xy(lm.L11)];
    default:
      return null;
  }
}
