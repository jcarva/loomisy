# Verification: LM-024

Scope: `extractInk` (ink extraction stage) against [plan.md](plan.md) and `docs/specs/domain-evaluation.md` §5 (R-EV-4…12, 48, 50, 52) as amended 2026-12-02 (R-EV-11, AC-EV-25 b and c). Run in the item's worktree on WSL2 (Linux), Node 26, attempt 1. No tests were added: every criterion already had a test (see the map).

## Commands and results

| Command | Result |
|---|---|
| `npm run verify` | pass. typecheck (app and test tsconfig), eslint `--max-warnings=0`, prettier check, Jest `--ci`: **53 suites, 836 tests, all passed** (31 s), expo-doctor 20/20, `test:export` passed (Hermes bundle 2386 KiB) |
| `node harness/scripts/deps-check.mjs` | pass: no denied dependencies |
| `npx jest src/domain/evaluation/ink --ci` (three runs: one inside verify, two alone) | **14 suites, 111 tests, all passed** each time; goldens identical each time |

Nothing here needs CI-only checks: pure domain code, no emulator, Maestro or iOS build applies. CI runs the same `npm run verify`.

## Key numbers

| Measure | Value |
|---|---|
| `extractInk` on `clean-a4` (1131 x 1600), median of 5 | **612 ms** (432, 555, 612, 645, 706) |
| `extractInk` on `patch-a4`, median of 5 | 464 ms |
| Plan target / ceiling | 800 ms / 2 s: met |
| `clean-a4` stages (mean of 3) | luma 10, background 138, darkness 11, noise 12, hysteresis 17, Zhang-Suen 14, pruning 18, inner field 122, wide marks 14, outer field + nearest 114, paper/clipped 16 ms |
| Ink suite wall time per file (parallel workers, so inflated by contention) | extract 30.5 s, golden 28.2 s, stage 22.6 s, wide 14.8 s, thin 10.1 s, background 3.9 s, others under 1.5 s |
| AC-EV-25 b | `wideArea` 5840 of area 7225 = **0.808**; 5796 inside the mask |
| AC-EV-25 c | removed (b) 5840, (c) 6210, 370 differ, all inside the patch ring or the joint zone; sets are **not** exactly equal |

**Timing and CI.** The plan's budgets were: extract.test.ts about 15 s, golden file 30 s, stage file 20 s. The files run in parallel, so each wall time includes contention. extract.test.ts is the slowest because it renders and extracts A4 pages several times (purity, the 5-run timing test, the 3-run stage timing). The per-test Jest timeouts are 20 to 30 s and the slowest single test stays well under them. The whole Jest run takes 31 s. This does not break CI: the longest file is not a bottleneck for a 31 s total, and CI machines have 10x headroom on the per-test ceilings. If a CI runner is much slower, the extract timing test is the first to approach its timeout; it prints only and could be trimmed to 3 runs. Not blocking.

## Criteria map

