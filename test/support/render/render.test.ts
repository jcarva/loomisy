import { distanceToPolyline, arc, circle, ellipse } from './geometry';
import { pageSize } from './page-size';
import { render, RENDERER_SENTINEL, RENDERER_VERSION, turnBuffer } from './render';
import { createRng } from './rng';
import type { Lighting, RenderScene, Vec2 } from './types';

const PAPER = 235;

function scene(overrides: Partial<RenderScene> & Pick<RenderScene, 'lines'>): RenderScene {
  return {
    size: { width: 200, height: 200 },
    seed: 1,
    stroke: { width: 3, darkness: 0.5 },
    ...overrides,
  };
}

const line = (id: string, points: Vec2[], closed = false) => ({
  id,
  role: 'construction' as const,
  points,
  closed,
});

/** A scene with every perturbation on, for the determinism tests. */
function everything(seed: number): RenderScene {
  return {
    size: { width: 220, height: 160 },
    seed,
    drawing: { C: { x: 110, y: 80 }, R: 50, lean: 5 },
    stroke: { width: 2, darkness: 0.6 },
    strokeByRole: { guide: { width: 1.5, darkness: 0.3 } },
    lines: [
      line('ball', circle(0, 0, 1, { pxPerUnit: 50 }), true),
      {
        ...line('mid', [
          { x: -1, y: 0 },
          { x: 1, y: 0 },
        ]),
        role: 'guide',
      },
      line('oval', ellipse(0, 0.2, 0.8, 0.4, 0, { pxPerUnit: 50 }), true),
      line('arc', arc(0, 0, 1.2, 20, 160, { pxPerUnit: 50 })),
      line('gone', [
        { x: -0.5, y: -0.5 },
        { x: 0.5, y: -0.5 },
      ]),
    ],
    edits: [
      { kind: 'shift', id: 'ball', distance: 0.03 },
      { kind: 'scale', id: 'oval', factor: 1.1 },
      { kind: 'partial', id: 'arc', fraction: 0.7, start: 0.2 },
      { kind: 'passes', id: 'mid', count: 3, spacing: 0.02, jitter: 0.005 },
      { kind: 'drop', id: 'gone' },
    ],
    marks: [
      {
        kind: 'stray',
        id: 'stray',
        count: 3,
        totalLength: 1.5,
        region: { x0: -2, y0: -2, x1: 2, y1: 2 },
        minDistance: 0.05,
      },
      {
        kind: 'hatch',
        id: 'hatch',
        rect: { x0: -1, y0: 0.5, x1: 0, y1: 1 },
        angle: 40,
        spacing: 0.08,
      },
      {
        kind: 'patch',
        id: 'patch',
        polygon: [
          { x: 0.2, y: 0.5 },
          { x: 0.6, y: 0.5 },
          { x: 0.6, y: 0.9 },
          { x: 0.2, y: 0.9 },
        ],
        darkness: 0.4,
      },
    ],
    erase: [
      {
        polygon: [
          { x: -0.2, y: -0.2 },
          { x: 0.1, y: -0.2 },
          { x: 0.1, y: 0.1 },
        ],
        residual: 0.2,
      },
    ],
    paper: { rgb: [238, 234, 226], grainSigma: 3 },
    lighting: [
      { kind: 'gradient', from: 1, to: 0.8, direction: { x: 1, y: 0.3 } },
      {
        kind: 'shadow',
        shape: { type: 'halfplane', point: { x: 150, y: 0 }, normal: { x: 1, y: 0.2 } },
        strength: 0.3,
        edge: 0,
      },
      {
        kind: 'shadow',
        shape: {
          type: 'polygon',
          points: [
            { x: 10, y: 10 },
            { x: 60, y: 20 },
            { x: 30, y: 70 },
          ],
        },
        strength: 0.4,
        edge: 6,
      },
      {
        kind: 'glare',
        shape: { type: 'ellipse', cx: 60, cy: 120, rx: 30, ry: 20 },
        amount: 60,
        falloff: 8,
      },
    ],
    photo: {
      rotation: 4,
      scale: 1.03,
      tx: 3,
      ty: -2,
      anisotropy: { sx: 1.04, sy: 0.97 },
      turns: 1,
    },
    camera: { blurSigma: 1.2, noiseSigma: 2 },
  };
}

