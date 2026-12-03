import { localDateOf, tryLocalDateOf, type LocalDate } from '../domain/gamification';
import type { ClockAdapter } from './clock';

/** The local date now, from one clock reading. Throws when the phone's date is outside 2000 to 9999. */
export function localToday(clock: ClockAdapter): LocalDate {
  const { epochMs, utcOffsetMinutes } = clock.now();
  return localDateOf(epochMs, utcOffsetMinutes);
}

/** Like `localToday`, but returns null when the local date is outside 2000 to 9999. */
export function tryLocalToday(clock: ClockAdapter): LocalDate | null {
  const { epochMs, utcOffsetMinutes } = clock.now();
  return tryLocalDateOf(epochMs, utcOffsetMinutes);
}
