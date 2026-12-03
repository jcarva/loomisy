# Verification: LM-013

## Attempt 1 (tester, 2026-12-02)

### Commands
| Command | Result |
|---|---|
| `node harness/scripts/deps-check.mjs` | pass: no denied dependencies |
| `npm run verify` (typecheck, lint with the domain-purity rule, format check, jest, expo-doctor, bundle export) | pass: 21 suites, 223 tests, 0 failed; doctor 20/20; export check passed |
| `npm run harness:check` | pass: harness tests 118/118; validate-config OK |
| Second `npx jest --selectProjects node` run | identical result (20 suites, 222 tests) as the first; deterministic |
| Clean copy (all tracked and untracked PR files only, into a scratch dir outside the repo), `npm ci` then `npm run verify` | pass: 21 suites, 223 tests, export check passed |

No test was added: every criterion below already maps to a test.

### Criteria map
| Criterion | Test (all under `src/domain/construction/` unless noted) |
|---|---|
| AC-1 round trip, any pose in bounds, both modes | `acceptance.test.ts` "AC-1" (500-run property, 27 corner poses, far-anchor switch at yaw +-15); `test/support/construction/synthetic.test.ts` |
| AC-4 strict order along up | `acceptance.test.ts` "AC-4" (property with jitter and any proportions; pitch +-20, yaw +-45, clamp ends) |
| AC-5 ideal thirds within 3 % at \|pitch\| <= 2 | `acceptance.test.ts` "AC-5" (about 1.35 % at +-2, property over [-2, 2]) |
| Appendix C | `acceptance.test.ts` "Appendix C" property (closed forms, pitch in [-20, 20]) |
| AC-11 reasons in table order | `acceptance.test.ts` "AC-11" (one mutator per check, order equals `REJECTION_REASONS`, every subset gives its lowest-numbered reason) |
| AC-12 pose limits inclusive | `acceptance.test.ts` "AC-12" (8 sign combinations, each angle alone, limit + 1e-10 accepted, + 1e-6 rejected) |
| R-IN-1, R-IN-2 | `validate.test.ts` (input shape, `LANDMARK_IDS` L1-L18) |
| R-IN-4, R-IN-5 | `validate.test.ts` boundary table; `limits.test.ts`; `acceptance.test.ts` AC-11 |
| R-MOD-1 | `model.test.ts` |
| R-MOD-2, Appendix A | `rotation.test.ts`, `projection.test.ts` (including back-projection) |
| R-MOD-3 | `fit.test.ts` |
| R-MOD-4 | `fitBall.test.ts` (near side, weights, far-anchor switch, degenerate/upside-down) |
| R-MOD-5 | `fitProportions.test.ts` |
| R-MOD-6 | `fitQuality.test.ts` |
| R-DET-1 to R-DET-3 | `determinism.test.ts`; deep-frozen input case; the lint purity rule (in `npm run verify`) |
| Two runs deep-equal; purity lint | `determinism.test.ts`; `npm run lint` |

### Independent checks
1. **Appendix A by hand** (yaw 30, pitch 10, roll 5), expanded from the spec formula `Rz(-roll)*Rx(-pitch)*Ry(yaw)` with my own closed-form rows:
   `[ cr*cy - sr*sp*sy, sr*cp, cr*sy + sr*sp*cy ; -sr*cy - cr*sp*sy, cr*cp, -sr*sy + cr*sp*cy ; -cp*sy, -sp, cp*cy ]`
   = `[0.855163 0.085832 0.511204 ; -0.161973 0.981060 0.106234 ; -0.492404 -0.173648 0.852869]`. The code matrix agrees to 6 decimals (and to 1e-12 in a throwaway check). Sign table at 30 degrees: yaw maps (0,0,1) to (0.5, 0, 0.866), so the nose goes image-right; pitch maps it to (0, 0.5, 0.866), so the nose goes up; roll maps (1,0,0) to (0.866, -0.5, 0), so the subject's left goes down on screen (image y = c.y - r*w.y), which is clockwise. All three match the spec's table.
