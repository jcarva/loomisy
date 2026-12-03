/** Finishing a line: rounding, head coordinates and merging (R-OUT-3, R-OUT-9). */
import { degToRad } from './rotation';
import type { Frame, Polyline, XY } from './types';

/** `Math.round(v * scale) / scale` with -0 turned into 0 (R-OUT-9). */
export function roundTo(v: number, scale: number): number {
  const rounded = Math.round(v * scale) / scale;
  return rounded === 0 ? 0 : rounded;
}

/** `q = rotCCW(roll)((p - c) / r)` in y-down coordinates (R-OUT-3), unrounded. */
export function headPoint(frame: Frame, p: XY): XY {
  const dx = (p[0] - frame.c.x) / frame.r;
  const dy = (p[1] - frame.c.y) / frame.r;
  const a = degToRad(frame.roll);
  const cr = Math.cos(a);
  const sr = Math.sin(a);
  return [cr * dx + sr * dy, -sr * dx + cr * dy];
}

/**
 * Rounds unrounded image polylines to `segments` and `segmentsHead`. A point whose rounded
 * image point equals the previous point's is dropped from both; a polyline with fewer than 2
 * points is dropped. Returns null when no polyline is left (the line is not output, R-OUT-4).
 */
export function finishLine(
  polylines: readonly (readonly XY[])[],
  frame: Frame,
): { segments: Polyline[]; segmentsHead: Polyline[] } | null {
  const segments: Polyline[] = [];
  const segmentsHead: Polyline[] = [];
  for (const polyline of polylines) {
    const image: XY[] = [];
    const head: XY[] = [];
    for (const p of polyline) {
      const q = headPoint(frame, p);
      const rounded: XY = [roundTo(p[0], 100), roundTo(p[1], 100)];
      const last = image[image.length - 1];
      if (last && last[0] === rounded[0] && last[1] === rounded[1]) continue;
      image.push(rounded);
      head.push([roundTo(q[0], 1e4), roundTo(q[1], 1e4)]);
    }
    if (image.length < 2) continue;
    segments.push(image);
    segmentsHead.push(head);
  }
  if (segments.length === 0) return null;
  return { segments, segmentsHead };
}
