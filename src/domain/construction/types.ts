/** Input and result types of the construction (R-IN-1, R-IN-2, R-IN-4, R-OUT-1...R-OUT-3). */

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

/** The ten stages S1...S10 in order (R-ST-3). */
export type StageId =
  | 'ball'
  | 'sidePlane'
  | 'centreLine'
  | 'browLine'
  | 'thirds'
  | 'chin'
  | 'jaw'
  | 'ears'
  | 'eyes'
  | 'noseMouth';

/** The 22 line IDs of R-ST-6. `.l` is the subject's left (model +x), `.r` the right. */
export type LineId =
  | 'ball.outline'
  | 'side.oval.l'
  | 'side.oval.r'
  | 'side.earLine.l'
  | 'side.earLine.r'
  | 'centre.ball'
  | 'centre.face'
  | 'browLine.ball'
  | 'browLine.side.l'
  | 'browLine.side.r'
  | 'hairline.ball'
  | 'noseLine.ball'
  | 'noseLine.face'
  | 'chin.line'
  | 'jaw.l'
  | 'jaw.r'
  | 'ear.l'
  | 'ear.r'
  | 'eye.l'
  | 'eye.r'
  | 'nose.base'
  | 'mouth.line';

export type LineRole = 'construction' | 'guide';

/** An `[x, y]` point. */
export type XY = readonly [number, number];
export type Polyline = readonly XY[];

export interface ConstructionLine {
  readonly id: LineId;
  readonly stageId: StageId;
  readonly role: LineRole;
  /** `construction.line.<id>` (R-ST-6). */
  readonly nameKey: string;
  readonly closed: boolean;
  /** Image pixels, rounded to 0.01 (R-OUT-9). */
  readonly segments: readonly Polyline[];
  /** `q = rotCCW(roll)((p - c) / r)`, rounded to 1e-4 (R-OUT-3). */
  readonly segmentsHead: readonly Polyline[];
}

export interface ConstructionStage {
  readonly id: StageId;
  /** `construction.stage.<id>.title`. */
  readonly titleKey: string;
  /** `construction.stage.<id>.instruction`. */
  readonly instructionKey: string;
  /** Present lines only, in catalogue order (R-OUT-4). */
  readonly lines: readonly ConstructionLine[];
}

export type ConstructResult =
  | { readonly ok: false; readonly reason: RejectionReason; readonly messageKey: string }
  | {
      readonly ok: true;
      readonly model: LoomisModel;
      readonly stages: readonly ConstructionStage[];
    };

export interface ConstructionStep {
  /** k, 1-based (domain-evaluation R-EV-53 `stepIndex`). */
  readonly index: number;
  readonly stageIds: readonly StageId[];
  /** One per stage, in stage order (R-STEP-3). */
  readonly titleKeys: readonly string[];
  readonly instructionKeys: readonly string[];
  /** Present lines of this step's stages, catalogue order (R-STEP-2). */
  readonly newLineIds: readonly LineId[];
  /** Present lines of steps 1..k, catalogue order (R-STEP-2). */
  readonly targetLineIds: readonly LineId[];
}
