import { defaultFace, syntheticInput } from '../../../test/support/construction/synthetic';
import { construct, PITCH_MAX, ROLL_MAX, YAW_MAX } from '../construction';
import { rateComplexity } from './rate';

const AT = (k: number, max: number) => k * max;

describe('R-CX-3 against construction AC-18', () => {
  const poses = [-1, 0, 1].flatMap((a) =>
    [-1, 0, 1].flatMap((b) =>
      [-1, 0, 1].map((c) => ({
        yaw: AT(a, YAW_MAX),
        pitch: AT(b, PITCH_MAX),
        roll: AT(c, ROLL_MAX),
      })),
    ),
  );
  poses.push({ yaw: 12.5, pitch: -6.25, roll: 3 }, { yaw: -33, pitch: 14, roll: -11 });

  it.each(poses.map((p) => [JSON.stringify(p), p] as const))(
    'rates every pose construct accepts: %s',
    (_name, pose) => {
      const result = construct(syntheticInput(defaultFace(pose)));
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      const rating = rateComplexity(result.model);
      expect(rating.score).toBeGreaterThanOrEqual(0);
      expect(rating.score).toBeLessThanOrEqual(100);
    },
  );
});
