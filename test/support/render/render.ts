import { floor, sqrt } from './math';
import { placeOnPage } from '../../../src/domain/evaluation';
import { boxBlur } from './camera';
import { applyEdits, type Entry } from './edits';
import { IDENTITY, affineApply, affineCompose, rotation, scaling, translation } from './geometry';
import { applyLighting } from './lighting';
import { hatchLines, strayLines } from './marks';
import { createRng } from './rng';
import { erasePatch, fillPatch, inkPatch, strokePatch } from './raster';
import type {
  Affine,
  Lighting,
  Page,
  Placement,
  RenderResult,
  RenderScene,
  RenderTruth,
  StrokeSpec,
  TruthPolyline,
  Vec2,
} from './types';

export const RENDERER_VERSION = 1;
/**
 * Written into every result so a bundle that contains this module contains this literal.
 * The bundle check (scripts/export-check.mjs) catches the renderer through render()/index only;
 * the lint zone (eslint.config.js) and the text scan (isolation.test.ts) guard the other modules.
 */
export const RENDERER_SENTINEL = 'loomisy-test-renderer';

const MIN_WIDTH = 0.5;
const MIN_BLUR_SIGMA = 0.6;

function check(condition: boolean, message: string): void {
  if (!condition) throw new RangeError(`render: ${message}`);
}

function assertFinite(value: unknown, path: string): void {
  if (typeof value === 'number') check(Number.isFinite(value), `${path} must be finite`);
  else if (Array.isArray(value)) value.forEach((v, i) => assertFinite(v, `${path}[${i}]`));
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) assertFinite(v, `${path}.${k}`);
  }
}

function checkStroke(spec: StrokeSpec, name: string): void {
  check(spec.width >= MIN_WIDTH, `${name}.width must be >= ${MIN_WIDTH} px`);
  check(spec.darkness >= 0 && spec.darkness <= 1, `${name}.darkness must be in [0, 1]`);
}

function checkLighting(item: Lighting, name: string): void {
  if (item.kind === 'gradient') {
    check(item.direction.x !== 0 || item.direction.y !== 0, `${name}.direction must not be zero`);
  } else if (item.kind === 'shadow') {
    check(item.strength >= 0 && item.strength <= 1, `${name}.strength must be in [0, 1]`);
    if (item.shape.type === 'halfplane') {
      const { x, y } = item.shape.normal;
      check(x !== 0 || y !== 0, `${name}.normal must not be zero`);
    } else {
      // The edge blur uses sigma = edge / 2, so edges below 2 * MIN_BLUR_SIGMA are not meaningful.
      check(
        item.edge === 0 || item.edge >= 2 * MIN_BLUR_SIGMA,
        `${name}.edge must be 0 or >= ${2 * MIN_BLUR_SIGMA}`,
      );
    }
  } else if (item.shape.type === 'ellipse') {
    check(item.shape.rx > 0 && item.shape.ry > 0, `${name}.rx and ry must be > 0`);
  }
}

function validate(scene: RenderScene): void {
  assertFinite(scene, 'scene');
  const { width, height } = scene.size;
  check(Number.isInteger(width) && width > 0, 'size.width must be a positive integer');
  check(Number.isInteger(height) && height > 0, 'size.height must be a positive integer');
  check(
    Number.isInteger(scene.seed) && scene.seed >= 0 && scene.seed <= 0xffffffff,
    'seed must be a uint32',
  );
  checkStroke(scene.stroke, 'stroke');
  for (const [role, spec] of Object.entries(scene.strokeByRole ?? {})) {
    if (spec) checkStroke(spec, `strokeByRole.${role}`);
  }
  const ids = new Set<string>();
  for (const line of scene.lines) {
    check(!ids.has(line.id), `duplicate id: ${line.id}`);
    ids.add(line.id);
    check(line.points.length >= 1, `line ${line.id} has no points`);
  }
  for (const mark of scene.marks ?? []) {
    check(!ids.has(mark.id), `duplicate id: ${mark.id}`);
    ids.add(mark.id);
    if (mark.kind === 'patch')
      check(mark.darkness >= 0 && mark.darkness <= 1, `${mark.id}.darkness must be in [0, 1]`);
    else if (mark.stroke) checkStroke(mark.stroke, `${mark.id}.stroke`);
    if (mark.kind === 'hatch') check(mark.spacing > 0, `${mark.id}.spacing must be > 0`);
    if (mark.kind === 'stray') check(mark.count >= 1, `${mark.id}.count must be >= 1`);
  }
  const drawing = scene.drawing;
  if (drawing) check(drawing.R > 0, 'drawing.R must be > 0');
  check((scene.photo?.scale ?? 1) > 0, 'photo.scale must be > 0');
  const turns = scene.photo?.turns ?? 0;
  check(turns === 0 || turns === 1 || turns === 2 || turns === 3, 'photo.turns must be 0..3');
  const an = scene.photo?.anisotropy;
  if (an) check(an.sx > 0 && an.sy > 0, 'photo.anisotropy must be > 0');
  const camera = scene.camera;
  check(
    (camera?.blurSigma ?? 0) >= 0 && (camera?.noiseSigma ?? 0) >= 0,
    'camera sigmas must be >= 0',
  );
  check((scene.paper?.grainSigma ?? 0) >= 0, 'paper.grainSigma must be >= 0');
  // The box blur approximates sigma with odd box sizes; below about 0.6 px it is not meaningful.
  const blur = camera?.blurSigma ?? 0;
  check(blur === 0 || blur >= MIN_BLUR_SIGMA, `camera.blurSigma must be 0 or >= ${MIN_BLUR_SIGMA}`);
  for (const [i, item] of (scene.lighting ?? []).entries()) checkLighting(item, `lighting[${i}]`);
  scene.erase?.forEach((e, i) => {
    const residual = e.residual ?? 0;
    check(residual >= 0 && residual <= 1, `erase[${i}].residual must be in [0, 1]`);
  });
  const edits = scene.edits ?? [];
  edits.forEach((edit, i) => {
    if (edit.kind === 'passes')
      check(
        Number.isInteger(edit.count) && edit.count >= 1,
        `edits[${i}].count must be an integer >= 1`,
      );
    if (edit.kind === 'partial')
      check(edit.fraction >= 0 && edit.fraction <= 1, `edits[${i}].fraction must be in [0, 1]`);
  });
}

