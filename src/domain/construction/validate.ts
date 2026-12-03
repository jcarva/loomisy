/** Input checks 1-8 of R-IN-4 (check 9 is the fit quality, see fitQuality.ts). */
import {
  isAbove,
  isBelow,
  MIN_FACE_FRACTION,
  MIN_FACE_PX,
  PITCH_MAX,
  ROLL_MAX,
  YAW_MAX,
} from './limits';
import {
  type ConstructionInput,
  LANDMARK_IDS,
  type Point,
  type ProportionMode,
  type RejectionReason,
} from './types';

const isPositiveFinite = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0;

/**
 * Throws on adapter contract breaches (programming errors, not photo problems).
 * A valid shape can still be rejected by `checkInput`.
 */
export function assertInputShape(input: ConstructionInput): void {
  const { image, faceCount, faceSizes, confidence } = input;
  if (!image || !isPositiveFinite(image.width) || !isPositiveFinite(image.height)) {
    throw new RangeError('construction input: image width and height must be finite and > 0');
  }
  if (!Number.isInteger(faceCount) || faceCount < 0) {
    throw new RangeError('construction input: faceCount must be an integer >= 0');
  }
  if (!Array.isArray(faceSizes) || faceSizes.length !== faceCount) {
    throw new RangeError('construction input: faceSizes.length must equal faceCount');
  }
  for (let i = 0; i < faceSizes.length; i += 1) {
    if (!isPositiveFinite(faceSizes[i])) {
      throw new RangeError('construction input: every face size must be finite and > 0');
    }
    if (i > 0 && faceSizes[i] > faceSizes[i - 1]) {
      throw new RangeError('construction input: faceSizes must be sorted largest first');
    }
  }
  if (
    confidence !== undefined &&
    !(Number.isFinite(confidence.value) && Number.isFinite(confidence.threshold))
  ) {
    throw new RangeError('construction input: confidence value and threshold must be finite');
  }
}

/** Throws for an unknown proportion mode. */
export function assertMode(mode: unknown): asserts mode is ProportionMode {
  if (mode !== 'fitted' && mode !== 'ideal') {
    throw new RangeError('construction: proportionMode must be "fitted" or "ideal"');
  }
}

/** Pairs of R-IN-7: the ends of the eye, nose base and mouth lines. */
const COINCIDENT_PAIRS = [
  ['L4', 'L6'],
  ['L5', 'L7'],
  ['L8', 'L9'],
  ['L10', 'L11'],
] as const;

const isUsablePoint = (p: Point | undefined): p is Point =>
  p !== undefined && Number.isFinite(p.x) && Number.isFinite(p.y);

/** The first failing reason of checks 1-8 in table order, or null. */
export function checkInput(input: ConstructionInput): RejectionReason | null {
  assertInputShape(input);
  const { image, faceCount, faceSizes, confidence, pose, landmarks } = input;

  // 1
  if (faceCount === 0) return 'NO_FACE';
  // 2: exactly half already rejects (OQ-6: others must be less than half)
  if (faceCount > 1 && !isBelow(faceSizes[1], 0.5 * faceSizes[0])) return 'MULTIPLE_FACES';
  // 3
  for (const id of LANDMARK_IDS) {
    if (!isUsablePoint(landmarks[id])) return 'FACE_UNCLEAR';
  }
  if (
    !pose ||
    !Number.isFinite(pose.yaw) ||
    !Number.isFinite(pose.pitch) ||
    !Number.isFinite(pose.roll)
  ) {
    return 'FACE_UNCLEAR';
  }
  if (confidence !== undefined && isBelow(confidence.value, confidence.threshold)) {
    return 'FACE_UNCLEAR';
  }
  // 3 (R-IN-7): coincident ends of a landmark line
  for (const [a, b] of COINCIDENT_PAIRS) {
    const pa = landmarks[a] as Point;
    const pb = landmarks[b] as Point;
    if (isBelow(Math.hypot(pa.x - pb.x, pa.y - pb.y), 1)) return 'FACE_UNCLEAR';
  }
  // 4: edges inclusive
  for (const id of LANDMARK_IDS) {
    const p = landmarks[id] as Point;
    if (
      isBelow(p.x, 0) ||
      isAbove(p.x, image.width) ||
      isBelow(p.y, 0) ||
      isAbove(p.y, image.height)
    ) {
      return 'FACE_CUT_OFF';
    }
  }
  // 5
  const l1 = landmarks.L1 as Point;
  const l3 = landmarks.L3 as Point;
  const d = Math.hypot(l3.x - l1.x, l3.y - l1.y);
  if (
    isBelow(d, MIN_FACE_FRACTION * Math.min(image.width, image.height)) ||
    isBelow(d, MIN_FACE_PX)
  ) {
    return 'FACE_TOO_SMALL';
  }
  // 6-8
  if (isAbove(Math.abs(pose.yaw), YAW_MAX)) return 'TURNED_TOO_FAR';
  if (isAbove(Math.abs(pose.pitch), PITCH_MAX)) return 'TILTED_TOO_FAR';
  if (isAbove(Math.abs(pose.roll), ROLL_MAX)) return 'ROLLED_TOO_FAR';
  return null;
}
