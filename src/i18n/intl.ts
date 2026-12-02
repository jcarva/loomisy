import { shouldPolyfill } from '@formatjs/intl-listformat/should-polyfill.js';

/**
 * Hermes does not document `Intl.ListFormat`. When it is missing, load the FormatJS polyfill and its
 * English data, once. A hand-written "a, b and c" fallback is not used: the word "and" would be new
 * wording, and joining fragments is what R-PR-4 forbids.
 *
 * `Intl.PluralRules` is not polyfilled: without it i18next resolves `_one` and `_other`, which is all
 * English needs (`_zero` is resolved by i18next itself).
 */
export function ensureListFormat(): void {
  if (shouldPolyfill('en') === undefined) return;
  // Loaded only when needed, so phones that have ListFormat never run the polyfill.
  /* eslint-disable @typescript-eslint/no-require-imports */
  require('@formatjs/intl-listformat/polyfill-force.js');
  require('@formatjs/intl-listformat/locale-data/en.js');
  // CLDR parents of the other English regions: en-GB, en-AU, en-DE and others have no comma before "and".
  require('@formatjs/intl-listformat/locale-data/en-001.js');
  require('@formatjs/intl-listformat/locale-data/en-150.js');
  /* eslint-enable @typescript-eslint/no-require-imports */
}
