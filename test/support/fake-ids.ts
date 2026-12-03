import type { IdAdapter } from '../../src/platform/ids';

/** Deterministic, v4-shaped IDs: the counter sits in the last group. */
export function createFakeIds(start = 1): IdAdapter {
  let n = start;
  return {
    newId() {
      const tail = (n++).toString(16).padStart(12, '0');
      return `00000000-0000-4000-8000-${tail}`;
    },
  };
}
