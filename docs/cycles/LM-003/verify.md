# Verification: LM-003

Tester, 2026-12-02. Worktree `feat/22-translations`, uncommitted changes on top of `main` 03f622c. No production code and no tests were changed by the tester; the existing suite already covers every criterion.

## Attempt 1

### Commands

| Command | Result |
|---|---|
| `node harness/scripts/deps-check.mjs` | pass: "no denied dependencies" |
| `npm run verify` (typecheck x2, lint `--max-warnings=0`, prettier, jest, `expo-doctor`, export) | pass, exit 0 |
| Jest total | 12 suites, 429 tests, 0 failed (`node` project 396, `app` project 33) |
| `expo-doctor` | 20/20 checks passed |
| `npm run test:export` | Android Hermes bundle built, "Bundle export check passed" (the i18n code is not imported by `app/` yet, so it is not in the bundle) |
| `npm run harness:check` | pass: 118 harness tests, `validate-config` 7 agents, 35 rule IDs, 126 docs |

### Criteria map

| Criterion | Test |
|---|---|
| AC-PR-54 (product keys exist, <= 120, plural forms, no HONEST/DARK) | `test/i18n/texts.test.ts` "AC-PR-54"; limits, plurals, bans in `test/i18n/textRules.test.ts` |
| AC-CX-14 (complexity, <= 100, no C08) | `texts.test.ts` "AC-CX-14" |
| AC-GM-25 (gamification keys, plural forms, <= 100, no C08/DARK; `points.option` exempt) | `texts.test.ts` "AC-GM-25"; exemption in `textRules.test.ts` "exempts gamification.points.option" |
| AC-EV-43 (evaluation keys incl. 10 reject reasons, <= 120, no EVAL) | `texts.test.ts` "AC-EV-43" |
| AC-CP-39 (capture keys + 9 `construction.reject.*`, <= 120, `howItWorks` <= 180 and names "machine-learning" and "fixed rules") | `texts.test.ts` "AC-CP-39"; `textRules.test.ts` "holds capture.howItWorks alone to 180" and "requires capture.howItWorks to name the models and the rules" |
| AC-17 / R-ST-4 / R-ST-6 (10 titles, 10 instructions <= 140, 22 line names <= 45, lower-case) | `texts.test.ts` "AC-17, R-ST-4, R-ST-6"; format fixtures in `textRules.test.ts` |
| AC-PV-11, key part (privacy keys, <= 120, one/other for `deleteAll.count` and `.progress`, no HONEST/DARK/CLAIMS) | `texts.test.ts` "AC-PV-11 (key part)" |
| Backlog: "fails when a key exceeds its limit, lacks a plural form or matches a banned pattern (one failing fixture each)" | `textRules.test.ts`: limit boundary and +1 for every namespace, `plural-missing` / `plural-incomplete` fixtures, `banned` fixtures for R-PR-67, R-CP-60, AC-GM-25, AC-EV-43, R-PV-37, AC-PV-11, AC-17, plus word-boundary allowed cases |
| No new wording, no missing key | `texts.test.ts` set equality with `expectedKeys.ts` per namespace, "no key outside the expected sets"; `specParity.test.ts` (291 entries, each verbatim in its spec) |
| R-PR-4 list formatting, plural selection, number helper, region, polyfill path, `Intl.PluralRules` removed, React wiring, locale adapter, typed keys | `src/i18n/createI18n.test.tsx`, `findings.test.ts`, `format.test.ts`, `formatLocale.test.ts`, `src/platform/locale.test.ts`; typed keys by `npm run typecheck` |

### Independent checks

1. **Spec parity by hand.** I compared the JSON value with the spec cell, character for character (apostrophes, `·`, `×`, `{placeholders}`, full stops), for 41 entries over all seven namespaces: all 4 `product.home.allDrawings` forms, `progress.total` (2), `progress.finishedCount` (2), `drawing.finished` (2), `rating.base` (2), `gamification.points.earned` (2), `streak.current` (2), `streak.longest` (2), `streak.restart` (2), `points.option`, `privacy.deleteAll.count` (2), `.progress` (2), `capture.howItWorks`, `construction.line.side.oval.l/r`, `side.earLine.l/r`, `ball.outline`, stages `ball` and `sidePlane` (title and instruction), `evaluation.find.higher/smaller/right`, `evaluation.note.drewAhead`, `evaluation.reject.LOW_CONTRAST`, `product.common.done`, `product.welcome.body`. All identical. Line sides follow R-ST-6 (`.l` reads "on the right"). Result: no difference.
2. **Key counts** (own script over the JSON files): product 115 entries / 109 keys; capture 23/23; construction 51/51; complexity 8/8; gamification 19/15; evaluation 28/28; privacy 47/45. Total 291 entries / 279 keys, equal to the plan's table and to the set the tests enforce.
3. **Spec amendments.** capture R-CP-60 and AC-CP-39: only `capture.howItWorks` may reach 180 (rule `capture.howItWorks` in `textRules.ts` has limit 180, and it is checked before `capture.*` at 120; the test shows 120 for every other capture text). The actual text is 175 characters. gamification R-GM-41 and AC-GM-25: only `gamification.points.option` is in `PLURAL_EXEMPT`, with the spec's reason; every other `gamification.*` count key still needs `_one` and `_other` (fixture in `textRules.test.ts`). Both match the amended spec text exactly.
4. **Negative checks** on the real English files (each then reverted):
   - `product.common.ok` set to 121 characters: `texts.test.ts` (AC-PR-54 and the whole-file check) failed with violation `limit` "121 characters, limit 120 (product.*)"; specParity also failed. 3 failures.
   - `product.progress.total_one` deleted: violation `plural-incomplete` (texts test), plus createI18n plural tests failed ("1 points in total"). 3 failures.
   - "Smart " prefixed to `gamification.points.earned_one`: violation `banned` (C08) in AC-GM-25 and specParity failed. 3 failures.
   - `Google's` changed to a curly apostrophe in `capture.howItWorks`: only `specParity` `capture.howItWorks` failed (1 failure).
   - After the reverts, a checksum of every file under `src/`, `test/`, `docs/`, `jest.config.js`, `package.json` equals the one taken before (no difference).
