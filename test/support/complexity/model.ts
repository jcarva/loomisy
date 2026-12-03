/** Builders for complexity tests: valid construction models and their generators. */
import * as fc from 'fast-check';
import type { LoomisModel, ProportionMode } from '../../../src/domain/construction';
import { arbFrame, arbProportions, arbValidPose } from '../construction/arbitraries';

export interface Pose {
  yaw?: number;
  pitch?: number;
  roll?: number;
}

/** A valid model with the given angles (unlisted angles 0), a fixed frame and proportions. */
export function modelOf(pose: Pose, overrides: Partial<LoomisModel> = {}): LoomisModel {
  return {
    frame: { c: { x: 540, y: 720 }, r: 300, roll: pose.roll ?? 0 },
    yaw: pose.yaw ?? 0,
    pitch: pose.pitch ?? 0,
    tH: 2 / 3,
    tN: 2 / 3,
    tC: 2 / 3,
    wC: 0.5,
    jaw: { y: -1, z: -0.2 },
    residual: 0.02,
    proportionMode: 'fitted',
    ...overrides,
  };
}

/** Everything a model has besides the three angles read by the rating. */
export const arbExtras = () =>
  fc.record({
    frame: arbFrame(),
    proportions: arbProportions(),
    residual: fc.double({ min: 0, max: 0.15, noNaN: true, noDefaultInfinity: true }),
    proportionMode: fc.constantFrom<ProportionMode>('fitted', 'ideal'),
  });

/** Builds a model from a pose and generated extras. */
export function modelFrom(
  pose: Required<Pose>,
  extras: {
    frame: { c: { x: number; y: number }; r: number };
    proportions: { tN: number; tC: number; wC: number; jaw: { y: number; z: number } };
    residual: number;
    proportionMode: ProportionMode;
  },
): LoomisModel {
  return modelOf(pose, {
    frame: { ...extras.frame, roll: pose.roll },
    tN: extras.proportions.tN,
    tC: extras.proportions.tC,
    wC: extras.proportions.wC,
    jaw: extras.proportions.jaw,
    residual: extras.residual,
    proportionMode: extras.proportionMode,
  });
}

/** Valid models over the whole accepted range, including the exact limits. */
export const arbModel = (): fc.Arbitrary<LoomisModel> =>
  fc.tuple(arbValidPose(), arbExtras()).map(([pose, extras]) => modelFrom(pose, extras));