| Criterion | Test | Status |
|---|---|---|
| AC-EV-41 goldens, bit for bit | `ink/fixtures.golden.test.ts`: 15 fixtures through `checkGoldens` against `ink/goldens/ink.json` (ink, skeleton and outer-field SHA-256, stats, input page hash) | pass |
| AC-EV-20 stage: blank grained page | `fixtures.stage.test.ts` `blank-grain3-a4` (skeleton under `INK_MIN_FRAC`, paper level fine, not clipped); golden shows 0 ink | pass |
| AC-EV-20 stage: grey 20 | `grey20-a4`: `paperLevel` = 20 < `PAPER_MIN`, skeleton 0 | pass |
| AC-EV-20 stage: 30 % clipped | `clipped30-a4`: `exceedsShare` true, clipped within 1 % of 0.3 x interior | pass |
| AC-EV-25 (a) stage | `marker-3mm-a4`: `wideArea` 0, coverage of ball, centre, brow, jaw at least 0.9 (golden median inner2 73) | pass |
| AC-EV-25 (b) as amended (75 %) | `patch-a4`: `wideArea` and removed pixels in the mask at least 0.75 x area (0.808); nothing removed farther than 2 px from the patch; touched ball line kept (coverage proxy at least 0.95 within 2 px) | pass |
| AC-EV-25 (c) as amended | `patch-join-a4`: no ink of the other line or the joining stroke removed outside the joint zone; removed set differs from (b) only inside the patch ring or joint zone. Score parts of (b) and (c) belong to LM-028 | pass |
| AC-EV-49 stage | `grain3-faint-a4` and `grain6-faint-a4` have `2n <= 3 n0` (7457 and 6444 against 7049, so within 1.5x); every line keeps 90 % skeleton coverage within 3 px on all three pages | pass |
| R-EV-48 pure and deterministic | `extract.test.ts`: twice and in `jest.isolateModules` equal, input not written, 30-run property on random small scenes, text scan for clock, randomness, Node modules; golden file recomputes `clean-a4` in a fresh module registry | pass |
| R-EV-12 outputs, R-EV-4 outer field | `extract.test.ts`: field shapes, skeleton inside ink, `dist2` 0 exactly on skeleton, `nearest` points at a skeleton pixel at that distance, `structuredClone` equal; `distance.test.ts` brute force | pass |
| R-EV-5 integer, R-EV-6 to R-EV-11 stages | `int`, `sizes`, `luma`, `background`, `darkness`, `hysteresis`, `thin`, `prune`, `paper`, `wide` test files as in the plan | pass |
| R-EV-50 | `extract.test.ts` timing test (print only), numbers above | recorded |
| R-EV-52 | Integer-only audit and goldens below; a native port is LM-039 | pass |

## Independent checks

**Golden protection.** I changed the first hex digit of one `inkSha256` in `ink/goldens/ink.json` (`blank-grain3-a4`). The golden test failed, naming the fixture and field (`blank-grain3-a4: inkSha256: "0ed8..." -> "4ed8..."`; 1 failed, 17 passed). `UPDATE_GOLDENS=1` with the corrupt file refused to rewrite, both with `CI=1` and without it, because the output differs while the composite version is unchanged. Finding: `checkGoldens` has no explicit `CI` test. Its protection is the version rule (a rewrite needs a higher version or added fixtures only). In CI `UPDATE_GOLDENS` is unset, so any difference fails. The original file was restored byte for byte (`diff` empty).

**Determinism.** The golden suite passed in three separate runs with the same hashes. The fresh-registry test passes.

**Distance tie rule.** `distance.test.ts` compares `dist2` and `nearest` with a brute-force argmin over (d2, y, x). I mutated phase 1 (`last - x < dist` to `<=`): the test failed (counterexample mask `[1,1,0,1]`, width 4 height 1). I mutated phase 2 (pop `>` to `>=`): the test failed (counterexample `[0,1,1,1,1,1]`, 2 x 3). Both reverted; the test passes again.

**Integer-only audit** (non-test files in `ink/`):

| Hit | Judgement |
|---|---|
| `int.ts` `Math.round(frac * 1e6)` in `micro` | allowed: converts constants once; a test checks `micro(f)/1e6 === f` |
| `darkness.ts` `((1000*Y)/b)` floored with `\| 0`; `background.ts` `((sum+half)/area)` floored the same way; `hysteresis.ts`, `prune.ts`, `thin.ts`, `wide.ts` `(i/width)` floored the same way | safe: both operands are integers below 2^31 and the floor of the double quotient is exact (the gap to the next integer is at least 1/b, far above the rounding error) |
| `distance.ts` `floor((u*u - i*i + gu2 - sg[q]) / (2*(u-i)))` | safe: integers below 2^53, true floor division (negative numerators included), matches brute force |
| `idiv`, `sizes.ts` `MILLION / 2` | exact |
| `extract.ts` `wMed = 2*Math.sqrt(medianInner2) - 1` | float, but informational: no decision reads it (spec and plan), and the goldens do not hash it |
| `sizes.ts` `Math.min` | integer |

No float reaches a decision; a CPU port can match the goldens bit for bit.

## Deviation judgements

