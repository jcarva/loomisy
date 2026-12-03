// Pure colour maths for the design tokens (design-system R-DS-10, R-DS-14). No colour literals,
// no React: this file imports nothing.

export type HexColor = `#${string}`;
export type Rgb = readonly [number, number, number];

const HEX_PATTERN = /^#[0-9A-Fa-f]{6}$/;

/** Parses `#RRGGBB` (either case) into 8-bit channels. Throws on any other shape. */
export function parseHex(hex: string): Rgb {
  if (!HEX_PATTERN.test(hex)) {
    throw new Error(`Not a #RRGGBB colour: ${hex}`);
  }
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

/** Formats 8-bit channels as upper-case `#RRGGBB`. */
export function toHex(rgb: Rgb): HexColor {
  const part = (channel: number): string => {
    if (!Number.isInteger(channel) || channel < 0 || channel > 255) {
      throw new RangeError(`Channel must be an integer in 0..255: ${channel}`);
    }
    return channel.toString(16).padStart(2, '0').toUpperCase();
  };
  return `#${part(rgb[0])}${part(rgb[1])}${part(rgb[2])}`;
}

function linearise(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** Relative luminance of an sRGB colour (R-DS-10). */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHex(hex);
  return 0.2126 * linearise(r) + 0.7152 * linearise(g) + 0.0722 * linearise(b);
}

/** Contrast ratio (L1 + 0.05) / (L2 + 0.05), lighter over darker, unrounded (R-DS-10). */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/**
 * Source-over blend of `top` at `alpha` over `base`, on gamma-encoded 8-bit channels, each result
 * rounded to the nearest integer (R-DS-14 item 1).
 */
export function blendOver(top: string, alpha: number, base: string): HexColor {
  if (!(alpha >= 0 && alpha <= 1)) {
    throw new RangeError(`Alpha must be within [0, 1]: ${alpha}`);
  }
  const t = parseHex(top);
  const b = parseHex(base);
  const mix = (i: 0 | 1 | 2): number => Math.round(alpha * t[i] + (1 - alpha) * b[i]);
  return toHex([mix(0), mix(1), mix(2)]);
}
