import { cutIntervals, polylineLength, scaleAbout, shiftAlongNormal } from './geometry';
import type { Rng } from './rng';
import type { LineEdit, RenderLine, Vec2 } from './types';

export type Entry = { points: Vec2[]; closed: boolean };

/** Applies the edits in order, in the sketch frame. One entry per pass; a dropped line has none. */
export function applyEdits(
  lines: readonly RenderLine[],
  edits: readonly LineEdit[],
  rng: Rng,
): Map<string, Entry[]> {
  const byId = new Map<string, Entry[]>();
  for (const line of lines) {
    // render() validates ids too, but applyEdits can be called on its own.
    if (byId.has(line.id)) throw new RangeError(`duplicate line id: ${line.id}`);
    byId.set(line.id, [
      { points: line.points.map((p) => ({ x: p.x, y: p.y })), closed: line.closed },
    ]);
  }
  edits.forEach((edit, index) => {
    const targets = edit.kind === 'passes' && edit.id === '*' ? [...byId.keys()] : [edit.id];
    for (const id of targets) {
      const entries = byId.get(id);
      if (!entries) throw new RangeError(`edit targets unknown line id: ${id}`);
      switch (edit.kind) {
        case 'shift':
          byId.set(
            id,
            entries.map((e) => ({
              ...e,
              points: shiftAlongNormal(e.points, e.closed, edit.distance),
            })),
          );
          break;
        case 'scale':
          byId.set(
            id,
            entries.map((e) => ({ ...e, points: scaleAbout(e.points, edit.factor, edit.about) })),
          );
          break;
        case 'drop':
          byId.set(id, []);
          break;
        case 'partial':
          byId.set(
            id,
            entries.map((e) => {
              const total = polylineLength(e.points, e.closed);
              const start = edit.start ?? 0;
              const [kept] = cutIntervals(e.points, e.closed, [
                [start, start + edit.fraction * total],
              ]);
              return { points: kept, closed: false };
            }),
          );
          break;
        case 'passes': {
          const jitter = rng.fork(`passes:${id}:${index}`);
          const out: Entry[] = [];
          for (const e of entries) {
            for (let k = 0; k < edit.count; k++) {
              const offset =
                (k - (edit.count - 1) / 2) * edit.spacing +
                (edit.jitter ? jitter.range(-edit.jitter, edit.jitter) : 0);
              out.push({ ...e, points: shiftAlongNormal(e.points, e.closed, offset) });
            }
          }
          byId.set(id, out);
          break;
        }
      }
    }
  });
  return byId;
}
