import * as fc from 'fast-check';

import { inkMap } from './hysteresis';
import { inkSizes } from './sizes';

const W = 200;
const H = 200;
// A page with short side 200: border 4, speckMax floor(0.006 * 200) -> extents 1 are specks.
const small = inkSizes(W, H);

function page(): Uint16Array {
  return new Uint16Array(W * H);
}
const set = (D: Uint16Array, x: number, y: number, v: number) => {
  D[y * W + x] = v;
};
const count = (m: Uint8Array) => m.reduce((a, b) => a + b, 0);

describe('inkMap (R-EV-8)', () => {
  const a4 = inkSizes(1131, 1600);
  const BIG_W = 1131;
  const bigPage = () => new Uint16Array(BIG_W * 1600);
  const bigSet = (D: Uint16Array, x: number, y: number, v: number) => {
    D[y * BIG_W + x] = v;
  };

  it('keeps a weak line that touches one strong pixel whole', () => {
    const D = page();
    for (let x = 50; x < 90; x++) set(D, x, 100, 60);
    set(D, 70, 100, 150);
    expect(count(inkMap(D, 50, 100, small))).toBe(40);
  });
  it('drops a weak line without a strong pixel', () => {
    const D = page();
    for (let x = 50; x < 90; x++) set(D, x, 100, 60);
    expect(count(inkMap(D, 50, 100, small))).toBe(0);
  });
  it('joins diagonally (8-connectivity)', () => {
    const D = page();
    for (let i = 0; i < 20; i++) set(D, 50 + i, 50 + i, 60);
    set(D, 60, 60, 200);
    expect(count(inkMap(D, 50, 100, small))).toBe(20);
  });
  it('never puts border pixels in the ink', () => {
    const D = page();
    for (let x = 0; x < 60; x++) set(D, x, 1, 300);
    expect(count(inkMap(D, 50, 100, small))).toBe(0);
  });
  it('drops specks at A4: 6 x 6 dropped, 7 x 1 and 1 x 7 kept, strong speck still dropped', () => {
    const D = bigPage();
    for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) bigSet(D, 100 + x, 100 + y, 300);
    expect(count(inkMap(D, 50, 100, a4))).toBe(0);
    const E = bigPage();
    for (let x = 0; x < 7; x++) bigSet(E, 100 + x, 100, 300);
    expect(count(inkMap(E, 50, 100, a4))).toBe(7);
    const F = bigPage();
    for (let y = 0; y < 7; y++) bigSet(F, 100, 100 + y, 300);
    expect(count(inkMap(F, 50, 100, a4))).toBe(7);
  });

  const maps = fc.uint8Array({ minLength: 30 * 30, maxLength: 30 * 30 });

  function reference(
    D: Uint16Array,
    tLow: number,
    tHigh: number,
    w: number,
    h: number,
    border: number,
    speckMax: number,
  ) {
    const inside = (x: number, y: number) =>
      x >= border && y >= border && x < w - border && y < h - border;
    const seen = new Uint8Array(w * h);
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!inside(x, y) || seen[y * w + x] || D[y * w + x] < tLow) continue;
        const comp: [number, number][] = [[x, y]];
        seen[y * w + x] = 1;
        for (let k = 0; k < comp.length; k++) {
          const [cx, cy] = comp[k];
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              const nx = cx + dx;
              const ny = cy + dy;
              if (inside(nx, ny) && !seen[ny * w + nx] && D[ny * w + nx] >= tLow) {
                seen[ny * w + nx] = 1;
                comp.push([nx, ny]);
              }
            }
        }
        const xs = comp.map((c) => c[0]);
        const ys = comp.map((c) => c[1]);
        const strong = comp.some(([cx, cy]) => D[cy * w + cx] >= tHigh);
        const speck =
          Math.max(...xs) - Math.min(...xs) + 1 <= speckMax &&
          Math.max(...ys) - Math.min(...ys) + 1 <= speckMax;
        if (strong && !speck) for (const [cx, cy] of comp) out[cy * w + cx] = 1;
      }
    }
    return out;
  }

  it('equals a reference flood fill plus bounding-box filter; raising T_HIGH never adds ink', () => {
    const w = 120;
    const h = 120;
    const sz = inkSizes(w, h);
    fc.assert(
      fc.property(maps, fc.integer({ min: 0, max: 255 }), (bytes, shift) => {
        // A 30 x 30 random pattern tiled 4 x 4, values 0..~1000 per mille with blobs.
        const D = new Uint16Array(w * h);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const v = bytes[((y % 30) * 30 + (x % 30) + shift) % 900];
            D[y * w + x] = v < 140 ? 0 : v < 200 ? 70 : 150;
          }
        const got = inkMap(D, 50, 100, sz);
        const want = reference(D, 50, 100, w, h, sz.border, sz.speckMax);
        expect(got.findIndex((v, k) => v !== want[k])).toBe(-1);
        // Output is inside the weak set, and a higher T_HIGH never adds ink.
        expect(got.findIndex((v, k) => v === 1 && D[k] < 50)).toBe(-1);
        const higher = inkMap(D, 50, 140, sz);
        expect(higher.findIndex((v, k) => v === 1 && got[k] !== 1)).toBe(-1);
      }),
      { numRuns: 40, seed: 24 },
    );
  });
});
