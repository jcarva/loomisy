// Seeded generator for test code: xoshiro128** (Blackman and Vigna, 2018, public domain), 32-bit
// state words, only Math.imul and >>> 0, so results are exact on every JavaScript engine.
// Seeding: state[i] = fmix32(seed + i * 0x9E3779B9) (MurmurHash3 finaliser). Independent streams:
// fork(label) seeds a new generator from fmix32(seed ^ fnv1a32(label)).
import { floor, imul } from './math';

export type Rng = {
  readonly seed: number;
  uint32(): number;
  /** In [0, 1). */
  float(): number;
  range(a: number, b: number): number;
  /** Uniform integer in [0, n), by rejection sampling (no modulo bias). */
  int(n: number): number;
  /** Irwin-Hall: 12 uniform bytes from 3 draws; mean 0, sigma 0.99999. No log or cos. */
  normal(): number;
  fork(label: string): Rng;
};

export function fmix32(value: number): number {
  let h = value >>> 0;
  h ^= h >>> 16;
  h = imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

export function fnv1a32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = imul(h, 0x01000193);
  }
  return h >>> 0;
}

function rotl(x: number, k: number): number {
  return ((x << k) | (x >>> (32 - k))) >>> 0;
}

/** Builds a generator from raw state words (for reference vectors). Not all zero. */
export function createRngFromState(
  state: readonly [number, number, number, number],
  seed = 0,
): Rng {
  const s = Uint32Array.from(state);
  if (s.every((w) => w === 0)) s[0] = 1;

  const uint32 = (): number => {
    const result = imul(rotl(imul(s[1], 5), 7), 9) >>> 0;
    const t = s[1] << 9;
    s[2] ^= s[0];
    s[3] ^= s[1];
    s[1] ^= s[2];
    s[0] ^= s[3];
    s[2] ^= t;
    s[3] = rotl(s[3], 11);
    return result;
  };
  const float = (): number => uint32() / 4294967296;
  const int = (n: number): number => {
    if (!Number.isInteger(n) || n < 1 || n > 4294967296) {
      throw new RangeError('rng.int: n must be an integer in [1, 2^32]');
    }
    const limit = floor(4294967296 / n) * n;
    let x = uint32();
    while (x >= limit) x = uint32();
    return x % n;
  };
  const normal = (): number => {
    let sum = 0;
    for (let i = 0; i < 3; i++) {
      const x = uint32();
      sum += (x & 255) + ((x >>> 8) & 255) + ((x >>> 16) & 255) + (x >>> 24);
    }
    return (sum - 1530) / 256;
  };
  return {
    seed,
    uint32,
    float,
    range: (a, b) => a + (b - a) * float(),
    int,
    normal,
    fork: (label) => createRng(fmix32((seed ^ fnv1a32(label)) >>> 0)),
  };
}

export function createRng(seed: number): Rng {
  const base = seed >>> 0;
  const state = [0, 1, 2, 3].map((i) => fmix32((base + i * 0x9e3779b9) >>> 0)) as [
    number,
    number,
    number,
    number,
  ];
  return createRngFromState(state, base);
}
