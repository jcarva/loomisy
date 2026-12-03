import { EPS } from './limits';
import { rotationMatrix } from './rotation';
import { angleList, sampleModelCurve } from './sampling';
import { modelCurve } from './curves';
import { STAGES, type LineDef } from './stages';
import { isFarSide, isFrontFacing, ruleVisible } from './visibility';
import type { LoomisModel } from './types';

const LINES = STAGES.flatMap((s) => s.lines);
const by = (id: string): LineDef => LINES.find((l) => l.id === id) as LineDef;

const MODEL: LoomisModel = {
  frame: { c: { x: 0, y: 0 }, r: 1, roll: 0 },
  yaw: 0,
  pitch: 0,
  tH: 2 / 3,
  tN: 2 / 3,
  tC: 2 / 3,
  wC: 0.5,
  jaw: { y: -1, z: -1 / 6 },
  residual: 0,
  proportionMode: 'ideal',
};

describe('R-MOD-7: ruleVisible', () => {
  const FAR_CUT: Record<string, number> = {
    'side.oval': 5,
    'side.earLine': 5,
    'browLine.side': 5,
    ear: 15,
    jaw: 25,
  };
  const cutoffOf = (id: string) => {
    const base = id.replace(/\.[lr]$/, '');
    return FAR_CUT[base];
  };

  it('keeps every line at yaw 0 and every near line and uncut line at every yaw', () => {
    for (const def of LINES) {
      expect(ruleVisible(def, 0)).toBe(true);
      for (const yaw of [-45, -25.01, -5.01, 5.01, 25.01, 45]) {
        const cut = cutoffOf(def.id);
        const far = def.side !== null && (yaw > 0 ? def.side === 'left' : def.side === 'right');
        const expected = !(cut !== undefined && far && Math.abs(yaw) > cut);
        expect(ruleVisible(def, yaw)).toBe(expected);
      }
    }
  });

  it('cuts the far lines just above 5, 15 and 25 and keeps them at the limit (R-DET-3)', () => {
    for (const sign of [1, -1]) {
      const far = (id: string) => (sign > 0 ? `${id}.l` : `${id}.r`);
      const near = (id: string) => (sign > 0 ? `${id}.r` : `${id}.l`);
      for (const [id, limit] of [
        ['side.oval', 5],
        ['side.earLine', 5],
        ['browLine.side', 5],
        ['ear', 15],
        ['jaw', 25],
      ] as const) {
        expect(ruleVisible(by(far(id)), sign * limit)).toBe(true);
        expect(ruleVisible(by(far(id)), sign * (limit + 1e-10))).toBe(true);
        expect(ruleVisible(by(far(id)), sign * (limit + 1e-6))).toBe(false);
        expect(ruleVisible(by(near(id)), sign * 45)).toBe(true);
      }
    }
  });

  it('does not cut the centre, ball and face lines', () => {
    for (const id of ['ball.outline', 'centre.ball', 'chin.line', 'eye.l', 'mouth.line']) {
      expect(ruleVisible(by(id), 45)).toBe(true);
      expect(ruleVisible(by(id), -45)).toBe(true);
    }
  });
});

describe('isFarSide', () => {
  it('is false for both sides within EPS of yaw 0', () => {
    for (const yaw of [0, 1e-10, -1e-10]) {
      expect(isFarSide('left', yaw)).toBe(false);
      expect(isFarSide('right', yaw)).toBe(false);
    }
  });
  it('is the left for a positive yaw and the right for a negative yaw', () => {
    expect(isFarSide('left', 10)).toBe(true);
    expect(isFarSide('right', 10)).toBe(false);
    expect(isFarSide('right', -10)).toBe(true);
    expect(isFarSide('left', -10)).toBe(false);
  });
});

describe('isFrontFacing', () => {
  it('needs z > EPS', () => {
    // the identity rotation: the normal z is the point z
    const rot = rotationMatrix({ yaw: 0, pitch: 0, roll: 0 });
    expect(isFrontFacing(rot, [0, 0, EPS])).toBe(false);
    expect(isFrontFacing(rot, [0, 0, EPS + 1e-12])).toBe(true);
    expect(isFrontFacing(rot, [0, 0, -1])).toBe(false);
  });
});

describe('R-MOD-7: clipping of the ball lines', () => {
  it('stops the brow latitude at theta = 45 degrees at yaw 45 (cos(theta + yaw) = 0)', () => {
    const rot = rotationMatrix({ yaw: 45, pitch: 0, roll: 0 });
    const curve = modelCurve(by('browLine.ball'), MODEL)!;
    const polylines = sampleModelCurve(curve, rot);
    expect(polylines).toHaveLength(1);
    const rho = 1;
    const first = polylines[0][0];
    const last = polylines[0][polylines[0].length - 1];
    // the near end sits on the side plane, the far end at the crossing
    expect(Math.abs(first[0])).toBeLessThanOrEqual(Math.sqrt(5) / 3 + 1e-12);
    const thetaDeg = (Math.atan2(last[0], last[2] / rho) * 180) / Math.PI;
    expect(Math.abs(thetaDeg - 45)).toBeLessThan(1e-6);
  });

  it('starts centre.ball at theta = 70 degrees at pitch 20 (cos(theta + pitch) = 0)', () => {
    const rot = rotationMatrix({ yaw: 0, pitch: 20, roll: 0 });
    const curve = modelCurve(by('centre.ball'), MODEL)!;
    const [polyline] = sampleModelCurve(curve, rot);
    const start = polyline[0];
    const theta = (Math.asin(start[1]) * 180) / Math.PI;
    expect(Math.abs(theta - 70)).toBeLessThan(1e-6);
  });

  it('keeps latitude ends inside the side planes', () => {
    const d = Math.sqrt(5) / 3;
    for (const id of ['browLine.ball', 'hairline.ball', 'noseLine.ball']) {
      const curve = modelCurve(by(id), MODEL)!;
      const [polyline] = sampleModelCurve(curve, rotationMatrix({ yaw: 0, pitch: 0, roll: 0 }));
      for (const p of polyline) expect(Math.abs(p[0])).toBeLessThanOrEqual(d + 1e-12);
    }
  });

  it('has a symmetric angle list for the brow latitude', () => {
    const a = (Math.asin(Math.sqrt(5) / 3) * 180) / Math.PI;
    const list = angleList(-a, a);
    expect(list).toHaveLength(51);
    expect(list[25]).toBe(0);
  });
});
