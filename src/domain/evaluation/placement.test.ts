import { placeOnPage } from './placement';
import type { Placement } from './types';

const base: Placement = { C: { x: 0, y: 0 }, R: 1, phi: 0, delta: 0 };
const near = (a: number, b: number): void => expect(Math.abs(a - b)).toBeLessThan(1e-9);

describe('placeOnPage', () => {
  it('maps (1, 0) to (0, 1) for phi = 90 (AC-EV-50)', () => {
    const p = placeOnPage({ ...base, phi: 90 }, { x: 1, y: 0 });
    near(p.x, 0);
    near(p.y, 1);
  });

  it('does the same for delta = 90', () => {
    const p = placeOnPage({ ...base, delta: 90 }, { x: 1, y: 0 });
    near(p.x, 0);
    near(p.y, 1);
  });

  it('turns clockwise on screen: the top of the ball moves right', () => {
    expect(placeOnPage({ ...base, phi: 10 }, { x: 0, y: -1 }).x).toBeGreaterThan(0);
  });

  it('is the identity without rotation, centre and scale', () => {
    expect(placeOnPage(base, { x: 0.3, y: -0.7 })).toStrictEqual({ x: 0.3, y: -0.7 });
  });

  it('scales and translates', () => {
    const p = placeOnPage({ C: { x: 100, y: 200 }, R: 50, phi: 0, delta: 0 }, { x: 1, y: -1 });
    near(p.x, 150);
    near(p.y, 150);
  });

  it('adds phi and delta', () => {
    const a = placeOnPage({ ...base, phi: 30, delta: 60 }, { x: 1, y: 0 });
    const b = placeOnPage({ ...base, phi: 90 }, { x: 1, y: 0 });
    near(a.x, b.x);
    near(a.y, b.y);
    const c = placeOnPage({ ...base, phi: -20, delta: 20 }, { x: 0.4, y: 0.9 });
    near(c.x, 0.4);
    near(c.y, 0.9);
  });

  it('is a similarity: distance from C is R times |q| (sweep)', () => {
    const C = { x: 800, y: 600 };
    for (let phi = -180; phi <= 180; phi += 15) {
      for (let delta = -180; delta <= 180; delta += 15) {
        for (const qx of [-1, -0.3, 0, 0.5, 1]) {
          for (const qy of [-1, 0, 0.7]) {
            const p = placeOnPage({ C, R: 120, phi, delta }, { x: qx, y: qy });
            near(Math.hypot(p.x - C.x, p.y - C.y), 120 * Math.hypot(qx, qy));
          }
        }
      }
    }
  });

  it('throws on non-finite input or R <= 0', () => {
    const q = { x: 1, y: 0 };
    expect(() => placeOnPage({ ...base, phi: NaN }, q)).toThrow(RangeError);
    expect(() => placeOnPage({ ...base, R: 0 }, q)).toThrow(RangeError);
    expect(() => placeOnPage({ ...base, R: -1 }, q)).toThrow(RangeError);
    expect(() => placeOnPage(base, { x: Infinity, y: 0 })).toThrow(RangeError);
    expect(() => placeOnPage({ ...base, C: { x: NaN, y: 0 } }, q)).toThrow(RangeError);
  });
});
