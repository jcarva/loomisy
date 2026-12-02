import { roundHalfUp } from './round';

describe('roundHalfUp', () => {
  it.each([
    [2.5, 3],
    [2.4999, 2],
    [69.49999999999999, 70],
    [69.4999, 69],
    [0, 0],
    [100, 100],
    [-2.5, -2],
    [-0.5, 0],
    [2.5 - 2e-9, 2],
    [2.5 - 0.5e-9, 3],
  ])('rounds %p to %p', (x, expected) => {
    expect(roundHalfUp(x)).toBe(expected);
  });
});