2. **Checks and constants.** `checkInput` runs checks 1 to 8 in table order, check 9 after the fit; reasons NO_FACE, MULTIPLE_FACES, FACE_UNCLEAR, FACE_CUT_OFF, FACE_TOO_SMALL, TURNED_TOO_FAR, TILTED_TOO_FAR, ROLLED_TOO_FAR, FIT_FAILED match the spec. Constants: YAW_MAX 45, PITCH_MAX 20, ROLL_MAX 20, MIN_FACE_FRACTION 0.2, MIN_FACE_PX 150, WIDTH_FAR_MAX 15, FIT_MAX_RESIDUAL 0.15, FIT_MAX_AXIS_DEG 10: all equal the spec. `EPS` comes from `src/domain/math/eps.ts` and is re-exported; `grep` finds no second 1e-9 literal in `src/domain/construction/` non-test code.
3. **Deviations.**
   - Appendix C: `H - B = (2/3) cos p - (1 - sqrt5/3) sin p`; at p = 20 degrees: 0.626465 - 0.254644 * 0.342020 = 0.539374 (the other sign gives 0.7136). So the true minimum is 0.5394, which is below 0.54 if read strictly; the spec rounds it. The test asserts >= 0.539. The spec's conclusion (H - B > 0, AC-4 holds) is unaffected. Minor spec wording, not a contradiction of any rule; suggest changing "0.54" to "0.539" in a later spec amendment.
   - MULTIPLE_FACES tie: a second face of exactly half the size rejects (`!isBelow(size1, 0.5 * size0)`). R-IN-4 check 2 says "at least half", so this matches; tested in `validate.test.ts` and AC-11.
   - Upside-down face: pose in bounds but landmarks flipped gives a degenerate or bad fit, so `FIT_FAILED` (check 9; axis deviation above 170 degrees in the test). The spec is silent; it is consistent with R-MOD-6, no contradiction.
4. **fast-check.** All 12 `fc.assert` calls have an explicit `seed` (12 seeds in 12 calls); two full runs gave the same counts, with no failures.
5. **Negative checks** (jest on `src/domain/construction` and `test/support`, 222 tests): flip roll's sign in `rotation.ts`: 3 tests failed; flip yaw's sign: 3 failed; `YAW_MAX` 45 to 44: 8 failed. All reverted; checksums of both files equal the originals and `git diff` of tracked files is unchanged. Note the round-trip tests are self-consistent, so a sign flip is caught only by the explicit Appendix A and AC-12 tests, which are present.
6. **Clean copy.** See the commands table: pass.

### Only checkable elsewhere
None for this item (pure domain code). No emulator or cloud build is involved.

## Fix round 1 (tester, 2026-12-02)

Changes under test (all in `src/domain/construction/`): AC-4 corner cases assert `ok` for all 32; AC-5 runs through `fitConstruction` in ideal mode; accepted-run floors on the AC-4 (>= 400 of 500) and R-MOD-3 (>= 160 of 200) properties; `fit.ts` builds the model once; three R-MOD-5 thresholds moved to `model.ts`.

| Command | Result |
|---|---|
| `node harness/scripts/deps-check.mjs` | pass |
| `npm run verify`, run 1 | pass: 21 suites, 223 tests, 0 failed; export check passed |
| `npm run verify`, run 2 | pass: identical counts (deterministic) |
| `npm run harness:check` | pass: 118/118 harness tests; validate-config OK |
| Negative check: flip roll's sign in `rotation.ts` | 3 tests failed (222 run in the node project); reverted, checksum equals the original, tracked `git diff` unchanged |
| Clean copy of all tracked and untracked files in a fresh scratch dir outside the repo, `npm ci`, `npm run verify` | pass: 21 suites, 223 tests, export check passed |

The criteria map above is unchanged. No new failures.

Result: PASS
