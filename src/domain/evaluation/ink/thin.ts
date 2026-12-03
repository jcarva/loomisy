/** Copy of a mask with a one-pixel zero frame, so neighbour reads need no bounds checks. */
export function padMask(mask: Uint8Array, width: number, height: number): Uint8Array {
  const stride = width + 2;
  const padded = new Uint8Array(stride * (height + 2));
  for (let y = 0; y < height; y++) {
    const from = y * width;
    const to = (y + 1) * stride + 1;
    for (let x = 0; x < width; x++) padded[to + x] = mask[from + x];
  }
  return padded;
}

/**
 * Zhang-Suen thinning (1984), as published (R-EV-9, reading R6). Neighbours P2..P9 are
 * N, NE, E, SE, S, SW, W, NW. Each sub-iteration decides every pixel on the state at its start,
 * then deletes, so scan order does not matter. Pixels outside the image are 0. Only the pixels
 * still set are visited.
 */
export function zhangSuen(mask: Uint8Array, width: number, height: number): Uint8Array {
  const stride = width + 2;
  const img = padMask(mask, width, height);
  const alive = new Int32Array(width * height);
  let count = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++)
      if (mask[y * width + x] === 1) alive[count++] = (y + 1) * stride + x + 1;
  }
  const doomed = new Int32Array(count);
  for (let changed = true; changed;) {
    changed = false;
    for (let step = 0; step < 2; step++) {
      let deleted = 0;
      for (let k = 0; k < count; k++) {
        const i = alive[k];
        const p2 = img[i - stride];
        const p3 = img[i - stride + 1];
        const p4 = img[i + 1];
        const p5 = img[i + stride + 1];
        const p6 = img[i + stride];
        const p7 = img[i + stride - 1];
        const p8 = img[i - 1];
        const p9 = img[i - stride - 1];
        const b = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
        if (b < 2 || b > 6) continue;
        const a =
          (p2 === 0 && p3 === 1 ? 1 : 0) +
          (p3 === 0 && p4 === 1 ? 1 : 0) +
          (p4 === 0 && p5 === 1 ? 1 : 0) +
          (p5 === 0 && p6 === 1 ? 1 : 0) +
          (p6 === 0 && p7 === 1 ? 1 : 0) +
          (p7 === 0 && p8 === 1 ? 1 : 0) +
          (p8 === 0 && p9 === 1 ? 1 : 0) +
          (p9 === 0 && p2 === 1 ? 1 : 0);
        if (a !== 1) continue;
        const ok =
          step === 0
            ? p2 * p4 * p6 === 0 && p4 * p6 * p8 === 0
            : p2 * p4 * p8 === 0 && p2 * p6 * p8 === 0;
        if (ok) doomed[deleted++] = i;
      }
      if (deleted > 0) {
        changed = true;
        for (let k = 0; k < deleted; k++) img[doomed[k]] = 0;
        let kept = 0;
        for (let k = 0; k < count; k++) if (img[alive[k]] === 1) alive[kept++] = alive[k];
        count = kept;
      }
    }
  }
  const out = new Uint8Array(width * height);
  for (let k = 0; k < count; k++) {
    const i = alive[k];
    const y = ((i / stride) | 0) - 1;
    out[y * width + (i - (y + 1) * stride) - 1] = 1;
  }
  return out;
}
