# Verification: LM-004

Tester, 2026-12-02. Worktree `.worktrees/feat-36-design-tokens`, branch `feat/36-design-tokens`, implementation uncommitted.

## Attempt 1 (implementation as handed over)

| Command | Result |
|---|---|
| `npm run verify` | pass, exit 0, 58.8 s wall. typecheck, lint (`--max-warnings=0`), prettier, jest, doctor (20/20), export check all pass |
| jest | 45 suites passed, 1046 tests passed, 0 failed (jest time 19.2 s) |
| `node harness/scripts/deps-check.mjs` | pass: "no denied dependencies" (0.04 s) |

## Independent checks (own calculation, not the module's)

A scratch script (outside the repo) parsed the §5.2 table from the spec and the hex literals from `tokens.ts`, and used its own WCAG formula.

- All 31 roles x 2 themes match §5.2: 0 mismatches. (The three `overlay.*` roles come from one shared constant and equal the spec's "same as light" values.)
- Spot-checked colours: `bg` `#FBF8FF`/`#17121F`, `reward` `#00687F`/`#67D3E8`, `sketch.earlier` `#4A4458`/`#CFC8DA`, `textDisabled` `#7F7792`/`#7B7290`, `overlay.earlier` `#7656CC`.
- Contrast: `text`/`bg` light 15.81 (spec 15.81); `textDisabled`/`surface` dark 3.68 (spec 3.68); `overlay.earlier`/`#C8C8C8` 3.16 (spec 3.16). Also `sketch.earlier` on `#A6A6A6` light 3.82 and on `#666666` dark 3.53, both as printed.
- Pressed tones (text at 12 % over fill, rounded): `#613BBD`/`#BDA5FE`, `#E4E4E7`/`#3B3446`, `#E1DDE7`/`#312C39`: all as in §5.2. Blend 0.65 white over black gives 166 (`#A6`); 0.60 black over white gives 102 (`#66`).

## Mutation checks (each reverted; files confirmed identical to the backup afterwards)

| Mutation | Observed |
|---|---|
| Delete `reward` from the dark palette in `tokens.ts` | `tsc --noEmit` fails: TS1360 "Property 'reward' is missing" at the `satisfies Palette`, plus TS2345; the runtime test in `tokens.test.ts` fails (2 tests) |
| `Palette` made optional (`?`) | before my additions, the existing type test had only 1 certain catch; after, `tsc -p tsconfig.test.json` reports 3 unused `@ts-expect-error` and the `noOptionalRole` check (see below) |
| `import React from 'react'` added to `tokens.ts` | `eslint` error: `'react' import is restricted ... (R-DS-39)` (`no-restricted-imports`) |
| ESLint block removed from `eslint.config.js` | `test/lint/tokens-purity.test.ts`: 10 of 13 fail, so the lint test is not vacuous |

## Test gap found and fixed

The existing `tokens.types.test.ts` case "palette missing a role" used `{ ...full, bg: undefined }`. That is rejected because `undefined` is not a `HexColor`, not because the key is missing; it would have kept passing if the type only forbade `undefined`. I added (test file only) cases that truly omit the key, via `Omit<Palette, 'bg'>` and `Omit<Palette, 'reward'>` (also as a `Theme.colors`), and a `noOptionalRole` check that no role is an optional key. They sit in a never-called function so they cost nothing at runtime. Mutation 2 above shows they fail when `Palette` is loosened. A first draft used top-level `declare const`, which threw at runtime under Jest; it failed `verify` (attempt 2 below) and was fixed.

## Attempt 2 (after test additions; first draft)

`npm run verify` failed: `FAIL src/ui/theme/tokens.types.test.ts: ReferenceError: withoutBg is not defined` (44 suites passed, 1 failed; 1045 tests). Cause: my `declare const` was evaluated at runtime. Fixed by using function parameters.

## Attempt 3 (final)

| Command | Result |
|---|---|
| `npm run verify` | pass, exit 0, 104 s wall (machine was busier than attempt 1) |
| jest | 45 suites passed, 1046 tests passed, 0 failed (jest time 39.4 s) |
| doctor | 20/20 |
| `node harness/scripts/deps-check.mjs` | pass: "no denied dependencies" |

The test count stays at 1046 because the added cases are compile-time checks inside the existing suite `tokens.types.test.ts`; they are verified by `npm run typecheck` (part of `verify`), not as separate Jest tests.

## Criteria map

| Criterion | Test |
|---|---|
| AC-DS-1 (formula against known values) | `src/ui/theme/color.test.ts` (`#767676` on white 4.54, black on white 21, threshold branch, properties) |
| AC-DS-1 / AC-PR-46 (every pair meets its minimum, incl. pressed and disabled) | `contrast.test.ts`: "every pair meets its minimum" (55 pairs x 2 themes), "matches §5.4" (rows, minima, printed values within 0.01), "pressed and disabled pairs of R-DS-8" |
| AC-DS-1 (every role in a pair or decorative) | `contrast.test.ts` "role coverage", incl. mutation check with a synthetic role |
| AC-DS-2 | `contrast.test.ts` "sketch on the dimmed photo": range `#A6A6A6`..`#FFFFFF` and `#000000`..`#666666`, 3:1 and luminance outside the range, `sketch.new`/paper, both on `surface`, property over any photo pixel |
| AC-DS-4 | `contrast.test.ts` "overlay on the scanned page" (3:1 on `#C8C8C8` and white, white halo, dark equals light); `lineStyle.test.ts` overlay halos |
| AC-DS-9 (`lineStyle` part) | `lineStyle.test.ts` (5 groups x 2 roles x 2 themes: 2x width, new >= 1.25x earlier, colours, halos) |
| R-DS-39 both themes define every role | `tokens.types.test.ts` (type level, strengthened here), `tokens.test.ts` (runtime keys, values vs §5.2) |
| No React import | `test/lint/tokens-purity.test.ts` (react, react-native, expo-*, `@/`, outside folder blocked; `./color` allowed; both files; not applied elsewhere) and `npm run lint` |
| `npm run verify` passes | attempt 3 |

Not checkable here and not in scope: AC-DS-3, AC-DS-7, AC-DS-8, AC-DS-10, AC-DS-16, the legend rendering of AC-DS-9 (later items). No Android emulator or iOS build is involved in this item.

## Judgement of the implementer's deviations

1. `photo.dimmedWorst`/`dimmedBest` instead of `OverBlack`/`OverWhite`: accepted. §5.4 names the rows "worst" and "best", and the black or white pixel is the worst case in opposite themes, so the plan's names would have meant different things per theme. `dimmedPhotoRange` still returns `overBlack`/`overWhite`. The order and the values are tested against the spec.
2. `DERIVED_INPUT_ROLES`: accepted. The plan (R3) already counted `sketch.scrim` as covered through the derived photo ends; this makes it an explicit one-entry list. Risk: a hand-kept list could hide an uncovered role, but it is one entry, the mutation check still reports a synthetic role, and a reviewer sees any growth.
3. `Object.isFrozen`: accepted, and better than the plan's strict-mode assignment test, which depends on strict mode. It checks `themes`, each theme, `colors` and `pressed`.
4. `@ts-expect-error` calls in a never-called function: accepted. They are type-checked by `tsc -p tsconfig.test.json` and cannot throw at runtime. Confirmed by mutation that they fire when the type is loosened. The same pattern is used by my additions.

Minor, no action required: the Jest line for the type test is one trivial assertion; the real checks run in `npm run typecheck`.

## Files I changed

- `src/ui/theme/tokens.types.test.ts` (test only: key-omission cases, `noOptionalRole`)
- `docs/cycles/LM-004/verify.md`

No production code was changed.


## Attempt 2 (after fix round 1)

Commands: `npm run verify` (lint, typecheck, Jest, doctor, export check) and `node harness/scripts/deps-check.mjs`.

| Check | Result |
|---|---|
| `npm run verify` | pass; Jest: 45 suites, 1055 tests passed; expo-doctor 20/20; Android export check passed |
| Theme and purity suites only | 6 suites, 330 tests passed |
| `deps-check.mjs` | no denied dependencies |

Fix-by-fix checks:

| Fix | Check | Result |
|---|---|---|
| R1 / S-2 | Independent snippet linted under both `tokens.ts` and `color.ts`: `./../screens/X` gives `no-restricted-imports`; `import { contrastRatio } from './color'` is clean. Test: `tokens-purity.test.ts` "a ./.. path" and "allows a same-folder relative import". | pass |
| R2 / S-1 | Independent snippets in both files: `import('react')` gives `no-restricted-syntax`; `require('react')` gives `no-restricted-syntax` (plus `no-require-imports`). Tests: "rejects a dynamic import" and "rejects require()". | pass |
| R4 | `photo.dimmedWorst` and `photo.dimmedBest` rows against the §5.4 values in both themes: `contrast.test.ts` "matches §5.4" (for example text on worst 6.83 / 4.9, on best 16.62 / 17.93) and "sketch on the dimmed photo". | pass |
| R7 | `color.test.ts`: `blendOver` throws `RangeError` for alpha outside [0, 1] or NaN; `toHex` throws `RangeError` for bad channels. | pass |
| R8 | `lineStyle.test.ts` "sketchWidth": frozen, and agrees with `lineStyle`. | pass |
| R3, R5, R6 | Covered by `tsc` and lint inside `npm run verify`. | pass |
| Type test | Mutation: `Palette` loosened to optional roles in `tokens.ts`. `tsc -p tsconfig.test.json` then reports 24 errors, including unused `@ts-expect-error` in `tokens.types.test.ts` (lines 8, 23, 26). File restored and confirmed identical to the backup. | pass (mutation caught) |

The temporary lint script and the backup were kept outside the repo. R9 is deferred to LM-045 by decision. No Android emulator or iOS build is involved.

Result: PASS
