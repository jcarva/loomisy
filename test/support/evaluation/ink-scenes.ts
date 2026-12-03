// The 15 synthetic pages of the ink-extraction fixture set (LM-024, AC-EV-41), built with the
// LM-023 renderer from hand-made polylines. Test code only; never import this from src/ or app/.
import { createHash } from 'node:crypto';

import type { InkExtraction } from '../../../src/domain/evaluation/ink';
import { arc, circle, ellipse, pageSize, render } from '../render';
import { inkSizes } from '../../../src/domain/evaluation/ink/sizes';
import { pageHash } from '../render/golden';
import type { Page, RenderLine, RenderResult, RenderScene, Vec2 } from '../render/types';

const line = (id: string, points: Vec2[], closed = false): RenderLine => ({
  id,
  role: 'construction',
  points,
  closed,
});

/** Head construction lines in sketch units (the ball has radius 1; y points down). */
export function headLines(R: number, set: 'full' | 'basic' = 'full'): RenderLine[] {
  const opts = { pxPerUnit: R };
  const basic = [
    line('ball', circle(0, 0, 1, opts), true),
    line('centre', [
      { x: 0, y: -1 },
      { x: 0, y: 1.6 },
    ]),
    line('brow', [
      { x: -0.95, y: -0.1 },
      { x: -0.5, y: -0.18 },
      { x: 0, y: -0.2 },
      { x: 0.5, y: -0.18 },
      { x: 0.95, y: -0.1 },
    ]),
    line('jaw', [
      { x: -0.8, y: 0.6 },
      { x: -0.5, y: 1.3 },
      { x: 0, y: 1.6 },
      { x: 0.5, y: 1.3 },
      { x: 0.8, y: 0.6 },
    ]),
  ];
  if (set === 'basic') return basic;
  return [
    ...basic,
    line('side', ellipse(0.75, 0, 0.25, 0.9, 0, opts), true),
    line('ear', arc(1.0, 0.1, 0.3, -80, 80, opts)),
  ];
}

type Size = { width: number; height: number };

function base(size: Size, seed: number, lines: (R: number) => RenderLine[]) {
  const short = Math.min(size.width, size.height);
  const R = Math.round(0.15 * short);
  const scene: RenderScene = {
    size,
    seed,
    drawing: { C: { x: size.width / 2, y: size.height / 2 }, R, lean: 0 },
    stroke: { width: 0.012 * R, darkness: 0.5 },
    lines: lines(R),
  };
  return { scene, R };
}

const A4 = pageSize(210, 297, 'portrait');
const A4_BORDER = inkSizes(A4.width, A4.height).border;

/** Geometry shared by the patch scenes (AC-EV-25 b and c), in sketch units. */
export const PATCH = (() => {
  const c = Math.SQRT1_2;
  const x0 = c;
  const y1 = -c; // lower edge, on screen (y points down)
  return {
    polygon: [
      { x: x0, y: y1 - 0.5 },
      { x: x0 + 0.5, y: y1 - 0.5 },
      { x: x0 + 0.5, y: y1 },
      { x: x0, y: y1 },
    ] as Vec2[],
    /** Joining stroke: from the middle of the right side to the other line, 0.2 R away. */
    join: [
      { x: x0 + 0.5, y: y1 - 0.25 },
      { x: x0 + 0.7, y: y1 - 0.25 },
    ] as Vec2[],
    other: [
      { x: x0 + 0.7, y: y1 - 0.75 },
      { x: x0 + 0.7, y: y1 + 0.25 },
    ] as Vec2[],
  };
})();

function a4(seed: number, set: 'full' | 'basic' = 'full') {
  return base(A4, seed, (R) => headLines(R, set));
}

