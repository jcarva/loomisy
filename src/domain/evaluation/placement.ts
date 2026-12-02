import type { Vec2 } from '../math/vec2';
import type { Placement } from './types';

const DEG = Math.PI / 180;

function rot(v: Vec2, degrees: number): Vec2 {
  const c = Math.cos(degrees * DEG);
  const s = Math.sin(degrees * DEG);
  return { x: c * v.x - s * v.y, y: s * v.x + c * v.y };
}

/**
 * Maps a point q of the sketch frame to the page: p = C + R * Rot(phi) * Rot(delta) * q
 * (R-EV-54). The page y axis points down, so a positive angle turns clockwise on screen.
 */
export function placeOnPage(placement: Placement, q: Vec2): Vec2 {
  const { C, R, phi, delta } = placement;
  const all = [C.x, C.y, R, phi, delta, q.x, q.y];
  if (!all.every(Number.isFinite) || R <= 0) {
    throw new RangeError('placeOnPage: inputs must be finite and R > 0');
  }
  const r = rot(rot(q, delta), phi);
  return { x: C.x + R * r.x, y: C.y + R * r.y };
}
