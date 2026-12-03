import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { checkGoldens, formatGoldens, pageStats } from './golden';
import { arc, circle, ellipse } from './geometry';
import { pageSize } from './page-size';
import { render, RENDERER_VERSION } from './render';
import type { RenderScene, Vec2 } from './types';

const GOLDEN_FILE = join(__dirname, 'goldens', 'render.json');

const line = (id: string, points: Vec2[], closed = false) => ({
  id,
  role: 'construction' as const,
  points,
  closed,
});

const small = { width: 400, height: 566 };
const R = 110;

function ballScene(extra: Partial<RenderScene>): RenderScene {
  return {
    size: small,
    seed: 11,
    drawing: { C: { x: 200, y: 283 }, R, lean: 0 },
    stroke: { width: 0.012 * R + 1, darkness: 0.5 },
    lines: [
      line('ball', circle(0, 0, 1, { pxPerUnit: R }), true),
      line('vertical', [
        { x: 0, y: -1 },
        { x: 0, y: 1 },
      ]),
      line('brow', arc(0, -0.2, 1, 200, 340, { pxPerUnit: R })),
      line('jaw', ellipse(0, 0.9, 0.6, 0.3, 0, { pxPerUnit: R }), true),
    ],
    ...extra,
  };
}

const FIXTURES: Record<string, RenderScene> = {
  'clean-a4-lines': {
    ...ballScene({}),
    size: pageSize(210, 297, 'portrait'),
    drawing: { C: { x: 565, y: 800 }, R: 280, lean: 0 },
    lines: [
      line('ball', circle(0, 0, 1, { pxPerUnit: 280 }), true),
      line('vertical', [
        { x: 0, y: -1 },
        { x: 0, y: 1 },
      ]),
    ],
    stroke: { width: 3.4, darkness: 0.5 },
  },
  'paper-grain': ballScene({ paper: { rgb: [238, 234, 226], grainSigma: 4 } }),
  lighting: ballScene({
    lighting: [
      { kind: 'gradient', from: 1, to: 0.6, direction: { x: 1, y: 0.4 } },
      {
        kind: 'shadow',
        shape: { type: 'halfplane', point: { x: 300, y: 0 }, normal: { x: 1, y: 0.3 } },
        strength: 0.4,
        edge: 12,
      },
    ],
  }),
  'glare-and-hard-shadow': ballScene({
    lighting: [
      {
        kind: 'glare',
        shape: { type: 'rect', rect: { x0: 60, y0: 80, x1: 180, y1: 200 } },
        amount: 80,
        falloff: 6,
      },
      {
        kind: 'shadow',
        shape: {
          type: 'polygon',
          points: [
            { x: 250, y: 300 },
            { x: 400, y: 280 },
            { x: 400, y: 566 },
          ],
        },
        strength: 0.5,
        edge: 0,
      },
    ],
  }),
  'blur-and-noise': ballScene({ camera: { blurSigma: 1.5, noiseSigma: 3 } }),
  'photo-transform': ballScene({
    drawing: { C: { x: 200, y: 283 }, R, lean: 6 },
    photo: {
      rotation: 7,
      scale: 0.95,
      tx: 10,
      ty: -8,
      anisotropy: { sx: 1.03, sy: 0.98 },
      turns: 1,
    },
  }),
  'line-edits': ballScene({
    edits: [
      { kind: 'shift', id: 'ball', distance: 0.04 },
      { kind: 'scale', id: 'jaw', factor: 1.1 },
      { kind: 'partial', id: 'brow', fraction: 0.6, start: 0.5 },
      { kind: 'drop', id: 'vertical' },
    ],
  }),
  'passes-and-marks': ballScene({
    edits: [{ kind: 'passes', id: '*', count: 2, spacing: 0.015, jitter: 0.004 }],
    marks: [
      {
        kind: 'stray',
        id: 'stray',
        count: 4,
        totalLength: 2,
        region: { x0: -1.6, y0: -1.8, x1: 1.6, y1: 1.8 },
        minDistance: 0.1,
      },
      {
        kind: 'hatch',
        id: 'hatch',
        rect: { x0: 0.2, y0: 0.1, x1: 0.8, y1: 0.7 },
        angle: 35,
        spacing: 0.05,
      },
      {
        kind: 'patch',
        id: 'patch',
        polygon: [
          { x: -0.8, y: 0.1 },
          { x: -0.3, y: 0.1 },
          { x: -0.3, y: 0.6 },
          { x: -0.8, y: 0.6 },
        ],
        darkness: 0.35,
      },
    ],
  }),
  erasure: ballScene({
    erase: [
      {
        polygon: [
          { x: -0.5, y: -0.5 },
          { x: 0.5, y: -0.5 },
          { x: 0.5, y: 0.3 },
          { x: -0.5, y: 0.3 },
        ],
        residual: 0.25,
      },
    ],
  }),
  'everything-a4': {
    ...ballScene({
      paper: { rgb: [236, 233, 226], grainSigma: 3 },
      lighting: [
        { kind: 'gradient', from: 1, to: 0.7, direction: { x: 0.3, y: 1 } },
        {
          kind: 'glare',
          shape: { type: 'ellipse', cx: 800, cy: 500, rx: 200, ry: 120 },
          amount: 50,
          falloff: 40,
        },
      ],
      edits: [
        { kind: 'shift', id: 'jaw', distance: -0.03 },
        { kind: 'passes', id: 'ball', count: 3, spacing: 0.012, jitter: 0.003 },
      ],
      marks: [
        {
          kind: 'stray',
          id: 's',
          count: 3,
          totalLength: 1.5,
          region: { x0: -2, y0: -2, x1: 2, y1: 2 },
          minDistance: 0.2,
        },
      ],
      photo: { rotation: -4, scale: 1.04, tx: 12, ty: 20, turns: 2 },
      camera: { blurSigma: 1, noiseSigma: 2 },
    }),
    size: pageSize(210, 297, 'portrait'),
    drawing: { C: { x: 565, y: 800 }, R: 280, lean: 5 },
    stroke: { width: 3.4, darkness: 0.5 },
  },
};

