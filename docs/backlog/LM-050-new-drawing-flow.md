# LM-050 — New drawing flow: face source to paper size

- **Status:** todo
- **Type:** feature
- **Size:** L
- **Depends on:** LM-036, LM-037, LM-045, LM-048
- **Specs:** product.md §6 (R-PR-30…R-PR-35), R-PR-9, R-PR-20 (route), R-PR-22 (scanner unsupported), R-PR-23, AC-PR-8…AC-PR-15, AC-PR-23 (S-11 part), AC-PR-39 (route); domain-complexity.md R-CX-17, R-CX-18, AC-CX-16; gamification.md R-GM-37, AC-GM-28; capture.md R-CP-7, R-CP-12, R-CP-13, R-CP-56, R-CP-57, AC-CP-36 (store part), AC-CP-38; privacy.md R-PV-26, AC-PV-12 (S-07 part)

## Goal

From "New drawing" to the drawing record: the scanner probe gate, S-07 face source, S-08 camera, S-09 photo check, S-10 rating, S-11 steps, S-12 paper size.

## Scope

**In:**
- Probe gate on every "New drawing" tap with the three outcomes on Home (R-PR-23, R-PR-22).
- S-07 with tips, mirror note, the someone-else note (R-PV-26), camera explanation and denied path (R-PR-30).
- S-08 camera with shutter and switch (R-PR-31); S-09 checking, rejected (pop back to S-07), unavailable (R-PR-32); recovered picker draft opens S-09 (R-PR-20).
- S-10 rating with full sketch, tier, base points, reasons, no 0–100 number (R-PR-33); S-11 options 3–10 with points and locale multipliers, 6 pre-selected (R-PR-34); "Start drawing" consumes the draft (R-PR-9).
- S-12 paper list, drawing mode and pre-selection, stored as the new default (R-PR-35).

**Out:** S-13 (LM-051); redraw entry (LM-055); S-12 in settings mode (LM-056).

## Acceptance

- AC-PR-8…AC-PR-15, AC-PR-23 (S-11 part), AC-PR-39 (opens S-09), AC-CX-16, AC-CP-36 (A5 chosen becomes the default), AC-PV-12's S-07 part.
- Manual, recorded in `verify.md`: AC-GM-28 and AC-CP-38 on a phone.

## Notes

- The route allow-list (AC-PR-56) is extended with S-07…S-12.
- **Needs the user:** AC-GM-28 and AC-CP-38 on their phone; the user runs `eas build`.
- Depends only on the scanner adapter and probe (LM-037), not on page processing.
