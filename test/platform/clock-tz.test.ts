import { execFileSync } from 'node:child_process';
import path from 'node:path';

import { localToday } from '../../src/platform/today';
import { DATE_CASES } from '../support/date-cases';

const PROBE = path.join(__dirname, '..', 'support', 'tz-probe.mjs');
const ZONES = [...new Set(DATE_CASES.map((c) => c.zone))];

const ZONE_NAMES: Record<string, string[]> = {
  'Asia/Kathmandu': ['Asia/Kathmandu', 'Asia/Katmandu'],
};

// Setting process.env.TZ inside a Jest test file does not reach Node (Jest wraps process.env),
// so each zone runs in its own child process that starts with TZ set.
function probe(zone: string, instants: number[]) {
  const out = execFileSync(process.execPath, [PROBE, JSON.stringify(instants)], {
    // NODE_ENV is set only because Expo's global typing makes it required on ProcessEnv.
    env: { PATH: process.env.PATH ?? '', TZ: zone, NODE_NO_WARNINGS: '1', NODE_ENV: 'test' },
    encoding: 'utf8',
    timeout: 15000,
  });
  return JSON.parse(out) as {
    zone: string;
    offsetsAreNotNegativeZero: boolean;
    readings: { epochMs: number; utcOffsetMinutes: number }[];
  };
}

describe('system clock with TZ set per zone (AC-GM-18)', () => {
  it.each(ZONES)('%s', (zone) => {
    const cases = DATE_CASES.filter((c) => c.zone === zone);
    const result = probe(
      zone,
      cases.map((c) => Date.parse(c.instant)),
    );
    // ICU may report an older alias of the same zone.
    expect(ZONE_NAMES[zone] ?? [zone]).toContain(result.zone);
    cases.forEach((c, i) => {
      const reading = result.readings[i];
      expect(reading.epochMs).toBe(Date.parse(c.instant));
      expect(reading.utcOffsetMinutes).toBe(c.offset);
      expect(localToday({ now: () => reading })).toBe(c.date);
    });
  });

  it('reports a zero offset as 0, not -0', () => {
    const { readings, offsetsAreNotNegativeZero } = probe('Europe/Lisbon', [
      Date.parse('2026-12-01T23:30:00Z'),
    ]);
    expect(readings[0].utcOffsetMinutes).toBe(0);
    expect(offsetsAreNotNegativeZero).toBe(true);
  });
});
