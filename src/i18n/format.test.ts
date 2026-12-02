import {
  clearFormatCaches,
  formatLength,
  formatList,
  formatMultiplier,
  formatNumber,
} from './format';
import { ensureListFormat } from './intl';

describe('formatMultiplier', () => {
  it.each([
    [175, '1.75'],
    [140, '1.4'],
    [200, '2'],
    [100, '1'],
  ])('formats %i as %s in en-US', (multPct, expected) => {
    expect(formatMultiplier(multPct, 'en-US')).toBe(expected);
  });

  it('follows the region, without hard-coding the CLDR data', () => {
    expect(formatMultiplier(140, 'en-DE')).toBe(new Intl.NumberFormat('en-DE').format(1.4));
  });
});

describe('formatNumber', () => {
  it('groups thousands for the locale', () => {
    expect(formatNumber(1234, 'en-US')).toBe('1,234');
  });
});

describe('formatLength', () => {
  it('formats a size with its unit', () => {
    expect(formatLength(3.5, 'centimeter', 'en-US')).toBe('3.5 cm');
  });
});

describe('formatList', () => {
  const names = ['brow line', 'hairline', 'chin line'];

  it('uses the locale conjunction', () => {
    expect(formatList(names.slice(0, 2), 'en-US')).toBe('brow line and hairline');
    expect(formatList(names, 'en-US')).toBe('brow line, hairline, and chin line');
    expect(formatList(names, 'en-GB')).toBe('brow line, hairline and chin line');
  });

  describe('through the polyfill', () => {
    const original = Intl.ListFormat;
    const locales = ['en-US', 'en-GB', 'en-DE'];
    // Captured from the engine before ListFormat is removed, so no CLDR output is hard-coded.
    const native = Object.fromEntries(locales.map((locale) => [locale, formatList(names, locale)]));
    beforeAll(() => {
      Reflect.deleteProperty(Intl, 'ListFormat');
      clearFormatCaches();
    });
    afterAll(() => {
      Object.defineProperty(Intl, 'ListFormat', {
        value: original,
        configurable: true,
        writable: true,
      });
      clearFormatCaches();
    });

    it('installs ListFormat and gives the same lists', () => {
      expect(Intl.ListFormat).toBeUndefined();
      ensureListFormat();
      expect(typeof Intl.ListFormat).toBe('function');
      for (const locale of locales) expect(formatList(names, locale)).toBe(native[locale]);
      expect(formatList(names.slice(0, 2), 'en-US')).toBe('brow line and hairline');
    });
  });
});
