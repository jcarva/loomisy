import { lineStyle, sketchWidth, themes } from './tokens';
import type { LineGroup, LineRole, ThemeName } from './tokens';

const GROUPS: LineGroup[] = ['new', 'earlier', 'plain', 'overlayNew', 'overlayEarlier'];
const ROLES: LineRole[] = ['guide', 'construction'];
const NAMES: ThemeName[] = ['light', 'dark'];

const WIDTHS: Record<LineGroup, [number, number]> = {
  new: [2.5, 5],
  earlier: [1, 2],
  plain: [1.5, 3],
  overlayNew: [2.5, 5],
  overlayEarlier: [1, 2],
};

describe('lineStyle (R-DS-13, R-DS-16)', () => {
  it.each(NAMES)('returns valid styles for every group and role, %s theme', (name) => {
    for (const group of GROUPS) {
      for (const role of ROLES) {
        const style = lineStyle(group, role, themes[name]);
        expect(style.color).toMatch(/^#[0-9A-F]{6}$/);
        expect(style.width).toBeGreaterThan(0);
        if (style.halo !== null) {
          expect(style.halo.eachSide).toBeGreaterThan(0);
          expect(style.halo.color).toMatch(/^#[0-9A-F]{6}$/);
        }
      }
    }
  });

  it.each(NAMES)('uses the table widths, and construction is twice guide, %s theme', (name) => {
    for (const group of GROUPS) {
      const guide = lineStyle(group, 'guide', themes[name]).width;
      const construction = lineStyle(group, 'construction', themes[name]).width;
      expect([guide, construction]).toEqual(WIDTHS[group]);
      expect(construction).toBe(2 * guide);
    }
  });

  it.each(NAMES)('new lines are at least 1.25 times wider than earlier, %s theme', (name) => {
    const w = (g: LineGroup, r: LineRole) => lineStyle(g, r, themes[name]).width;
    const newMin = Math.min(w('new', 'guide'), w('new', 'construction'));
    const earlierMax = Math.max(w('earlier', 'guide'), w('earlier', 'construction'));
    expect(newMin).toBeGreaterThanOrEqual(1.25 * earlierMax);
    const overlayNewMin = Math.min(w('overlayNew', 'guide'), w('overlayNew', 'construction'));
    const overlayEarlierMax = Math.max(
      w('overlayEarlier', 'guide'),
      w('overlayEarlier', 'construction'),
    );
    expect(overlayNewMin).toBeGreaterThanOrEqual(1.25 * overlayEarlierMax);
  });

  it.each(NAMES)('uses the theme colours, %s theme', (name) => {
    const theme = themes[name];
    expect(lineStyle('new', 'guide', theme).color).toBe(theme.colors['sketch.new']);
    expect(lineStyle('earlier', 'guide', theme).color).toBe(theme.colors['sketch.earlier']);
    expect(lineStyle('plain', 'guide', theme).color).toBe(theme.colors['sketch.earlier']);
    expect(lineStyle('new', 'guide', theme).color).not.toBe(
      lineStyle('earlier', 'guide', theme).color,
    );
    expect(lineStyle('overlayNew', 'guide', theme).color).not.toBe(
      lineStyle('overlayEarlier', 'guide', theme).color,
    );
  });

  it.each(NAMES)('has the halos of the spec, %s theme', (name) => {
    const theme = themes[name];
    expect(lineStyle('new', 'guide', theme).halo).toEqual({
      color: theme.colors['sketch.paper'],
      eachSide: 1.5,
    });
    expect(lineStyle('earlier', 'guide', theme).halo).toBeNull();
    expect(lineStyle('plain', 'guide', theme).halo).toBeNull();
    expect(lineStyle('overlayNew', 'guide', theme).halo).toEqual({
      color: '#FFFFFF',
      eachSide: 1.5,
    });
    expect(lineStyle('overlayEarlier', 'guide', theme).halo).toEqual({
      color: '#FFFFFF',
      eachSide: 0.5,
    });
  });

  it('gives the overlay groups the same result in both themes', () => {
    for (const group of ['overlayNew', 'overlayEarlier'] as const) {
      for (const role of ROLES) {
        expect(lineStyle(group, role, themes.dark)).toEqual(lineStyle(group, role, themes.light));
      }
    }
  });

  it('changes only the width with the role', () => {
    for (const name of NAMES) {
      for (const group of GROUPS) {
        const guide = lineStyle(group, 'guide', themes[name]);
        const construction = lineStyle(group, 'construction', themes[name]);
        expect({ ...construction, width: 0 }).toEqual({ ...guide, width: 0 });
      }
    }
  });
});

describe('sketchWidth', () => {
  it('is frozen and agrees with lineStyle', () => {
    expect(Object.isFrozen(sketchWidth)).toBe(true);
    for (const group of GROUPS) {
      expect(Object.isFrozen(sketchWidth[group])).toBe(true);
      const guide = lineStyle(group, 'guide', themes.light);
      const construction = lineStyle(group, 'construction', themes.light);
      expect(sketchWidth[group].guide).toBe(guide.width);
      expect(sketchWidth[group].construction).toBe(construction.width);
      expect(sketchWidth[group].haloEachSide).toBe(guide.halo?.eachSide ?? 0);
    }
  });
});
