# Review: LM-014

`reviewer` and `security-reviewer` reviewed the first implementation. The reviewer raised one blocking finding, R1. It was in the spec amendment R-MOD-8 and the test that encodes it, not in the code. The user decided the fix on 2026-12-02. One fix round applied it together with the non-blocking findings.

## Findings

| ID | Severity | Category | Location | Scenario | Lead verification | Outcome |
|---|---|---|---|---|---|---|
| R1 | blocking | correctness | `domain-construction.md` R-MOD-8; `constructAcceptance.test.ts` AC-18 oracle | R-MOD-8 said only the brow chords can collapse. The far jaw (J→C) also collapses when viewed along J − C, at about yaw 23°, pitch 15°. Coincident eye, nose or mouth landmarks could empty S9 or S10. | Confirmed: segment geometry from Appendix B; `checkInput` had no coincidence check. The tester confirmed the far-jaw pose at yaw +23.0056°, pitch +14.7346°. | fixed. The user decided: R-MOD-8 covers any collapsed line, both the brow chords and the far jaw. The new R-IN-7 rejects coincident pairs (L4/L6, L5/L7, L8/L9, L10/L11 closer than 1 px) as `FACE_UNCLEAR`, with a new AC-11b. The AC-18 oracle now checks every straight segment independently, and a test pins the far-jaw pose. |
| R2 | non-blocking | dod | R-MOD-8 window | "About 0.002°" holds only at r = 300 px | — | fixed: the wording now says the window grows as 1/r |
| R3 | non-blocking | dod | R-MOD-8, Appendix B | The duplicate-point merge was only plan reading I-5 | — | fixed: Appendix B states the merge; both texts say "after rounding and merging" |
| R4 | non-blocking | simplification | `sampling.ts` | Dead `previousVisible` state | — | fixed |
| R5 | non-blocking | simplification | `construct.ts`, `sampling.ts` | The closed-curve rule was written twice | — | fixed: shared `sampleClosed` |
| R6 | non-blocking | convention | `curves.ts` | A variable named `radius` held a non-radius value | — | fixed |
| R7 | non-blocking | convention | `reference.ts` vs plan | The fixture update uses the prettier CLI (`execFileSync`, fixed argv, no shell) instead of its API | — | accepted; listed under the PR's known differences |
| S-1 | non-blocking | security | `reference.ts` `writeReference` | Only the caller checked `UPDATE_GOLDENS` | — | fixed: `writeReference` requires `UPDATE_GOLDENS=1` itself (tester confirmed) |
| S-2 | non-blocking | security | same | `CI=""` slipped past the guard | — | fixed: refuses whenever `CI` is defined (tester confirmed) |

Checked and fine:
- **Visibility:** cut-offs per R-MOD-7 and z > EPS clipping on the four ball lines.
- **Appendix B:** all curve formulas, the symmetric 2° grid and the 30-step bisection.
- **Eyes:** arc geometry and sides.
- **Output:** the rounding and `segmentsHead` frame, the output shape and its JSON safety.
- **Stage catalogue:** matches §6, R-ST-4 and R-ST-6.
- **Fit:** LM-013's fit is unchanged; R-IN-7 adds only a check inside check 3, before the cut-off check.
- **Fixtures:** synthetic only (C-09), and unchanged through the fix round.
- **Domain purity:** confirmed.
- **Hygiene:** no dependencies, secrets, paths or wording issues.

## Summary
Blocking found: 1
Blocking fixed: 1
Blocking waived: 0
Blocking open: 0
Non-blocking: 8
