import { EVALUATION_CONSTANTS as K } from '../constants';
import { idiv, micro } from './int';
import type { InkPage, InkSizes } from './types';

const MILLION = 1_000_000;
export const MIN_SHORT_SIDE = 100;
/** R-EV-55: the long side of a working page. Keeps every product below 2^53. */
export const MAX_LONG_SIDE = 1600;

/** Throws RangeError unless both sides are integers, the short side >= 100 and the long <= 1600. */
export function checkSize(width: number, height: number): void {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new RangeError('page width and height must be positive integers');
  }
  if (Math.min(width, height) < MIN_SHORT_SIDE) {
    throw new RangeError(`page short side must be at least ${MIN_SHORT_SIDE} px`);
  }
  if (Math.max(width, height) > MAX_LONG_SIDE) {
    throw new RangeError(`page long side must be at most ${MAX_LONG_SIDE} px`);
  }
}

/** Throws RangeError when the page cannot be processed. */
export function checkPage(page: InkPage): void {
  const { width, height, data } = page;
  checkSize(width, height);
  if (data.length !== width * height * 4) {
    throw new RangeError('page data length must be width * height * 4');
  }
}

/** Derived sizes, all integer (R-EV-5, readings R1, R2, R5, R7, R8). */
export function inkSizes(width: number, height: number): InkSizes {
  checkSize(width, height);
  const short = Math.min(width, height);
  const border = idiv(micro(K.BORDER_FRAC) * short + MILLION / 2, MILLION);
  if (border < 1) throw new RangeError('border must be at least 1 px');
  // Odd integer nearest to BG_WINDOW_FRAC * short; a tie goes to the lower odd number.
  const window = 2 * idiv(micro(K.BG_WINDOW_FRAC) * short + 2 * MILLION - 1, 2 * MILLION) - 1;
  const speckLimit = micro(K.SPECK_FRAC) * short;
  const spurLimit = micro(K.SPUR_FRAC) * short;
  const floorLimit = micro(K.WIDE_FLOOR_FRAC) * short;
  // wide by the floor arm: 4 d 10^12 > (floorLimit + 10^6)^2
  // With short <= 1600, floorSquared is about 1.1e15, below 2^53 (asserted below).
  const floorSquared = (floorLimit + MILLION) * (floorLimit + MILLION);
  if (!Number.isSafeInteger(floorSquared)) throw new RangeError('wide floor out of range');
  return {
    width,
    height,
    short,
    border,
    window,
    preblur: K.PREBLUR,
    speckMax: idiv(speckLimit - 1, MILLION),
    spurMax: idiv(spurLimit - 1, MILLION),
    wideFloorD: idiv(floorSquared, 4 * MILLION * MILLION) + 1,
    inkMinLimit: micro(K.INK_MIN_FRAC) * short,
    interiorWidth: width - 2 * border,
    interiorHeight: height - 2 * border,
  };
}
