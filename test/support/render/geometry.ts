import { abs, acos, ceil, cos, hypot, max, min, sin, sqrt } from './math';
import type { Affine, Vec2 } from './types';

const DEG = Math.PI / 180;
const TWO_PI = 2 * Math.PI;

// ---- Affine maps -----------------------------------------------------------------------------

export const IDENTITY: Affine = [1, 0, 0, 1, 0, 0];

export function affineApply(m: Affine, p: Vec2): Vec2 {
  return { x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5] };
}

/** `affineCompose(a, b)` applies b first, then a. */
export function affineCompose(a: Affine, b: Affine): Affine {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}

export const translation = (x: number, y: number): Affine => [1, 0, 0, 1, x, y];
export const scaling = (sx: number, sy: number): Affine => [sx, 0, 0, sy, 0, 0];

/** Same convention as the domain's rot: x' = cos x - sin y, y' = sin x + cos y (y down). */
export function rotation(degrees: number): Affine {
  const c = cos(degrees * DEG);
  const s = sin(degrees * DEG);
  return [c, s, -s, c, 0, 0];
}

// ---- Polylines -------------------------------------------------------------------------------

function segmentCount(n: number, closed: boolean): number {
  return closed ? n : n - 1;
}

export function polylineLength(points: readonly Vec2[], closed: boolean): number {
  let total = 0;
  for (let i = 0; i < segmentCount(points.length, closed); i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    total += hypot(b.x - a.x, b.y - a.y);
  }
  return total;
}

export function distanceToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = a.x + t * dx - p.x;
  const ey = a.y + t * dy - p.y;
  return sqrt(ex * ex + ey * ey);
}

export function distanceToPolyline(p: Vec2, points: readonly Vec2[], closed: boolean): number {
  if (points.length === 1) return hypot(p.x - points[0].x, p.y - points[0].y);
  let best = Infinity;
  for (let i = 0; i < segmentCount(points.length, closed); i++) {
    const d = distanceToSegment(p, points[i], points[(i + 1) % points.length]);
    if (d < best) best = d;
  }
  return best;
}

function cross(o: Vec2, a: Vec2, b: Vec2): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

/** Distance between two segments (0 when they cross). */
export function distanceBetweenSegments(a: Vec2, b: Vec2, c: Vec2, d: Vec2): number {
  const d1 = cross(a, b, c);
  const d2 = cross(a, b, d);
  const d3 = cross(c, d, a);
  const d4 = cross(c, d, b);
  if (d1 * d2 < 0 && d3 * d4 < 0) return 0;
  return min(
    distanceToSegment(a, c, d),
    distanceToSegment(b, c, d),
    distanceToSegment(c, a, b),
    distanceToSegment(d, a, b),
  );
}

/** Distance between a segment and a polyline. */
export function segmentToPolylineDistance(
  a: Vec2,
  b: Vec2,
  points: readonly Vec2[],
  closed: boolean,
): number {
  if (points.length === 1) return distanceToSegment(points[0], a, b);
  let best = Infinity;
  for (let i = 0; i < segmentCount(points.length, closed); i++) {
    const d = distanceBetweenSegments(a, b, points[i], points[(i + 1) % points.length]);
    if (d < best) best = d;
  }
  return best;
}

// ---- Curves (chord error <= tolerance px) ------------------------------------------------------

/** Number of vertices so that the chord error of a circle of `radiusPx` stays <= `tolerancePx`. */
function vertexCount(radiusPx: number, tolerancePx: number): number {
  if (radiusPx <= tolerancePx) return 8;
  return max(16, ceil(Math.PI / acos(1 - tolerancePx / radiusPx)));
}

export type CurveOptions = { pxPerUnit?: number; tolerancePx?: number };

/** Closed ellipse (no repeated end vertex), rotation in degrees. */
export function ellipse(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rotationDeg = 0,
  options: CurveOptions = {},
): Vec2[] {
  const px = options.pxPerUnit ?? 1;
  const n = vertexCount(max(rx, ry) * px, options.tolerancePx ?? 0.05);
  const c = cos(rotationDeg * DEG);
  const s = sin(rotationDeg * DEG);
  const out: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const t = (TWO_PI * i) / n;
    const x = rx * cos(t);
    const y = ry * sin(t);
    out.push({ x: cx + c * x - s * y, y: cy + s * x + c * y });
  }
  return out;
}

export function circle(cx: number, cy: number, r: number, options: CurveOptions = {}): Vec2[] {
  return ellipse(cx, cy, r, r, 0, options);
}

