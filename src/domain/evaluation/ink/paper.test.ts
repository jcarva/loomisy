import { exceedsShare, micro } from './int';
import { clippedPixels, paperLevel } from './paper';
import { EVALUATION_CONSTANTS as K } from '../constants';
import { inkSizes } from './sizes';

const W = 120;
const H = 120;
const sizes = inkSizes(W, H); // border 2

describe('paper level and clipped share (R-EV-10)', () => {
  it('takes the lower median of B over the interior only', () => {
    const B = new Uint8Array(W * H).fill(200);
    // Border pixels are very different and must not count.
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (x < sizes.border || y < sizes.border || x >= W - sizes.border || y >= H - sizes.border)
          B[y * W + x] = 0;
      }
    }
    expect(paperLevel(B, sizes)).toBe(200);
  });
  it('is the lower median with two halves', () => {
    const B = new Uint8Array(W * H).fill(255);
    for (let y = sizes.border; y < sizes.border + sizes.interiorHeight / 2; y++) {
      for (let x = 0; x < W; x++) B[y * W + x] = 100;
    }
    expect(paperLevel(B, sizes)).toBe(100);
  });
  it('counts Y at the clip level inclusively', () => {
    const Y = new Uint8Array(W * H);
    Y[10 * W + 10] = K.CLIP_LEVEL - 1;
    Y[10 * W + 11] = K.CLIP_LEVEL;
    Y[10 * W + 12] = K.CLIP_LEVEL + 1;
    Y[0] = 255; // border
    expect(clippedPixels(Y, sizes)).toBe(2);
  });
  it('is over the maximum share only above it', () => {
    const interior = sizes.interiorWidth * sizes.interiorHeight;
    const limit = Math.floor(interior * 0.2); // 2691 of 13456 (20 % is 2691.2)
    expect(exceedsShare(limit, interior, micro(K.CLIP_MAX))).toBe(false);
    expect(exceedsShare(limit + 1, interior, micro(K.CLIP_MAX))).toBe(true);
  });
});
