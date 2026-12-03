import { modelOf } from '../../../test/support/complexity/model';
import { EPS } from '../math/eps';
import { chooseReasons, rateComplexity } from './rate';

const K = 'complexity.reason.';

// Added by the tester: pins R-CX-9 (half up with EPS, not floor or Math.round) and the EPS
// tolerances of R-CX-17, which the worked examples leave unconstrained.
describe('R-CX-9: score rounding', () => {
  it('rounds a fraction of .56 up (not floor): yaw 5 gives 5.56, score 6', () => {
    expect(rateComplexity(modelOf({ yaw: 5 })).score).toBe(6);
  });

  it.each([
    [0.45, 1],
    [2.25, 3],
    [3.15, 4],
    [25.65, 29],
    [35.55, 40],
    [40.05, 45],
  ])(
    'rounds an exact half up even when the float sits just below it: yaw %p gives %p',
    (yaw, score) => {
      expect(rateComplexity(modelOf({ yaw })).score).toBe(score);
    },
  );

  it('derives base points from the integer score: score 4 gives 11, score 6 gives 11', () => {
    expect(rateComplexity(modelOf({ yaw: 3.15 })).basePoints).toBe(11);
    expect(rateComplexity(modelOf({ yaw: 5 })).basePoints).toBe(11);
  });
});

describe('R-CX-17: EPS tolerances in chooseReasons', () => {
  it('counts a contribution within EPS below the threshold', () => {
    expect(chooseReasons({ turn: 3 - EPS / 2, tilt: 0, roll: 0 })).toEqual([`${K}turn`]);
  });

  it('does not count a contribution clearly below the threshold', () => {
    expect(chooseReasons({ turn: 3 - 2 * EPS, tilt: 0, roll: 0 })).toEqual([`${K}none`]);
  });

  it('treats turn and roll as tied within EPS: fixed order, turn first', () => {
    expect(chooseReasons({ turn: 10, tilt: 0, roll: 10 + EPS / 2 })).toEqual([
      `${K}turn`,
      `${K}roll`,
    ]);
  });

  it('does not tie turn and roll beyond EPS: the larger comes first', () => {
    expect(chooseReasons({ turn: 10, tilt: 0, roll: 10 + 2 * EPS })).toEqual([
      `${K}roll`,
      `${K}turn`,
    ]);
  });
});
