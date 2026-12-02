import { EVALUATION_CONSTANTS } from './constants';
import { computeScore, credit, displayScore, isPassed, scoreSummary } from './score';

const { TAU_IN, TAU_OUT, PASS_MARK } = EVALUATION_CONSTANTS;

type Line = readonly [weight: number, coverage: number];
const weightedMean = (lines: readonly Line[]): number =>
  lines.reduce((s, [w, c]) => s + w * c, 0) / lines.reduce((s, [w]) => s + w, 0);
// Test-local copy of the formula, to pin the raw (unrounded) S.
const rawS = (rc: number, pr: number): number => 100 * rc * (1 - 0.5 * (1 - pr));

describe('credit (AC-EV-1)', () => {
  it.each([
    [0, 1],
    [0.06, 1],
    [0.087, 0.7],
    [0.105, 0.5],
    [0.15, 0],
    [0.3, 0],
  ])('credit(%p) = %p', (d, expected) => {
    expect(Math.abs(credit(d) - expected)).toBeLessThan(1e-9);
  });

  it('gives no credit at infinity', () => {
    expect(credit(Infinity)).toBe(0);
  });

  it('compares with EPS at both ends', () => {
    expect(credit(TAU_IN + 0.5e-9)).toBe(1);
    expect(credit(TAU_OUT - 0.5e-9)).toBe(0);
  });

  it('stays in 0..1 and never increases with distance (sweep)', () => {
    let prev = 1;
    for (let i = 0; i <= 500; i++) {
      const c = credit(i * 0.001);
      expect(c).toBeGreaterThanOrEqual(0);
      expect(c).toBeLessThanOrEqual(1);
      expect(c).toBeLessThanOrEqual(prev);
      prev = c;
    }
  });

  it('throws on NaN and negative distances', () => {
    expect(() => credit(NaN)).toThrow(RangeError);
    expect(() => credit(-0.01)).toThrow(RangeError);
  });
});

describe('worked examples (AC-EV-2)', () => {
  const rows: {
    name: string;
    lines: readonly Line[];
    rc: number;
    pr: number;
    rawS: number;
    score: number;
    shown: number;
    passed: boolean;
  }[] = [
    {
      name: 'E1',
      lines: [
        [2, 0.98],
        [2, 0.6],
        [1, 1],
      ],
      rc: 0.832,
      pr: 0.95,
      rawS: 81.12,
      score: 81,
      shown: 80,
      passed: true,
    },
    {
      name: 'E2',
      lines: [
        [1, 1],
        [1, 1],
        [1, 0],
      ],
      rc: 2 / 3,
      pr: 0.9,
      rawS: 63.33333333333332,
      score: 63,
      shown: 60,
      passed: false,
    },
    {
      name: 'E3',
      lines: [[2, 0.75]],
      rc: 0.75,
      pr: 0.84,
      rawS: 69,
      score: 69,
      shown: 65,
      passed: false,
    },
    {
      name: 'E4',
      lines: [
        [2, 0.9],
        [2, 0.5],
      ],
      rc: 0.7,
      pr: 1,
      rawS: 70,
      score: 70,
      shown: 70,
      passed: true,
    },
    {
      name: 'E5',
      lines: [
        [2, 1],
        [2, 1],
      ],
      rc: 1,
      pr: 0.4,
      rawS: 70,
      score: 70,
      shown: 70,
      passed: true,
    },
  ];

  it.each(rows)('$name', ({ lines, rc, pr, rawS: raw, score, shown, passed }) => {
    const mean = weightedMean(lines);
    expect(Math.abs(mean - rc)).toBeLessThan(1e-12);
    // Raw S as measured with IEEE doubles; pinned so a change of evaluation order shows up.
    expect(rawS(mean, pr)).toBe(raw);
    expect(scoreSummary(mean, pr)).toStrictEqual({
      score,
      displayScore: shown,
      passed,
      passMark: 70,
    });
  });
});

describe('displayScore (AC-EV-3)', () => {
  it('holds for every integer score 0..100', () => {
    for (let s = 0; s <= 100; s++) {
      const d = displayScore(s);
      expect(d % 5).toBe(0);
      expect(d).toBeLessThanOrEqual(s);
      expect(d).toBeGreaterThan(s - 5);
      expect(d < 70).toBe(s < 70);
      expect(isPassed(s)).toBe(d >= PASS_MARK);
    }
  });

  it('isPassed validates its input like displayScore', () => {
    for (const bad of [NaN, 70.2, -1, 101]) {
      expect(() => isPassed(bad)).toThrow(RangeError);
    }
  });

  it('throws on non-integers and out-of-range scores', () => {
    expect(() => displayScore(2.5)).toThrow(RangeError);
    expect(() => displayScore(-1)).toThrow(RangeError);
    expect(() => displayScore(101)).toThrow(RangeError);
  });
});

describe('pass boundary (AC-EV-4)', () => {
  it('passes at Pr 0.39 (raw S = 69.5 exactly) and fails at 0.38', () => {
    expect(rawS(1, 0.39)).toBe(69.5);
    expect(rawS(1, 0.38)).toBe(69);
    expect(scoreSummary(1, 0.39)).toMatchObject({ score: 70, passed: true });
    expect(scoreSummary(1, 0.38)).toMatchObject({ score: 69, passed: false });
  });
});

describe('computeScore invariants', () => {
  it('is an integer in 0..100 and non-decreasing in Rc and Pr (grid)', () => {
    const n = 200;
    const prev: number[] = new Array<number>(n + 1).fill(0);
    for (let i = 0; i <= n; i++) {
      let left = 0;
      for (let j = 0; j <= n; j++) {
        const s = computeScore(i / n, j / n);
        expect(Number.isInteger(s)).toBe(true);
        expect(s).toBeGreaterThanOrEqual(0);
        expect(s).toBeLessThanOrEqual(100);
        if (j > 0) expect(s).toBeGreaterThanOrEqual(left);
        if (i > 0) expect(s).toBeGreaterThanOrEqual(prev[j] as number);
        left = s;
        prev[j] = s;
      }
    }
  });

  it('has the expected corners', () => {
    expect(computeScore(0, 0)).toBe(0);
    expect(computeScore(0, 1)).toBe(0);
    expect(computeScore(1, 1)).toBe(100);
    expect(computeScore(1, 0)).toBe(50);
  });

  it('accepts a hair over 1 and rejects bad inputs', () => {
    expect(computeScore(1 + 1e-12, 1 + 1e-12)).toBe(100);
    expect(() => computeScore(1.01, 1)).toThrow(RangeError);
    expect(() => computeScore(1, -0.01)).toThrow(RangeError);
    expect(() => computeScore(NaN, 1)).toThrow(RangeError);
    expect(() => computeScore(1, Infinity)).toThrow(RangeError);
  });
});
