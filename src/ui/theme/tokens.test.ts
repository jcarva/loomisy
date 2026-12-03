import {
  COLOR_ROLES,
  MAX_TRANSITION_MS,
  duration,
  elevation,
  layout,
  radius,
  size,
  space,
  themes,
  typeScale,
  LOOP_CYCLE_MS,
} from './tokens';
import type { ColorRole, ThemeName } from './tokens';

// design-system §5.2, written out independently of tokens.ts.
const SPEC: readonly (readonly [ColorRole, string, string])[] = [
  ['bg', '#FBF8FF', '#17121F'],
  ['surface', '#FFFFFF', '#221B2E'],
  ['surfaceSunken', '#F1EAFB', '#100C16'],
  ['text', '#221A33', '#F0EBF7'],
  ['textMuted', '#5C5470', '#B9AFCB'],
  ['textDisabled', '#7F7792', '#7B7290'],
  ['border', '#E4DCF2', '#352B45'],
  ['borderControl', '#857C99', '#8A80A0'],
  ['primary', '#6A3FD0', '#B69CFF'],
  ['onPrimary', '#FFFFFF', '#1E1238'],
  ['primaryText', '#5B33BD', '#C2ABFF'],
  ['pass', '#2F6B4A', '#8FD3AE'],
  ['passContainer', '#E0F2E8', '#183025'],
  ['onPassContainer', '#1E4D34', '#BDE8D0'],
  ['notYet', '#3F5378', '#B8C6E6'],
  ['notYetContainer', '#E6ECF7', '#222A3B'],
  ['onNotYetContainer', '#2F3F5E', '#D2DCF0'],
  ['warning', '#7A4F00', '#F2C26B'],
  ['warningContainer', '#FFF0CC', '#35290C'],
  ['onWarningContainer', '#5C3B00', '#F8DCA0'],
  ['error', '#B3261E', '#F2B8B5'],
  ['errorContainer', '#FBE4E2', '#3C1D1B'],
  ['onErrorContainer', '#8C1D18', '#F9D3D1'],
  ['reward', '#00687F', '#67D3E8'],
  ['sketch.paper', '#FFFFFF', '#1A1522'],
  ['sketch.new', '#6A3FD0', '#C2ABFF'],
  ['sketch.earlier', '#4A4458', '#CFC8DA'],
  ['sketch.scrim', '#FFFFFF', '#000000'],
  ['overlay.new', '#6A3FD0', '#6A3FD0'],
  ['overlay.earlier', '#7656CC', '#7656CC'],
  ['overlay.halo', '#FFFFFF', '#FFFFFF'],
];

const NAMES: ThemeName[] = ['light', 'dark'];

describe('colour roles', () => {
  it('lists each role once', () => {
    expect(new Set(COLOR_ROLES).size).toBe(COLOR_ROLES.length);
    expect(COLOR_ROLES).toHaveLength(31);
  });

  it.each(NAMES)('%s theme defines exactly the roles, as #RRGGBB', (name) => {
    const colors = themes[name].colors;
    expect(Object.keys(colors).sort()).toEqual([...COLOR_ROLES].sort());
    for (const value of Object.values(colors)) {
      expect(value).toMatch(/^#[0-9A-F]{6}$/);
    }
  });

  it('covers every spec role', () => {
    expect(SPEC.map((row) => row[0]).sort()).toEqual([...COLOR_ROLES].sort());
  });

  it.each(SPEC)('%s equals the spec in both themes', (role, light, dark) => {
    expect(themes.light.colors[role]).toBe(light);
    expect(themes.dark.colors[role]).toBe(dark);
  });

  it('has the scrim opacities of R-DS-14', () => {
    expect(themes.light.sketchScrimOpacity).toBe(0.65);
    expect(themes.dark.sketchScrimOpacity).toBe(0.6);
  });

  it('derives the pressed tones of §5.2', () => {
    expect(themes.light.pressed).toEqual({ primary: '#613BBD', surface: '#E4E4E7', bg: '#E1DDE7' });
    expect(themes.dark.pressed).toEqual({ primary: '#BDA5FE', surface: '#3B3446', bg: '#312C39' });
  });

  it('keeps the overlay identical in both themes, with a white halo', () => {
    for (const role of ['overlay.new', 'overlay.earlier', 'overlay.halo'] as const) {
      expect(themes.dark.colors[role]).toBe(themes.light.colors[role]);
    }
    expect(themes.light.colors['overlay.halo']).toBe('#FFFFFF');
  });

  it('is frozen', () => {
    expect(Object.isFrozen(themes)).toBe(true);
    for (const theme of [themes.light, themes.dark]) {
      expect(Object.isFrozen(theme)).toBe(true);
      expect(Object.isFrozen(theme.colors)).toBe(true);
      expect(Object.isFrozen(theme.pressed)).toBe(true);
    }
  });
});

describe('scales', () => {
  it('type scale (R-DS-18)', () => {
    expect(typeScale).toEqual({
      display: { fontSize: 34, lineHeight: 40, fontWeight: '700' },
      headline: { fontSize: 26, lineHeight: 32, fontWeight: '600' },
      title: { fontSize: 20, lineHeight: 28, fontWeight: '600' },
      bodyLarge: { fontSize: 18, lineHeight: 26, fontWeight: '400' },
      body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
      label: { fontSize: 16, lineHeight: 20, fontWeight: '600' },
      caption: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
    });
    for (const style of Object.values(typeScale)) {
      expect(style.fontSize).toBeGreaterThanOrEqual(14);
    }
  });

  it('spacing (R-DS-21) is on the 4 dp grid', () => {
    expect(space).toEqual({ 1: 4, 2: 8, 3: 12, 4: 16, 5: 24, 6: 32, 7: 48 });
    for (const value of Object.values(space)) expect(value % 4).toBe(0);
  });

  it('margins and content width (R-DS-21, R-DS-23)', () => {
    expect(layout).toEqual({
      marginPhone: 16,
      marginWide: 24,
      wideBreakpoint: 600,
      contentMaxWidth: 600,
    });
  });

  it('sizes (R-DS-22)', () => {
    expect(size).toEqual({
      touchTargetMin: 48,
      targetGapMin: 8,
      icon: 24,
      buttonMinHeight: 48,
      primaryButtonMinHeight: 56,
      buttonMinWidth: 64,
    });
  });

  it('radii and elevation levels (R-DS-24)', () => {
    expect(radius).toEqual({ s: 12, m: 16, l: 24, full: 9999 });
    expect(elevation).toEqual({ flat: 0, card: 1, overlay: 2 });
  });

  it('motion (R-DS-25)', () => {
    expect(duration).toEqual({ fast: 100, standard: 200, slow: 300 });
    expect(MAX_TRANSITION_MS).toBe(300);
    expect(LOOP_CYCLE_MS).toBe(1200);
    for (const ms of Object.values(duration)) expect(ms).toBeLessThanOrEqual(MAX_TRANSITION_MS);
  });
});
