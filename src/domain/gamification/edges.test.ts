import { tryLocalDateOf, localDateOf, daysBetween, dayNumber, dateFromDayNumber } from './date';
import { applyStreakActivity, initialStreak, isValidStreak, viewStreak } from './streak';
import type { Streak, StreakChange } from './streak';

// Tester additions for LM-018: DST walks, date-line zones, range edges, -0 and the tryLocal* null
// paths. Intl.DateTimeFormat (a different code path from the code under test) is the oracle.

const ms = (iso: string) => Date.parse(iso);
const HOUR = 3600000;

function zoneOracle(zone: string) {
  const dateFmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const offFmt = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' });
  return (epoch: number) => {
    const date = dateFmt.format(epoch);
    const name = offFmt.formatToParts(epoch).find((p) => p.type === 'timeZoneName')!.value;
    const m = /^GMT(?:([+-])(\d{2}):(\d{2}))?$/.exec(name)!;
    const offset =
      m[1] === undefined ? 0 : (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]));
    return { date, offset };
  };
}

function expectedChange(gap: number): StreakChange {
  return gap === 0 ? 'same' : gap === 1 ? 'extended' : gap >= 2 ? 'restarted' : 'ignored';
}

/** Walks every `stepMs` from `from` to `to` in `zone`, applying each local date to a streak. */
function walk(zone: string, from: string, to: string, stepMs: number) {
  const oracle = zoneOracle(zone);
  let streak: Streak = initialStreak();
  let previousDate: string | null = null;
  const gaps = new Set<number>();
  for (let t = ms(from); t <= ms(to); t += stepMs) {
    const { date, offset } = oracle(t);
    if (localDateOf(t, offset) !== date) {
      throw new Error(`${zone} ${new Date(t).toISOString()}: ${localDateOf(t, offset)} vs ${date}`);
    }
    const result = applyStreakActivity(streak, date);
    if (previousDate !== null) {
      const gap = daysBetween(previousDate, date);
      gaps.add(gap);
      // The streak's last active date is the previous reading's date only while it moves forward.
      if (result.change !== expectedChange(gap) && gap >= 0) {
        throw new Error(`${zone} ${date}: gap ${gap} gave ${result.change}`);
      }
    }
    streak = result.change === 'ignored' ? streak : result.streak;
    previousDate = result.change === 'ignored' ? previousDate : date;
    if (!isValidStreak(streak)) throw new Error('invalid streak');
  }
  return { streak, gaps };
}

describe('streak across DST (hourly walks against Intl)', () => {
  it.each([
    ['Europe/Berlin', '2026-03-27T00:00:00Z', '2026-04-01T00:00:00Z'],
    ['Europe/Berlin', '2026-10-24T00:00:00Z', '2026-10-29T00:00:00Z'],
    ['America/New_York', '2026-03-06T00:00:00Z', '2026-03-11T00:00:00Z'],
    ['America/New_York', '2026-10-30T00:00:00Z', '2026-11-04T00:00:00Z'],
    ['Australia/Lord_Howe', '2026-04-01T00:00:00Z', '2026-04-08T00:00:00Z'],
    ['Australia/Lord_Howe', '2026-10-01T00:00:00Z', '2026-10-08T00:00:00Z'],
    ['Asia/Kathmandu', '2026-12-01T00:00:00Z', '2026-12-04T00:00:00Z'],
  ])('%s %s: every local day follows the previous one', (zone, from, to) => {
    const { streak, gaps } = walk(zone, from, to, HOUR);
    expect([...gaps].every((g) => g === 0 || g === 1)).toBe(true);
    expect(streak.current).toBe(
      daysBetween(
        localDateOf(ms(from), zoneOracle(zone)(ms(from)).offset),
        streak.lastActiveDate!,
      ) + 1,
    );
  });

  it('a whole year of hourly readings in Berlin gives one unbroken streak of 365 days', () => {
    const { streak } = walk('Europe/Berlin', '2026-01-01T00:00:00Z', '2026-12-31T00:00:00Z', HOUR);
    expect(streak.current).toBe(365);
  });

  it('a 30-minute DST zone (Lord Howe) never skips or repeats a day', () => {
    const { gaps } = walk(
      'Australia/Lord_Howe',
      '2026-10-03T12:00:00Z',
      '2026-10-05T12:00:00Z',
      15 * 60000,
    );
    expect([...gaps].every((g) => g === 0 || g === 1)).toBe(true);
  });

  it('Samoa skipping 2011-12-30 is a gap of 2: the streak restarts (R-GM-29)', () => {
    const { gaps } = walk('Pacific/Apia', '2011-12-28T00:00:00Z', '2012-01-02T00:00:00Z', HOUR);
    expect(gaps.has(2)).toBe(true);
  });
});

