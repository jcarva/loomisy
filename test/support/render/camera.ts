import { floor, round, sqrt } from './math';

/** Box sizes for three passes that approximate a Gaussian of the given sigma. */
function boxSizes(sigma: number): number[] {
  const ideal = sqrt((12 * sigma * sigma) / 3 + 1);
  let lower = floor(ideal);
  if (lower % 2 === 0) lower--;
  const upper = lower + 2;
  const m = round((12 * sigma * sigma - 3 * lower * lower - 12 * lower - 9) / (-4 * lower - 4));
  return [0, 1, 2].map((i) => (i < m ? lower : upper));
}

function boxLine(
  src: Float64Array,
  dst: Float64Array,
  start: number,
  stride: number,
  n: number,
  r: number,
): void {
  const at = (i: number) => src[start + (i < 0 ? 0 : i > n - 1 ? n - 1 : i) * stride];
  let sum = 0;
  for (let i = -r; i <= r; i++) sum += at(i);
  const scale = 1 / (2 * r + 1);
  for (let i = 0; i < n; i++) {
    dst[start + i * stride] = sum * scale;
    sum += at(i + r + 1) - at(i - r);
  }
}

/** Three separable box passes (fixed summation order, edges replicated), in place. */
export function boxBlur(data: Float64Array, width: number, height: number, sigma: number): void {
  if (!(sigma > 0)) return;
  const tmp = new Float64Array(data.length);
  for (const size of boxSizes(sigma)) {
    const r = (size - 1) / 2;
    if (r < 1) continue;
    for (let y = 0; y < height; y++) boxLine(data, tmp, y * width, 1, width, r);
    for (let x = 0; x < width; x++) boxLine(tmp, data, x, width, height, r);
  }
}
