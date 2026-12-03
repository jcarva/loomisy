/** R-DET-2: stored reference cases for `construct`, compared with the tolerances of I-11. */
import {
  compareResults,
  computeReference,
  readReference,
  referenceExists,
  REFERENCE_CASES,
  writeReference,
} from '../../../test/support/construction/reference';
import { construct } from './construct';
import type { ConstructResult } from './types';

const UPDATE = process.env.UPDATE_GOLDENS === '1';

describe('R-DET-2: reference cases', () => {
  it('has the nine cases, with one rejection and one ideal-mode case', () => {
    expect(REFERENCE_CASES.map((c) => c.name)).toHaveLength(9);
    expect(REFERENCE_CASES.filter((c) => c.options.proportionMode === 'ideal')).toHaveLength(1);
  });

  if (UPDATE) {
    it('rewrites the stored cases (UPDATE_GOLDENS=1)', () => {
      for (const c of REFERENCE_CASES) writeReference(computeReference(c));
    });
    return;
  }

  it.each(REFERENCE_CASES.map((c) => [c.name]))('matches the stored case %s', (name) => {
    expect(referenceExists(name)).toBe(true);
    const stored = readReference(name);
    const result = construct(stored.input, stored.options);
    expect(compareResults(name, stored.expected, result)).toEqual([]);
    expect(stored.input).toEqual(REFERENCE_CASES.find((c) => c.name === name)!.input);
  });

  it('stores the rejection with its reason and key only', () => {
    const stored = readReference('reject-yaw50');
    expect(stored.expected).toEqual({
      ok: false,
      reason: 'TURNED_TOO_FAR',
      messageKey: 'construction.reject.TURNED_TOO_FAR',
    });
  });
});

describe('R-DET-2: the comparison itself', () => {
  const load = () => readReference('yaw30-pitch10').expected;
  const moved = (dx: number): ConstructResult => {
    const stored = load();
    const copy = JSON.parse(JSON.stringify(stored)) as Extract<ConstructResult, { ok: true }>;
    const line = copy.stages[3].lines[0] as unknown as { segments: number[][][] };
    line.segments[0][5][0] += dx;
    return copy;
  };

  it('passes a point moved 0.019 px', () => {
    expect(compareResults('case', load(), moved(0.019))).toEqual([]);
  });

  it('fails a point moved 0.03 px and names the case, line and index', () => {
    const problems = compareResults('case', load(), moved(0.03));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('case');
    expect(problems[0]).toContain('browLine.ball');
    expect(problems[0]).toContain('segments[0][5].x');
  });

  it('fails on a changed point count, key or reason', () => {
    const stored = load();
    const copy = JSON.parse(JSON.stringify(stored)) as Extract<ConstructResult, { ok: true }>;
    (copy.stages[0].lines[0] as unknown as { segments: number[][][] }).segments[0].pop();
    expect(compareResults('case', stored, copy).join()).toContain('point count');
    const rejected = readReference('reject-yaw50').expected;
    expect(compareResults('case', rejected, stored).join()).toContain('ok');
  });
});