describe('determinism', () => {
  it('gives the same buffer for the same seed, byte for byte, also with fresh module state', () => {
    const a = render(everything(7));
    const b = render(everything(7));
    expect(Buffer.compare(Buffer.from(a.page.data), Buffer.from(b.page.data))).toBe(0);
    let fresh: Uint8Array | undefined;
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const other = require('./render') as typeof import('./render');
      fresh = other.render(everything(7)).page.data;
    });
    expect(Buffer.compare(Buffer.from(a.page.data), Buffer.from(fresh!))).toBe(0);
    const c = render(everything(8));
    expect(Buffer.compare(Buffer.from(a.page.data), Buffer.from(c.page.data))).not.toBe(0);
  });

  it('keeps the grain field when an unrelated mark is added (independent forks)', () => {
    const base: RenderScene = scene({
      seed: 3,
      lines: [
        line('a', [
          { x: 20, y: 20 },
          { x: 180, y: 30 },
        ]),
      ],
      paper: { grainSigma: 3 },
      camera: { noiseSigma: 2 },
    });
    const withStray: RenderScene = {
      ...base,
      marks: [
        {
          kind: 'stray',
          id: 's',
          count: 2,
          totalLength: 60,
          region: { x0: 0, y0: 100, x1: 200, y1: 200 },
          minDistance: 10,
        },
      ],
    };
    const a = render(base);
    const b = render(withStray);
    const strays = b.truth.markLines['s'];
    expect(strays).toHaveLength(2);
    for (let i = 0; i < a.page.width * a.page.height; i++) {
      if (a.page.data[i * 4] === b.page.data[i * 4]) continue;
      const p = { x: (i % a.page.width) + 0.5, y: Math.floor(i / a.page.width) + 0.5 };
      const near = strays.some((s) => distanceToPolyline(p, s.points, false) <= 3);
      expect(near).toBe(true);
    }
  });

  // One-off exception to the domain rule that asks for fast-check: the user decided (2026-12-02)
  // to use 50 seeded random scenes from this module's own generator, which keeps the dependency
  // count at zero and is reproducible. Not a precedent.
  it('renders 50 seeded random scenes twice, identically', () => {
    for (let seed = 0; seed < 50; seed++) {
      const r = createRng(seed);
      const lines = Array.from({ length: 1 + r.int(4) }, (_, k) => {
        const n = 2 + r.int(5);
        const points = Array.from({ length: n }, () => ({ x: r.range(0, 120), y: r.range(0, 90) }));
        return line(`l${k}`, points, r.int(2) === 1 && n > 2);
      });
      const s: RenderScene = {
        size: { width: 120, height: 90 },
        seed,
        stroke: { width: r.range(1, 8), darkness: r.range(0.05, 1) },
        lines,
        paper: { grainSigma: r.range(0, 6) },
        camera: { blurSigma: 0.6 + r.range(0, 1.4), noiseSigma: r.range(0, 3) },
        photo: { rotation: r.range(-10, 10), turns: r.int(4) as 0 | 1 | 2 | 3 },
      };
      const a = render(s).page.data;
      const b = render(s).page.data;
      expect(Buffer.compare(Buffer.from(a), Buffer.from(b))).toBe(0);
    }
  });
});

