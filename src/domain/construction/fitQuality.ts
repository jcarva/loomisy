/** Fit quality (R-MOD-6) and check 9. */
import { ballAnchors } from './fitBall';
import { FIT_MAX_AXIS_DEG, FIT_MAX_RESIDUAL, isAbove } from './limits';
import { browPoint, chinPoint } from './model';
import { projectPoint } from './projection';
import { rotationMatrix } from './rotation';
import type { ConstructionInput, LoomisModel, Point } from './types';

function rotFor(model: LoomisModel) {
  return rotationMatrix({ yaw: model.yaw, pitch: model.pitch, roll: model.frame.roll });
}

/**
 * `sqrt(sum w |e|^2 / sum w) / r` over the pass-1 anchors with the final model.
 * Zero-weight anchors are excluded from both sums.
 */
export function fitResidual(model: LoomisModel, input: ConstructionInput): number {
  const rot = rotFor(model);
  let sw = 0;
  let se = 0;
  for (const a of ballAnchors(input, model.tN, model.tC)) {
    if (a.weight === 0) continue;
    const p = projectPoint(model.frame, rot, a.model);
    sw += a.weight;
    se += a.weight * ((a.landmark.x - p.x) ** 2 + (a.landmark.y - p.y) ** 2);
  }
  return Math.sqrt(se / sw) / model.frame.r;
}

/** Angle in degrees between L1 to L3 and the projected B to K chord. */
export function axisDeviationDeg(model: LoomisModel, input: ConstructionInput): number {
  const rot = rotFor(model);
  const lm = input.landmarks as Readonly<Record<string, Point>>;
  const pb = projectPoint(model.frame, rot, browPoint());
  const pk = projectPoint(model.frame, rot, chinPoint(model.tN, model.tC));
  const ax = lm.L3.x - lm.L1.x;
  const ay = lm.L3.y - lm.L1.y;
  const bx = pk.x - pb.x;
  const by = pk.y - pb.y;
  const cross = ax * by - ay * bx;
  const dot = ax * bx + ay * by;
  return (Math.abs(Math.atan2(cross, dot)) * 180) / Math.PI;
}

export type FitQuality = { readonly residual: number; readonly axisDeg: number };

/** True when check 9 fails. */
export function fitFails(quality: FitQuality): boolean {
  return (
    !Number.isFinite(quality.residual) ||
    !Number.isFinite(quality.axisDeg) ||
    isAbove(quality.residual, FIT_MAX_RESIDUAL) ||
    isAbove(quality.axisDeg, FIT_MAX_AXIS_DEG)
  );
}
