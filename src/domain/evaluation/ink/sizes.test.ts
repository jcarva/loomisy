import { EVALUATION_CONSTANTS as K } from '../constants';
import { pageSize } from '../../../../test/support/render';
import { checkPage, checkSize, inkSizes } from './sizes';

describe('derived sizes (section 17.2 on the ADR-0007 pages)', () => {
  // short, border, W, speckMax, spurMax, wideFloorD, NO_DRAWING when skeleton <=, interior
  const table: [string, number, number, number, number, number, number, number, number, number][] =
    [
      ['A4', 210, 297, 23, 57, 6, 5, 140, 113, 1085 * 1554],
      ['A5', 148, 210, 23, 57, 6, 5, 139, 112, 1082 * 1554],
      ['Letter', 215.9, 279.4, 25, 61, 7, 6, 166, 123, 1186 * 1550],
      ['9 x 12 in', 228.6, 304.8, 24, 59, 7, 5, 157, 119, 1152 * 1552],
      ['5.5 x 8.5 in', 139.7, 215.9, 21, 51, 6, 5, 118, 103, 993 * 1558],
    ];
  it.each(table)('%s', (_n, sm, lm, border, W, speck, spur, floorD, noDrawing, interior) => {
    for (const orientation of ['portrait', 'landscape'] as const) {
      const { width, height } = pageSize(sm, lm, orientation);
      const s = inkSizes(width, height);
      expect(s.border).toBe(border);
      expect(s.window).toBe(W);
      expect(s.speckMax).toBe(speck);
      expect(s.spurMax).toBe(spur);
      expect(s.wideFloorD).toBe(floorD);
      // Skeleton length is too short when length * 10^6 < inkMinLimit.
      let longest = 0;
      while ((longest + 1) * 1_000_000 < s.inkMinLimit) longest++;
      expect(longest).toBe(noDrawing);
      expect(s.interiorWidth * s.interiorHeight).toBe(interior);
    }
  });

  it('chooses the odd window nearest to 5 % of the short side, a tie to the lower', () => {
    const windowFor = (short: number) => inkSizes(short, short + 100).window;
    // 5 % of the short side: 1131 -> 56.55, 1128 -> 56.4, 1200 -> 60.0, 1236 -> 61.8, 1035 -> 51.75
    expect(windowFor(1131)).toBe(57);
    expect(windowFor(1128)).toBe(57);
    expect(windowFor(1200)).toBe(59);
    expect(windowFor(1236)).toBe(61);
    expect(windowFor(1035)).toBe(51);
  });

  it('throws RangeError on an invalid page', () => {
    expect(() => inkSizes(100.5, 200)).toThrow(RangeError);
    expect(() => inkSizes(0, 200)).toThrow(RangeError);
    expect(() => inkSizes(99, 400)).toThrow(RangeError);
    expect(() => checkPage({ width: 100, height: 100, data: new Uint8Array(10) })).toThrow(
      RangeError,
    );
    expect(() => checkPage({ width: 100, height: 100, data: new Uint8Array(40000) })).not.toThrow();
  });

  it('limits the long side to 1600 px and the short side to 100 px (R-EV-55)', () => {
    // blocked
    expect(() => inkSizes(1601, 1200)).toThrow(RangeError);
    expect(() => inkSizes(1200, 1601)).toThrow(RangeError);
    expect(() => checkSize(1601, 1200)).toThrow(RangeError);
    expect(() => checkPage({ width: 1601, height: 100, data: new Uint8Array(1601 * 400) })).toThrow(
      RangeError,
    );
    expect(() => checkSize(99, 1000)).toThrow(RangeError);
    expect(() => checkSize(1000.5, 1000)).toThrow(RangeError);
    // allowed
    expect(() => checkSize(1600, 1131)).not.toThrow();
    expect(() => checkSize(100, 1600)).not.toThrow();
    expect(inkSizes(1131, 1600).wideFloorD).toBe(140);
  });

  it('keeps the border at 1 px or more', () => {
    // The smallest allowed page still gets a border; BORDER_FRAC * 100 rounds to at least 1.
    expect(inkSizes(100, 100).border).toBeGreaterThanOrEqual(1);
  });

  it('relies on integer constants', () => {
    for (const v of [
      K.INK_T_HIGH_PM,
      K.INK_T_LOW_PM,
      K.NOISE_K,
      K.PREBLUR,
      K.CLIP_LEVEL,
      K.PAPER_MIN,
      K.WIDE_REL,
    ]) {
      expect(Number.isInteger(v)).toBe(true);
    }
    expect(K.PREBLUR % 2).toBe(1);
  });
});
