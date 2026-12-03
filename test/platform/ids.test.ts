import { randomUUID } from 'node:crypto';

import { createIdAdapter } from '../../src/platform/ids';
import { createFakeIds } from '../support/fake-ids';

const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('IdAdapter (T-14)', () => {
  it('gives 10 000 unique v4 UUIDs from a cryptographic source', () => {
    const ids = createIdAdapter(randomUUID);
    const seen = new Set<string>();
    for (let i = 0; i < 10_000; i++) {
      const id = ids.newId();
      expect(id).toMatch(V4);
      seen.add(id);
    }
    expect(seen.size).toBe(10_000);
  });

  it.each([
    ['a v1 UUID', 'c232ab00-9414-11ec-b3c8-9f6bdeced846'],
    ['an uppercase UUID', '3F2504E0-4F89-41D3-9A0C-0305E82C3301'],
    ['an empty string', ''],
  ])('throws on %s', (_name, value) => {
    expect(() => createIdAdapter(() => value).newId()).toThrow('BAD_UUID_V4');
  });

  it('the fake gives deterministic v4-shaped IDs', () => {
    const fake = createFakeIds();
    expect(fake.newId()).toBe('00000000-0000-4000-8000-000000000001');
    expect(fake.newId()).toMatch(V4);
  });
});