describe('date-line zones', () => {
  it('Kiritimati (+14) rolls over at 10:00 UTC', () => {
    expect(localDateOf(ms('2026-12-01T09:59:59.999Z'), 840)).toBe('2026-12-01');
    expect(localDateOf(ms('2026-12-01T10:00:00.000Z'), 840)).toBe('2026-12-02');
    expect(zoneOracle('Pacific/Kiritimati')(ms('2026-12-01T10:00:00Z'))).toEqual({
      date: '2026-12-02',
      offset: 840,
    });
  });

  it('Pago Pago (-11) rolls over at 11:00 UTC', () => {
    expect(localDateOf(ms('2026-12-01T10:59:59.999Z'), -660)).toBe('2026-11-30');
    expect(localDateOf(ms('2026-12-01T11:00:00.000Z'), -660)).toBe('2026-12-01');
    expect(zoneOracle('Pacific/Pago_Pago')(ms('2026-12-01T11:00:00Z'))).toEqual({
      date: '2026-12-01',
      offset: -660,
    });
  });

  it('the extreme offsets +840 and -720 differ by two calendar days at some instants', () => {
    const instant = ms('2026-12-01T11:00:00Z');
    const east = localDateOf(instant, 840);
    const west = localDateOf(instant, -720);
    expect(east).toBe('2026-12-02');
    expect(west).toBe('2026-11-30');
    expect(daysBetween(west, east)).toBe(2);
  });

  it('flying from Kiritimati to Pago Pago at one instant: the streak sees gap -2 or -1', () => {
    const instant = ms('2026-12-01T11:00:00Z');
    const kiritimati = localDateOf(instant, 840); // 2026-12-02
    const pago = localDateOf(instant, -660); // 2026-12-01
    const s = applyStreakActivity(initialStreak(), kiritimati).streak;
    expect(applyStreakActivity(s, pago).change).toBe('ignored');
    const far = applyStreakActivity(s, localDateOf(instant, -720)); // 2026-11-30, gap -2
    expect(far.change).toBe('reanchored');
    expect(applyStreakActivity(s, '2026-11-30', { reconciling: true }).change).toBe('ignored');
    expect(viewStreak(s, '2026-11-30').activeToday).toBe('unknown');
  });
});

describe('range edges', () => {
  it('streaks start on 2000-01-01 and end on 9999-12-31', () => {
    const first = applyStreakActivity(initialStreak(), '2000-01-01');
    expect(first.change).toBe('started');
    expect(applyStreakActivity(first.streak, '2000-01-02').change).toBe('extended');
    const last = applyStreakActivity(initialStreak(), '9999-12-30').streak;
    const end = applyStreakActivity(last, '9999-12-31');
    expect(end.change).toBe('extended');
    expect(end.streak).toStrictEqual({ current: 2, longest: 2, lastActiveDate: '9999-12-31' });
    expect(viewStreak(end.streak, '9999-12-31')).toStrictEqual({
      current: 2,
      longest: 2,
      activeToday: true,
      line: 'doneToday',
    });
    expect(applyStreakActivity(end.streak, '9999-12-31').change).toBe('same');
  });

  it('the whole range spans 2921939 days', () => {
    expect(daysBetween('2000-01-01', '9999-12-31')).toBe(2921939);
    expect(dateFromDayNumber(dayNumber('9999-12-31'))).toBe('9999-12-31');
    expect(dateFromDayNumber(dayNumber('2000-01-01'))).toBe('2000-01-01');
  });

  it('applyStreakActivity rejects the dates just outside the range', () => {
    expect(() => applyStreakActivity(initialStreak(), '1999-12-31')).toThrow(RangeError);
    expect(() => applyStreakActivity(initialStreak(), '10000-01-01')).toThrow(RangeError);
    expect(() => viewStreak(initialStreak(), '1999-12-31')).toThrow(RangeError);
  });
});