| # | Deviation | Judgement |
|---|---|---|
| 1 | `isWide` needs both arms | Accepted. It matches the plan formula (floor arm, then relative arm) and the BigInt rational test over d, m grids and every paper's floor. |
| 2 | `checkPage` helper | Accepted. Input validation (`RangeError`) is in the plan; a helper does not change behaviour and is tested in `sizes` and `extract`. |
| 3 | Hash helpers in `ink-scenes.ts` | Accepted. Test-only code; the plan put hashing in test code. The hash format (size prefix, little-endian int32) still holds as the port contract. |
| 4 | Pruning checks junction before end point | Accepted. The plan defines an end point as A = 1 and a junction as A >= 3 or N >= 4, so the two are exclusive; checking junction first changes nothing for A = 1 pixels with N >= 4 (junction in the plan) and the prune tests cover T, Y, ring, staircase and the property test. |
| 5 | Hand-pattern expectations adjusted | Accepted with a note. I could not diff against an earlier version (all files are new), so I judged the final expectations: they follow R6 and R7 and the published Zhang-Suen behaviour, and the reference implementation property tests (`thin`, `hysteresis`) are unchanged and exact. |
| 6 | sigma 18 instead of 17 | Accepted. `sigma_pm = floor((1483 MAD + 500)/1000)` steps by about 1.483 per MAD unit: MAD 11 gives 16, MAD 12 gives 18, so 17 cannot occur. The plan's example was wrong; the test now says so. |
| 7 | Joined-squares test replaced | Accepted. The plan's "exactly the same pixels as the two squares alone" conflicts with the amended R-EV-11 (removed pixels of the wide part may shift). The new test checks the joining stroke far from the squares is kept and the cores go, which is the amended wording. |
| 8 | `findIndex` checks | Accepted. They replace whole-array `toEqual` with a first-mismatch index: same strength, shorter failures. |
| 9 | Performance changes (van Herk row-wise, cached parabolas) | Accepted. They give exact results (naive-reference tests for `boxMean`, `runningMax`, brute force for distance) and the 612 ms median meets the 800 ms target. |
| 10 | AC-EV-25 (c): the 1 px anti-aliased edge ring counts as inside the patch | Accepted. The amended AC says removed pixels differ from (b) "only inside the patch and the joint zone". The renderer anti-aliases the patch edge, so the ring is part of the patch's ink. It is a 1 px band of the patch's own outline, not other lines, and the other-line and joining-stroke checks have no such allowance. The spec could say "patch (including its anti-aliased edge)" in a later amendment. |

## LM-058 findings (real-paper calibration)