function turnAffine(turns: number, w: number, h: number): Affine {
  if (turns === 1) return [0, 1, -1, 0, h, 0];
  if (turns === 2) return [-1, 0, 0, -1, w, h];
  if (turns === 3) return [0, -1, 1, 0, 0, w];
  return IDENTITY;
}

/** Quarter turns clockwise as an exact permutation of a row-major buffer. */
export function turnBuffer<T extends Uint8Array | Float64Array>(
  src: T,
  w: number,
  h: number,
  channels: number,
  turns: number,
): { data: T; width: number; height: number } {
  if (turns === 0) return { data: src, width: w, height: h };
  const dst = new (src.constructor as new (n: number) => T)(src.length);
  const nw = turns === 2 ? w : h;
  const nh = turns === 2 ? h : w;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = turns === 1 ? h - 1 - y : turns === 2 ? w - 1 - x : y;
      const ny = turns === 1 ? x : turns === 2 ? h - 1 - y : w - 1 - x;
      const from = (y * w + x) * channels;
      const to = (ny * nw + nx) * channels;
      for (let c = 0; c < channels; c++) dst[to + c] = src[from + c];
    }
  }
  return { data: dst, width: nw, height: nh };
}

function mapEntries(entries: readonly Entry[], map: (p: Vec2) => Vec2): TruthPolyline[] {
  return entries.map((e) => ({ points: e.points.map(map), closed: e.closed }));
}

