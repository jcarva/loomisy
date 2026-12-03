import * as fc from 'fast-check';
import {
  arbFrame,
  arbProportions,
  arbValidPose,
} from '../../../test/support/construction/arbitraries';
import {
  accepted,
  allLines,
  allPoints,
  lineById,
  linePoints,
  presentLineIds,
} from '../../../test/support/construction/output';
import {
  defaultFace,
  syntheticInput,
  type SyntheticFace,
} from '../../../test/support/construction/synthetic';
import { construct } from './construct';
import { fitConstruction } from './fit';
import { projectPoint } from './projection';
import { rotationMatrix } from './rotation';
import { STAGES } from './stages';
import {
  type ConstructionInput,
  type HeadPose,
  type LineId,
  REJECTION_REASONS,
  type RejectionReason,
  type XY,
} from './types';

const SEED = 20261203;
const POSE0: HeadPose = { yaw: 0, pitch: 0, roll: 0 };
const IDEAL = { proportionMode: 'ideal' } as const;
const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function distToSegment(p: XY, a: XY, b: XY): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(
    0,
    Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)),
  );
  return dist(p, [a[0] + t * dx, a[1] + t * dy]);
}

const build = (pose: HeadPose, extra: Partial<SyntheticFace> = {}) =>
  accepted(construct(syntheticInput({ ...defaultFace(pose), ...extra }), IDEAL));

describe('R-IN-6, R-OUT-1: rejections', () => {
  const valid = (): ConstructionInput => syntheticInput(defaultFace(POSE0));
  const pose = (i: ConstructionInput, over: Partial<HeadPose>): HeadPose => ({
    ...(i.pose ?? POSE0),
    ...over,
  });
  const mutators: [RejectionReason, (i: ConstructionInput) => ConstructionInput][] = [
    ['NO_FACE', (i) => ({ ...i, faceCount: 0, faceSizes: [], pose: undefined })],
    [
      'MULTIPLE_FACES',
      (i) => ({ ...i, faceCount: 2, faceSizes: [i.faceSizes[0], i.faceSizes[0]] }),
    ],
    ['FACE_UNCLEAR', (i) => ({ ...i, pose: undefined })],
    ['FACE_CUT_OFF', (i) => ({ ...i, landmarks: { ...i.landmarks, L4: { x: -1, y: 500 } } })],
    ['FACE_TOO_SMALL', (i) => ({ ...i, image: { width: 3000, height: 3000 } })],
    ['TURNED_TOO_FAR', (i) => ({ ...i, pose: pose(i, { yaw: 46 }) })],
    ['TILTED_TOO_FAR', (i) => ({ ...i, pose: pose(i, { pitch: -21 }) })],
    ['ROLLED_TOO_FAR', (i) => ({ ...i, pose: pose(i, { roll: 21 }) })],
    [
      'FIT_FAILED',
      (i) => ({
        ...i,
        landmarks: { ...i.landmarks, L1: { x: i.landmarks.L1!.x + 180, y: i.landmarks.L1!.y } },
      }),
    ],
  ];

  it('covers every reason', () => {
    expect(mutators.map(([reason]) => reason)).toEqual([...REJECTION_REASONS]);
  });

  it.each(mutators)('%s gives exactly reason and messageKey', (reason, apply) => {
    const res = construct(apply(valid()));
    expect(res).toStrictEqual({
      ok: false,
      reason,
      messageKey: `construction.reject.${reason}`,
    });
    expect(Object.keys(res)).toEqual(['ok', 'reason', 'messageKey']);
  });

  it('defaults to fitted, passes ideal through and throws on an unknown mode', () => {
    const input = valid();
    expect(construct(input)).toStrictEqual(construct(input, { proportionMode: 'fitted' }));
    expect(accepted(construct(input, IDEAL)).model.proportionMode).toBe('ideal');
    expect(accepted(construct(input)).model.proportionMode).toBe('fitted');
    expect(() => construct(input, { proportionMode: 'other' as 'fitted' })).toThrow();
  });

  it('agrees with fitConstruction and returns the same model (property)', () => {
    fc.assert(
      fc.property(
        arbValidPose(),
        arbFrame(),
        fc.constantFrom('fitted', 'ideal' as const),
        (p, { c, r }, mode) => {
          const input = syntheticInput({ ...defaultFace(p), c, r });
          const fit = fitConstruction(input, { proportionMode: mode });
          const res = construct(input, { proportionMode: mode });
          expect(res.ok).toBe(fit.ok);
          if (res.ok && fit.ok) expect(res.model).toStrictEqual(fit.model);
          if (!res.ok && !fit.ok) expect(res.reason).toBe(fit.reason);
        },
      ),
      { seed: SEED, numRuns: 100 },
    );
  });
});

