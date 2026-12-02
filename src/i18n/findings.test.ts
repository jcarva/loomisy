import { createI18n } from './createI18n';

const i18n = createI18n({ formatLocale: 'en-US' });
const t = i18n.t.bind(i18n);

describe('{lines} and {line}', () => {
  it('joins translated line names as a locale list', () => {
    const lines = [t('construction.line.browLine.ball'), t('construction.line.hairline.ball')];
    expect(t('evaluation.note.drewAhead', { lines })).toBe(
      'You drew lines from a later step (brow line and hairline). They count as extra marks now and are checked at their own step.',
    );
  });

  it('uses the region for three names', () => {
    const names = ['a', 'b', 'c'];
    expect(
      createI18n({ formatLocale: 'en-US' }).t('product.a11y.canvas', {
        step: 2,
        steps: 6,
        lines: names,
      }),
    ).toBe('Step 2 of 6. New lines: a, b, and c');
    expect(
      createI18n({ formatLocale: 'en-GB' }).t('product.a11y.canvas', {
        step: 2,
        steps: 6,
        lines: names,
      }),
    ).toBe('Step 2 of 6. New lines: a, b and c');
  });

  it('capitalises the first letter when a template starts with {line} (R-ST-6)', () => {
    const line = t('construction.line.side.oval.l');
    expect(t('evaluation.find.higher', { line })).toBe('Side oval on the right looks too high');
    expect(t('evaluation.find.missing', { line })).toBe('Side oval on the right: not found');
  });

  it('leaves a template that does not start with {line} unchanged', () => {
    expect(t('product.step.paper', { paper: 'a4 sheet' })).toBe('Paper: a4 sheet');
    expect(t('evaluation.note.drewAhead', { lines: ['x'] }).startsWith('You')).toBe(true);
  });
});
