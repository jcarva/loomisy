import { ceil, cos, hypot, max, min, sin } from './math';
import type { Entry } from './edits';
import { segmentToPolylineDistance } from './geometry';
import type { Rng } from './rng';
import type { Mark, Rect, Vec2 } from './types';

type StrayMark = Extract<Mark, { kind: 'stray' }>;
type HatchMark = Extract<Mark, { kind: 'hatch' }>;

const MAX_TRIES = 500;

/** Stray strokes: straight, equal length, inside the region, at least minDistance from the lines. */
export function strayLines(
  mark: StrayMark,
  lines: ReadonlyMap<string, Entry[]>,
  rng: Rng,
): Entry[] {
  const avoidIds = mark.avoid ?? [...lines.keys()];
  const avoid: Entry[] = [];
  for (const id of avoidIds) {
    const entries = lines.get(id);
    if (!entries) throw new RangeError(`stray mark ${mark.id} avoids unknown line id: ${id}`);
    avoid.push(...entries);
  }
  const length = mark.totalLength / mark.count;
  const { x0, y0, x1, y1 } = mark.region;
  const out: Entry[] = [];
  for (let i = 0; i < mark.count; i++) {
    let placed: Entry | null = null;
    for (let attempt = 0; attempt < MAX_TRIES && !placed; attempt++) {
      const a = { x: rng.range(x0, x1), y: rng.range(y0, y1) };
      const angle = rng.range(0, 2 * Math.PI);
      const b = { x: a.x + length * cos(angle), y: a.y + length * sin(angle) };
      if (b.x < x0 || b.x > x1 || b.y < y0 || b.y > y1) continue;
      const near = avoid.some(
        (e) => segmentToPolylineDistance(a, b, e.points, e.closed) < mark.minDistance,
      );
      if (!near) placed = { points: [a, b], closed: false };
    }
    if (!placed) throw new RangeError(`stray mark ${mark.id}: no room for stroke ${i + 1}`);
    out.push(placed);
  }
  return out;
}

/** Clips the line p + t * u to a rectangle; null when it misses. */
function clipLine(p: Vec2, u: Vec2, r: Rect): Entry | null {
  let t0 = -Infinity;
  let t1 = Infinity;
  const axes: [number, number, number, number][] = [
    [p.x, u.x, r.x0, r.x1],
    [p.y, u.y, r.y0, r.y1],
  ];
  for (const [origin, dir, lo, hi] of axes) {
    if (dir === 0) {
      if (origin < lo || origin > hi) return null;
    } else {
      const ta = (lo - origin) / dir;
      const tb = (hi - origin) / dir;
      t0 = max(t0, min(ta, tb));
      t1 = min(t1, max(ta, tb));
    }
  }
  if (!(t0 < t1)) return null;
  return {
    points: [
      { x: p.x + t0 * u.x, y: p.y + t0 * u.y },
      { x: p.x + t1 * u.x, y: p.y + t1 * u.y },
    ],
    closed: false,
  };
}

/** Parallel hatching lines inside a rectangle, `angle` degrees, `spacing` apart, centred. */
export function hatchLines(mark: HatchMark): Entry[] {
  const { x0, y0, x1, y1 } = mark.rect;
  const c = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
  const reach = hypot(x1 - x0, y1 - y0) / 2;
  const u = {
    x: cos((mark.angle * Math.PI) / 180),
    y: sin((mark.angle * Math.PI) / 180),
  };
  const n = { x: -u.y, y: u.x };
  const steps = ceil(reach / mark.spacing);
  const out: Entry[] = [];
  for (let k = -steps; k <= steps; k++) {
    const offset = k * mark.spacing;
    const clipped = clipLine({ x: c.x + n.x * offset, y: c.y + n.y * offset }, u, mark.rect);
    if (clipped) out.push(clipped);
  }
  return out;
}
