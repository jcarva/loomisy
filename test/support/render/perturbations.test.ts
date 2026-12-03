import { placeOnPage } from '../../../src/domain/evaluation';
import {
  affineApply,
  circle,
  distanceToPolyline,
  polylineLength,
  rotation,
  segmentToPolylineDistance,
} from './geometry';
import { render } from './render';
import type { Mark, Page, RenderScene, Vec2 } from './types';

const PAPER = 235;

function scene(overrides: Partial<RenderScene>): RenderScene {
  return {
    size: { width: 200, height: 200 },
    seed: 5,
    stroke: { width: 3, darkness: 0.5 },
    lines: [],
    ...overrides,
  };
}

const line = (id: string, points: Vec2[], closed = false) => ({
  id,
  role: 'construction' as const,
  points,
  closed,
});

const luma = (page: Page, x: number, y: number) => page.data[(y * page.width + x) * 4];

function lumaStats(page: Page) {
  const n = page.width * page.height;
  let sum = 0;
  let sum2 = 0;
  for (let i = 0; i < n; i++) {
    const v = page.data[i * 4];
    sum += v;
    sum2 += v * v;
  }
  const mean = sum / n;
  return { mean, sigma: Math.sqrt(sum2 / n - mean * mean) };
}

describe('paper and lighting', () => {
  it('grain sigma 3 gives a measured sigma in [2.7, 3.3]; grain 0 is uniform', () => {
    const { sigma } = lumaStats(render(scene({ paper: { grainSigma: 3 } })).page);
    expect(sigma).toBeGreaterThan(2.7);
    expect(sigma).toBeLessThan(3.3);
    expect(lumaStats(render(scene({})).page).sigma).toBe(0);
  });

  it('a grey-20 paper has luma 20 everywhere; paper tint is kept in the channels', () => {
    const { page } = render(scene({ paper: { rgb: [20, 20, 20] } }));
    expect(new Set(page.data.filter((_, i) => i % 4 < 3))).toEqual(new Set([20]));
    const tinted = render(scene({ paper: { rgb: [240, 234, 222] } })).page;
    expect(Array.from(tinted.data.subarray(0, 4))).toEqual([240, 234, 222, 255]);
  });

  it('glare over 30 % of the page clips that share at 255 (within 0.5 %)', () => {
    const { page } = render(
      scene({
        lighting: [
          {
            kind: 'glare',
            shape: { type: 'rect', rect: { x0: 50, y0: 40, x1: 150, y1: 160 } },
            amount: 1000,
            falloff: 0,
          },
        ],
      }),
    );
    let clipped = 0;
    for (let i = 0; i < 200 * 200; i++) if (page.data[i * 4] === 255) clipped++;
    expect(Math.abs(clipped / (200 * 200) - 0.3)).toBeLessThan(0.005);
  });

  it('a gradient 1 -> 0.5 halves the paper luma from one edge to the other', () => {
    const { page } = render(
      scene({ lighting: [{ kind: 'gradient', from: 1, to: 0.5, direction: { x: 1, y: 0 } }] }),
    );
    expect(Math.abs(luma(page, 199, 100) / luma(page, 0, 100) - 0.5)).toBeLessThan(0.01);
  });

  it('a hard shadow steps within 1 px; a soft shadow ramps over at least its edge width', () => {
    const shadow = (edge: number) =>
      render(
        scene({
          lighting: [
            {
              kind: 'shadow',
              shape: { type: 'halfplane', point: { x: 100, y: 0 }, normal: { x: 1, y: 0 } },
              strength: 1,
              edge,
            },
          ],
        }),
      ).page;
    const hard = shadow(0);
    let lastLight = -1;
    let firstDark = -1;
    for (let x = 0; x < 200; x++) {
      if (luma(hard, x, 50) === PAPER) lastLight = x;
      if (luma(hard, x, 50) === 0 && firstDark < 0) firstDark = x;
    }
    expect(firstDark - lastLight).toBeLessThanOrEqual(1);
    const soft = shadow(20);
    let between = 0;
    for (let x = 0; x < 200; x++) if (luma(soft, x, 50) > 0 && luma(soft, x, 50) < PAPER) between++;
    expect(between).toBeGreaterThanOrEqual(19);
  });
});

describe('camera', () => {
  it('blur keeps the total darkness within 0.5 %', () => {
    const base = scene({ lines: [line('c', circle(100, 100, 60), true)] });
    const dark = (page: Page) => {
      let s = 0;
      for (let i = 0; i < 200 * 200; i++) s += PAPER - page.data[i * 4];
      return s;
    };
    const sharp = dark(render(base).page);
    const blurred = dark(render({ ...base, camera: { blurSigma: 2 } }).page);
    expect(Math.abs(blurred / sharp - 1)).toBeLessThan(0.005);
    expect(blurred).not.toBe(sharp);
  });

  it('noise sigma 2 gives a luma sigma of about 2 on a blank page', () => {
    const { sigma } = lumaStats(render(scene({ camera: { noiseSigma: 2 } })).page);
    expect(sigma).toBeGreaterThan(1.8);
    expect(sigma).toBeLessThan(2.3);
  });
});

