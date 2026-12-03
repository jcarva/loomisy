# Verification: LM-014

Spec: `docs/specs/domain-construction.md` as amended 2026-12-02 (R-MOD-8, R-OUT-4, AC-18(c)). Plan: `plan.md` with readings I-1…I-16.

## Attempt 1

### Commands

| Command | Result |
|---|---|
| `npm run verify` (typecheck, lint, format:check, `jest --ci`, doctor, export check) | pass, 47 suites, 851 tests, 20/20 doctor checks, Hermes export passed; 61 s wall time on the second run (73 s on the first, cold) |
| `node harness/scripts/deps-check.mjs` | pass: no denied dependencies |

The first `npm run verify` ran 849 tests. The tester then added 2 tests (below), and the second run has 851. Both runs passed.

`constructAcceptance.test.ts` (34 tests after the addition) takes about 12.6 s on an idle machine. Six seeded property runs (200, 200, 300, 200, 300, 300 runs) dominate it. The runs are seeded, so every run covers the same cases. Cutting the AC-2 and AC-8 counts to about 100 would save roughly 2 s and keep the boundary and explicit cases. It would halve the pose x frame x proportion coverage of the two properties that carry the most geometry. Recommendation: leave as is. The suite is the largest contributor to the Jest time but not to the 61 s of `verify`, which is mostly the export check and type/lint passes.

### Independent checks

