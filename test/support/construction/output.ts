/** Test helpers for the output of `construct` (never bundled; test files only). */
import type { Vec3 } from '../../../src/domain/construction/rotation';
import { rotate, rotationMatrix } from '../../../src/domain/construction/rotation';
import type {
  ConstructResult,
  ConstructionLine,
  LineId,
  LoomisModel,
  XY,
} from '../../../src/domain/construction/types';

export type Accepted = Extract<ConstructResult, { ok: true }>;

/** Narrows an accepted result, failing the test with the reason otherwise. */
export function accepted(result: ConstructResult): Accepted {
  if (!result.ok) throw new Error(`construct rejected the input: ${result.reason}`);
  return result;
}

export function allLines(result: Accepted): ConstructionLine[] {
  return result.stages.flatMap((s) => [...s.lines]);
}

export function lineById(result: Accepted, id: LineId): ConstructionLine | undefined {
  return allLines(result).find((l) => l.id === id);
}

export function presentLineIds(result: Accepted): LineId[] {
  return allLines(result).map((l) => l.id);
}

/** Every `segments` point of a line, or of the whole result. */
export function linePoints(line: ConstructionLine): XY[] {
  return line.segments.flatMap((s) => [...s]);
}

export function allPoints(result: Accepted): XY[] {
  return allLines(result).flatMap(linePoints);
}

/** The "up" value (head frame, roll removed) of a model point: `(Rot(yaw, pitch, 0) v).y`. */
export function upOf(model: LoomisModel, v: Vec3): number {
  return rotate(rotationMatrix({ yaw: model.yaw, pitch: model.pitch, roll: 0 }), v)[1];
}
