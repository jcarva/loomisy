import { dateFromDayNumber } from './date';
import {
  applyStreakActivity,
  initialStreak,
  viewStreak,
  type Streak,
  type StreakChange,
} from './streak';

// Seeded generator (mulberry32); the seed is in every failure message.
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Independent day count from Date, not from dayNumber.
const utcDay = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86400000;
const dateOfDay = (n: number) => new Date(n * 86400000).toISOString().slice(0, 10);
const FIRST_DAY = utcDay('2000-01-01');
const LAST_DAY = utcDay('9999-12-31');

function expectedChange(gap: number | null, reconciling: boolean): StreakChange {
  if (gap === null) return 'started';
  if (gap === 0) return 'same';
  if (gap === 1) return 'extended';
  if (gap >= 2) return 'restarted';
  if (gap === -1 || reconciling) return 'ignored';
  return 'reanchored';
}

function pickGap(rand: () => number): number {
  const r = rand();
  if (r < 0.3) return 0;
  if (r < 0.6) return 1;
  if (r < 0.9) return Math.floor(rand() * 7) - 3;
  const size = 2 + Math.floor(rand() * 399);
  return rand() < 0.5 ? size : -size;
}

describe('streak properties (AC-GM-21)', () => {
  it.each([false, true])('random sequences, reconciling %s', (reconciling) => {
    let steps = 0;
    for (let seed = 1; seed <= 2000; seed++) {
      const rand = mulberry32(seed);
      const tag = `seed ${seed}`;
      let day = FIRST_DAY + 365 + Math.floor(rand() * (LAST_DAY - FIRST_DAY - 730));
      let streak: Streak = initialStreak();
      let previousDay: number | null = null;
      const length = 1 + Math.floor(rand() * 40);
      for (let i = 0; i < length; i++) {
        if (previousDay !== null) {
          const next = day + pickGap(rand);
          if (next < FIRST_DAY || next > LAST_DAY) continue;
          day = next;
        }
        const date = dateOfDay(day);
        const before = streak;
        // Gap to the streak's own last active date, counted with Date.
        const gap = before.lastActiveDate === null ? null : day - utcDay(before.lastActiveDate);
        const result = applyStreakActivity(before, date, { reconciling });
        const after = result.streak;
        const keepsDate = result.change === 'same' || result.change === 'ignored';
        // The domain's own date arithmetic agrees with Date.
        const domainDate = dateFromDayNumber(day);
        // A view on a random day.
        const today = Math.min(LAST_DAY, Math.max(FIRST_DAY, day + Math.floor(rand() * 11) - 5));
        const view = viewStreak(after, dateOfDay(today));
        const diff = today - utcDay(after.lastActiveDate as string);
        const expectedActive = diff === 0 ? true : diff > 0 ? false : 'unknown';
        // Plain comparisons keep 4000 sequences fast; the first mismatch throws with its context.
        const check = (name: string, expected: unknown, actual: unknown) => {
          if (expected !== actual) {
            throw new Error(
              `${tag} step ${i} date ${date} gap ${gap} ${name}: expected ${String(expected)}, got ${String(actual)}`,
            );
          }
        };
        check('change', expectedChange(gap, reconciling), result.change);
        check('longest never shrinks', true, after.longest >= before.longest);
        check(
          'longest >= current >= 1',
          true,
          after.longest >= after.current && after.current >= 1,
        );
        check('keeps date', keepsDate, after.lastActiveDate === before.lastActiveDate);
        if (reconciling)
          check('no reanchor while reconciling', false, result.change === 'reanchored');
        const copy = JSON.parse(JSON.stringify(after)) as Record<string, unknown>;
        const fields = Object.keys(after) as (keyof Streak)[];
        check('JSON field count', fields.length, Object.keys(copy).length);
        for (const field of fields) check(`JSON field ${field}`, after[field], copy[field]);
        check('dateFromDayNumber', date, domainDate);
        check('activeToday', expectedActive, view.activeToday);
        check('view.current <= current', true, view.current <= after.current);
        check('view.longest', after.longest, view.longest);
        streak = after;
        steps++;
        previousDay = day;
      }
    }
    // Every step was checked above; a mismatch has already thrown with its seed.
    expect(steps).toBeGreaterThan(2000);
  });
});
