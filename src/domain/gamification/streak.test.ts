import { createHash } from 'node:crypto';

import { dayNumber, localDateOf } from './date';
import {
  applyStreakActivity,
  initialStreak,
  isValidStreak,
  viewStreak,
  type Streak,
} from './streak';
import { GAMIFICATION_VERSION } from './version';
import { STREAK_SNAPSHOTS, type At } from './streak.snapshots';

const toStreak = (t: readonly [number, number, string | null]): Streak => ({
  current: t[0],
  longest: t[1],
  lastActiveDate: t[2],
});

function dateOf(at: At): string {
  return 'date' in at ? at.date : localDateOf(Date.parse(at.instant), at.offset);
}

const ENTRY_1_SHA256 = '8168ec4c43d6ca9b6655caff28eeafe447bbbba2dd4586e72e8b802b130ded2f';

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

describe('AC-GM-16 sequences, pinned to GAMIFICATION_VERSION (AC-GM-22)', () => {
  it('keeps entry 1 unchanged', () => {
    const digest = createHash('sha256').update(JSON.stringify(STREAK_SNAPSHOTS[1])).digest('hex');
    if (digest !== ENTRY_1_SHA256) {
      throw new Error(
        'STREAK_SNAPSHOTS[1] changed: changing entry 1 requires a GAMIFICATION_VERSION bump and a new entry.',
      );
    }
  });

  it('has a snapshot for the current version', () => {
    expect(STREAK_SNAPSHOTS[GAMIFICATION_VERSION]).toBeDefined();
  });

  const sequences = STREAK_SNAPSHOTS[GAMIFICATION_VERSION] ?? [];
  it.each(sequences.map((s) => [s.name, s] as const))('sequence %s', (_name, sequence) => {
    let streak = deepFreeze(toStreak(sequence.start));
    for (const step of sequence.steps) {
      if ('at' in step) {
        const result = applyStreakActivity(streak, dateOf(step.at));
        expect({ row: step.row, state: result.streak }).toStrictEqual({
          row: step.row,
          state: toStreak(step.state),
        });
        expect({ row: step.row, change: result.change }).toStrictEqual({
          row: step.row,
          change: step.change,
        });
        streak = deepFreeze(result.streak);
      }
      if (step.view) {
        const view = viewStreak(streak, step.view.on);
        expect({
          row: step.row,
          shown: view.current,
          activeToday: view.activeToday,
          line: view.line,
        }).toStrictEqual({
          row: step.row,
          shown: step.view.shown,
          activeToday: step.view.activeToday,
          line: step.view.line,
        });
      }
    }
  });
});

describe('21 rows are covered', () => {
  it('lists every row A1-A4, B1-B3, C1-C3, D1-D4, E1-E2, F1-F4, G1', () => {
    const rows = (STREAK_SNAPSHOTS[1] ?? []).flatMap((s) =>
      s.steps.map((x) => x.row[0] + x.row[1]),
    );
    expect(new Set(rows)).toEqual(
      new Set([
        'A1',
        'A2',
        'A3',
        'A4',
        'B1',
        'B2',
        'B3',
        'C1',
        'C2',
        'C3',
        'D1',
        'D2',
        'D3',
        'D4',
        'E1',
        'E2',
        'F1',
        'F2',
        'F3',
        'F4',
        'G1',
      ]),
    );
  });
});

describe('reconciling (R-GM-29, AC-GM-33 streak part)', () => {
  const start: Streak = { current: 3, longest: 5, lastActiveDate: '2026-12-05' };

  it('ignores a date two or more days earlier', () => {
    const result = applyStreakActivity(start, '2026-12-01', { reconciling: true });
    expect(result.change).toBe('ignored');
    expect(result.streak).toStrictEqual(start);
  });

  it('re-anchors without the option', () => {
    const result = applyStreakActivity(start, '2026-12-01');
    expect(result.change).toBe('reanchored');
    expect(result.streak).toStrictEqual({ current: 3, longest: 5, lastActiveDate: '2026-12-01' });
  });

  it.each(['2026-12-05', '2026-12-06', '2026-12-04', '2026-12-09'])(
    'is unchanged for %s',
    (date) => {
      expect(applyStreakActivity(start, date, { reconciling: true })).toStrictEqual(
        applyStreakActivity(start, date),
      );
    },
  );

  it('is unchanged for the first activity', () => {
    expect(applyStreakActivity(initialStreak(), '2026-12-01', { reconciling: true }).change).toBe(
      'started',
    );
  });

  it('rejects a non-boolean option', () => {
    expect(() => applyStreakActivity(start, '2026-12-01', { reconciling: 'yes' as never })).toThrow(
      RangeError,
    );
  });
});

