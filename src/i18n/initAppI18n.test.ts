import { getDeviceRegion } from '../platform/locale';

import { initAppI18n } from './createI18n';

jest.mock('../platform/locale', () => ({ getDeviceRegion: jest.fn() }));

const mockedRegion = jest.mocked(getDeviceRegion);
const canvas = () =>
  initAppI18n().t('product.a11y.canvas', { step: 2, steps: 6, lines: ['a', 'b', 'c'] });

describe('initAppI18n', () => {
  it('formats lists for the device region', () => {
    mockedRegion.mockReturnValue('GB');
    expect(canvas()).toBe('Step 2 of 6. New lines: a, b and c');
    mockedRegion.mockReturnValue('US');
    expect(canvas()).toBe('Step 2 of 6. New lines: a, b, and c');
  });

  it('normalises a lower-case region and falls back to en without one', () => {
    mockedRegion.mockReturnValue('gb');
    expect(canvas()).toBe('Step 2 of 6. New lines: a, b and c');
    mockedRegion.mockReturnValue(null);
    expect(canvas()).toBe('Step 2 of 6. New lines: a, b, and c');
  });
});
