import { createFakeClock } from './fake-clock';

describe('createFakeClock', () => {
  it('returns the initial reading and changes it with set and advance', () => {
    const clock = createFakeClock({ epochMs: 1000, utcOffsetMinutes: 60 });
    expect(clock.now()).toEqual({ epochMs: 1000, utcOffsetMinutes: 60 });
    clock.advance(500);
    expect(clock.now()).toEqual({ epochMs: 1500, utcOffsetMinutes: 60 });
    clock.set({ epochMs: 9, utcOffsetMinutes: -300 });
    expect(clock.now()).toEqual({ epochMs: 9, utcOffsetMinutes: -300 });
  });

  it('hands out copies', () => {
    const clock = createFakeClock({ epochMs: 1, utcOffsetMinutes: 0 });
    const reading = clock.now() as { epochMs: number };
    reading.epochMs = 99;
    expect(clock.now().epochMs).toBe(1);
  });
});
