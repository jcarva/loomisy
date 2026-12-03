/** A local calendar date written `YYYY-MM-DD`, years 2000 to 9999 (R-GM-23). */
export type LocalDate = string;

/** Smallest and largest UTC offsets in minutes (UTC-12 to UTC+14). */
export const UTC_OFFSET_MIN_MINUTES = -720;
export const UTC_OFFSET_MAX_MINUTES = 840;

const MIN_YEAR = 2000;
const MAX_YEAR = 9999;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_MINUTE = 60000;
const MS_PER_DAY = 86400000;

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
}

/**
 * True when `value` is a string `YYYY-MM-DD` naming a real Gregorian date from 2000-01-01 to
 * 9999-12-31. Never throws.
 */
export function isValidLocalDate(value: unknown): value is LocalDate {
  if (typeof value !== 'string') {
    return false;
  }
  const match = DATE_PATTERN.exec(value);
  if (match === null) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return (
    year >= MIN_YEAR &&
    year <= MAX_YEAR &&
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= daysInMonth(year, month)
  );
}

/** Throws a RangeError unless `value` is a valid local date (see `isValidLocalDate`). */
export function assertLocalDate(value: unknown): asserts value is LocalDate {
  if (!isValidLocalDate(value)) {
    throw new RangeError(`not a valid local date (YYYY-MM-DD, 2000 to 9999): ${String(value)}`);
  }
}

/*
 * Day numbers use the civil-calendar algorithms of Howard Hinnant, "chrono-Compatible Low-Level
 * Date Algorithms" (https://howardhinnant.github.io/date_algorithms.html, public domain). This is
 * our own TypeScript port; integer division becomes Math.floor, so it is total for any integer.
 */

function daysFromCivil(year: number, month: number, day: number): number {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yearOfEra = y - era * 400;
  const dayOfYear = Math.floor((153 * (month > 2 ? month - 3 : month + 9) + 2) / 5) + day - 1;
  const dayOfEra =
    yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear;
  return era * 146097 + dayOfEra - 719468;
}

const MIN_DAY_NUMBER = daysFromCivil(MIN_YEAR, 1, 1);
const MAX_DAY_NUMBER = daysFromCivil(MAX_YEAR, 12, 31);

function civilFromDays(days: number): { year: number; month: number; day: number } {
  const z = days + 719468;
  const era = Math.floor(z / 146097);
  const dayOfEra = z - era * 146097;
  const yearOfEra = Math.floor(
    (dayOfEra -
      Math.floor(dayOfEra / 1460) +
      Math.floor(dayOfEra / 36524) -
      Math.floor(dayOfEra / 146096)) /
      365,
  );
  const dayOfYear =
    dayOfEra - (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const mp = Math.floor((5 * dayOfYear + 2) / 153);
  const day = dayOfYear - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp < 10 ? mp + 3 : mp - 9;
  const year = yearOfEra + era * 400 + (month <= 2 ? 1 : 0);
  return { year, month, day };
}

/** Days since 1970-01-01 of a valid local date (R-GM-25). */
export function dayNumber(date: LocalDate): number {
  assertLocalDate(date);
  return daysFromCivil(Number(date.slice(0, 4)), Number(date.slice(5, 7)), Number(date.slice(8)));
}

/** The local date `days` days after 1970-01-01. Throws when the date is outside 2000 to 9999. */
export function dateFromDayNumber(days: number): LocalDate {
  if (!Number.isSafeInteger(days)) {
    throw new RangeError(`day number must be a safe integer: ${String(days)}`);
  }
  const { year, month, day } = civilFromDays(days);
  const text = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  assertLocalDate(text);
  return text;
}

/** Whole calendar days from `from` to `to`; negative when `to` is earlier (R-GM-25). */
export function daysBetween(from: LocalDate, to: LocalDate): number {
  return dayNumber(to) - dayNumber(from);
}

function assertLocalDateInputs(epochMs: number, utcOffsetMinutes: number): void {
  if (!Number.isSafeInteger(epochMs)) {
    throw new RangeError(`epochMs must be a safe integer: ${String(epochMs)}`);
  }
  if (
    !Number.isInteger(utcOffsetMinutes) ||
    utcOffsetMinutes < UTC_OFFSET_MIN_MINUTES ||
    utcOffsetMinutes > UTC_OFFSET_MAX_MINUTES
  ) {
    throw new RangeError(
      `utcOffsetMinutes must be an integer from ${UTC_OFFSET_MIN_MINUTES} to ${UTC_OFFSET_MAX_MINUTES}: ${String(utcOffsetMinutes)}`,
    );
  }
}

function dayNumberOfInstant(epochMs: number, utcOffsetMinutes: number): number {
  return Math.floor((epochMs + utcOffsetMinutes * MS_PER_MINUTE) / MS_PER_DAY);
}

/**
 * The local date at an instant and a UTC offset (R-GM-24). Throws a RangeError on a bad offset,
 * a non-integer instant, or a result outside 2000-01-01 to 9999-12-31 (AC-GM-5).
 */
export function localDateOf(epochMs: number, utcOffsetMinutes: number): LocalDate {
  assertLocalDateInputs(epochMs, utcOffsetMinutes);
  return dateFromDayNumber(dayNumberOfInstant(epochMs, utcOffsetMinutes));
}

/**
 * Like `localDateOf`, but returns null when the local date is outside 2000 to 9999. A bad
 * offset or instant still throws: those are programming errors, not a wrong phone date.
 */
export function tryLocalDateOf(epochMs: number, utcOffsetMinutes: number): LocalDate | null {
  assertLocalDateInputs(epochMs, utcOffsetMinutes);
  const days = dayNumberOfInstant(epochMs, utcOffsetMinutes);
  if (days < MIN_DAY_NUMBER || days > MAX_DAY_NUMBER) {
    return null;
  }
  return dateFromDayNumber(days);
}
