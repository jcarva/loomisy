import capture from './locales/en/capture.json';
import complexity from './locales/en/complexity.json';
import construction from './locales/en/construction.json';
import evaluation from './locales/en/evaluation.json';
import gamification from './locales/en/gamification.json';
import privacy from './locales/en/privacy.json';
import product from './locales/en/product.json';

/**
 * The English texts, one JSON file per spec namespace. Keys are flat and written exactly as the
 * specs write them (for example `construction.line.side.oval.l`), so a key can be searched from
 * the spec to the file. The seven files are merged into one i18next namespace.
 */
export const en = {
  ...product,
  ...capture,
  ...construction,
  ...complexity,
  ...gamification,
  ...evaluation,
  ...privacy,
} as const;

export const enFiles = {
  product,
  capture,
  construction,
  complexity,
  gamification,
  evaluation,
  privacy,
};
