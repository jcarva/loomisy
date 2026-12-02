import { en } from './resources';

/** Plural suffixes i18next resolves; they are not part of a key as code writes it. */
const PLURAL_SUFFIX = /_(zero|one|other)$/;

/** Every base key (plural suffixes removed). Items that return keys as strings can test against it. */
export const translationKeys: ReadonlySet<string> = new Set(
  Object.keys(en).map((key) => key.replace(PLURAL_SUFFIX, '')),
);

export function isTranslationKey(key: string): boolean {
  return translationKeys.has(key);
}