export function render(scene: RenderScene): RenderResult {
  validate(scene);
  const { width, height } = scene.size;
  const rng = createRng(scene.seed);
  const drawing = scene.drawing ?? { C: { x: 0, y: 0 }, R: 1, lean: 0 };
  const photo = {
    rotation: scene.photo?.rotation ?? 0,
    scale: scene.photo?.scale ?? 1,
    tx: scene.photo?.tx ?? 0,
    ty: scene.photo?.ty ?? 0,
    sx: scene.photo?.anisotropy?.sx ?? 1,
    sy: scene.photo?.anisotropy?.sy ?? 1,
    turns: scene.photo?.turns ?? 0,
  };

  // Paper px -> page px (pre-turn): similarity about the page centre, then anisotropy about it.
  const centre = { x: width / 2, y: height / 2 };
  const about = (m: Affine): Affine =>
    affineCompose(
      translation(centre.x, centre.y),
      affineCompose(m, translation(-centre.x, -centre.y)),
    );
  const similarity = affineCompose(
    translation(photo.tx, photo.ty),
    about(affineCompose(scaling(photo.scale, photo.scale), rotation(photo.rotation))),
  );
  const preTurn = affineCompose(about(scaling(photo.sx, photo.sy)), similarity);
  const paperToPage = affineCompose(turnAffine(photo.turns, width, height), preTurn);

  const toPaper = (q: Vec2): Vec2 =>
    placeOnPage({ C: drawing.C, R: drawing.R, phi: 0, delta: drawing.lean }, q);
  const toPre = (q: Vec2): Vec2 => affineApply(preTurn, toPaper(q));
  const toFinal = (q: Vec2): Vec2 => affineApply(paperToPage, toPaper(q));
  const widthScale = photo.scale * sqrt(photo.sx * photo.sy);

  const lineEntries = applyEdits(scene.lines, scene.edits ?? [], rng);
  const markEntries = new Map<string, Entry[]>();
  const marks = scene.marks ?? [];
  for (const mark of marks) {
    if (mark.kind === 'stray')
      markEntries.set(mark.id, strayLines(mark, lineEntries, rng.fork(`stray:${mark.id}`)));
    else if (mark.kind === 'hatch') markEntries.set(mark.id, hatchLines(mark));
  }

  // Paper field.
  const rgb = scene.paper?.rgb ?? [235, 235, 235];
  const grey = (rgb[0] + rgb[1] + rgb[2]) / 3;
  const n = width * height;
  const paper = new Float64Array(n).fill(grey);
  const grain = scene.paper?.grainSigma ?? 0;
  if (grain > 0) {
    const g = rng.fork('grain');
    for (let i = 0; i < n; i++) paper[i] += grain * g.normal();
  }

  // Ink: strokes, marks, fills, then erasures.
  const ink = new Float64Array(n).fill(1);
  const strokeWidths: Record<string, number> = {};
  const drawEntries = (id: string, entries: readonly Entry[], spec: StrokeSpec) => {
    const w = spec.width * widthScale;
    strokeWidths[id] = w;
    for (const e of entries) {
      const patch = strokePatch(e.points.map(toPre), e.closed, w, width, height);
      if (patch) inkPatch(ink, width, patch, spec.darkness);
    }
  };
  for (const line of scene.lines) {
    drawEntries(
      line.id,
      lineEntries.get(line.id) ?? [],
      scene.strokeByRole?.[line.role] ?? scene.stroke,
    );
  }
  const patchMasks: Record<string, Uint8Array> = {};
  for (const mark of marks) {
    if (mark.kind === 'patch') {
      const patch = fillPatch(mark.polygon.map(toPre), width, height);
      const mask = new Uint8Array(n);
      if (patch) {
        inkPatch(ink, width, patch, mark.darkness);
        for (let y = 0; y < patch.h; y++) {
          for (let x = 0; x < patch.w; x++) {
            if (patch.cov[y * patch.w + x] >= 0.5) mask[(patch.y0 + y) * width + patch.x0 + x] = 1;
          }
        }
      }
      patchMasks[mark.id] = mask;
    } else {
      drawEntries(mark.id, markEntries.get(mark.id) ?? [], mark.stroke ?? scene.stroke);
    }
  }
  for (const e of scene.erase ?? []) {
    const patch = fillPatch(e.polygon.map(toPre), width, height);
    if (patch) erasePatch(ink, width, patch, e.residual ?? 0);
  }

  // Page value field: paper x ink, lighting, blur.
  const value = new Float64Array(n);
  for (let i = 0; i < n; i++) value[i] = paper[i] * ink[i];
  applyLighting(value, width, height, scene.lighting ?? []);
  boxBlur(value, width, height, scene.camera?.blurSigma ?? 0);

  // Colour, sensor noise, quantisation.
  const noise = scene.camera?.noiseSigma ?? 0;
  const noiseRng = rng.fork('noise');
  const scale = [rgb[0] / grey, rgb[1] / grey, rgb[2] / grey];
  const pixels = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) {
      let v = scale[c] * value[i];
      if (noise > 0) v += noise * noiseRng.normal();
      v = floor(v + 0.5);
      pixels[i * 4 + c] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
    pixels[i * 4 + 3] = 255;
  }
  const turned = turnBuffer(pixels, width, height, 4, photo.turns);
  const page: Page = { width: turned.width, height: turned.height, data: turned.data };

  // Truth.
  const lines: Record<string, TruthPolyline[]> = {};
  for (const line of scene.lines)
    lines[line.id] = mapEntries(lineEntries.get(line.id) ?? [], toFinal);
  const markLines: Record<string, TruthPolyline[]> = {};
  for (const [id, entries] of markEntries) markLines[id] = mapEntries(entries, toFinal);
  const markAreas: RenderTruth['markAreas'] = {};
  for (const [id, mask] of Object.entries(patchMasks)) {
    const turnedMask = turnBuffer(mask, width, height, 1, photo.turns).data;
    let area = 0;
    for (let i = 0; i < turnedMask.length; i++) area += turnedMask[i];
    markAreas[id] = { area, mask: turnedMask };
  }
  const isSimilarity = photo.sx === photo.sy;
  const placement: Placement | null = isSimilarity
    ? {
        C: affineApply(paperToPage, drawing.C),
        R: photo.scale * photo.sx * drawing.R,
        phi: photo.rotation + 90 * photo.turns,
        delta: drawing.lean,
      }
    : null;
  return {
    page,
    truth: {
      renderer: RENDERER_SENTINEL,
      version: RENDERER_VERSION,
      paperToPage,
      placement,
      lines,
      markLines,
      markAreas,
      strokeWidths,
    },
  };
}
