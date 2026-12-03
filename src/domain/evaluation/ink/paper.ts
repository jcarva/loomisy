import { EVALUATION_CONSTANTS as K } from '../constants';
import { interiorHistogram, lowerMedianOfHistogram } from './int';
import type { InkSizes } from './types';

/** R-EV-10: lower median of B over the interior. */
export function paperLevel(B: Uint8Array, sizes: InkSizes): number {
  const hist = interiorHistogram(B, sizes.width, sizes.height, sizes.border, 256);
  return lowerMedianOfHistogram(hist, sizes.interiorWidth * sizes.interiorHeight);
}

/** R-EV-10: interior pixels with Y >= CLIP_LEVEL. */
export function clippedPixels(Y: Uint8Array, sizes: InkSizes): number {
  const { width, height, border } = sizes;
  let count = 0;
  for (let y = border; y < height - border; y++) {
    const row = y * width;
    for (let x = border; x < width - border; x++) if (Y[row + x] >= K.CLIP_LEVEL) count++;
  }
  return count;
}