/** Every pixel with a channel below the paper value must lie within one stroke width of a line. */
function expectClean(s: RenderScene): void {
  const { page, truth } = render(s);
  const polylines = Object.entries(truth.lines).flatMap(([id, entries]) =>
    entries.map((e) => ({ e, width: truth.strokeWidths[id] })),
  );
  let dark = 0;
  for (let y = 0; y < page.height; y++) {
    for (let x = 0; x < page.width; x++) {
      const i = (y * page.width + x) * 4;
      if (page.data[i] >= PAPER && page.data[i + 1] >= PAPER && page.data[i + 2] >= PAPER) continue;
      dark++;
      const p = { x: x + 0.5, y: y + 0.5 };
      const ok = polylines.some(
        ({ e, width }) => distanceToPolyline(p, e.points, e.closed) <= width + 1e-9,
      );
      if (!ok)
        throw new Error(`dark pixel (${x}, ${y}) is farther than a stroke width from every line`);
    }
  }
  expect(dark).toBeGreaterThan(0);
  // Non-vacuity: a pixel on the centre line is dark, sampled every px along each line.
  for (const { e } of polylines) {
    const n = e.points.length;
    const segs = e.closed ? n : n - 1;
    for (let k = 0; k < segs; k++) {
      const a = e.points[k];
      const b = e.points[(k + 1) % n];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      for (let t = 0; t <= len; t += 1) {
        const px = Math.floor(a.x + ((b.x - a.x) * t) / (len || 1));
        const py = Math.floor(a.y + ((b.y - a.y) * t) / (len || 1));
        if (px < 0 || py < 0 || px >= page.width || py >= page.height) continue;
        expect(page.data[(py * page.width + px) * 4]).toBeLessThan(PAPER);
      }
    }
  }
}

describe('clean render: dark pixels lie within one stroke width of the lines', () => {
  const big = { width: 400, height: 400 };
  it.each([1, 1.5, 3, 16])('open, closed and crossing lines at width %d px', (width) => {
    expectClean(
      scene({
        size: big,
        stroke: { width, darkness: 0.5 },
        lines: [
          line('open', [
            { x: 40, y: 60 },
            { x: 200, y: 120 },
            { x: 300, y: 80 },
          ]),
          line(
            'closed',
            [
              { x: 60, y: 200 },
              { x: 160, y: 190 },
              { x: 140, y: 300 },
            ],
            true,
          ),
          line('circle', circle(280, 280, 70), true),
          line('ellipse', ellipse(120, 340, 80, 30, 20), true),
          line('arc', arc(300, 100, 60, 30, 250)),
          line('cross1', [
            { x: 20, y: 380 },
            { x: 380, y: 20 },
          ]),
          line('cross2', [
            { x: 20, y: 20 },
            { x: 380, y: 380 },
          ]),
        ],
      }),
    );
  });

  it.each([0.08, 0.15, 0.25])('a 0.012 R stroke at R = %d x 1131', (share) => {
    const R = share * 1131;
    expectClean(
      scene({
        size: { width: 1131, height: 700 },
        drawing: { C: { x: 565, y: 350 }, R, lean: 0 },
        stroke: { width: 0.012 * R, darkness: 0.5 },
        lines: [line('ball', circle(0, 0, 1, { pxPerUnit: R }), true)],
      }),
    );
  });

  it('holds for a placed drawing, a photo similarity and a 180 degree turn', () => {
    expectClean(
      scene({
        size: big,
        drawing: { C: { x: 200, y: 200 }, R: 100, lean: 7 },
        stroke: { width: 2, darkness: 0.5 },
        lines: [
          line('ball', circle(0, 0, 1, { pxPerUnit: 100 }), true),
          line('mid', [
            { x: -1, y: 0 },
            { x: 1, y: 0 },
          ]),
        ],
        photo: { rotation: 5, scale: 1.05, turns: 2 },
      }),
    );
  });

  // One-off exception for fast-check: 50 seeded random scenes (see the determinism block).
  it('holds for 50 seeded random polylines (widths 1..20, darkness 0.05..1)', () => {
    for (let seed = 0; seed < 50; seed++) {
      const r = createRng(1000 + seed);
      const n = 2 + r.int(4);
      expectClean(
        scene({
          size: { width: 200, height: 200 },
          stroke: { width: r.range(1, 20), darkness: r.range(0.25, 1) },
          lines: [
            line(
              'p',
              Array.from({ length: n }, () => ({ x: r.range(30, 170), y: r.range(30, 170) })),
              n > 2 && r.int(2) === 1,
            ),
          ],
        }),
      );
    }
  });

  it.each([0.12, 0.25, 0.5])(
    'a centre-line pixel has value floor(235 (1 - d) + 0.5), d = %d',
    (d) => {
      const { page } = render(
        scene({
          stroke: { width: 3, darkness: d },
          lines: [
            line('h', [
              { x: 20, y: 100.5 },
              { x: 180, y: 100.5 },
            ]),
          ],
        }),
      );
      const expected = Math.floor(PAPER * (1 - d) + 0.5);
      expect(page.data[(100 * 200 + 100) * 4]).toBe(expected);
      // D_pm = 1000 * (1 - value / paper) is within 5 of 1000 d.
      expect(Math.abs(1000 * (1 - expected / PAPER) - 1000 * d)).toBeLessThanOrEqual(5);
    },
  );
});

