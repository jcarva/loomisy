/** Acceptance criteria AC-2, AC-3, AC-6, AC-6b, AC-7, AC-8, AC-9, AC-10 and AC-18 (construct part). */
import * as fc from 'fast-check';
import {
  arbFrame,
  arbProportions,
  arbValidPose,
} from '../../../test/support/construction/arbitraries';
import {
  accepted,
  allPoints,
  lineById,
  linePoints,
  presentLineIds,
  upOf,
} from '../../../test/support/construction/output';
import {
  DEFAULT_IMAGE,
  defaultFace,
  syntheticInput,
} from '../../../test/support/construction/synthetic';
import { construct } from './construct';
import { EPS } from './limits';
import { chinCorner, jawAngle, SIDE_PLANE_D, sideSign } from './model';
import { projectPoint } from './projection';
import { rotate, rotationMatrix, type Vec3 } from './rotation';
import { STAGES } from './stages';
import type { HeadPose, LineId } from './types';

const SEED = 20261203;
const MODES = ['fitted', 'ideal'] as const;
const at = (pose: Partial<HeadPose>, mode: 'fitted' | 'ideal' = 'ideal') =>
  accepted(
    construct(syntheticInput(defaultFace({ yaw: 0, pitch: 0, roll: 0, ...pose })), {
      proportionMode: mode,
    }),
  );
const degrees = (rad: number) => (rad * 180) / Math.PI;

describe('AC-2: front view', () => {
  const check = (res: ReturnType<typeof at>) => {
    const { c, r } = res.model.frame;
    const face = lineById(res, 'centre.face')!.segments[0];
    const first = face[0];
    const last = face[face.length - 1];
    expect(
      Math.abs(degrees(Math.atan2(last[0] - first[0], last[1] - first[1]))),
    ).toBeLessThanOrEqual(1);
    for (const poly of lineById(res, 'centre.ball')!.segments) {
      const a = poly[0];
      const b = poly[poly.length - 1];
      expect(Math.abs(degrees(Math.atan2(b[0] - a[0], b[1] - a[1])))).toBeLessThanOrEqual(1);
    }
    for (const id of ['side.oval.l', 'side.oval.r'] as LineId[]) {
      const pts = linePoints(lineById(res, id)!);
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      expect(Math.max(...xs) - Math.min(...xs)).toBeLessThanOrEqual(0.02 * r);
      const height = Math.max(...ys) - Math.min(...ys);
      expect(Math.abs(height / r - 4 / 3)).toBeLessThanOrEqual(0.01 * (4 / 3));
      const left = id === 'side.oval.l';
      for (const x of xs) expect(left ? x > c.x : x < c.x).toBe(true);
    }
  };

  it('holds for the default face in both modes', () => {
    for (const mode of MODES) check(at({}, mode));
  });

  it('holds over frames and proportions, both modes (property, 200 runs)', () => {
    fc.assert(
      fc.property(
        arbFrame(),
        arbProportions(),
        fc.constantFrom(...MODES),
        ({ c, r }, proportions, mode) => {
          const input = syntheticInput({
            ...defaultFace({ yaw: 0, pitch: 0, roll: 0 }),
            c,
            r,
            proportions,
          });
          const res = construct(input, { proportionMode: mode });
          fc.pre(res.ok); // a short face (small thirds at a small r) is rejected, as in LM-013
          check(accepted(res));
        },
      ),
      { seed: SEED, numRuns: 200 },
    );
  });
});

describe('AC-3: roll', () => {
  const lean = (roll: number) => {
    const face = lineById(at({ roll }), 'centre.face')!.segments[0];
    const [a, b] = [face[0], face[face.length - 1]];
    return degrees(Math.atan2(-(b[0] - a[0]), b[1] - a[1]));
  };

  it.each([-20, -10, -1, 0, 1, 10, 20])('centre.face leans by %d degrees', (roll) => {
    expect(Math.abs(lean(roll) - roll)).toBeLessThanOrEqual(1);
    if (roll > 0) expect(lean(roll)).toBeGreaterThan(0);
  });

  it('holds for any roll (property, 200 runs)', () => {
    fc.assert(
      fc.property(fc.double({ min: -20, max: 20, noNaN: true }), (roll) => {
        expect(Math.abs(lean(roll) - roll)).toBeLessThanOrEqual(1);
      }),
      { seed: SEED, numRuns: 200 },
    );
  });
});

