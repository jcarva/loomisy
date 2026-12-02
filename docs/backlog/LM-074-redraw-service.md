# LM-074 — Draw the same face again (service)

- **Status:** todo
- **Type:** feature
- **Size:** S
- **Depends on:** LM-036
- **Specs:** capture.md R-CP-10, PQ-7; gamification.md R-GM-16; product.md R-PR-60 (service part); AC-CP-52

## Goal

Create a new drawing from a stored drawing's working photo and construct input, re-running `construct`, `planSteps` and `rateComplexity` with the current rules, without running the landmark model.

## Scope

**In:** the redraw draft from stored data; a new `drawingId`; `REDRAW_REJECTED` when the current rules reject the input; the new drawing earns full points (R-GM-16).

**Out:** the redraw entry points on S-06 and S-18 (LM-055).

## Acceptance

- AC-CP-52 (rejected: no new record and no landmark call; accepted: a new record with a new ID, construction and rating from the stored input, no landmark call).

## Notes

- Split from LM-036 (architect, 2026-12-02).