describe('R-ST-3: stage list and line fields (property)', () => {
  it('always lists the 10 stages; each present line equals its catalogue entry', () => {
    const catalogue = new Map(STAGES.flatMap((s) => s.lines.map((l) => [l.id, l] as const)));
    fc.assert(
      fc.property(arbValidPose(), arbFrame(), (p, { c, r }) => {
        const res = accepted(construct(syntheticInput({ ...defaultFace(p), c, r })));
        expect(res.stages.map((s) => s.id)).toEqual(STAGES.map((s) => s.id));
        res.stages.forEach((stage, i) => {
          expect(stage.titleKey).toBe(STAGES[i].titleKey);
          expect(stage.instructionKey).toBe(STAGES[i].instructionKey);
          expect(Object.keys(stage)).toEqual(['id', 'titleKey', 'instructionKey', 'lines']);
        });
        for (const line of allLines(res)) {
          const def = catalogue.get(line.id)!;
          expect({
            id: line.id,
            stageId: line.stageId,
            role: line.role,
            nameKey: line.nameKey,
            closed: line.closed,
          }).toEqual({
            id: def.id,
            stageId: def.stageId,
            role: def.role,
            nameKey: def.nameKey,
            closed: def.closed,
          });
        }
      }),
      { seed: SEED, numRuns: 20 },
    );
  });

  it('draws .l on the image right of B and .r on the image left at yaw 0', () => {
    const res = build(POSE0);
    const b = lineById(res, 'centre.face')!.segments[0][0];
    for (const id of ['side.oval.l', 'jaw.l', 'ear.l', 'eye.l'] as LineId[]) {
      for (const p of linePoints(lineById(res, id)!)) expect(p[0]).toBeGreaterThan(b[0]);
    }
    for (const id of ['side.oval.r', 'jaw.r', 'ear.r', 'eye.r'] as LineId[]) {
      for (const p of linePoints(lineById(res, id)!)) expect(p[0]).toBeLessThan(b[0]);
    }
  });
});

describe('R-ST-1: model lines and landmark lines', () => {
  it('projects model points: the face-plane lines match projectPoint', () => {
    const res = build({ yaw: 20, pitch: 10, roll: 5 });
    const { frame, tN, tC } = res.model;
    const rot = rotationMatrix({ yaw: 20, pitch: 10, roll: 5 });
    const near = (v: [number, number, number]): XY => {
      const p = projectPoint(frame, rot, v);
      return [Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100];
    };
    expect(lineById(res, 'centre.face')!.segments).toEqual([
      [near([0, 0, 1]), near([0, -(tN + tC), 1])],
    ]);
    expect(lineById(res, 'noseLine.face')!.segments).toEqual([
      [near([-1 / 3, -tN, 1]), near([1 / 3, -tN, 1])],
    ]);
  });

  it('uses only the landmarks for the nose base and the mouth', () => {
    const input = syntheticInput(defaultFace({ yaw: 10, pitch: -5, roll: 8 }));
    const res = accepted(construct(input));
    const lm = input.landmarks as Record<string, { x: number; y: number }>;
    const r2 = (p: { x: number; y: number }): XY => [
      Math.round(p.x * 100) / 100,
      Math.round(p.y * 100) / 100,
    ];
    expect(lineById(res, 'nose.base')!.segments).toEqual([[r2(lm.L8), r2(lm.L2), r2(lm.L9)]]);
    expect(lineById(res, 'mouth.line')!.segments).toEqual([[r2(lm.L10), r2(lm.L12), r2(lm.L11)]]);
    expect(lineById(res, 'eye.r')!.segments[0]).toHaveLength(33);
  });
});

