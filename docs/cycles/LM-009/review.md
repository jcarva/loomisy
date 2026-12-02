# Review: LM-009

Reviewer only (ADR item; no code or dependencies). One round, no blocking findings; the six non-blocking fixes were applied before publishing. The tester's verification (paper table, output sizes, traceability IDs, links) was not affected by the text fixes; `npm run harness:validate` passes after them.

## Findings

| ID | Severity | Category | Location | Scenario | Lead verification | Outcome |
|---|---|---|---|---|---|---|
| R1 | non-blocking | dod | ADR-0007 traceability | Paper-related ACs and product rules missing from the table (AC-CP-10/15/27, R-CP-17 messages, R-CP-39, capture §18 item 5, R-PR-10/40/48/58/61/62, AC-PR-22/29/32/37/38/40) | — | fixed: rows added, pointing to §1–§5 or the UI items |
| R2 | non-blocking | correctness | ADR-0007 §3 | Region read at drawing creation was not mentioned | — | fixed: all three places listed |
| R3 | non-blocking | simplification | ADR-0007 §1, §4 | Adding a size wrongly said to need a schema change; the `loadRecord` paper check is a new rule | — | fixed: only changing or removing a size needs a migration; the check is labelled an addition to R-CP-42 for LM-020 |
| R4 | non-blocking | correctness | ADR-0007 options | Units claim cited the wrong CLDR element | — | fixed: cut to what matters |
| R5 | non-blocking | convention | ADR-0007 §3, §4 | Two citations pointed to the wrong rule | Architect corrected the lead's suggested citation: R-PR-65 (with R-CP-51) for S-02 after delete-all | fixed |
| R6 | non-blocking | convention | ADR-0007 §2 | Letter regions not in CLDR order | — | fixed: sorted, plus CLDR's exact `territories` string |

Checked and fine: paper millimetres, aspect ratios, output pixel sizes (AC-CP-24) and `{size}` values; the `ASPECT_TOL` analysis (deferred to LM-058 / LM-071); CLDR `release-49` is the latest tag; device region rule (region not language, never stored); lock and restart rules; honest wording.

## Summary
Blocking found: 0
Blocking fixed: 0
Blocking waived: 0
Blocking open: 0
Non-blocking: 6
