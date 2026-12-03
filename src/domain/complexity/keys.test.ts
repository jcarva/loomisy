import * as fc from 'fast-check';
import { arbModel } from '../../../test/support/complexity/model';
import { isTranslationKey } from '../../i18n/keys';
import { FACTOR_IDS } from './types';
import { rateComplexity } from './rate';
import type { ComplexityRating } from './types';

function keysOf(r: ComplexityRating): string[] {
  return [r.tierKey, ...r.reasons, ...r.factors.map((f) => f.labelKey)];
}

describe('AC-CX-14: every emitted key is a translation key', () => {
  it('holds for the tier and reason keys', () => {
    const keys = [
      ...['easy', 'medium', 'hard'].map((t) => `complexity.tier.${t}`),
      ...[...FACTOR_IDS, 'none'].map((id) => `complexity.reason.${id}`),
    ];
    expect(keys).toHaveLength(8);
    for (const k of keys) expect(isTranslationKey(k)).toBe(true);
  });
  it('holds for generated ratings', () => {
    fc.assert(
      fc.property(arbModel(), (m) => {
        for (const k of keysOf(rateComplexity(m))) expect(isTranslationKey(k)).toBe(true);
      }),
      { seed: 14, numRuns: 300 },
    );
  });
});