describe('R-ST-5: lines that touch or coincide by design', () => {
  const POSES: HeadPose[] = [POSE0, { yaw: 20, pitch: 10, roll: 5 }];
  it.each(POSES)('holds for %j', (pose) => {
    const res = build(pose);
    const get = (id: LineId) => lineById(res, id);
    for (const s of ['l', 'r']) {
      const earLine = get(`side.earLine.${s}` as LineId);
      const ear = get(`ear.${s}` as LineId);
      if (ear) {
        // the front point (theta = 180, index 90) lies on the ear line
        const [a, b] = earLine!.segments[0];
        expect(distToSegment(ear.segments[0][90], a, b)).toBeLessThanOrEqual(0.02);
      }
      const chord = get(`browLine.side.${s}` as LineId);
      if (chord) {
        const brow = get('browLine.ball')!.segments[0];
        const front = chord.segments[0][0];
        const ends = [brow[0], brow[brow.length - 1]];
        expect(Math.min(...ends.map((e) => dist(e, front)))).toBeLessThanOrEqual(0.02);
      }
      const oval = get(`side.oval.${s}` as LineId);
      if (oval) {
        for (const id of ['hairline.ball', 'noseLine.ball'] as LineId[]) {
          const line = get(id)!.segments[0];
          const ends = [line[0], line[line.length - 1]];
          const best = Math.min(...ends.flatMap((e) => oval.segments[0].map((p) => dist(e, p))));
          expect(best).toBeLessThanOrEqual(0.02);
        }
      }
    }
    const centreBall = get('centre.ball')!.segments[0];
    const centreFace = get('centre.face')!.segments[0];
    expect(centreBall[centreBall.length - 1]).toEqual(centreFace[0]);
    const [n1, n2] = get('noseLine.face')!.segments[0];
    expect(
      distToSegment([(n1[0] + n2[0]) / 2, (n1[1] + n2[1]) / 2], centreFace[0], centreFace[1]),
    ).toBeLessThanOrEqual(0.02);
    const chin = get('chin.line')!.segments[0];
    expect(get('jaw.r')!.segments[0][1]).toEqual(chin[0]);
    if (get('jaw.l')) expect(get('jaw.l')!.segments[0][1]).toEqual(chin[1]);
  });
});

