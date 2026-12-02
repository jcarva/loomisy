import { createInstance, type i18n } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { getDeviceRegion } from '../platform/locale';

import { createFormatter } from './formatter';
import { formatLocaleFor } from './formatLocale';
import { ensureListFormat } from './intl';
import { capitaliseLineStart } from './postProcessors';
import { en } from './resources';

/**
 * Call convention:
 * - plural selection always uses the `count` option. A template whose placeholder has another name
 *   gets that value too, for example `t('product.progress.total', { count: n, points: n })`;
 * - identifiers that are not quantities (`{version}`, `{build}`) are passed as strings, so they are
 *   not grouped like "1,234";
 * - `{lines}` takes an array of already translated names.
 */
export function createI18n({ formatLocale }: { formatLocale: string }): i18n {
  ensureListFormat();
  const instance = createInstance();
  instance
    .use(createFormatter(formatLocale))
    .use(capitaliseLineStart)
    .use(initReactI18next)
    .init({
      lng: 'en',
      fallbackLng: 'en',
      supportedLngs: ['en'],
      resources: { en: { translation: en } },
      keySeparator: false,
      nsSeparator: false,
      initAsync: false,
      returnNull: false,
      postProcess: ['capitaliseLineStart'],
      interpolation: { prefix: '{', suffix: '}', escapeValue: false, alwaysFormat: true },
      react: { useSuspense: false },
    });
  return instance;
}

/** The app's i18n instance, for the device region. The first UI item calls it from the root layout. */
export function initAppI18n(): i18n {
  return createI18n({ formatLocale: formatLocaleFor(getDeviceRegion()) });
}