describe('golden values of the renderer', () => {
  it('match goldens/render.json (regenerate with UPDATE_GOLDENS=1 after bumping RENDERER_VERSION)', () => {
    const computed = Object.fromEntries(
      Object.entries(FIXTURES).map(([name, s]) => [name, pageStats(render(s).page)]),
    );
    checkGoldens(GOLDEN_FILE, RENDERER_VERSION, computed);
  });
});

describe('checkGoldens', () => {
  const dir = mkdtempSync(join(tmpdir(), 'loomisy-golden-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const entry = (sha: string) => ({ sha256: sha, darkPixels: 3, inkBBox: [0, 0, 1, 1] });
  const store = (name: string, version: number, fixtures: object) => {
    const file = join(dir, name);
    writeFileSync(file, formatGoldens({ rendererVersion: version, fixtures }));
    return file;
  };

  it('passes when equal', () => {
    const file = store('equal.json', 1, { a: entry('x') });
    expect(() => checkGoldens(file, 1, { a: entry('x') }, { update: false })).not.toThrow();
  });

  it('fails on a differing hash with the same version, naming the fixture and the bump', () => {
    const file = store('differ.json', 1, { a: entry('x') });
    expect(() => checkGoldens(file, 1, { a: entry('y') }, { update: false })).toThrow(
      /bump RENDERER_VERSION.*a: sha256/s,
    );
  });

  it('fails on a missing file and on a new fixture when not updating', () => {
    expect(() =>
      checkGoldens(join(dir, 'missing.json'), 1, { a: entry('x') }, { update: false }),
    ).toThrow(/new fixture/);
    const file = store('new.json', 1, { a: entry('x') });
    expect(() =>
      checkGoldens(file, 1, { a: entry('x'), b: entry('z') }, { update: false }),
    ).toThrow(/b: new fixture/);
  });

  it('rewrites with sorted keys when updating with a higher version', () => {
    const file = store('bump.json', 1, { a: entry('x') });
    checkGoldens(file, 2, { b: entry('2'), a: entry('1') }, { update: true });
    const text = readFileSync(file, 'utf8');
    expect(JSON.parse(text)).toEqual({
      rendererVersion: 2,
      fixtures: { a: entry('1'), b: entry('2') },
    });
    expect(text.indexOf('"a"')).toBeLessThan(text.indexOf('"b"'));
    expect(text).toContain('"inkBBox": [0, 0, 1, 1]');
    expect(() =>
      checkGoldens(file, 2, { a: entry('1'), b: entry('2') }, { update: false }),
    ).not.toThrow();
  });

  it('refuses to rewrite changed output with the same version, but accepts a new fixture', () => {
    const file = store('refuse.json', 1, { a: entry('x') });
    expect(() => checkGoldens(file, 1, { a: entry('y') }, { update: true })).toThrow(
      /Refusing to rewrite/,
    );
    expect(JSON.parse(readFileSync(file, 'utf8')).fixtures.a.sha256).toBe('x');
    checkGoldens(file, 1, { a: entry('x'), b: entry('z') }, { update: true });
    expect(Object.keys(JSON.parse(readFileSync(file, 'utf8')).fixtures)).toEqual(['a', 'b']);
  });

  it('honours custom version names for other users of the tool', () => {
    const file = join(dir, 'eval.json');
    writeFileSync(file, formatGoldens({ evaluationVersion: 3, fixtures: { a: entry('x') } }));
    expect(() =>
      checkGoldens(
        file,
        3,
        { a: entry('y') },
        { update: false, versionKey: 'evaluationVersion', versionName: 'EVALUATION_VERSION' },
      ),
    ).toThrow(/bump EVALUATION_VERSION/);
  });
});
