import { createSystemClock, systemClock } from './clock';

describe('createSystemClock', () => {
  it('reads the instant once and returns an integer offset in range', () => {
    const nowMs = jest.fn(() => 1_000);
    const reading = createSystemClock(nowMs).now();
    expect(nowMs).toHaveBeenCalledTimes(1);
    expect(reading.epochMs).toBe(1_000);
    expect(Number.isInteger(reading.utcOffsetMinutes)).toBe(true);
    expect(reading.utcOffsetMinutes).toBeGreaterThanOrEqual(-720);
    expect(reading.utcOffsetMinutes).toBeLessThanOrEqual(840);
  });

  it('systemClock reads the current time', () => {
    expect(Math.abs(systemClock.now().epochMs - Date.now())).toBeLessThan(1000);
  });
});
