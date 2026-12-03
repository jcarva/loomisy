import * as fc from 'fast-check';

import { blendOver, contrastRatio, relativeLuminance, toHex } from './color';
import {
  COLOR_ROLES,
  CONTRAST_PAIRS,
  DECORATIVE_ROLES,
  DERIVED_INPUT_ROLES,
  MIN_CONTRAST,
  PAGE_GREY_WORST,
  dimmedPhotoRange,
  resolveColor,
  themes,
} from './tokens';
import type { ColorRef, ColorRole, ContrastPair, ThemeName } from './tokens';

const NAMES: ThemeName[] = ['light', 'dark'];

// design-system §5.4, required rows: [fg, bg, minimum, light value, dark value].
const SPEC_ROWS: readonly (readonly [ColorRef, ColorRef, number, number, number])[] = [
  ['text', 'bg', 4.5, 15.81, 15.69],
  ['text', 'surface', 4.5, 16.62, 14.18],
  ['text', 'surfaceSunken', 4.5, 14.17, 16.51],
  ['textMuted', 'bg', 4.5, 6.75, 8.8],
  ['textMuted', 'surface', 4.5, 7.1, 7.96],
  ['textMuted', 'surfaceSunken', 4.5, 6.05, 9.26],
  ['textMuted', 'passContainer', 4.5, 6.1, 6.76],
  ['textMuted', 'notYetContainer', 4.5, 5.99, 6.88],
  ['textMuted', 'warningContainer', 4.5, 6.29, 6.82],
  ['textMuted', 'errorContainer', 4.5, 5.85, 7.27],
  ['onPrimary', 'primary', 4.5, 6.49, 7.66],
  ['onPrimary', 'pressed.primary', 4.5, 7.32, 8.32],
  ['primaryText', 'bg', 4.5, 7.53, 9.24],
  ['primaryText', 'surface', 4.5, 7.92, 8.36],
  ['primaryText', 'surfaceSunken', 4.5, 6.75, 9.72],
  ['pass', 'bg', 4.5, 6.01, 10.59],
  ['pass', 'surface', 4.5, 6.32, 9.57],
  ['onPassContainer', 'passContainer', 4.5, 8.33, 10.49],
  ['notYet', 'bg', 4.5, 7.34, 10.73],
  ['notYet', 'surface', 4.5, 7.72, 9.7],
  ['onNotYetContainer', 'notYetContainer', 4.5, 8.88, 10.42],
  ['warning', 'bg', 4.5, 6.78, 11.12],
  ['warning', 'surface', 4.5, 7.13, 10.05],
  ['onWarningContainer', 'warningContainer', 4.5, 8.93, 10.68],
  ['error', 'bg', 4.5, 6.22, 10.76],
  ['error', 'surface', 4.5, 6.54, 9.73],
  ['onErrorContainer', 'errorContainer', 4.5, 7.51, 11.03],
  ['reward', 'bg', 4.5, 6.08, 10.55],
  ['reward', 'surface', 4.5, 6.39, 9.54],
  ['reward', 'surfaceSunken', 4.5, 5.45, 11.1],
  ['text', 'pressed.surface', 4.5, 13.1, 10.16],
  ['textMuted', 'pressed.surface', 4.5, 5.6, 5.7],
  ['text', 'pressed.bg', 4.5, 12.42, 11.57],
  ['error', 'pressed.surface', 4.5, 5.15, 6.97],
  ['textDisabled', 'surfaceSunken', 3, 3.61, 4.28],
  ['textDisabled', 'surface', 3, 4.24, 3.68],
  ['textDisabled', 'bg', 3, 4.03, 4.07],
  ['primary', 'bg', 3, 6.17, 8.04],
  ['primary', 'surface', 3, 6.49, 7.27],
  ['primary', 'surfaceSunken', 3, 5.53, 8.46],
  ['borderControl', 'bg', 3, 3.74, 4.97],
  ['borderControl', 'surface', 3, 3.93, 4.49],
  ['text', 'bg', 3, 15.81, 15.69],
  ['text', 'photo.dimmedWorst', 3, 6.83, 4.9],
  ['text', 'photo.dimmedBest', 3, 16.62, 17.93],
  ['sketch.new', 'sketch.paper', 3, 6.49, 9.0],
  ['sketch.earlier', 'sketch.paper', 3, 9.3, 11.01],
  ['sketch.earlier', 'photo.dimmedWorst', 3, 3.82, 3.53],
  ['sketch.earlier', 'photo.dimmedBest', 3, 9.3, 12.93],
  ['sketch.new', 'surface', 3, 6.49, 8.36],
  ['sketch.earlier', 'surface', 3, 9.3, 10.23],
  ['overlay.new', 'page.grey', 3, 3.88, 3.88],
  ['overlay.new', 'overlay.halo', 3, 6.49, 6.49],
  ['overlay.earlier', 'page.grey', 3, 3.16, 3.16],
  ['overlay.earlier', 'overlay.halo', 3, 5.29, 5.29],
];

