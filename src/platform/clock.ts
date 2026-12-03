/*
 * The only reader of the system clock and the time zone (R-GM-24, R-CP-62).
 *
 * Keep this file free of imports and of non-erasable TypeScript (no enum, no parameter
 * properties): the time-zone test loads it in a plain Node process with type stripping.
 */

/** One consistent reading: an instant and the UTC offset in force at that instant. */
export type ClockReading = {
  readonly epochMs: number;
  readonly utcOffsetMinutes: number;
};

export interface ClockAdapter {
  now(): ClockReading;
}

/** `nowMs` is injectable so tests can fix the instant and still use the real time-zone lookup. */
export function createSystemClock(nowMs: () => number = () => Date.now()): ClockAdapter {
  return {
    now(): ClockReading {
      const epochMs = nowMs();
      const behindUtc = new Date(epochMs).getTimezoneOffset();
      // getTimezoneOffset is minutes behind UTC. Round to whole minutes, and avoid -0.
      const o = -Math.round(behindUtc);
      return { epochMs, utcOffsetMinutes: o === 0 ? 0 : o };
    },
  };
}

export const systemClock: ClockAdapter = createSystemClock();