/** Open arc from `startDeg` to `endDeg` (angles as in rotation: clockwise on screen). */
export function arc(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
  options: CurveOptions = {},
): Vec2[] {
  const px = options.pxPerUnit ?? 1;
  const full = vertexCount(r * px, options.tolerancePx ?? 0.05);
  const span = (endDeg - startDeg) * DEG;
  const steps = max(2, ceil((abs(span) / TWO_PI) * full));
  const out: Vec2[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = startDeg * DEG + (span * i) / steps;
    out.push({ x: cx + r * cos(t), y: cy + r * sin(t) });
  }
  return out;
}

// ---- Edits -----------------------------------------------------------------------------------

/**
 * Moves each vertex along the normal by `distance` (+ = left of the travel direction, y down),
 * with a mitre so the new edges are parallel to the old ones at exactly `distance`.
 */
export function shiftAlongNormal(
  points: readonly Vec2[],
  closed: boolean,
  distance: number,
): Vec2[] {
  const n = points.length;
  const segs = segmentCount(n, closed);
  const normals: (Vec2 | null)[] = [];
  for (let i = 0; i < segs; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    const len = hypot(b.x - a.x, b.y - a.y);
    normals.push(len === 0 ? null : { x: (b.y - a.y) / len, y: -(b.x - a.x) / len });
  }
  return points.map((p, i) => {
    const before = closed ? normals[(i - 1 + segs) % segs] : i > 0 ? normals[i - 1] : null;
    const after = closed ? normals[i % segs] : i < segs ? normals[i] : null;
    const a = before ?? after;
    const b = after ?? before;
    if (!a || !b) return { x: p.x, y: p.y };
    let mx = a.x + b.x;
    let my = a.y + b.y;
    const mlen = hypot(mx, my);
    if (mlen < 1e-12) return { x: p.x + a.x * distance, y: p.y + a.y * distance };
    mx /= mlen;
    my /= mlen;
    const cos = max(mx * a.x + my * a.y, 0.25);
    return { x: p.x + (mx * distance) / cos, y: p.y + (my * distance) / cos };
  });
}

export function scaleAbout(points: readonly Vec2[], factor: number, about?: Vec2): Vec2[] {
  const c = about ?? {
    x: points.reduce((s, p) => s + p.x, 0) / points.length,
    y: points.reduce((s, p) => s + p.y, 0) / points.length,
  };
  return points.map((p) => ({ x: c.x + factor * (p.x - c.x), y: c.y + factor * (p.y - c.y) }));
}

/**
 * Keeps the given arc-length intervals [from, to] and returns one open polyline per interval.
 * On a closed line an interval may wrap past the end (to <= from + total length).
 */
export function cutIntervals(
  points: readonly Vec2[],
  closed: boolean,
  intervals: readonly (readonly [number, number])[],
): Vec2[][] {
  const total = polylineLength(points, closed);
  const seq: Vec2[] = closed ? [...points, ...points, points[0]] : [...points];
  const cum = [0];
  for (let i = 1; i < seq.length; i++) {
    cum.push(cum[i - 1] + hypot(seq[i].x - seq[i - 1].x, seq[i].y - seq[i - 1].y));
  }
  const pointAt = (s: number): Vec2 => {
    let i = 1;
    while (i < seq.length - 1 && cum[i] < s) i++;
    const span = cum[i] - cum[i - 1];
    const t = span === 0 ? 0 : (s - cum[i - 1]) / span;
    return {
      x: seq[i - 1].x + t * (seq[i].x - seq[i - 1].x),
      y: seq[i - 1].y + t * (seq[i].y - seq[i - 1].y),
    };
  };
  return intervals.map(([from, to]) => {
    let a = from;
    let b = to;
    if (closed) {
      a = total === 0 ? 0 : ((a % total) + total) % total;
      b = a + min(to - from, total);
    } else {
      a = min(max(a, 0), total);
      b = min(max(b, a), total);
    }
    const out = [pointAt(a)];
    for (let i = 1; i < seq.length - 1; i++) {
      if (cum[i] > a && cum[i] < b) out.push({ x: seq[i].x, y: seq[i].y });
    }
    out.push(pointAt(b));
    return out;
  });
}

/** The part of a line from arc length `start`, `fraction` of its total length long. */
export function partial(
  points: readonly Vec2[],
  closed: boolean,
  fraction: number,
  start = 0,
): Vec2[] {
  const total = polylineLength(points, closed);
  return cutIntervals(points, closed, [[start, start + fraction * total]])[0];
}
