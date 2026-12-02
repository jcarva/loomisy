# LM-049 — Drawings list, drawing detail and delete

- **Status:** todo
- **Type:** feature
- **Size:** M
- **Depends on:** LM-034, LM-045, LM-048
- **Specs:** product.md §5.3, §5.4 (R-PR-27…R-PR-29), §10.4 (R-PR-59), R-PR-61, R-PR-70, AC-PR-33, AC-PR-35, AC-PR-37; capture.md R-CP-42, R-CP-54; design-system.md AC-DS-22

## Goal

S-05 Drawings, S-06 Drawing detail with the drawing menu, and D-2 delete, including quarantined records.

## Scope

**In:** list order and row states (unfinished, finished, checking, quarantined) (R-PR-27); detail with the full or partial sketch, tier, points, step list (R-PR-28); actions by state (R-PR-29); D-2 with the three confirmation texts, "removed from this phone" wording (R-PR-59, R-CP-54); delete in at most two taps (R-PR-70); resume opens at the current step (R-PR-61).

**Out:** restart (D-1) and redraw (LM-055); S-13 (LM-051).

## Acceptance

- AC-PR-33, AC-PR-35, AC-PR-37 (Home's Continue card shows the latest activity).
- AC-DS-22 on the drawing menu while writes are disabled.

## Notes

- "Continue" routes to S-13 once LM-051 lands; before that the route is hidden.
