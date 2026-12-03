import * as fc from 'fast-check';

import { luma } from './luma';

const px = (r: number, g: number, b: number, a = 255) => new Uint8Array([r, g, b, a]);

describe('luma (R-EV-6)', () => {
  it('maps the primaries', () => {
    expect(luma(px(0, 0, 0), 1)[0]).toBe(0);
    expect(luma(px(255, 255, 255), 1)[0]).toBe(255);
    expect(luma(px(255, 0, 0), 1)[0]).toBe(77);
    expect(luma(px(0, 255, 0), 1)[0]).toBe(149);
    expect(luma(px(0, 0, 255), 1)[0]).toBe(29);
  });
  it('equals the formula and ignores alpha', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 255 }),
        fc.integer({ min: 0, max: 255 }),
        fc.integer({ min: 0, max: 255 }),
        fc.integer({ min: 0, max: 255 }),
        (r, g, b, a) => {
          const y = luma(px(r, g, b, a), 1)[0];
          expect(y).toBe(Math.floor((77 * r + 150 * g + 29 * b + 128) / 256));
          expect(y).toBe(luma(px(r, g, b, 0), 1)[0]);
        },
      ),
      { numRuns: 300, seed: 24 },
    );
  });
});
