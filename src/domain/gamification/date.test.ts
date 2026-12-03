import { DATE_CASES } from '../../../test/support/date-cases';
import {
  assertLocalDate,
  dateFromDayNumber,
  dayNumber,
  daysBetween,
  isValidLocalDate,
  localDateOf,
  tryLocalDateOf,
} from './date';

const ms = (iso: string) => Date.parse(iso);

// Seeded generator (mulberry32) so random cases are reproducible.
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const REJECTED: unknown[] = [
  '2026-02-30',
  '2027-02-29',
  '2026-2-3',
  '1999-12-31',
  '10000-01-01',
  '2100-02-29',
  '2026-04-31',
  '2026-00-10',
  '2026-13-01',
  '2026-12-00',
  ' 2026-12-01',
  '2026-12-01T00:00',
  '２０２６-12-01',
  null,
  20261201,
];

describe('validation (AC-GM-5)', () => {
  it.each(REJECTED)('rejects %p', (value) => {
    expect(isValidLocalDate(value)).toBe(false);
    expect(() => assertLocalDate(value)).toThrow(RangeError);
    expect(() => dayNumber(value as string)).toThrow(RangeError);
    expect(() => daysBetween('2026-12-01', value as string)).toThrow(RangeError);
    expect(() => daysBetween(value as string, '2026-12-01')).toThrow(RangeError);
  });

  it.each(['2028-02-29', '2000-02-29', '2400-02-29', '2000-01-01', '9999-12-31'])(
    'accepts %s',
    (value) => {
      expect(isValidLocalDate(value)).toBe(true);
      expect(() => assertLocalDate(value)).not.toThrow();
    },
  );

  it.each([841, -721, 30.5, NaN, Infinity])('localDateOf throws on offset %p', (offset) => {
    expect(() => localDateOf(ms('2026-12-01T12:00:00Z'), offset)).toThrow(RangeError);
    expect(() => tryLocalDateOf(ms('2026-12-01T12:00:00Z'), offset)).toThrow(RangeError);
  });

  it.each([1.5, NaN, Infinity])('localDateOf throws on epochMs %p', (epoch) => {
    expect(() => localDateOf(epoch, 0)).toThrow(RangeError);
  });

  it('accepts the extreme offsets and -0', () => {
    expect(localDateOf(ms('2026-12-01T12:00:00Z'), -720)).toBe('2026-12-01');
    expect(localDateOf(ms('2026-12-01T12:00:00Z'), 840)).toBe('2026-12-02');
    expect(localDateOf(ms('2026-12-01T12:00:00Z'), -0)).toBe('2026-12-01');
  });
});

describe('range (R-GM-24)', () => {
  it('starts at 2000-01-01 and ends at 9999-12-31', () => {
    expect(localDateOf(Date.UTC(2000, 0, 1), 0)).toBe('2000-01-01');
    expect(() => localDateOf(Date.UTC(2000, 0, 1) - 1, 0)).toThrow(RangeError);
    expect(localDateOf(Date.UTC(9999, 11, 31, 23, 59, 59, 999), 0)).toBe('9999-12-31');
    expect(() => localDateOf(Date.UTC(9999, 11, 31, 23, 59, 59, 999), 840)).toThrow(RangeError);
  });

  it('tryLocalDateOf gives null outside the range and the date inside it', () => {
    expect(tryLocalDateOf(0, 0)).toBeNull();
    expect(tryLocalDateOf(Date.UTC(2000, 0, 1) - 1, 0)).toBeNull();
    expect(tryLocalDateOf(Date.UTC(9999, 11, 31, 23, 59, 59, 999), 840)).toBeNull();
    expect(tryLocalDateOf(Number.MAX_SAFE_INTEGER, 0)).toBeNull();
    expect(tryLocalDateOf(ms('2026-12-01T16:00:00Z'), 540)).toBe('2026-12-02');
  });
});

