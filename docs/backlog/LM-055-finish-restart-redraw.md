# LM-055 — Finish, restart, redraw and late results

- **Status:** todo
- **Type:** feature
- **Size:** M
- **Depends on:** LM-049, LM-050, LM-053, LM-074
- **Specs:** product.md §10 (R-PR-56…R-PR-61), R-PR-70, AC-PR-30, AC-PR-32, AC-PR-34, AC-PR-36; capture.md R-CP-28, R-CP-34, R-CP-10; gamification.md R-GM-16, R-GM-37, AC-GM-29; design-system.md R-DS-35

## Goal

The end and restart paths: S-18 Drawing finished, D-1 start again on a new sheet, "Draw this face again", and results recorded after the user left S-16.

## Scope

**In:** S-18 with points, breakdown, level, level-up and streak line, plain tone (R-PR-56, R-DS-35); finishing passes recorded after Back on S-16, in memory until used (R-PR-57); open screens follow the drawing's state; D-1 from the menus, S-17 and S-15, then S-12 and S-13 at step 1 (R-PR-58); redraw from S-06 and S-18 with the probe and the current rules (R-PR-60).

**Out:** —

## Acceptance

- AC-PR-30, AC-PR-32, AC-PR-34, AC-PR-36.
- Manual: AC-GM-29 on the user's phone, recorded in `verify.md`.

## Notes

- **Needs the user:** AC-GM-29 on their phone; the user runs `eas build`.
- Redraw uses the service of LM-074.

- After this item the whole drawing loop works end to end on a device, which LM-063 (calibration) needs.