describe('AC-6: turned head', () => {
  const check = (yaw: number, pitch: number) => {
    const res = at({ yaw, pitch });
    const { c } = res.model.frame;
    const ovals = presentLineIds(res).filter((id) => id.startsWith('side.oval.'));
    const nearId: LineId = yaw > 0 ? 'side.oval.r' : 'side.oval.l';
    expect(ovals).toEqual([nearId]);
    const b = lineById(res, 'centre.face')!.segments[0][0];
    const pts = linePoints(lineById(res, nearId)!);
    if (yaw > 0) {
      expect(b[0]).toBeGreaterThan(c.x);
      expect(pts.every((p) => p[0] < c.x)).toBe(true);
    } else {
      expect(b[0]).toBeLessThan(c.x);
      expect(pts.every((p) => p[0] > c.x)).toBe(true);
    }
  };

  it('holds at the corners', () => {
    for (const yaw of [6, 45, -6, -45]) for (const pitch of [-20, 20]) check(yaw, pitch);
  });

  it('holds over the range (property, 300 runs)', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 6, max: 45, noNaN: true }),
        fc.double({ min: -20, max: 20, noNaN: true }),
        fc.boolean(),
        (yaw, pitch, mirror) => check(mirror ? -yaw : yaw, pitch),
      ),
      { seed: SEED, numRuns: 300 },
    );
  });
});

describe('AC-6b: far side lines at the 5 degree cut-off', () => {
  const sideLines = (yaw: number) =>
    presentLineIds(at({ yaw })).filter((id) =>
      /^(side\.oval|side\.earLine|browLine\.side)\./.test(id),
    );

  it('keeps both sides at 4.99 and the near side only at 5.01, both signs', () => {
    for (const sign of [1, -1]) {
      expect(sideLines(sign * 4.99)).toHaveLength(6);
      const near = sign > 0 ? 'r' : 'l';
      expect(sideLines(sign * 5.01)).toEqual([
        `side.oval.${near}`,
        `side.earLine.${near}`,
        `browLine.side.${near}`,
      ]);
    }
  });

  it('is inclusive with EPS (R-DET-3)', () => {
    for (const sign of [1, -1]) {
      expect(sideLines(sign * 5)).toHaveLength(6);
      expect(sideLines(sign * (5 + 1e-10))).toHaveLength(6);
      expect(sideLines(sign * (5 + 1e-6))).toHaveLength(3);
    }
  });
});

describe('AC-7: pitch moves B up or down', () => {
  const check = (pitch: number) => {
    const res = at({ pitch });
    const { c } = res.model.frame;
    const b = lineById(res, 'centre.face')!.segments[0][0];
    const brow = lineById(res, 'browLine.ball')!.segments;
    expect(brow).toHaveLength(1);
    const poly = brow[0];
    const mid = poly[(poly.length - 1) / 2];
    const [p1, p2] = [poly[0], poly[poly.length - 1]];
    const chordY = p1[1] + ((p2[1] - p1[1]) * (mid[0] - p1[0])) / (p2[0] - p1[0]);
    if (pitch > 0) {
      expect(b[1]).toBeLessThan(c.y);
      expect(mid[1]).toBeLessThan(chordY);
    } else {
      expect(b[1]).toBeGreaterThan(c.y);
      expect(mid[1]).toBeGreaterThan(chordY);
    }
  };

  it.each([2.01, 10, 20, -2.01, -10, -20])('holds at pitch %d', check);

  it('holds over the range (property, 200 runs)', () => {
    fc.assert(
      fc.property(fc.double({ min: 2.01, max: 20, noNaN: true }), fc.boolean(), (p, neg) =>
        check(neg ? -p : p),
      ),
      { seed: SEED, numRuns: 200 },
    );
  });
});

