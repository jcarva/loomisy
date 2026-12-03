import * as fc from 'fast-check';

import { circle, distanceToPolyline, render } from '../../../../test/support/render';
import type { RenderScene, Vec2 } from '../../../../test/support/render';
import { background } from './background';
import { darkness, noiseEstimate } from './darkness';
import { inkMap } from './hysteresis';
import { luma } from './luma';
import { inkSizes } from './sizes';
import { zhangSuen } from './thin';

/** Whole-image reference: full scans, the same parallel rule. */
function naiveThin(mask: Uint8Array, w: number, h: number): Uint8Array {
  const img = Uint8Array.from(mask);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : img[y * w + x]);
  for (let changed = true; changed;) {
    changed = false;
    for (let step = 0; step < 2; step++) {
      const doomed: number[] = [];
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (img[y * w + x] === 0) continue;
          const p = [
            at(x, y - 1),
            at(x + 1, y - 1),
            at(x + 1, y),
            at(x + 1, y + 1),
            at(x, y + 1),
            at(x - 1, y + 1),
            at(x - 1, y),
            at(x - 1, y - 1),
          ];
          const b = p.reduce((a, v) => a + v, 0);
          let a = 0;
          for (let k = 0; k < 8; k++) if (p[k] === 0 && p[(k + 1) % 8] === 1) a++;
          const [p2, , p4, , p6, , p8] = p;
          const ok =
            step === 0
              ? p2 * p4 * p6 === 0 && p4 * p6 * p8 === 0
              : p2 * p4 * p8 === 0 && p2 * p6 * p8 === 0;
          if (b >= 2 && b <= 6 && a === 1 && ok) doomed.push(y * w + x);
        }
      }
      for (const i of doomed) img[i] = 0;
      if (doomed.length > 0) changed = true;
    }
  }
  return img;
}

describe('zhangSuen (R-EV-9)', () => {
  it('equals the whole-image reference and is idempotent on random blobs', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 3, max: 30 }),
        fc.integer({ min: 3, max: 30 }),
        fc.integer({ min: 20, max: 90 }),
        fc.uint8Array({ minLength: 900, maxLength: 900, min: 0, max: 99 }),
        (w, h, density, bytes) => {
          const mask = new Uint8Array(w * h);
          for (let i = 0; i < mask.length; i++) mask[i] = bytes[i] < density ? 1 : 0;
          const got = zhangSuen(mask, w, h);
          const want = naiveThin(mask, w, h);
          expect(got.findIndex((v, i) => v !== want[i])).toBe(-1);
          expect(got.findIndex((v, i) => v === 1 && mask[i] !== 1)).toBe(-1);
          expect(zhangSuen(got, w, h).findIndex((v, i) => v !== got[i])).toBe(-1);
        },
      ),
      { numRuns: 100, seed: 24 },
    );
  });

  it('thins a bar to its middle row, minus its end pixels', () => {
    const w = 15;
    const mask = new Uint8Array(w * 5);
    for (let y = 1; y < 4; y++) for (let x = 2; x < 13; x++) mask[y * w + x] = 1;
    const out = zhangSuen(mask, w, 5);
    const on = [...out.keys()].filter((i) => out[i] === 1);
    expect(on.every((i) => Math.floor(i / w) === 2)).toBe(true);
    expect(on.length).toBeGreaterThanOrEqual(8); // 11 px bar: the published rule also trims the corner pixels
  });

  it('deletes an isolated 2 x 2 block (published behaviour)', () => {
    const mask = new Uint8Array(16);
    for (const [x, y] of [
      [1, 1],
      [2, 1],
      [1, 2],
      [2, 2],
    ])
      mask[y * 4 + x] = 1;
    expect([...zhangSuen(mask, 4, 4)]).toEqual(new Array(16).fill(0));
  });

  describe('rendered strokes keep a thin, centred skeleton', () => {
    const SIZE = 300;
    const sizes = inkSizes(SIZE, SIZE);
    const skeletonOf = (scene: RenderScene) => {
      const { page, truth } = render(scene);
      const Y = luma(page.data, SIZE * SIZE);
      const D = darkness(Y, background(Y, sizes));
      const noise = noiseEstimate(D, sizes);
      const ink = inkMap(D, noise.tLow, noise.tHigh, sizes);
      return { skeleton: zhangSuen(ink, SIZE, SIZE), truth };
    };

    function check(points: readonly Vec2[], closed: boolean, width: number) {
      const scene: RenderScene = {
        size: { width: SIZE, height: SIZE },
        seed: 3,
        stroke: { width, darkness: 0.5 },
        lines: [{ id: 'l', role: 'construction', points, closed }],
      };
      const { skeleton, truth } = skeletonOf(scene);
      const pts: Vec2[] = [];
      for (let i = 0; i < skeleton.length; i++)
        if (skeleton[i] === 1) pts.push({ x: (i % SIZE) + 0.5, y: Math.floor(i / SIZE) + 0.5 });
      const poly = truth.lines.l[0].points;
      const off = pts.filter((p) => distanceToPolyline(p, poly, closed) > width / 2 + 1).length;
      const samples: Vec2[] = [];
      const edges = closed ? poly.length : poly.length - 1;
      for (let e = 0; e < edges; e++) {
        const a = poly[e];
        const b = poly[(e + 1) % poly.length];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        for (let t = 0; t < len; t++)
          samples.push({ x: a.x + ((b.x - a.x) * t) / len, y: a.y + ((b.y - a.y) * t) / len });
      }
      const missed = samples.filter(
        (s) => !pts.some((p) => Math.hypot(p.x - s.x, p.y - s.y) <= 1.5),
      ).length;
      return { off, share: 1 - missed / samples.length };
    }

    it.each([1.5, 2, 3, 4])('straight lines at 0 to 175 degrees, width %d px', (width) => {
      const bad: string[] = [];
      for (let deg = 0; deg < 180; deg += 5) {
        const t = (deg * Math.PI) / 180;
        const c = Math.cos(t) * 100;
        const s = Math.sin(t) * 100;
        const { off, share } = check(
          [
            { x: 150 - c, y: 150 - s },
            { x: 150 + c, y: 150 + s },
          ],
          false,
          width,
        );
        if (off > 0 || share < 0.98)
          bad.push(`${deg} deg: off ${off}, covered ${share.toFixed(3)}`);
      }
      expect(bad).toEqual([]);
    });

    it.each([1.5, 2, 3, 4])('circles, width %d px', (width) => {
      const { off, share } = check(circle(150, 150, 90, { pxPerUnit: 1 }), true, width);
      expect(off).toBe(0);
      expect(share).toBeGreaterThanOrEqual(0.98);
    });
  });
});
