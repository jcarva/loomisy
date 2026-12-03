import { EPS as MATH_EPS } from '../math/eps';
import * as barrel from './index';
import {
  EPS,
  FIT_MAX_AXIS_DEG,
  FIT_MAX_RESIDUAL,
  isAbove,
  isBelow,
  MIN_FACE_FRACTION,
  MIN_FACE_PX,
  PITCH_MAX,
  ROLL_MAX,
  WIDTH_FAR_MAX,
  YAW_MAX,
} from './limits';

describe('limits (R-IN-5, R-DET-3)', () => {
  it('re-exports the one shared EPS', () => {
    expect(Object.is(EPS, MATH_EPS)).toBe(true);
    expect(EPS).toBe(1e-9);
    expect(Object.is(barrel.EPS, MATH_EPS)).toBe(true);
  });

  it('holds the spec values', () => {
    expect([YAW_MAX, PITCH_MAX, ROLL_MAX]).toEqual([45, 20, 20]);
    expect([MIN_FACE_FRACTION, MIN_FACE_PX]).toEqual([0.2, 150]);
    expect([WIDTH_FAR_MAX, FIT_MAX_RESIDUAL, FIT_MAX_AXIS_DEG]).toEqual([15, 0.15, 10]);
  });

  it('isAbove and isBelow use the tolerance at limit, limit +- 1e-10 and limit +- 1e-6', () => {
    expect(isAbove(45, 45)).toBe(false);
    expect(isAbove(45 + 1e-10, 45)).toBe(false);
    expect(isAbove(45 + 1e-6, 45)).toBe(true);
    expect(isAbove(45 - 1e-6, 45)).toBe(false);
    expect(isBelow(45, 45)).toBe(false);
    expect(isBelow(45 - 1e-10, 45)).toBe(false);
    expect(isBelow(45 - 1e-6, 45)).toBe(true);
    expect(isBelow(45 + 1e-6, 45)).toBe(false);
  });
});
