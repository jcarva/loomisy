/**
 * Locale formatting helpers. The locale is always passed in (see `formatLocale.ts`); nothing here
 * reads the device. Intl formatters are cached per locale and options.
 */

const numberFormats = new Map<string, Intl.NumberFormat>();
const listFormats = new Map<string, Intl.ListFormat>();

function numberFormat(locale: string, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const id = `${locale}|${JSON.stringify(options)}`;
  let format = numberFormats.get(id);
  if (!format) {
    format = new Intl.NumberFormat(locale, options);
    numberFormats.set(id, format);
  }
  return format;
}

/** A number for the locale, with at most `maximumFractionDigits` decimals (default 2). */
export function formatNumber(
  value: number,
  locale: string,
  { maximumFractionDigits = 2 }: { maximumFractionDigits?: number } = {},
): string {
  return numberFormat(locale, { maximumFractionDigits }).format(value);
}

/** A step multiplier from `multPct` (175 -> "1.75", 140 -> "1.4", 200 -> "2"). The × sign is in the template (R-GM-37). */
export function formatMultiplier(multPct: number, locale: string): string {
  return formatNumber(multPct / 100, locale);
}

/** A length with its unit, for `{size}` (R-EV-37). Rounding the value is the caller's job. */
export function formatLength(
  value: number,
  unit: 'centimeter',
  locale: string,
  { maximumFractionDigits = 1 }: { maximumFractionDigits?: number } = {},
): string {
  return numberFormat(locale, {
    style: 'unit',
    unit,
    unitDisplay: 'short',
    maximumFractionDigits,
  }).format(value);
}

/** A list with the locale's conjunction ("a, b, and c" in en-US, "a, b and c" in en-GB), for `{lines}` (R-PR-4). */
export function formatList(items: readonly string[], locale: string): string {
  const id = locale;
  let format = listFormats.get(id);
  if (!format) {
    format = new Intl.ListFormat(locale, { type: 'conjunction', style: 'long' });
    listFormats.set(id, format);
  }
  return format.format(items);
}

/** Forget the cached formatters (tests that change `Intl` use it). */
export function clearFormatCaches(): void {
  numberFormats.clear();
  listFormats.clear();
}