1. **Shadow plateaus are removed as wide marks.** `lighting-a4` has `wideArea` 143 598 and `hard-shadow-a4` 106 678, while the drawing itself keeps 8 596 and 7 528 ink pixels. The wide-mark rule removes shadow regions that survive the local background, which is what we want here, but it means shadows and patches share one path, and a thin line lying in a shadow edge is judged by its inner distance. Real shadows have soft penumbras; LM-058 must check that line pixels beside them are not eaten.
2. **3 mm marker junction widths sit near the floor.** `marker-3mm-a4` has median inner2 73 (width about 16 px), and the A4 floor is inner2 140 (width about 22.7 px). Straight strokes are well below the floor (`wideArea` 0), but where strokes cross or merge, the inner distance grows toward the floor, so heavier markers or wider crossings could be flagged wide at junctions. The relative arm (3 x median) helps only when the median is large. LM-058 should test real 3 mm and thicker markers at crossings and tune `WIDE_FLOOR_FRAC` if needed.
3. Patch corners stay as ink (a disc cannot reach a square's corners): 19 % of the patch area in the fixture (`wideArea` 0.808 of area). Already in the amended R-EV-11.

## Failures

None.

Result: PASS

## Attempt 2 (after fix round 1)

Same environment (WSL2, Node 26). No tests were added; the fix round's tests were checked by mutation. Production files and the golden file were restored after each mutation (the golden file hash is `307f80cb...03b2` before and after).

### Commands and results

| Command | Result |
|---|---|
| `npm run verify` (run twice) | pass both times: typecheck, eslint, prettier, Jest `--ci` **53 suites, 840 tests, all passed** (73 s under machine load; attempt 1 had 836), expo-doctor 20/20, `test:export` passed (Hermes bundle 2386 KiB) |
| `tsconfig.json` | unchanged (not in `git status`) |

Nothing here needs CI-only checks.

### Independent checks of the fix round

| Item | Check | Result |
|---|---|---|
| R1 | Mutation in `wide.ts`: removal disc radius squared 9 d instead of d (it eats the joining stroke and the other line outside the attachment disc). `patch-join-a4 (c)` then failed: removed other line 519 (expected 0), removed joining stroke 42 of 42 outside the disc (expected 0); 2 of the group's tests failed. The test uses only the attachment disc (`floorPx` around the join start) and needs joining ink outside it (42 pixels, asserted greater than 0). Restored; passes | pass |
| R2 | Mutation `>` to `>=` in the relative arm of `isWide`: `wide.test.ts` 3 failed (the tie tests and the BigInt agreement test). Restored | pass |
| R3 | Changed one hex digit of an `inkSha256` in `goldens/ink.json`: 2 tests failed (the "needs an EVALUATION_VERSION bump" guard and the golden match), 17 passed. File restored byte for byte | pass |
| R4, S-1 | `sizes.test.ts`: blocked `inkSizes(1601,1200)`, `inkSizes(1200,1601)`, `checkSize(1601,1200)`, `checkPage` 1601 x 100, `checkSize(99,1000)`, `checkSize(1000.5,1000)`; allowed `checkSize(1600,1131)`, `checkSize(100,1600)`; `inkSizes(1131,1600).wideFloorD` is 140. Matches spec §5.2 (long side at most 1600, short side at least 100, integers) | pass |
| R5 | Border guard `border < 1` in `inkSizes`: the smallest allowed page (100) gives border at least 1 (test passes). The throw path is unreachable through `checkSize` (BORDER_FRAC x 100 rounds above 0), so it has no blocked test. Defensive code only | accepted, note |
| R6, R7 | `invert` option and the wide.ts loop: all 15 goldens match bit for bit (golden suite passes against the stored file, hash unchanged). `git diff` cannot show it because `ink/` is still untracked; byte identity is shown by the passing golden match and the file hash. `invert` is exercised by `distance.test.ts` (brute force) and by `extract`/`wide` tests that call `distanceField(..., false, true)` | pass |
| R8, R9 | Cleanups: lint, typecheck and prettier pass in verify | pass |

### Timing (R-EV-50)

Measured by the `extract.test.ts` timing test, the same way as attempt 1 (median of 5 on `clean-a4`). The machine was busy (load average 3.7 to 5.3 from other sessions), so numbers are noisy:

| Run | clean-a4 median of 5 (ms) | patch-a4 median of 5 (ms) |
|---|---|---|
| In verify-adjacent run 1 | 1009 (834 to 1509) | 754 |
| Run 2 | 1416 (824 to 1638) | 897 |
| Run 3 | 1190 (764 to 1789) | 876 |

Attempt 1 was 612 ms (432 to 706). Attempt 2 is slower: median about 1.0 to 1.4 s, best single run 764 ms. Stage means (clean-a4): background 224 ms, inner field 197 ms, outer field 243 ms (attempt 1: 138, 122, 114), so every stage is about 1.6 to 2 times slower, which points to machine load rather than a code change, but I cannot prove this because there is no pre-fix copy. The 800 ms plan target is not met on this loaded machine; the 2 s ceiling is met in all runs (worst single run 1789 ms). The timing test prints only and has no assertion on it. Re-measure on an idle machine or in CI if the target matters.

### R10 and LM-058 findings

Skeleton coverage per line within 3 px (share of 1 px samples along the truth line):

| Page | ball | centre | brow | jaw | side | ear |
|---|---|---|---|---|---|---|
| `lighting-a4` | 0.814 | 0.880 | 0.716 | 0.770 | 1.000 | 1.000 |
| `hard-shadow-a4` | 0.888 | 0.690 | 0.805 | 0.857 | 0.773 | 1.000 |

Eight of twelve lines fall below 0.9, the lowest is hard-shadow `centre` at 0.690. No AC covers these pages (the lead decided this is not a failure for LM-024); the behaviour is tracked to LM-058: shadows are removed or handled as wide marks, and lines lying in or beside a shadow lose skeleton samples. Findings 1 to 3 of attempt 1 still stand.

### Failures

None.

Result: PASS
