# LM-053 — Result screen, live and read-only

- **Status:** todo
- **Type:** feature
- **Size:** M
- **Depends on:** LM-029, LM-052
- **Specs:** product.md §9 (R-PR-50, R-PR-51, R-PR-53…R-PR-55), R-PR-69, AC-PR-25, AC-PR-26, AC-PR-28, AC-PR-29; domain-evaluation.md R-EV-31, R-EV-41, R-EV-43…R-EV-46; gamification.md R-GM-29

## Goal

S-17: the live result after a check (score line, outcome, findings, notes, streak line, next actions) and the read-only view rebuilt from the stored attempt.

## Scope

**In:** live scored result with "Line match: about N %", passed or "Not yet", up to two findings, notes, the ROOM warning, "How was this checked?" (R-PR-51); streak line by `change`; live rejected result with the restart action for the three reasons (R-PR-53); read-only view from stored fields only, re-rendering when the drawing changes (R-PR-54); Back rules (R-PR-55).

**Out:** the overlay (LM-054); S-18 and D-1 (LM-055).

## Acceptance

- AC-PR-25, AC-PR-26, AC-PR-28, AC-PR-29.
- The exact score is never rendered (component test).

## Notes

- "Finish" leads to S-18 once LM-055 lands.
