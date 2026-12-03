import { rotationMatrix, type Vec3 } from './rotation';
import {
  angleList,
  CLIP_ITERATIONS,
  EYE_INTERVALS,
  ANGLE_STEP_DEG,
  sampleModelCurve,
  type ModelCurve,
} from './sampling';
import { isFrontFacing } from './visibility';
import { EPS } from './limits';

const ID = rotationMatrix({ yaw: 0, pitch: 0, roll: 0 });

describe('R-OUT-8: angle lists', () => {
  it('exports the constants', () => {
    expect([ANGLE_STEP_DEG, CLIP_ITERATIONS, EYE_INTERVALS]).toEqual([2, 30, 16]);
  });

  it('steps 0 to 360 in 2 degrees and includes the end (181 values)', () => {
    const list = angleList(0, 360);
    expect(list).toHaveLength(181);
    expect(list[0]).toBe(0);
    expect(list[1]).toBe(2);
    expect(list[180]).toBe(360);
  });

  it('runs 90 to 0 downwards (46 values)', () => {
    const list = angleList(90, 0);
    expect(list).toHaveLength(46);
    expect(list[0]).toBe(90);
    expect(list[1]).toBe(88);
    expect(list[45]).toBe(0);
  });

  it('is symmetric for -48.19 to 48.19 (51 values, both exact ends)', () => {
    const list = angleList(-48.19, 48.19);
    expect(list).toHaveLength(51);
    expect(list[0]).toBe(-48.19);
    expect(list[1]).toBe(-48);
    expect(list[25]).toBe(0);
    expect(list[49]).toBe(48);
    expect(list[50]).toBe(48.19);
    list.forEach((v, i) => expect(v + 0).toBe(-list[50 - i] + 0));
  });

  it('does not repeat a multiple of 2 that is within EPS of an end', () => {
    expect(angleList(0, 10 + 1e-12)).toEqual([0, 2, 4, 6, 8, 10 + 1e-12]);
    expect(angleList(-1e-12, 10)).toEqual([-1e-12, 2, 4, 6, 8, 10]);
    expect(angleList(0, 0.5)).toEqual([0, 0.5]);
  });

  it('never produces -0 inside the range', () => {
    for (const v of angleList(-10, 10)) expect(Object.is(v, -0)).toBe(false);
  });
});

describe('R-OUT-8: sampling a model curve', () => {
  it('outputs a straight segment as its two end points', () => {
    const a: Vec3 = [0, 0, 1];
    const b: Vec3 = [0, -1, 1];
    expect(sampleModelCurve({ kind: 'segment', points: [a, b] }, ID)).toEqual([[a, b]]);
  });

  it('closes a closed curve exactly', () => {
    const curve: ModelCurve = {
      kind: 'arc',
      from: 0,
      to: 360,
      point: (d) => [Math.sin((d * Math.PI) / 180), 0.123 * Math.cos((d * Math.PI) / 180), 0],
      closed: true,
      clipped: false,
    };
    const [polyline] = sampleModelCurve(curve, ID);
    expect(polyline).toHaveLength(181);
    expect(polyline[180]).toBe(polyline[0]);
  });

  it('bisects exactly 30 times per crossing and ends on a front-facing point', () => {
    const point = (d: number): Vec3 => [
      Math.sin((d * Math.PI) / 180),
      0,
      Math.cos((d * Math.PI) / 180),
    ];
    const curve: ModelCurve = {
      kind: 'arc',
      from: 0,
      to: 180,
      point,
      closed: false,
      clipped: true,
    };
    const probe = { iterations: 0 };
    const [polyline] = sampleModelCurve(curve, ID, probe);
    expect(probe.iterations).toBe(30);
    const last = polyline[polyline.length - 1];
    expect(isFrontFacing(ID, last)).toBe(true);
    expect(last[2]).toBeLessThan(1e-6);
    expect(last[2]).toBeGreaterThan(EPS);
  });

  it('splits a curve that leaves and re-enters into two polylines', () => {
    // z = cos(3 theta): visible, hidden, visible
    const point = (d: number): Vec3 => [0, 0, Math.cos((3 * d * Math.PI) / 180)];
    const curve: ModelCurve = {
      kind: 'arc',
      from: 0,
      to: 120,
      point,
      closed: false,
      clipped: true,
    };
    const probe = { iterations: 0 };
    const polylines = sampleModelCurve(curve, ID, probe);
    expect(polylines).toHaveLength(2);
    expect(probe.iterations).toBe(60);
    for (const p of polylines.flat()) expect(isFrontFacing(ID, p)).toBe(true);
  });

  it('returns no polyline for a curve that faces away everywhere', () => {
    const curve: ModelCurve = {
      kind: 'arc',
      from: 0,
      to: 10,
      point: () => [0, 0, -1],
      closed: false,
      clipped: true,
    };
    expect(sampleModelCurve(curve, ID)).toEqual([]);
  });
});
