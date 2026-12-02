# Review: LM-008

Reviewer only (ADR item; no code, dependencies or secrets). Round 1 on the first draft of ADR-0006 (R1–R12); round 2 re-checked fix round 1 (N1–N6 new). The lead verified R1 and R3 against the specs before the fix round.

## Findings

| ID | Severity | Category | Location | Scenario | Lead verification | Outcome |
|---|---|---|---|---|---|---|
| R1 | blocking | correctness | ADR-0006 §7 | `reconcileAwards` applies the streak for each `finishedOn`, so a rebuilt invalid state would show a streak, against the user's decision "the streak restarts at 0" | Confirmed: gamification R-GM-11/12/29 apply the streak on award | fixed: after `reconcileAwards`, the same transaction sets the streak to the initial value; `rebuild_done` makes it happen once |
| R2 | blocking | correctness | ADR-0006 §7 | Pending-pass recovery (R-CP-26 step 5) could overwrite the invalid value before it is copied | — | fixed: a dedicated transaction copies the raw value and resets the state before step 5 |
| R3 | blocking | correctness | ADR-0006 §6 | Reference file named `reference-<attemptId>.bin`, but capture R-CP-25 says `ref-s<sheet>-k<stepIndex>.bin` | Confirmed: `capture.md:175` | fixed: spec name used everywhere, plan corrected |
| R4 | blocking | correctness | ADR-0006 §10 | `wal_checkpoint(TRUNCATE)` reports busy without throwing, so the clean-up after delete-all could fail silently | — | fixed: failure conditions defined (busy, log ≠ checkpointed, log = -1, VACUUM error); clean-up in the write queue with a busy timeout |
| R5 | non-blocking | correctness | ADR-0006 §10 | Owed clean-up not recorded across a crash; no UI for its failure | — | fixed: `dbCleanupPending` written in the delete-all transaction; retried at start; failure logged as a code |
| R6 | non-blocking | correctness | ADR-0006 §7 | One-time notice could be lost on a crash | — | fixed: persisted `notice_shown` marker |
| R7 | non-blocking | correctness | ADR-0006 §3 | "Every write in a transaction" also covered VACUUM | — | fixed: "every data write"; maintenance exceptions named; LM-031 measures connection cost |
| R8 | non-blocking | correctness | ADR-0006 §8 | A renamed file could stay unreferenced after a rollback | — | fixed: removed on rollback |
| R9 | non-blocking | correctness | ADR-0006 §4 | Parse error in the gamification state undefined | — | fixed: counts as `'invalid'` |
| R10 | non-blocking | simplification | ADR-0006 §9 | Two `:memory:` connections are separate databases | — | fixed: temporary file per test, WAL mode |
| R11 | non-blocking | dod | cycle evidence | verify.md and review.md were templates | — | fixed: verify.md PASS; this record |
| R12 | non-blocking | convention | ADR-0006 §11 | Quote of the ADR-0002 marker didn't match | — | fixed: word for word |
| N1 | non-blocking | convention | ADR-0006 Consequences | Follow-ups 3–4 labelled as user decisions though added in the fix round | Lead asked the user | fixed: user accepted them on 2026-12-02; labelled so |
| N2 | non-blocking | performance | ADR-0006 §10 | Start-time clean-up retry may slow start on a full phone | — | fixed: LM-034 measures and decides a size limit |
| N3 | non-blocking | correctness | ADR-0006 §10 | `log = -1` would pass the log ≠ checkpointed test | — | fixed: counted as failure |
| N4 | non-blocking | convention | plan.md | Stale wording and broken code span after the rename | — | fixed |
| N5 | non-blocking | correctness | ADR-0006 §7 | "Try again" could re-run a committed reset | — | fixed: only if not committed |
| N6 | non-blocking | dod | ADR-0006 follow-up 2 | Rebuild lowers `longest`, against R-GM-29 | — | fixed: follow-up notes the one exception for gamification.md |

## Summary
Blocking found: 4
Blocking fixed: 4
Blocking waived: 0
Blocking open: 0
Non-blocking: 14