describe('viewStreak (R-GM-30)', () => {
  const s: Streak = { current: 4, longest: 9, lastActiveDate: '2026-12-10' };
  it.each([
    ['none', { current: 0, longest: 0, lastActiveDate: null }, '2026-12-10', 0, 0, false, 'none'],
    ['gap 0', s, '2026-12-10', 4, 9, true, 'doneToday'],
    ['gap 1', s, '2026-12-11', 4, 9, false, 'notYet'],
    ['gap 2', s, '2026-12-12', 0, 9, false, 'startNew'],
    ['gap 400', s, '2028-01-15', 0, 9, false, 'startNew'],
    ['gap -1', s, '2026-12-09', 4, 9, 'unknown', null],
    ['gap -9', s, '2026-12-01', 4, 9, 'unknown', null],
  ] as const)('%s', (_n, streak, today, current, longest, activeToday, line) => {
    const frozen = deepFreeze({ ...streak });
    expect(viewStreak(frozen, today)).toStrictEqual({ current, longest, activeToday, line });
  });
});

describe('purity and validation (R-GM-35)', () => {
  it('does not mutate inputs and returns new objects that survive JSON', () => {
    const input = deepFreeze({ current: 2, longest: 3, lastActiveDate: '2026-12-01' });
    for (const date of ['2026-12-01', '2026-12-02', '2026-12-09', '2026-11-30', '2026-11-01']) {
      const result = applyStreakActivity(input, date);
      expect(result.streak).not.toBe(input);
      expect(JSON.parse(JSON.stringify(result))).toStrictEqual(result);
    }
    expect(input).toStrictEqual({ current: 2, longest: 3, lastActiveDate: '2026-12-01' });
    expect(initialStreak()).not.toBe(initialStreak());
  });

  it.each([
    [initialStreak(), true],
    [{ current: 1, longest: 1, lastActiveDate: '2026-12-01' }, true],
    [{ current: 0, longest: 5, lastActiveDate: null }, true],
    [{ current: 2, longest: 1, lastActiveDate: '2026-12-01' }, false],
    [{ current: 0, longest: 0, lastActiveDate: '2026-12-01' }, false],
    [{ current: 1, longest: 1, lastActiveDate: null }, false],
    [{ current: -1, longest: 0, lastActiveDate: null }, false],
    [{ current: 1.5, longest: 2, lastActiveDate: '2026-12-01' }, false],
    [{ current: 1, longest: 1, lastActiveDate: '2026-13-01' }, false],
    [null, false],
    [[], false],
    ['streak', false],
  ])('isValidStreak(%j) is %s', (value, expected) => {
    expect(isValidStreak(value)).toBe(expected);
    if (!expected) {
      expect(() => applyStreakActivity(value as Streak, '2026-12-01')).toThrow(RangeError);
      expect(() => viewStreak(value as Streak, '2026-12-01')).toThrow(RangeError);
    }
  });

  it('throws on an invalid date, as the date, as lastActiveDate and as today', () => {
    const good: Streak = { current: 1, longest: 1, lastActiveDate: '2026-12-01' };
    for (const bad of ['2026-02-30', '2027-02-29', '2026-2-3', '1999-12-31', '10000-01-01']) {
      expect(() => applyStreakActivity(good, bad)).toThrow(RangeError);
      expect(() => applyStreakActivity({ ...good, lastActiveDate: bad }, '2026-12-01')).toThrow(
        RangeError,
      );
      expect(() => viewStreak(good, bad)).toThrow(RangeError);
    }
    expect(dayNumber('2028-02-29')).toBeGreaterThan(0);
  });
});
