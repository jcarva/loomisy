// The ID port (R-CP-30): cryptographic UUID v4, lowercase. No imports, so Node tests load it.

export interface IdAdapter {
  newId(): string;
}

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** Wraps a UUID source and throws on any value that is not a lowercase v4 UUID. */
export function createIdAdapter(source: () => string): IdAdapter {
  return {
    newId() {
      const id = source();
      if (!UUID_V4.test(id)) throw new Error('BAD_UUID_V4');
      return id;
    },
  };
}
