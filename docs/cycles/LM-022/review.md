# Review: LM-022

`reviewer` and `security-reviewer` on the first implementation; one fix round for non-blocking findings that harden the shared math API LM-013 will import. No blocking finding was raised by either reviewer or by the lead.

## Findings

| ID | Severity | Category | Location | Scenario | Lead verification | Outcome |
|---|---|---|---|---|---|---|
| S1 | non-blocking (content) | content | `docs/cycles/LM-022/verify.md:42` | A local absolute path exposed the OS username in a public repo | Confirmed | fixed: replaced with "the main checkout" |
| S2 / R1 | non-blocking | process | branch base | Branch based before #21, so the diff against main showed the denylist and `app-verify` as deleted | Confirmed (no commits on the branch yet) | fixed: base fast-forwarded to `origin/main` 03f622c; re-verified with `deps-check` |
| R2 | non-blocking | correctness | `constants.test.ts` | The append-only snapshot rule relies on review; a constant and its snapshot entry could be edited together | Confirmed: by design (plan) | open → harness backlog: make merged snapshot entries immutable in CI |
| R3 | non-blocking | convention | `constants.test.ts` | Fixed `Snapshot.outputs` shape would force later formulas to reshape entry 1 | — | fixed: optional output groups; append-only header comment |
| R4 | non-blocking | dod | `round.test.ts` | Negative inputs and the EPS window edges of the shared `roundHalfUp` were not pinned | — | fixed: −2.5 → −2, −0.5 → 0, 2.5 − 2e-9 → 2, 2.5 − 0.5e-9 → 3 |
| R5 | non-blocking | simplification | `score.ts` | `scoreSummary` return type written out inline | — | fixed: `Pick<ScoredResult, …>` |
| R6 | non-blocking | correctness | `score.ts` | `isPassed` accepted NaN and non-integers | — | fixed: shared `assertScore`; tested |
| R7 | non-blocking | convention | `types.ts` | Local `LineRole` could drift from construction's | — | fixed: comment that it moves to construction in LM-014 |

Checked and fine: all 56 constants match spec §17.2; formulas match R-EV-25, R-EV-29…31; `placeOnPage` order and sign; domain purity; no dependencies, I/O or face data; honest wording (C-08).

## Summary
Blocking found: 0
Blocking fixed: 0
Blocking waived: 0
Blocking open: 0
Non-blocking: 9
