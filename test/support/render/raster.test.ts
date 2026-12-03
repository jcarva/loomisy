import { fillPatch, inkPatch, strokePatch } from './raster';

const covAt = (patch: NonNullable<ReturnType<typeof strokePatch>>, x: number, y: number) =>
  patch.cov[(y - patch.y0) * patch.w + (x - patch.x0)];

describe('stroke coverage', () => {
  it('follows clamp(w/2 + 0.5 - d, 0, 1) across a horizontal 3 px stroke', () => {
    const patch = strokePatch(
      [
        { x: 5, y: 20.5 },
        { x: 35, y: 20.5 },
      ],
      false,
      3,
      40,
      40,
    )!;
    // Pixel row y has its centre at y + 0.5, so d = |y - 20|.
    for (let y = 16; y <= 24; y++) {
      const expected = Math.min(Math.max(3 / 2 + 0.5 - Math.abs(y - 20), 0), 1);
      expect(covAt(patch, 20, y) ?? 0).toBeCloseTo(expected, 12);
    }
  });

  it('does not make a joint or a closed seam darker', () => {
    const joint = strokePatch(
      [
        { x: 5, y: 20 },
        { x: 20, y: 20 },
        { x: 35, y: 20 },
      ],
      false,
      3,
      40,
      40,
    )!;
    const plain = strokePatch(
      [
        { x: 5, y: 20 },
        { x: 35, y: 20 },
      ],
      false,
      3,
      40,
      40,
    )!;
    expect(Array.from(joint.cov)).toEqual(Array.from(plain.cov));
  });

  it('is multiplicative between lines: a crossing is darker than either line', () => {
    const t = new Float64Array(40 * 40).fill(1);
    const h = strokePatch(
      [
        { x: 5, y: 20.5 },
        { x: 35, y: 20.5 },
      ],
      false,
      3,
      40,
      40,
    )!;
    const v = strokePatch(
      [
        { x: 20.5, y: 5 },
        { x: 20.5, y: 35 },
      ],
      false,
      3,
      40,
      40,
    )!;
    inkPatch(t, 40, h, 0.5);
    inkPatch(t, 40, v, 0.5);
    expect(t[20 * 40 + 10]).toBeCloseTo(0.5, 12);
    expect(t[10 * 40 + 20]).toBeCloseTo(0.5, 12);
    expect(t[20 * 40 + 20]).toBeCloseTo(0.25, 12);
  });

  it('returns null for a stroke that is off the page', () => {
    expect(
      strokePatch(
        [
          { x: -50, y: -50 },
          { x: -40, y: -50 },
        ],
        false,
        3,
        40,
        40,
      ),
    ).toBeNull();
  });
});

describe('fill', () => {
  it('gives the exact area for a half-pixel-aligned square', () => {
    const patch = fillPatch(
      [
        { x: 2.5, y: 2.5 },
        { x: 12.5, y: 2.5 },
        { x: 12.5, y: 12.5 },
        { x: 2.5, y: 12.5 },
      ],
      20,
      20,
    )!;
    const area = Array.from(patch.cov).reduce((s, c) => s + c, 0);
    expect(area).toBe(100);
  });

  it('uses the even-odd rule: a bow tie fills its two lobes', () => {
    const bow = [
      { x: 0, y: 0 },
      { x: 10, y: 10 },
      { x: 10, y: 0 },
      { x: 0, y: 10 },
    ];
    const patch = fillPatch(bow, 10, 10)!;
    const area = Array.from(patch.cov).reduce((s, c) => s + c, 0);
    expect(area).toBeCloseTo(50, 0);
  });
});
