import { createFakeClock } from '../../test/support/fake-clock';
import { localToday, tryLocalToday } from './today';

describe('localToday', () => {
  it('gives the date of one reading (Kathmandu boundary)', () => {
    const clock = createFakeClock({
      epochMs: Date.parse('2026-12-01T18:14:59.999Z'),
      utcOffsetMinutes: 345,
    });
    expect(localToday(clock)).toBe('2026-12-01');
    clock.advance(1);
    expect(localToday(clock)).toBe('2026-12-02');
  });

  it('gives the Tokyo row', () => {
    const clock = createFakeClock({
      epochMs: Date.parse('2026-12-01T16:00:00Z'),
      utcOffsetMinutes: 540,
    });
    expect(localToday(clock)).toBe('2026-12-02');
  });

  it('throws outside 2000 to 9999, while tryLocalToday gives null', () => {
    const clock = createFakeClock({ epochMs: 0, utcOffsetMinutes: 0 });
    expect(() => localToday(clock)).toThrow(RangeError);
    expect(tryLocalToday(clock)).toBeNull();
    clock.set({ epochMs: Date.parse('2026-12-01T00:00:00Z'), utcOffsetMinutes: 0 });
    expect(tryLocalToday(clock)).toBe('2026-12-01');
  });

  it('still throws on a bad offset', () => {
    const clock = createFakeClock({
      epochMs: Date.parse('2026-12-01T00:00:00Z'),
      utcOffsetMinutes: 841,
    });
    expect(() => tryLocalToday(clock)).toThrow(RangeError);
  });
});
