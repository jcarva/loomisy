/**
 * The construction fit: checks 1-9 of R-IN-4 and the model of R-MOD-3...6.
 *
 * Determinism (R-DET-1...R-DET-3): every solve here is closed form, so there is no iteration
 * and no iteration count to fix. No randomness, clock or module state.
 */
import { ballAnchors, solveBall } from './fitBall';
import { fitProportions } from './fitProportions';
import { axisDeviationDeg, fitFails, fitResidual, type FitQuality } from './fitQuality';
import { rotationMatrix } from './rotation';
import type { ConstructionInput, FitResult, LoomisModel, ProportionMode } from './types';
import { assertMode, checkInput } from './validate';

/**
 * Fits the model to a checked input (checks 1-8 already passed). Returns null for a
 * degenerate solve. Exported for tests and tuning; use `fitConstruction` otherwise.
 */
export function fitModel(
  input: ConstructionInput,
  mode: ProportionMode,
): { model: LoomisModel; quality: FitQuality } | null {
  assertMode(mode);
  const pose = input.pose as NonNullable<ConstructionInput['pose']>;
  const rot = rotationMatrix(pose);
  const ball = solveBall(ballAnchors(input), rot);
  if (!ball) return null;
  const frame = { c: ball.c, r: ball.r, roll: pose.roll };
  const prop = fitProportions(input, frame, rot, mode);
  if (!prop) return null;
  const partial: LoomisModel = {
    frame,
    yaw: pose.yaw,
    pitch: pose.pitch,
    tH: prop.tH,
    tN: prop.tN,
    tC: prop.tC,
    wC: prop.wC,
    jaw: prop.jaw,
    residual: 0,
    proportionMode: mode,
  };
  const residual = fitResidual(partial, input);
  const model: LoomisModel = { ...partial, residual };
  return { model, quality: { residual, axisDeg: axisDeviationDeg(model, input) } };
}

export function fitConstruction(
  input: ConstructionInput,
  options?: { proportionMode?: ProportionMode },
): FitResult {
  const mode = options?.proportionMode ?? 'fitted';
  assertMode(mode);
  const reason = checkInput(input);
  if (reason) return { ok: false, reason };
  const fit = fitModel(input, mode);
  if (!fit || fitFails(fit.quality)) return { ok: false, reason: 'FIT_FAILED' };
  return { ok: true, model: fit.model };
}
