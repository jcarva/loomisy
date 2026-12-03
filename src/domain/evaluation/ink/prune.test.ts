import * as fc from 'fast-check';

import { pruneSpurs } from './prune';
import { zhangSuen } from './thin';

const A4 = { spurMax: 5 };

type Grid = { w: number; h: number; mask: Uint8Array };

function grid(w: number, h: number, pixels: readonly (readonly [number, number])[]): Grid {
  const mask = new Uint8Array(w * h);
  for (const [x, y] of pixels) mask[y * w + x] = 1;
  return { w, h, mask };
}
const has = (g: Grid, out: Uint8Array, x: number, y: number) => out[y * g.w + x] === 1;
const run = (g: Grid) => pruneSpurs(g.mask, g.w, g.h, A4);
const count = (m: Uint8Array) => m.reduce((a, b) => a + b, 0);
const row = (y: number, x0: number, x1: number): [number, number][] =>
  Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, y]);
const col = (x: number, y0: number, y1: number): [number, number][] =>
  Array.from({ length: y1 - y0 + 1 }, (_, i) => [x, y0 + i]);

describe('pruneSpurs (R-EV-9)', () => {
  it('removes a 5 px stem of a T and keeps the junction and the bar', () => {
    const g = grid(40, 20, [...row(5, 4, 34), ...col(19, 6, 11)]);
    const out = run(g);
    expect(count(out)).toBe(32); // bar plus the junction pixel below it
    expect(has(g, out, 19, 5)).toBe(true);
    expect(has(g, out, 4, 5)).toBe(true);
    expect(has(g, out, 34, 5)).toBe(true);
    expect(has(g, out, 19, 11)).toBe(false);
  });
  it('keeps a 6 px stem', () => {
    const g = grid(40, 20, [...row(5, 4, 34), ...col(19, 6, 12)]);
    expect(count(run(g))).toBe(31 + 7);
  });
  it('removes both short arms of a Y and keeps the stem', () => {
    const arms: [number, number][] = [
      [19, 9],
      [18, 8],
      [17, 7],
      [21, 9],
      [22, 8],
      [23, 7],
    ];
    const g = grid(40, 40, [...col(20, 10, 30), [20, 9] as [number, number], ...arms]);
    const out = run(g);
    for (const [x, y] of arms) expect(has(g, out, x, y)).toBe(false);
    expect(has(g, out, 20, 30)).toBe(true);
    expect(has(g, out, 20, 20)).toBe(true);
  });
  it('keeps an isolated 4 px segment', () => {
    const g = grid(20, 10, row(4, 5, 8));
    expect(count(run(g))).toBe(4);
  });
  it('leaves a ring untouched', () => {
    const ring: [number, number][] = [];
    for (let i = 0; i < 12; i++) ring.push([5 + i, 5], [5 + i, 16], [5, 5 + i], [16, 5 + i]);
    const g = grid(24, 24, ring);
    expect(count(run(g))).toBe(count(g.mask));
  });
  it('walks a staircase pixel by pixel: removes a 3 px spur, keeps the line ends', () => {
    const line: [number, number][] = [];
    for (let x = 0; x < 40; x++) line.push([x, Math.floor(x / 2) + 2]);
    const spur: [number, number][] = [
      [20, 13],
      [20, 14],
      [20, 15],
    ];
    const g = grid(45, 30, [...line, ...spur]);
    const out = run(g);
    for (const [x, y] of spur) expect(has(g, out, x, y)).toBe(false);
    expect(count(out)).toBe(40);
    expect(has(g, out, 0, 2)).toBe(true);
    expect(has(g, out, 39, 21)).toBe(true);
  });
  it('does not touch the end of a long line that runs through a staircase', () => {
    const line: [number, number][] = [];
    for (let x = 0; x < 12; x++) line.push([x, Math.floor(x / 2) + 2]);
    const g = grid(20, 20, line);
    expect(count(run(g))).toBe(12);
  });

  it('property: output is a subset, the component count is unchanged, only non-junctions go', () => {
    const w = 30;
    const h = 30;
    const components = (m: Uint8Array) => {
      const seen = new Uint8Array(m.length);
      let n = 0;
      for (let i = 0; i < m.length; i++) {
        if (m[i] === 0 || seen[i]) continue;
        n++;
        const stack = [i];
        seen[i] = 1;
        while (stack.length > 0) {
          const p = stack.pop() as number;
          const px = p % w;
          const py = Math.floor(p / w);
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              const x = px + dx;
              const y = py + dy;
              if (x < 0 || y < 0 || x >= w || y >= h) continue;
              if (m[y * w + x] === 1 && !seen[y * w + x]) {
                seen[y * w + x] = 1;
                stack.push(y * w + x);
              }
            }
        }
      }
      return n;
    };
    const isJunction = (m: Uint8Array, i: number) => {
      const x = i % w;
      const y = Math.floor(i / w);
      const at = (dx: number, dy: number) =>
        x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h ? 0 : m[(y + dy) * w + x + dx];
      const ring = [
        at(0, -1),
        at(1, -1),
        at(1, 0),
        at(1, 1),
        at(0, 1),
        at(-1, 1),
        at(-1, 0),
        at(-1, -1),
      ];
      let a = 0;
      for (let k = 0; k < 8; k++) if (ring[k] === 0 && ring[(k + 1) % 8] === 1) a++;
      return a >= 3 || ring.reduce((s, v) => s + v, 0) >= 4;
    };
    fc.assert(
      fc.property(
        fc.uint8Array({ minLength: w * h, maxLength: w * h, min: 0, max: 99 }),
        fc.integer({ min: 40, max: 85 }),
        (bytes, density) => {
          const blob = new Uint8Array(w * h);
          for (let i = 0; i < blob.length; i++) blob[i] = bytes[i] < density ? 1 : 0;
          const skeleton = zhangSuen(blob, w, h);
          const out = pruneSpurs(skeleton, w, h, A4);
          expect(out.findIndex((v, i) => v === 1 && skeleton[i] !== 1)).toBe(-1);
          expect(components(out)).toBe(components(skeleton));
          expect(
            out.findIndex((v, i) => skeleton[i] === 1 && v === 0 && isJunction(skeleton, i)),
          ).toBe(-1);
        },
      ),
      { numRuns: 100, seed: 24 },
    );
  });
});
