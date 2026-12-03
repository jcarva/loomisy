// The design tokens module (design-system R-DS-39): style C "Playful", light and dark. This is
// the only file with colour literals. It must not import React or anything outside this folder.

import { blendOver, relativeLuminance, type HexColor } from './color';

// ---------------------------------------------------------------- colour roles and themes

export const COLOR_ROLES = [
  'bg',
  'surface',
  'surfaceSunken',
  'text',
  'textMuted',
  'textDisabled',
  'border',
  'borderControl',
  'primary',
  'onPrimary',
  'primaryText',
  'pass',
  'passContainer',
  'onPassContainer',
  'notYet',
  'notYetContainer',
  'onNotYetContainer',
  'warning',
  'warningContainer',
  'onWarningContainer',
  'error',
  'errorContainer',
  'onErrorContainer',
  'reward',
  'sketch.paper',
  'sketch.new',
  'sketch.earlier',
  'sketch.scrim',
  'overlay.new',
  'overlay.earlier',
  'overlay.halo',
] as const;

export type ColorRole = (typeof COLOR_ROLES)[number];
export type Palette = { readonly [R in ColorRole]: HexColor };
export type ThemeName = 'light' | 'dark';

export interface Theme {
  readonly name: ThemeName;
  readonly colors: Palette;
  /** `sketch.scrimOpacity` (R-DS-14). */
  readonly sketchScrimOpacity: number;
  /** Pressed tones (R-DS-8 item 1), derived from `text` over the fill. */
  readonly pressed: {
    readonly primary: HexColor;
    readonly surface: HexColor;
    readonly bg: HexColor;
  };
}

/** Same in both themes: the scanned page is white paper (R-DS-16). */
const OVERLAY = {
  'overlay.new': '#6A3FD0',
  'overlay.earlier': '#7656CC',
  'overlay.halo': '#FFFFFF',
} as const satisfies Pick<Palette, 'overlay.new' | 'overlay.earlier' | 'overlay.halo'>;

const lightColors = {
  bg: '#FBF8FF',
  surface: '#FFFFFF',
  surfaceSunken: '#F1EAFB',
  text: '#221A33',
  textMuted: '#5C5470',
  textDisabled: '#7F7792',
  border: '#E4DCF2',
  borderControl: '#857C99',
  primary: '#6A3FD0',
  onPrimary: '#FFFFFF',
  primaryText: '#5B33BD',
  pass: '#2F6B4A',
  passContainer: '#E0F2E8',
  onPassContainer: '#1E4D34',
  notYet: '#3F5378',
  notYetContainer: '#E6ECF7',
  onNotYetContainer: '#2F3F5E',
  warning: '#7A4F00',
  warningContainer: '#FFF0CC',
  onWarningContainer: '#5C3B00',
  error: '#B3261E',
  errorContainer: '#FBE4E2',
  onErrorContainer: '#8C1D18',
  reward: '#00687F',
  'sketch.paper': '#FFFFFF',
  'sketch.new': '#6A3FD0',
  'sketch.earlier': '#4A4458',
  'sketch.scrim': '#FFFFFF',
  ...OVERLAY,
} as const satisfies Palette;

const darkColors = {
  bg: '#17121F',
  surface: '#221B2E',
  surfaceSunken: '#100C16',
  text: '#F0EBF7',
  textMuted: '#B9AFCB',
  textDisabled: '#7B7290',
  border: '#352B45',
  borderControl: '#8A80A0',
  primary: '#B69CFF',
  onPrimary: '#1E1238',
  primaryText: '#C2ABFF',
  pass: '#8FD3AE',
  passContainer: '#183025',
  onPassContainer: '#BDE8D0',
  notYet: '#B8C6E6',
  notYetContainer: '#222A3B',
  onNotYetContainer: '#D2DCF0',
  warning: '#F2C26B',
  warningContainer: '#35290C',
  onWarningContainer: '#F8DCA0',
  error: '#F2B8B5',
  errorContainer: '#3C1D1B',
  onErrorContainer: '#F9D3D1',
  reward: '#67D3E8',
  'sketch.paper': '#1A1522',
  'sketch.new': '#C2ABFF',
  'sketch.earlier': '#CFC8DA',
  'sketch.scrim': '#000000',
  ...OVERLAY,
} as const satisfies Palette;

