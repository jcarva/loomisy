import { checkTexts, PLURAL_EXEMPT } from './textRules';

const text = (length: number) => 'x'.repeat(length);
const rules = (entries: Record<string, string>) => checkTexts(entries).map((v) => v.rule);

describe('checkTexts: limits', () => {
  it.each([
    ['product.home.newDrawing', 120],
    ['capture.page.glare', 120],
    ['capture.howItWorks', 180],
    ['construction.stage.ball.instruction', 140],
    ['construction.stage.ball.title', 24],
    ['construction.line.ball.outline', 45],
    ['construction.reject.NO_FACE', 120],
    ['complexity.reason.turn', 100],
    ['gamification.level.up', 100],
    ['evaluation.score.passed', 120],
    ['privacy.screen.title', 120],
  ])('%s: %i characters pass, one more fails', (key, limit) => {
    const filler = (n: number) =>
      key.startsWith('capture.howItWorks') ? `machine-learning fixed rules ${text(n)}` : text(n);
    const ok = filler(limit).slice(0, limit);
    const over = filler(limit + 1).slice(0, limit + 1);
    expect(checkTexts({ [key]: ok })).toEqual([]);
    expect(rules({ [key]: over })).toEqual(['limit']);
  });

  it('counts code points, not UTF-16 units', () => {
    expect(checkTexts({ 'product.home.newDrawing': '·'.repeat(120) })).toEqual([]);
    expect(checkTexts({ 'product.home.newDrawing': '😀'.repeat(120) })).toEqual([]);
  });

  it('holds capture.howItWorks alone to 180, every other capture text to 120', () => {
    expect(rules({ 'capture.page.glare': text(121) })).toEqual(['limit']);
    expect(rules({ 'capture.howItWorks': `machine-learning fixed rules ${text(160)}` })).toEqual([
      'limit',
    ]);
  });
});

describe('checkTexts: plural forms', () => {
  it('flags a count with no plural forms', () => {
    expect(rules({ 'gamification.streak.current': '{days}-day streak' })).toEqual([
      'plural-missing',
    ]);
    expect(rules({ 'privacy.deleteAll.count': 'You have {count} drawings' })).toEqual([
      'plural-missing',
    ]);
    expect(rules({ 'product.progress.total': '{points} points in total' })).toEqual([
      'plural-missing',
    ]);
  });

  it('accepts a count with _one and _other', () => {
    expect(
      checkTexts({
        'gamification.streak.current_one': '1-day streak',
        'gamification.streak.current_other': '{days}-day streak',
      }),
    ).toEqual([]);
  });

  it('flags incomplete forms', () => {
    expect(rules({ 'product.x.y_one': 'one' })).toContain('plural-incomplete');
    expect(rules({ 'product.x.y_zero': 'none' })).toContain('plural-incomplete');
    expect(rules({ 'product.x.y_other': 'many' })).toContain('plural-incomplete');
  });

  it('does not treat step, page or score placeholders as counts', () => {
    expect(
      checkTexts({
        'product.drawing.stepOf': 'Step {step} of {steps}',
        'product.a11y.onboardingPage': 'Page {page} of {pages}',
        'evaluation.score.label': 'Line match: about {score} %',
      }),
    ).toEqual([]);
  });

  it('exempts gamification.points.option, because its count is never 1', () => {
    expect(PLURAL_EXEMPT['gamification.points.option']).toMatch(/count of 1 never occurs/);
    expect(
      checkTexts({
        'gamification.points.option': '{steps} steps · ×{multiplier} · {points} points',
      }),
    ).toEqual([]);
  });
});

describe('checkTexts: banned words', () => {
  it.each([
    ['R-PR-67 honest', 'product.home.newDrawing', 'A smart start'],
    ['R-PR-67 dark', 'product.home.newDrawing', 'You lost your place'],
    ['R-CP-60', 'capture.page.glare', 'An accurate scan'],
    ['AC-GM-25 AI', 'gamification.level.up', 'AI says you reached level 2.'],
    ['AC-GM-25 dark', 'gamification.streak.doneToday', 'Hurry, keep it going.'],
    ['AC-EV-43', 'evaluation.score.passed', 'A perfect pass.'],
    ['R-PV-37 honest', 'privacy.screen.title', 'Photos are deleted permanently'],
    ['AC-PV-11 claims', 'privacy.screen.title', 'Your data is anonymous'],
    ['AC-PV-11 claims, no data collected', 'privacy.screen.title', 'No data is collected'],
    ['R-PV-37 dark', 'privacy.screen.title', 'You lost nothing'],
    ['C08 on a line name', 'construction.line.ball.outline', 'smart ball'],
    ['C08 on a stage title', 'construction.stage.ball.title', 'Smart ball'],
    ['AC-17', 'construction.stage.ball.instruction', 'Draw a circle with intelligent help.'],
    ['AC-CX-14', 'complexity.reason.turn', 'The smart rating says turned.'],
    ['construction.reject', 'construction.reject.NO_FACE', 'An accurate check found no face.'],
  ])('%s fails', (_name, key, value) => {
    expect(rules({ [key]: value })).toEqual(['banned']);
  });

  it.each([
    'We paint here',
    'maintain the line',
    'You said so',
    'a lasting habit',
    'the closest line',
    'Your last photo',
  ])('allows "%s" (word boundaries)', (value) => {
    expect(checkTexts({ 'product.home.newDrawing': value })).toEqual([]);
  });
});

describe('checkTexts: content and format', () => {
  it('requires capture.howItWorks to name the models and the rules', () => {
    expect(rules({ 'capture.howItWorks': 'Two machine-learning models help.' })).toEqual([
      'content',
    ]);
    expect(rules({ 'capture.howItWorks': 'The fixed rules decide.' })).toEqual(['content']);
    expect(
      checkTexts({
        'capture.howItWorks': 'Machine-learning finds points; fixed rules do the rest.',
      }),
    ).toEqual([]);
  });

  it('requires a line name to start lower-case and have no full stop', () => {
    expect(rules({ 'construction.line.ball.outline': 'Ball.' })).toEqual(['line-format']);
    expect(rules({ 'construction.line.ball.outline': 'Ball' })).toEqual(['line-format']);
    expect(checkTexts({ 'construction.line.ball.outline': 'ball' })).toEqual([]);
  });

  it('requires a stage title to have no full stop', () => {
    expect(rules({ 'construction.stage.ball.title': 'The ball.' })).toEqual(['title-format']);
  });

  it('flags a key that no rule covers', () => {
    expect(rules({ 'unknown.key': 'x' })).toEqual(['no-rule']);
  });
});