const ratio = (name: ThemeName, fg: ColorRef, bg: ColorRef): number =>
  contrastRatio(resolveColor(themes[name], fg), resolveColor(themes[name], bg));

/** Roles with no pair, no derived use and no decorative listing. */
function uncovered(roles: readonly string[], pairs: readonly ContrastPair[]): string[] {
  const paired = new Set<string>();
  for (const p of pairs) {
    paired.add(p.fg);
    paired.add(p.bg);
  }
  return roles.filter(
    (r) =>
      !paired.has(r) &&
      !(DERIVED_INPUT_ROLES as readonly string[]).includes(r) &&
      !(DECORATIVE_ROLES as readonly string[]).includes(r),
  );
}

describe('every pair meets its minimum (AC-DS-1, AC-PR-46)', () => {
  const cases = CONTRAST_PAIRS.flatMap((p) => NAMES.map((name) => [p, name] as const));
  it.each(cases)('%j in %s theme', (p, name) => {
    expect(ratio(name, p.fg, p.bg)).toBeGreaterThanOrEqual(MIN_CONTRAST[p.kind]);
  });
});

describe('the pair list matches design-system §5.4', () => {
  it('has the 55 required rows, in order', () => {
    expect(SPEC_ROWS).toHaveLength(55);
    expect(CONTRAST_PAIRS.map((p) => [p.fg, p.bg])).toEqual(SPEC_ROWS.map((r) => [r[0], r[1]]));
  });

  it('uses the minimum of each row', () => {
    expect(CONTRAST_PAIRS.map((p) => MIN_CONTRAST[p.kind])).toEqual(SPEC_ROWS.map((r) => r[2]));
  });

  it('classifies text rows as 4.5 (large text never relaxed), disabled and non-text as 3', () => {
    expect(MIN_CONTRAST).toEqual({ text: 4.5, disabled: 3, nonText: 3 });
    for (const p of CONTRAST_PAIRS) {
      if (p.fg === 'textDisabled') expect(p.kind).toBe('disabled');
    }
    expect(CONTRAST_PAIRS.filter((p) => p.kind === 'disabled')).toHaveLength(3);
  });

  const printed = SPEC_ROWS.flatMap((r) => [
    [r[0], r[1], 'light', r[3]] as const,
    [r[0], r[1], 'dark', r[4]] as const,
  ]);
  it.each(printed)('%s / %s in %s theme is the printed %s', (fg, bg, name, value) => {
    expect(Math.abs(ratio(name, fg, bg) - value)).toBeLessThanOrEqual(0.01);
  });

  it('includes the pressed and disabled pairs of R-DS-8', () => {
    const has = (fg: ColorRef, bg: ColorRef) =>
      CONTRAST_PAIRS.some((p) => p.fg === fg && p.bg === bg);
    expect(has('onPrimary', 'pressed.primary')).toBe(true);
    expect(has('text', 'pressed.surface')).toBe(true);
    expect(has('textMuted', 'pressed.surface')).toBe(true);
    expect(has('text', 'pressed.bg')).toBe(true);
    expect(has('error', 'pressed.surface')).toBe(true);
    expect(has('textDisabled', 'surfaceSunken')).toBe(true);
    expect(has('textDisabled', 'surface')).toBe(true);
  });
});

