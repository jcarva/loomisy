# Verification: LM-016

<!-- tester: commands, results and counts per attempt; the last line is the verdict -->

## Attempt 1 (2026-12-03, tester)

### Commands

| Command | Result |
|---|---|
| `npx jest src/domain/complexity src/domain/math src/domain/construction --ci` (before the tester's file) | pass: 26 suites, 363 tests. The construction reference and determinism tests pass with `lines.test.ts` changed only by removing the four `roundTo` assertions (moved to `round.test.ts`) |
| `npm run verify` (final, with the tester's file) | pass, exit 0. Jest 82 suites, 1578 tests. `expo-doctor` 20/20. Bundle export check passed. About 6m30 wall clock |

Typecheck (app and test projects), lint with `--max-warnings=0`, format check, Jest, `expo-doctor` and the export check are all inside `verify`. `tsconfig.json` was not rewritten (no diff).

### Tests added by the tester

`src/domain/complexity/rounding.test.ts` (12 tests). The first mutation round showed four gaps that the existing tests did not pin:

- R-CX-9 rounding: every worked example has an integer or low-fraction score, so replacing `roundHalfUp` by `Math.floor` or `Math.round` passed. New: yaw 5 gives 5.56 and score 6; yaw 0.45, 2.25, 3.15, 25.65, 35.55 and 40.05 land on an exact half (the float sits just below it for the last four) and score 1, 3, 4, 29, 40 and 45; base points for scores 4 and 6.
- R-CX-17 EPS tolerance of the threshold: a contribution of `3 - EPS/2` counts, `3 - 2·EPS` does not.
- R-CX-17 EPS tolerance of the tie: turn and roll tied within EPS keep the fixed order, beyond EPS the larger comes first. The earlier tie test used a turn/tilt/roll mix whose result is the same with or without the tolerance.

### Independent mutation checks

Each mutation was applied to a copy, `npx jest src/domain/complexity src/domain/math --ci` run (108 tests before the tester's file, 120 after), and the file restored and compared byte for byte with the saved original. "Killed" names the first failing test.

| Mutation | Result |
|---|---|
| `W_TURN` 0.5 to 0.51, `W_TILT` 0.3 to 0.31, `W_ROLL` and `W_COMBINED` 0.1 to 0.11 | killed (5 to 15 failures each): worked examples, AC-CX-12 weights sum, constants snapshot |
| `TIER_EASY_MAX` 33 to 32 and 34, `TIER_MEDIUM_MAX` 66 to 65 and 67 | killed: AC-CX-9 tier edges, AC-CX-2 examples, snapshot |
| `BASE_MIN` 10 to 11, `BASE_MAX` 30 to 31 | killed (9 and 16 failures) |
| `REASON_MIN_CONTRIBUTION` 3 to 3.01 | killed: AC-CX-18 (turn 2.7), snapshot |
| Constant changed without a version bump (every constant row above) | killed by `matches the snapshot of this version (a changed value needs a version bump)` |
| `COMPLEXITY_VERSION` 1 to 2 with no snapshot entry | killed: `has a positive integer version with a snapshot entry`, snapshot |
| `chooseReasons` tie order: roll first | killed (4 failures, AC-CX-19 to AC-CX-21 order) |
| `chooseReasons` tie comparison `>` to `>=` | killed (3 failures) |
| `chooseReasons` tie without EPS | survived the original tests; killed by the new tie test |
| `chooseReasons` threshold without EPS | survived the original tests; killed by the new threshold test |
| `chooseReasons` order turn/tilt swapped | survived in attempt 1. Not equivalent, as first recorded: with a larger roll taken first, a turn/tilt tie yields `turn`+`roll` or `tilt`+`roll` depending on the order. Killed in attempt 2 by the new tie tests (see below) |
| `combined` rule removed or changed | killed (12 failures) |
| `none` reason disabled | killed (5 failures) |
| `roundTo` without the -0 normalisation (`src/domain/math/round.ts`) | killed: `R-OUT-9: roundTo turns -0 into 0` |
| `Math.abs` removed from yaw, pitch or roll | killed (8 to 9 failures each): symmetry, AC-CX-3 |
| Combined factor `turn * tilt` to `turn + tilt` | killed (13 failures) |
| Guard: `> limit + EPS` to `> limit` | killed (3 failures: AC-CX-4 boundary poses) |
| Guard message prints the value | killed (6 failures: AC-CX-11, "without printing the value") |
| Guard `isFinite` to `isNaN` | survives: equivalent, an infinite angle still fails the range check |
| Score: `roundHalfUp` to `Math.floor` | survived the original tests; killed by the new rounding tests (7 failures) |
| Score: `roundHalfUp` to `Math.round` | survived the original tests; killed by the new exact-half tests (4 failures) |
| Base points: `roundHalfUp` to `Math.round` | survives: equivalent, the spec notes `score / 5` never meets a half |
| Score clamp (min/max) removed, `clamp01` removed from the turn factor | survive: defence in depth. The guard admits at most `limit + EPS`, so the unclamped value rounds to the same score and the same 4-decimal factor |
| Tier `<=` to `<` (easy and medium) | killed: AC-CX-9 |
| Output rounding scale of `value` (1e4 to 1e3) and `contribution` (100 to 10) | killed (3 failures each): R-CX-12 output rounding, snapshot |
| `version` field hard-coded to 1 | survives: equivalent while the constant is 1 |
| `tierKey` and `labelKey` prefix or shape changed | killed (2 failures each): AC-CX-14 key check, AC-CX-1, R-CX-12 |
| `base_formula`: `roundHalfUp` to `Math.floor` | killed (2 failures) |
| Import from outside `src/domain` (`'../../i18n'`) added to `rate.ts` | killed by `npx eslint` (AC-CX-15): `import/no-unresolved` error plus the unused import. The jest file `test/lint/domain-purity.test.ts` lints virtual fixtures, so it does not see this edit; the real-source check is `npm run lint` inside `verify` |

The mutation round that found the gaps was run before the new file was added; the five rows marked "killed by the new" were re-run after it.

### Acceptance criteria map

| Criterion | Tests |
|---|---|
| AC-CX-1 front view | `rate.test.ts` AC-CX-1 |
| AC-CX-2 worked examples | `rate.test.ts` AC-CX-2 (nine poses: score, tier, base points, reasons, factor values) |
| AC-CX-3 limits, signs | `rate.test.ts` AC-CX-3 |
| AC-CX-4 boundary and beyond by EPS | `rate.test.ts` AC-CX-4 |
| AC-CX-5 symmetry | `rate.test.ts`, `rate.property.test.ts` |
| AC-CX-6 monotonic | `rate.property.test.ts` |
| AC-CX-7 ranges, JSON | `rate.property.test.ts` |
| AC-CX-8 other fields ignored | `rate.test.ts`, `rate.property.test.ts` |
| AC-CX-9 tier edges | `rate.test.ts` AC-CX-9; the new `rounding.test.ts` pins the rounding behind it |
| AC-CX-10 deterministic | `rate.test.ts` |
| AC-CX-11 invalid input | `rate.test.ts` AC-CX-11 (NaN, infinities, beyond the limit by 1e-6, no value in the message) |
| AC-CX-12 weights | `constants.test.ts` |
| AC-CX-14 keys and texts | `keys.test.ts`, existing `test/i18n/` text rules |
| AC-CX-15 domain purity | `npm run lint` (zero warnings) and the real-source mutation above |
| AC-CX-17 version and snapshot | `constants.test.ts` (snapshot, version has an entry, outputs reproduced, negative check) |
| AC-CX-18, 19, 20, 21 reasons | `rate.test.ts`; EPS tolerances in `rounding.test.ts` |
| R-CX-3 against `construct` | `construct.test.ts` |
| `roundTo` move | `round.test.ts` (four R-OUT-9 assertions); construction suites unchanged and green |

Out of scope, not tested here: AC-CX-13 (LM-032), AC-CX-16 (LM-050).

### CI-only checks

None. The item is pure domain code with no UI, native or flow change, so no Android emulator flow or iOS build applies.

### Failures

None in the final run. The only failing results were the deliberate mutations above.

## Attempt 2 (tester)

Fix round 1: `rate.ts` simplification (R4, no behaviour change), new tie and AC-CX-20 tests (R1, R2), exact error messages (S1, S2), mirror property split in two (R3), `construct.test.ts` imports the limits (R5).

### Commands

| Command | Result |
|---|---|
| `npm run verify` (run directly, output to a file, no pipe) | pass, exit 0. Jest 82 suites, 1581 tests (attempt 1: 1578). `expo-doctor` 20/20. Bundle export check passed |

`tsconfig.json` is byte-identical to its state before the run. `constants.ts` and `constants.test.ts` were not modified by the fix round, so the COMPLEXITY_CONSTANTS snapshot is unchanged and still passes. The worked examples (AC-CX-2) pass with the same expected values.

### Mutation checks of the new tests

Each mutation was applied to `rate.ts`, `npx jest src/domain/complexity --ci` run (106 tests), then the file restored and compared byte for byte with the saved copy.

| Mutation | Result |
|---|---|
| Candidate order roll first | killed (5 failures): AC-CX-19 to AC-CX-21 tie tests (yaw 9, roll 20 and the negated pair), `puts tilt before roll on a tie`, the three-way EPS tie, the EPS turn/roll tie |
| Candidate order tilt before turn | killed (2 failures): `puts turn before tilt on a tie, after a larger roll`, `rates a turn and tilt tie below a larger roll from real angles`. This is the mutant attempt 1 wrongly called equivalent |
| Mirror broken: `Math.abs` removed from yaw | killed: tie test (yaw -9), AC-CX-2, AC-CX-3 |
| Mirror broken: `Math.abs` removed from roll | killed: tie test (yaw -9, roll -20), AC-CX-3, `AC-CX-5: mirror property` (yaw and roll) |
| Mirror broken: `Math.abs` removed from pitch | killed: AC-CX-2, AC-CX-3, `AC-CX-5: mirror property` (negated pitch). Both halves of the split property are shown to bite |
| Message `is outside the accepted range` changed | killed (6 failures, one per field and sign) |
| Message `is not a finite number` changed | killed (3 failures: NaN, Infinity, -Infinity) |

### Criteria map

| Criterion | Test | Result |
|---|---|---|
| AC-CX-1 front view | `rate.test.ts` AC-CX-1 | pass |
| AC-CX-2 worked examples | `rate.test.ts` AC-CX-2 | pass |
| AC-CX-3 limits, signs | `rate.test.ts` AC-CX-3 | pass |
| AC-CX-4 boundary, beyond by EPS | `rate.test.ts` AC-CX-4 | pass |
| AC-CX-5 symmetry | `rate.test.ts`; `rate.property.test.ts` (two properties: yaw and roll mirrored, pitch negated) | pass |
| AC-CX-6, 7, 8 monotonic, ranges, other fields ignored | `rate.property.test.ts`, `rate.test.ts` | pass |
| AC-CX-9 tier edges | `rate.test.ts`, `rounding.test.ts` | pass |
| AC-CX-10 deterministic | `rate.test.ts` | pass |
| AC-CX-11 invalid input, exact messages | `rate.test.ts` AC-CX-11 | pass |
| AC-CX-12 weights | `constants.test.ts` | pass |
| AC-CX-14 keys and texts | `keys.test.ts`, `test/i18n/` | pass |
| AC-CX-15 domain purity | lint inside `npm run verify` | pass |
| AC-CX-17 version and snapshot | `constants.test.ts` | pass |
| AC-CX-18 to AC-CX-21 reasons, tie order | `rate.test.ts` (including the new roll-first and turn-before-tilt ties, AC-CX-20 with (9, 20) and (-9, -20)), `rounding.test.ts` | pass |
| R-CX-3 against `construct` | `construct.test.ts` (limits imported) | pass |
| `roundTo` move | `round.test.ts`, construction suites | pass |

AC-CX-13 (LM-032) and AC-CX-16 (LM-050) are out of scope. No CI-only checks apply (pure domain code).

### Failures

None. Every deliberate mutant above was reverted.

Result: PASS
