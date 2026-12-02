import { clamp } from './clamp';

describe('clamp', () => {
  it('returns the value when it is inside the range', () => {
    expect(clamp(40, 0, 100)).toBe(40);
  });

  it('keeps the bounds themselves', () => {
    expect(clamp(0, 0, 100)).toBe(0);
    expect(clamp(100, 0, 100)).toBe(100);
  });

  it('limits values outside the range', () => {
    expect(clamp(-5, 0, 100)).toBe(0);
    expect(clamp(130, 0, 100)).toBe(100);
  });

  it('throws when min is greater than max', () => {
    expect(() => clamp(1, 5, 2)).toThrow(RangeError);
  });
});
