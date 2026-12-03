// Integer helpers (R-EV-5). Every value is an integer held in a double, below 2^53.

/** Floor division for a >= 0 and b > 0. `%`, `-` and an exact quotient are exact below 2^53. */
export function idiv(a: number, b: number): number {
  return (a - (a % b)) / b;
}

/** A fraction as integer millionths. Exact for every section 17.2 value. */
export function micro(frac: number): number {
  return Math.round(frac * 1_000_000);
}

/**
 * Lower median from a histogram: the value at index floor((count - 1) / 2) of the sorted data.
 * `count` is the histogram's total, at least 1.
 */
export function lowerMedianOfHistogram(hist: ArrayLike<number>, count: number): number {
  const target = idiv(count - 1, 2);
  let seen = 0;
  for (let v = 0; v < hist.length; v++) {
    seen += hist[v];
    if (seen > target) return v;
  }
  return hist.length - 1;
}

/** count / total > fracMicro / 10^6, by cross-multiplication. No division. */
export function exceedsShare(count: number, total: number, fracMicro: number): boolean {
  return count * 1_000_000 > fracMicro * total;
}

/** Histogram of the interior pixels of a row-major image. */
export function interiorHistogram(
  src: ArrayLike<number>,
  width: number,
  height: number,
  border: number,
  bins: number,
): Int32Array {
  const hist = new Int32Array(bins);
  for (let y = border; y < height - border; y++) {
    const row = y * width;
    for (let x = border; x < width - border; x++) hist[src[row + x]]++;
  }
  return hist;
}