describe('day numbers (R-GM-25)', () => {
  it('matches the anchors (1970-01-01 itself is outside the valid range)', () => {
    expect(dayNumber('2000-01-01')).toBe(10957);
    expect(dayNumber('2026-12-01')).toBe(20788);
    expect(dayNumber('9999-12-31')).toBe(2932896);
    expect(dateFromDayNumber(10957)).toBe('2000-01-01');
    expect(() => dateFromDayNumber(10956)).toThrow(RangeError);
    expect(() => dateFromDayNumber(2932897)).toThrow(RangeError);
    expect(() => dateFromDayNumber(1.5)).toThrow(RangeError);
  });

  it('round-trips every day of 2000-2100 and every 7th day to 9999-12-31, and agrees with Date', () => {
    const first = dayNumber('2000-01-01');
    const last = dayNumber('9999-12-31');
    // The full 2.9 million days took about 47 s under Jest, so after 2100 every 7th day is checked
    // (a stride of 7 covers one weekday residue per 146097-day cycle; the dense sweeps in
    // edges.test.ts, 2101-2500 (a full 400-year cycle) and 9600-9999, cover the rest).
    const denseEnd = dayNumber('2100-12-31');
    for (let n = first; n <= last; n += n <= denseEnd ? 1 : 7) {
      const text = dateFromDayNumber(n);
      if (dayNumber(text) !== n || text !== new Date(n * 86400000).toISOString().slice(0, 10)) {
        throw new Error(`day ${n} gave ${text}`);
      }
    }
  }, 30000);

  it('counts calendar days', () => {
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2);
    expect(daysBetween('2027-02-28', '2027-03-01')).toBe(1);
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(daysBetween('2027-01-01', '2026-12-31')).toBe(-1);
    expect(daysBetween('2026-12-01', '2026-12-01')).toBe(0);
  });

  it('counts a 22-hour DST day as one day', () => {
    const first = localDateOf(ms('2026-03-29T00:30:00Z'), 60);
    const second = localDateOf(ms('2026-03-29T22:30:00Z'), 120);
    expect(ms('2026-03-29T22:30:00Z') - ms('2026-03-29T00:30:00Z')).toBe(22 * 3600000);
    expect(daysBetween(first, second)).toBe(1);
  });
});

describe('localDateOf table (AC-GM-17)', () => {
  it.each(DATE_CASES)('$instant at $offset is $date', ({ instant, offset, date }) => {
    expect(localDateOf(ms(instant), offset)).toBe(date);
  });

  it.each([
    ['2026-12-01T18:14:59.999Z', 345, '2026-12-01'],
    ['2026-12-01T18:15:00.000Z', 345, '2026-12-02'],
    ['2026-12-01T22:59:59.999Z', 60, '2026-12-01'],
    ['2026-12-01T23:00:00.000Z', 60, '2026-12-02'],
    ['2026-03-08T04:59:59.999Z', -300, '2026-03-07'],
  ])('boundary %s at %d is %s', (instant, offset, date) => {
    expect(localDateOf(ms(instant), offset)).toBe(date);
  });

  it('treats -0 like 0', () => {
    expect(localDateOf(ms('2026-12-01T23:30:00Z'), -0)).toBe(
      localDateOf(ms('2026-12-01T23:30:00Z'), 0),
    );
  });
});

describe('random instants (R-GM-24)', () => {
  it('agrees with Date and never goes backwards', () => {
    const rand = mulberry32(20261202);
    const lo = Date.UTC(2000, 0, 1);
    const hi = Date.UTC(9999, 11, 31, 23, 59, 59, 999);
    const cases: number[] = [];
    for (let i = 0; i < 100000; i++) {
      const epoch = lo + Math.floor(rand() * (hi - lo + 1));
      const offset = -720 + Math.floor(rand() * 1561);
      cases.push(epoch);
      const shifted = new Date(epoch + offset * 60000).toISOString().slice(0, 10);
      const inRange = shifted >= '2000-01-01' && shifted <= '9999-12-31';
      // Plain comparisons keep 100 000 cases fast; expect() per case is slow.
      let got: string | null = null;
      try {
        got = localDateOf(epoch, offset);
      } catch {
        got = null;
      }
      if (got !== (inRange ? shifted : null)) {
        throw new Error(`seed 20261202: ${epoch} ${offset} gave ${got}, expected ${shifted}`);
      }
    }
    cases.sort((a, b) => a - b);
    let previous = '';
    for (const epoch of cases) {
      const date = tryLocalDateOf(epoch, 345);
      if (date === null) continue;
      if (date < previous) {
        throw new Error(`not monotonic: ${epoch} gave ${date} after ${previous}`);
      }
      previous = date;
    }
  });
});
