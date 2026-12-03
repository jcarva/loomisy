/** An RGBA page, 8-bit sRGB, row-major (R-EV-53). */
export type InkPage = {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;
};

/** Squared Euclidean distance to the nearest feature pixel, and which pixel that is (R-EV-4). */
export type DistanceField = {
  /** px squared, per pixel, row-major. 0x7fffffff everywhere when there is no feature. */
  readonly dist2: Int32Array;
  /** Index y * width + x of the nearest feature pixel (ties: smallest index); -1 if none. */
  readonly nearest: Int32Array;
};

/** Noise estimate and the two ink thresholds (R-EV-8), all integers per mille. */
export type NoiseEstimate = {
  readonly medianPm: number;
  readonly madPm: number;
  readonly sigmaPm: number;
  readonly tLow: number;
  readonly tHigh: number;
};

/** Every pixel size and threshold derived from the page's short side (section 17.2). */
export type InkSizes = {
  readonly width: number;
  readonly height: number;
  readonly short: number;
  /** px ignored on every edge (R-EV-7). */
  readonly border: number;
  /** Odd background window (R-EV-8). */
  readonly window: number;
  /** Odd pre-blur window (R-EV-8). */
  readonly preblur: number;
  /** A component is a speck when both extents are at most this (R-EV-8). */
  readonly speckMax: number;
  /** A branch is a spur when its length is at most this (R-EV-9). */
  readonly spurMax: number;
  /** A skeleton pixel is wide by the floor arm when inner squared is at least this (R-EV-11). */
  readonly wideFloorD: number;
  /** Skeleton length limit as a product: too short when length * 10^6 < this (R-EV-37). */
  readonly inkMinLimit: number;
  readonly interiorWidth: number;
  readonly interiorHeight: number;
};

export type InkExtraction = {
  readonly width: number;
  readonly height: number;
  /** px ignored on every edge (R-EV-7). */
  readonly border: number;
  /** 1 = ink, after specks and wide marks (R-EV-8, R-EV-11). */
  readonly ink: Uint8Array;
  /** 1 = skeleton, after pruning and wide-mark removal (R-EV-9, R-EV-11). */
  readonly skeleton: Uint8Array;
  readonly skeletonLength: number;
  /** Whole page, to the final skeleton (R-EV-4, R-EV-12). */
  readonly outer: DistanceField;
  /** Lower median of inner squared over the skeleton; null if none. */
  readonly medianInner2: number | null;
  /** 2 * sqrt(medianInner2) - 1 px; informational, no decision reads it. */
  readonly wMed: number | null;
  /** Ink pixels removed as wide marks (R-EV-11). */
  readonly wideArea: number;
  /** 0..255 (R-EV-10). */
  readonly paperLevel: number;
  /** Interior pixels with Y at or above CLIP_LEVEL (R-EV-10). */
  readonly clippedPixels: number;
  readonly interiorPixels: number;
  readonly noise: NoiseEstimate;
};
