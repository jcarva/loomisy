import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import * as fc from 'fast-check';

import { circle, render } from '../../../../test/support/render';
import type { RenderScene } from '../../../../test/support/render';
import { goldenEntry, renderScene } from '../../../../test/support/evaluation/ink-scenes';
import { background } from './background';
import { darkness, noiseEstimate } from './darkness';
import { distanceField } from './distance';
import { extractInk } from './extract';
import { inkMap } from './hysteresis';
import { luma } from './luma';
import { clippedPixels, paperLevel } from './paper';
import { pruneSpurs } from './prune';
import { inkSizes } from './sizes';
import { zhangSuen } from './thin';
import type { InkExtraction } from './types';
import { wideMarks } from './wide';

const sameBytes = (a: ArrayBufferView, b: ArrayBufferView) =>
  Buffer.compare(
    Buffer.from(a.buffer, a.byteOffset, a.byteLength),
    Buffer.from(b.buffer, b.byteOffset, b.byteLength),
  ) === 0;

function expectEqual(a: InkExtraction, b: InkExtraction) {
  expect(sameBytes(a.ink, b.ink)).toBe(true);
  expect(sameBytes(a.skeleton, b.skeleton)).toBe(true);
  expect(sameBytes(a.outer.dist2, b.outer.dist2)).toBe(true);
  expect(sameBytes(a.outer.nearest, b.outer.nearest)).toBe(true);
  const { ink: _i, skeleton: _s, outer: _o, ...restA } = a;
  const { ink: _i2, skeleton: _s2, outer: _o2, ...restB } = b;
  expect(restA).toEqual(restB);
}

describe('extractInk (R-EV-12, R-EV-48)', () => {
  const { page } = renderScene('clean-a4');
  const result = extractInk(page);

  it('returns every field with the right length and type', () => {
    const n = page.width * page.height;
    expect(result.width).toBe(page.width);
    expect(result.height).toBe(page.height);
    expect(result.border).toBe(23);
    expect(result.ink).toBeInstanceOf(Uint8Array);
    expect(result.skeleton).toBeInstanceOf(Uint8Array);
    expect(result.ink.length).toBe(n);
    expect(result.skeleton.length).toBe(n);
    expect(result.outer.dist2).toBeInstanceOf(Int32Array);
    expect(result.outer.nearest).toBeInstanceOf(Int32Array);
    expect(result.outer.dist2.length).toBe(n);
    expect(result.outer.nearest.length).toBe(n);
    expect(result.interiorPixels).toBe(1085 * 1554);
    expect(result.paperLevel).toBe(235);
    expect(typeof result.wMed).toBe('number');
    expect(Number.isInteger(result.medianInner2)).toBe(true);
    expect(result.skeletonLength).toBe(result.skeleton.reduce((a, b) => a + b, 0));
    expect(result.skeletonLength).toBeGreaterThan(1000);
  });

  it('keeps the skeleton inside the ink, away from the border', () => {
    let bad = 0;
    const b = result.border;
    for (let i = 0; i < result.skeleton.length; i++) {
      const x = i % result.width;
      const y = Math.floor(i / result.width);
      const outside = x < b || y < b || x >= result.width - b || y >= result.height - b;
      if (result.skeleton[i] === 1 && (result.ink[i] !== 1 || outside)) bad++;
      if (result.ink[i] === 1 && outside) bad++;
    }
    expect(bad).toBe(0);
  });

  it('has an outer field that is 0 exactly on the skeleton and points at a skeleton pixel', () => {
    const { dist2, nearest } = result.outer;
    let bad = 0;
    for (let i = 0; i < dist2.length; i++) {
      if ((dist2[i] === 0) !== (result.skeleton[i] === 1)) bad++;
    }
    expect(bad).toBe(0);
    const w = result.width;
    let k = 12345;
    for (let s = 0; s < 10000; s++) {
      k = (k * 1103515245 + 12345) % 2147483648;
      const i = k % dist2.length;
      const j = nearest[i];
      expect(result.skeleton[j]).toBe(1);
      const d = ((i % w) - (j % w)) ** 2 + (Math.floor(i / w) - Math.floor(j / w)) ** 2;
      if (d !== dist2[i]) bad++;
    }
    expect(bad).toBe(0);
  });

  it('is plain data: a structured clone is equal', () => {
    expectEqual(structuredClone(result), result);
  });

  it('is pure: same page twice, in a fresh module registry, and the input is not written', () => {
    const before = createHash('sha256').update(page.data).digest('hex');
    expectEqual(extractInk(page), result);
    let fresh: InkExtraction | undefined;
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const other = require('./extract') as typeof import('./extract');
      fresh = other.extractInk(page);
    });
    expectEqual(fresh as InkExtraction, result);
    expect(createHash('sha256').update(page.data).digest('hex')).toBe(before);
  });

  it('is pure on random small scenes (30 runs)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 2 ** 31 }),
        fc.integer({ min: 0, max: 6 }),
        fc.integer({ min: 1, max: 4 }),
        (seed, grain, nLines) => {
          const rnd = (k: number) => ((seed * (k + 7) * 2654435761) % 1000) / 1000;
          const scene: RenderScene = {
            size: { width: 400, height: 566 },
            seed,
            stroke: { width: 2, darkness: 0.2 + 0.5 * rnd(1) },
            lines: Array.from({ length: nLines }, (_, k) => ({
              id: `l${k}`,
              role: 'construction' as const,
              points: [
                { x: 40 + 320 * rnd(k * 4 + 2), y: 40 + 480 * rnd(k * 4 + 3) },
                { x: 40 + 320 * rnd(k * 4 + 4), y: 40 + 480 * rnd(k * 4 + 5) },
              ],
              closed: false,
            })),
            paper: { grainSigma: grain },
            lighting: [
              { kind: 'gradient', from: 1, to: 0.6 + 0.3 * rnd(9), direction: { x: 1, y: 1 } },
            ],
          };
          const small = render(scene).page;
          expectEqual(extractInk(small), extractInk(small));
        },
      ),
      { numRuns: 30, seed: 24 },
    );
  }, 15000);

  it('throws RangeError on a page it cannot read', () => {
    expect(() => extractInk({ width: 100, height: 100, data: new Uint8Array(5) })).toThrow(
      RangeError,
    );
    expect(() =>
      extractInk({ width: 50, height: 400, data: new Uint8Array(50 * 400 * 4) }),
    ).toThrow(RangeError);
  });

  it('finds a circle drawn on a small page', () => {
    const { page: small } = render({
      size: { width: 200, height: 300 },
      seed: 1,
      stroke: { width: 2, darkness: 0.5 },
      lines: [
        {
          id: 'c',
          role: 'construction',
          points: circle(100, 150, 60, { pxPerUnit: 1 }),
          closed: true,
        },
      ],
    });
    const e = extractInk(small);
    expect(e.skeletonLength).toBeGreaterThan(300);
    expect(e.wideArea).toBe(0);
  });

  it('uses no clock, no randomness and no Node module in the non-test files', () => {
    const files = readdirSync(__dirname).filter(
      (f) => f.endsWith('.ts') && !f.endsWith('.test.ts'),
    );
    expect(files.length).toBeGreaterThan(10);
    for (const f of files) {
      const text = readFileSync(join(__dirname, f), 'utf8');
      expect(text).not.toMatch(/Math\.random|\bDate\b|performance\.|require\(|from 'node:/);
    }
  });

  it('is rule-based in its wording: no "AI", "smart" or "intelligent"', () => {
    for (const f of readdirSync(__dirname).filter(
      (n) => n.endsWith('.ts') && !n.endsWith('.test.ts'),
    )) {
      expect(readFileSync(join(__dirname, f), 'utf8')).not.toMatch(/\bAI\b|smart|intelligent/i);
    }
  });
});

