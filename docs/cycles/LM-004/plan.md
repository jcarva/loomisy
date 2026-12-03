# Plan: LM-004 Design tokens module

- Issue: #36 · Branch: `feat/36-design-tokens` · Size: M
- Written 2026-12-02 by the architect, against the worktree at `main` 131131b. No theme or token code exists yet; `src/ui/` holds only `screens/PlaceholderScreen.tsx`. `fast-check` is already a dev dependency.
- Parallel cycles: LM-014 (`src/domain/construction/`), LM-031 (`src/platform/storage/`, `package.json`), LM-023 in PR #33 (edits `eslint.config.js`). This item touches none of their files except `eslint.config.js` (one appended block; see Risks).

## Scope

Restated from [LM-004](../../backlog/LM-004-design-tokens.md), [design-system.md](../../specs/design-system.md) §4, §5 and R-DS-39, and [product.md](../../specs/product.md) R-PR-73:

- Light and dark themes of style C with every colour role of R-DS-7, typed so both define every role; the values of §5.2; the pressed tones of R-DS-8 (derived, §5.2 "Derived").
- Type scale (R-DS-18), spacing and margins (R-DS-21), target and button sizes (R-DS-22), content width (R-DS-23), radii and elevation levels (R-DS-24), motion durations (R-DS-25), sketch and overlay widths and halos (R-DS-13, R-DS-16, R-DS-17).
- The contrast formula (R-DS-10), the thresholds (R-DS-11), the pair list with each pair's minimum and the decorative list (R-DS-12, §5.4).
- The dim layer: `sketch.scrim`, `sketch.scrimOpacity` and the blended range (R-DS-14); the overlay values (R-DS-16).
- `lineStyle(group, role, theme)` returning colour, width and halo (R-DS-13, R-DS-39).
- Acceptance: AC-DS-1 (covers AC-PR-46), AC-DS-2, AC-DS-4, AC-DS-9 (its `lineStyle` part); no React import; `npm run verify` passes.

