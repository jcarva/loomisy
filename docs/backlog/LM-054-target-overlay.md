# LM-054 — Target overlay on the scanned page

- **Status:** todo
- **Type:** feature
- **Size:** M
- **Depends on:** LM-045, LM-053
- **Specs:** product.md R-PR-14 (page buffer), R-PR-49, R-PR-52, AC-PR-27; domain-evaluation.md R-EV-54 (`placement`, `placeOnPage`), AC-EV-50; design-system.md R-DS-16, AC-DS-4; privacy.md §4 row 12

## Goal

On a live scored result, a switch that draws where the check expected this step's lines on the user's own page, using evaluation's `placeOnPage` and the page held in memory only.

## Scope

**In:** the switch and overlay drawing with the overlay styles (R-DS-16); new checked lines emphasised, earlier lines faint, `notChecked` and `drewAhead` left out with the note (R-PR-52); the in-memory page buffer released when S-17 closes, when S-16 is left before S-17, or on background (R-PR-14, R-PR-49); zoom and pan as the canvas.

**Out:** any stored page (never stored).

## Acceptance

- AC-PR-27, including: lines within 1 px of `placeOnPage(placement, q)` by calling evaluation's function, the switch gone after a background round trip, no page file in storage.

## Notes

- privacy.md §4 row 12 lists the buffer as memory-only face-derived data.
