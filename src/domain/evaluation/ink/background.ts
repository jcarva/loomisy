import type { InkSizes } from './types';

/**
 * Box mean of an odd n x n window with replicate padding: separable integer sums (rows, then
 * columns) and one rounding division at the end, floor((sum + floor(area / 2)) / area).
 */
export function boxMean(src: Uint8Array, width: number, height: number, n: number): Uint8Array {
  const r = (n - 1) / 2;
  const rows = new Int32Array(width * height);
  for (let y = 0; y < height; y++) {
    const base = y * width;
    let sum = 0;
    for (let k = -r; k <= r; k++) sum += src[base + (k < 0 ? 0 : k >= width ? width - 1 : k)];
    rows[base] = sum;
    for (let x = 1; x < width; x++) {
      const add = x + r >= width ? width - 1 : x + r;
      const drop = x - r - 1 < 0 ? 0 : x - r - 1;
      sum += src[base + add] - src[base + drop];
      rows[base + x] = sum;
    }
  }
  const out = new Uint8Array(width * height);
  const area = n * n;
  const half = (area - (area % 2)) / 2;
  const col = new Int32Array(width);
  for (let k = -r; k <= r; k++) {
    const base = (k < 0 ? 0 : k >= height ? height - 1 : k) * width;
    for (let x = 0; x < width; x++) col[x] += rows[base + x];
  }
  for (let y = 0; y < height; y++) {
    if (y > 0) {
      const add = (y + r >= height ? height - 1 : y + r) * width;
      const drop = (y - r - 1 < 0 ? 0 : y - r - 1) * width;
      for (let x = 0; x < width; x++) col[x] += rows[add + x] - rows[drop + x];
    }
    const base = y * width;
    // Exact: the quotient of integers below 2^31 never rounds across an integer.
    for (let x = 0; x < width; x++) out[base + x] = ((col[x] + half) / area) | 0;
  }
  return out;
}

/** Max of one line over the window [i - r, i + r], replicate padded (van Herk / Gil-Werman). */
function lineMax(
  line: Uint8Array,
  len: number,
  n: number,
  padded: Uint8Array,
  prefix: Uint8Array,
  suffix: Uint8Array,
  out: Uint8Array,
): void {
  const r = (n - 1) / 2;
  const total = len + 2 * r;
  for (let i = 0; i < total; i++) {
    const s = i - r;
    padded[i] = line[s < 0 ? 0 : s >= len ? len - 1 : s];
  }
  for (let i = 0; i < total; i++) {
    prefix[i] = i % n === 0 || padded[i] > prefix[i - 1] ? padded[i] : prefix[i - 1];
  }
  for (let i = total - 1; i >= 0; i--) {
    suffix[i] =
      i === total - 1 || i % n === n - 1 || padded[i] > suffix[i + 1] ? padded[i] : suffix[i + 1];
  }
  for (let x = 0; x < len; x++) {
    const a = suffix[x];
    const b = prefix[x + n - 1];
    out[x] = a > b ? a : b;
  }
}

/**
 * Running max over an odd n x n window with replicate padding. Rows with the line routine above;
 * columns row by row (van Herk over whole rows), so memory is read in order.
 */
export function runningMax(src: Uint8Array, width: number, height: number, n: number): Uint8Array {
  const r = (n - 1) / 2;
  const longest = width + n;
  const padded = new Uint8Array(longest);
  const prefix = new Uint8Array(longest);
  const suffix = new Uint8Array(longest);
  const outLine = new Uint8Array(longest);
  const tmp = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    lineMax(src.subarray(y * width, (y + 1) * width), width, n, padded, prefix, suffix, outLine);
    tmp.set(outLine.subarray(0, width), y * width);
  }
  // Padded rows are tmp rows clamped to the image: padded row i is tmp row clamp(i - r).
  const total = height + 2 * r;
  const rowOf = (i: number): number => {
    const s = i - r;
    return (s < 0 ? 0 : s >= height ? height - 1 : s) * width;
  };
  const pre = new Uint8Array(total * width);
  const suf = new Uint8Array(total * width);
  let phase = 0;
  for (let i = 0; i < total; i++) {
    const from = rowOf(i);
    const to = i * width;
    if (phase === 0) {
      for (let x = 0; x < width; x++) pre[to + x] = tmp[from + x];
    } else {
      for (let x = 0; x < width; x++) {
        const v = tmp[from + x];
        const u = pre[to - width + x];
        pre[to + x] = v > u ? v : u;
      }
    }
    phase = phase === n - 1 ? 0 : phase + 1;
  }
  phase = (total - 1) % n;
  for (let i = total - 1; i >= 0; i--) {
    const from = rowOf(i);
    const to = i * width;
    if (i === total - 1 || phase === n - 1) {
      for (let x = 0; x < width; x++) suf[to + x] = tmp[from + x];
    } else {
      for (let x = 0; x < width; x++) {
        const v = tmp[from + x];
        const u = suf[to + width + x];
        suf[to + x] = v > u ? v : u;
      }
    }
    phase = phase === 0 ? n - 1 : phase - 1;
  }
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const a = y * width;
    const b = (y + n - 1) * width;
    for (let x = 0; x < width; x++) {
      const u = suf[a + x];
      const v = pre[b + x];
      out[a + x] = u > v ? u : v;
    }
  }
  return out;
}

/** R-EV-8 B: P = box mean 5, M = running max W, B = box mean W. Over the whole page. */
export function background(Y: Uint8Array, sizes: InkSizes): Uint8Array {
  const { width, height } = sizes;
  const P = boxMean(Y, width, height, sizes.preblur);
  const M = runningMax(P, width, height, sizes.window);
  return boxMean(M, width, height, sizes.window);
}
