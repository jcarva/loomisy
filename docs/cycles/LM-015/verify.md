# Verification: LM-015

<!-- tester: commands, results and counts per attempt; the last line is the verdict -->

Spec: `docs/specs/domain-construction.md` §7 (R-STEP-1…R-STEP-4), R-OUT-6, AC-13…AC-16, AC-18 (step part). Plan: `plan.md`, readings I-1…I-7.

## Attempt 1

### Commands

| Command | Result |
|---|---|
| `npx jest --ci src/domain/construction/steps src/domain/construction/stepsAcceptance` | pass, 2 suites, 54 tests |
| `npm run verify` (typecheck, lint, format:check, `jest --ci`, doctor, export check) | pass, 78 suites, 1529 tests, 20/20 doctor checks, Hermes bundle export check passed |

`tsconfig.json` was not rewritten by Expo (the working tree shows no change to it).

### Criteria map

| Criterion | Test (in `src/domain/construction/`) |
|---|---|
| AC-13 | `stepsAcceptance.test.ts` > "AC-13: the table": for each N 3 to 10, N steps, stage IDs in order and once, contiguous numbers, equal to an independent literal copy of the R-STEP-1 table (also checked by hand against the spec table); N to N+1 refines with exactly one group split in two |
| AC-14 | `stepsAcceptance.test.ts` > "AC-14: N = 6" |
| AC-15 | `stepsAcceptance.test.ts` > "AC-15" (front and turned pose, every N: target(k) = target(k-1) + new(k) as array and set, new lines pairwise disjoint) and inside the AC-18 property |
| AC-16 | `stepsAcceptance.test.ts` > "AC-16" (front, turned, 100-run property: `toStrictEqual`, identical JSON, concatenated new lines equal the present lines for every N) |
| AC-18 (step part) | `stepsAcceptance.test.ts` > "AC-18 (step part)" (300 runs, both modes, clamped extremes: every step has at least one new line and each is present) |
| R-STEP-4, I-2 | `steps.test.ts` > "planSteps guards" (2, 11, 0, -1, 6.5, NaN, ±Infinity throw; 3 and 10 pass) |
| I-3 | `steps.test.ts` > "planSteps stage guard" |
| R-STEP-1 | `steps.test.ts` > "STEP_TABLE" (keys, frozen) |
| R-STEP-3, R-OUT-6, R-OUT-10, I-1 | `steps.test.ts` > "planSteps keys" (keys per stage in order, property order, JSON round trip, index 1..N) |
| R-OUT-4 | `steps.test.ts` > "absent lines stay out" |
| R-DET-1, I-6 | `steps.test.ts` > "purity", "empty stage" |

### Independent checks (mutations of `steps.ts`)

Each mutation was applied to `steps.ts` alone, then the two step suites were run. The file was restored from a saved copy after each and compared byte for byte at the end.

| Mutation | Tests failing |
|---|---|
| N = 6 row: `[9] [10]` merged to `[9 10]` | 6 |
| N = 8 row: `[3 4]` to `[3]`, `[4 5 6]` | 2 |
| N = 3 row: `[5 6 7 8] [9 10]` to `[5 6 7] [8 9 10]` | 2 |
| Targets not cumulative (`target = new lines only`) | 3 |
| N = 2 allowed (`n < 2`) | 1 |
| N = 11 allowed (`n > 11`) | 1 |
| Non-integer check removed (6.5) | 2 |
| `index` 0-based | 1 |
| New lines not collected (variable renamed, so empty) | 40 |
| `targetLineIds` drops its last line | 3 |
| Stage guard disabled | 4 |
| `titleKeys` taken from the instruction keys | 10 |
| `instructionKeys` reversed | 8 |
| `targetLineIds: target` without a copy | 0 (equivalent mutant: `target` is reassigned to a fresh array at every step, so no two steps share an array) |

Every non-equivalent mutation is caught. No test needed to be added.

### Only checkable in CI

Nothing: the item is pure domain code with no UI. CI repeats `npm run verify` and the dependency denylist.

### Failures

None.

Result: PASS

## Attempt 2 (after fix round 1: R1, R2, R3/S-1, R4)

### Mutation re-run

Each mutation was applied to `steps.ts` (or, for the yaw test, to `steps.test.ts`) alone, then `steps.test.ts` and `stepsAcceptance.test.ts` were run (54 tests, all passing unmutated). Both files were restored from saved copies and compared byte for byte at the end.

| Mutation | Result |
|---|---|
| N = 6 row: `[9] [10]` merged to `[9 10]` | 6 failing |
| N = 8 row: `[3 4]`/`[5 6]` regrouped to `[3]`, `[4 5 6]` | 3 failing |
| Targets not cumulative (`[...newLineIds]` only) | 3 failing |
| N = 2 allowed (`n < 2`) | 1 failing |
| A step sharing its target array with the previous step (`targetLineIds = previous.targetLineIds.concat(...)`, first step uses `newLineIds` itself) | 1 failing, so the old equivalent mutant is now killable |
| `newLineIds` rebuilt by an empty-slice concat (extra probe) | 0 failing: semantically equivalent (the concat of an empty array adds nothing), not a real mutant |
| Unfreeze the inner `row` groups (`row` returns the plain array) | 1 failing (the frozen-table test) |
| Yaw +30 test: far-side `l` lines swapped for `r` | 1 failing (the `r` lines are present, so "not present" fails) |

Every non-equivalent mutation is caught. No test was added in this attempt.

### Commands and results

| Command | Result |
|---|---|
| `npm run verify` (typecheck, lint, format:check, test --ci, doctor, test:export) | exit 0; 78 suites, 1529 tests passed; expo-doctor 20/20; bundle export check passed |

### Only checkable in CI

Nothing: pure domain code with no UI. CI repeats `npm run verify` and the dependency denylist.

### Failures

None.

Result: PASS
