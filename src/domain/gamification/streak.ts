import { assertLocalDate, daysBetween, isValidLocalDate, type LocalDate } from './date';

/** The daily streak state (R-GM-29). `lastActiveDate` is null exactly before the first activity. */
export type Streak = {
  readonly current: number;
  readonly longest: number;
  readonly lastActiveDate: LocalDate | null;
};

export type StreakChange = 'started' | 'same' | 'extended' | 'restarted' | 'ignored' | 'reanchored';

/** Tag for the line the UI shows (R-GM-30). It is not a translation key. */
export type StreakLine = 'none' | 'doneToday' | 'notYet' | 'startNew';

export type StreakView = {
  readonly current: number;
  readonly longest: number;
  readonly activeToday: boolean | 'unknown';
  readonly line: StreakLine | null;
};

/** A new empty streak. A function, so no caller can mutate a shared object. */
export function initialStreak(): Streak {
  return { current: 0, longest: 0, lastActiveDate: null };
}

/** True for a well-formed streak (the streak clause of R-GM-32). */
export function isValidStreak(value: unknown): value is Streak {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const { current, longest, lastActiveDate } = value as Record<string, unknown>;
  if (
    typeof current !== 'number' ||
    typeof longest !== 'number' ||
    !Number.isSafeInteger(current) ||
    !Number.isSafeInteger(longest) ||
    current < 0 ||
    current > longest
  ) {
    return false;
  }
  return current === 0 ? lastActiveDate === null : isValidLocalDate(lastActiveDate);
}

function assertStreak(value: unknown): asserts value is Streak {
  if (!isValidStreak(value)) {
    throw new RangeError('not a valid streak');
  }
}

/**
 * Applies one qualifying activity on `date` (R-GM-29). Returns a new streak and the change;
 * never mutates the input. With `reconciling: true` a date two or more days before the last
 * active date is `ignored` instead of `reanchored`.
 */
export function applyStreakActivity(
  streak: Streak,
  date: LocalDate,
  options?: { readonly reconciling?: boolean },
): { streak: Streak; change: StreakChange } {
  assertStreak(streak);
  assertLocalDate(date);
  const reconciling = options?.reconciling;
  if (reconciling !== undefined && typeof reconciling !== 'boolean') {
    throw new RangeError('reconciling must be a boolean');
  }
  const { current, longest, lastActiveDate } = streak;
  if (lastActiveDate === null) {
    return {
      streak: { current: 1, longest: Math.max(longest, 1), lastActiveDate: date },
      change: 'started',
    };
  }
  const gap = daysBetween(lastActiveDate, date);
  if (gap === 0) {
    return { streak: { current, longest, lastActiveDate }, change: 'same' };
  }
  if (gap === 1) {
    return {
      streak: {
        current: current + 1,
        longest: Math.max(longest, current + 1),
        lastActiveDate: date,
      },
      change: 'extended',
    };
  }
  if (gap >= 2) {
    return { streak: { current: 1, longest, lastActiveDate: date }, change: 'restarted' };
  }
  if (gap === -1 || reconciling === true) {
    return { streak: { current, longest, lastActiveDate }, change: 'ignored' };
  }
  return { streak: { current, longest, lastActiveDate: date }, change: 'reanchored' };
}

/** What the UI shows on `today`, without changing the state (R-GM-30). */
export function viewStreak(streak: Streak, today: LocalDate): StreakView {
  assertStreak(streak);
  assertLocalDate(today);
  const { current, longest, lastActiveDate } = streak;
  if (lastActiveDate === null) {
    return { current: 0, longest, activeToday: false, line: 'none' };
  }
  const gap = daysBetween(lastActiveDate, today);
  if (gap === 0) {
    return { current, longest, activeToday: true, line: 'doneToday' };
  }
  if (gap === 1) {
    return { current, longest, activeToday: false, line: 'notYet' };
  }
  if (gap >= 2) {
    return { current: 0, longest, activeToday: false, line: 'startNew' };
  }
  return { current, longest, activeToday: 'unknown', line: null };
}
