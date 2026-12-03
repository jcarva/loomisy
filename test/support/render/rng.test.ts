import { createRng, createRngFromState, fmix32 } from './rng';

describe('seeded generator', () => {
  it('matches the xoshiro128** reference outputs for state {1, 2, 3, 4}', () => {
    // First output: rotl(2 * 5, 7) * 9 = 1280 * 9 = 11520 (by hand). The rest were traced with an
    // independent implementation of the reference C code (state words stepped as in the paper).
    const rng = createRngFromState([1, 2, 3, 4]);
    const out = Array.from({ length: 6 }, () => rng.uint32());
    expect(out).toEqual([11520, 0, 5927040, 70819200, 2031721883, 1637235492]);
  });

  it('gives the same 1000 draws for the same seed, different ones otherwise', () => {
    const draw = (seed: number) => {
      const r = createRng(seed);
      return Array.from({ length: 1000 }, () => r.uint32());
    };
    expect(draw(7)).toEqual(draw(7));
    expect(draw(7)).not.toEqual(draw(8));
  });

  it('never ends up in the all-zero state', () => {
    expect(createRngFromState([0, 0, 0, 0]).uint32()).not.toBeNaN();
    expect(fmix32(0)).toBe(0);
    expect(createRng(0).uint32()).not.toBe(0);
  });

  it('forks are independent of each other and of the parent draws', () => {
    const a = createRng(5);
    const before = a.fork('grain').uint32();
    a.uint32();
    a.uint32();
    expect(a.fork('grain').uint32()).toBe(before);
    expect(a.fork('noise').uint32()).not.toBe(before);
    expect(createRng(6).fork('grain').uint32()).not.toBe(before);
  });

  it('float() is in [0, 1), range() and int() stay in range', () => {
    const r = createRng(11);
    for (let i = 0; i < 5000; i++) {
      const f = r.float();
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThan(1);
      const x = r.range(-3, 5);
      expect(x).toBeGreaterThanOrEqual(-3);
      expect(x).toBeLessThan(5);
      const k = r.int(7);
      expect(Number.isInteger(k) && k >= 0 && k < 7).toBe(true);
    }
    expect(() => r.int(0)).toThrow(RangeError);
  });

  it('int(n) passes a chi-square test over 10 bins at p = 0.001', () => {
    const r = createRng(2024);
    const bins = new Array<number>(10).fill(0);
    const draws = 100000;
    for (let i = 0; i < draws; i++) bins[r.int(10)]++;
    const expected = draws / 10;
    const chi2 = bins.reduce((s, c) => s + (c - expected) ** 2 / expected, 0);
    expect(chi2).toBeLessThan(27.877); // df 9, p = 0.001
  });

  it('normal() has mean 0 and sigma 1 within 0.01', () => {
    const r = createRng(99);
    const n = 100000;
    let sum = 0;
    let sum2 = 0;
    for (let i = 0; i < n; i++) {
      const v = r.normal();
      sum += v;
      sum2 += v * v;
    }
    const mean = sum / n;
    const sigma = Math.sqrt(sum2 / n - mean * mean);
    expect(Math.abs(mean)).toBeLessThan(0.01);
    expect(Math.abs(sigma - 1)).toBeLessThan(0.01);
  });
});
