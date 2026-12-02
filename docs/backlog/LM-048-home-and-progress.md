# LM-048 — Home and progress screens

- **Status:** todo
- **Type:** feature
- **Size:** M
- **Depends on:** LM-019, LM-044, LM-047
- **Specs:** product.md §5.1, §5.2 (R-PR-21, R-PR-22, R-PR-24…R-PR-26), AC-PR-6, AC-PR-7, AC-PR-43, AC-PR-44; gamification.md R-GM-27, R-GM-30, R-GM-37, R-GM-39, AC-GM-20, AC-GM-30; design-system.md R-DS-35

## Goal

S-03 Home and S-04 Progress: level, progress, streak with the day's line, the Continue card, "New drawing" and the entries to drawings and settings, with every start state shown.

## Scope

**In:** S-03 content and states (empty, start error with retry, pending lost, writes disabled) (R-PR-21, R-PR-22); S-04 content (R-PR-26); "today" recomputed on foreground and at local midnight (R-PR-24, R-GM-27); Back leaves the app (R-PR-25).

**Out:** the "New drawing" probe gate (LM-050); the scanner-unsupported state appears once LM-050 runs the probe; the drawings list (LM-049).

## Acceptance

- AC-PR-6, AC-PR-7, AC-PR-43, AC-PR-44, AC-GM-20.
- Manual: AC-GM-30 (streak lines by gap, clock set by hand), recorded in `verify.md`.
- No timer, countdown or loss wording on either screen (R-GM-39).

## Notes

- "New drawing" is present but routes only after LM-050.
- **Needs the user:** AC-GM-30 on their phone (clock set by hand); the user runs `eas build`.
