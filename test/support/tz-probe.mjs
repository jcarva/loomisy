// Child script for the time-zone test (AC-GM-18). TZ is set by the parent when it starts this
// process. Loads the adapter source directly through Node's type stripping.
import { createSystemClock } from '../../src/platform/clock.ts';

const instants = JSON.parse(process.argv[2]);
const readings = instants.map((ms) => createSystemClock(() => ms).now());
process.stdout.write(
  JSON.stringify({
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    readings,
    // JSON turns -0 into 0, so the check happens here.
    offsetsAreNotNegativeZero: readings.every((r) => !Object.is(r.utcOffsetMinutes, -0)),
  }),
);
