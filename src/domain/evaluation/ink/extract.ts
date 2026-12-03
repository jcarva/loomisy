import { background } from './background';
import { darkness, noiseEstimate } from './darkness';
import { distanceField } from './distance';
import { inkMap } from './hysteresis';
import { luma } from './luma';
import { clippedPixels, paperLevel } from './paper';
import { pruneSpurs } from './prune';
import { checkPage, inkSizes } from './sizes';
import { zhangSuen } from './thin';
import type { InkExtraction, InkPage } from './types';
import { wideMarks } from './wide';

/**
 * The whole-page integer reference pipeline (R-EV-5, R-EV-6 to R-EV-12): luma, border,
 * background, noise, hysteresis ink, thinning, pruning, paper level, wide marks and the outer
 * distance field. Rule-based, pure and deterministic; the input is never written.
 */
export function extractInk(page: InkPage): InkExtraction {
  checkPage(page);
  const { width, height } = page;
  const sizes = inkSizes(width, height);
  const pixels = width * height;

  const Y = luma(page.data, pixels);
  const B = background(Y, sizes);
  const D = darkness(Y, B);
  const noise = noiseEstimate(D, sizes);
  const ink0 = inkMap(D, noise.tLow, noise.tHigh, sizes);
  const thin = zhangSuen(ink0, width, height);
  const pruned = pruneSpurs(thin, width, height, sizes);

  const inner = distanceField(ink0, width, height, false, true);
  const wide = wideMarks(ink0, pruned, inner.dist2, sizes);

  let skeletonLength = 0;
  for (let i = 0; i < pixels; i++) skeletonLength += wide.skeleton[i];
  const outer = distanceField(wide.skeleton, width, height, true);
  const medianInner2 = wide.medianInner2;

  return {
    width,
    height,
    border: sizes.border,
    ink: wide.ink,
    skeleton: wide.skeleton,
    skeletonLength,
    outer,
    medianInner2,
    wMed: medianInner2 === null ? null : 2 * Math.sqrt(medianInner2) - 1,
    wideArea: wide.wideArea,
    paperLevel: paperLevel(B, sizes),
    clippedPixels: clippedPixels(Y, sizes),
    interiorPixels: sizes.interiorWidth * sizes.interiorHeight,
    noise,
  };
}
