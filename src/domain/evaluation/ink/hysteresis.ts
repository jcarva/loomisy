import type { InkSizes } from './types';

/**
 * R-EV-8 steps 4 and 5: weak pixels (D >= tLow), 8-connected components, kept when they hold a
 * strong pixel (D >= tHigh) and are not specks. Interior only. The result is a set, so it does
 * not depend on scan order.
 */
export function inkMap(D: Uint16Array, tLow: number, tHigh: number, sizes: InkSizes): Uint8Array {
  const { width, height, border, speckMax } = sizes;
  const n = width * height;
  const weak = new Uint8Array(n);
  for (let y = border; y < height - border; y++) {
    const row = y * width;
    for (let x = border; x < width - border; x++) if (D[row + x] >= tLow) weak[row + x] = 1;
  }
  const ink = new Uint8Array(n);
  const stack = new Int32Array(n);
  const members = new Int32Array(n);
  const offsets = [-width - 1, -width, -width + 1, -1, 1, width - 1, width, width + 1];
  for (let y = border; y < height - border; y++) {
    for (let x = border; x < width - border; x++) {
      const start = y * width + x;
      if (weak[start] === 0) continue;
      let sp = 0;
      let count = 0;
      let strong = false;
      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      weak[start] = 0;
      stack[sp++] = start;
      while (sp > 0) {
        const p = stack[--sp];
        members[count++] = p;
        if (D[p] >= tHigh) strong = true;
        const py = (p / width) | 0;
        const px = p - py * width;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
        for (let k = 0; k < 8; k++) {
          const q = p + offsets[k];
          if (weak[q] === 1) {
            weak[q] = 0;
            stack[sp++] = q;
          }
        }
      }
      const speck = maxX - minX + 1 <= speckMax && maxY - minY + 1 <= speckMax;
      if (strong && !speck) for (let i = 0; i < count; i++) ink[members[i]] = 1;
    }
  }
  return ink;
}
