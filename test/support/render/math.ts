// The Jest environment resolves a global like `Math` slowly (about 100 ns per call), which made
// per-pixel loops ten times slower than in Node. Capturing the functions once avoids it. They are
// the same built-ins; nothing here is seeded or impure.
export const floor = Math.floor;
export const ceil = Math.ceil;
export const round = Math.round;
export const abs = Math.abs;
export const min = Math.min;
export const max = Math.max;
export const sqrt = Math.sqrt;
export const hypot = Math.hypot;
export const imul = Math.imul;
export const cos = Math.cos;
export const sin = Math.sin;
export const acos = Math.acos;
