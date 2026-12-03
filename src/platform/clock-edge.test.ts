import { createFakeClock } from '../../test/support/fake-clock';
import { createSystemClock } from './clock';
import { localToday, tryLocalToday } from './today';

// Tester additions for LM-018: -0 and range edges at the adapter and today.ts level.

describe('createSystemClock offsets', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each([0, -0])('reports behind-UTC %p as +0, not -0', (behind) => {
    jest.spyOn(Date.prototype, 'getTimezoneOffset').mockReturnValue(behind);
    const { utcOffsetMinutes } = createSystemClock(() => 1_000).now();
    expect(Object.is(utcOffsetMinutes, 0)).toBe(true);
  });

  it('rounds a fractional offset to whole minutes', () => {
    jest.spyOn(Date.prototype, 'getTimezoneOffset').mockReturnValue(44.5);
    const clock = createSystemClock(() => Date.parse('2026-12-01T12:00:00Z'));
    expect(Number.isInteger(clock.now().utcOffsetMinutes)).toBe(true);
    let today: string | null = null;
    expect(() => {
      today = tryLocalToday(clock);
    }).not.toThrow();
    expect(today === null || /^\d{4}-\d{2}-\d{2}$/.test(today)).toBe(true);
  });

  it.each([
    [-840, 840],
    [720, -720],
    [-345, 345],
    [300, -300],
  ])('negates %p to %p', (behind, expected) => {
    jest.spyOn(Date.prototype, 'getTimezoneOffset').mockReturnValue(behind);
    expect(createSystemClock(() => 1_000).now().utcOffsetMinutes).toBe(expected);
  });
});

describe('localToday and tryLocalToday at the edges', () => {
  const at = (iso: string, utcOffsetMinutes: number) =>
    createFakeClock({ epochMs: Date.parse(iso), utcOffsetMinutes });

  it('Kiritimati and Pago Pago on the same instant are two days apart at the extremes', () => {
    expect(localToday(at('2026-12-01T11:00:00Z', 840))).toBe('2026-12-02');
    expect(localToday(at('2026-12-01T11:00:00Z', -720))).toBe('2026-11-30');
  });

  it('the year 2000 and 9999 edges', () => {
    expect(localToday(at('2000-01-01T00:00:00Z', 0))).toBe('2000-01-01');
    expect(tryLocalToday(at('1999-12-31T23:59:59.999Z', 0))).toBeNull();
    expect(() => localToday(at('1999-12-31T23:59:59.999Z', 0))).toThrow(RangeError);
    expect(localToday(at('9999-12-31T23:59:59.999Z', 0))).toBe('9999-12-31');
    expect(tryLocalToday(at('9999-12-31T23:59:59.999Z', 1))).toBeNull();
  });

  it('-0 offset', () => {
    expect(tryLocalToday(at('2026-12-01T23:59:59.999Z', -0))).toBe('2026-12-01');
  });

  it('reads the clock exactly once per call', () => {
    const now = jest.fn(() => ({
      epochMs: Date.parse('2026-12-01T00:00:00Z'),
      utcOffsetMinutes: 0,
    }));
    localToday({ now });
    tryLocalToday({ now });
    expect(now).toHaveBeenCalledTimes(2);
  });
});