describe('AC-8: ear height between the brow and nose lines', () => {
  const check = (
    yaw: number,
    pitch: number,
    roll: number,
    mode: 'fitted' | 'ideal',
    pro?: object,
  ) => {
    const input = syntheticInput({ ...defaultFace({ yaw, pitch, roll }), proportions: pro });
    const res = accepted(construct(input, { proportionMode: mode }));
    for (const id of ['ear.l', 'ear.r'] as LineId[]) {
      const ear = lineById(res, id);
      if (!ear) continue;
      const s = sideSign(id === 'ear.l' ? 'left' : 'right');
      const ups = linePoints({ ...ear, segments: ear.segmentsHead }).map((q) => -q[1]);
      const brow = upOf(res.model, [s * SIDE_PLANE_D, 0, 0]);
      const nose = upOf(res.model, [s * SIDE_PLANE_D, -res.model.tN, 0]);
      expect(Math.abs(Math.max(...ups) - brow)).toBeLessThanOrEqual(0.05);
      expect(Math.abs(Math.min(...ups) - nose)).toBeLessThanOrEqual(0.05);
    }
  };

  it.each([
    [0, 5, 0],
    [0, -5, 0],
    [15, 5, 0],
    [-15, -5, 10],
    [0, 0, 20],
  ])('holds at yaw %d, pitch %d, roll %d', (yaw, pitch, roll) => {
    for (const mode of MODES) check(yaw, pitch, roll, mode);
  });

  it('holds for any yaw, |pitch| <= 5, any roll (property, 300 runs)', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -45, max: 45, noNaN: true }),
        fc.double({ min: -5, max: 5, noNaN: true }),
        fc.double({ min: -20, max: 20, noNaN: true }),
        fc.constantFrom(...MODES),
        arbProportions(),
        (yaw, pitch, roll, mode, pro) => check(yaw, pitch, roll, mode, pro),
      ),
      { seed: SEED, numRuns: 300 },
    );
  });
});

describe('AC-9: ear extent in the front view', () => {
  it('reaches about 0.912 r from the centre, both ears', () => {
    for (const mode of MODES) {
      const res = at({}, mode);
      const { c, r } = res.model.frame;
      for (const id of ['ear.l', 'ear.r'] as LineId[]) {
        const widest =
          Math.max(...linePoints(lineById(res, id)!).map((p) => Math.abs(p[0] - c.x))) / r;
        expect(widest).toBeGreaterThanOrEqual(0.85);
        expect(widest).toBeLessThanOrEqual(1.0);
        expect(Math.abs(widest - (SIDE_PLANE_D + Math.sin(Math.PI / 6) / 3))).toBeLessThan(0.01);
      }
    }
  });
});

describe('AC-10: far ear and far jaw cut-offs', () => {
  const has = (yaw: number, id: LineId) => presentLineIds(at({ yaw })).includes(id);

  it('keeps the far ear to 15 and the far jaw to 25, drops them above, both signs', () => {
    for (const sign of [1, -1]) {
      const [farEar, nearEar]: LineId[] = sign > 0 ? ['ear.l', 'ear.r'] : ['ear.r', 'ear.l'];
      const [farJaw, nearJaw]: LineId[] = sign > 0 ? ['jaw.l', 'jaw.r'] : ['jaw.r', 'jaw.l'];
      expect(has(sign * 15, farEar)).toBe(true);
      expect(has(sign * 15.01, farEar)).toBe(false);
      expect(has(sign * 45, farEar)).toBe(false);
      expect(has(sign * 45, nearEar)).toBe(true);
      expect(has(sign * 25, farJaw)).toBe(true);
      expect(has(sign * 25.01, farJaw)).toBe(false);
      expect(has(sign * 45, farJaw)).toBe(false);
      expect(has(sign * 45, nearJaw)).toBe(true);
    }
  });

  it('is inclusive with EPS (R-DET-3)', () => {
    for (const sign of [1, -1]) {
      const ear: LineId = sign > 0 ? 'ear.l' : 'ear.r';
      const jaw: LineId = sign > 0 ? 'jaw.l' : 'jaw.r';
      expect(has(sign * (15 + 1e-10), ear)).toBe(true);
      expect(has(sign * (15 + 1e-6), ear)).toBe(false);
      expect(has(sign * (25 + 1e-10), jaw)).toBe(true);
      expect(has(sign * (25 + 1e-6), jaw)).toBe(false);
    }
  });
});