describe('-0', () => {
  it('-0 offsets and instants behave as 0', () => {
    expect(localDateOf(ms('2026-12-01T23:59:59.999Z'), -0)).toBe('2026-12-01');
    expect(tryLocalDateOf(ms('2026-12-01T23:59:59.999Z'), -0)).toBe('2026-12-01');
    expect(tryLocalDateOf(-0, -0)).toBeNull();
    expect(() => localDateOf(-0, -0)).toThrow(RangeError);
    expect(localDateOf(ms('2000-01-01T00:00:00Z') + -0, -0)).toBe('2000-01-01');
  });

  it('a stored -0 streak count is accepted and does not leak a -0 into results', () => {
    const odd = { current: -0, longest: -0, lastActiveDate: null } as Streak;
    expect(isValidStreak(odd)).toBe(true);
    const result = applyStreakActivity(odd, '2026-12-01');
    expect(result.streak).toStrictEqual({ current: 1, longest: 1, lastActiveDate: '2026-12-01' });
    const view = viewStreak(odd, '2026-12-01');
    expect(Object.is(view.current, 0)).toBe(true);
  });
});

describe('tryLocalDateOf null paths', () => {
  it('is null at each side of both range ends, to the millisecond', () => {
    const lo = Date.UTC(2000, 0, 1);
    const hi = Date.UTC(9999, 11, 31, 23, 59, 59, 999);
    expect(tryLocalDateOf(lo - 1, 0)).toBeNull();
    expect(tryLocalDateOf(lo, 0)).toBe('2000-01-01');
    expect(tryLocalDateOf(hi, 0)).toBe('9999-12-31');
    expect(tryLocalDateOf(hi + 1, 0)).toBeNull();
    // with offsets the edge moves
    expect(tryLocalDateOf(lo - 1, 840)).toBe('2000-01-01');
    expect(tryLocalDateOf(lo + 719 * 60000, -720)).toBeNull();
    expect(tryLocalDateOf(lo + 720 * 60000, -720)).toBe('2000-01-01');
    expect(tryLocalDateOf(hi - 840 * 60000, 840)).toBe('9999-12-31');
    expect(tryLocalDateOf(hi - 840 * 60000 + 1, 840)).toBeNull();
  });

  it('is null for negative, 1970 and far-future instants, never a wrong date', () => {
    expect(tryLocalDateOf(-1, 0)).toBeNull();
    expect(tryLocalDateOf(Number.MIN_SAFE_INTEGER, 0)).toBeNull();
    expect(tryLocalDateOf(Number.MAX_SAFE_INTEGER, 840)).toBeNull();
    expect(tryLocalDateOf(Date.UTC(1999, 11, 31, 12), 0)).toBeNull();
  });

  it('still throws on bad inputs rather than returning null', () => {
    for (const bad of [NaN, Infinity, -Infinity, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() => tryLocalDateOf(bad, 0)).toThrow(RangeError);
    }
    for (const bad of [NaN, 841, -721, 0.5, Infinity]) {
      expect(() => tryLocalDateOf(ms('2026-12-01T00:00:00Z'), bad)).toThrow(RangeError);
    }
  });

  it('agrees with localDateOf wherever localDateOf succeeds', () => {
    for (const epoch of [
      ms('2000-01-01T00:00:00Z'),
      ms('2026-12-01T18:15:00Z'),
      ms('9999-12-31T00:00:00Z'),
    ]) {
      for (const offset of [-720, -0, 345, 840]) {
        let expected: string | null = null;
        try {
          expected = localDateOf(epoch, offset);
        } catch {
          expected = null;
        }
        expect(tryLocalDateOf(epoch, offset)).toBe(expected);
      }
    }
  });
});

describe('day-number sweep gap left by the stride of 7', () => {
  // 146097 days (one 400-year cycle) is exactly 20871 weeks, so a stride of 7 after 2100 visits
  // only one residue class of days inside each cycle. These sweeps are dense instead.
  const sweep = (from: string, to: string) => {
    let n = dayNumber(from);
    const last = dayNumber(to);
    let wrong: string | null = null;
    for (; n <= last; n++) {
      const date = dateFromDayNumber(n);
      if (date !== new Date(n * 86400000).toISOString().slice(0, 10) || dayNumber(date) !== n) {
        wrong = `${n} ${date}`;
        break;
      }
    }
    expect(wrong).toBeNull();
  };

  it('every day of 2101-01-01 to 2500-12-31 (a full 400-year cycle, with 2400-02-29)', () => {
    sweep('2101-01-01', '2500-12-31');
  });

  it('every day of 9600-01-01 to 9999-12-31 (a full cycle ending at the range end)', () => {
    sweep('9600-01-01', '9999-12-31');
  });
});
