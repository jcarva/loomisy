# Review: LM-016

`reviewer` and `security-reviewer` reviewed the first implementation. Neither raised a blocking finding. One fix round applied every non-blocking finding, and verify attempt 2 passed.

## Findings

| ID | Severity | Category | Location | Scenario | Lead verification | Outcome |
|---|---|---|---|---|---|---|
| R1 | non-blocking | test-coverage | `rate.test.ts` | No test covered a tie where roll leads and turn and tilt tie, so swapping turn and tilt survived (it was recorded as "equivalent" in attempt 1) | — | fixed: added `chooseReasons({turn:5,tilt:5,roll:10})` and a `rateComplexity` case (yaw 4.5, pitch 10/3, roll 20). The swap mutant is now killed, and the attempt-1 row is corrected in verify.md |
| R2 | non-blocking | correctness (test) | `rate.test.ts` AC-CX-20 | The test used inputs different from the spec's | — | fixed: it now uses the spec's inputs (9, 0, 20) and (−9, 0, −20) |
| R3 | non-blocking | test-coverage | `rate.property.test.ts` | One mirror property mixed yaw/roll and pitch, so breaking one could hide behind the other | — | fixed: split into two properties. Each half fails against its own mutant |
| R4 | non-blocking | simplification | `rate.ts` | Parallel tuples and `as number` casts | — | fixed: `contributions` is now a `Record<FactorId, number>`. Summation order and the snapshot are unchanged |
| R5 | non-blocking | convention | `construct.test.ts` | A hand-copied `LIMITS` duplicated the domain limits | — | fixed: the test imports `YAW_MAX`, `PITCH_MAX` and `ROLL_MAX` |
| S1 | non-blocking | test-coverage | `rate.test.ts` | The out-of-range error test didn't check the exact message, so a message carrying input values could slip in (C-07) | — | fixed: it asserts `^<field> is outside the accepted range$` |
| S2 | non-blocking | test-coverage | `rate.test.ts` | Same as S1, for NaN and ±Infinity | — | fixed: it asserts `^<field> is not a finite number$` |

Checked and fine:
- **Rules:** the factors, weights, bands and reason selection follow the spec, and the worked examples pass.
- **Determinism:** the same inputs give the same output.
- **Errors and wording:** error messages carry no input values (C-07). The wording calls the rating rule-based, never "AI" or "smart" (C-08).
- **Hygiene:** no dependencies and no I/O.

## Summary
Blocking found: 0
Blocking fixed: 0
Blocking waived: 0
Blocking open: 0
Non-blocking: 7
