import { arcThrough, ballOutlineCurve, eyeOutline, landmarkPolyline, modelCurve } from './curves';
import { EYE_LOWER_SAGITTA, EYE_UPPER_SAGITTA, SIDE_PLANE_D } from './model';
import { STAGES, type LineDef } from './stages';
import type { LoomisModel, XY } from './types';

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

describe('Appendix B: model curves', () => {
  it('has a curve for every model line and none for the image-space lines', () => {
    for (const def of LINES) {
      const expectNull = ['ball.outline', 'eye.l', 'eye.r', 'nose.base', 'mouth.line'];
      expect(modelCurve(def, MODEL) === null).toBe(expectNull.includes(def.id));
    }
  });

  it('puts the side oval on the plane x = s*d with radius 2/3, front edge first', () => {
    const c = modelCurve(by('side.oval.l'), MODEL);
    if (c?.kind !== 'arc') throw new Error('arc expected');
    expect(c.point(0)).toEqual([SIDE_PLANE_D, 0, 2 / 3]);
    const p = c.point(90);
    expect(p[0]).toBe(SIDE_PLANE_D);
    expect(p[1]).toBeCloseTo(2 / 3, 12);
    const r = modelCurve(by('side.oval.r'), MODEL);
    if (r?.kind !== 'arc') throw new Error('arc expected');
    expect(r.point(0)[0]).toBe(-SIDE_PLANE_D);
  });

  it('builds the segments', () => {
    const seg = (id: string) => {
      const c = modelCurve(by(id), MODEL);
      if (c?.kind !== 'segment') throw new Error('segment expected');
      return c.points;
    };
    expect(seg('side.earLine.l')).toEqual([
      [SIDE_PLANE_D, 2 / 3, 0],
      [SIDE_PLANE_D, -2 / 3, 0],
    ]);
    expect(seg('browLine.side.r')).toEqual([
      [-SIDE_PLANE_D, 0, 2 / 3],
      [-SIDE_PLANE_D, 0, -2 / 3],
    ]);
    expect(seg('centre.face')).toEqual([
      [0, 0, 1],
      [0, -4 / 3, 1],
    ]);
    expect(seg('noseLine.face')).toEqual([
      [-1 / 3, -2 / 3, 1],
      [1 / 3, -2 / 3, 1],
    ]);
    expect(seg('chin.line')).toEqual([
      [-0.25, -4 / 3, 1],
      [0.25, -4 / 3, 1],
    ]);
    expect(seg('jaw.l')).toEqual([
      [SIDE_PLANE_D, -1, -1 / 6],
      [0.25, -4 / 3, 1],
    ]);
    // the far jaw is the mirror of the near one
    expect(seg('jaw.r')[0]).toEqual([-SIDE_PLANE_D, -1, -1 / 6]);
  });

  it('runs centre.ball from the top (90) to B (0)', () => {
    const c = modelCurve(by('centre.ball'), MODEL);
    if (c?.kind !== 'arc') throw new Error('arc expected');
    expect([c.from, c.to, c.clipped]).toEqual([90, 0, true]);
    expect(c.point(0)).toEqual([0, 0, 1]);
  });

  it('lies on the unit sphere for the latitudes and stops at the side planes', () => {
    for (const id of ['browLine.ball', 'hairline.ball', 'noseLine.ball']) {
      const c = modelCurve(by(id), { ...MODEL, tH: 0.6, tN: 0.8 });
      if (c?.kind !== 'arc') throw new Error('arc expected');
      expect(c.from).toBe(-c.to);
      for (const a of [c.from, 0, c.to]) {
        const p = c.point(a);
        expect(Math.hypot(...p)).toBeCloseTo(1, 12);
        expect(Math.abs(p[0])).toBeLessThanOrEqual(SIDE_PLANE_D + 1e-12);
      }
    }
  });

  it('puts the ear front point (theta 180) on the ear line plane at y = -t_n / 2', () => {
    const c = modelCurve(by('ear.l'), MODEL);
    if (c?.kind !== 'arc') throw new Error('arc expected');
    const p = c.point(180);
    expect(p[0]).toBeCloseTo(SIDE_PLANE_D, 12);
    expect(p[1]).toBeCloseTo(-1 / 3, 12);
    expect(p[2]).toBeCloseTo(0, 12);
  });

  it('draws the ball outline as an image-space circle starting at image right', () => {
    const c = ballOutlineCurve({ c: { x: 10, y: 20 }, r: 5, roll: 0 });
    expect(c.point(0)).toEqual([15, 20]);
    expect(c.point(90)[1]).toBeCloseTo(25, 12);
  });
});

