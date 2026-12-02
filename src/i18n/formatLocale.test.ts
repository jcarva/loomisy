import { formatLocaleFor } from './formatLocale';

describe('formatLocaleFor', () => {
  it('adds the region to the text language', () => {
    expect(formatLocaleFor('US')).toBe('en-US');
    expect(formatLocaleFor('gb')).toBe('en-GB');
    expect(formatLocaleFor('DE')).toBe('en-DE');
  });

  it.each([null, undefined, '', 'X', 'USA', '12', 'en-US'])('falls back to en for %p', (region) => {
    expect(formatLocaleFor(region)).toBe('en');
  });
});
