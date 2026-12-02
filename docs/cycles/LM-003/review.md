# Review: LM-003

`reviewer` and `security-reviewer` on the first implementation; one fix round for non-blocking findings and a user wording decision. No blocking finding was raised.

## Findings

| ID | Severity | Category | Location | Scenario | Lead verification | Outcome |
|---|---|---|---|---|---|---|
| R1 | non-blocking | correctness | `test/i18n/specParity.test.ts` | Swapping `.l`/`.r` line names (or the order in a " / " shorthand row) passed every test; only a hand check guarded R-ST-6 | — | fixed: positional parity for shorthand rows; a suite pins `.l` → "on the right", `.r` → "on the left"; the tester's swap injection fails 4 tests |
| R2 | non-blocking | correctness | `specParity.test.ts` | Stage-row match broke on aligned table columns | — | fixed: whitespace-tolerant regex |
| R3 | non-blocking | correctness | `jest.config.js` | A jest-expo update could make the transform patch a silent no-op | — | fixed: throws if the pattern did not change |
| R4 | non-blocking | dod | `textRules.test.ts` | No failing fixture for R-PV-37's dark words on privacy keys, or C08 on line names and stage titles | — | fixed: three fixtures |
| R5 | non-blocking | correctness | `src/i18n/format.test.ts` | en-150 polyfill data never exercised | — | fixed: en-US/en-GB/en-DE compared with native output |
| R6 | non-blocking | dod | `texts.test.ts` | "No key twice" could not see duplicates inside one file | — | fixed: raw-text scan; the tester's duplicate injection fails it |
| R7 | non-blocking | dod | `createI18n.ts` | `initAppI18n` untested | — | fixed: GB / US / gb / null cases |
| R8 | non-blocking | simplification | `findings.test.ts` | Identity map | — | fixed |
| S1 | non-blocking | wording | `privacy.intro.scanner` | "Never your images." promised something about Google's code we can't check; the detailed screen attributes it to Google | Confirmed against privacy.md:194 | fixed by the user's decision (2026-12-02): "Google says never your images." in the English file and the privacy spec |
| S2 | info | dependency | `npm audit` | 20 moderate advisories, same as main; none from the new packages | — | accepted (dev and build tooling) |
| S3 | info | security | `createI18n.ts` | `escapeValue: false` is safe in React Native; a later `Trans` must only use bundled texts | — | noted for later UI items |
| S4 | info | dependency | i18next engines | Requires Node 22+ | CI uses `.nvmrc` 26 | no action |

Lead scope decision recorded: the R-ST-6 capitalisation post-processor is part of LM-003. Spec amendments in this PR (user, 2026-12-02): capture R-CP-60 / AC-CP-39 (180 characters for `capture.howItWorks`), gamification R-GM-41 / AC-GM-25 (`points.option` plural exemption), privacy `privacy.intro.scanner`.

## Summary
Blocking found: 0
Blocking fixed: 0
Blocking waived: 0
Blocking open: 0
Non-blocking: 12
