import * as fc from 'fast-check';

import { blendOver, contrastRatio, parseHex, relativeLuminance, toHex } from './color';

const rgb24 = fc
  .integer({ min: 0, max: 0xffffff })
  .map((n) => toHex([n >> 16, (n >> 8) & 255, n & 255]));
const grey = (level: number) => toHex([level, level, level]);

describe('contrast formula (R-DS-10)', () => {
  it('matches published reference values', () => {
    expect(contrastRatio('#767676', '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#767676', '#FFFFFF')).toBeCloseTo(4.54, 2);
    expect(contrastRatio('#595959', '#FFFFFF')).toBeCloseTo(7.0, 2);
    expect(Math.abs(contrastRatio('#000000', '#FFFFFF') - 21)).toBeLessThan(1e-12);
  });

  it('has luminance 1 for white and 0 for black', () => {
    expect(relativeLuminance('#FFFFFF')).toBeCloseTo(1, 12);
    expect(relativeLuminance('#000000')).toBe(0);
  });

  it('switches branch at the linearisation threshold', () => {
    // 10/255 = 0.0392 <= 0.04045: linear branch. 11/255 = 0.0431 > 0.04045: power branch.
    expect(relativeLuminance('#0A0A0A')).toBeCloseTo(10 / 255 / 12.92, 12);
    expect(relativeLuminance('#0B0B0B')).toBeCloseTo(Math.pow((11 / 255 + 0.055) / 1.055, 2.4), 12);
  });

  it('is symmetric, within 1..21, and 1 for equal colours (property)', () => {
    fc.assert(
      fc.property(rgb24, rgb24, (a, b) => {
        const ratio = contrastRatio(a, b);
        return (
          ratio === contrastRatio(b, a) && ratio >= 1 && ratio <= 21 && contrastRatio(a, a) === 1
        );
      }),
    );
  });

  it('has strictly increasing luminance in the grey level (property)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 254 }), (level) => {
        return relativeLuminance(grey(level)) < relativeLuminance(grey(level + 1));
      }),
    );
  });
});

describe('parseHex and toHex', () => {
  it('round-trips and emits upper case', () => {
    expect(parseHex('#6a3fd0')).toEqual([106, 63, 208]);
    expect(toHex(parseHex('#6a3fd0'))).toBe('#6A3FD0');
    fc.assert(fc.property(rgb24, (c) => toHex(parseHex(c)) === c));
  });

  it.each(['#FFF', 'FFFFFF', '#GGGGGG', '#FFFFFFFF', ''])('rejects %j', (bad) => {
    expect(() => parseHex(bad)).toThrow();
  });
});

describe('blendOver (R-DS-14 item 1)', () => {
  it('reproduces the dim-layer ends, rounding to the nearest channel', () => {
    expect(blendOver('#FFFFFF', 0.65, '#000000')).toBe('#A6A6A6');
    expect(blendOver('#000000', 0.6, '#FFFFFF')).toBe('#666666');
    expect(blendOver('#FFFFFF', 0.65, '#FFFFFF')).toBe('#FFFFFF');
    expect(blendOver('#000000', 0.6, '#000000')).toBe('#000000');
  });

  it('returns the base at alpha 0 and the top at alpha 1', () => {
    expect(blendOver('#6A3FD0', 0, '#123456')).toBe('#123456');
    expect(blendOver('#6A3FD0', 1, '#123456')).toBe('#6A3FD0');
  });

  it('keeps every channel between the two inputs (property)', () => {
    fc.assert(
      fc.property(rgb24, rgb24, fc.double({ min: 0, max: 1, noNaN: true }), (top, base, alpha) => {
        const t = parseHex(top);
        const b = parseHex(base);
        const r = parseHex(blendOver(top, alpha, base));
        return [0, 1, 2].every((i) => r[i] >= Math.min(t[i], b[i]) && r[i] <= Math.max(t[i], b[i]));
      }),
    );
  });
});

describe('input validation', () => {
  it('blendOver throws RangeError for alpha outside [0, 1] or NaN', () => {
    for (const alpha of [-0.1, 1.1, Number.NaN]) {
      expect(() => blendOver('#000000', alpha, '#FFFFFF')).toThrow(RangeError);
    }
  });

  it('toHex rejects channels that are not integers in 0..255', () => {
    for (const bad of [-1, 256, 1.5, Number.NaN]) {
      expect(() => toHex([bad, 0, 0])).toThrow(RangeError);
    }
  });
});