const CHORDS = ['browLine.side.l', 'browLine.side.r'] as LineId[];
const round2 = (v: number) => Math.round(v * 100) / 100;

type Accepted = ReturnType<typeof accepted>;

/** The end points of a straight model segment, by line id; null for other lines. */
function segmentEnds(model: Accepted['model'], id: LineId): [Vec3, Vec3] | null {
  const { tN, tC, wC, jaw } = model;
  switch (id) {
    case 'browLine.side.l':
    case 'browLine.side.r': {
      const s = sideSign(id.endsWith('.l') ? 'left' : 'right');
      return [
        [s * SIDE_PLANE_D, 0, 2 / 3],
        [s * SIDE_PLANE_D, 0, -2 / 3],
      ];
    }
    case 'jaw.l':
    case 'jaw.r': {
      const side = id.endsWith('.l') ? 'left' : 'right';
      return [jawAngle(side, jaw), chinCorner(side, tN, tC, wC)];
    }
    default:
      return null;
  }
}

/**
 * R-MOD-8, computed independently of `construct`: do the two ends of a straight segment
 * (both brow chords, both jaws) project to the same point after rounding to 0.01 px?
 */
function isDegenerateSegment(res: Accepted, id: LineId): boolean {
  const ends = segmentEnds(res.model, id);
  if (!ends) return false;
  const { yaw, pitch, frame } = res.model;
  const rot = rotationMatrix({ yaw, pitch, roll: frame.roll });
  const [a, b] = ends.map((v) => projectPoint(frame, rot, v));
  return round2(a.x) === round2(b.x) && round2(a.y) === round2(b.y);
}

const SEGMENTS = [...CHORDS, 'jaw.l', 'jaw.r'] as LineId[];

