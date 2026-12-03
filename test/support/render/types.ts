import type { LineRole, Placement } from '../../../src/domain/evaluation';
import type { Vec2 } from '../../../src/domain/math/vec2';

export type { LineRole, Placement, Vec2 };

/** A page in the evaluateStep input format (R-EV-53, R-EV-55): RGBA, 8-bit sRGB, row-major. */
export type Page = { width: number; height: number; data: Uint8Array };

/** x' = a x + c y + e, y' = b x + d y + f. */
export type Affine = readonly [number, number, number, number, number, number];

/** Page px width (in paper px, scaled by the photo transform) and darkness 0..1 (R-EV-8 sense). */
export type StrokeSpec = { width: number; darkness: number };

export type RenderLine = {
  id: string;
  role: LineRole;
  points: readonly Vec2[];
  closed: boolean;
};

export type Rect = { x0: number; y0: number; x1: number; y1: number };

export type LineEdit =
  | { kind: 'shift'; id: string; distance: number }
  | { kind: 'scale'; id: string; factor: number; about?: Vec2 }
  | { kind: 'drop'; id: string }
  | { kind: 'partial'; id: string; fraction: number; start?: number }
  | { kind: 'passes'; id: string; count: number; spacing: number; jitter?: number };

export type Mark =
  | {
      kind: 'stray';
      id: string;
      count: number;
      totalLength: number;
      region: Rect;
      minDistance: number;
      avoid?: readonly string[];
      stroke?: StrokeSpec;
    }
  | { kind: 'hatch'; id: string; rect: Rect; angle: number; spacing: number; stroke?: StrokeSpec }
  | { kind: 'patch'; id: string; polygon: readonly Vec2[]; darkness: number };

export type Erasure = { polygon: readonly Vec2[]; residual?: number };

/** Lighting works in pre-turn page px. */
export type Lighting =
  | { kind: 'gradient'; from: number; to: number; direction: Vec2 }
  | {
      kind: 'shadow';
      shape:
        | { type: 'halfplane'; point: Vec2; normal: Vec2 }
        | { type: 'polygon'; points: readonly Vec2[] };
      strength: number;
      edge: number;
    }
  | {
      kind: 'glare';
      shape:
        | { type: 'rect'; rect: Rect }
        | { type: 'ellipse'; cx: number; cy: number; rx: number; ry: number };
      amount: number;
      falloff: number;
    };

export type PhotoTransform = {
  rotation?: number;
  scale?: number;
  tx?: number;
  ty?: number;
  anisotropy?: { sx: number; sy: number };
  turns?: 0 | 1 | 2 | 3;
};

export type RenderScene = {
  size: { width: number; height: number };
  seed: number;
  drawing?: { C: Vec2; R: number; lean: number };
  stroke: StrokeSpec;
  strokeByRole?: Partial<Record<LineRole, StrokeSpec>>;
  lines: readonly RenderLine[];
  edits?: readonly LineEdit[];
  marks?: readonly Mark[];
  erase?: readonly Erasure[];
  paper?: { rgb?: readonly [number, number, number]; grainSigma?: number };
  lighting?: readonly Lighting[];
  photo?: PhotoTransform;
  camera?: { blurSigma?: number; noiseSigma?: number };
};

export type TruthPolyline = { points: Vec2[]; closed: boolean };

export type RenderTruth = {
  renderer: string;
  version: number;
  paperToPage: Affine;
  /** The composed placement; null when the photo transform is anisotropic. */
  placement: Placement | null;
  /** Final page-px polylines after edits, one entry per pass; a dropped line has none. */
  lines: Record<string, TruthPolyline[]>;
  /** Final page-px polylines of strays and hatching, by mark id. */
  markLines: Record<string, TruthPolyline[]>;
  /** Patches: pixels with fill coverage >= 0.5 (mask is in the final page layout). */
  markAreas: Record<string, { area: number; mask: Uint8Array }>;
  /** Page px width actually drawn, per line id and per stray or hatch mark id. */
  strokeWidths: Record<string, number>;
};

export type RenderResult = { page: Page; truth: RenderTruth };