**Not done here** (one line each):
- Theme hook, system theme following, fonts and font-family names, icons, motion hook and reduce-motion resolution of durations (AC-DS-7): LM-042.
- Per-component sizes of §6 (shutter, card, row, marks, chips, dialog width, legend sample): the component items LM-043…LM-045 add them to the same module.
- The canvas, the stroke-width-per-zoom helper (AC-DS-10), the pixel read-back (AC-DS-3), the legend rendering through `lineStyle` (AC-DS-9's legend part): LM-045.
- The colour-literal and font-size lint rules and their allow-list (AC-DS-8, AC-DS-16): LM-002. This plan names the path it allow-lists.
- Hue-separation check of §5.3: no acceptance criterion asks for it; not tested here.
- Shadow parameters, the dark theme's elevated-surface colour and the easing curve: the spec gives none (see readings R5, R6). Nothing is chosen here.

## Approach

### Layout: `src/ui/theme/`

The tokens are a UI concern, not domain logic, so they live under `src/ui/` (rejected: `src/domain/`, which is for drawing rules; a top-level `src/theme/`, which would split UI code). LM-042 adds the theme hook next to them in the same folder.

| File | Holds |
|---|---|
| `src/ui/theme/color.ts` | Pure colour maths, no colour literals: `HexColor` type (`` `#${string}` ``), `parseHex`, `toHex`, `relativeLuminance` (R-DS-10), `contrastRatio` (unrounded), `blendOver(top, alpha, base)` (source-over on gamma-encoded 8-bit channels, rounded to the nearest integer per channel, R-DS-14 item 1). |
| `src/ui/theme/tokens.ts` | **The tokens module** of R-DS-39: every value, the types, the pair list, the decorative list, `lineStyle`. It is the only file with colour literals and the path LM-002 allow-lists. Imports only `./color`. |

No barrel file: LM-042 decides whether `src/ui/theme/index.ts` is needed when it adds the hook.

### Types and themes (`tokens.ts`)

```ts
export const COLOR_ROLES = [
  'bg', 'surface', 'surfaceSunken', 'text', 'textMuted', 'textDisabled', 'border', 'borderControl',
  'primary', 'onPrimary', 'primaryText',
  'pass', 'passContainer', 'onPassContainer',
  'notYet', 'notYetContainer', 'onNotYetContainer',
  'warning', 'warningContainer', 'onWarningContainer',
  'error', 'errorContainer', 'onErrorContainer',
  'reward',
  'sketch.paper', 'sketch.new', 'sketch.earlier', 'sketch.scrim',
  'overlay.new', 'overlay.earlier', 'overlay.halo',
] as const;
export type ColorRole = (typeof COLOR_ROLES)[number];
export type Palette = { readonly [R in ColorRole]: HexColor };
export type ThemeName = 'light' | 'dark';
export interface Theme {
  readonly name: ThemeName;
  readonly colors: Palette;
  readonly sketchScrimOpacity: number;                 // 0.65 light, 0.60 dark
  readonly pressed: { readonly primary: HexColor; readonly surface: HexColor; readonly bg: HexColor };
}
export const themes: { readonly light: Theme; readonly dark: Theme };
```

- **Flat role keys with the spec's dotted names** (`colors['sketch.new']`), so the pair list, the coverage check and the type all use one key set. Rejected: nested `colors.sketch.new` (needs a path resolver for pairs and coverage, two shapes to keep in step).
- Each palette is declared as `const light = { ... } as const satisfies Palette`, so a missing or extra role is a type error. Objects are frozen (`Object.freeze`) so no consumer mutates a theme.
- Overlay values are one shared constant spread into both palettes (R-DS-16: same in both themes).
- **Pressed tones** are computed once in `tokens.ts`: `blendOver(colors.text, PRESSED_OVERLAY_OPACITY = 0.12, fill)` for `primary`, `surface`, `bg` (R-DS-8 item 1). Checked by hand against §5.2: this gives exactly `#613BBD`/`#BDA5FE`, `#E4E4E7`/`#3B3446`, `#E1DDE7`/`#312C39`; the test pins them.
- Hex literals are upper case, `#RRGGBB`, copied from §5.2 unchanged.

### Scales (`tokens.ts`), all from the spec

| Export | Values | Spec |
|---|---|---|
| `typeScale` | `display` 34/40/700, `headline` 26/32/600, `title` 20/28/600, `bodyLarge` 18/26/400, `body` 16/24/400, `label` 16/20/600, `caption` 14/20/400 as `{ fontSize, lineHeight, fontWeight }` (weight as the string `'400' \| '600' \| '700'`, React Native's type) | R-DS-18 |
| `space` | `1`: 4, `2`: 8, `3`: 12, `4`: 16, `5`: 24, `6`: 32, `7`: 48 | R-DS-21 |
| `layout` | `marginPhone` 16, `marginWide` 24, `wideBreakpoint` 600, `contentMaxWidth` 600 | R-DS-21, R-DS-23 |
| `size` | `touchTargetMin` 48, `targetGapMin` 8, `icon` 24, `buttonMinHeight` 48, `primaryButtonMinHeight` 56, `buttonMinWidth` 64 | R-DS-22 |
| `radius` | `s` 12, `m` 16, `l` 24, `full` 9999 | R-DS-24 |
| `elevation` | `flat` 0, `card` 1, `overlay` 2 (levels only) | R-DS-24 |
| `duration` | `fast` 100, `standard` 200, `slow` 300 (ms); `MAX_TRANSITION_MS` 300; `loopCycle` 1200 | R-DS-25 |
| `sketchWidth` | per group, `guide` and `construction` in dp; halo each side | R-DS-13, R-DS-16 |

### Contrast pairs (`tokens.ts`)

```ts
export type ContrastKind = 'text' | 'disabled' | 'nonText';
export const MIN_CONTRAST: Readonly<Record<ContrastKind, number>> = { text: 4.5, disabled: 3, nonText: 3 };
export type DerivedColor = 'pressed.primary' | 'pressed.surface' | 'pressed.bg'
  | 'photo.dimmedOverBlack' | 'photo.dimmedOverWhite' | 'page.grey';
export type ColorRef = ColorRole | DerivedColor;
export interface ContrastPair { readonly fg: ColorRef; readonly bg: ColorRef; readonly kind: ContrastKind; readonly note?: string }
export const CONTRAST_PAIRS: readonly ContrastPair[];          // one entry per §5.4 row, same for both themes
export const DECORATIVE_ROLES: readonly ColorRole[] = ['border'];
export function resolveColor(theme: Theme, ref: ColorRef): HexColor;
export function dimmedPhotoRange(theme: Theme): { overBlack: HexColor; overWhite: HexColor };
export const PAGE_GREY_WORST: HexColor = '#C8C8C8';           // R-DS-16 item 3
```

- `CONTRAST_PAIRS` lists the 55 required rows of §5.4 (each checked in both themes, so 110 checks). The minimum comes from `kind` through `MIN_CONTRAST` (R-DS-11), so a pair cannot carry a wrong number.
- Dimmed-photo ends are computed with `blendOver(sketch.scrim, sketchScrimOpacity, black | white)`: light `#A6A6A6`…`#FFFFFF`, dark `#000000`…`#666666` (R-DS-14 item 2). Black and white here are the photo extremes, named constants in `tokens.ts`.
- The "white page" rows of §5.4 are written as `overlay.new / overlay.halo` and `overlay.earlier / overlay.halo`: the halo is white (AC-DS-4) and is the colour next to the line (reading R3).
- The "for information" row (new line on the bare dimmed photo, 2.67 / 2.89) is not in the list: it is not a requirement.

### `lineStyle` (`tokens.ts`)

```ts
export type LineGroup = 'new' | 'earlier' | 'plain' | 'overlayNew' | 'overlayEarlier';
export type LineRole = 'guide' | 'construction';
export interface Halo { readonly color: HexColor; readonly eachSide: number }    // dp beyond each edge
export interface LineStyle { readonly color: HexColor; readonly width: number; readonly halo: Halo | null }
export function lineStyle(group: LineGroup, role: LineRole, theme: Theme): LineStyle;
```

| Group | Colour | Guide / construction | Halo |
|---|---|---|---|
| `new` | `sketch.new` | 2.5 / 5 | `sketch.paper`, 1.5 |
| `earlier` | `sketch.earlier` | 1 / 2 | none |
| `plain` | `sketch.earlier` | 1.5 / 3 | none |
| `overlayNew` | `overlay.new` | 2.5 / 5 | `overlay.halo`, 1.5 |
| `overlayEarlier` | `overlay.earlier` | 1 / 2 | `overlay.halo`, 0.5 |

- Construction width is defined as `2 × guide` in the table data, not typed twice.
- `LineRole` is declared here with the literals of construction R-ST ("guide", "construction"), not imported from `src/domain/construction/` (LM-014 is in flight; the literal unions are structurally the same, so LM-045 passes the domain role straight in).
- The theme argument is a `Theme` object (what the hook will hold). Overlay groups ignore it (R-DS-16).
- Stroke caps, joins, draw order and zoom scaling are the canvas's (LM-045); widths here are dp (R-DS-17).

### No React import

`tokens.ts` and `color.ts` import only each other. Enforced by an ESLint block appended to `eslint.config.js` for `src/ui/theme/tokens.ts` and `src/ui/theme/color.ts`: `no-restricted-imports` with the pattern `^(?!\./)` (only same-folder relative imports; so no `react`, `react-native`, `expo-*` or `@/`). A hand-off comment repeats LM-001's note: ESLint replaces a rule's options per block, so when LM-002 adds `no-restricted-imports` for `src/**` it must compose with this block. Checked by `test/lint/tokens-purity.test.ts`, which follows `test/lint/domain-purity.test.ts` (real config, virtual paths, one blocked and one allowed case per pattern). Rejected: a Jest test that greps source text (weaker than the real lint rule); see reading R10 for the alternative that avoids touching `eslint.config.js`.

### Dependencies, native changes

- No new package. `fast-check` (^4.11.0, already installed) for the property tests.
- No native change, no permission, no config plugin, no build-profile change.

### Verification on this machine

Everything is pure TypeScript and unit tests: `npm run verify` on Linux (WSL2) covers it. No device, emulator or iOS build needed.

## Files

Added:
- `src/ui/theme/color.ts`
- `src/ui/theme/tokens.ts`
- `src/ui/theme/color.test.ts`
- `src/ui/theme/tokens.test.ts`
- `src/ui/theme/contrast.test.ts`
- `src/ui/theme/lineStyle.test.ts`
- `src/ui/theme/tokens.types.test.ts` (type-level checks, compiled by `tsc -p tsconfig.test.json`)
- `test/lint/tokens-purity.test.ts`

Changed:
- `eslint.config.js`: one block appended at the end of the array. **Rebase onto `main` after PR #33 merges** (it also edits this file); the conflict, if any, is two appended blocks.
- `docs/cycles/LM-004/plan.md` (this file), `verify.md`, `review.md`; `docs/backlog/LM-004-design-tokens.md` status.

Not touched: `package.json`, `package-lock.json`, `jest.config.js` (tests under `src/ui/` already run in the `app` project, `test/lint/` in the `node` project), `tsconfig*.json`, anything in `src/domain/` or `src/platform/`.

## Risks

| Risk | Mitigation |
|---|---|
| A §5.2 value fails a §5.4 pair or does not reproduce §5.4's number | The tests report it; the implementer **does not change a colour or an expected value**. It goes back to the lead as a spec finding. My hand check of the derived pressed tones (exact) and of the five tightest pairs (`overlay.earlier`/grey 3.16, `textDisabled`/`surfaceSunken` light 3.62, `sketch.earlier`/dimmed dark 3.53, `textDisabled`/`surface` dark 3.68, `sketch.earlier`/dimmed light 3.82) found no failure; the full table is first computed by the tests (the architect's shell cannot run code). |
| Rounding of the blended photo ends (165.75 → 166 = `#A6`) | One rule, `Math.round` per channel, stated in `color.ts`; test pins the four ends to §5.2/R-DS-14's hex. |
| `eslint.config.js` conflicts with PR #33 | Append-only block; rebase after #33 merges; `test/lint/tokens-purity.test.ts` proves the rule still bites after the rebase. |
| LM-002 later adds `no-restricted-imports` for all of `src/` and silently replaces this block's options for the two files | Hand-off comment in the block; the lint test fails if the rule stops applying. |
| `LineRole` drifts from LM-014's role type | Same literals from the spec; LM-045 passes the domain value to `lineStyle`, so a mismatch is a type error there. |
| Spec gaps (shadow values, dark elevated surface, easing curve) block later items | Flagged as readings R5, R6 for a spec follow-up before LM-042/LM-043; nothing invented here. |

## CI concurrency and ordering

Not applicable: no workflow changes.

## Test plan

All unit tests run in `npm run verify` (Jest `app` project for `src/ui/theme/*.test.ts`, `node` project for `test/lint/`; type checks through `npm run typecheck`). No component, Maestro or device test: there is no UI in this item.

### `color.test.ts`: the formula (R-DS-10; AC-DS-1 "formula checked against known values")

| Case | Expectation |
|---|---|
| `#767676` on `#FFFFFF` | 4.54 to two decimals (4.5422…), and ≥ 4.5 unrounded |
| `#000000` on `#FFFFFF` | exactly 21 (within 1e-12) |
| `#FFFFFF` luminance, `#000000` luminance | 1 and 0 |
| A channel at the linearisation threshold: `#0A0A0A` (10/255 = 0.0392 ≤ 0.04045) and `#0B0B0B` (0.0431 > 0.04045) | the first uses c / 12.92, the second the power branch (expected luminances written out in the test) |
| `#595959` on `#FFFFFF` (a second published reference, 7.00) | 7.00 to two decimals |
| `parseHex` / `toHex` | round-trip; reject `#FFF`, `FFFFFF`, `#GGGGGG`, lower case is accepted on parse but `toHex` emits upper case |
| `blendOver` | `#FFFFFF` at 0.65 over `#000000` = `#A6A6A6`; `#000000` at 0.60 over `#FFFFFF` = `#666666`; alpha 0 returns the base, 1 the top |
| **Property** (fast-check, any two 24-bit colours) | `contrastRatio(a, b) === contrastRatio(b, a)`; result in [1, 21]; `contrastRatio(a, a) === 1` |
| **Property** (grey levels 0…255) | luminance is strictly increasing in the grey level |
| **Property** (any top, base, alpha in [0, 1]) | each blended channel lies between the two input channels (inclusive) |

### `tokens.test.ts`: roles and values (R-DS-7, R-DS-39, §5.2, scales)

- Both themes define every role at runtime: `Object.keys(themes[t].colors)` sorted equals `COLOR_ROLES` sorted, for light and dark; no extra key; `COLOR_ROLES` has no duplicates.
- Every colour matches `/^#[0-9A-F]{6}$/`.
- Values equal §5.2: a table in the test lists all 31 roles × 2 themes from the spec and compares them one by one (catches a transcription slip in `tokens.ts`).
- `sketchScrimOpacity` is 0.65 (light) and 0.60 (dark); `sketch.scrim` is `#FFFFFF` / `#000000`.
- Pressed tones equal §5.2 "Derived": `#613BBD`, `#E4E4E7`, `#E1DDE7` (light); `#BDA5FE`, `#3B3446`, `#312C39` (dark).
- Overlay roles are identical in both themes; `overlay.halo` is `#FFFFFF` (AC-DS-4).
- Scales equal R-DS-18, R-DS-21…R-DS-25 (one assertion per table); every `space` value is a multiple of 4; no type style below 14; every `duration` ≤ `MAX_TRANSITION_MS` (300).
- Themes are frozen (assigning a role throws in strict mode).

### `tokens.types.test.ts`: both themes define every role at type level (R-DS-39)

Compiled by `npm run typecheck` (`tsconfig.test.json`); `@ts-expect-error` is itself an error when unused, so each line proves the type rejects the case.
- `// @ts-expect-error` a `Palette` missing one role.
- `// @ts-expect-error` a `Palette` with an extra key, through `satisfies Palette`.
- `// @ts-expect-error` a role value that is not `` `#${string}` ``.
- `// @ts-expect-error` `lineStyle('dashed', 'guide', themes.light)` (unknown group) and an unknown role.
- Plus one Jest assertion so the file runs as a test.

### `contrast.test.ts`: the pair list (AC-DS-1, AC-DS-2, AC-DS-4 contrast part; covers AC-PR-46)

- **Every pair meets its minimum in both themes:** `it.each` over `CONTRAST_PAIRS × ['light', 'dark']`, `contrastRatio(resolve(fg), resolve(bg)) >= MIN_CONTRAST[kind]` on the unrounded value. The test name shows pair, theme and ratio, so a failure names the row.
- **The list matches §5.4:** the test holds the 55 rows of §5.4 (fg, bg, min, light value, dark value) and checks (a) `CONTRAST_PAIRS` has exactly these rows, (b) each pair's `MIN_CONTRAST[kind]` equals the row's minimum, (c) each computed ratio is within 0.01 of the spec's printed value. A miss in (c) is a spec finding for the lead, never a reason to edit either number.
- **Kinds:** every text-on-background pair of R-DS-11 is `text` (4.5, including large text, so AC-PR-46's 3 : 1 allowance is never used); the three `textDisabled` pairs are `disabled`; the rest `nonText`.
- **Pressed and disabled pairs present** (R-DS-8): `onPrimary/pressed.primary`, `text/pressed.surface`, `textMuted/pressed.surface`, `text/pressed.bg`, `error/pressed.surface`, `textDisabled/surfaceSunken`, `textDisabled/surface`.
- **Coverage (R-DS-12):** every role of `COLOR_ROLES` is an endpoint of at least one pair, an input of a derived endpoint (`sketch.scrim` through the dimmed-photo ends), or in `DECORATIVE_ROLES`; and no role is both decorative and paired. A **mutation check** in the same test: adding a synthetic role name to the role set (a copy of the list, not the module) makes the coverage function report it, so the check cannot pass vacuously.
- **AC-DS-2:** `dimmedPhotoRange` gives `#A6A6A6`…`#FFFFFF` (light) and `#000000`…`#666666` (dark); `sketch.earlier` ≥ 3 against both ends; `relativeLuminance(sketch.earlier)` lies outside [L(overBlack), L(overWhite)] in each theme (below in light, above in dark); `sketch.new` ≥ 3 against `sketch.paper`; `sketch.new` and `sketch.earlier` ≥ 3 against `surface`. **Property:** for any photo grey 0…255 (and any 24-bit photo colour), `sketch.earlier` against `blendOver(scrim, opacity, photo)` ≥ 3, in both themes.
- **AC-DS-4:** `overlay.new` and `overlay.earlier` ≥ 3 against `PAGE_GREY_WORST` (`#C8C8C8`) and against `#FFFFFF`; `overlay.halo` is `#FFFFFF`; dark-theme overlay values equal the light ones.

### `lineStyle.test.ts`: AC-DS-9 (its `lineStyle` part), AC-DS-4 halo part, R-DS-13, R-DS-16

Exhaustive over 5 groups × 2 roles × 2 themes (20 calls; finite, so loops, not fast-check):
- Every call returns a valid hex colour, a width > 0, and a halo that is `null` or has `eachSide > 0`.
- Within each group and theme, `construction.width === 2 × guide.width`.
- `min(new widths) ≥ 1.25 × max(earlier widths)` (2.5 ≥ 2.5), and the same for `overlayNew` against `overlayEarlier`.
- Widths are the table values (2.5/5, 1/2, 1.5/3, 2.5/5, 1/2) and equal in both themes.
- Colours: `new` = `sketch.new`, `earlier` and `plain` = `sketch.earlier` of the given theme; `new` ≠ `earlier` colour in both themes; `overlayNew` ≠ `overlayEarlier`.
- Halos: `new` has `sketch.paper` of the given theme, 1.5 each side; `earlier` and `plain` have `null`; `overlayNew` has `#FFFFFF` 1.5; `overlayEarlier` has `#FFFFFF` 0.5.
- Overlay groups return deep-equal results for light and dark.
- Role does not change colour or halo, only width.

### `test/lint/tokens-purity.test.ts`: no React import

With the real ESLint config and virtual paths (pattern of `domain-purity.test.ts`):
- Blocked in `src/ui/theme/tokens.ts`: `import 'react'`, `import 'react-native'`, `import 'expo-constants'`, `import '@/i18n/keys'`, `import '../screens/PlaceholderScreen'`.
- Allowed in `src/ui/theme/tokens.ts`: `import { contrastRatio } from './color'`.
- Same blocked case for `src/ui/theme/color.ts`.
- Not applied elsewhere: `import 'react'` in `src/ui/screens/Foo.tsx` raises no `no-restricted-imports`.

### Acceptance traceability

| Criterion | Proved by |
|---|---|
| AC-DS-1 (AC-PR-46) | `color.test.ts` references; `contrast.test.ts` pairs, list-matches-§5.4, kinds, pressed and disabled pairs, coverage with mutation check |
| AC-DS-2 | `contrast.test.ts` AC-DS-2 block and its property |
| AC-DS-4 | `contrast.test.ts` AC-DS-4 block; `tokens.test.ts` overlay equality and halo white; `lineStyle.test.ts` overlay halos |
| AC-DS-9 (`lineStyle` part) | `lineStyle.test.ts` |
| R-DS-39 both themes define every role | `tokens.types.test.ts` (type level), `tokens.test.ts` (runtime) |
| No React import | `test/lint/tokens-purity.test.ts` and `npm run lint` |
| `npm run verify` passes | the tester's run, recorded in `verify.md` |

## Interpretive readings (for the user's approval)

- **R1. Location.** The tokens module is `src/ui/theme/tokens.ts`, with the colour maths in `src/ui/theme/color.ts`. LM-002 allow-lists `tokens.ts` only.
- **R2. Role shape.** Roles are flat keys using the spec's dotted names. `sketch.scrimOpacity` is a number, so it is the theme field `sketchScrimOpacity` and is not counted as a colour role in the coverage check.
- **R3. Pair endpoints.** A pair end can be a role or a fixed or derived colour (pressed tones, the dimmed-photo ends, the page grey). The §5.4 "white page" rows are written against `overlay.halo`, which is white and is the colour that actually sits next to the line. A role counts as covered when it is a pair end, an input of a derived end (`sketch.scrim`), or listed as decorative (`border` only).
- **R4. Pressed tones are computed** as `text` at 12 % over the fill (R-DS-8), not typed in as literals. A test pins them to the §5.2 hex values. The dimmed ends are rounded to the nearest 8-bit value (165.75 becomes `#A6`).
- **R5. Elevation.** R-DS-24 gives levels and intent but no shadow colour, offset, blur or opacity, and no colour for the dark theme's lighter elevated surface. Only levels 0, 1 and 2 are exported. The values need a spec follow-up before LM-043.
- **R6. Motion.** R-DS-25 names the easing ("fast start, gentle end") but gives no curve. Durations and `loopCycle` 1200 ms are exported; the curve and resolving durations to 0 under reduced motion go to LM-042 (spec follow-up for the curve).
- **R7. Sizes.** This item exports only the §4.5 sizes (R-DS-21…R-DS-24). The §6 component sizes are added by the component items, in the same module.
- **R8. Typography.** Each style holds size, line height and weight only. The Lexend family name for each weight depends on how LM-042 embeds the fonts. `radius.full` is 9999, the usual React Native way to get a pill.
- **R9. `lineStyle` groups.** Two overlay groups (`overlayNew`, `overlayEarlier`) are added to the three of R-DS-13, so the S-17 overlay goes through the same function. They ignore the theme. `halo.eachSide` is the width beyond each edge. `LineRole` is declared locally with the spec's literals.
- **R10. Lint rule.** I recommend an appended `eslint.config.js` block, which needs a rebase after PR #33. The alternative is no config change, with the no-React rule left to review and to LM-002. I do not recommend it, because the backlog asks for the property to hold.
- **R11. AC-PR-46's 3 : 1 large-text allowance** is not used. R-DS-11 holds every text pair to 4.5, which also satisfies AC-PR-46.
- **R12. The "for information" row** of §5.4 is not in the pair list and is not tested.
