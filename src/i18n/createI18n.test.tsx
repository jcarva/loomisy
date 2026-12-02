import { render, screen } from '@testing-library/react-native';
import { I18nextProvider, useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { createI18n } from './createI18n';

const i18n = createI18n({ formatLocale: 'en-US' });
const t = i18n.t.bind(i18n);

describe('createI18n', () => {
  it('translates a key', () => {
    expect(t('product.home.newDrawing')).toBe('New drawing');
  });

  it('returns the key for a missing key', () => {
    // @ts-expect-error an unknown key is a type error, and returns the key at run time
    expect(t('product.does.not.exist')).toBe('product.does.not.exist');
  });

  it('picks plural forms and formats the count for the locale', () => {
    expect(t('product.progress.total', { count: 1, points: 1 })).toBe('1 point in total');
    expect(t('product.progress.total', { count: 1234, points: 1234 })).toBe(
      '1,234 points in total',
    );
    expect(t('privacy.deleteAll.count', { count: 1 })).toBe(
      'This removes your drawing, with its photo, sketch and results.',
    );
    expect(t('privacy.deleteAll.count', { count: 3 })).toBe(
      'This removes your 3 drawings, with their photos, sketches and results.',
    );
  });

  it('uses the zero form where the spec gives a "none" text', () => {
    expect(t('product.home.allDrawings', { count: 0 })).toBe('All drawings');
    expect(t('product.home.allDrawings', { count: 1 })).toBe('All drawings (1 unfinished)');
    expect(t('product.home.allDrawings', { count: 3 })).toBe('All drawings (3 unfinished)');
  });

  it('keeps the spec placeholder form and formats string values unchanged', () => {
    expect(t('product.about.version', { version: '1.2.3', build: '1234' })).toBe(
      'Version 1.2.3 (1234)',
    );
    expect(t('product.step.paper', { paper: 'A4' })).toBe('Paper: A4');
  });

  it('formats a multiplier and points in the option text', () => {
    expect(t('gamification.points.option', { steps: 6, multiplier: '1.4', points: 21 })).toBe(
      '6 steps · ×1.4 · 21 points',
    );
  });

  it('works with React through the provider', async () => {
    function Probe() {
      const { t: translate } = useTranslation();
      return <Text>{translate('product.home.newDrawing')}</Text>;
    }
    await render(
      <I18nextProvider i18n={i18n}>
        <Probe />
      </I18nextProvider>,
    );
    expect(screen.getByText('New drawing')).toBeTruthy();
  });

  describe('without Intl.PluralRules', () => {
    const original = Intl.PluralRules;
    beforeAll(() => {
      Reflect.deleteProperty(Intl, 'PluralRules');
    });
    afterAll(() => {
      Object.defineProperty(Intl, 'PluralRules', {
        value: original,
        configurable: true,
        writable: true,
      });
    });

    it('still resolves _one, _other and _zero', () => {
      const bare = createI18n({ formatLocale: 'en-US' });
      expect(bare.t('product.progress.total', { count: 1, points: 1 })).toBe('1 point in total');
      expect(bare.t('product.progress.total', { count: 5, points: 5 })).toBe('5 points in total');
      expect(bare.t('product.home.allDrawings', { count: 0 })).toBe('All drawings');
    });
  });
});
