import { COLOR_ROLES, lineStyle, themes } from './tokens';
import type { ColorRole, Palette, Theme } from './tokens';

// Compiled by `npm run typecheck`. Each @ts-expect-error is itself an error if the line compiles.

const full = themes.light.colors;

// @ts-expect-error a palette missing a role is rejected
export const missing: Palette = { ...full, bg: undefined };

// @ts-expect-error a palette with an extra key is rejected
export const extra = { ...full, surprise: '#000000' } as const satisfies Palette;

// @ts-expect-error a role value must be a #RRGGBB string
export const notHex: Palette = { ...full, bg: 'red' };

// The cases above fail for the value (undefined, 'red'), not for a dropped key. These drop the key.
// Never called: type-checked only.
export function droppedKeys(
  withoutBg: Omit<Palette, 'bg'>,
  withoutReward: Omit<Palette, 'reward'>,
): void {
  // @ts-expect-error a palette that omits `bg` is rejected
  const droppedBg: Palette = withoutBg;

  // @ts-expect-error a theme whose palette omits `reward` is rejected
  const droppedReward: Theme = { ...themes.dark, colors: withoutReward };

  void droppedBg;
  void droppedReward;
}

// Every role is a required key of Palette (none is optional).
type OptionalRoles = { [R in ColorRole]: object extends Pick<Palette, R> ? R : never }[ColorRole];
export const noOptionalRole: [OptionalRoles] extends [never] ? true : false = true;

// Never called: the calls exist only to be type-checked.
export function neverCalled(): void {
  // @ts-expect-error unknown line group
  lineStyle('dashed', 'guide', themes.light);

  // @ts-expect-error unknown line role
  lineStyle('new', 'thick', themes.light);
}

describe('type-level checks', () => {
  it('compiles and the role list is non-empty', () => {
    expect(COLOR_ROLES.length).toBeGreaterThan(0);
  });
});