describe('AC-18 (construct part): property over poses, frames and proportions', () => {
  const CLAMPED: { tN: number; tC: number; wC: number; jaw: { y: number; z: number } } = {
    tN: 0.95,
    tC: 0.4,
    wC: 0.9,
    jaw: { y: -1.1, z: -1 / 3 },
  };
  const expectedAbsent = (yaw: number): Set<LineId> => {
    const absent = new Set<LineId>();
    const far = yaw > EPS ? 'l' : yaw < -EPS ? 'r' : null;
    if (far === null) return absent;
    const a = Math.abs(yaw);
    if (a > 5 + EPS) {
      absent.add(`side.oval.${far}`);
      absent.add(`side.earLine.${far}`);
      absent.add(`browLine.side.${far}`);
    }
    if (a > 15 + EPS) absent.add(`ear.${far}`);
    if (a > 25 + EPS) absent.add(`jaw.${far}`);
    return absent;
  };
  const ALL = STAGES.flatMap((st) => st.lines.map((l) => l.id));

  it('holds', () => {
    fc.assert(
      fc.property(
        arbValidPose(),
        arbFrame(),
        fc.oneof(arbProportions(), fc.constant(CLAMPED)),
        fc.constantFrom(...MODES),
        (pose, { c, r }, proportions, mode) => {
          const res = construct(syntheticInput({ ...defaultFace(pose), c, r, proportions }), {
            proportionMode: mode,
          });
          fc.pre(res.ok);
          const ok = accepted(res);
          const { r: fitted } = ok.model.frame;
          // (a) numbers, (b) inside the image extended by r
          let finite = true;
          let inside = true;
          for (const p of allPoints(ok)) {
            if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) finite = false;
            if (p[0] < -fitted || p[0] > DEFAULT_IMAGE.width + fitted) inside = false;
            if (p[1] < -fitted || p[1] > DEFAULT_IMAGE.height + fitted) inside = false;
          }
          expect(finite).toBe(true);
          expect(inside).toBe(true);
          // (c) absent lines are exactly the R-MOD-7 set
          const present = new Set(presentLineIds(ok));
          const absent = new Set(ALL.filter((id) => !present.has(id)));
          // R-MOD-8: the R-MOD-7 set plus any straight segment whose ends round to one point
          const wanted = expectedAbsent(pose.yaw);
          for (const id of SEGMENTS) if (isDegenerateSegment(ok, id)) wanted.add(id);
          expect([...absent].sort()).toEqual([...wanted].sort());
          // (d) anchors, (e) every stage has a line
          for (const id of ['ball.outline', 'centre.ball', 'centre.face'] as LineId[]) {
            expect(present.has(id)).toBe(true);
          }
          expect(ok.stages.every((s) => s.lines.length > 0)).toBe(true);
        },
      ),
      { seed: SEED, numRuns: 300 },
    );
  });

  it('keeps a visible part of every ball line at the worst pose', () => {
    const res = accepted(
      construct(
        syntheticInput({
          ...defaultFace({ yaw: 45, pitch: -20, roll: 0 }),
          proportions: { tN: 0.85, tC: 0.5, wC: 0.5, jaw: { y: -1, z: -1 / 6 } },
        }),
        { proportionMode: 'fitted' },
      ),
    );
    for (const id of [
      'centre.ball',
      'browLine.ball',
      'hairline.ball',
      'noseLine.ball',
    ] as LineId[]) {
      expect(lineById(res, id)).toBeDefined();
    }
  });
});

describe('R-MOD-8: a degenerate brow chord is omitted', () => {
  const poses: [number, number][] = [];
  for (const y of [0, 0.0005, 0.002, 0.005, 0.01, 0.02, 0.05, 0.2, -0.002, -0.05]) {
    for (const p of [0, 0.002, 0.01, 0.05, -0.002, -0.03, 0.2]) poses.push([y, p]);
  }

  it('omits a chord exactly when its rounded ends coincide, near the exact front view', () => {
    let omitted = 0;
    let kept = 0;
    for (const [yaw, pitch] of poses) {
      for (const roll of [0, 13]) {
        const ok = accepted(
          construct(syntheticInput(defaultFace({ yaw, pitch, roll })), {
            proportionMode: 'fitted',
          }),
        );
        const present = new Set(presentLineIds(ok));
        for (const id of CHORDS) {
          const degenerate = isDegenerateSegment(ok, id);
          expect(present.has(id)).toBe(!degenerate);
          if (degenerate) omitted += 1;
          else kept += 1;
        }
        expect(present.has('browLine.ball')).toBe(true);
      }
    }
    expect(omitted).toBeGreaterThan(0);
    expect(kept).toBeGreaterThan(0);
  });

  it('keeps both chords from 0.2 degrees', () => {
    for (const roll of [0, 13]) {
      const ok = accepted(
        construct(syntheticInput(defaultFace({ yaw: 0.2, pitch: 0, roll })), {
          proportionMode: 'fitted',
        }),
      );
      for (const id of CHORDS) expect(presentLineIds(ok)).toContain(id);
    }
  });
});

