import { getLocales } from 'expo-localization';

import { getDeviceRegion } from './locale';

jest.mock('expo-localization', () => ({ getLocales: jest.fn() }));

const mockedGetLocales = jest.mocked(getLocales);
const withRegion = (regionCode: string | null) =>
  mockedGetLocales.mockReturnValue([{ regionCode }] as unknown as ReturnType<typeof getLocales>);

describe('getDeviceRegion', () => {
  it('returns the region code of the first locale', () => {
    withRegion('GB');
    expect(getDeviceRegion()).toBe('GB');
  });

  it.each([null, ''])('returns null for %p', (region) => {
    withRegion(region);
    expect(getDeviceRegion()).toBeNull();
  });
});
