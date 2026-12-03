/**
 * Test-only round-trip helper: projects the Loomis model with known parameters into
 * synthetic landmarks (no faces, C-09). It uses the module's own geometry, so synthetic input
 * and fit share one set of conventions; the Appendix A table test in rotation.test.ts is the
 * independent check on those conventions. Never import this from app/ or src/ (not bundled).
 */
import {
  browPoint,
  canonicalJawY,
  chinCorner,
  chinPoint,
  JAW_Z,
  jawAngle,
  nosePoint,
  sideFrontAtBrow,
  T_C,
  T_N,
  W_C,
} from '../../../src/domain/construction/model';
import { projectPoint } from '../../../src/domain/construction/projection';
import { rotationMatrix } from '../../../src/domain/construction/rotation';
import type { Vec3 } from '../../../src/domain/construction/rotation';
import type {
  ConstructionInput,
  HeadPose,
  LandmarkId,
  Point,
} from '../../../src/domain/construction/types';

export interface SyntheticFace {
  pose: HeadPose;
  c: Point;
  r: number;
  /** Default 1080 x 1440. */
  image?: { width: number; height: number };
  /** Default canonical. */
  proportions?: Partial<{ tN: number; tC: number; wC: number; jaw: { y: number; z: number } }>;
}

export const DEFAULT_IMAGE = Object.freeze({ width: 1080, height: 1440 });

/**
 * Feature points that are not model points use fixed test-only face-plane positions
 * (z = 1): eyes at y = -0.1 (outer corners |x| = 0.35, inner |x| = 0.12), nose wings at
 * y = -t_n (|x| = 0.25), mouth corners |x| = 0.2 and mouth centre, all at y = -t_n - t_c / 3.
 * The fit only needs their presence and bounds.
 */
export function syntheticLandmarks(face: SyntheticFace): Record<LandmarkId, Point> {
  const tN = face.proportions?.tN ?? T_N;
  const tC = face.proportions?.tC ?? T_C;
  const wC = face.proportions?.wC ?? W_C;
  const jaw = face.proportions?.jaw ?? { y: canonicalJawY(tN, tC), z: JAW_Z };
  const frame = { c: face.c, r: face.r, roll: face.pose.roll };
  const rot = rotationMatrix(face.pose);
  const p = (v: Vec3): Point => projectPoint(frame, rot, v);
  const mouthY = -tN - tC / 3;
  return {
    L1: p(browPoint()),
    L2: p(nosePoint(tN)),
    L3: p(chinPoint(tN, tC)),
    L4: p([-0.35, -0.1, 1]),
    L5: p([0.35, -0.1, 1]),
    L6: p([-0.12, -0.1, 1]),
    L7: p([0.12, -0.1, 1]),
    L8: p([-0.25, -tN, 1]),
    L9: p([0.25, -tN, 1]),
    L10: p([-0.2, mouthY, 1]),
    L11: p([0.2, mouthY, 1]),
    L12: p([0, mouthY, 1]),
    L13: p(jawAngle('right', jaw)),
    L14: p(jawAngle('left', jaw)),
    L15: p(chinCorner('right', tN, tC, wC)),
    L16: p(chinCorner('left', tN, tC, wC)),
    L17: p(sideFrontAtBrow('right')),
    L18: p(sideFrontAtBrow('left')),
  };
}

/** One face, faceSizes = [|L3 - L1|], no confidence. */
export function syntheticInput(
  face: SyntheticFace,
  overrides: Partial<ConstructionInput> = {},
): ConstructionInput {
  const landmarks = syntheticLandmarks(face);
  const size = Math.hypot(landmarks.L3.x - landmarks.L1.x, landmarks.L3.y - landmarks.L1.y);
  return {
    image: face.image ?? DEFAULT_IMAGE,
    faceCount: 1,
    faceSizes: [size],
    pose: face.pose,
    landmarks,
    ...overrides,
  };
}

/** Image centre, r = 300: passes checks 1-8 for every pose within the limits. */
export function defaultFace(pose: HeadPose): SyntheticFace {
  return {
    pose,
    c: { x: DEFAULT_IMAGE.width / 2, y: DEFAULT_IMAGE.height / 2 },
    r: 300,
  };
}