describe('format', () => {
  it('returns RGBA 8-bit rows with alpha 255 in a Uint8Array', () => {
    const { page } = render(scene({ size: { width: 37, height: 23 }, lines: [] }));
    expect(page.data).toBeInstanceOf(Uint8Array);
    expect(page.data.length).toBe(37 * 23 * 4);
    for (let i = 3; i < page.data.length; i += 4) expect(page.data[i]).toBe(255);
  });

  it('computes page sizes by the capture rule', () => {
    expect(pageSize(210, 297, 'portrait')).toEqual({ width: 1131, height: 1600 });
    expect(pageSize(215.9, 279.4, 'landscape')).toEqual({ width: 1600, height: 1236 });
  });

  it('records the sentinel and version in the truth', () => {
    const { truth } = render(scene({ lines: [] }));
    expect(truth.renderer).toBe(RENDERER_SENTINEL);
    expect(truth.version).toBe(RENDERER_VERSION);
  });

  it.each([1, 2, 3] as const)(
    'a %d quarter turn is an exact permutation matching paperToPage',
    (turns) => {
      const lines = [
        line('a', [
          { x: 3, y: 4 },
          { x: 25, y: 6 },
          { x: 20, y: 15 },
        ]),
      ];
      const base = scene({
        size: { width: 30, height: 20 },
        stroke: { width: 1.5, darkness: 0.7 },
        lines,
      });
      const flat = render(base);
      const turned = render({ ...base, photo: { turns } });
      expect(turned.page.width).toBe(turns === 2 ? 30 : 20);
      expect(turned.page.height).toBe(turns === 2 ? 20 : 30);
      const m = turned.truth.paperToPage;
      for (let y = 0; y < 20; y++) {
        for (let x = 0; x < 30; x++) {
          const nx = Math.floor(m[0] * (x + 0.5) + m[2] * (y + 0.5) + m[4]);
          const ny = Math.floor(m[1] * (x + 0.5) + m[3] * (y + 0.5) + m[5]);
          const from = (y * 30 + x) * 4;
          const to = (ny * turned.page.width + nx) * 4;
          expect(Array.from(turned.page.data.subarray(to, to + 4))).toEqual(
            Array.from(flat.page.data.subarray(from, from + 4)),
          );
        }
      }
    },
  );

  it('two 180 degree turns are the identity', () => {
    const src = Uint8Array.from({ length: 7 * 5 * 2 }, (_, i) => i);
    const once = turnBuffer(src, 7, 5, 2, 2);
    expect(Array.from(once.data)).not.toEqual(Array.from(src));
    expect(Array.from(turnBuffer(once.data, 7, 5, 2, 2).data)).toEqual(Array.from(src));
  });
});

