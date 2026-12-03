import { darkness, noiseEstimate } from './darkness';
import { inkSizes } from './sizes';

describe('darkness (R-EV-8)', () => {
  it('maps hand values', () => {
    const Y = new Uint8Array([100, 50, 200, 5, 0]);
    const B = new Uint8Array([100, 100, 100, 0, 0]);
    expect([...darkness(Y, B)]).toEqual([0, 500, 0, 0, 1000]);
    // B = 0 is read as 1: Y = 5 -> 0, Y = 0 -> 1000.
    expect(darkness(new Uint8Array([0]), new Uint8Array([0]))[0]).toBe(1000);
  });
});

describe('noise estimate (R-EV-8)', () => {
  const W = 100;
  const H = 100;
  const sizes = inkSizes(W, H); // border 2
  const inside = (D: Uint16Array, f: (i: number) => number) => {
    let k = 0;
    for (let y = sizes.border; y < H - sizes.border; y++) {
      for (let x = sizes.border; x < W - sizes.border; x++) D[y * W + x] = f(k++);
    }
  };

  it('computes median and MAD by hand', () => {
    const D = new Uint16Array(W * H);
    // 9216 interior pixels: values cycle 0, 10, 20, 30 -> median 10 (lower), deviations 10, 0, 10, 20 -> MAD 10.
    inside(D, (k) => (k % 4) * 10);
    const n = noiseEstimate(D, sizes);
    expect(n.medianPm).toBe(10);
    expect(n.madPm).toBe(10);
    expect(n.sigmaPm).toBe(Math.floor((1483 * 10 + 500) / 1000));
  });

  it('ignores the border', () => {
    const D = new Uint16Array(W * H).fill(1000);
    inside(D, () => 0);
    expect(noiseEstimate(D, sizes).medianPm).toBe(0);
  });

  it.each([
    [16, 50, 100],
    [18, 54, 100], // sigma 17 cannot occur: 1483 * MAD steps by 1.483
    [27, 81, 101],
  ])('thresholds at sigma %i', (sigma, low, high) => {
    // Constant deviation: half the pixels at 0, half at d, MAD = d / ... pick MAD so that sigma matches.
    // Find MAD with floor((1483 MAD + 500) / 1000) = sigma, using a two-valued interior.
    let mad = 0;
    while (Math.floor((1483 * mad + 500) / 1000) < sigma) mad++;
    const D = new Uint16Array(W * H);
    // Values 0 (40 %), mad (10 %), 2 mad (50 %): median mad, deviations mad (90 %) and 0 (10 %) -> MAD mad.
    inside(D, (k) => (k % 10 < 4 ? 0 : k % 10 === 4 ? mad : 2 * mad));
    const n = noiseEstimate(D, sizes);
    expect(n.sigmaPm).toBe(sigma);
    expect(n.tLow).toBe(low);
    expect(n.tHigh).toBe(high);
  });
});
