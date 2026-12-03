/** Visibility rules of R-MOD-7. */
import { nearSide } from './fitBall';
import { EAR_FAR_MAX, EPS, isAbove, JAW_FAR_MAX, SIDE_FAR_MAX } from './limits';
import type { Side } from './model';
import { type Mat3, type Vec3, rotate } from './rotation';
import type { LineDef } from './stages';

/** True for the side turned away. Within EPS of yaw 0 both sides are near (R-MOD-4). */
export function isFarSide(side: Side, yaw: number): boolean {
  if (!isAbove(Math.abs(yaw), 0)) return false;
  return side !== nearSide(yaw);
}

/** The |yaw| limit above which a far line is cut, or null if the line is never cut. */
function farCutoff(id: string): number | null {
  if (id.startsWith('side.') || id.startsWith('browLine.side.')) return SIDE_FAR_MAX;
  if (id.startsWith('ear.')) return EAR_FAR_MAX;
  if (id.startsWith('jaw.')) return JAW_FAR_MAX;
  return null;
}

/** Whether R-MOD-7's cut-offs keep the line for this yaw (the near lines always stay). */
export function ruleVisible(line: Pick<LineDef, 'id' | 'side'>, yaw: number): boolean {
  const cutoff = farCutoff(line.id);
  if (cutoff === null || line.side === null) return true;
  if (!isFarSide(line.side, yaw)) return true;
  return !isAbove(Math.abs(yaw), cutoff);
}

/** The turned ball normal of a unit-sphere point is the point itself; visible when z > EPS. */
export function isFrontFacing(rot: Mat3, v: Vec3): boolean {
  return rotate(rot, v)[2] > EPS;
}
