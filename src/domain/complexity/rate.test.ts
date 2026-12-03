import { modelOf } from '../../../test/support/complexity/model';
import { PITCH_MAX, ROLL_MAX, YAW_MAX } from '../construction';
import type { LoomisModel } from '../construction';
import { EPS } from '../math/eps';
import { roundTo } from '../math/round';
import { COMPLEXITY_VERSION } from './constants';
import { chooseReasons, rateComplexity } from './rate';

const K = 'complexity.reason.';

describe('AC-CX-1: front view', () => {
  it('rates (0, 0, 0) as the easiest accepted photo', () => {
    const r = rateComplexity(modelOf({}));
    expect(r.version).toBe(COMPLEXITY_VERSION);
    expect(r.score).toBe(0);
    expect(r.tier).toBe('easy');
    expect(r.tierKey).toBe('complexity.tier.easy');
    expect(r.basePoints).toBe(10);
    expect(r.reasons).toEqual([`${K}none`]);
    expect(r.factors.map((f) => f.id)).toEqual(['turn', 'tilt', 'roll', 'combined']);
    for (const f of r.factors) {
      expect(Object.is(f.value, 0)).toBe(true);
      expect(Object.is(f.contribution, 0)).toBe(true);
    }
  });
});

describe('AC-CX-2: worked examples', () => {
  it.each([
    [0, 0, 0, 0, 'easy', 10, ['none'], [0, 0, 0, 0]],
    [45, 0, 0, 50, 'medium', 20, ['turn'], [1, 0, 0, 0]],
    [0, -20, 0, 30, 'easy', 16, ['tilt'], [0, 1, 0, 0]],
    [0, 0, 20, 10, 'easy', 12, ['roll'], [0, 0, 1, 0]],
    [30, 10, 5, 54, 'medium', 21, ['combined'], [0.6667, 0.5, 0.25, 0.3333]],
    [45, 8, 0, 66, 'medium', 23, ['combined'], [1, 0.4, 0, 0.4]],
    [45, 8.5, 0, 67, 'hard', 23, ['combined'], [1, 0.425, 0, 0.425]],
    [-45, 20, 0, 90, 'hard', 28, ['combined'], [1, 1, 0, 1]],
    [45, 20, 20, 100, 'hard', 30, ['combined'], [1, 1, 1, 1]],
  ])('(%p, %p, %p) scores %p', (yaw, pitch, roll, score, tier, base, reasons, values) => {
    const r = rateComplexity(modelOf({ yaw, pitch, roll }));
    expect(r.score).toBe(score);
    expect(r.tier).toBe(tier);
    expect(r.basePoints).toBe(base);
    expect(r.reasons).toEqual(reasons.map((x) => `${K}${x}`));
    r.factors.forEach((f, i) => expect(f.value).toBeCloseTo(values[i] as number, 4));
  });
});

describe('AC-CX-3: every limit at once', () => {
  const signs = [1, -1];
  const cases = signs.flatMap((a) => signs.flatMap((b) => signs.map((c) => [a, b, c] as const)));
  it.each(cases)('signs (%p, %p, %p) give 100, hard, 30', (a, b, c) => {
    const r = rateComplexity(modelOf({ yaw: a * 45, pitch: b * 20, roll: c * 20 }));
    expect([r.score, r.tier, r.basePoints]).toEqual([100, 'hard', 30]);
  });
});

describe('AC-CX-4: boundary poses', () => {
  it.each([
    ['yaw', { yaw: YAW_MAX }, (d: number) => ({ yaw: YAW_MAX + d })],
    ['pitch', { pitch: PITCH_MAX }, (d: number) => ({ pitch: PITCH_MAX + d })],
    ['roll', { roll: ROLL_MAX }, (d: number) => ({ roll: ROLL_MAX + d })],
  ])('%s just beyond the limit equals the limit', (_name, atLimit, beyond) => {
    const base = rateComplexity(modelOf(atLimit));
    expect(rateComplexity(modelOf(beyond(1e-10)))).toEqual(base);
    expect(rateComplexity(modelOf(beyond(EPS)))).toEqual(base);
    expect(base.factors.some((f) => f.value === 1)).toBe(true);
  });
});

describe('AC-CX-5: symmetry', () => {
  it('rates a pose and its mirror alike', () => {
    expect(rateComplexity(modelOf({ yaw: 30, pitch: 10, roll: 5 }))).toEqual(
      rateComplexity(modelOf({ yaw: -30, pitch: 10, roll: -5 })),
    );
    expect(rateComplexity(modelOf({ pitch: 10 }))).toEqual(rateComplexity(modelOf({ pitch: -10 })));
  });
  it('treats -0 like 0', () => {
    expect(rateComplexity(modelOf({ yaw: -0, pitch: -0, roll: -0 }))).toEqual(
      rateComplexity(modelOf({})),
    );
  });
});

describe('AC-CX-8: other model fields are not read', () => {
  it('ignores frame, proportions, jaw, residual and mode', () => {
    const pose = { yaw: 20, pitch: -7, roll: 4 };
    const a = rateComplexity(modelOf(pose));
    const other: Partial<LoomisModel> = {
      frame: { c: { x: 10, y: 20 }, r: 99, roll: 4 },
      tH: 0.5,
      tN: 0.8,
      tC: 0.55,
      wC: 0.7,
      jaw: { y: -0.9, z: -0.3 },
      residual: 0.14,
      proportionMode: 'ideal',
    };
    expect(rateComplexity(modelOf(pose, other))).toEqual(a);
  });
});

