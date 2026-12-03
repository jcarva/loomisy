/** R-EV-6: Y = (77 R + 150 G + 29 B + 128) >> 8. Alpha is ignored. */
export function luma(data: Uint8Array, pixels: number): Uint8Array {
  const out = new Uint8Array(pixels);
  for (let i = 0, j = 0; i < pixels; i++, j += 4) {
    out[i] = (77 * data[j] + 150 * data[j + 1] + 29 * data[j + 2] + 128) >> 8;
  }
  return out;
}