describe('R-OUT-3, R-OUT-4, R-OUT-9, R-OUT-10 (property)', () => {
  const arbResult = fc
    .tuple(
      arbValidPose(),
      arbFrame(),
      arbProportions(),
      fc.constantFrom('fitted', 'ideal' as const),
    )
    .map(([pose, { c, r }, proportions, mode]) =>
      construct(syntheticInput({ ...defaultFace(pose), c, r, proportions }), {
        proportionMode: mode,
      }),
    )
    .filter((res) => res.ok);

  it('has the seven fields in order and matching shapes', () => {
    fc.assert(
      fc.property(arbResult, (res) => {
        for (const line of allLines(accepted(res))) {
          expect(Object.keys(line)).toEqual([
            'id',
            'stageId',
            'role',
            'nameKey',
            'closed',
            'segments',
            'segmentsHead',
          ]);
          expect(line.segments.length).toBeGreaterThan(0);
          expect(line.segmentsHead.map((s) => s.length)).toEqual(
            line.segments.map((s) => s.length),
          );
          for (const s of line.segments) expect(s.length).toBeGreaterThanOrEqual(2);
        }
      }),
      { seed: SEED, numRuns: 100 },
    );
  });

  it('rounds image points to 0.01 and head points to 1e-4, no -0, no repeated points', () => {
    // plain checks in the hot loop: one expect per result keeps the property fast
    const clean = (v: number, scale: number) =>
      Math.round(v * scale) / scale === v && !Object.is(v, -0);
    fc.assert(
      fc.property(arbResult, (res) => {
        let bad = '';
        for (const line of allLines(accepted(res))) {
          line.segments.forEach((poly, k) => {
            poly.forEach((p, i) => {
              if (!clean(p[0], 100) || !clean(p[1], 100)) bad = `${line.id} image ${i}`;
              if (i > 0 && p[0] === poly[i - 1][0] && p[1] === poly[i - 1][1]) {
                bad = `${line.id} repeated ${i}`;
              }
            });
            line.segmentsHead[k].forEach((q, i) => {
              if (!clean(q[0], 1e4) || !clean(q[1], 1e4)) bad = `${line.id} head ${i}`;
            });
          });
        }
        expect(bad).toBe('');
      }),
      { seed: SEED, numRuns: 100 },
    );
  });

  it('is plain JSON data (round trip and prototypes)', () => {
    const plain = (v: unknown): boolean => {
      if (v === null) return false;
      if (typeof v === 'string' || typeof v === 'boolean') return true;
      if (typeof v === 'number') return Number.isFinite(v);
      if (Array.isArray(v)) return v.every(plain);
      if (typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) {
        return Object.values(v as object).every(plain);
      }
      return false;
    };
    fc.assert(
      fc.property(arbResult, (res) => {
        // the model keeps whatever the fit returns (a -0 pose angle stays -0, JSON writes 0)
        const copy = JSON.parse(JSON.stringify(res));
        expect(JSON.stringify(copy)).toBe(JSON.stringify(res));
        expect(copy.stages).toStrictEqual(accepted(res).stages);
        expect(plain(res)).toBe(true);
        expect(Object.keys(res)).toEqual(['ok', 'model', 'stages']);
      }),
      { seed: SEED, numRuns: 100 },
    );
  });

  it('removes the roll from segmentsHead: model lines equal roll 0 within 2e-4', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -45, max: 45, noNaN: true }),
        fc.double({ min: -20, max: 20, noNaN: true }),
        fc.double({ min: -20, max: 20, noNaN: true }),
        arbFrame(),
        (yaw, pitch, roll, { c, r }) => {
          const a = accepted(
            construct(syntheticInput({ ...defaultFace({ yaw, pitch, roll }), c, r }), IDEAL),
          );
          const b = accepted(
            construct(syntheticInput({ ...defaultFace({ yaw, pitch, roll: 0 }), c, r }), IDEAL),
          );
          expect(presentLineIds(a)).toEqual(presentLineIds(b));
          for (const line of allLines(a).filter(
            (l) => l.stageId !== 'eyes' && l.id !== 'ball.outline',
          )) {
            const other = lineById(b, line.id)!;
            line.segmentsHead.forEach((poly, k) => {
              expect(poly.length).toBe(other.segmentsHead[k].length);
              let worst = 0;
              poly.forEach((q, i) => {
                const o = other.segmentsHead[k][i];
                worst = Math.max(worst, Math.abs(q[0] - o[0]), Math.abs(q[1] - o[1]));
              });
              expect(worst).toBeLessThanOrEqual(2e-4 + 1e-12);
            });
          }
        },
      ),
      { seed: SEED, numRuns: 60 },
    );
  });

  it('computes q from the unrounded point (hand case at roll 20)', () => {
    const res = build({ yaw: 0, pitch: 0, roll: 20 });
    const { frame } = res.model;
    const rot = rotationMatrix({ yaw: 0, pitch: 0, roll: 20 });
    const p = projectPoint(frame, rot, [0, 0, 1]);
    const a = (20 * Math.PI) / 180;
    const dx = (p.x - frame.c.x) / frame.r;
    const dy = (p.y - frame.c.y) / frame.r;
    const q = [Math.cos(a) * dx + Math.sin(a) * dy, -Math.sin(a) * dx + Math.cos(a) * dy];
    const head = lineById(res, 'centre.face')!.segmentsHead[0][0];
    expect(Math.abs(head[0] - q[0])).toBeLessThanOrEqual(5e-5 + 1e-12);
    expect(Math.abs(head[1] - q[1])).toBeLessThanOrEqual(5e-5 + 1e-12);
    // roll removed: B is straight "up" of the centre, so q.x ~ 0 and q.y = -(1 * cos 0)
    expect(head[0]).toBeCloseTo(0, 3);
    expect(head[1]).toBeCloseTo(0, 3);
  });
});

describe('R-OUT-4: hidden lines', () => {
  it('leaves a far line out completely instead of an empty one', () => {
    const res = build({ yaw: 30, pitch: 0, roll: 0 });
    const ids = presentLineIds(res);
    expect(ids).not.toContain('ear.l');
    expect(ids).not.toContain('side.oval.l');
    expect(ids).toContain('ear.r');
    expect(allPoints(res).length).toBeGreaterThan(0);
  });
});
