/**
 * `construct`: the ten stages and their lines for a fitted model (R-OUT-1...R-OUT-5, R-OUT-10).
 *
 * Determinism (R-DET-1...R-DET-3): catalogue order, samples in angle order, one fixed-count
 * bisection (30 steps), every threshold through the EPS helpers. No clock, randomness or state.
 */
import { ballOutlineCurve, landmarkPolyline, modelCurve } from './curves';
import { fitConstruction } from './fit';
import { finishLine } from './lines';
import { projectPoint } from './projection';
import { rotationMatrix } from './rotation';
import { angleList, sampleClosed, sampleModelCurve } from './sampling';
import { type LineDef, STAGES } from './stages';
import type {
  ConstructionInput,
  ConstructionLine,
  ConstructionStage,
  ConstructResult,
  LoomisModel,
  ProportionMode,
  XY,
} from './types';
import { ruleVisible } from './visibility';

/** Unrounded image polylines of a line, clipped to what is visible. */
function imagePolylines(
  def: LineDef,
  input: ConstructionInput,
  model: LoomisModel,
  rot: ReturnType<typeof rotationMatrix>,
): XY[][] {
  const { frame } = model;
  if (def.id === 'ball.outline') {
    const circle = ballOutlineCurve(frame);
    return [sampleClosed(angleList(circle.from, circle.to), circle.point)];
  }
  const curve = modelCurve(def, model);
  if (curve) {
    return sampleModelCurve(curve, rot).map((polyline) =>
      polyline.map((v) => {
        const p = projectPoint(frame, rot, v);
        return [p.x, p.y] as XY;
      }),
    );
  }
  const marks = landmarkPolyline(def, input, frame.roll);
  return marks && marks.length > 0 ? [marks] : [];
}

export function construct(
  input: ConstructionInput,
  options?: { proportionMode?: ProportionMode },
): ConstructResult {
  const fit = fitConstruction(input, options);
  if (!fit.ok) {
    return { ok: false, reason: fit.reason, messageKey: `construction.reject.${fit.reason}` };
  }
  const { model } = fit;
  const rot = rotationMatrix({ yaw: model.yaw, pitch: model.pitch, roll: model.frame.roll });
  const stages: ConstructionStage[] = STAGES.map((stage) => {
    const lines: ConstructionLine[] = [];
    for (const def of stage.lines) {
      if (!ruleVisible(def, model.yaw)) continue;
      const done = finishLine(imagePolylines(def, input, model, rot), model.frame);
      if (!done) continue;
      lines.push({
        id: def.id,
        stageId: def.stageId,
        role: def.role,
        nameKey: def.nameKey,
        closed: def.closed,
        segments: done.segments,
        segmentsHead: done.segmentsHead,
      });
    }
    return {
      id: stage.id,
      titleKey: stage.titleKey,
      instructionKey: stage.instructionKey,
      lines,
    };
  });
  return { ok: true, model, stages };
}