describe('role coverage (R-DS-12)', () => {
  it('leaves no role without a pair, a derived use or a decorative listing', () => {
    expect(uncovered(COLOR_ROLES, CONTRAST_PAIRS)).toEqual([]);
  });

  it('never lists a paired role as decorative', () => {
    const paired = new Set<string>(CONTRAST_PAIRS.flatMap((p) => [p.fg, p.bg]));
    for (const role of DECORATIVE_ROLES) expect(paired.has(role)).toBe(false);
  });

  it('reports a role added without pairs (mutation check)', () => {
    expect(uncovered([...COLOR_ROLES, 'syntheticRole'], CONTRAST_PAIRS)).toEqual(['syntheticRole']);
  });
});

describe('sketch on the dimmed photo (AC-DS-2, R-DS-14)', () => {
  it('gives the blended range of the spec', () => {
    expect(dimmedPhotoRange(themes.light)).toEqual({ overBlack: '#A6A6A6', overWhite: '#FFFFFF' });
    expect(dimmedPhotoRange(themes.dark)).toEqual({ overBlack: '#000000', overWhite: '#666666' });
  });

  it.each(NAMES)(
    'keeps sketch.earlier at 3:1 against both ends and outside the range, %s theme',
    (name) => {
      const theme = themes[name];
      const { overBlack, overWhite } = dimmedPhotoRange(theme);
      const earlier = theme.colors['sketch.earlier'];
      expect(contrastRatio(earlier, overBlack)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(earlier, overWhite)).toBeGreaterThanOrEqual(3);
      const lum = relativeLuminance(earlier);
      const low = relativeLuminance(overBlack);
      const high = relativeLuminance(overWhite);
      if (name === 'light') expect(lum).toBeLessThan(Math.min(low, high));
      else expect(lum).toBeGreaterThan(Math.max(low, high));
    },
  );

  it.each(NAMES)(
    'keeps sketch.new and sketch.earlier at 3:1 on paper and surface, %s theme',
    (name) => {
      const c = themes[name].colors;
      for (const line of [c['sketch.new'], c['sketch.earlier']]) {
        expect(contrastRatio(line, c['surface'])).toBeGreaterThanOrEqual(3);
      }
      expect(contrastRatio(c['sketch.new'], c['sketch.paper'])).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(c['sketch.earlier'], c['sketch.paper'])).toBeGreaterThanOrEqual(3);
    },
  );

  it.each(NAMES)('holds 3:1 against any dimmed photo pixel (property), %s theme', (name) => {
    const theme = themes[name];
    const earlier = theme.colors['sketch.earlier'];
    const photo = fc
      .integer({ min: 0, max: 0xffffff })
      .map((n) => toHex([n >> 16, (n >> 8) & 255, n & 255]));
    fc.assert(
      fc.property(photo, (pixel) => {
        const dimmed = blendOver(theme.colors['sketch.scrim'], theme.sketchScrimOpacity, pixel);
        return contrastRatio(earlier, dimmed) >= 3;
      }),
    );
  });
});

describe('overlay on the scanned page (AC-DS-4, R-DS-16)', () => {
  it('meets 3:1 against the worst-case page grey and against white', () => {
    expect(PAGE_GREY_WORST).toBe('#C8C8C8');
    for (const role of ['overlay.new', 'overlay.earlier'] as const) {
      const color = themes.light.colors[role];
      expect(contrastRatio(color, PAGE_GREY_WORST)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(color, '#FFFFFF')).toBeGreaterThanOrEqual(3);
    }
  });

  it('has a white halo and the same values in the dark theme', () => {
    expect(themes.light.colors['overlay.halo']).toBe('#FFFFFF');
    for (const role of [
      'overlay.new',
      'overlay.earlier',
      'overlay.halo',
    ] as const satisfies readonly ColorRole[]) {
      expect(themes.dark.colors[role]).toBe(themes.light.colors[role]);
    }
  });
});