describe('line edits', () => {
  const placed = (extra: Partial<RenderScene>) =>
    scene({
      drawing: { C: { x: 100, y: 100 }, R: 100, lean: 0 },
      lines: [line('ball', circle(0, 0, 1, { pxPerUnit: 100 }), true)],
      ...extra,
    });

  it('shift 0.04 R moves the truth line by 0.04 R along the normal', () => {
    const before = render(placed({})).truth.lines['ball'][0];
    const run = (distance: number) =>
      render(placed({ edits: [{ kind: 'shift', id: 'ball', distance }] })).truth.lines['ball'][0];
    // Inward: every new vertex is exactly 0.04 R from the old line.
    for (const p of run(-0.04).points) {
      expect(distanceToPolyline(p, before.points, true)).toBeCloseTo(4, 9);
    }
    // Outward (left of the travel direction for this circle): the mitre moves each vertex by
    // 0.04 R / cos(half the turn angle), a hair more than 4 px.
    const out = run(0.04);
    out.points.forEach((p, i) => {
      const moved = Math.hypot(p.x - before.points[i].x, p.y - before.points[i].y);
      expect(moved).toBeGreaterThanOrEqual(4 - 1e-9);
      expect(moved).toBeLessThan(4.01);
      expect(Math.hypot(p.x - 100, p.y - 100)).toBeGreaterThan(100);
    });
  });

  it('scale 1.1 of a circle multiplies its radius by 1.1', () => {
    const { truth } = render(placed({ edits: [{ kind: 'scale', id: 'ball', factor: 1.1 }] }));
    for (const p of truth.lines['ball'][0].points) {
      expect(Math.hypot(p.x - 100, p.y - 100)).toBeCloseTo(110, 6);
    }
  });

  it('drop leaves no ink near the dropped line', () => {
    const a = line('a', [
      { x: 20, y: 30 },
      { x: 180, y: 30 },
    ]);
    const b = line('b', [
      { x: 20, y: 170 },
      { x: 180, y: 170 },
    ]);
    const { page, truth } = render(scene({ lines: [a, b], edits: [{ kind: 'drop', id: 'a' }] }));
    expect(truth.lines['a']).toEqual([]);
    for (let y = 0; y < 200; y++) {
      for (let x = 0; x < 200; x++) {
        if (luma(page, x, y) < PAPER) expect(Math.abs(y + 0.5 - 170)).toBeLessThanOrEqual(3);
      }
    }
  });

  it('partial 0.6 keeps 0.6 of the arc length, within one vertex', () => {
    const c = circle(100, 100, 80);
    const full = polylineLength(c, true);
    const { truth } = render(
      scene({ lines: [line('c', c, true)], edits: [{ kind: 'partial', id: 'c', fraction: 0.6 }] }),
    );
    const kept = truth.lines['c'][0];
    expect(kept.closed).toBe(false);
    expect(Math.abs(polylineLength(kept.points, false) - 0.6 * full)).toBeLessThanOrEqual(
      full / c.length,
    );
  });

  it('passes 3 at 0.02 R gives three truth polylines and darker overlap', () => {
    const base = placed({ stroke: { width: 6, darkness: 0.4 } });
    const single = render(base);
    const multi = render({
      ...base,
      edits: [{ kind: 'passes', id: 'ball', count: 3, spacing: 0.02, jitter: 0.002 }],
    });
    expect(multi.truth.lines['ball']).toHaveLength(3);
    const darkest = (page: Page) =>
      Math.min(...Array.from(page.data).filter((_, i) => i % 4 === 0));
    expect(darkest(multi.page)).toBeLessThan(darkest(single.page));
  });

  it('shift on a missing id is a test bug and throws', () => {
    expect(() => render(placed({ edits: [{ kind: 'shift', id: 'x', distance: 1 }] }))).toThrow(
      RangeError,
    );
  });
});

