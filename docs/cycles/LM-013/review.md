# Review: LM-013

`reviewer` and `security-reviewer` on the first implementation; one fix round for non-blocking test hardening. No blocking finding was raised. The security review found nothing at all (dev dependency fast-check and pure-rand: MIT, no install scripts, dev-only; no I/O, clock, randomness or logging of face data; synthetic test data only).

## Findings

| ID | Severity | Category | Location | Scenario | Lead verification | Outcome |
|---|---|---|---|---|---|---|
| R1 | non-blocking | dod | `acceptance.test.ts` AC-4 corners | Corner cases accepted `FIT_FAILED` as a pass, so the test could check nothing; dead `fitModel` call | — | fixed: all 32 corner cases must pass the fit; dead code removed |
| R2 | non-blocking | dod | `acceptance.test.ts` AC-5 | Ran `fitModel`, skipping checks 1–9, so "construct accepts it" was untested | — | fixed: runs through `fitConstruction` in ideal mode and asserts ok |
| R3 | non-blocking | dod | AC-4 and R-MOD-3 properties | `fc.pre` skips had no floor; most inputs could be skipped silently | — | fixed: ≥ 400/500 and ≥ 160/200 accepted runs required |
| R4 | non-blocking | correctness | `domain-construction.md` R-MOD-6, Appendix C | "Residual returned with every result" is ambiguous; "≥ 0.54" overstates the true minimum 0.5394 | Confirmed (0.539374 at 20°) | deferred to the spec follow-ups docs PR: "every accepted result", "≥ 0.539" |
| R5 | non-blocking | simplification | `fit.ts` | Model literal built twice | — | fixed: built once |
| R6 | non-blocking | convention | `fitProportions.ts` | R-MOD-5 thresholds private, apart from the other tunables | — | fixed: exported from `model.ts` |

Checked and fine: closed-form solves and their degenerate cases (no near-singular system on an accepted input); the nine checks' order and reason codes; every limit through `EPS` from `src/domain/math/eps.ts` (re-exported, no second literal); the five interpretive readings approved at the plan gate; the three implementation deviations; fixed fast-check seeds; `test/support/` never imported by app code.

## Summary
Blocking found: 0
Blocking fixed: 0
Blocking waived: 0
Blocking open: 0
Non-blocking: 6
