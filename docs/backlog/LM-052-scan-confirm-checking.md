# LM-052 — Scan, confirm and checking screens

- **Status:** todo
- **Type:** feature
- **Size:** M
- **Depends on:** LM-038, LM-051
- **Specs:** product.md §8.2–§8.4 (R-PR-46…R-PR-49), R-PR-76, R-PR-77, AC-PR-21, AC-PR-22, AC-PR-23 (S-15 part), AC-PR-24, AC-PR-49; capture.md R-CP-16, R-CP-17, R-CP-21, R-CP-22; design-system.md R-DS-33

## Goal

The step-check path on screen: hand-off to Google's scanner, S-15 confirm with Turn and capture rejections, and S-16 checking that keeps animating until the result is recorded.

## Scope

**In:** scanner hand-off with quiet cancel and `capture.scan.failed` (R-PR-46); S-15 with the page preview, "Check this step", "Turn" (90° at step 1, 180° later, with the hint), "Scan again", capture rejections with "Change paper size" or the restart pointer (R-PR-47, R-PR-48, R-DS-33); S-16 with the checking loop, static under reduced motion, Back does not cancel (R-PR-49).

**Out:** S-17 (LM-053); D-1 itself (LM-055).

## Acceptance

- AC-PR-21, AC-PR-22, AC-PR-23 (S-15 part), AC-PR-24, AC-PR-49.

## Notes

- The restart pointer on `capture.page.shapeLocked` opens D-1 once LM-055 lands; until then it is not shown.