describe('marks and erasures', () => {
  it('stray strokes have the requested count, total length and clearance', () => {
    const a = line('a', [
      { x: 20, y: 100 },
      { x: 180, y: 100 },
    ]);
    const stray: Mark = {
      kind: 'stray',
      id: 's',
      count: 5,
      totalLength: 100,
      region: { x0: 0, y0: 0, x1: 200, y1: 200 },
      minDistance: 20,
      avoid: ['a'],
    };
    const { truth } = render(scene({ lines: [a], marks: [stray] }));
    const strays = truth.markLines['s'];
    expect(strays).toHaveLength(5);
    const total = strays.reduce((s, e) => s + polylineLength(e.points, false), 0);
    expect(Math.abs(total / 100 - 1)).toBeLessThan(0.01);
    for (const s of strays) {
      expect(
        segmentToPolylineDistance(s.points[0], s.points[1], truth.lines['a'][0].points, false),
      ).toBeGreaterThanOrEqual(20 - 1e-9);
    }
  });

  it('hatching leaves gaps of at least 3 px between strokes of 1.5 px at 0.02 R spacing', () => {
    const R = 300;
    const { page, truth } = render(
      scene({
        size: { width: 300, height: 300 },
        drawing: { C: { x: 0, y: 0 }, R: 1, lean: 0 },
        stroke: { width: 1.5, darkness: 0.5 },
        marks: [
          {
            kind: 'hatch',
            id: 'h',
            rect: { x0: 50, y0: 50, x1: 250, y1: 250 },
            angle: 0,
            spacing: 0.02 * R,
          },
        ],
      }),
    );
    expect(truth.markLines['h'].length).toBeGreaterThanOrEqual(200 / 6 - 1);
    let run = 0;
    const runs: number[] = [];
    for (let y = 55; y < 245; y++) {
      if (luma(page, 150, y) === PAPER) run++;
      else if (run > 0) {
        runs.push(run);
        run = 0;
      }
    }
    expect(runs.length).toBeGreaterThan(10);
    for (const r of runs) expect(r).toBeGreaterThanOrEqual(3);
  });

  it('a 0.5 R x 0.5 R patch has an area within 1 % of (0.5 R)^2', () => {
    const R = 200;
    const q = 0.5;
    const { truth } = render(
      scene({
        size: { width: 400, height: 400 },
        drawing: { C: { x: 120.3, y: 130.7 }, R, lean: 0 },
        marks: [
          {
            kind: 'patch',
            id: 'p',
            polygon: [
              { x: 0, y: 0 },
              { x: q, y: 0 },
              { x: q, y: q },
              { x: 0, y: q },
            ],
            darkness: 0.5,
          },
        ],
      }),
    );
    expect(Math.abs(truth.markAreas['p'].area / (q * R) ** 2 - 1)).toBeLessThan(0.01);
  });

  it('a clean erase (residual 0) leaves no ink inside the region; a ghost leaves some', () => {
    const base = scene({
      stroke: { width: 4, darkness: 0.8 },
      lines: [line('c', circle(100, 100, 60), true)],
    });
    const region = [
      { x: 30, y: 30 },
      { x: 170, y: 30 },
      { x: 170, y: 170 },
      { x: 30, y: 170 },
    ];
    const clean = render({ ...base, erase: [{ polygon: region }] }).page;
    const ghost = render({ ...base, erase: [{ polygon: region, residual: 0.3 }] }).page;
    for (let y = 31; y < 169; y++)
      for (let x = 31; x < 169; x++) expect(luma(clean, x, y)).toBe(PAPER);
    expect(luma(ghost, 100, 40)).toBeLessThan(PAPER);
    expect(luma(ghost, 100, 40)).toBeGreaterThan(luma(render(base).page, 100, 40));
  });
});

describe('placement truth', () => {
  const ball = circle(0, 0, 1, { pxPerUnit: 100 });

  it('records lean as delta', () => {
    const { truth } = render(
      scene({
        drawing: { C: { x: 100, y: 100 }, R: 100, lean: 4 },
        lines: [line('b', ball, true)],
      }),
    );
    expect(truth.placement).toEqual({ C: { x: 100, y: 100 }, R: 100, phi: 0, delta: 4 });
  });

  it('composes the photo similarity into the placement, turns included', () => {
    const s = scene({
      drawing: { C: { x: 80, y: 90 }, R: 70, lean: 6 },
      lines: [line('b', ball, true)],
      photo: { rotation: 10, scale: 1.1, tx: 5, ty: -3, turns: 1 },
    });
    const { truth } = render(s);
    const p = truth.placement!;
    // Independent composition: similarity about the centre (100, 100), then a quarter turn.
    const r = affineApply(rotation(10), { x: 80 - 100, y: 90 - 100 });
    const sim = { x: 100 + 1.1 * r.x + 5, y: 100 + 1.1 * r.y - 3 };
    expect(p.C.x).toBeCloseTo(200 - sim.y, 9);
    expect(p.C.y).toBeCloseTo(sim.x, 9);
    expect(p.R).toBeCloseTo(77, 9);
    expect(p.phi).toBeCloseTo(100, 9);
    expect(p.delta).toBe(6);
    // placeOnPage on a sketch point lands on the rendered line.
    truth.lines['b'][0].points.slice(0, 20).forEach((pt, i) => {
      const q = ball[i];
      const placed = placeOnPage(p, q);
      expect(placed.x).toBeCloseTo(pt.x, 9);
      expect(placed.y).toBeCloseTo(pt.y, 9);
    });
  });

  it('anisotropy gives no placement but a correct paperToPage', () => {
    const { truth } = render(scene({ lines: [], photo: { anisotropy: { sx: 1.2, sy: 0.9 } } }));
    expect(truth.placement).toBeNull();
    const p = affineApply(truth.paperToPage, { x: 110, y: 110 });
    expect(p.x).toBeCloseTo(100 + 10 * 1.2, 9);
    expect(p.y).toBeCloseTo(100 + 10 * 0.9, 9);
  });
});
