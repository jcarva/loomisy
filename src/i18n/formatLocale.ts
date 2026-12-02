/**
 * The locale used for numbers and lists: the text language plus the device region, for example
 * `en-US`, `en-GB` or `en-DE`, when Intl supports it; otherwise `en`. The conjunction in a list is
 * then in the language of the sentence, while decimal and grouping marks follow the region.
 */
export function formatLocaleFor(regionCode: string | null | undefined): string {
  if (typeof regionCode !== 'string' || !/^[A-Za-z]{2}$/.test(regionCode)) return 'en';
  const candidate = `en-${regionCode.toUpperCase()}`;
  try {
    return Intl.NumberFormat.supportedLocalesOf([candidate]).length > 0 ? candidate : 'en';
  } catch {
    return 'en';
  }
}
