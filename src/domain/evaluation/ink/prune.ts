import { padMask } from './thin';
import type { InkSizes } from './types';

/**
 * One-pass spur pruning (R-EV-9, reading R7). End point: not a junction, N >= 1 and A = 1.
 * Junction: A >= 3 or N >= 4 (N = 8-neighbour count, A = 0 to 1 transitions around the pixel).
 * From each end point walk along the skeleton, 4-neighbours first (N, E, S, W, NE, SE, SW, NW),
 * never to a pixel already walked. A walk that meets a junction within `spurMax` pixels is a
 * branch and is removed (junction kept). All branches are found on the unpruned skeleton and
 * removed together. Isolated pieces, long branches and closed loops are kept.
 */
export function pruneSpurs(
  skeleton: Uint8Array,
  width: number,
  height: number,
  sizes: Pick<InkSizes, 'spurMax'>,
): Uint8Array {
  const stride = width + 2;
  const img = padMask(skeleton, width, height);
  const out = skeleton.slice();
  const order = [-stride, 1, stride, -1, -stride + 1, stride + 1, stride - 1, -stride - 1];
  const ring = [-stride, -stride + 1, 1, stride + 1, stride, stride - 1, -1, -stride - 1];

  const counts = (i: number): { n: number; a: number } => {
    let n = 0;
    let a = 0;
    for (let k = 0; k < 8; k++) {
      const here = img[i + ring[k]];
      const next = img[i + ring[(k + 1) % 8]];
      n += here;
      if (here === 0 && next === 1) a++;
    }
    return { n, a };
  };
  const isJunction = (i: number): boolean => {
    const { n, a } = counts(i);
    return a >= 3 || n >= 4;
  };

  const walked: number[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (skeleton[y * width + x] === 0) continue;
      const start = (y + 1) * stride + x + 1;
      const c = counts(start);
      if (c.a >= 3 || c.n >= 4 || c.n < 1 || c.a !== 1) continue;
      walked.length = 0;
      walked.push(start);
      for (;;) {
        const cur = walked[walked.length - 1];
        let next = -1;
        for (let k = 0; k < 8; k++) {
          const q = cur + order[k];
          if (img[q] === 1 && !walked.includes(q)) {
            next = q;
            break;
          }
        }
        if (next < 0) break;
        if (isJunction(next)) {
          if (walked.length <= sizes.spurMax) {
            for (const p of walked) {
              const py = ((p / stride) | 0) - 1;
              out[py * width + (p - (py + 1) * stride) - 1] = 0;
            }
          }
          break;
        }
        const e = counts(next);
        if (e.n >= 1 && e.a === 1) break;
        walked.push(next);
        if (walked.length > sizes.spurMax) break;
      }
    }
  }
  return out;
}