describe('AC-CX-9: tier edges', () => {
  it.each([
    [{ yaw: 29.7 }, 33, 'easy'],
    [{ yaw: 30.6 }, 34, 'medium'],
    [{ yaw: 45, pitch: 8 }, 66, 'medium'],
    [{ yaw: 45, pitch: 8.5 }, 67, 'hard'],
  ])('%j scores %p (%p)', (pose, score, tier) => {
    const r = rateComplexity(modelOf(pose));
    expect([r.score, r.tier]).toEqual([score, tier]);
  });
});

describe('AC-CX-10: determinism', () => {
  it('gives equal output for the same frozen model and leaves it unchanged', () => {
    const m = modelOf({ yaw: 12, pitch: 3, roll: -2 });
    const copy = JSON.stringify(m);
    Object.freeze(m);
    Object.freeze(m.frame);
    Object.freeze(m.frame.c);
    Object.freeze(m.jaw);
    const a = rateComplexity(m);
    const b = rateComplexity(m);
    expect(a).toEqual(b);
    expect(a.version).toBe(b.version);
    expect(JSON.stringify(m)).toBe(copy);
  });
});

describe('AC-CX-11: invalid input', () => {
  const bad = [NaN, Infinity, -Infinity];
  it.each(bad)('throws for %p in yaw, pitch and roll', (v) => {
    for (const field of ['yaw', 'pitch', 'roll']) {
      const run = () => rateComplexity(modelOf({ [field]: v }));
      expect(run).toThrow(RangeError);
      expect(run).toThrow(new RegExp(`^${field} is not a finite number$`));
    }
  });
  it.each([
    ['yaw', 45 + 1e-6],
    ['yaw', -(45 + 1e-6)],
    ['pitch', 20 + 1e-6],
    ['pitch', -(20 + 1e-6)],
    ['roll', 20 + 1e-6],
    ['roll', -(20 + 1e-6)],
  ])('throws for %s = %p without printing the value', (field, v) => {
    const run = () => rateComplexity(modelOf({ [field]: v }));
    expect(run).toThrow(RangeError);
    expect(run).toThrow(new RegExp(`^${field} is outside the accepted range$`));
  });
  it('accepts exactly the limits', () => {
    expect(() => rateComplexity(modelOf({ yaw: -45, pitch: 20, roll: -20 }))).not.toThrow();
  });
});

describe('R-CX-12: output rounding', () => {
  it('rounds values to 1e-4 and contributions to 1e-2, without -0', () => {
    const r = rateComplexity(modelOf({ yaw: 31, pitch: -7.3, roll: 3.3 }));
    const f = [31 / 45, 7.3 / 20, 3.3 / 20];
    const w = [0.5, 0.3, 0.1];
    for (let i = 0; i < 3; i++) {
      expect(r.factors[i]?.value).toBe(roundTo(f[i] as number, 1e4));
      expect(r.factors[i]?.contribution).toBe(
        roundTo(100 * (w[i] as number) * (f[i] as number), 100),
      );
    }
    expect(r.factors[3]?.labelKey).toBe(`${K}combined`);
  });
});

describe('AC-CX-18: reason threshold', () => {
  it('does not name a turn of 1 degree', () => {
    const r = rateComplexity(modelOf({ yaw: 1 }));
    expect(r.factors[0]?.contribution).toBe(1.11);
    expect(r.reasons).toEqual([`${K}none`]);
  });
  it('names a turn of 2.7 degrees (contribution 3 at the threshold)', () => {
    const r = rateComplexity(modelOf({ yaw: 2.7 }));
    expect(r.factors[0]?.contribution).toBe(3);
    expect(r.reasons).toEqual([`${K}turn`]);
  });
});

describe('AC-CX-19 to AC-CX-21: reason order', () => {
  it('shows combined for full turn and tilt', () => {
    expect(rateComplexity(modelOf({ yaw: 45, pitch: 20 })).reasons).toEqual([`${K}combined`]);
  });
  it.each([
    [9, 20],
    [-9, -20],
  ])('keeps the fixed order on a tie (yaw %p, roll %p)', (yaw, roll) => {
    expect(rateComplexity(modelOf({ yaw, roll })).reasons).toEqual([`${K}turn`, `${K}roll`]);
  });
  it('ranks turn before roll when turn is larger', () => {
    expect(rateComplexity(modelOf({ yaw: 45, roll: 20 })).reasons).toEqual([
      `${K}turn`,
      `${K}roll`,
    ]);
  });
});

describe('chooseReasons', () => {
  it('puts tilt before roll on a tie', () => {
    expect(chooseReasons({ turn: 0, tilt: 10, roll: 10 })).toEqual([`${K}tilt`, `${K}roll`]);
  });
  it('treats three values within EPS as ties: turn and tilt give combined', () => {
    expect(chooseReasons({ turn: 10, tilt: 10 + EPS / 2, roll: 10 - EPS / 2 })).toEqual([
      `${K}combined`,
    ]);
  });
  it('orders by size first', () => {
    expect(chooseReasons({ turn: 4, tilt: 0, roll: 9 })).toEqual([`${K}roll`, `${K}turn`]);
  });
  it('puts turn before tilt on a tie, after a larger roll', () => {
    expect(chooseReasons({ turn: 5, tilt: 5, roll: 10 })).toEqual([`${K}roll`, `${K}turn`]);
  });
  it('rates a turn and tilt tie below a larger roll from real angles', () => {
    const r = rateComplexity(modelOf({ yaw: 4.5, pitch: 10 / 3, roll: 20 }));
    expect(r.reasons).toEqual([`${K}roll`, `${K}turn`]);
  });
  it('keeps a single candidate single', () => {
    expect(chooseReasons({ turn: 0, tilt: 5, roll: 1 })).toEqual([`${K}tilt`]);
  });
});
