/** Input and result types of the construction fit (R-IN-1, R-IN-2, R-IN-4, R-OUT-2). */

/** A point in image pixels (origin top left, x right, y down). */
export type Point = { readonly x: number; readonly y: number };

export type LandmarkId =
  | 'L1'
  | 'L2'
  | 'L3'
  | 'L4'
  | 'L5'
  | 'L6'
  | 'L7'
  | 'L8'
  | 'L9'
  | 'L10'
  | 'L11'
  | 'L12'
  | 'L13'
  | 'L14'
  | 'L15'
  | 'L16'
  | 'L17'
  | 'L18';

/** The named landmarks of R-IN-2, in ID order. */
export const LANDMARK_IDS: readonly LandmarkId[] = Object.freeze([
  'L1',
  'L2',
  'L3',
  'L4',
  'L5',
  'L6',
  'L7',
  'L8',
  'L9',
  'L10',
  'L11',
  'L12',
  'L13',
  'L14',
  'L15',
  'L16',
  'L17',
  'L18',
] as const);

/** Head pose in degrees, with the sign conventions of R-IN-3. */
export type HeadPose = { readonly yaw: number; readonly pitch: number; readonly roll: number };

export type ProportionMode = 'fitted' | 'ideal';

export interface ConstructionInput {
  /** Pixels of the upright, non-mirrored photo. */
  readonly image: { readonly width: number; readonly height: number };
  /** Number of faces in the photo, an integer >= 0. */
  readonly faceCount: number;
  /** Glabella-to-chin distance in pixels of each face, largest first; length = faceCount. */
  readonly faceSizes: readonly number[];
  /** Optional; the threshold is the adapter's setting. */
  readonly confidence?: { readonly value: number; readonly threshold: number };
  /** Absent when faceCount = 0. */
  readonly pose?: HeadPose;
  readonly landmarks: Readonly<Partial<Record<LandmarkId, Point>>>;
}

export type Frame = { readonly c: Point; readonly r: number; readonly roll: number };

/** Jaw angle of the near side; the far side is the mirror (x to -x). */
export type JawAngle = { readonly y: number; readonly z: number };

export interface LoomisModel {
  readonly frame: Frame;
  readonly yaw: number;
  readonly pitch: number;
  readonly tH: number;
  readonly tN: number;
  readonly tC: number;
  readonly wC: number;
  readonly jaw: JawAngle;
  readonly residual: number;
  readonly proportionMode: ProportionMode;
}

/** Rejection reasons in the order of the checks (R-IN-4). */
export type RejectionReason =
  | 'NO_FACE'
  | 'MULTIPLE_FACES'
  | 'FACE_UNCLEAR'
  | 'FACE_CUT_OFF'
  | 'FACE_TOO_SMALL'
  | 'TURNED_TOO_FAR'
  | 'TILTED_TOO_FAR'
  | 'ROLLED_TOO_FAR'
  | 'FIT_FAILED';

export const REJECTION_REASONS: readonly RejectionReason[] = Object.freeze([
  'NO_FACE',
  'MULTIPLE_FACES',
  'FACE_UNCLEAR',
  'FACE_CUT_OFF',
  'FACE_TOO_SMALL',
  'TURNED_TOO_FAR',
  'TILTED_TOO_FAR',
  'ROLLED_TOO_FAR',
  'FIT_FAILED',
] as const);

export type FitResult =
  | { readonly ok: false; readonly reason: RejectionReason }
  | { readonly ok: true; readonly model: LoomisModel };