| Check | Method | Result |
|---|---|---|
| Fixture tolerance (R-DET-2) | In `yaw30-pitch10.json`, `ball.outline` `segments[0][1].x` changed 839.82 to 839.85 (0.03 px) | `reference.test.ts` fails: `yaw30-pitch10: ball.outline segments[0][1].x: stored 839.85, got 839.82 (tolerance 0.02)`. Changed to 839.83 (0.01 px) it passes. Fixture restored byte for byte (`cmp`). |
| `UPDATE_GOLDENS` under CI | `CI=1 UPDATE_GOLDENS=1 npx jest src/domain/construction/reference.test.ts` | Throws "Refusing to rewrite reference fixtures when CI is set."; no fixture file changed. |
| Appendix B, by hand | `yaw30-pitch10` (c = (540, 720), r = 300, roll 0, `Rot = Rx(-10) Ry(30)`). `browLine.side.r` ends (-d, 0, +-2/3), d = sqrt(5)/3 = 0.745356: Ry gives x' = -0.312164, z' = 0.950028, so y = sin 10 * 0.950028 = 0.164971, image (540 + 300 x', 720 - 300 y) = (446.35, 670.51). The other end: x' = -0.978830, z' = -0.204672, y = -0.035540, image (246.35, 730.66). `centre.face` B = (0, 0, 1): x' = 0.5, y = 0.150384, image (690, 674.88). `ball.outline` point at 2 deg: 540 + 300 cos 2 deg = 839.82. | All match the stored fixture to 0.01 px. |
| AC-17 key test | (a) removed `construction.stage.eyes.title` from the English file; (b) changed the `instructionKey` template in `stages.ts` | (a) 2 tests fail (the set-equality test, naming the key); (b) 3 tests fail. Both reverted; `stages.ts` identical to the backup, English file restored. |

### Criteria map

| Criterion | Test (all in `src/domain/construction/` unless noted) |
|---|---|
| AC-2 | `constructAcceptance.test.ts` > "AC-2: front view" (unit and 200-run property: vertical centre lines, both side ovals as slivers, I-10) |
| AC-3 | `constructAcceptance.test.ts` > "AC-3: roll" (7 explicit angles and 200 runs) |
| AC-6 | `constructAcceptance.test.ts` > "AC-6: turned head" (corners and 300 runs, both signs) |
| AC-6b | `constructAcceptance.test.ts` > "AC-6b" (4.99, 5.01, 5, 5 + 1e-10, 5 + 1e-6, both signs, three line kinds) |
| AC-7 | `constructAcceptance.test.ts` > "AC-7" (explicit pitches and 200 runs, both signs) |
| AC-8 | `constructAcceptance.test.ts` > "AC-8" (explicit cases and 300 runs) |
| AC-9 | `constructAcceptance.test.ts` > "AC-9" (both modes) |
| AC-10 | `constructAcceptance.test.ts` > "AC-10" (15, 25, boundaries, both signs) |
| AC-17 | `stages.test.ts` > "AC-17: stage texts and keys" (set equality in both directions, 20/22/9 keys, length and honest wording); LM-003's `test/i18n/texts.test.ts` keeps the text rules |
| AC-18 (construct part) | `constructAcceptance.test.ts` > "AC-18" property (300 runs: finite numbers, inside the image extended by r, absent lines = R-MOD-7 set plus R-MOD-8, anchors present, every stage has a line) and "keeps a visible part of every ball line at the worst pose" |
| R-MOD-8 / R-OUT-4 | `constructAcceptance.test.ts` > "R-MOD-8: a degenerate brow chord is omitted" (added in this cycle); `lines.test.ts` for the drop path |
| R-DET-1, R-DET-2 | `determinism.test.ts` (construct two-run property, frozen input); `reference.test.ts` (9 stored cases at 0.02 px, plus the comparison itself: 0.019 passes, 0.03 fails with case, line and index named) |
| R-MOD-7, R-ST-*, R-OUT-*, R-IN-6 | `visibility.test.ts`, `stages.test.ts`, `curves.test.ts`, `sampling.test.ts`, `lines.test.ts`, `construct.test.ts` |

### Tests added by the tester

Both in `constructAcceptance.test.ts`:

1. The AC-18 property no longer uses a fixed window for the brow chord. Its exception now asserts the R-MOD-8 condition itself: a `browLine.side` line absent beyond the R-MOD-7 set is allowed only when an independent computation (own rotation and projection of the chord ends (s*d, 0, +-2/3), rounded to 0.01) shows the ends coincide, and the line must be absent whenever they do. The old window (|yaw| and |pitch| under 0.05 degrees) is a superset of the real window (see below), so the old test passed. It was also looser: it allowed any absence inside the window, even a line that was visible.
2. A new `describe('R-MOD-8: ...')`, 2 tests. One sweeps 70 near-front poses x 2 rolls: a chord is present exactly when its rounded ends differ, `browLine.ball` is always present, and both outcomes occur. The other checks both chords are present at yaw 0.2 degrees.

### Degenerate-chord window (for the lead)

Measured with an independent re-implementation of the projection, rounding to 0.01 px (c = (540, 720), r = 300, roll 0, the default test face), cross-checked on the whole `construct` output at the sweep poses.

- A chord first has two distinct rounded points at yaw 0.00055 degrees (pitch 0), at pitch 0.00145 degrees (yaw 0), and at 0.00055 degrees on the diagonal. The difference between the axes comes from where the rounding grid falls: c.y is a whole number, so the endpoints are symmetric about it.
- A grid scan to 0.3 degrees (0.001 steps, rolls 0, 13, -20, 45) found a degenerate chord only at max(|yaw|, |pitch|) of 0.001 degrees or less.
- Chord length is (4/3) r sqrt(R02^2 + R12^2), about 400 px per radian at r = 300. A length of 0.01 * sqrt 2 px guarantees two distinct rounded points at any alignment, which is about 0.002 degrees at r = 300 and about 0.006 degrees at r = 100. The spec's "about 0.05 degrees" is therefore a safe over-estimate by 10 to 30 times, and a fixed 0.05 degree window in a test is equivalent as a bound but not as a condition. The new test asserts the condition itself.

### Deviation judgements

1. Brow chord in the exact front view: resolved by the user (R-MOD-8, R-OUT-4, AC-18(c) amended 2026-12-02). The behaviour now matches the spec. No spec finding is open.
2. Roll-removal property excludes `ball.outline` and the eyes: accepted. The ball outline is rotation invariant, and the eye arcs depend on the landmark chord, which roll rotates by a different rule (I-8). Both are covered by their own tests.
3. JSON round trip compares with `JSON.stringify`, and `stages` with `toStrictEqual`; a `-0` in `model.yaw` passes through from LM-013: accepted. Not a defect in LM-014: `JSON.stringify` writes -0 as 0, and the output lines are normalised (-0 to 0).
4. `fc.pre` skips `FACE_TOO_SMALL`: accepted. The rejection is covered by LM-013's tests and by `reject-yaw50`.
5. Fitted `tN` 0.777 in one fixture: accepted. It is within the clamp (0.5 to 0.85); the fixture is a regression value, not a claim about faces (OQ-9, LM-041).
6. Fixtures total 0.65 MB: accepted (plan risk 3 expected about 0.5 MB).

### Only checkable in CI

Nothing in this item needs an emulator or an iOS cloud build: it is pure domain code. The CI `harness`, `pr-check` and `app-verify` checks run the same `npm run verify`, plus the dependency denylist, on the PR.

### Failures

None.

Result: PASS


## Attempt 2 (after fix round 1)

Changes under test: spec R-MOD-8 widened to the far jaw, new R-IN-7 and AC-11b, Appendix B merge rule; `validate.ts` R-IN-7 check; `sampling.ts` `sampleClosed`; `curves.ts` rename; `reference.ts` UPDATE_GOLDENS and CI guards; tests for AC-11b, the AC-18 oracle `isDegenerateSegment`, and the far-jaw pose.

### Commands

- `npm run verify`: pass. eslint with `--max-warnings=0` clean; jest 47 suites, 866 tests, all pass; expo-doctor 20/20; Android bundle export check passed.
- `node harness/scripts/deps-check.mjs`: pass ("no denied dependencies").
- `npx jest src/domain/construction`: 258 tests pass.

### Independent checks

1. R-IN-7 against the spec (R-IN-7, R-IN-4 check 3, AC-11b): the check sits inside check 3, after the missing-landmark, pose and confidence tests and before the check 4 cut-off test; the pairs are L4/L6, L5/L7, L8/L9, L10/L11; the test is `isBelow(distance, 1)`, so exactly 1 px is accepted. No other LM-013 check changed (diff is the one block plus the pair constant). Test added by me: the "apart" rejection test now uses 0.99 px (was 0.9), so the near-boundary rejection is covered; passes. Tests for exactly 1 px (accepted, line present), coincident (rejected), and R-IN-7 before the cut-off check (both ends at x = -5 give `FACE_UNCLEAR`, not `FACE_CUT_OFF`) pass.
2. Mutation, R-IN-7: removed the `['L10', 'L11']` pair from `COINCIDENT_PAIRS`. 2 tests failed (256 of 258 passed). Reverted; file restored from a copy.
3. Far-jaw pose (yaw +23.0056 deg, pitch +14.7346 deg): the new test asserts `jaw.l` is absent and `isDegenerateSegment` is true there, `jaw.r` and the jaw stage remain, and `jaw.l` is present and non-degenerate at +-0.1 deg in yaw and in pitch. The test passes in the full run. I relied on the test's own oracle and did not re-derive the pose by a separate computation.
4. Mutation, AC-18: `finishLine` has no line id, so the line was dropped at its call site in `construct.ts` (`mouth.line` skipped, a non-degenerate line). `constructAcceptance.test.ts` then failed 5 tests, including "AC-18 (construct part): property over poses, frames and proportions > holds" (the other 4 are the AC-11b "accepts ... present" tests); 14 failures across the construction folder. Reverted; `construct.ts` is back to its prior content. The property compares absent lines against the R-MOD-7 set plus `isDegenerateSegment` lines (chords, jaws), so a wrongly omitted line is caught.
5. Reference fixtures: a copy taken before the run is identical to `test/support/construction/reference/` after the full `npm run verify` (recursive diff, no differences). Verify runs without UPDATE_GOLDENS. A temporary test (deleted afterwards) confirmed that `writeReference` throws without `UPDATE_GOLDENS=1` (message names UPDATE_GOLDENS) and throws when `CI=''` is set with `UPDATE_GOLDENS=1` (message "CI is set"). These guard tests are not kept in the repo; no permanent test covers them.

### Criteria map additions

- AC-11b: `constructAcceptance.test.ts`, describe "AC-11b: coincident landmark pairs (R-IN-7)".
- AC-18 with the widened R-MOD-8: the property in the same file, plus the far-jaw pose test.
- R-MOD-8 chord rule: describe "R-MOD-8: a degenerate brow chord is omitted".

### Only checkable in CI

Nothing here needs an emulator or iOS cloud build. CI re-runs `npm run verify` and the dependency denylist.

### Failures

None. Temporary mutations were reverted; no production file differs from the state I received, and the only test edit is the 0.9 to 0.99 change.

Result: PASS