/** `text` at this opacity over the fill gives the pressed tone (R-DS-8 item 1). */
const PRESSED_OVERLAY_OPACITY = 0.12;

function makeTheme<N extends ThemeName>(
  name: N,
  colors: Palette,
  sketchScrimOpacity: number,
): Theme & { readonly name: N } {
  const pressedOver = (fill: HexColor): HexColor =>
    blendOver(colors.text, PRESSED_OVERLAY_OPACITY, fill);
  return Object.freeze({
    name,
    colors: Object.freeze({ ...colors }),
    sketchScrimOpacity,
    pressed: Object.freeze({
      primary: pressedOver(colors.primary),
      surface: pressedOver(colors.surface),
      bg: pressedOver(colors.bg),
    }),
  });
}

export const themes: { readonly [N in ThemeName]: Theme & { readonly name: N } } = Object.freeze({
  light: makeTheme('light', lightColors, 0.65),
  dark: makeTheme('dark', darkColors, 0.6),
});

// ---------------------------------------------------------------- scales

export interface TypeStyle {
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly fontWeight: '400' | '600' | '700';
}

/** R-DS-18. Font families belong to the theme hook item. */
export const typeScale = Object.freeze({
  display: { fontSize: 34, lineHeight: 40, fontWeight: '700' },
  headline: { fontSize: 26, lineHeight: 32, fontWeight: '600' },
  title: { fontSize: 20, lineHeight: 28, fontWeight: '600' },
  bodyLarge: { fontSize: 18, lineHeight: 26, fontWeight: '400' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  label: { fontSize: 16, lineHeight: 20, fontWeight: '600' },
  caption: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
} as const satisfies Record<string, TypeStyle>);

/** R-DS-21: 4 dp grid. */
export const space = Object.freeze({ 1: 4, 2: 8, 3: 12, 4: 16, 5: 24, 6: 32, 7: 48 } as const);

/** R-DS-21, R-DS-23. */
export const layout = Object.freeze({
  marginPhone: 16,
  marginWide: 24,
  wideBreakpoint: 600,
  contentMaxWidth: 600,
} as const);

/** R-DS-22. */
export const size = Object.freeze({
  touchTargetMin: 48,
  targetGapMin: 8,
  icon: 24,
  buttonMinHeight: 48,
  primaryButtonMinHeight: 56,
  buttonMinWidth: 64,
} as const);

/** R-DS-24. */
export const radius = Object.freeze({ s: 12, m: 16, l: 24, full: 9999 } as const);

/** R-DS-24: levels only; shadow values are not specified yet. */
export const elevation = Object.freeze({ flat: 0, card: 1, overlay: 2 } as const);

/** R-DS-25, in milliseconds. */
export const duration = Object.freeze({ fast: 100, standard: 200, slow: 300 } as const);
export const MAX_TRANSITION_MS = 300;
export const LOOP_CYCLE_MS = 1200;

// ---------------------------------------------------------------- line styles

export type LineGroup = 'new' | 'earlier' | 'plain' | 'overlayNew' | 'overlayEarlier';
export type LineRole = 'guide' | 'construction';

/** Width of the halo beyond each edge of the line, in dp. */
export interface Halo {
  readonly color: HexColor;
  readonly eachSide: number;
}

export interface LineStyle {
  readonly color: HexColor;
  readonly width: number;
  readonly halo: Halo | null;
}

interface GroupSpec {
  readonly color: ColorRole;
  readonly guideWidth: number;
  readonly halo: { readonly color: ColorRole; readonly eachSide: number } | null;
}

/** R-DS-13 and R-DS-16. Construction lines are always twice the guide width. */
const GROUPS: Readonly<Record<LineGroup, GroupSpec>> = {
  new: { color: 'sketch.new', guideWidth: 2.5, halo: { color: 'sketch.paper', eachSide: 1.5 } },
  earlier: { color: 'sketch.earlier', guideWidth: 1, halo: null },
  plain: { color: 'sketch.earlier', guideWidth: 1.5, halo: null },
  overlayNew: {
    color: 'overlay.new',
    guideWidth: 2.5,
    halo: { color: 'overlay.halo', eachSide: 1.5 },
  },
  overlayEarlier: {
    color: 'overlay.earlier',
    guideWidth: 1,
    halo: { color: 'overlay.halo', eachSide: 0.5 },
  },
};

/** Read-only widths in dp per group: guide, construction and halo each side (R-DS-13, R-DS-16). */
export const sketchWidth: Readonly<
  Record<
    LineGroup,
    { readonly guide: number; readonly construction: number; readonly haloEachSide: number }
  >
> = Object.freeze(
  Object.fromEntries(
    (Object.keys(GROUPS) as LineGroup[]).map((group) => [
      group,
      Object.freeze({
        guide: GROUPS[group].guideWidth,
        construction: 2 * GROUPS[group].guideWidth,
        haloEachSide: GROUPS[group].halo?.eachSide ?? 0,
      }),
    ]),
  ) as Record<
    LineGroup,
    { readonly guide: number; readonly construction: number; readonly haloEachSide: number }
  >,
);

/** Colour, width (dp) and halo of a line (R-DS-13, R-DS-39). Overlay groups ignore the theme. */
export function lineStyle(group: LineGroup, role: LineRole, theme: Theme): LineStyle {
  const spec = GROUPS[group];
  return {
    color: theme.colors[spec.color],
    width: role === 'guide' ? spec.guideWidth : 2 * spec.guideWidth,
    halo: spec.halo ? { color: theme.colors[spec.halo.color], eachSide: spec.halo.eachSide } : null,
  };
}

// ---------------------------------------------------------------- contrast

export type ContrastKind = 'text' | 'disabled' | 'nonText';

/** R-DS-11. */
export const MIN_CONTRAST: Readonly<Record<ContrastKind, number>> = {
  text: 4.5,
  disabled: 3,
  nonText: 3,
};

export type DerivedColor =
  | 'pressed.primary'
  | 'pressed.surface'
  | 'pressed.bg'
  | 'photo.dimmedWorst'
  | 'photo.dimmedBest'
  | 'page.grey';
export type ColorRef = ColorRole | DerivedColor;

export interface ContrastPair {
  readonly fg: ColorRef;
  readonly bg: ColorRef;
  readonly kind: ContrastKind;
  readonly note?: string;
}

/** Photo extremes under the dim layer (R-DS-14 item 2). */
const PHOTO_BLACK = '#000000';
const PHOTO_WHITE = '#FFFFFF';

/** The stated worst-case page grey (R-DS-16 item 3). */
export const PAGE_GREY_WORST: HexColor = '#C8C8C8';

/** The dimmed photo over a pure black and a pure white pixel (R-DS-14 item 2). */
export function dimmedPhotoRange(theme: Theme): { overBlack: HexColor; overWhite: HexColor } {
  const scrim = theme.colors['sketch.scrim'];
  return {
    overBlack: blendOver(scrim, theme.sketchScrimOpacity, PHOTO_BLACK),
    overWhite: blendOver(scrim, theme.sketchScrimOpacity, PHOTO_WHITE),
  };
}

export function resolveColor(theme: Theme, ref: ColorRef): HexColor {
  switch (ref) {
    case 'pressed.primary':
      return theme.pressed.primary;
    case 'pressed.surface':
      return theme.pressed.surface;
    case 'pressed.bg':
      return theme.pressed.bg;
    case 'photo.dimmedWorst':
      return photoEnds(theme).worst;
    case 'photo.dimmedBest':
      return photoEnds(theme).best;
    case 'page.grey':
      return PAGE_GREY_WORST;
    default:
      return theme.colors[ref];
  }
}

/**
 * Worst case is the end with the lowest contrast against text. A light scrim lifts the black
 * pixel toward the text colour's opposite, so it is the worst end; a dark scrim does the same
 * to the white pixel. Chosen from the scrim's luminance, not from the theme name.
 */
function photoEnds(theme: Theme): { worst: HexColor; best: HexColor } {
  const range = dimmedPhotoRange(theme);
  return relativeLuminance(theme.colors['sketch.scrim']) > 0.5
    ? { worst: range.overBlack, best: range.overWhite }
    : { worst: range.overWhite, best: range.overBlack };
}

const pair = (fg: ColorRef, bg: ColorRef, kind: ContrastKind, note?: string): ContrastPair =>
  note === undefined ? { fg, bg, kind } : { fg, bg, kind, note };

/** One entry per required row of design-system §5.4 (R-DS-12), checked in both themes. */
export const CONTRAST_PAIRS: readonly ContrastPair[] = Object.freeze([
  pair('text', 'bg', 'text'),
  pair('text', 'surface', 'text'),
  pair('text', 'surfaceSunken', 'text'),
  pair('textMuted', 'bg', 'text'),
  pair('textMuted', 'surface', 'text'),
  pair('textMuted', 'surfaceSunken', 'text'),
  pair('textMuted', 'passContainer', 'text'),
  pair('textMuted', 'notYetContainer', 'text'),
  pair('textMuted', 'warningContainer', 'text'),
  pair('textMuted', 'errorContainer', 'text'),
  pair('onPrimary', 'primary', 'text'),
  pair('onPrimary', 'pressed.primary', 'text'),
  pair('primaryText', 'bg', 'text'),
  pair('primaryText', 'surface', 'text'),
  pair('primaryText', 'surfaceSunken', 'text'),
  pair('pass', 'bg', 'text'),
  pair('pass', 'surface', 'text'),
  pair('onPassContainer', 'passContainer', 'text'),
  pair('notYet', 'bg', 'text'),
  pair('notYet', 'surface', 'text'),
  pair('onNotYetContainer', 'notYetContainer', 'text'),
  pair('warning', 'bg', 'text'),
  pair('warning', 'surface', 'text'),
  pair('onWarningContainer', 'warningContainer', 'text'),
  pair('error', 'bg', 'text'),
  pair('error', 'surface', 'text'),
  pair('onErrorContainer', 'errorContainer', 'text'),
  pair('reward', 'bg', 'text'),
  pair('reward', 'surface', 'text'),
  pair('reward', 'surfaceSunken', 'text'),
  pair('text', 'pressed.surface', 'text'),
  pair('textMuted', 'pressed.surface', 'text'),
  pair('text', 'pressed.bg', 'text', 'tertiary button'),
  pair('error', 'pressed.surface', 'text', 'destructive button'),
  pair('textDisabled', 'surfaceSunken', 'disabled', 'disabled button'),
  pair('textDisabled', 'surface', 'disabled', 'disabled menu item, row'),
  pair('textDisabled', 'bg', 'disabled'),
  pair('primary', 'bg', 'nonText'),
  pair('primary', 'surface', 'nonText'),
  pair('primary', 'surfaceSunken', 'nonText', 'progress fill on track'),
  pair('borderControl', 'bg', 'nonText'),
  pair('borderControl', 'surface', 'nonText'),
  pair('text', 'bg', 'nonText', 'focus ring'),
  pair('text', 'photo.dimmedWorst', 'nonText', 'Fit chip outline'),
  pair('text', 'photo.dimmedBest', 'nonText', 'Fit chip outline'),
  pair('sketch.new', 'sketch.paper', 'nonText', 'also the halo'),
  pair('sketch.earlier', 'sketch.paper', 'nonText'),
  pair('sketch.earlier', 'photo.dimmedWorst', 'nonText'),
  pair('sketch.earlier', 'photo.dimmedBest', 'nonText'),
  pair('sketch.new', 'surface', 'nonText', 'legend'),
  pair('sketch.earlier', 'surface', 'nonText', 'legend'),
  pair('overlay.new', 'page.grey', 'nonText'),
  pair('overlay.new', 'overlay.halo', 'nonText', 'white page'),
  pair('overlay.earlier', 'page.grey', 'nonText'),
  pair('overlay.earlier', 'overlay.halo', 'nonText', 'white page'),
]);

/** Roles that carry no information and need no pair (R-DS-12). */
export const DECORATIVE_ROLES: readonly ColorRole[] = Object.freeze<ColorRole[]>(['border']);

/** Roles that feed a derived colour that a pair uses. */
export const DERIVED_INPUT_ROLES: readonly ColorRole[] = Object.freeze<ColorRole[]>([
  'sketch.scrim',
]);