function build(): Record<string, RenderScene> {
  const out: Record<string, RenderScene> = {};

  out['clean-a4'] = a4(101).scene;

  for (const [name, darkness] of [
    ['faint-012-a4', 0.12],
    ['faint-025-a4', 0.25],
  ] as const) {
    const { scene, R } = a4(102);
    out[name] = { ...scene, stroke: { width: 0.012 * R, darkness } };
  }
  for (const [name, sigma] of [
    ['grain3-faint-a4', 3],
    ['grain6-faint-a4', 6],
  ] as const) {
    const { scene, R } = a4(102);
    out[name] = {
      ...scene,
      stroke: { width: 0.012 * R, darkness: 0.12 },
      paper: { grainSigma: sigma },
    };
  }

  const short = A4.width;
  out['lighting-a4'] = {
    ...a4(103).scene,
    lighting: [
      { kind: 'gradient', from: 1, to: 0.5, direction: { x: 1, y: 0.4 } },
      {
        kind: 'shadow',
        shape: { type: 'halfplane', point: { x: 700, y: 0 }, normal: { x: 1, y: 0.3 } },
        strength: 0.3,
        edge: 0.05 * short,
      },
    ],
  };
  out['hard-shadow-a4'] = {
    ...a4(104).scene,
    lighting: [
      {
        kind: 'shadow',
        shape: { type: 'halfplane', point: { x: 565, y: 800 }, normal: { x: 1, y: 0.5 } },
        strength: 0.4,
        edge: 0,
      },
    ],
  };
  out['blank-grain3-a4'] = { ...a4(105).scene, lines: [], paper: { grainSigma: 3 } };
  out['grey20-a4'] = { ...a4(106).scene, lines: [], paper: { rgb: [20, 20, 20] } };

  // A glare rectangle over the top rows of the interior, no lines there: 30 % of the interior
  // at 255. Paper 235 plus 80 clips.
  const interiorW = A4.width - 2 * A4_BORDER;
  const interiorH = A4.height - 2 * A4_BORDER;
  const glareRows = Math.round(0.3 * interiorH);
  out['clipped30-a4'] = {
    ...a4(107).scene,
    lighting: [
      {
        kind: 'glare',
        shape: {
          type: 'rect',
          rect: {
            x0: A4_BORDER,
            y0: A4_BORDER,
            x1: A4_BORDER + interiorW,
            y1: A4_BORDER + glareRows,
          },
        },
        amount: 80,
        falloff: 1,
      },
    ],
  };

  out['patch-a4'] = {
    ...a4(108, 'basic').scene,
    marks: [{ kind: 'patch', id: 'patch', polygon: PATCH.polygon, darkness: 0.5 }],
  };
  {
    const { scene } = a4(108, 'basic');
    out['patch-join-a4'] = {
      ...scene,
      lines: [...scene.lines, line('join', PATCH.join), line('other', PATCH.other)],
      marks: [{ kind: 'patch', id: 'patch', polygon: PATCH.polygon, darkness: 0.5 }],
    };
  }

  {
    const { scene } = a4(109, 'basic');
    out['marker-3mm-a4'] = { ...scene, stroke: { width: 16, darkness: 0.5 } };
  }

  {
    const size = pageSize(8.5, 11, 'landscape');
    const { scene } = base(size, 110, (R) => headLines(R, 'basic'));
    out['multipass-hatch-letter'] = {
      ...scene,
      edits: [{ kind: 'passes', id: '*', count: 3, spacing: 0.02, jitter: 0.004 }],
      marks: [
        {
          kind: 'hatch',
          id: 'hatch',
          rect: { x0: 1.5, y0: -0.8, x1: 2.5, y1: 0.8 },
          angle: 40,
          spacing: 0.06,
        },
        {
          kind: 'stray',
          id: 'strays',
          count: 4,
          totalLength: 1.2,
          region: { x0: -3.5, y0: -2, x1: 3.5, y1: 2 },
          minDistance: 0.15,
          avoid: ['ball', 'centre', 'brow', 'jaw'],
        },
      ],
    };
  }

  {
    const size = pageSize(5.5, 8.5, 'portrait');
    const { scene } = base(size, 111, (R) => headLines(R, 'full'));
    out['blur-noise-sketch55x85'] = {
      ...scene,
      paper: { rgb: [238, 232, 222] },
      camera: { blurSigma: 1, noiseSigma: 2 },
    };
  }
  return out;
}

/** Fixture name to scene, in the order of the plan. */
export const INK_SCENES: Readonly<Record<string, RenderScene>> = build();
export const INK_SCENE_NAMES: readonly string[] = Object.keys(INK_SCENES);

const cache = new Map<string, RenderResult>();
/** Renders a fixture once per test file. */
export function renderScene(name: string): RenderResult {
  let hit = cache.get(name);
  if (!hit) {
    hit = render(INK_SCENES[name]);
    cache.set(name, hit);
  }
  return hit;
}

// ---- Golden entries and hashes (AC-EV-41) ---------------------------------------------------

/** SHA-256 of "<w>x<h>:" followed by the bytes. Keep the format of pageHash in render/golden.ts. */
function hashBytes(width: number, height: number, ...parts: Uint8Array[]): string {
  const hash = createHash('sha256');
  hash.update(`${width}x${height}:`);
  for (const p of parts) hash.update(p);
  return hash.digest('hex');
}

/** An int32 array as explicit little-endian bytes (not platform order). */
function int32LittleEndian(values: Int32Array): Uint8Array {
  const out = new Uint8Array(values.length * 4);
  const view = new DataView(out.buffer);
  for (let i = 0; i < values.length; i++) view.setInt32(i * 4, values[i], true);
  return out;
}

export function inkHash(e: InkExtraction): string {
  return hashBytes(e.width, e.height, e.ink);
}
export function skeletonHash(e: InkExtraction): string {
  return hashBytes(e.width, e.height, e.skeleton);
}
export function outerHash(e: InkExtraction): string {
  return hashBytes(
    e.width,
    e.height,
    int32LittleEndian(e.outer.dist2),
    int32LittleEndian(e.outer.nearest),
  );
}

/** The stored record of one fixture: small numbers next to the hashes, so a diff reads. */
export function goldenEntry(page: Page, e: InkExtraction): Record<string, unknown> {
  let inkPixels = 0;
  let minX = e.width;
  let minY = e.height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < e.height; y++) {
    for (let x = 0; x < e.width; x++) {
      if (e.ink[y * e.width + x] === 0) continue;
      inkPixels++;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  return {
    pageSha256: pageHash(page),
    width: e.width,
    height: e.height,
    border: e.border,
    // Keys in sorted order, as formatGoldens writes them (checkGoldens compares the JSON text).
    noise: {
      madPm: e.noise.madPm,
      medianPm: e.noise.medianPm,
      sigmaPm: e.noise.sigmaPm,
      tHigh: e.noise.tHigh,
      tLow: e.noise.tLow,
    },
    paperLevel: e.paperLevel,
    clippedPixels: e.clippedPixels,
    interiorPixels: e.interiorPixels,
    inkPixels,
    inkBBox: inkPixels === 0 ? null : [minX, minY, maxX, maxY],
    inkSha256: inkHash(e),
    skeletonLength: e.skeletonLength,
    skeletonSha256: skeletonHash(e),
    wideArea: e.wideArea,
    medianInner2: e.medianInner2,
    outerSha256: outerHash(e),
  };
}
