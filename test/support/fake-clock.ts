import type { ClockAdapter, ClockReading } from '../../src/platform/clock';

export interface FakeClock extends ClockAdapter {
  set(reading: ClockReading): void;
  advance(ms: number): void;
}

/** A clock for tests (R-CP-62): the reading changes only through `set` and `advance`. */
export function createFakeClock(initial: ClockReading): FakeClock {
  let reading: ClockReading = { ...initial };
  return {
    now: () => ({ ...reading }),
    set(next) {
      reading = { ...next };
    },
    advance(ms) {
      reading = { ...reading, epochMs: reading.epochMs + ms };
    },
  };
}