5. **Clean copy.** The exact file set of the PR (`git ls-files -c -o --exclude-standard`, 217 files) was copied to a scratch directory outside the repo; `npm ci` succeeded and `npm run verify` exited 0 (12 suites, 429 tests, expo-doctor 20/20, export check passed). `npm ci` printed one warning about `@parcel/watcher` install scripts (no failure).

### Observations (no failure)

- The plan lists R-ST-6's upper-casing of a leading `{line}` as not done; the branch implements it (`src/i18n/postProcessors.ts`, tests in `src/i18n/findings.test.ts`). The lead should confirm this is wanted in this PR.
- The array formatter route is used: `formatter.ts` formats a string array as a locale list, so callers pass the translated names to `{lines}` (tested in `findings.test.ts`).
- `jest.config.js` and `tsconfig.test.json` changed (ESM allow-list for `@formatjs`, the d.ts include); no change under `app/`, `src/domain/`, `src/ui/`, `eslint.config.js` or `app.json`.

### Only a phone can check

- Hermes on the device: one plural (`product.progress.total` with 1 and 2), one list (`{lines}` with 2 and 3 names) and one number (a multiplier such as 1.4) must be checked when LM-042 wires `initAppI18n` into `app/_layout.tsx`. Jest runs on Node's Intl, not Hermes.
- `expo-localization` is native: the next development build must be rebuilt (CI/cloud build, not run here). No Maestro flow exists for this item (no screen).
- Android 11 unit-style `Intl.NumberFormat` (`formatLength`) is first checked by the first screen that shows a size.
Attempt 1 verdict: PASS (superseded by the final verdict below).

## Fix round 1

Re-run on the same worktree after the base moved to `main` 48fc61c. Changes under test: `privacy.intro.scanner` ("... like phone model and errors. Google says never your images.", in `privacy.json` and in `docs/specs/privacy.md`), spec parity by position for " / " rows, a new R-ST-6 side-name suite, a loud failure when the `jest.config.js` transform replace does nothing, three new failing fixtures (R-PV-37 dark on privacy, C08 on a line name and on a stage title), polyfill output compared with native Intl for en-US/en-GB/en-DE, a raw-text duplicate-key scan, an `initAppI18n` test, the identity map removed.

### Commands

| Command | Result |
|---|---|
| `node harness/scripts/deps-check.mjs` | pass: "no denied dependencies" |
| `npm run verify` | pass, exit 0: 18 suites, 494 tests, 0 failed (`node` project 459, `app` project 35); typecheck, lint, prettier, `expo-doctor` 20/20 and the export check all pass |
| `npm run harness:check` | pass: 118 harness tests; `validate-config` 7 agents, 35 rule IDs, 133 docs |

Test count went from 429 to 494 (65 new cases, mostly the per-position parity and side-name cases).

### Checks

- **Spec wording.** `privacy.intro.scanner` in the JSON and in `docs/specs/privacy.md` line 194 are identical: "Google's page scanner sends Google usage data, like phone model and errors. Google says never your images." Spec parity passes for it.
- **Negative check, swapped sides.** `construction.line.eye.l` and `.r` values swapped: 4 failures, namely the spec-parity cases for both keys and the R-ST-6 side-name cases "construction.line.eye.l is on the right of the photo" and "construction.line.eye.r is on the left of the photo".
- **Negative check, duplicate key.** `"construction.line.eye.l"` repeated inside `construction.json` (2 occurrences in the file): exactly 1 failure, "has no key twice inside one file (scanned in the raw text, where JSON.parse would hide it)". Every other test stayed green, so only the new guard catches it.
- **Revert.** After both injections the locale files were restored; a checksum of every file under `src/`, `test/`, `docs/`, `jest.config.js` and `package.json` equals the one taken before (no difference).
- **Clean copy.** The exact PR file set (`git ls-files -c -o --exclude-standard`, 238 files) was copied to a scratch directory outside the repo; `npm ci` succeeded and `npm run verify` exited 0 (18 suites, 494 tests, `expo-doctor` 20/20, export check passed).

### Only a phone can check

Unchanged from attempt 1: one plural, one list and one number on Hermes when LM-042 wires `initAppI18n`; the dev-build rebuild for `expo-localization`; Android 11 unit-style number formatting. No Maestro flow for this item.

Result: PASS