describe('R-ST-2: eyes', () => {
  const outer = { x: 100, y: 200 };
  const inner = { x: 160, y: 200 };

  const chordDist = (p: XY, a: XY, b: XY) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return ((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / l;
  };

  it('has 33 points, closed on the outer corner, inner corner at index 16', () => {
    const pts = eyeOutline(outer, inner, 0);
    expect(pts).toHaveLength(33);
    expect(pts[0]).toEqual([100, 200]);
    expect(pts[32]).toEqual([100, 200]);
    expect(pts[16]).toEqual([160, 200]);
  });

  it.each([0, 20, -20])('bulges up on the head-up side and down below, roll %d', (roll) => {
    const a = (roll * Math.PI) / 180;
    const up: XY = [Math.sin(a), -Math.cos(a)];
    const pts = eyeOutline(outer, inner, roll);
    const L = 60;
    const side = (p: XY) => (p[0] - 100) * up[0] + (p[1] - 200) * up[1];
    let maxUp = 0;
    let maxDown = 0;
    for (let i = 0; i <= 16; i++) maxUp = Math.max(maxUp, side(pts[i]));
    for (let i = 16; i <= 32; i++) maxDown = Math.min(maxDown, side(pts[i]));
    expect(maxUp).toBeGreaterThan(0);
    expect(maxDown).toBeLessThan(0);
    // the sagitta, measured from the chord, before rounding
    let hUp = 0;
    let hLow = 0;
    for (let i = 0; i <= 16; i++)
      hUp = Math.max(hUp, Math.abs(chordDist(pts[i], [100, 200], [160, 200])));
    for (let i = 16; i <= 32; i++)
      hLow = Math.max(hLow, Math.abs(chordDist(pts[i], [100, 200], [160, 200])));
    // sampling at 16 intervals hits the apex (middle of an even count)
    expect(hUp).toBeCloseTo(EYE_UPPER_SAGITTA * L, 9);
    expect(hLow).toBeCloseTo(EYE_LOWER_SAGITTA * L, 9);
  });

  it('is a circle: every sample is at the same distance from one centre', () => {
    const a: XY = [0, 0];
    const b: XY = [10, 0];
    const h = 2;
    const pts = arcThrough(a, b, [0, 1], h, 16);
    const r = (25 + h * h) / (2 * h);
    for (const p of pts) expect(Math.hypot(p[0] - 5, p[1] - (h - r))).toBeCloseTo(r, 9);
  });

  it('returns nothing when the corners coincide', () => {
    expect(eyeOutline(outer, outer, 0)).toEqual([]);
  });
});

describe('R-ST-1: landmark lines', () => {
  const lm = Object.fromEntries(
    Array.from({ length: 18 }, (_, i) => [`L${i + 1}`, { x: i, y: i * 2 }]),
  );
  const input = {
    image: { width: 1, height: 1 },
    faceCount: 1,
    faceSizes: [1],
    landmarks: lm,
  };
  it('uses the landmark points of the nose base and the mouth', () => {
    expect(landmarkPolyline(by('nose.base'), input, 0)).toEqual([
      [7, 14],
      [1, 2],
      [8, 16],
    ]);
    expect(landmarkPolyline(by('mouth.line'), input, 0)).toEqual([
      [9, 18],
      [11, 22],
      [10, 20],
    ]);
  });
  it('uses L4/L6 for the right eye and L5/L7 for the left eye', () => {
    const right = landmarkPolyline(by('eye.r'), input, 0)!;
    const left = landmarkPolyline(by('eye.l'), input, 0)!;
    expect(right[0]).toEqual([3, 6]);
    expect(right[16]).toEqual([5, 10]);
    expect(left[0]).toEqual([4, 8]);
    expect(left[16]).toEqual([6, 12]);
  });
  it('has none for the model lines', () => {
    expect(landmarkPolyline(by('ball.outline'), input, 0)).toBeNull();
  });
});
