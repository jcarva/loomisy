# Review: LM-004

`reviewer` and `security-reviewer` on the first implementation. Neither raised a blocking finding. One fix round applied every non-blocking fix except R9, which is deferred to LM-045.

## Findings

| ID | Severity | Category | Location | Scenario | Lead verification | Outcome |
|---|---|---|---|---|---|---|
| R1 / S-2 | non-blocking | correctness | `eslint.config.js` tokens block | The regex `^(?!\./)` let `./../screens/X` through, so the folder-only rule could be bypassed | Reviewer reproduced it by linting a snippet | fixed: any `..` segment is rejected; blocked test case added |
| R2 / S-1 | non-blocking | correctness | same block | `no-restricted-imports` does not see dynamic `import()`; `require()` was only a warning | Reviewer reproduced `import('react')` passing | fixed: `no-restricted-syntax` for `ImportExpression` and `require`; one blocked case each |
| R3 | non-blocking | simplification | `tokens.ts` | `PRESSED_OVERLAY_OPACITY` exported with no consumer | — | fixed: not exported |
| R4 | non-blocking | correctness | `tokens.ts` `resolveColor` | The worst dimmed-photo end was chosen from `theme.name`; the range was computed on every call | — | fixed: chosen from the scrim's luminance, computed only for `photo.*`; `themes` keys are tied to `name` by type |
| R5 | non-blocking | convention | `tokens.ts` | `as ColorRole[]` assertions | — | fixed: typed `Object.freeze<ColorRole[]>` |
| R6 | non-blocking | dod | `tokens.ts` `OVERLAY` spread | Extra keys from a spread escape `satisfies` | — | fixed: `OVERLAY` checked with `satisfies Pick<Palette, …>` |
| R7 | non-blocking | correctness | `color.ts` | `blendOver` and `toHex` accepted out-of-range input and produced invalid hex | — | fixed: `RangeError`; one test each |
| R8 | non-blocking | dod | `tokens.ts` | The plan named a `sketchWidth` export; the widths were private | — | fixed: frozen `sketchWidth` per group; test that it agrees with `lineStyle` |
| R9 | non-blocking | performance | `tokens.ts` `lineStyle` | Allocates new objects on every call | — | deferred to LM-045, the first per-frame caller |

Checked and fine:
- **Formulas:** the WCAG linearisation and contrast formula follow R-DS-10. Blend rounding follows R-DS-14. The pressed tones match the hex values in §5.2.
- **Typing and coverage:** `Palette` forces every role in both themes, and the tester's mutation checks confirm this. All 55 contrast pairs from §5.4 pass in both themes.
- **lineStyle:** widths and halos match R-DS-13 and R-DS-16.
- **ESLint layering:** LM-023's `import/no-restricted-paths` test-code zone still applies to these files, confirmed with `--print-config`.
- **Hygiene and scope:** no dependencies, no network, no copied code, no secrets or paths, no wording issues, and nothing that belongs to LM-042.

## Summary
Blocking found: 0
Blocking fixed: 0
Blocking waived: 0
Blocking open: 0
Non-blocking: 9
