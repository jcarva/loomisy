# LM-018 — Streak, local dates and the clock adapter

- **Status:** done (#27, PR #39)
- **Type:** feature
- **Size:** M
- **Depends on:** LM-001
- **Specs:** gamification.md §7 (R-GM-23…R-GM-30), §7.5 (V-1, V-2), §7.6, R-GM-35, R-GM-36 (date and streak functions); capture.md R-CP-62 (`ClockAdapter`); AC-GM-5 (date inputs), AC-GM-16, AC-GM-17, AC-GM-18, AC-GM-21, AC-GM-22 (streak part)

## Goal

Dates and the daily streak: the pure `localDateOf`, date validation, `applyStreakActivity` and `viewStreak`, plus the clock adapter that gives "now" and the UTC offset.

## Scope

**In:**
- `localDateOf(epochMs, utcOffsetMinutes)` and day arithmetic (R-GM-23…R-GM-25); strict `YYYY-MM-DD` validation.
- The streak rule with gaps, re-anchoring and changes (R-GM-28, R-GM-29) and the view with `activeToday` (R-GM-30).
- `ClockAdapter` (epoch ms and UTC offset) outside `src/domain/`, tested in Node with `TZ` set (AC-GM-18).

**Out:** `recordStepPass` and state (LM-019); keeping "today" current on screen (LM-048).

## Acceptance

- AC-GM-16, AC-GM-17, AC-GM-18, AC-GM-21; AC-GM-5 for dates and offsets; AC-GM-22's streak sequences.
- Manual V-1 and V-2 on the user's phone with a development build, recorded in `verify.md` (gamification §7.5 requires them before this item closes).

## Notes

- **Needs the user:** V-1/V-2 run on the user's phone (no emulator on WSL2); the user runs `eas build` if no current development build is installed.
