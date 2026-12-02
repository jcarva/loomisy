import type { FormatterModule } from 'i18next';

import { formatList, formatNumber } from './format';

/**
 * The i18next formatter plugin (replaces the built-in one; used with `alwaysFormat`):
 * - a number is formatted for the locale ({count}, {points}, {score}, ...); `count` stays numeric
 *   for plural selection because i18next picks the plural form before it interpolates;
 * - an array of strings is joined as a locale list ({lines}, R-PR-4); the caller passes the
 *   already translated names;
 * - anything else is returned unchanged.
 */
export function createFormatter(formatLocale: string): FormatterModule {
  return {
    type: 'formatter',
    init() {},
    add() {},
    addCached() {},
    format(value: unknown) {
      if (typeof value === 'number') return formatNumber(value, formatLocale);
      if (Array.isArray(value) && value.every((item) => typeof item === 'string')) {
        return formatList(value, formatLocale);
      }
      return value as string;
    },
  };
}