describe('R-MOD-8: the far jaw along J to C', () => {
  /** Yaw and pitch (degrees) at which the segment J -> C of the far (left) jaw projects to a point. */
  function farJawPose(model: Accepted['model']): [number, number] {
    const [j, c] = segmentEnds(model, 'jaw.l') as [Vec3, Vec3];
    const d: Vec3 = [c[0] - j[0], c[1] - j[1], c[2] - j[2]];
    const screen = (yaw: number, pitch: number): [number, number] => {
      const v = rotate(rotationMatrix({ yaw, pitch, roll: 0 }), d);
      return [v[0], v[1]];
    };
    let yaw = 23;
    let pitch = 15;
    for (let i = 0; i < 50; i++) {
      const [f0, g0] = screen(yaw, pitch);
      const h = 1e-6;
      const [f1, g1] = screen(yaw + h, pitch);
      const [f2, g2] = screen(yaw, pitch + h);
      const a = (f1 - f0) / h;
      const b = (f2 - f0) / h;
      const c2 = (g1 - g0) / h;
      const e = (g2 - g0) / h;
      const det = a * e - b * c2;
      yaw -= (e * f0 - b * g0) / det;
      pitch -= (a * g0 - c2 * f0) / det;
    }
    return [yaw, pitch];
  }

  const canonical = at({}).model;
  const [yaw0, pitch0] = farJawPose(canonical);

  it('finds the pose near yaw 23 and pitch 14.7 degrees', () => {
    expect(yaw0).toBeCloseTo(23.0, 0);
    expect(pitch0).toBeCloseTo(14.7, 0);
  });

  it('omits jaw.l exactly there, keeps it 0.1 degrees away, and keeps the near jaw and S7', () => {
    const exact = at({ yaw: yaw0, pitch: pitch0 });
    expect(presentLineIds(exact)).not.toContain('jaw.l');
    expect(isDegenerateSegment(exact, 'jaw.l')).toBe(true);
    expect(presentLineIds(exact)).toContain('jaw.r');
    expect(exact.stages.find((s) => s.id === 'jaw')?.lines.length).toBeGreaterThan(0);
    for (const [dy, dp] of [
      [0.1, 0],
      [-0.1, 0],
      [0, 0.1],
      [0, -0.1],
    ]) {
      const near = at({ yaw: yaw0 + dy, pitch: pitch0 + dp });
      expect(presentLineIds(near)).toContain('jaw.l');
      expect(isDegenerateSegment(near, 'jaw.l')).toBe(false);
    }
  });
});

describe('AC-11b: coincident landmark pairs (R-IN-7)', () => {
  const PAIRS = [
    ['L4', 'L6', 'eye.r'],
    ['L5', 'L7', 'eye.l'],
    ['L8', 'L9', 'nose.base'],
    ['L10', 'L11', 'mouth.line'],
  ] as const;
  const valid = () => syntheticInput(defaultFace({ yaw: 0, pitch: 0, roll: 0 }));
  const moved = (a: string, b: string, dx: number) => {
    const input = valid();
    const pa = input.landmarks[a as 'L4'] as { x: number; y: number };
    return {
      ...input,
      landmarks: { ...input.landmarks, [b]: { x: pa.x + dx, y: pa.y } },
    };
  };

  it.each(PAIRS)('rejects %s = %s with FACE_UNCLEAR', (a, b) => {
    const res = construct(moved(a, b, 0), { proportionMode: 'ideal' });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe('FACE_UNCLEAR');
  });

  it('checks coincident pairs before the cut-off check', () => {
    const input = moved('L4', 'L6', 0);
    const cut = { ...input.landmarks, L4: { x: -5, y: 500 }, L6: { x: -5, y: 500 } };
    const res = construct({ ...input, landmarks: cut }, { proportionMode: 'ideal' });
    expect(res.ok ? null : res.reason).toBe('FACE_UNCLEAR');
  });

  it.each(PAIRS)('rejects %s and %s 0.99 px apart', (a, b) => {
    const res = construct(moved(a, b, 0.99), { proportionMode: 'ideal' });
    expect(res.ok).toBe(false);
  });

  it.each(PAIRS)('accepts %s and %s exactly 1 px apart, with %s present', (a, b, id) => {
    const res = accepted(construct(moved(a, b, 1), { proportionMode: 'ideal' }));
    expect(presentLineIds(res)).toContain(id);
    for (const line of ['eye.r', 'eye.l', 'nose.base', 'mouth.line'] as LineId[]) {
      expect(presentLineIds(res)).toContain(line);
    }
  });
});