describe('input validation', () => {
  const ok = scene({ lines: [] });
  const gradient = (direction: { x: number; y: number }): Lighting => ({
    kind: 'gradient',
    from: 1,
    to: 0.8,
    direction,
  });
  const halfplane = (normal: { x: number; y: number }, strength: number): Lighting => ({
    kind: 'shadow',
    shape: { type: 'halfplane', point: { x: 5, y: 5 }, normal },
    strength,
    edge: 4,
  });
  const polygonShadow = (edge: number): Lighting => ({
    kind: 'shadow',
    shape: {
      type: 'polygon',
      points: [
        { x: 0, y: 0 },
        { x: 5, y: 0 },
        { x: 5, y: 5 },
      ],
    },
    strength: 0.5,
    edge,
  });
  const glare = (rx: number, ry: number): Lighting => ({
    kind: 'glare',
    shape: { type: 'ellipse', cx: 5, cy: 5, rx, ry },
    amount: 0.3,
    falloff: 4,
  });

  it('accepts the boundary values', () => {
    const edge = {
      ...ok,
      lighting: [
        gradient({ x: 1, y: 0 }),
        halfplane({ x: 1, y: 0 }, 1),
        polygonShadow(0),
        glare(1, 1),
      ],
      erase: [{ polygon: [], residual: 1 }],
      camera: { blurSigma: 0.6 },
      edits: [{ kind: 'passes' as const, id: '*', count: 1, spacing: 1 }],
    };
    expect(() => render(edge)).not.toThrow();
    expect(() => render({ ...ok, camera: { blurSigma: 0 } })).not.toThrow();
  });

  it.each([
    ['NaN in a point', { ...ok, lines: [line('a', [{ x: NaN, y: 0 }])] }],
    ['width below 0.5 px', { ...ok, stroke: { width: 0.4, darkness: 0.5 } }],
    ['darkness above 1', { ...ok, stroke: { width: 2, darkness: 1.1 } }],
    ['non-integer size', { ...ok, size: { width: 10.5, height: 10 } }],
    ['unknown edit target', { ...ok, edits: [{ kind: 'drop' as const, id: 'nope' }] }],
    ['a zero gradient direction', { ...ok, lighting: [gradient({ x: 0, y: 0 })] }],
    ['a zero half-plane normal', { ...ok, lighting: [halfplane({ x: 0, y: 0 }, 0.5)] }],
    ['a zero glare rx', { ...ok, lighting: [glare(0, 5)] }],
    ['a negative glare ry', { ...ok, lighting: [glare(5, -1)] }],
    [
      'passes.count of 0',
      { ...ok, edits: [{ kind: 'passes' as const, id: '*', count: 0, spacing: 1 }] },
    ],
    [
      'a fractional passes.count',
      { ...ok, edits: [{ kind: 'passes' as const, id: '*', count: 1.5, spacing: 1 }] },
    ],
    ['erase.residual above 1', { ...ok, erase: [{ polygon: [], residual: 1.2 }] }],
    ['erase.residual below 0', { ...ok, erase: [{ polygon: [], residual: -0.1 }] }],
    ['shadow strength above 1', { ...ok, lighting: [halfplane({ x: 1, y: 0 }, 1.5)] }],
    [
      'partial.fraction above 1',
      { ...ok, edits: [{ kind: 'partial' as const, id: '*', fraction: 1.5 }] },
    ],
    ['a blur sigma of 0.3', { ...ok, camera: { blurSigma: 0.3 } }],
    ['a polygon shadow edge of 0.5', { ...ok, lighting: [polygonShadow(0.5)] }],
    ['an infinite quantised value', { ...ok, paper: { grainSigma: Infinity } }],
  ])('throws a RangeError for %s', (_name, bad) => {
    expect(() => render(bad as RenderScene)).toThrow(RangeError);
  });
});

describe('timing (printed, not asserted)', () => {
  it('prints render times for a clean A4 page and an A4 page with every perturbation', () => {
    const size = pageSize(210, 297, 'portrait');
    const clean = scene({
      size,
      drawing: { C: { x: 565, y: 800 }, R: 280, lean: 0 },
      stroke: { width: 3.4, darkness: 0.5 },
      lines: [line('ball', circle(0, 0, 1, { pxPerUnit: 280 }), true)],
    });
    const full = { ...everything(3), size, drawing: { C: { x: 565, y: 800 }, R: 280, lean: 5 } };
    const time = (s: RenderScene) => {
      const t0 = process.hrtime.bigint();
      render(s);
      return Number(process.hrtime.bigint() - t0) / 1e6;
    };
    time(clean); // warm up
    console.log(
      `render timing: clean A4 ${time(clean).toFixed(0)} ms, full-perturbation A4 ${time(full).toFixed(0)} ms`,
    );
  });
});