describe('timing (R-EV-50, printed, not asserted)', () => {
  it('prints the median extractInk time and the per-stage breakdown', () => {
    const lines: string[] = [];
    for (const name of ['clean-a4', 'patch-a4']) {
      const { page } = renderScene(name);
      const times: number[] = [];
      for (let k = 0; k < 5; k++) {
        const t = Date.now();
        extractInk(page);
        times.push(Date.now() - t);
      }
      times.sort((a, b) => a - b);
      lines.push(`${name} extractInk median of 5: ${times[2]} ms (all: ${times.join(', ')})`);

      const w = page.width;
      const h = page.height;
      const n = w * h;
      const stages: Record<string, number> = {};
      let t = Date.now();
      const lap = (key: string) => {
        const now = Date.now();
        stages[key] = (stages[key] ?? 0) + now - t;
        t = now;
      };
      const rounds = 3;
      for (let r = 0; r < rounds; r++) {
        t = Date.now();
        const s = inkSizes(w, h);
        const Y = luma(page.data, n);
        lap('luma');
        const B = background(Y, s);
        lap('background (pre-blur, max, mean)');
        const D = darkness(Y, B);
        lap('darkness');
        const noise = noiseEstimate(D, s);
        lap('noise');
        const ink = inkMap(D, noise.tLow, noise.tHigh, s);
        lap('hysteresis');
        const thin = zhangSuen(ink, w, h);
        lap('Zhang-Suen');
        const pruned = pruneSpurs(thin, w, h, s);
        lap('pruning');
        const notInk = ink.map((v) => v ^ 1);
        const inner = distanceField(notInk, w, h, false);
        lap('inner field');
        const wide = wideMarks(ink, pruned, inner.dist2, s);
        lap('wide marks');
        distanceField(wide.skeleton, w, h, true);
        lap('outer field + nearest');
        paperLevel(B, s);
        clippedPixels(Y, s);
        lap('paper level, clipped');
      }
      lines.push(
        `${name} stages, mean of ${rounds}: ` +
          Object.entries(stages)
            .map(([k, v]) => `${k} ${Math.round(v / rounds)} ms`)
            .join('; '),
      );
    }
    console.log(lines.join('\n'));
    expect(lines.length).toBe(4);
  }, 30000);

  it('builds a golden entry of the right shape', () => {
    const { page } = renderScene('clean-a4');
    const entry = goldenEntry(page, extractInk(page));
    expect(Object.keys(entry)).toContain('outerSha256');
  });
});
