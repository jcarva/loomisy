# Verification: LM-022

## Attempt 1 (2026-12-02)

Commands (in the worktree `feat-20-evaluation-score-core`):

- `npm run verify`: exit 0. Jest: 9 suites, 97 tests passed (8 suites / 96 tests in project `node`, including 56-key snapshot, score, placement, types, round). expo-doctor 20/20. Bundle export check passed.
- `npm run harness:check`: exit 0. 112 node:test tests passed; `validate-config` OK.
- Clean clone: `git ls-files -co --exclude-standard` copied to a scratch dir outside the repo, `npm ci` + `npm run verify`: exit 0, 9 suites / 97 tests passed, expo-doctor 20/20, export check passed.

### Criteria map

| Criterion | Test |
|---|---|
| AC-EV-1 (credit) | `score.test.ts` credit: d = 0, 0.06, 0.087, 0.105, 0.15, 0.3; Infinity; EPS ends; sweep; NaN/negative throw |
| AC-EV-2 (E1-E5) | `score.test.ts` worked examples: weighted Rc, raw S pinned, `scoreSummary` exact |
| AC-EV-3 (displayScore) | `score.test.ts` displayScore, exhaustive 0..100, `isPassed(s) === displayScore(s) >= PASS_MARK` |
| AC-EV-4 (boundary) | `score.test.ts` pass boundary: Pr 0.39 -> 70 passed (raw S exactly 69.5), Pr 0.38 -> 69 not passed |
| AC-EV-42 (snapshot) | `constants.test.ts`: `toStrictEqual` of all 56 constants against `SNAPSHOTS[EVALUATION_VERSION]`, recorded formula outputs, frozen, shares EPS |
| AC-EV-50 formula part | `placement.test.ts`: phi = 90 (and delta = 90), C = 0, R = 1: (1,0) -> (0,1) within 1e-9; clockwise check; similarity sweep |
| R-EV-29 invariants, R-EV-33 | `score.test.ts` grid (integer, 0..100, monotone, corners, bad inputs); `constants.test.ts` PASS_MARK multiple of 5 |
| R-EV-54 result type | `types.test.ts` (JSON round trip, `@ts-expect-error` cases via typecheck) |
| roundHalfUp | `math/round.test.ts` |
| Purity | `npm run lint` (inside verify) |

No criterion was uncovered; no test was added or changed by the tester.

### Independent checks

1. Constants vs spec section 17.2: all 56 values in `constants.ts` and in the snapshot table checked one by one against the spec table (including paired cells, units, and the rules naming TAU_IN/TAU_OUT, EXTRA_PENALTY, PASS_MARK, HEAD_MARGIN). Count is 56. Mismatches: none.
2. Spec numbers recomputed by hand: credit(0.087) = 0.063/0.09 = 0.7; E1 Rc 4.16/5 = 0.832, S = 83.2 x 0.975 = 81.12 -> 81, shown 80, pass; E2 Rc 2/3, S = 66.67 x 0.95 = 63.33 -> 63, 60, fail; E3 S = 75 x 0.92 = 69.0 -> 69, 65, fail; E4 Rc 2.8/4 = 0.70, S = 70 -> 70, pass; E5 S = 100 x 0.70 = 70 -> 70, pass; AC-EV-4: Pr 0.39 gives 100 x (1 - 0.5 x 0.61) = 69.5 -> 70 pass, Pr 0.38 gives 69.0 -> fail. The tests and snapshot assert exactly these.
3. placeOnPage by hand: phi = 90: Rot(90)(1,0) = (cos90, sin90) = (0,1). Combined: phi = 7, delta = -3 equals a 4 degree turn; q = (0.6, -0.8): x' = 0.6 cos4 + 0.8 sin4 = 0.65434, y' = 0.6 sin4 - 0.8 cos4 = -0.75620; p = (800 + 120 x 0.65434, 600 + 120 x -0.75620) = (878.521, 509.256), equal to the snapshot (878.5212330981434, 509.2563172846339).
4. Negative checks: PASS_MARK 70 -> 75: 8 tests failed (snapshot, boundary, examples). Formula `EXTRA_PENALTY` replaced by a literal 0.4 in `computeScore`: 7 tests failed. Both reverted from backups; md5 of `constants.ts` and `score.ts` identical to before, `git status` unchanged.
5. Clean clone: see above, pass.

### Can only be checked in CI

The `harness` and `pr-check` GitHub checks (signed-commit and PR-body rules) and the same `npm run verify` on the CI runner. No Android emulator or iOS flow applies to this item (pure domain code).

### Notes

- While running the clean-clone check, one `npm ci` was run by mistake in the main checkout (a failed `cd`); it reinstalled `node_modules` from the lockfile there. `git status` of the main checkout is clean; no tracked file changed.
- The snapshot cannot detect an in-place edit of entry 1 together with `constants.ts`; review must check that (stated in the plan).

## Fix round 1 (2026-12-02)

Base now `origin/main` 03f622c (includes the dependency denylist). Changes re-verified: `round.test.ts` (4 roundHalfUp edge cases), `score.ts` (`assertScore`, `isPassed` validates, `scoreSummary` returns `Pick<ScoredResult, ...>`), `score.test.ts` (`isPassed` throws on NaN, 70.2, -1, 101), `types.ts` (LineRole comment), `constants.test.ts` (optional output groups, append-only header).

- `node harness/scripts/deps-check.mjs`: exit 0, no denied dependencies.
- `npm run verify`: exit 0. Jest 9 suites, 102 tests passed (was 97). expo-doctor 20/20. Bundle export check passed.
- `npm run harness:check`: exit 0. 118 node:test tests passed; `validate-config` OK (35 rule IDs covered).
- Clean clone (PR files only via `git ls-files -co --exclude-standard`, scratch dir outside the repo, `npm ci` + `npm run verify`): exit 0, 9 suites, 102 tests passed, expo-doctor 20/20, export check passed.
- Criteria map unchanged; the new `isPassed` and roundHalfUp cases add coverage to R-EV-30 and R-EV-29. CI-only items unchanged.

Result: PASS
