import { EVALUATION_CONSTANTS as K } from '../constants';
import { idiv, interiorHistogram, lowerMedianOfHistogram } from './int';
import type { InkSizes, NoiseEstimate } from './types';

/** R-EV-8: D = max(0, 1000 - floor(1000 Y / max(B, 1))) per mille. */
export function darkness(Y: Uint8Array, B: Uint8Array): Uint16Array {
  const D = new Uint16Array(Y.length);
  for (let i = 0; i < Y.length; i++) {
    const b = B[i] > 1 ? B[i] : 1;
    const d = 1000 - (((1000 * Y[i]) / b) | 0);
    D[i] = d > 0 ? d : 0;
  }
  return D;
}

/** Median, MAD and the two ink thresholds over the interior (R-EV-8). */
export function noiseEstimate(D: Uint16Array, sizes: InkSizes): NoiseEstimate {
  const { width, height, border } = sizes;
  const count = sizes.interiorWidth * sizes.interiorHeight;
  const medianPm = lowerMedianOfHistogram(interiorHistogram(D, width, height, border, 1001), count);
  const dev = new Int32Array(1001);
  for (let y = border; y < height - border; y++) {
    const row = y * width;
    for (let x = border; x < width - border; x++) {
      const d = D[row + x] - medianPm;
      dev[d < 0 ? -d : d]++;
    }
  }
  const madPm = lowerMedianOfHistogram(dev, count);
  const sigmaPm = idiv(1483 * madPm + 500, 1000);
  const k3 = K.NOISE_K * sigmaPm;
  const tLow = k3 > K.INK_T_LOW_PM ? k3 : K.INK_T_LOW_PM;
  const tHigh = tLow + 20 > K.INK_T_HIGH_PM ? tLow + 20 : K.INK_T_HIGH_PM;
  return { medianPm, madPm, sigmaPm, tLow, tHigh };
}
